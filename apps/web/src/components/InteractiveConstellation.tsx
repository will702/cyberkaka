import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Info,
  Stack,
  Warning,
  WarningOctagon,
} from "@phosphor-icons/react";
import type { Finding } from "../../../../packages/reports/index.ts";

type BarProps = {
  ratio: number;
  level: string;
  active: boolean;
};

function colorForLevel(level: string): string {
  if (level === "error") return "#fb7185";
  if (level === "warning") return "#fbbf24";
  return "#60a5fa";
}

function SeverityGlyph({ level }: { level: string }) {
  if (level === "error") {
    return (
      <WarningOctagon
        weight="fill"
        size={15}
        className="text-[#fb7185]"
        aria-hidden="true"
      />
    );
  }
  if (level === "warning") {
    return (
      <Warning
        weight="fill"
        size={15}
        className="text-[#fbbf24]"
        aria-hidden="true"
      />
    );
  }
  return (
    <Info
      weight="fill"
      size={15}
      className="text-[#60a5fa]"
      aria-hidden="true"
    />
  );
}

/**
 * DPR-scaled proportional density bar rendered on 2D Canvas (zero inline styles for CSP 'self').
 */
function DensityBar({ ratio, level, active }: BarProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.clientWidth || 104;
    const h = canvas.clientHeight || 8;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, w, h);

    // Subtle recessed track
    ctx.fillStyle = "rgba(244, 246, 250, 0.08)";
    ctx.beginPath();
    ctx.roundRect(0, 1, w, h - 2, 4);
    ctx.fill();

    // Proportional fill
    const fillW = Math.max(8, Math.round(w * Math.min(1, Math.max(0.08, ratio))));
    ctx.fillStyle = colorForLevel(level);
    ctx.globalAlpha = active ? 1 : 0.78;
    ctx.beginPath();
    ctx.roundRect(0, 1, fillW, h - 2, 4);
    ctx.fill();
    ctx.globalAlpha = 1;
  }, [ratio, level, active]);

  return <canvas ref={ref} className="xe-bar-canvas" aria-hidden="true" />;
}

type Props = {
  findings: Finding[];
  scanning: boolean;
  hoveredId: string;
  onHoverFinding: (id: string) => void;
  onSelectFinding: (finding: Finding) => void;
};

const LEVEL_RANK: Record<string, number> = {
  error: 0,
  warning: 1,
  note: 2,
  none: 3,
  unknown: 4,
};

/**
 * Interactive SARIF Deduplication & File-Hotspot Matrix.
 * Lets engineers scrub findings by frequency or severity, preview live SARIF pointers,
 * highlight rows in the ledger below, and click straight into the Evidence Sheet.
 */
export function InteractiveConstellation({
  findings,
  hoveredId,
  onHoverFinding,
  onSelectFinding,
}: Props) {
  const [sortBy, setSortBy] = useState<"frequency" | "severity">("frequency");
  const [selectedId, setSelectedId] = useState<string>(findings[0]?.id ?? "");

  const ordered = useMemo(() => {
    const list = [...findings];
    if (sortBy === "frequency") {
      list.sort((a, b) => b.refs.length - a.refs.length);
    } else {
      list.sort(
        (a, b) =>
          (LEVEL_RANK[a.level] ?? 9) - (LEVEL_RANK[b.level] ?? 9) ||
          b.refs.length - a.refs.length,
      );
    }
    return list.slice(0, 6);
  }, [findings, sortBy]);

  const maxRefs = Math.max(1, ...ordered.map((f) => f.refs.length));
  const totalRefs = findings.reduce((sum, f) => sum + f.refs.length, 0);

  const activeId = hoveredId || selectedId || ordered[0]?.id || "";
  const activeFinding =
    findings.find((f) => f.id === activeId) ?? ordered[0];

  return (
    <div className="xe-matrix-card" aria-label="Interactive SARIF hotspot matrix">
      <div className="xe-matrix-head">
        <div>
          <div className="xe-matrix-title">
            <Stack weight="duotone" aria-hidden="true" />
            <span>Deduplication Matrix</span>
          </div>
          <div className="xe-matrix-sub">
            {totalRefs} raw alerts grouped into {findings.length} unique hotspots
          </div>
        </div>

        <div className="xe-seg-group" role="group" aria-label="Sort hotspots">
          <button
            type="button"
            className={"xe-seg-btn" + (sortBy === "frequency" ? " active" : "")}
            onClick={() => setSortBy("frequency")}
          >
            Frequency
          </button>
          <button
            type="button"
            className={"xe-seg-btn" + (sortBy === "severity" ? " active" : "")}
            onClick={() => setSortBy("severity")}
          >
            Severity
          </button>
        </div>
      </div>

      <div className="xe-matrix-list">
        {ordered.map((f) => {
          const isActive = activeFinding?.id === f.id;
          return (
            <button
              key={f.key}
              type="button"
              className={"xe-matrix-row" + (isActive ? " active" : "")}
              onMouseEnter={() => {
                setSelectedId(f.id);
                onHoverFinding(f.id);
              }}
              onMouseLeave={() => onHoverFinding("")}
              onFocus={() => {
                setSelectedId(f.id);
                onHoverFinding(f.id);
              }}
              onClick={() => onSelectFinding(f)}
            >
              <SeverityGlyph level={f.level} />
              <span className="xe-matrix-file">
                {f.path}
                {f.line ? ":" + f.line : ""}
              </span>
              <DensityBar
                ratio={f.refs.length / maxRefs}
                level={f.level}
                active={isActive}
              />
              <span className="xe-matrix-count">{f.refs.length}x</span>
            </button>
          );
        })}
      </div>

      {activeFinding && (
        <div className="xe-matrix-foot">
          <span className="xe-matrix-pointer">
            <span className="xe-code-inline">{activeFinding.rule}</span>{" "}
            {activeFinding.refs[0]}
            {activeFinding.refs.length > 1
              ? ` (+${activeFinding.refs.length - 1} more)`
              : ""}
          </span>
          <button
            type="button"
            className="xe-inline-link"
            onClick={() => onSelectFinding(activeFinding)}
          >
            Inspect
            <ArrowUpRight weight="bold" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
