import { useCallback, useEffect, useState } from "react";
import { startAuthentication } from "@simplewebauthn/browser";
import type { View } from "../../../packages/shared/state.ts";
import { request, type Sync } from "./lib.ts";
import { Code } from "./parts.tsx";

type Step = { n: number; action: string; plan: string; hash: string; status: string; gate: string; output: string | null };
type Fix = {
  id: string; finding: string; branch: string | null; target: string | null; model: string;
  cause: string | null; summary: string | null; risk: string | null; reasons: string | null;
  stopped: string | null; verdict: string | null;
  states: { state: string; target: string; evidence: string }[];
};
type Info = {
  version: number;
  fixes: Fix[];
  runners: { id: string; name: string; seen: number | null }[];
  jobs: { id: string; kind: string; repository: string; status: string; steps: Step[] }[];
};
const post = (step: string, body: object) => request(step, body);
const open = ["queued", "running", "unknown"];
const words: Record<string, string> = {
  queued: "Waiting", running: "Running", unknown: "Result unknown", done: "Done", failed: "Failed", cancelled: "Cancelled",
};
const reached: Record<string, string> = {
  patched: "Patched", "test-verified": "Test-verified", proposed: "Pull request open", merged: "Merged",
};
/** GitHub addresses come from the runner. Anything else stays text. */
const link = (s: string) => /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+(?=$| )/.exec(s)?.[0];
const checks = (evidence: string) => {
  try {
    return (JSON.parse(evidence) as { check: string; ok: boolean }[]).map((p) => p.check + (p.ok ? " ✓" : "")).join(", ");
  } catch {
    return undefined;
  }
};
const ago = (time: number | null) =>
  !time ? "never seen" : Date.now() - time < 60000 ? "online" : "last seen " + new Date(time).toLocaleString("en-GB");

