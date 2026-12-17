import React from "react";
import {
  Workflow,
  ClipboardList,
  Compass,
  Database,
  FileSearch,
  Flag,
  GitCompareArrows,
  MessageSquare,
  Pause,
  Send,
  ShieldCheck,
  Clock,
} from "lucide-react";
import type { Run } from "../../../packages/agent/index.ts";

type Props = {
  run?: Run;
  busy: boolean;
  goal: string;
  aiConfigured: boolean;
};

const toolMeta: Record<string, { label: string; Icon: typeof Compass }> = {
  project_context: { label: "project_context", Icon: Compass },
  inventory: { label: "inventory", Icon: Database },
  evidence: { label: "evidence", Icon: FileSearch },
  prior_decisions: { label: "prior_decisions", Icon: ClipboardList },
  compare_reports: { label: "compare_reports", Icon: GitCompareArrows },
  propose: { label: "propose", Icon: Send },
  defer: { label: "defer", Icon: Pause },
  finish: { label: "finish", Icon: Flag },
  verify: { label: "verify", Icon: ShieldCheck },
  answer: { label: "answer", Icon: MessageSquare },
};

export function AgentTrace({ run, busy, goal, aiConfigured }: Props) {
  if (busy && !run) {
    return (
      <section className="card trace-header" role="status">
        <h3>Analisis sedang berjalan…</h3>
        <span>{aiConfigured ? "Gemini" : "Aturan lokal"} · {goal}</span>
      </section>
    );
  }

  if (!run) return null;

  const deferred = run.deferred?.length ?? 0;
  const tokens = run.usage ? run.usage.input + run.usage.output : 0;

  return (
    <section className="card" aria-label="Jejak eksekusi agen">
      <div className="trace-header">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h3>Jejak eksekusi agen</h3>
          <span>{run.mode}</span>
          <span className="trace-stat mono"><Clock /> {run.duration} ms</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="trace-stat">{run.goal}</span>
          <span className="trace-stat">
            {run.drafts.length} usulan · {deferred} ditunda
          </span>
          {run.usage && (
            <span className="trace-stat mono">
              {run.usage.calls} panggilan · {tokens} token
            </span>
          )}
        </div>
      </div>

      {run.summary && (
        <div className="callout" style={{ marginBottom: 0 }}>
          <strong className="flex items-center gap-1.5">
            Ringkasan agen
          </strong>
          <span>{run.summary}</span>
        </div>
      )}

      {run.truncated && (
        <div className="callout warn">
          Batas langkah tercapai. Hasil belum lengkap. Periksa jejak di
          bawah sebelum memutuskan.
        </div>
      )}

      <ol className="trace-list">
        {run.trace.map((entry, idx) => {
          const [rawTool, ...rest] = entry.split(" · ");
          const toolName = rawTool.trim();
          const detail = rest.join(" · ");
          const meta = toolMeta[toolName];
          const StepIcon = meta?.Icon ?? Workflow;

          return (
            <li className="trace-step" key={idx}>
              <span className="trace-index mono">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <StepIcon aria-hidden="true" />
              <span className="trace-tool mono">{meta?.label ?? toolName}</span>
              {detail && <span className="trace-detail">{detail}</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
