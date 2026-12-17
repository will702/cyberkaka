import type { View } from "../../../packages/shared/state.ts";
import type { Finding } from "../../../packages/reports/index.ts";
import { place, plural, verdictFor, verdicts, type Sync } from "./lib.ts";
import { Level } from "./parts.tsx";

export function Tickets({
  state,
  busy,
  sync,
  onOpen,
}: {
  state: View;
  busy: string;
  sync: Sync;
  onOpen: (f: Finding) => void;
}) {
  const open = state.tickets.filter((t) => !t.done),
    done = state.tickets.filter((t) => t.done);
  const list = (rows: View["tickets"]) =>
    rows.map((t) => {
      // Finding IDs restart with each import, so verdicts only fit this report.
      const verdict =
        t.report === state.report
          ? verdictFor(state.verification, t.finding.id)
          : undefined;
      return (
        <article key={t.ticket} className="ticket">
          <div>
            <p className="ticket-id">{t.ticket}</p>
            <Level level={t.finding.level} />
          </div>
          <div>
            <h3>{t.finding.title}</h3>
            <code>{place(t.finding)}</code>
            <dl>
              <div>
                <dt>Owner</dt>
                <dd>{t.owner}</dd>
              </div>
              <div>
                <dt>What to do</dt>
                <dd>{t.action}</dd>
              </div>
              <div>
                <dt>How to check it is fixed</dt>
                <dd>{t.check}</dd>
              </div>
              {verdict && (
                <div>
                  <dt>Latest fix check</dt>
                  <dd>
                    {verdicts[verdict.verdict] ?? verdict.verdict}.{" "}
                    {verdict.note}
                  </dd>
                </div>
              )}
            </dl>
          </div>
          <div className="actions">
            <button
              type="button"
              className="button quiet"
              disabled={!!busy}
              onClick={() => sync("ticket", { ticket: t.ticket, done: !t.done })}
            >
              {t.done ? "Reopen" : "Confirm fixed"}
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => onOpen(t.finding)}
            >
              See the evidence
            </button>
          </div>
        </article>
      );
    });
  return (
    <>
      <div className="page-head">
        <h1>Tickets</h1>
        <p>
          {state.tickets.length
            ? plural(open.length, "open ticket") +
              ". Only a person can open or close one."
            : "A ticket opens when you approve a proposal."}
        </p>
      </div>
      {!state.tickets.length && (
        <p className="empty">
          No tickets yet. <a href="#console/review">Review proposals</a>
        </p>
      )}
      {open.length > 0 && <section aria-label="Open tickets">{list(open)}</section>}
      {done.length > 0 && (
        <section aria-labelledby="fixed-title">
          <h2 id="fixed-title">Confirmed fixed</h2>
          {list(done)}
        </section>
      )}
    </>
  );
}
