import { z } from "zod";
const label = z.string().trim().min(1).max(160);
const result = z.object({
  ruleId: label,
  level: z.enum(["error", "warning", "note", "none"]).optional(),
  message: z.object({ text: z.string().trim().min(1).max(3000) }),
  partialFingerprints: z
    .object({ primaryLocationLineHash: label })
    .optional()
    .catch(undefined),
  locations: z
    .array(
      z.object({
        physicalLocation: z.object({
          artifactLocation: z.object({ uri: label }),
          region: z
            .object({ startLine: z.number().int().positive() })
            .optional(),
        }),
      }),
    )
    .min(1)
    .max(1),
});
const report = z.object({
  version: z.literal("2.1.0"),
  runs: z
    .array(
      z.object({
        tool: z.object({ driver: z.object({ name: label }) }),
        results: z.array(result).max(200),
      }),
    )
    .min(1)
    .max(8),
});
export type Finding = {
  id: string;
  key: string;
  rule: string;
  tool: string;
  title: string;
  path: string;
  line?: number;
  level: string;
  refs: string[];
  conflict: boolean;
};
export const levels = ["error", "warning", "note", "none", "unknown"];
export function clean(s: string) {
  const out = s
    .replace(
      /(?:bearer\s+|(?:password|secret|token|api[_-]?key)\s*[:=]\s*)\S+|[\w.+-]+@[\w.-]+|[\w-]{28,}/gi,
      "[redacted]",
    )
    .replace(/[\x00-\x1f\u202a-\u202e]/g, " ");
  // Cut between words, so half a path or secret never survives.
  return out.length > 180 ? out.slice(0, 180).replace(/\s\S*$/, "") : out;
}
export async function parse(input: unknown) {
  const data = report.parse(input);
  const groups = new Map<string, Finding>();
  let count = 0;
  for (const [i, run] of data.runs.entries()) {
    const tool = run.tool.driver.name;
    for (const [j, r] of run.results.entries()) {
      if (++count > 200) throw new Error("limit");
      const {
        artifactLocation: { uri },
        region,
      } = r.locations[0].physicalLocation;
      const line = region?.startLine,
        fp = r.partialFingerprints?.primaryLocationLineHash;
      const identity = JSON.stringify([
        tool,
        r.ruleId,
        uri,
        fp || [line, r.message.text],
      ]);
      const key = Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(identity),
          ),
        ),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
      const level = r.level ?? "unknown",
        title = clean(r.message.text);
      const f = groups.get(key) ?? {
        id: "CK-" + (101 + groups.size),
        key,
        tool: clean(tool),
        rule: clean(r.ruleId),
        title,
        path: clean(uri.split(/[?#]/)[0]),
        line,
        level,
        refs: [] as string[],
        conflict: false,
      };
      if (f.level !== level || f.title !== title || f.line !== line)
        f.conflict = true;
      if (levels.indexOf(level) < levels.indexOf(f.level)) f.level = level;
      f.refs.push("runs[" + i + "].results[" + j + "]");
      groups.set(key, f);
    }
  }
  return [...groups.values()].sort(
    (a, b) => levels.indexOf(a.level) - levels.indexOf(b.level),
  );
}
/** Give a follow-up the baseline's IDs, and unused numbers to new findings. */
export function align(before: Finding[], after: Finding[]): Finding[] {
  const known = new Map(before.map((f) => [f.key, f.id]));
  let next = Math.max(100, ...before.map((f) => Number(f.id.slice(3))));
  return after.map((f) => ({ ...f, id: known.get(f.key) ?? "CK-" + ++next }));
}
export function compare(before: Finding[], after: Finding[]) {
  const old = new Set(before.map((f) => f.key)),
    next = new Set(after.map((f) => f.key));
  return {
    persistent: before.filter((f) => next.has(f.key)),
    missing: before.filter((f) => !next.has(f.key)),
    added: after.filter((f) => !old.has(f.key)),
  };
}
