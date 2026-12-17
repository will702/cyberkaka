import React from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  ShieldAlert,
  X,
} from "lucide-react";
import type { Finding } from "../../../packages/reports/index.ts";
import type { Run } from "../../../packages/agent/index.ts";
import type { Decision } from "../../../packages/shared/state.ts";
import { severityLabel } from "./ui.ts";
import { ClassificationChips } from "./ClassificationChips.tsx";

export function ApprovalQueue({
  report,
  findings,
  run,
  decisions,
  busy,
  onInspect,
  onDecide,
  onStartReview,
  onOpenTickets,
}: {
  report: string;
  findings: Finding[];
  run?: Run;
  decisions: Decision[];
  busy: boolean;
  onInspect: (f: Finding) => void;
  onDecide: (payload: object) => void;
  onStartReview: () => void;
  onOpenTickets: () => void;
}) {
  if (!run) {
    return (
      <section className="card">
        <div className="flex items-start gap-3">
          <ShieldAlert style={{ color: "var(--accent)", marginTop: 2 }} />
          <div>
            <h3>Belum ada usulan dari agen</h3>
            <p
              style={{
                margin: "6px 0 16px",
                color: "var(--text-secondary)",
                fontSize: 13.5,
              }}
            >
              Jalankan analisis pada Tinjauan rilis agar agen Xenon meneliti
              bukti SARIF dan menyiapkan usulan tindakan untuk persetujuan Anda.
            </p>
            <button
              type="button"
              className="btn primary"
              onClick={onStartReview}
            >
              Mulai dari tinjauan rilis
              <ArrowRight />
            </button>
          </div>
        </div>
      </section>
    );
  }

  const decidedCount = run.drafts.filter((d) =>
    decisions.some((v) => v.id === d.id),
  ).length;
  const total = Math.max(run.drafts.length, 1);

  return (
    <div>
      <section className="card" style={{ marginTop: 0 }}>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3>Tinjau usulan agen</h3>
            <p
              style={{
                margin: "3px 0 0",
                color: "var(--text-secondary)",
                fontSize: 13,
              }}
            >
              Periksa bukti dan sesuaikan usulan sebelum menyetujui pembuatan tiket.
            </p>
          </div>
          <span className="count-pill mono">
            {decidedCount} / {run.drafts.length} diputuskan
          </span>
        </div>
        <div
          className="sev-bar"
          style={{ marginTop: 12 }}
          aria-hidden="true"
        >
          <span
            style={{
              width: (decidedCount / total) * 100 + "%",
              background: "var(--accent)",
            }}
          />
        </div>
      </section>

      {run.drafts.map((d) => {
        const f = findings.find((v) => v.id === d.id)!;
        const decision = decisions.find((v) => v.id === d.id);

        return (
          <section className="card proposal" key={report + d.id}>
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className={"level " + f.level}>
                  {severityLabel(f.level)}
                </span>
                <button
                  type="button"
                  className="link mono"
                  onClick={() => onInspect(f)}
                >
                  {d.id} · Lihat bukti
                  <ChevronRight style={{ width: 14, height: 14 }} />
                </button>
              </div>
              <span
                className="mono"
                style={{ fontSize: 12, color: "var(--text-muted)" }}
              >
                {f.path}
                {f.line ? ":" + f.line : ""}
              </span>
            </div>

            <h3 style={{ marginTop: 12, fontSize: 16 }}>{f.title}</h3>

            <ClassificationChips d={d} />

            <div className="callout">
              <strong className="flex items-center gap-1.5">
                Alasan prioritas agen
              </strong>
              <span>{d.why}</span>
            </div>

            {decision ? (
              <div className="flex items-center justify-between gap-3 flex-wrap mt-3">
                <span
                  className={
                    "status-banner " +
                    (decision.ticket ? "approved" : "rejected")
                  }
                >
                  {decision.ticket ? (
                    <Check style={{ width: 15, height: 15 }} />
                  ) : (
                    <X style={{ width: 15, height: 15 }} />
                  )}
                  {decision.ticket
                    ? "Disetujui · " + decision.ticket
                    : "Ditolak"}
                </span>
                {decision.ticket && (
                  <button
                    type="button"
                    className="link"
                    onClick={onOpenTickets}
                  >
                    Buka papan tiket
                    <ArrowRight style={{ width: 14, height: 14 }} />
                  </button>
                )}
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const status = (
                    (e.nativeEvent as SubmitEvent)
                      .submitter as HTMLButtonElement
                  )?.value;
                  if (status && !busy) {
                    onDecide({
                      ...Object.fromEntries(new FormData(e.currentTarget)),
                      id: d.id,
                      status,
                    });
                  }
                }}
              >
                <div className="grid md:grid-cols-2 gap-3">
                  <label>
                    Penanggung jawab
                    <input
                      name="owner"
                      maxLength={60}
                      defaultValue={d.owner}
                      required
                    />
                  </label>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-end",
                      paddingBottom: 12,
                      fontSize: 12,
                      color: "var(--text-muted)",
                    }}
                  >
                    Aturan <span className="mono ml-1">{f.rule}</span> ·{" "}
                    {f.refs.length} referensi bukti
                  </div>
                </div>
                <label>
                  Tindakan
                  <textarea
                    name="action"
                    maxLength={450}
                    defaultValue={d.action}
                    required
                  />
                </label>
                <label>
                  Kriteria penerimaan
                  <textarea
                    name="check"
                    maxLength={450}
                    defaultValue={d.check}
                    required
                  />
                </label>
                <div className="actions" style={{ marginTop: 14 }}>
                  <button
                    className="btn danger"
                    value="rejected"
                    disabled={busy}
                  >
                    <X />
                    Tolak
                  </button>
                  <button
                    className="btn primary"
                    value="approved"
                    disabled={busy}
                  >
                    <Check />
                    Setujui & buat tiket
                  </button>
                </div>
              </form>
            )}
          </section>
        );
      })}
    </div>
  );
}
