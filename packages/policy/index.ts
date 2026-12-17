/** Who is asking. `agent:*` is a model: it may read and propose, never decide. */
export type Actor = "owner" | "client" | "agent:triage" | "agent:verify" | "agent:ask";
const read = ["project_context", "inventory", "evidence", "prior_decisions"];
const work = ["state", "proof", "import", "compare", "analyze", "verify"];
const rules: Record<Actor, ReadonlySet<string>> = {
  owner: new Set([...work, "ask", "decide", "ticket", "key", "connect", "disconnect", "probe"]),
  client: new Set(work),
  "agent:triage": new Set([...read, "propose", "defer", "finish"]),
  "agent:verify": new Set([...read, "compare_reports", "verify"]),
  "agent:ask": new Set([...read, "compare_reports", "answer"]),
};
/** Anything not listed is denied, including actors and actions nobody has heard of. */
export const allowed = (actor: Actor, action: string): boolean =>
  Object.hasOwn(rules, actor) && rules[actor].has(action);
