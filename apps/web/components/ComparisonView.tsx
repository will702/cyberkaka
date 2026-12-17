import React from "react";
import {
  Sparkles,
  Upload,
  GitCompareArrows,
  ShieldCheck,
} from "lucide-react";
import type { Finding } from "../../../packages/reports/index.ts";
import { compare } from "../../../packages/reports/index.ts";
import type { Verification } from "../../../packages/agent/verify.ts";
import { FindingsList } from "./FindingsPanel.tsx";
import { verdictFor, verdictLabel } from "./ui.ts";

export function ComparisonView({
  diff,
  busy,
  aiConfigured,
  verification,
  onVerify,
  onImportCompare,
  onUseDemoCompare,
  onSelectFinding,
}: {
  diff?: ReturnType<typeof compare>;
  busy: boolean;
  aiConfigured: boolean;
  verification?: Verification;
  onVerify: () => void;
  onImportCompare: () => void;
  onUseDemoCompare: () => void;
  onSelectFinding: (f: Finding) => void;
}) {
  return (
    <div>
      <section className="card" style={{ marginTop: 0 }}>
        <div className="actions">
          <button
            type="button"
            className="btn primary"
            onClick={onImportCompare}
          >
            <Upload />
            Impor laporan lanjutan
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={onUseDemoCompare}
          >
            <GitCompareArrows />
            Gunakan contoh lanjutan
          </button>
          {aiConfigured && (
            <button
              type="button"
              className="btn"
              disabled={busy || !diff}
              onClick={onVerify}
            >
              <Sparkles />
              Minta agen menilai perbaikan
            </button>
          )}
        </div>

        <div className="comparison-note">
          <strong className="flex items-center gap-1.5">
            <ShieldCheck style={{ width: 13, height: 13 }} />
            Verifikasi perubahan
          </strong>
          Temuan yang hilang tetap perlu dikonfirmasi. Status tiket tidak
          berubah otomatis.
        </div>

        {verification && (
          <div className="comparison-note">
            <strong className="flex items-center gap-1.5">
              <Sparkles style={{ width: 13, height: 13 }} />
              Penilaian agen · {verification.mode}
            </strong>
            {verification.summary}
            {verification.truncated && " Sebagian temuan belum dinilai."}
          </div>
        )}
      </section>

      {diff &&
        (["missing", "persistent", "added"] as const).map((k, i) => (
          <section key={k} className="panel">
            <h3 className="pad">
              {["Tidak terlihat lagi", "Masih terlihat", "Baru"][i]} ·{" "}
              {diff[k].length}
            </h3>
            <FindingsList
              rows={diff[k]}
              onSelect={onSelectFinding}
              note={(f) => {
                const item = verdictFor(verification, f.id, k);
                return item
                  ? "Agen: " + verdictLabel(item.verdict) + " · " + item.note
                  : "";
              }}
            />
          </section>
        ))}
    </div>
  );
}
