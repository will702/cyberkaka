import React from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle,
  FileCode,
  Info,
  Warning,
  WarningOctagon,
  X,
  XCircle,
} from "@phosphor-icons/react";
import type { View } from "../../../../packages/shared/state.ts";
import type { Finding } from "../../../../packages/reports/index.ts";
import { LEVEL_LABELS } from "../lib/constants.ts";
import { displayDraft, displayFindingTitle } from "../lib/localize.ts";

type ApprovalViewProps = {
  state: View;
  busy: boolean;
  onNavigate: (page: number) => void;
  onSelectFinding: (finding: Finding) => void;
  onDecide: (payload: object) => void;
};

function SeverityGlyph({ level }: { level: string }) {
  if (level === "error") {
    return <WarningOctagon weight="fill" aria-hidden="true" />;
  }
  if (level === "warning") {
    return <Warning weight="fill" aria-hidden="true" />;
  }
  return <Info weight="fill" aria-hidden="true" />;
}

export function ApprovalView({
  state,
  busy,
  onNavigate,
  onSelectFinding,
  onDecide,
}: ApprovalViewProps) {
  const { run, findings, decisions } = state;

  if (!run) {
    return (
      <div className="xe-empty-stage">
        <p>
          No triage proposals exist for the active report yet. Run triage from
          Overview to generate verified candidates.
        </p>
        <button
          type="button"
          className="xe-btn xe-btn-primary"
          onClick={() => onNavigate(0)}
        >
          Go to Overview
          <ArrowRight weight="bold" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const pendingDrafts = run.drafts.filter(
    (d) => !decisions.some((v) => v.id === d.id),
  );
  const decidedDrafts = run.drafts.filter((d) =>
    decisions.some((v) => v.id === d.id),
  );

  return (
    <div className="xe-stack">
      <div className="xe-approval-summary">
        <p>
          <strong>{pendingDrafts.length} pending</strong> review,{" "}
          <strong>{decidedDrafts.length} decided</strong> out of{" "}
          {run.drafts.length} proposals.
        </p>
        {pendingDrafts.length === 0 && (
          <button
            type="button"
            className="xe-btn xe-btn-primary xe-btn-sm"
            onClick={() => onNavigate(3)}
          >
            Open tickets
            <ArrowRight weight="bold" aria-hidden="true" />
          </button>
        )}
      </div>

      {pendingDrafts.length > 0 && (
        <div className="xe-review-stack">
          {pendingDrafts.map((rawDraft) => {
            const d = displayDraft(rawDraft);
            const f = findings.find((v) => v.id === d.id)!;

            return (
              <article key={state.report + d.id} className="xe-review-card">
                <div className="xe-review-context">
                  <div className="xe-review-meta">
                    <span className={"xe-sev-cell " + f.level}>
                      <SeverityGlyph level={f.level} />
                      {LEVEL_LABELS[f.level] ?? f.level}
                    </span>
                    <span className="xe-rule-code">{d.id}</span>
                    <span className="xe-rule-code">{f.rule}</span>
                  </div>

                  <h3>{displayFindingTitle(f)}</h3>

                  <p className="xe-review-path">
                    <FileCode weight="regular" aria-hidden="true" />
                    <span>
                      {f.path}
                      {f.line ? ":" + f.line : ""}
                    </span>
                  </p>

                  <p className="xe-review-why">{d.why}</p>

                  <button
                    type="button"
                    className="xe-inline-link"
                    onClick={() => onSelectFinding(f)}
                  >
                    Inspect raw SARIF evidence
                    <ArrowUpRight weight="bold" aria-hidden="true" />
                  </button>
                </div>

                <form
                  className="xe-form"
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
                  <label className="xe-label">
                    Assigned owner
                    <input
                      className="xe-input"
                      name="owner"
                      maxLength={60}
                      defaultValue={d.owner}
                      required
                    />
                  </label>
                  <label className="xe-label">
                    Remediation plan
                    <textarea
                      className="xe-textarea"
                      name="action"
                      maxLength={450}
                      defaultValue={d.action}
                      required
                    />
                  </label>
                  <label className="xe-label">
                    Verification criteria
                    <textarea
                      className="xe-textarea"
                      name="check"
                      maxLength={450}
                      defaultValue={d.check}
                      required
                    />
                  </label>
                  <div className="xe-btn-row">
                    <button
                      type="submit"
                      className="xe-btn xe-btn-primary"
                      value="approved"
                      disabled={busy}
                    >
                      <Check weight="bold" aria-hidden="true" />
                      Approve & open ticket
                    </button>
                    <button
                      type="submit"
                      className="xe-btn xe-btn-decline"
                      value="rejected"
                      disabled={busy}
                    >
                      <X weight="bold" aria-hidden="true" />
                      Decline
                    </button>
                  </div>
                </form>
              </article>
            );
          })}
        </div>
      )}

      {decidedDrafts.length > 0 && (
        <section className="xe-section">
          <h2 className="xe-decided-heading">Completed Decisions</h2>
          <div className="xe-decided-ledger">
            {decidedDrafts.map((rawDraft) => {
              const d = displayDraft(rawDraft);
              const f = findings.find((v) => v.id === d.id)!;
              const decision = decisions.find((v) => v.id === d.id)!;

              return (
                <div key={state.report + d.id} className="xe-decided-row">
                  <span className="xe-rule-code">{d.id}</span>
                  <div>
                    <span className="xe-decided-title">
                      {displayFindingTitle(f)}
                    </span>
                    <span className="xe-decided-owner">
                      {displayDraft(decision).owner}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="xe-inline-link"
                    onClick={() => onSelectFinding(f)}
                  >
                    Evidence
                    <ArrowUpRight weight="bold" aria-hidden="true" />
                  </button>
                  <span
                    className={
                      "xe-verdict " +
                      (decision.ticket ? "approved" : "rejected")
                    }
                  >
                    {decision.ticket ? (
                      <CheckCircle weight="fill" aria-hidden="true" />
                    ) : (
                      <XCircle weight="fill" aria-hidden="true" />
                    )}
                    {decision.ticket
                      ? `Approved (${decision.ticket})`
                      : "Declined"}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
