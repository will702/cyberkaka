import before from "../../fixtures/before.json" with { type: "json" };
import { parse } from "../../packages/reports/index.ts";
import { genesis, seal, sha256 as digest } from "../../packages/shared/seal.ts";
import type { State } from "../../packages/shared/state.ts";
import type { Env } from "./index.ts";
export const sample = async (): Promise<State> => ({
  project: "PasarKita",
  demo: true,
  report: crypto.randomUUID(),
  findings: await parse(before),
  tickets: [],
  decisions: [],
});
/** Insert a workspace with its first ledger entry. Returns its ID. */
export async function createSpace(
  db: D1Database,
  data: State,
  expires: number,
  owner?: string,
  token: string = crypto.randomUUID(),
) {
  const id = await digest(token),
    json = JSON.stringify(data),
    entry = {
      prev: genesis,
      version: 0,
      created: new Date().toISOString(),
      event: data.demo ? "Workspace opened with the PasarKita sample" : "Workspace opened",
      digest: await digest(json),
    };
  await db
    .prepare(
      "INSERT INTO spaces(id,data,event,expires,changed,digest,head,owner) VALUES(?,?,?,?,?,?,?,?)",
    )
    .bind(id, json, entry.event, expires, entry.created, entry.digest, await seal(entry), owner ?? null)
    .run();
  return id;
}
/** The only way a workspace changes: one sealed entry, and only if nobody else got there first. */
export async function change(
  db: D1Database,
  row: { id: string; version: number; head: string | null },
  next: { json: string; event: string; client?: string; owner?: string; expires?: number },
) {
  const entry = {
    prev: row.head ?? genesis,
    version: row.version + 1,
    created: new Date().toISOString(),
    event: next.event,
    digest: await digest(next.json),
  };
  return db
    .prepare(
      "UPDATE spaces SET data=?,event=?,changed=?,digest=?,head=?,version=version+1,client=coalesce(?,client),owner=coalesce(?,owner),expires=coalesce(?,expires) WHERE id=? AND version=?",
    )
    .bind(
      next.json,
      next.event,
      entry.created,
      entry.digest,
      await seal(entry),
      next.client ?? null,
      next.owner ?? null,
      next.expires ?? null,
      row.id,
      row.version,
    );
}
/** Delete a workspace with its log, lease and report copies. */
export async function erase(env: Pick<Env, "DB" | "REPORTS">, id: string) {
  let cursor: string | undefined;
  do {
    const page = await env.REPORTS.list({ prefix: id + "/", cursor });
    if (page.objects.length) await env.REPORTS.delete(page.objects.map((o) => o.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  await env.DB.batch(
    [
      "DELETE FROM history WHERE space=?",
      "DELETE FROM leases WHERE space=?",
      "DELETE FROM keys WHERE space=?",
      "DELETE FROM spaces WHERE id=?",
    ].map((sql) => env.DB.prepare(sql).bind(id)),
  );
}
