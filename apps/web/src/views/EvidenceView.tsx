import React, { useState } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";
import type { Finding } from "../../../../packages/reports/index.ts";
import { FILTER_OPTIONS } from "../lib/constants.ts";
import { displayFindingTitle, displayTool } from "../lib/localize.ts";
import { FindingList } from "../components/FindingList.tsx";

type EvidenceViewProps = {
  findings: Finding[];
  query: string;
  searchRef: React.RefObject<HTMLInputElement | null>;
  onQueryChange: (value: string) => void;
  onSelectFinding: (finding: Finding) => void;
};

export function EvidenceView({
  findings,
  query,
  searchRef,
  onQueryChange,
  onSelectFinding,
}: EvidenceViewProps) {
  const [levelFilter, setLevelFilter] = useState<string>("all");

  const counts = {
    refs: findings.reduce((acc, f) => acc + f.refs.length, 0),
    error: findings.filter((f) => f.level === "error").length,
    warning: findings.filter((f) => f.level === "warning").length,
    note: findings.filter((f) => f.level === "note").length,
  };

  const filtered = findings.filter((f) => {
    const matchesLevel = levelFilter === "all" || f.level === levelFilter;
    const matchesQuery = [
      f.rule,
      displayFindingTitle(f),
      f.path,
      f.id,
      displayTool(f.tool),
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase());
    return matchesLevel && matchesQuery;
  });

  return (
    <div className="xe-stack">
      <section className="xe-ribbon" aria-label="Evidence distribution">
        <div className="xe-metric">
          <span className="xe-metric-num">{counts.refs}</span>
          <span className="xe-metric-label">SARIF pointers</span>
          <span className="xe-metric-note">Indexed source references</span>
        </div>
        <div className="xe-metric">
          <span className="xe-metric-num">{counts.error}</span>
          <span className="xe-metric-label">Critical</span>
          <span className="xe-metric-note">Immediate release blockers</span>
        </div>
        <div className="xe-metric">
          <span className="xe-metric-num">{counts.warning}</span>
          <span className="xe-metric-label">Warning</span>
          <span className="xe-metric-note">Contextual engineering checks</span>
        </div>
        <div className="xe-metric">
          <span className="xe-metric-num">{counts.note}</span>
          <span className="xe-metric-label">Advisory</span>
          <span className="xe-metric-note">Hardening notes</span>
        </div>
      </section>

      <section className="xe-section">
        <div className="xe-toolbar">
          <h2 className="xe-band-title">
            Grouped Findings ({filtered.length})
          </h2>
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
                placeholder="Search ID, rule, or path (press /)"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
              />
            </label>
          </div>
        </div>
        <FindingList rows={filtered} onSelect={onSelectFinding} />
      </section>
    </div>
  );
}
