import React, { useState } from "react";
import {
  AlertTriangle,
  ChevronRight,
  Layers,
  Search,
  RotateCcw,
} from "lucide-react";
import type { Finding } from "../../../packages/reports/index.ts";
import { severityLabel } from "./ui.ts";

type FilterKey = "all" | "error" | "warning" | "note" | "conflict";

export function FindingsList({
  rows,
  onSelect,
  emptyHint,
  note,
}: {
  rows: Finding[];
  onSelect: (f: Finding) => void;
  emptyHint?: string;
  note?: (f: Finding) => string;
}) {
  return (
    <div className="list">
      {rows.length === 0 && (
        <div className="pad flex items-center justify-between gap-3 flex-wrap">
          <span style={{ color: "var(--text-muted)", fontSize: 13 }}>
            {emptyHint ?? "Tidak ada temuan."}
          </span>
        </div>
      )}
      {rows.map((f) => (
        <button
          type="button"
          className="row"
          key={f.key}
          onClick={() => onSelect(f)}
        >
          <span className={"level " + f.level}>{severityLabel(f.level)}</span>
          <span className="grow min-w-0">
            <span className="row-title">{f.title}</span>
            <span className="row-meta mono">
              {f.id} · {f.rule} · {f.path}
              {f.line ? ":" + f.line : ""}
            </span>
            {note?.(f) && <span className="row-note">{note(f)}</span>}
          </span>
          {f.conflict && (
            <span className="conflict-pill">
              <AlertTriangle style={{ width: 12, height: 12 }} />
              Konflik
            </span>
          )}
          <span className="refs">
            <Layers style={{ width: 14, height: 14 }} />
            {f.refs.length} bukti
          </span>
          <ChevronRight
            aria-hidden="true"
            style={{ color: "var(--text-muted)" }}
          />
        </button>
      ))}
    </div>
  );
}

export function FindingsPanel({
  findings,
  query,
  onQueryChange,
  onSelect,
  searchRef,
}: {
  findings: Finding[];
  query: string;
  onQueryChange: (q: string) => void;
  onSelect: (f: Finding) => void;
  searchRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const [filter, setFilter] = useState<FilterKey>("all");

  const filters = [
    ["all", "Semua", findings.length],
    ["error", "Galat", findings.filter((f) => f.level === "error").length],
    ["warning", "Peringatan", findings.filter((f) => f.level === "warning").length],
    ["note", "Catatan", findings.filter((f) => f.level === "note").length],
    ["conflict", "Konflik", findings.filter((f) => f.conflict).length],
  ] as const;

  const filtered = findings.filter((f) => {
    if (filter === "conflict" && !f.conflict) return false;
    if (
      (filter === "error" || filter === "warning" || filter === "note") &&
      f.level !== filter
    ) {
      return false;
    }
    if (!query.trim()) return true;
    return [f.rule, f.title, f.path, f.id, f.tool]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase());
  });

  const hasActiveFilter = filter !== "all" || query.trim().length > 0;

  return (
    <section className="panel" aria-label="Daftar temuan keamanan">
      <div className="toolbar">
        <div className="filter-chips" role="group" aria-label="Filter temuan">
          {filters.map(([key, label, count]) =>
            key === "all" || count || filter === key ? (
              <button
                type="button"
                key={key}
                className={"filter " + key}
                aria-pressed={filter === key}
                onClick={() => setFilter(filter === key ? "all" : key)}
              >
                {key === "conflict" && <AlertTriangle />}
                {label} <span className="num">{count}</span>
              </button>
            ) : null,
          )}
        </div>
        <label className="search-box">
          <Search style={{ width: 15, height: 15 }} />
          <input
            ref={searchRef}
            type="search"
            aria-label="Cari temuan"
            placeholder="Cari temuan, aturan, berkas…"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
          />
          <kbd className="kbd-hint mono" aria-hidden="true">
            /
          </kbd>
        </label>
      </div>

      {hasActiveFilter && (
        <div className="filter-result">
          <span role="status">{filtered.length} temuan cocok</span>
          <button type="button" className="link" onClick={() => {
            setFilter("all");
            onQueryChange("");
          }}>
            <RotateCcw /> Reset filter
          </button>
        </div>
      )}
      <FindingsList
        rows={filtered}
        onSelect={onSelect}
        emptyHint={
          hasActiveFilter
            ? "Tidak ada temuan yang cocok dengan filter saat ini."
            : "Belum ada temuan pada ruang kerja."
        }
      />
    </section>
  );
}
