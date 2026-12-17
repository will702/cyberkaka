import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { allowed } from "../../packages/policy/index.ts";
import { authorize, claim, create, finish, prepare, settle, sweep, type Step } from "../../packages/jobs/index.ts";
import { clean } from "../../packages/reports/index.ts";
import { sha256 } from "../../packages/shared/seal.ts";
import { site, type Space } from "./account.ts";
import { jobsOn } from "./jobs.ts";
import { change } from "./space.ts";
import type { Env } from "./index.ts";
/** Longer than a push may take. After it, the step becomes unknown. */
const lease = 10 * 60000;
const refuse = (message: string, status: 400 | 401 | 403 | 409 = 400) =>
  new HTTPException(status, { message });
const commit = z.string().regex(/^[0-9a-f]{40}$/);
const at = z.object({ job: z.string().max(100), n: z.number().int().min(0) });
/** What a runner can be asked to do so far. */
const proposal = z.object({
  action: z.enum(["push"]),
  repository: z.string().min(1).max(500),
  plan: z.string().min(1).max(50000),
  base: commit,
  target: commit,
});
/** A runner settles what it asked for, or what a runner that is gone left behind. */
const mine = "(j.runner=? OR NOT EXISTS(SELECT 1 FROM runners WHERE id=j.runner))";
const live = z.object({
  repository: z.string(),
  domain: z.string(),
  environment: z.string(),
  base: commit,
  target: commit,
});
export const runner = new Hono<{ Bindings: Env }>();
runner.post("/:step", async (c) => {
  const step = c.req.param("step"),
    here = site(c);
  if (!here || !jobsOn(c.env)) throw refuse("This server runs no jobs.");
  const db = c.env.DB,
    now = Date.now();
  const body: unknown = await c.req.json().catch(() => ({}));
  if (step === "pair") {
    const { code } = z.object({ code: z.string().max(100) }).parse(body);
    const found = await db
      .prepare("DELETE FROM challenges WHERE id=? AND kind LIKE 'runner:%' AND expires>? RETURNING kind,user,space")
      .bind(await sha256(code), now)
      .first<{ kind: string; user: string; space: string }>();
    const row =
      found &&
      (await db
        .prepare("SELECT * FROM spaces WHERE id=? AND owner=?")
        .bind(found.space, found.user)
        .first<Space>());
    if (!row) throw refuse("That pairing code has expired. Make a new one in Connect.", 401);
    const name = found.kind.slice("runner:".length),
      id = crypto.randomUUID(),
      key = "xr_" + crypto.randomUUID() + crypto.randomUUID(),
      evidence = await sha256(id);
    const [, saved] = await db.batch([
      await change(db, row, { json: row.data, event: "Runner paired · " + clean(name), actor: "account", evidence }),
      db
        .prepare("INSERT INTO runners(id,space,name,key,created) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM spaces WHERE id=? AND evidence=?)")
        .bind(id, row.id, name, await sha256(key), now, row.id, evidence),
    ]);
    if (!saved.meta.changes) throw refuse("This workspace changed somewhere else. Make a new code.", 409);
    // The runner keeps these, and from then on trusts no others.
    const passkeys = await db
      .prepare("SELECT id,key FROM passkeys WHERE user=? ORDER BY created")
      .bind(found.user)
      .all();
    return c.json({ id, key, user: found.user, space: row.id, rp: here.rp, origin: here.origin, passkeys: passkeys.results });
  }
  const bearer = c.req.header("authorization")?.match(/^Bearer (xr_.+)$/)?.[1];
  const me =
    bearer &&
    (await db
      .prepare("UPDATE runners SET seen=? WHERE key=? AND EXISTS(SELECT 1 FROM spaces WHERE id=runners.space AND owner IS NOT NULL) RETURNING id,space")
      .bind(now, await sha256(bearer))
      .first<{ id: string; space: string }>());
  if (!me) throw refuse("This runner is not paired, or it was revoked.", 401);
  if (!allowed("runner", step)) throw refuse("A runner cannot do that.", 403);
  if (step === "propose") {
    const p = proposal.parse(body);
    await sweep(db, me.space, now);
    const job = await create(db, me.space, {
      kind: p.action, repository: p.repository, domain: "", environment: "",
      steps: [{ action: p.action, plan: p.plan }], ms: 86400000, runner: me.id,
    }, now);
    if (!job) throw refuse("This workspace has too many open jobs.", 409);
    await prepare(db, { job, n: 0, space: me.space }, p);
    return c.json({ job });
  }
  if (step === "claim") return c.json({ step: (await claim(db, me.space, me.id, lease, now)) ?? null });
  if (step === "unknown") {
    await sweep(db, me.space, now);
    const { results } = await db
      .prepare(
        "SELECT s.job,s.n,s.action,s.plan,s.base,s.target,j.repository FROM steps s JOIN jobs j ON j.id=s.job WHERE s.space=? AND s.status='unknown' AND " + mine,
      )
      .bind(me.space, me.id)
      .all();
    return c.json({ steps: results });
  }
  const { job, n } = at.parse(body);
  if (step === "settle") {
    const input = z.object({ happened: z.boolean(), evidence: z.string().max(2000) }).parse(body);
    const own = await db
      .prepare("SELECT 1 FROM jobs j WHERE j.id=? AND j.space=? AND " + mine)
      .bind(job, me.space, me.id)
      .first();
    if (!own) throw refuse("Another runner asked for that job.", 403);
    return c.json({ ok: await settle(db, { job, n, space: me.space }, input.happened, input.evidence) });
  }
  const held = await db
    .prepare(
      `SELECT s.job,s.n,s.space,s.action,s.plan,s.hash,s.attempts,j.repository,j.domain,j.environment
       FROM steps s JOIN jobs j ON j.id=s.job WHERE s.job=? AND s.n=? AND s.space=? AND s.holder=? AND s.status='running'`,
    )
    .bind(job, n, me.space, me.id)
    .first<Step>();
  if (!held) throw refuse("This runner does not hold that step.", 409);
  if (step === "approval") {
    const approval = await db
      .prepare("SELECT text,response FROM approvals WHERE job=? AND n=? AND space=? AND status='approved'")
      .bind(job, n, me.space)
      .first<{ text: string; response: string }>();
    return c.json({ approval: approval && { text: approval.text, response: JSON.parse(approval.response) } });
  }
  if (step === "authorize")
    return c.json({ ok: await authorize(db, held, me.id, z.object({ live }).parse(body).live, now) });
  if (step === "finish") {
    const input = z.object({ ok: z.boolean(), output: z.string().max(20000) }).parse(body);
    return c.json({ ok: await finish(db, held, me.id, input, now) });
  }
  throw refuse("That request is not valid.");
});
