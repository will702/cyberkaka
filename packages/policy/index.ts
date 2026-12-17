/** Who is asking. `owner` is a guest in their own workspace, `account` someone
 * signed in with a passkey. `agent:*` is a model: it may read and propose, never decide. */
export type Actor = "owner" | "account" | "client" | "agent:triage" | "agent:verify" | "agent:ask";
const read = ["project_context", "inventory", "evidence", "prior_decisions"];
const work = ["state", "proof", "import", "compare", "analyze", "verify"];
const own = [...work, "ask", "decide", "ticket", "key", "connect", "disconnect", "probe"];
const rules: Record<Actor, ReadonlySet<string>> = {
  owner: new Set([...own, "register"]),
  account: new Set([...own, "passkey", "open", "create", "remove", "save-key"]),
  client: new Set(work),
  "agent:triage": new Set([...read, "propose", "defer", "finish"]),
  "agent:verify": new Set([...read, "compare_reports", "verify"]),
  "agent:ask": new Set([...read, "compare_reports", "answer"]),
};
/** Actions that also need the passkey used within the last few minutes. */
const recent = new Set(["passkey", "remove", "save-key"]);
export const needsRecent = (action: string) => recent.has(action);
/** Anything not listed is denied, including actors and actions nobody has heard of. */
export const allowed = (actor: Actor, action: string): boolean =>
  Object.hasOwn(rules, actor) && rules[actor].has(action);
