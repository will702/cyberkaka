import React, { useState } from "react";
import {
  ArrowsClockwise,
  CheckCircle,
  FileCode,
  Info,
  UploadSimple,
  WarningCircle,
} from "@phosphor-icons/react";
import type { Finding } from "../../../../packages/reports/index.ts";
import { FindingList } from "../components/FindingList.tsx";

type DiffResult = {
  missing: Finding[];
  persistent: Finding[];
  added: Finding[];
};

type CompareViewProps = {
  diff?: DiffResult;
  busy: boolean;
  onPromptCompare: () => void;
  onLoadDemoCompare: () => void;
  onSelectFinding: (finding: Finding) => void;
};

const BUCKETS = [
  {
    key: "missing" as const,
    title: "No Longer Observed",
    caption: "Absent from follow-up scan; confirm evidence before closure",
    icon: CheckCircle,
  },
  {
    key: "persistent" as const,
    title: "Still Present",
    caption: "Continues to appear in the follow-up build",
    icon: ArrowsClockwise,
  },
  {
    key: "added" as const,
    title: "Newly Introduced",
    caption: "First detected in the follow-up SARIF build",
    icon: WarningCircle,
  },
];

export function CompareView({
  diff,
  busy,
  onPromptCompare,
  onLoadDemoCompare,
  onSelectFinding,
}: CompareViewProps) {
  const [activeBucket, setActiveBucket] = useState<"all" | keyof DiffResult>(
    "all",
  );

  const visibleBuckets =
    activeBucket === "all"
      ? BUCKETS
      : BUCKETS.filter((b) => b.key === activeBucket);

  return (
    <div className="xe-stack">
      <div className="xe-stack-md">
        <div className="xe-btn-row">
          <button
            type="button"
            className="xe-btn xe-btn-primary"
            onClick={onPromptCompare}
          >
            <UploadSimple weight="bold" aria-hidden="true" />
            Upload follow-up SARIF
          </button>
          <button
            type="button"
            className="xe-btn xe-btn-ghost"
            disabled={busy}
            onClick={onLoadDemoCompare}
          >
            <FileCode weight="regular" aria-hidden="true" />
            Load sample follow-up
          </button>
        </div>

        <p className="xe-note-strip">
          <Info weight="fill" aria-hidden="true" />
          <span>
            Disappearing alerts still require human verification. Ticket status
            never closes automatically on scan diff alone.
          </span>
        </p>
      </div>

      {diff && (
        <>
          <section className="xe-diff-tabs" aria-label="Comparison delta">
            {BUCKETS.map((b) => {
              const Icon = b.icon;
              return (
                <button
                  key={b.key}
                  type="button"
                  className={
                    "xe-diff-tab " +
                    b.key +
                    (activeBucket === b.key ? " active" : "")
                  }
                  onClick={() =>
                    setActiveBucket((prev) => (prev === b.key ? "all" : b.key))
                  }
                >
                  <span className="xe-diff-tab-head">
                    <Icon weight="fill" aria-hidden="true" />
                    {b.title}
                  </span>
                  <span className="xe-metric-num">{diff[b.key].length}</span>
                  <span className="xe-metric-note">{b.caption}</span>
                </button>
              );
            })}
          </section>

          {visibleBuckets.map((b) => (
            <section key={b.key} className="xe-section">
              <div className="xe-toolbar">
                <h2 className="xe-band-title">
                  {b.title} ({diff[b.key].length})
                </h2>
                {activeBucket !== "all" && (
                  <button
                    type="button"
                    className="xe-inline-link"
                    onClick={() => setActiveBucket("all")}
                  >
                    Show all buckets
                  </button>
                )}
              </div>
              <FindingList
                rows={diff[b.key]}
                onSelect={onSelectFinding}
                emptyText="No findings recorded in this delta bucket."
              />
            </section>
          ))}
        </>
      )}
    </div>
  );
}
