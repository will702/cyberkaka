import React from "react";
import {
  ArrowCounterClockwise,
  ArrowUpRight,
  Check,
  CheckCircle,
  Kanban,
  User,
} from "@phosphor-icons/react";
import type { View } from "../../../../packages/shared/state.ts";
import type { Finding } from "../../../../packages/reports/index.ts";
import { displayDraft, displayFindingTitle } from "../lib/localize.ts";

type TicketsViewProps = {
  tickets: View["tickets"];
  busy: boolean;
  onSelectFinding: (finding: Finding) => void;
  onToggleTicket: (ticket: string | undefined, done: boolean) => void;
};

export function TicketsView({
  tickets,
  busy,
  onSelectFinding,
  onToggleTicket,
}: TicketsViewProps) {
  return (
    <div className="xe-kanban">
      {[false, true].map((done) => {
        const items = tickets.filter((t) => t.done === done);
        return (
          <section key={String(done)} className="xe-kanban-col">
            <div className="xe-kanban-head">
              <h2>
                {done ? (
                  <CheckCircle weight="duotone" aria-hidden="true" />
                ) : (
                  <Kanban weight="duotone" aria-hidden="true" />
                )}
                {done ? "Verified Closed" : "Open Remediation"}
              </h2>
              <span className="xe-ui-chip">{items.length}</span>
            </div>

            {items.length === 0 ? (
              <div className="xe-empty">
                {done
                  ? "No tickets have been verified closed yet."
                  : "No open remediation tickets."}
              </div>
            ) : (
              <div className="xe-ticket-stack">
                {items.map((rawTicket) => {
                  const localized = displayDraft(rawTicket);
                  return (
                    <article key={rawTicket.ticket} className="xe-ticket">
                      <div className="xe-ticket-top">
                        <button
                          type="button"
                          className="xe-inline-link"
                          onClick={() => onSelectFinding(rawTicket.finding)}
                        >
                          <span className="xe-code-inline">
                            {rawTicket.ticket}
                          </span>
                          <span>Evidence</span>
                          <ArrowUpRight weight="bold" aria-hidden="true" />
                        </button>
                        <span className="xe-ticket-owner">
                          <User weight="regular" aria-hidden="true" />
                          {localized.owner}
                        </span>
                      </div>

                      <h3>{displayFindingTitle(rawTicket.finding)}</h3>

                      <div className="xe-ticket-prose">
                        <div>
                          <span className="xe-prose-label">Action</span>
                          <p>{localized.action}</p>
                        </div>
                        <div>
                          <span className="xe-prose-label">Verification</span>
                          <p>{localized.check}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        className={
                          done
                            ? "xe-btn xe-btn-ghost xe-btn-sm"
                            : "xe-btn xe-btn-primary xe-btn-sm"
                        }
                        disabled={busy}
                        onClick={() => onToggleTicket(rawTicket.ticket, !done)}
                      >
                        {done ? (
                          <ArrowCounterClockwise
                            weight="bold"
                            aria-hidden="true"
                          />
                        ) : (
                          <Check weight="bold" aria-hidden="true" />
                        )}
                        {done ? "Reopen ticket" : "Confirm resolved"}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
