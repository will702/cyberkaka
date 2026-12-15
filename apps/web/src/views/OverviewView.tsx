import React, { useState } from "react";
import {
  ArrowRight,
  CaretDown,
  CheckCircle,
  Cpu,
  GitCommit,
  MagnifyingGlass,
  Sparkle,
  Timer,
} from "@phosphor-icons/react";
import type { View } from "../../../../packages/shared/state.ts";
import type { Finding } from "../../../../packages/reports/index.ts";
import { ANALYSIS_GOALS, FILTER_OPTIONS } from "../lib/constants.ts";
import {
  displayFindingTitle,
  displayMode,
  parseTraceStep,
} from "../lib/localize.ts";
import { InteractiveConstellation } from "../components/InteractiveConstellation.tsx";
import { FindingList } from "../components/FindingList.tsx";

type OverviewViewProps = {
  state: View;
  count: number;
  pendingCount: number;
  goal: string;
  query: string;
  busy: boolean;
  searchRef: React.RefObject<HTMLInputElement | null>;
  onGoalChange: (value: string) => void;
  onQueryChange: (value: string) => void;
  onAnalyze: () => void;
  onOpenEngine: () => void;
  onNavigate: (page: number) => void;
  onSelectFinding: (finding: Finding) => void;
};

export function OverviewView({
  state,
  count,
  pendingCount,
  goal,
  query,
  busy,
  searchRef,
  onGoalChange,
  onQueryChange,
  onAnalyze,
  onOpenEngine,
  onNavigate,
  onSelectFinding,
}: OverviewViewProps) {
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [hoveredId, setHoveredId] = useState<string>("");
  const { findings, run, tickets } = state;

  const openTickets = tickets.filter((t) => !t.done).length;
  const errorCount = findings.filter((f) => f.level === "error").length;
  const warningCount = findings.filter((f) => f.level === "warning").length;

  const filtered = findings.filter((f) => {
    const matchesLevel = levelFilter === "all" || f.level === levelFilter;
    const matchesQuery = [
      f.rule,
      displayFindingTitle(f),
      f.path,
      f.id,
      f.tool,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase());
    return matchesLevel && matchesQuery;
  });

  const isGemini = run ? run.mode === "Gemini" : state.ai;

  return (
    <div className="xe-stack">
      <section className="xe-hero">
        <div className="xe-hero-copy">
          <button
            type="button"
            className="xe-hero-tag"
            onClick={onOpenEngine}
          >
            {isGemini ? (
              <Sparkle weight="fill" aria-hidden="true" />
            ) : (
              <Cpu weight="regular" aria-hidden="true" />
            )}
            <span>{displayMode(run?.mode, state.ai)}</span>
          </button>

          <h1>
            {findings.length} unique findings distilled from {count} scanner
            alerts.
          </h1>

          <p className="xe-hero-lead">
            {run
              ? `${pendingCount} prioritized ${pendingCount === 1 ? "proposal awaits" : "proposals await"} human sign-off before remediation tickets open.`
              : `${count - findings.length} duplicate entries collapsed automatically. Launch triage to rank release blockers with verifiable SARIF evidence.`}
          </p>

          <div className="xe-hero-actions">
            {run ? (
              <button
                type="button"
                className="xe-btn xe-btn-primary"
                onClick={() => onNavigate(pendingCount ? 2 : 3)}
              >
                {pendingCount ? "Review proposals" : "Open tickets"}
                <ArrowRight weight="bold" aria-hidden="true" />
              </button>
            ) : (
              <>
                <div className="xe-select-wrap">
                  <select
                    className="xe-select"
                    aria-label="Triage objective"
                    value={goal}
                    onChange={(e) => onGoalChange(e.target.value)}
                  >
                    {ANALYSIS_GOALS.map((g) => (
                      <option key={g.wire} value={g.wire}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                  <CaretDown
                    weight="bold"
                    className="xe-select-caret"
                    aria-hidden="true"
                  />
                </div>
                <button
                  type="button"
                  className="xe-btn xe-btn-primary"
                  disabled={busy || !count}
                  onClick={onAnalyze}
                >
                  {busy ? "Running triage..." : "Run triage"}
                  <ArrowRight weight="bold" aria-hidden="true" />
                </button>
              </>
            )}
            <button
              type="button"
              className="xe-btn xe-btn-ghost"
              onClick={() => onNavigate(1)}
            >
              Browse findings
            </button>
          </div>
        </div>

        <InteractiveConstellation
          findings={findings}
          scanning={busy}
          hoveredId={hoveredId}
          onHoverFinding={setHoveredId}
          onSelectFinding={onSelectFinding}
        />
      </section>

      <section className="xe-ribbon" aria-label="Release telemetry">
        <button
          type="button"
          className="xe-metric"
          onClick={() => onNavigate(1)}
        >
          <span className="xe-metric-num">{findings.length}</span>
          <span className="xe-metric-label">Unique findings</span>
          <span className="xe-metric-note">From {count} SARIF entries</span>
        </button>

        <button
          type="button"
          className="xe-metric"
          onClick={() => onNavigate(1)}
        >
          <span className="xe-metric-num">{errorCount + warningCount}</span>
          <span className="xe-metric-label">Critical & warnings</span>
          <span className="xe-metric-note">
            {errorCount} critical, {warningCount} warnings
          </span>
        </button>

        <button
          type="button"
          className="xe-metric"
          onClick={() => onNavigate(2)}
        >
          <span className="xe-metric-num">{pendingCount}</span>
          <span className="xe-metric-label">Awaiting review</span>
          <span className="xe-metric-note">
            {run ? "Human sign-off required" : "Run triage to generate"}
          </span>
        </button>

        <button
          type="button"
          className="xe-metric"
          onClick={() => onNavigate(3)}
        >
          <span className="xe-metric-num">{openTickets}</span>
          <span className="xe-metric-label">Open tickets</span>
          <span className="xe-metric-note">
            {tickets.length} tracked across builds
          </span>
        </button>
      </section>

      {run && (
        <section className="xe-trace-band">
          <div className="xe-band-head">
            <h2 className="xe-band-title">Execution Trace</h2>
            <div className="xe-meta-cluster">
              <span className="xe-ui-chip">
                <GitCommit weight="regular" aria-hidden="true" />
                {run.trace.length} steps
              </span>
              <span className="xe-ui-chip">
                <Timer weight="regular" aria-hidden="true" />
                {run.duration} ms
              </span>
            </div>
          </div>
          <div className="xe-trace-row">
            {run.trace.map((raw, i) => {
              const step = parseTraceStep(raw);
              return (
                <div key={i} className="xe-trace-node">
                  <span className="xe-trace-fn">
                    <CheckCircle weight="fill" aria-hidden="true" />
                    {step.fn}
                  </span>
                  <span className="xe-trace-desc">{step.detail}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="xe-section">
        <div className="xe-toolbar">
          <h2 className="xe-band-title">Active Findings</h2>
          <div className="xe-toolbar-right">
            <div
              className="xe-seg-group"
              role="group"
              aria-label="Filter by severity"
            >
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className={
                    "xe-seg-btn" + (levelFilter === opt.key ? " active" : "")
                  }
                  onClick={() => setLevelFilter(opt.key)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <label className="xe-search-wrap">
              <MagnifyingGlass weight="regular" aria-hidden="true" />
              <input
                ref={searchRef}
                className="xe-search-input"
                type="search"
                aria-label="Search findings"
                placeholder="Filter findings (press /)"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
              />
            </label>
          </div>
        </div>

        <FindingList
          rows={filtered}
          highlightedId={hoveredId}
          onHover={setHoveredId}
          onSelect={onSelectFinding}
        />
      </section>
    </div>
  );
}
