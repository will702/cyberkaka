import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync, writeSync } from "node:fs";
import { join } from "node:path";
import { verifyAuthenticationResponse } from "@simplewebauthn/server";
import { approvalChallenge, approvalText, readApproval, type Approval } from "../jobs/approval.ts";
import { sha256 } from "../shared/seal.ts";
import type { Step } from "../jobs/index.ts";
import { openRepo, remote, type Repo } from "./git.ts";
import type { Project } from "./session.ts";
/**
 * The trusted half. It holds the credentials and decides for itself: the server may
 * ask for anything, but only a passkey known since pairing can make it happen.
 */
export type Identity = {
  id: string;
  key: string;
  user: string;
  space: string;
  rp: string;
  origin: string;
  passkeys: { id: string; key: string }[];
};
export type Call = (step: string, body: object) => Promise<any>;
export type Signed = { text: string; response: { id: string } };
const none = "0".repeat(40);
type Push = { remote: string; branch: string; commit: string; expected: string };
class Unclear extends Error {}
/** The whole push, in the words the person approves. */
export const pushPlan = (p: Push) =>
  ["Push one branch", "Remote: " + p.remote, "Branch: " + p.branch, "Commit: " + p.commit, "Replaces: " + p.expected].join("\n");
function readPlan(plan: string): Push {
  const [, remote, branch, commit, expected] = plan.split("\n").map((l) => l.slice(l.indexOf(": ") + 2));
  const p = { remote, branch, commit, expected };
  if (pushPlan(p) !== plan) throw Error("This runner does not understand that plan.");
  return p;
}
/** True only for a signature by a pinned passkey over exactly `wanted`. */
export async function approved(me: Identity, given: Signed, wanted: Omit<Approval, "id" | "expires">, now = Date.now()) {
  const a = readApproval(given.text);
  if (approvalText({ ...wanted, id: a.id, expires: a.expires }) !== given.text) return;
  if (typeof a.id !== "string" || !Number.isSafeInteger(a.expires) || a.expires <= now) return;
  const known = me.passkeys.find((k) => k.id === given.response.id);
  if (!known) return;
  const { verified } = await verifyAuthenticationResponse({
    response: given.response as never,
    expectedChallenge: await approvalChallenge(given.text),
    expectedOrigin: me.origin,
    expectedRPID: me.rp,
    requireUserVerification: true,
    credential: { id: known.id, publicKey: new Uint8Array(Buffer.from(known.key, "base64")), counter: 0 },
  });
  return verified ? a : undefined;
}
/** Approvals this machine has used. Written to disk before acting, so a crash cannot reuse one. */
function spend(home: string, id: string) {
  mkdirSync(join(home, "used"), { recursive: true, mode: 0o700 });
  // "wx" fails if it exists. The ID is hashed, as it comes from the server.
  const file = openSync(join(home, "used", id), "wx", 0o600);
  writeSync(file, new Date().toISOString());
  fsyncSync(file);
  closeSync(file);
}
export function supervisor(o: {
  me: Identity;
  call: Call;
  home: string;
  projects: Record<string, Project>;
  token?: string;
  log?: (line: string) => void;
}) {
  const { me, call, home } = o;
  const log = o.log ?? (() => {});
  const repoFor = async (p: Project): Promise<Repo> =>
    openRepo(join(home, "repos", (await sha256(p.source)).slice(0, 32)), p.source, { token: o.token });
  /** Only destinations the person configured here, whatever the server says. */
  const known = (where: string) => {
    const found = Object.values(o.projects).find((p) => p.remote && remote(p.remote) === where);
    if (!found) throw Error("No project on this runner pushes to that remote.");
    return found;
  };
  async function push(step: Step) {
    const plan = readPlan(step.plan);
    if (plan.remote !== step.repository) throw Error("The plan names another repository.");
    const repo = await repoFor(known(plan.remote));
    if ((await repo.branch(plan.branch)) !== plan.commit)
      throw Error("The branch on this machine is no longer the approved commit.");
    const base = (await repo.live(plan.remote, plan.branch)) ?? none;
    const live = { repository: plan.remote, domain: "", environment: "", base, target: plan.commit };
    const { approval } = await call("approval", step);
    const a =
      approval &&
      (await approved(me, approval, {
        user: me.user, space: me.space, job: step.job, step: step.n, action: "push",
        ...live, plan: await sha256(step.plan),
      }).catch(() => undefined));
    if (base !== plan.expected) throw Error("The branch moved since this push was proposed.");
    if (!a) throw Error("There is no valid approval for this exact push.");
    if (!(await call("authorize", { ...step, live })).ok) throw Error("The server withdrew the approval.");
    spend(home, await sha256(a.id));
    try {
      await repo.push(plan.remote, plan.branch, plan.commit, plan.expected === none ? undefined : plan.expected);
    } catch (e) {
      // The connection may have dropped after it landed. Only the remote can say.
      const now = await repo.live(plan.remote, plan.branch).catch(() => {
        throw new Unclear("The push may or may not have happened. It stays unknown until the remote answers.");
      });
      if ((now ?? none) !== plan.commit) throw e;
    }
    return "Pushed " + plan.commit + " to " + plan.branch;
  }
  return {
    /** Ask for a push. Nothing leaves this machine until someone approves it. */
    async propose(name: string, branch: string) {
      const p = Object.hasOwn(o.projects, name) ? o.projects[name] : undefined;
      if (!p?.remote) throw Error("That project has no remote configured on this runner.");
      const to = remote(p.remote),
        repo = await repoFor(p),
        commit = await repo.branch(branch);
      if (!commit) throw Error("There is no branch " + branch + " on this runner.");
      const expected = (await repo.live(to, branch)) ?? none;
      if (expected === commit) throw Error("That branch is pushed already.");
      const { job } = await call("propose", {
        action: "push", repository: to, base: expected, target: commit,
        plan: pushPlan({ remote: to, branch, commit, expected }),
      });
      return { job, commit };
    },
    /** Read the live state of every push whose result was lost. Never push again. */
    async recover() {
      for (const s of (await call("unknown", {})).steps as (Step & { target: string })[]) {
        try {
          if (s.action !== "push") continue;
          const plan = readPlan(s.plan);
          const repo = await repoFor(known(plan.remote));
          const now = (await repo.live(plan.remote, plan.branch)) ?? none;
          if (now !== plan.commit && now !== plan.expected) {
            log("Someone moved " + plan.branch + ". Look at it before settling job " + s.job + ".");
            continue;
          }
          const happened = now === plan.commit;
          await call("settle", { job: s.job, n: s.n, happened, evidence: "The branch is at " + now });
          log((happened ? "Confirmed" : "Did not happen") + ": push of " + plan.branch);
        } catch (e) {
          log("Could not check job " + s.job + ": " + (e as Error).message);
        }
      }
    },
    /** Take one step, if there is one. Returns false when there was nothing to do. */
    async once() {
      const { step } = (await call("claim", {})) as { step: Step | null };
      if (!step) return false;
      let result: { ok: boolean; output: string };
      try {
        if (step.action !== "push") throw Error("This runner does not do that.");
        result = { ok: true, output: await push(step) };
      } catch (e) {
        if (e instanceof Unclear) {
          // Saying nothing lets the lease run out, which marks the step unknown.
          log(e.message);
          return true;
        }
        result = { ok: false, output: (e as Error).message.slice(0, 2000) };
      }
      log(result.output);
      await call("finish", { job: step.job, n: step.n, ...result }).catch((e: Error) => log(e.message));
      return true;
    },
  };
}
/** The identity file is a secret: readable by this user only. */
export function saveIdentity(home: string, data: object) {
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const temp = join(home, "runner." + crypto.randomUUID());
  writeFileSync(temp, JSON.stringify(data), { mode: 0o600, flag: "wx" });
  renameSync(temp, join(home, "runner.json"));
}
export function loadIdentity(home: string): (Identity & { url: string }) | undefined {
  const file = join(home, "runner.json");
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined;
}