/** Only shown when signed in on a server that runs jobs. */
export function Runners({ state, busy: working, sync }: { state: View; busy: boolean; sync: Sync }) {
  const [info, setInfo] = useState<Info>();
  const [code, setCode] = useState("");
  const [known, setKnown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(
    () => request("jobs").then((v) => setInfo(v as unknown as Info), () => setInfo(undefined)),
    [],
  );
  useEffect(() => {
    void load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [load, state]);
  // Pairing, approvals and the runner itself write to the log, which makes this page out of date.
  const behind = !!info && info.version > state.version;
  useEffect(() => {
    if (behind && !working) void sync();
  }, [behind, working, sync]);
  if (!info) return null;
  const act = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      const { name, message } = e as Error;
      setError(name === "NotAllowedError" ? "The passkey request was cancelled or timed out." : message);
    } finally {
      await load();
      setBusy(false);
    }
  };
  const sign = async (options: unknown) => startAuthentication({ optionsJSON: options as never });
  const pair = async (name: string) => {
    await post("account/signin", await sign(await post("account/signin-options", {})));
    setKnown(info.runners.length);
    setCode(((await post("jobs/pair", { name })) as { code: string }).code);
  };
  const approve = async (job: string, s: Step) => {
    const { id, options } = (await post("jobs/approve-options", { job, n: s.n, hash: s.hash })) as unknown as { id: string; options: unknown };
    await post("jobs/approve", { id, response: await sign(options) });
  };
  // A code works once. When a new runner appears, it has been used.
  const unused = code && info.runners.length === known;
  const waiting = info.jobs.filter((j) => open.includes(j.status));
  const past = info.jobs.filter((j) => !open.includes(j.status)).slice(0, 5);
  return (
    <section aria-labelledby="runner-title">
      <h2 id="runner-title">Runner</h2>
      <p>
        A runner works on code on your own machine. Untrusted code runs in a
        container there, without your credentials. A push or pull request
        needs your passkey, and the runner checks that signature itself. Only on
        that machine can you allow pull requests for verified fixes without
        asking.
      </p>
      {error && <p className="alert" role="alert">{error}</p>}
      {info.runners.length > 0 && (
        <ul className="workspaces">
          {info.runners.map((r) => (
            <li key={r.id}>
              <span>{r.name}</span>
              <span className="hint">{ago(r.seen)}</span>
              <button type="button" className="text-button" disabled={busy} aria-label={"Revoke " + r.name} onClick={() => act(() => post("jobs/revoke", { id: r.id }))}>
                Revoke
              </button>
            </li>
          ))}
        </ul>
      )}
      {unused ? (
        <Code title="Run this, then enter the code. It works once, for 10 minutes.">
          {`node apps/cli/main.ts runner pair ${location.origin}\n${code}`}
        </Code>
      ) : (
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            const name = String(new FormData(e.currentTarget).get("name"));
            void act(() => pair(name));
          }}
        >
          <label>
            Name of the machine
            <input name="name" maxLength={60} required />
          </label>
          <button type="submit" className="button" disabled={busy}>Pair a runner</button>
        </form>
      )}
      {waiting.map((j) =>
        j.steps.map((s) => (
          <div key={j.id + s.n} className="job">
            <Code title={words[j.status] + " · " + s.action}>{s.plan}</Code>
            {j.status === "unknown" && <p className="alert">The runner stopped during this step. It will read the remote before anything else happens.</p>}
            <div className="actions">
              {s.status === "pending" && s.gate === "approve" && (
                <button type="button" className="button primary" disabled={busy} onClick={() => act(() => approve(j.id, s))}>
                  Approve with passkey
                </button>
              )}
              {j.status !== "unknown" && (
                <button type="button" className="button quiet" disabled={busy} onClick={() => act(() => post("jobs/cancel", { job: j.id }))}>
                  Cancel
                </button>
              )}
            </div>
          </div>
        )),
      )}
      {info.fixes.length > 0 && (
        <>
          <h3>Fixes</h3>
          <p>
            Each state needs its own evidence. A merged fix is not deployed, and
            no ticket closes by itself.
          </p>
          {info.fixes.map((f) => (
            <details key={f.id} open={!!f.reasons && !f.verdict}>
              <summary>
                {f.finding} · {f.states.length ? reached[f.states.at(-1)!.state] : f.reasons ? "Proposed as false positive" + (f.verdict ? ", " + f.verdict : "") : "Stopped"}
              </summary>
              <p className="hint">Written by {f.model}. Treat it as a claim, not as proof.</p>
              {f.reasons && <p>{f.reasons}</p>}
              {f.cause && <p>Cause: {f.cause}</p>}
              {f.summary && <p>Change: {f.summary}</p>}
              {f.risk && <p>Remaining risk: {f.risk}</p>}
              {f.stopped && <p>{f.stopped}</p>}
              {f.states.length > 0 && (
                <ul>
                  {f.states.map((s) => (
                    <li key={s.state}>
                      {reached[s.state]} at <code>{s.target.slice(0, 10)}</code>{" "}
                      {checks(s.evidence) ??
                        (link(s.evidence)
                          ? <a href={link(s.evidence)} rel="noreferrer">{s.evidence}</a>
                          : s.evidence)}
                    </li>
                  ))}
                </ul>
              )}
              {f.reasons && !f.verdict && (
                <div className="actions">
                  <button type="button" className="button primary" disabled={busy} onClick={() => act(() => post("jobs/judge", { fix: f.id, accept: true }))}>
                    Accept as false positive
                  </button>
                  <button type="button" className="button quiet" disabled={busy} onClick={() => act(() => post("jobs/judge", { fix: f.id, accept: false }))}>
                    Decline
                  </button>
                </div>
              )}
            </details>
          ))}
        </>
      )}
      {past.length > 0 && (
        <details>
          <summary>Recent work</summary>
          <ul>
            {past.map((j) => (
              <li key={j.id}>{words[j.status]} · {j.steps.map((s) => s.output ?? s.action).join(" · ")}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
