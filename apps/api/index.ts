import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { getCookie, setCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import before from "../../fixtures/before.json" with { type: "json" };
import after from "../../fixtures/after.json" with { type: "json" };
import { align, parse, compare, redact } from "../../packages/reports/index.ts";
import { analyze, type Settings } from "../../packages/agent/index.ts";
import { verifyFixes } from "../../packages/agent/verify.ts";
import { ask } from "../../packages/agent/ask.ts";
import type { Prior } from "../../packages/agent/tools.ts";
import type { State, Decision } from "../../packages/shared/state.ts";
import { allowed } from "../../packages/policy/index.ts";
import { genesis, seal, sha256 as digest } from "../../packages/shared/seal.ts";
export type Env = Settings & {
  LIMIT: RateLimit;
  DB: D1Database;
  REPORTS: R2Bucket;
};
export const app = new Hono<{ Bindings: Env }>();
const bad = (message = "That request is not valid.") =>
  new HTTPException(400, { message });
const prior = (d: State): Prior[] => [
  ...d.tickets.map(
    (t): Prior => ({
      id: t.finding.id,
      rule: t.finding.rule,
      title: t.finding.title,
      status: t.status,
      owner: t.owner,
      action: t.action,
      check: t.check,
      ticket: t.ticket,
      done: t.done,
    }),
  ),
  ...d.decisions.flatMap((v): Prior[] => {
    const f = d.findings.find((x) => x.id === v.id);
    return f &&
      !v.ticket &&
      !d.rejections?.some((r) => r.id === v.id && r.report === d.report)
      ? [
          {
            id: f.id,
            rule: f.rule,
            title: f.title,
            status: v.status,
            owner: v.owner,
            action: v.action,
            check: v.check,
          },
        ]
      : [];
  }),
  ...(d.rejections ?? []).map(
    (r): Prior => ({
      id: r.id,
      rule: r.rule,
      title: r.title,
      status: r.status,
      owner: r.owner,
      action: r.action,
      check: r.check,
    }),
  ),
];
const scope = "xenon_session";
app.use(
  "/api/*",
  bodyLimit({
    maxSize: 1024 * 1024,
    onError: (c) => c.json({ error: "The report is larger than 1 MB." }, 413),
  }),
);
app.use("/api/*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  const origin = c.req.header("Origin");
  if (origin && origin !== new URL(c.req.url).origin)
    throw new HTTPException(403, { message: "Requests from another site are refused." });
  if (
    c.req.method === "POST" &&
    c.req.header("content-type") !== "application/json"
  )
    throw bad();
  if (c.req.method === "POST") {
    const budget = await c.env.LIMIT.limit({
      key: c.req.header("cf-connecting-ip") ?? "local",
    });
    if (!budget.success)
      throw new HTTPException(429, {
        message: "Too many requests. Wait a minute and try again.",
      });
  }
  await next();
});
app.get("/api/health", async (c) => {
  await c.env.DB.prepare("SELECT 1").first();
  return c.json({ ok: true });
});
app.post("/api/session", async (c) => {
  const token = crypto.randomUUID(),
    id = await digest(token);
  const data: State = {
    project: "PasarKita",
    demo: true,
    report: crypto.randomUUID(),
    findings: await parse(before),
    tickets: [],
    decisions: [],
  };
  const json = JSON.stringify(data),
    entry = {
      prev: genesis,
      version: 0,
      created: new Date().toISOString(),
      event: "Workspace opened with the PasarKita sample",
      digest: await digest(json),
    };
  await c.env.DB.prepare(
    "INSERT INTO spaces(id,data,event,expires,changed,digest,head) VALUES(?,?,?,?,?,?,?)",
  )
    .bind(
      id,
      json,
      entry.event,
      Date.now() + 30 * 86400000,
      entry.created,
      entry.digest,
      await seal(entry),
    )
    .run();
  setCookie(c, scope, token, {
    httpOnly: true,
    secure: c.req.url.startsWith("https:"),
    sameSite: "Strict",
    path: "/",
    maxAge: 2592000,
  });
  return c.json({ ok: true });
});
app.all("/api/:action", async (c) => {
  const action = c.req.param("action"),
    auth = c.req.header("authorization");
  const token = auth ? auth.match(/^Bearer (.+)$/)?.[1] : getCookie(c, scope);
  const db = c.env.DB;
  const row =
    token &&
    (await db
      .prepare(
        "SELECT * FROM spaces WHERE " +
          (auth ? "client" : "id") +
          "=? AND expires>?",
      )
      .bind(await digest(token), Date.now())
      .first<{
        id: string;
        version: number;
        data: string;
        head: string | null;
      }>());
  if (!row) throw new HTTPException(401, { message: "This workspace session has expired." });
  if (!allowed(auth ? "client" : "owner", action)) {
    if (!auth) throw bad();
    throw new HTTPException(403, {
      message: action === "ask" ? "Agent chat is only available on the web." : "Decisions can only be made on the web.",
    });
  }
  const { id, version } = row;
  const data: State = JSON.parse(row.data);
  if (action === "state" && c.req.method === "GET") {
    const history = (
      await db
        .prepare(
          "SELECT version,created,event,hash FROM history WHERE space=? ORDER BY version DESC LIMIT 50",
        )
        .bind(id)
        .all()
    ).results;
    return c.json({ ...data, version, ai: !!c.env.GEMINI_API_KEY, history });
  }
  if (action === "proof" && c.req.method === "GET") {
    const { results } = await db
      .prepare(
        "SELECT version,created,event,prev,digest,hash FROM history WHERE space=? AND version<=? ORDER BY version",
      )
      .bind(id, version)
      .all();
    return c.json({ entries: results, state: row.data });
  }
  if (c.req.method !== "POST") throw bad();
  const body = await c.req.json().catch(() => {
    throw bad();
  });
  if (!body || typeof body !== "object") throw bad();
  const stale = () =>
    new HTTPException(409, {
      message: "This workspace changed somewhere else. Reload to see the latest version.",
    });
  if (body.version !== version) throw stale();
  let event = "",
    key: string | undefined;
  if (action === "key") {
    key = crypto.randomUUID();
    event = "Client key replaced";
  } else if (action === "import" || action === "compare") {
    const demo = body.demo === true;
    const findings = await parse(
      demo ? (action === "import" ? before : after) : body.report,
    ).catch(() => {
      throw bad(
        "Use a SARIF 2.1.0 report with at most 8 runs and 200 results.",
      );
    });
    const report = crypto.randomUUID();
    await c.env.REPORTS.put(id + "/" + report, JSON.stringify(findings));
    if (action === "import") {
      data.demo = demo;
      data.findings = findings;
      data.report = report;
      delete data.run;
      delete data.after;
      delete data.verification;
      data.decisions = [];
      data.chat = [];
      event = "Report imported · " + findings.length + " findings · " + report;
    } else {
      data.after = align(data.findings, findings);
      delete data.verification;
      event =
        "Follow-up loaded · " +
        compare(data.findings, findings).missing.length +
        " not seen · " +
        report;
    }
  } else if (action === "analyze") {
    if (data.decisions.length)
      throw bad("Import a new report before running another analysis.");
    const input = z
      .object({
        goal: z.string().trim().min(1).max(300).optional(),
        maxProposals: z.number().int().min(1).max(20).optional(),
      })
      .parse({ goal: body.goal, maxProposals: body.maxProposals });
    const goal = input.goal ?? "Prioritize release risk";
    const list =
      goal === "Inspect conflicting evidence"
        ? [...data.findings].sort(
            (a, b) => Number(b.conflict) - Number(a.conflict),
          )
        : data.findings;
    data.run = await analyze(list, goal, c.env, {
      demo: data.demo,
      prior: prior(data),
      maxProposals: input.maxProposals ?? 3,
    }).catch(() => {
      throw new HTTPException(503, {
        message:
          "The analysis failed. Try again. Earlier decisions are still saved.",
      });
    });
    event =
      "Analysis by " + data.run.mode + " · " + data.run.trace.join(" → ");
  } else if (action === "verify") {
    if (!data.after) throw bad("Load a follow-up report first.");
    data.verification = await verifyFixes(data.findings, data.after, c.env, {
      demo: data.demo,
      prior: prior(data),
    }).catch(() => {
      throw new HTTPException(503, { message: "The fix check failed. Try again." });
    });
    event =
      "Fix check by " +
      data.verification.mode +
      " · " +
      data.verification.trace.join(" → ");
  } else if (action === "ask") {
    if (!c.env.GEMINI_API_KEY) throw bad("Agent chat needs a Gemini key.");
    const question = z.string().trim().min(1).max(500).parse(body.question);
    const message = await ask(question, data.chat ?? [], data.findings, c.env, {
      demo: data.demo,
      prior: prior(data),
      after: data.after,
    }).catch(() => {
      throw new HTTPException(503, { message: "The agent did not answer. Try again." });
    });
    data.chat = [...(data.chat ?? []), message].slice(-20);
    event = "Question to the agent · " + message.question.slice(0, 80);
  } else if (action === "decide") {
    const input = z
      .object({
        id: z.string(),
        status: z.enum(["approved", "rejected"]),
        owner: z.string().trim().min(1).max(60),
        action: z.string().trim().min(1).max(450),
        check: z.string().trim().min(1).max(450),
      })
      .parse(body);
    const draft = data.run?.drafts.find((d) => d.id === input.id);
    if (!draft || data.decisions.some((d) => d.id === input.id)) throw stale();
    const decision: Decision = { ...draft, ...input };
    const f = data.findings.find((f) => f.id === input.id)!;
    if (input.status === "approved") {
      decision.ticket = "TK-" + (data.tickets.length + 1);
      data.tickets.push({ ...decision, report: data.report, finding: f, done: false });
    } else {
      (data.rejections ??= []).push({
        ...decision,
        rule: f.rule,
        title: f.title,
        report: data.report,
      });
      if (data.rejections.length > 50) data.rejections.shift();
    }
    data.decisions.push(decision);
    event = [
      input.id +
        " " +
        input.status +
        (decision.ticket ? " as " + decision.ticket : ""),
      redact(input.owner),
      redact(input.action),
      redact(input.check),
      data.report,
    ].join(" · ");
  } else if (action === "ticket") {
    const ticket = data.tickets.find((t) => t.ticket === body.ticket);
    if (!ticket) throw bad();
    ticket.done = z.boolean().parse(body.done);
    event =
      ticket.ticket +
      (ticket.done ? " confirmed fixed" : " reopened");
  } else throw bad();
  const json = JSON.stringify(data);
  if (new TextEncoder().encode(json).length > 1500000)
    throw bad("This workspace is full.");
  const entry = {
    prev: row.head ?? genesis,
    version: version + 1,
    created: new Date().toISOString(),
    event,
    digest: await digest(json),
  };
  const update = await db
    .prepare(
      "UPDATE spaces SET data=?,event=?,changed=?,digest=?,head=?,version=version+1,client=coalesce(?,client) WHERE id=? AND version=?",
    )
    .bind(
      json,
      event,
      entry.created,
      entry.digest,
      await seal(entry),
      key ? await digest(key) : null,
      id,
      version,
    )
    .run();
  if (!update.meta.changes) throw stale();
  return c.json({ ok: true, key });
});
app.onError((e, c) => {
  if (e instanceof HTTPException) return c.json({ error: e.message }, e.status);
  if (e instanceof z.ZodError)
    return c.json({ error: "Check the fields and try again." }, 400);
  console.error(c.req.method, new URL(c.req.url).pathname, e);
  return c.json({ error: "The service is unavailable." }, 500);
});
/** Hapus ruang kedaluwarsa beserta riwayat dan salinan laporannya. */
export async function purge(
  env: Pick<Env, "DB" | "REPORTS">,
  now = Date.now(),
) {
  const { results } = await env.DB.prepare(
    "SELECT id FROM spaces WHERE expires<=?",
  )
    .bind(now)
    .all<{ id: string }>();
  for (const { id } of results) {
    let cursor: string | undefined;
    do {
      const page = await env.REPORTS.list({ prefix: id + "/", cursor });
      if (page.objects.length)
        await env.REPORTS.delete(page.objects.map((o) => o.key));
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
    await env.DB.prepare("DELETE FROM history WHERE space=?").bind(id).run();
    await env.DB.prepare("DELETE FROM spaces WHERE id=? AND expires<=?")
      .bind(id, now)
      .run();
  }
  return results.length;
}
export default {
  fetch: app.fetch,
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(purge(env).then((n) => console.log("purge", n)));
  },
} satisfies ExportedHandler<Env>;
