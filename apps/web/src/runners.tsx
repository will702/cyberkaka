import { useCallback, useEffect, useState } from "react";
import { startAuthentication } from "@simplewebauthn/browser";
import type { View } from "../../../packages/shared/state.ts";
import { request } from "./lib.ts";
import { Code } from "./parts.tsx";

type Step = { n: number; action: string; plan: string; hash: string; status: string; gate: string; output: string | null };
type Info = {
  runners: { id: string; name: string; seen: number | null }[];
  jobs: { id: string; kind: string; repository: string; status: string; steps: Step[] }[];
};
const post = (step: string, body: object) => request(step, body);
const open = ["queued", "running", "unknown"];
const words: Record<string, string> = {
  queued: "Waiting", running: "Running", unknown: "Result unknown", done: "Done", failed: "Failed", cancelled: "Cancelled",
};
const ago = (time: number | null) =>
  !time ? "never seen" : Date.now() - time < 60000 ? "online" : "last seen " + new Date(time).toLocaleString("en-GB");

/** Only shown when signed in on a server that runs jobs. */
export function Runners({ state }: { state: View }) {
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
        container there, without your credentials. A push needs your passkey
        every time, and the runner checks that signature itself.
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
