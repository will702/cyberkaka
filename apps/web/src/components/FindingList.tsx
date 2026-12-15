import React from "react";
import {
  ArrowUpRight,
  FileCode,
  Info,
  Warning,
  WarningOctagon,
} from "@phosphor-icons/react";
import type { Finding } from "../../../../packages/reports/index.ts";
import { LEVEL_LABELS } from "../lib/constants.ts";
import { displayFindingTitle, displayTool } from "../lib/localize.ts";

type FindingListProps = {
  rows: Finding[];
  highlightedId?: string;
  onHover?: (id: string) => void;
  onSelect: (finding: Finding) => void;
  emptyText?: string;
};

function SeverityIcon({ level }: { level: string }) {
  if (level === "error") {
    return <WarningOctagon weight="fill" aria-hidden="true" />;
  }
  if (level === "warning") {
    return <Warning weight="fill" aria-hidden="true" />;
  }
  return <Info weight="fill" aria-hidden="true" />;
}

export function FindingList({
  rows,
  highlightedId = "",
  onHover,
  onSelect,
  emptyText = "No matching findings in this view.",
}: FindingListProps) {
  if (rows.length === 0) {
    return (
      <div className="xe-ledger">
        <p className="xe-empty">{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="xe-ledger">
      <div className="xe-ledger-head" aria-hidden="true">
        <span>Severity</span>
        <span>Finding</span>
        <span>Location</span>
        <span className="xe-ledger-head-right">Occurrences</span>
        <span />
      </div>

      {rows.map((f) => (
        <button
          key={f.key}
          type="button"
          className={
            "xe-ledger-row" + (highlightedId === f.id ? " highlighted" : "")
          }
          onMouseEnter={() => onHover?.(f.id)}
          onMouseLeave={() => onHover?.("")}
          onClick={() => onSelect(f)}
        >
          <span className={"xe-sev-cell " + f.level}>
            <SeverityIcon level={f.level} />
            {LEVEL_LABELS[f.level] ?? f.level}
          </span>

          <span className="xe-ledger-main">
            <span className="xe-ledger-title">{displayFindingTitle(f)}</span>
            <span className="xe-ledger-sub">
              <span className="xe-rule-code">{f.id}</span>
              <span className="xe-rule-code">{f.rule}</span>
              <span>{displayTool(f.tool)}</span>
              {f.conflict && (
                <span className="xe-conflict-inline">Conflict detected</span>
              )}
            </span>
          </span>

          <span className="xe-ledger-path">
            <FileCode weight="regular" aria-hidden="true" />
            <span className="truncate">
              {f.path}
              {f.line ? ":" + f.line : ""}
            </span>
          </span>

          <span className="xe-ledger-refs">
            {f.refs.length} {f.refs.length === 1 ? "occurrence" : "occurrences"}
          </span>

          <ArrowUpRight
            weight="bold"
            className="xe-row-arrow"
            aria-hidden="true"
          />
        </button>
      ))}
    </div>
  );
}
