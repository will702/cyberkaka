import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { approvalChallenge, approvalText, readApproval } from "../packages/jobs/approval.ts";
import type { Fix } from "../packages/agent/fix.ts";
import { github, type Pull } from "../packages/runner/github.ts";
import { pullText } from "../packages/runner/pull.ts";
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
  return { h, web, key, post, code, me, top, remote, repo, save, commit, call, make, jobs, approve, live, logs, home, projects };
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

const result = (s: Awaited<ReturnType<typeof setup>>, extra: Partial<Fix> = {}): Fix => ({
  mode: "Anthropic", model: "test-model", finding: "XE-101", path: "fix", base: s.commit, state: "test-verified", branch: "xenon/f", commit: s.commit,
  reproduced: true, cause: "the cause", summary: "the change", risk: "the risk", attempts: [], usage: { calls: 1, input: 1, output: 1 },
  told: { cause: "the cause", summary: "the change", risk: "the risk", reasons: extra.reasons },
  proofs: [{ check: "Whole suite", ok: true, detail: "secret source line", tree: s.commit }], ...extra,
});
/** GitHub, as far as one pull request needs it. */
function hub(s: Awaited<ReturnType<typeof setup>>) {
  const state = { pull: undefined as Pull | undefined, opened: 0, body: "", fail: "" };
  return {
    state,
    api: {
      parts: () => ({ owner: "o", repo: "r" }),
      find: async () => state.pull,
      async open(_: string, p: { body: string }) {
        if (state.fail === "before") throw Error("GitHub answered 502.");
        state.opened++;
        state.body = p.body;
        state.pull = { number: 1, url: "https://github.com/o/r/pull/1", state: "open", head: (await s.live())! };
        if (state.fail === "after") throw Error("fetch failed");
        return state.pull;
      },
    },
  };
}
async function withFix(project = {}, extra: Partial<Fix> = {}) {
  const s = await setup(), g = hub(s);
  Object.assign(s.projects.shop, project);
  const boss = (c: Call = s.call) => supervisor({ me: s.me, call: c, home: s.home, projects: s.projects, hub: g.api, log: (l) => s.logs.push(l) });
  const r = boss();
  await r.record("shop", { title: "rule in file" }, result(s, extra));
  const states = async () => (await read(await s.web.go("jobs"))).fixes[0].states.map((v: any) => v.state);
  return { s, g, r, boss, states };
}
it("opens a pull request after one approval, then notices the merge", async () => {
  const { s, g, r, states } = await withFix();
  expect(await states()).toEqual(["patched", "test-verified"]);
  const { job, plan } = await r.propose("shop", "xenon/f", "open-pr");
  expect(plan).toContain("Pull request into: main\nTitle: fix: rule in file\nState: test-verified\nDescription SHA-256: ");
  await r.once();
  expect(await s.live()).toBeUndefined();
  await s.approve(job!);
  await r.once();
  expect(await s.live()).toBe(s.commit);
  expect(g.state.opened).toBe(1);
  expect(await states()).toEqual(["patched", "test-verified", "proposed"]);
  await r.watch();
  expect(await states()).toHaveLength(3);
  Object.assign(g.state.pull!, { state: "closed", merged: "d".repeat(40) });
  await r.watch();
  await r.watch();
  expect(await states()).toEqual(["patched", "test-verified", "proposed", "merged"]);
  const proof = await read(await s.web.go("proof"));
  expect(await verifyChain(proof.entries, proof.state)).toMatchObject({ ok: true });
  expect(proof.entries.filter((e: any) => /^Fix /.test(e.event)).map((e: any) => e.event.split(" · ")[0])).toEqual(["Fix test-verified", "Fix proposed", "Fix merged"]);
  // Output of the checks never reaches the server, but it is in the pull request.
  expect(JSON.stringify(Object.fromEntries(["fixes", "proofs", "history", "steps"].map((t) => [t, s.h.db.prepare("SELECT * FROM " + t).all()])))).not.toContain("secret source line");
  expect(g.state.body).toContain("secret source line");
});
it("never opens a second pull request, whatever breaks off", async () => {
  for (const [fail, status, opened] of [["after", "done", 1], ["before", "failed", 0]] as const) {
    const { s, g, r } = await withFix();
    const { job } = await r.propose("shop", "xenon/f", "open-pr");
    await s.approve(job!);
    g.state.fail = fail;
    await r.once();
    expect((await s.jobs())[0].status, fail).toBe("running");
    s.h.db.exec("UPDATE steps SET lease=1");
    await r.recover();
    expect((await s.jobs())[0].status, fail).toBe(status);
    expect(g.state.opened).toBe(opened);
    // The branch is there already; asking again only opens what is missing.
    if (!opened) {
      g.state.fail = "";
      const again = await r.propose("shop", "xenon/f", "open-pr");
      await s.approve(again.job!);
      await r.once();
      expect(g.state.opened).toBe(1);
    }
  }
});
it("refuses a pull request whose description changed after approval", async () => {
  const { s, g, r } = await withFix();
  const { job } = await r.propose("shop", "xenon/f", "open-pr");
  await s.approve(job!);
  const file = join(s.home, "fixes", s.commit + ".json");
  writeFileSync(file, JSON.stringify({ fix: "x", project: "shop", title: "rule in file", result: result(s, { cause: "another cause" }) }));
  await r.once();
  expect(g.state.opened).toBe(0);
  expect(await s.live()).toBeUndefined();
});
it("opens pull requests by itself only for verified fixes where the owner allowed it", async () => {
  const yes = await withFix({ automaticPr: true });
  expect((await yes.r.propose("shop", "xenon/f", "open-pr")).done).toContain("Opened");
  expect(yes.g.state.opened).toBe(1);
  // A plain push still asks.
  await yes.s.save(yes.s.commit, "more");
  expect((await yes.r.propose("shop", "xenon/f")).job).toBeTruthy();
  const unproven = await withFix({ automaticPr: true }, { state: "patched" });
  expect((await unproven.r.propose("shop", "xenon/f", "open-pr")).plan).toContain("NOT VERIFIED");
  expect(await unproven.s.live()).toBeUndefined();
  const risky = await withFix({ automaticPr: true });
  const w = await risky.s.repo.work(risky.s.commit);
  await w.edit([{ path: "package.json", content: "{}" }]);
  const commit = await w.commit("xenon/f", "x");
  await risky.r.record("shop", { title: "t" }, result(risky.s, { commit }));
  expect((await risky.r.propose("shop", "xenon/f", "open-pr")).job).toBeTruthy();
  expect(await risky.s.live()).toBeUndefined();
});
it("lets only the owner judge a false positive, once", async () => {
  const { s } = await withFix({}, { state: "false-positive", commit: undefined, branch: undefined, reasons: "not reachable" });
  const [f] = (await read(await s.web.go("jobs"))).fixes;
  expect(f).toMatchObject({ reasons: "not reachable", verdict: null, states: [] });
  expect((await s.post("judge", { fix: f.id, accept: true }, s.me.key)).status).toBe(403);
  expect((await s.web.go("jobs/judge", { fix: f.id, accept: true })).status).toBe(200);
  expect((await s.web.go("jobs/judge", { fix: f.id, accept: false })).status).toBe(400);
  // A runner cannot claim states it has no business with, or another runner's fix.
  for (const state of ["test-verified", "deployed", "production-verified"])
    expect((await s.post("reached", { fix: f.id, state, commit: s.commit, evidence: "x" }, s.me.key)).status).toBe(400);
  expect((await s.post("reached", { fix: f.id, state: "merged", commit: s.commit, evidence: "x" }, s.me.key)).status).toBe(400);
});
it("keeps what a model wrote from acting on GitHub", async () => {
  const s = await setup();
  const nasty = "@everyone fixes #12 ![x](https://evil.example/p.png) <img src=x> GH-3\n# Heading";
  const { body } = pullText({ fix: "f", project: "p", title: "t", result: result(s, { cause: nasty, proofs: [{ check: "Whole suite", ok: true, tree: s.commit, detail: "````\n</details> @me" }] }) }, [["M", "a`b"]]);
  const cause = body.split("## Change")[0];
  expect(cause).not.toMatch(/@everyone|#12|!\[|<img|https:\/\/|GH-3|^# /m);
  expect(body).toContain("`````text\n````\n</details> @me\n`````");
});
it("sends the GitHub token only to GitHub, and only for its own host", async () => {
  const asked: [string, RequestInit][] = [];
  const raw = { number: 1, html_url: "https://github.com/o/r/pull/1", state: "open", head: { sha: "a".repeat(40) }, merged_at: null, merge_commit_sha: "b".repeat(40) };
  const send = (async (url: string, init: RequestInit) => (asked.push([url, init]), Response.json(init.method === "GET" ? [raw] : raw))) as unknown as typeof fetch;
  const api = github({ host: "github.com", value: "synthetic" }, send);
  // An open pull request has a merge commit too. It is not merged.
  expect(await api.find("https://github.com/o/r.git", "xenon/f", "main")).toEqual({ number: 1, url: raw.html_url, state: "open", head: raw.head.sha });
  expect(asked[0][0]).toBe("https://api.github.com/repos/o/r/pulls?head=o%3Axenon%2Ff&base=main&state=all");
  for (const bad of ["https://github.com.evil.example/o/r", "https://github.com/o/r/../../x", "/local/path", "https://example.com/o/r"])
    await expect(api.find(bad, "b", "main"), bad).rejects.toThrow("github.com");
  await expect(github({ host: "example.com", value: "x" }, send).find("https://github.com/o/r", "b", "main")).rejects.toThrow("XENON_GIT_TOKEN");
  expect(asked).toHaveLength(1);
});

it("can ask again when the server or the first try broke off", async () => {
  const s = await setup(), g = hub(s);
  const boss = (c: Call) => supervisor({ me: s.me, call: c, home: s.home, projects: s.projects, hub: g.api });
  const down: Call = async (step, body) => {
    if (step === "fixed") throw Error("offline");
    return s.call(step, body);
  };
  await expect(boss(down).record("shop", { title: "t" }, result(s))).rejects.toThrow("offline");
  // The commit is recorded here, so the server hears of it when the pull request is asked for.
  const { job } = await boss(s.call).propose("shop", "xenon/f", "open-pr");
  await s.approve(job!);
  await boss(s.call).once();
  expect(g.state.opened).toBe(1);
  expect((await read(await s.web.go("jobs"))).fixes[0].states).toHaveLength(3);
});
it("finishes an automatic pull request that broke off, and asks a person when more than the finding changed", async () => {
  const a = await withFix({ automaticPr: true });
  a.g.state.fail = "before";
  await expect(a.r.propose("shop", "xenon/f", "open-pr")).rejects.toThrow("may or may not");
  a.g.state.fail = "";
  // The push landed, so this is another plan, and the branch is there already.
  await a.r.propose("shop", "xenon/f", "open-pr");
  expect(a.g.state.opened).toBe(1);
  const b = await withFix({ automaticPr: true }, { path: "another" });
  expect((await b.r.propose("shop", "xenon/f", "open-pr")).job).toBeTruthy();
  expect(await b.s.live()).toBeUndefined();
});
it("takes only the merge of its own pull request", async () => {
  const { s, g, r, states } = await withFix({ automaticPr: true });
  await r.propose("shop", "xenon/f", "open-pr");
  g.state.pull = { number: 9, url: "https://github.com/o/r/pull/9", state: "closed", head: s.commit, merged: "d".repeat(40) };
  await r.watch();
  expect(await states()).not.toContain("merged");
});

it("uses a pull request that is open already, and takes no state out of order", async () => {
  const { s, g, r, states } = await withFix();
  const [{ id }] = (await read(await s.web.go("jobs"))).fixes;
  const claim = async (state: string, commit: string) => (await s.post("reached", { fix: id, state, commit, evidence: "https://github.com/o/r/pull/7" }, s.me.key)).status;
  expect(await claim("proposed", "d".repeat(40))).toBe(400);
  expect(await claim("merged", s.commit)).toBe(400);
  expect(await states()).toEqual(["patched", "test-verified"]);
  const { job } = await r.propose("shop", "xenon/f", "open-pr");
  await s.approve(job!);
  g.state.pull = { number: 7, url: "https://github.com/o/r/pull/7", state: "open", head: s.commit };
  await r.once();
  expect(g.state.opened).toBe(0);
  expect(await states()).toEqual(["patched", "test-verified", "proposed"]);
});
