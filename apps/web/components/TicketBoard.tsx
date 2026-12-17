import React from "react";
import { CheckCircle2, ChevronRight, CircleDot, RotateCcw } from "lucide-react";
import type { Finding } from "../../../packages/reports/index.ts";
import type { View } from "../../../packages/shared/state.ts";
import type { Verification } from "../../../packages/agent/verify.ts";
import {
  severityLabel,
  verdictColors,
  verdictFor,
  verdictLabel,
} from "./ui.ts";
import { ClassificationChips } from "./ClassificationChips.tsx";

function VerdictNote({
  verification,
  id,
}: {
  verification?: Verification;
  id: string;
}) {
  const verdict = verdictFor(verification, id, "persistent");
  if (!verdict) return null;
  return (
    <div
      className="callout"
      style={{ borderLeftColor: verdictColors[verdict.verdict] }}
    >
      <strong>Penilaian agen · {verdictLabel(verdict.verdict)}</strong>
      <span>{verdict.note}</span>
    </div>
  );
}

export function TicketBoard({
  tickets,
  verification,
  busy,
  onInspect,
  onToggleDone,
}: {
  tickets: View["tickets"];
  verification?: Verification;
  busy: boolean;
  onInspect: (f: Finding) => void;
  onToggleDone: (ticket: string, done: boolean) => void;
}) {
  return (
    <div className="grid md:grid-cols-2 gap-5">
      {[false, true].map((done) => {
        const rows = tickets.filter((t) => t.done === done);
        return (
          <div key={String(done)}>
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
              <div className="flex items-center gap-2">
                {done ? (
                  <CheckCircle2 style={{ color: "var(--sev-ok)" }} />
                ) : (
                  <CircleDot style={{ color: "var(--accent)" }} />
                )}
                <h3>{done ? "Selesai" : "Terbuka"}</h3>
              </div>
              <span className="count-pill">{rows.length}</span>
            </div>

            {rows.length === 0 && (
              <div className="empty-col">
                {done
                  ? "Belum ada tiket yang ditutup."
                  : "Belum ada tiket terbuka."}
              </div>
            )}

            {rows.map((t) => (
              <article className="ticket-card" key={t.ticket}>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <button
                    type="button"
                    className="link mono"
                    onClick={() => onInspect(t.finding)}
                  >
                    {t.ticket} · {t.owner}
                    <ChevronRight style={{ width: 14, height: 14 }} />
                  </button>
                  <span className={"level " + t.finding.level}>
                    {severityLabel(t.finding.level)}
                  </span>
                </div>

                <h3 style={{ marginTop: 10 }}>{t.finding.title}</h3>

                <ClassificationChips d={t} />

                <div
                  style={{
                    marginTop: 10,
                    paddingTop: 10,
                    borderTop: "1px solid var(--border)",
                    fontSize: 13,
                    color: "var(--text-secondary)",
                  }}
                >
                  <div style={{ marginBottom: 8 }}>
                    <span className="ticket-label">Tindakan</span>
                    {t.action}
                  </div>
                  <div>
                    <span className="ticket-label">Kriteria penerimaan</span>
                    {t.check}
                  </div>
                </div>

                <VerdictNote verification={verification} id={t.finding.id} />

                <div style={{ marginTop: 14 }}>
                  <button
                    type="button"
                    className="btn"
                    disabled={busy || !t.ticket}
                    onClick={() => t.ticket && onToggleDone(t.ticket, !done)}
                  >
                    {done ? (
                      <>
                        <RotateCcw style={{ width: 14, height: 14 }} />
                        Buka kembali
                      </>
                    ) : (
                      "Konfirmasi selesai"
                    )}
                  </button>
                </div>
              </article>
            ))}
          </div>
        );
      })}
    </div>
  );
}
