import React, { useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Cpu,
  FileCode,
  Info,
  ShieldCheck,
  Sparkle,
  UploadSimple,
  Warning,
  WarningOctagon,
  X,
} from "@phosphor-icons/react";
import type { Finding } from "../../../../packages/reports/index.ts";
import { LEVEL_LABELS } from "../lib/constants.ts";
import { displayFindingTitle, displayTool } from "../lib/localize.ts";

type DialogsProps = {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  detail?: Finding;
  upload: string;
  aiConfigured: boolean;
  busy: boolean;
  warning: React.ReactNode;
  onClose: () => void;
  onFail: (message: string) => void;
  onSync: (action?: string, input?: object, target?: number) => Promise<void>;
  onOpenConsole: (page?: number) => void;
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

export function Dialogs({
  dialogRef,
  detail,
  upload,
  aiConfigured,
  busy,
  warning,
  onClose,
  onFail,
  onSync,
  onOpenConsole,
}: DialogsProps) {
  const [dragging, setDragging] = useState(false);
  const [copiedKey, setCopiedKey] = useState<"" | "refs" | "env">("");

  const devVarsSnippet = `GEMINI_API_KEY=your_gemini_api_key\nGEMINI_MODEL=gemini-2.5-flash`;

  async function processFile(file?: File) {
    if (!file) return;
    if (file.size > 1048576) {
      onFail("Maximum payload size is 1 MB.");
      return;
    }
    try {
      await onSync(
        upload,
        { report: JSON.parse(await file.text()) },
        upload === "import" ? 0 : 4,
      );
      onOpenConsole(upload === "import" ? 0 : 4);
    } catch {
      onFail("Invalid JSON or SARIF 2.1.0 file.");
    }
  }

  async function copyText(kind: "refs" | "env", text: string) {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedKey(kind);
      setTimeout(() => setCopiedKey(""), 1600);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <dialog ref={dialogRef} className="xe-dialog" onCancel={onClose}>
      {detail && (
        <>
          <div className="xe-dialog-top">
            <div>
              <span className={"xe-sev-cell " + detail.level}>
                <SeverityGlyph level={detail.level} />
                {LEVEL_LABELS[detail.level] ?? detail.level}
                <span className="xe-rule-code">{detail.id}</span>
              </span>
              <h3>{displayFindingTitle(detail)}</h3>
            </div>
            <button
              type="button"
              className="xe-icon-btn"
              aria-label="Close dialog"
              onClick={onClose}
            >
              <X weight="bold" aria-hidden="true" />
            </button>
          </div>

          <div className="xe-dialog-content">
            <p>
              Rule <span className="xe-code-inline">{detail.rule}</span> from{" "}
              {displayTool(detail.tool)}
            </p>

            {detail.conflict && (
              <div className="xe-alert" role="status">
                <span>
                  Conflicting metadata detected across runs. Inspect raw source
                  lines before approving remediation.
                </span>
              </div>
            )}

            <div className="xe-terminal">
              <div className="xe-terminal-bar">
                <span>Source artifact location</span>
                <button
                  type="button"
                  className="xe-btn xe-btn-sm xe-btn-ghost"
                  onClick={() =>
                    copyText(
                      "refs",
                      `${detail.id} (${detail.rule}) at ${detail.path}${detail.line ? ":" + detail.line : ""}\n${detail.refs.join("\n")}`,
                    )
                  }
                >
                  {copiedKey === "refs" ? (
                    <Check weight="bold" aria-hidden="true" />
                  ) : (
                    <Copy weight="regular" aria-hidden="true" />
                  )}
                  {copiedKey === "refs" ? "Copied" : "Copy refs"}
                </button>
              </div>
              <pre>
                {detail.path}
                {detail.line ? `:${detail.line}` : ""}
              </pre>
            </div>

            <div className="xe-terminal">
              <div className="xe-terminal-bar">
                <span>Grouped SARIF pointers ({detail.refs.length})</span>
              </div>
              <pre>{detail.refs.join("\n")}</pre>
            </div>
          </div>
        </>
      )}

      {upload === "engine" && (
        <>
          <div className="xe-dialog-top">
            <div>
              <span className="xe-ui-chip">
                {aiConfigured ? (
                  <Sparkle weight="fill" aria-hidden="true" />
                ) : (
                  <Cpu weight="regular" aria-hidden="true" />
                )}
                {aiConfigured ? "Gemini 2.5 Flash Active" : "Local Rules Active"}
              </span>
              <h3>Triage Engine & Privacy Boundary</h3>
            </div>
            <button
              type="button"
              className="xe-icon-btn"
              aria-label="Close dialog"
              onClick={onClose}
            >
              <X weight="bold" aria-hidden="true" />
            </button>
          </div>

          <div className="xe-dialog-content">
            <p>
              {aiConfigured
                ? "GEMINI_API_KEY is configured in your Cloudflare Worker. Triage runs use Gemini function calling across project_context, inventory, evidence, and propose."
                : "No GEMINI_API_KEY was detected in this Worker environment, so Xenon runs its deterministic local rule engine so every review flow works offline."}
            </p>

            <div className="xe-boundary-cols">
              <div className="xe-boundary-box">
                <span className="xe-boundary-label">
                  Stays in your Cloudflare Worker
                </span>
                <span>File paths, customer logs, raw SARIF message text</span>
              </div>
              <div className="xe-boundary-box">
                <span className="xe-boundary-label">
                  Shared with Gemini tool calls
                </span>
                <span>Internal IDs (CK-101), severity, ref count, conflict flag</span>
              </div>
            </div>

            {!aiConfigured && (
              <div className="xe-terminal">
                <div className="xe-terminal-bar">
                  <span>Enable Gemini locally (.dev.vars)</span>
                  <button
                    type="button"
                    className="xe-btn xe-btn-sm xe-btn-ghost"
                    onClick={() => copyText("env", devVarsSnippet)}
                  >
                    {copiedKey === "env" ? (
                      <Check weight="bold" aria-hidden="true" />
                    ) : (
                      <Copy weight="regular" aria-hidden="true" />
                    )}
                    {copiedKey === "env" ? "Copied" : "Copy"}
                  </button>
                </div>
                <pre>{devVarsSnippet}</pre>
              </div>
            )}

            <div className="xe-btn-row">
              <button
                type="button"
                className="xe-btn xe-btn-primary"
                onClick={() => {
                  onClose();
                  onOpenConsole(0);
                }}
              >
                <ShieldCheck weight="bold" aria-hidden="true" />
                Open Overview
                <ArrowRight weight="bold" aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}

      {(upload === "import" || upload === "compare") && (
        <>
          <div className="xe-dialog-top">
            <div>
              <span className="xe-ui-chip">
                <UploadSimple weight="bold" aria-hidden="true" />
                SARIF 2.1.0
              </span>
              <h3>
                {upload === "import"
                  ? "Import Baseline Report"
                  : "Import Follow-Up Report"}
              </h3>
            </div>
            <button
              type="button"
              className="xe-icon-btn"
              aria-label="Close dialog"
              onClick={onClose}
            >
              <X weight="bold" aria-hidden="true" />
            </button>
          </div>

          <div className="xe-dialog-content">
            <p>
              Accepts up to 1 MB and 200 results across 8 runs. Upload sanitized
              or synthetic SARIF 2.1.0 payloads only.
            </p>
            {upload === "import" && (
              <p>
                PasarKita is Xenon's built-in synthetic e-commerce sandbox
                dataset. Importing a custom SARIF replaces active proposals
                while keeping existing remediation tickets.
              </p>
            )}

            <div
              className={"xe-upload-zone" + (dragging ? " dragging" : "")}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={async (e) => {
                e.preventDefault();
                setDragging(false);
                await processFile(e.dataTransfer.files?.[0]);
              }}
            >
              <input
                type="file"
                aria-label="SARIF report file"
                disabled={busy}
                accept=".json,.sarif"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  await processFile(file);
                }}
              />
            </div>

            {upload === "import" && (
              <div className="xe-btn-row">
                <button
                  type="button"
                  className="xe-btn"
                  disabled={busy}
                  onClick={async () => {
                    await onSync("import", { demo: true }, 0);
                    onOpenConsole(0);
                  }}
                >
                  <FileCode weight="regular" aria-hidden="true" />
                  Reload PasarKita sample
                </button>
              </div>
            )}
            {warning}
          </div>
        </>
      )}
    </dialog>
  );
}
