import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { approvalChallenge, approvalText, readApproval } from "../packages/jobs/approval.ts";
import { openRepo } from "../packages/runner/git.ts";
import { project } from "../packages/runner/session.ts";
import { supervisor, type Call, type Identity } from "../packages/runner/supervisor.ts";
import { sha256, verifyChain } from "../packages/shared/seal.ts";
import { harness, jar } from "./harness.ts";
import { passkey } from "./passkey.ts";
const origin = "http://localhost";
const on = { XENON_FEATURES: "accounts,jobs", XENON_ORIGIN: origin };
const read = async (res: Response) => (await res.json()) as any;
const tops: string[] = [];
afterEach(() => tops.splice(0).forEach((t) => rmSync(t, { recursive: true, force: true })));
const sh = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd, encoding: "utf8" }).trim();
async function setup() {
  const h = harness(on),
    web = jar(h),
    key = passkey(origin);
  await web.go("session", {});
  await web.go("account/register", key.create(await read(await web.go("account/register-options", { name: "t" }))));
  const post = (path: string, body: object, bearer?: string) =>
    h.app.request("http://localhost/api/runner/" + path, {
      method: "POST", body: JSON.stringify(body),
      headers: { "content-type": "application/json", ...(bearer ? { authorization: "Bearer " + bearer } : {}) },
    }, h.env);
  const { code } = await read(await web.go("jobs/pair", { name: "laptop" }));
  const me = (await read(await post("pair", { code }))) as Identity;
  // A repository, a remote and one commit waiting on a xenon branch.
  const top = mkdtempSync(join(tmpdir(), "xenon-runner-"));
  tops.push(top);
  const source = join(top, "source"), remote = join(top, "remote.git"), home = join(top, "home");
  mkdirSync(source);
  sh(source, "init", "-q");
  writeFileSync(join(source, "a"), "a");
  sh(source, "add", "-A");
  sh(source, "commit", "-qm", "one");
  sh(top, "clone", "-q", "--bare", source, remote);
  const projects = { shop: project.parse({ source, remote }) };
  const repo = await openRepo(join(home, "repos", (await sha256(source)).slice(0, 32)), source);
  const save = async (from: string, file: string) => {
    const w = await repo.work(from);
    await w.edit([{ path: file, content: file }]);
    return w.commit("xenon/f", file);
  };
  const commit = await save(await repo.fetch(), "fix");
  const call: Call = async (step, body) => {
    const res = await post(step, body, me.key), out = await read(res);
    if (!res.ok) throw Error(out.error);
    return out;
  };
  const logs: string[] = [];
  const make = (c: Call = call, identity = me) => supervisor({ me: identity, call: c, home, projects, log: (l) => logs.push(l) });
  const jobs = async () => (await read(await web.go("jobs"))).jobs as any[];
  const approve = async (job: string) => {
    const [step] = (await jobs()).find((j) => j.id === job).steps;
    const { id, options } = await read(await web.go("jobs/approve-options", { job, n: 0, hash: step.hash }));
    expect((await web.go("jobs/approve", { id, response: key.get(options) })).status).toBe(200);
  };
  const live = () => repo.live(remote, "xenon/f");
  return { h, web, key, post, code, me, top, remote, repo, save, commit, call, make, jobs, approve, live, logs, home };
}
it("pairs once, with a fresh passkey check, and stops when revoked", async () => {
  const s = await setup();
  expect((await s.post("pair", { code: s.code })).status).toBe(401);
  expect(s.me.passkeys).toEqual([{ id: s.key.id, key: expect.any(String) }]);
  const stored = JSON.stringify(s.h.db.prepare("SELECT * FROM runners").all());
  expect(stored).not.toContain(s.me.key);
  // Nobody else can use the runner's door, and the runner cannot use any other.
  for (const bearer of [undefined, "xr_wrong", "x"]) expect((await s.post("claim", {}, bearer)).status).toBe(401);
  for (const step of ["approve", "pair-more", "cancel", "revoke", "constructor"])
    expect((await s.post(step, {}, s.me.key)).status, step).toBe(403);
  for (const path of ["state", "jobs", "jobs/approve", "account/remove"]) {
    const res = await s.h.app.request("http://localhost/api/" + path, { method: path === "state" ? "GET" : "POST", body: path === "state" ? undefined : "{}", headers: { "content-type": "application/json", authorization: "Bearer " + s.me.key } }, s.h.env);
    expect(res.status, path).toBe(401);
  }
  s.h.db.exec("UPDATE sessions SET verified=0");
  expect((await s.web.go("jobs/pair", { name: "x" })).status).toBe(403);
  expect((await s.web.go("jobs/revoke", { id: s.me.id })).status).toBe(200);
  expect((await s.post("claim", {}, s.me.key)).status).toBe(401);
  const proof = await read(await s.web.go("proof"));
  expect(proof.entries.map((e: any) => e.event)).toEqual(expect.arrayContaining(["Runner paired · laptop", "Runner revoked · laptop"]));
  expect(await verifyChain(proof.entries, proof.state)).toMatchObject({ ok: true });
  expect(JSON.stringify(proof)).not.toContain(s.me.key);
});
it("shows every file, and warns about those that run by themselves", async () => {
  const s = await setup();
  const w = await s.repo.work(s.commit);
  await w.edit([{ path: ".github/workflows/x.yml", content: "on: push" }, { path: "a", content: null }, { path: "b\u202ec", content: "x" }]);
  await w.commit("xenon/f", "more");
  const { plan, diff } = await s.make().propose("shop", "xenon/f");
  expect(plan).toMatch(/CAREFUL[^\n]*\n  A \.github\/workflows\/x\.yml\n\nFiles changed: 4\n/);
  expect(plan).toContain("\n  D a\n");
  expect(plan).toContain('  A "b');
  expect(diff).toContain("+on: push");
  expect((await s.jobs())[0].steps[0].plan).toBe(plan);
});
it("refuses a signed push that nobody asked for on this machine", async () => {
  const s = await setup(), r = s.make();
  const { job } = await r.propose("shop", "xenon/f");
  await s.approve(job);
  rmSync(join(s.home, "asked"), { recursive: true });
  await r.once();
  expect(await s.live()).toBeUndefined();
  expect(s.logs.join()).toContain("Nobody asked");
});
it("leaves a job to the runner that asked for it", async () => {
  const s = await setup(), r = s.make();
  const { code } = await read(await s.web.go("jobs/pair", { name: "other" }));
  const other = await read(await s.post("pair", { code }));
  const { job } = await r.propose("shop", "xenon/f");
  await s.approve(job);
  expect((await read(await s.post("claim", {}, other.key))).step).toBeNull();
  const dies: Call = async (what, body) => (what === "finish" ? Promise.reject(Error("killed")) : s.call(what, body));
  await s.make(dies).once();
  s.h.db.exec("UPDATE steps SET lease=1");
  expect((await read(await s.post("unknown", {}, other.key))).steps).toEqual([]);
  expect((await s.post("settle", { job, n: 0, happened: false, evidence: "x" }, other.key)).status).toBe(403);
  // Once that runner is gone, another one may look.
  await s.web.go("jobs/revoke", { id: s.me.id });
  expect((await read(await s.post("unknown", {}, other.key))).steps).toHaveLength(1);
});
it("calls a push that broke off unknown, not failed", async () => {
  const s = await setup(), r = s.make();
  const { job } = await r.propose("shop", "xenon/f");
  await s.approve(job);
  // The remote disappears between the last check and the push.
  await s.make(async (what, body) => {
    const out = await s.call(what, body);
    if (what === "authorize") renameSync(s.remote, s.remote + ".away");
    return out;
  }).once();
  expect((await s.jobs())[0].status).toBe("running");
  renameSync(s.remote + ".away", s.remote);
  s.h.db.exec("UPDATE steps SET lease=1");
  await r.recover();
  expect((await s.jobs())[0].status).toBe("failed");
});
it("pushes only after approval, and only once", async () => {
  const s = await setup(), r = s.make();
  const { job } = await r.propose("shop", "xenon/f");
  expect(await r.once()).toBe(false);
  expect(await s.live()).toBeUndefined();
  await s.approve(job);
  expect(await r.once()).toBe(true);
  expect(await s.live()).toBe(s.commit);
  expect((await s.jobs())[0].status).toBe("done");
  expect(await r.once()).toBe(false);
  await expect(r.propose("shop", "xenon/f")).rejects.toThrow("pushed already");
  for (const name of ["nope", "constructor"]) await expect(r.propose(name, "xenon/f")).rejects.toThrow("no remote");
});
it("does not push when the branch moved after approval", async () => {
  for (const where of ["here", "there"]) {
    const s = await setup(), r = s.make();
    const { job } = await r.propose("shop", "xenon/f");
    await s.approve(job);
    if (where === "here") await s.save(s.commit, "more");
    else sh(s.remote, "update-ref", "refs/heads/xenon/f", "HEAD");
    const before = await s.live();
    await r.once();
    expect(await s.live()).toBe(before);
    expect((await s.jobs())[0].status).toBe("failed");
  }
});
it("refuses everything a dishonest server can forge", async () => {
  const s = await setup();
  const { job } = await s.make().propose("shop", "xenon/f");
  await s.approve(job);
  const step = (await s.call("claim", {})).step;
  const { approval } = await s.call("approval", step);
  const stranger = passkey(origin);
  const a = readApproval(approval.text);
  const sign = async (text: string, who: ReturnType<typeof passkey>, at = origin) => ({ text, response: who.get({ challenge: await approvalChallenge(text) }, at) });
  const past = approvalText({ ...a, expires: Date.now() - 1 });
  const other = approvalText({ ...a, target: "c".repeat(40) });
  const plan = step.plan.replace(s.remote, join(s.top, "elsewhere.git"));
  const lies: [string, object, object][] = [
    ["no approval", step, { approval: null }],
    ["unknown passkey", step, { approval: await sign(approval.text, stranger) }],
    ["unknown passkey under a known name", step, { approval: { ...(await sign(approval.text, stranger)), response: { ...(await sign(approval.text, stranger)).response, id: s.key.id, rawId: s.key.id } } }],
    ["changed text", step, { approval: { ...approval, text: approvalText({ ...a, expires: a.expires + 1 }) } }],
    ["expired", step, { approval: await sign(past, s.key) }],
    ["another commit", step, { approval: await sign(other, s.key) }],
    ["another site", step, { approval: await sign(approval.text, s.key, "https://evil.example") }],
    ["garbage", step, { approval: { text: "{}", response: {} } }],
    ["another remote", { ...step, plan, repository: join(s.top, "elsewhere.git") }, { approval }],
    ["an action it does not know", { ...step, action: "deploy" }, { approval }],
    ["another job", { ...step, job: "other" }, { approval }],
    ["a hidden file", { ...step, plan: step.plan.replace("  A fix", "  A README.md") }, { approval }],
  ];
  for (const [name, given, answer] of lies) {
    const asked: string[] = [];
    await s.make(async (what) => {
      asked.push(what);
      return what === "claim" ? { step: given } : what === "approval" ? answer : { ok: true };
    }).once();
    expect(asked, name).not.toContain("authorize");
    expect(await s.live(), name).toBeUndefined();
  }
  // Even a plan that was asked for and signed has to match the commit.
  const hiding = step.plan.replace("  A fix", "  A README.md"),
    hash = await sha256(hiding);
  writeFileSync(join(s.home, "asked", hash), "");
  const signed = await sign(approvalText({ ...a, plan: hash }), s.key);
  await s.make(async (what) => (what === "claim" ? { step: { ...step, plan: hiding } } : what === "approval" ? { approval: signed } : { ok: true })).once();
  expect(await s.live()).toBeUndefined();
  // The real one works, but this machine will not use it twice even if the server says yes.
  const replay: Call = async (what) => (what === "claim" ? { step } : what === "approval" ? { approval } : { ok: true });
  await s.make(replay).once();
  expect(await s.live()).toBe(s.commit);
  sh(s.remote, "update-ref", "-d", "refs/heads/xenon/f");
  await s.make(replay).once();
  expect(await s.live()).toBeUndefined();
});
it("never repeats a push after a crash, and reads the remote instead", async () => {
  for (const [landed, status] of [[true, "done"], [false, "failed"]] as const) {
    const s = await setup(), r = s.make();
    const { job } = await r.propose("shop", "xenon/f");
    await s.approve(job);
    // Killed right after the approval was used: with or without the push having landed.
    const dies: Call = async (what, body) => {
      if (what === "finish") throw Error("killed");
      const out = await s.call(what, body);
      if (what === "authorize" && !landed) throw Error("killed");
      return out;
    };
    await s.make(dies).once();
    expect(await s.live()).toBe(landed ? s.commit : undefined);
    s.h.db.exec("UPDATE steps SET lease=1");
    expect(await r.once()).toBe(false);
    expect((await s.jobs())[0].status).toBe("unknown");
    await r.recover();
    expect((await s.jobs())[0].status).toBe(status);
    expect(await r.once()).toBe(false);
    expect(await s.live()).toBe(landed ? s.commit : undefined);
  }
});
it("stays unknown when someone else moved the branch", async () => {
  const s = await setup(), r = s.make();
  const { job } = await r.propose("shop", "xenon/f");
  await s.approve(job);
  await s.make(async (what, body) => {
    if (what === "finish") throw Error("killed");
    return s.call(what, body);
  }).once();
  sh(s.remote, "update-ref", "refs/heads/xenon/f", "HEAD");
  s.h.db.exec("UPDATE steps SET lease=1");
  await r.recover();
  expect((await s.jobs())[0].status).toBe("unknown");
  expect(s.logs.join()).toContain("Someone moved");
});
