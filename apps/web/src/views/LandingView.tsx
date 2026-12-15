import React, { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle,
  Cpu,
  Info,
  Sparkle,
  TerminalWindow,
  UploadSimple,
  Warning,
  WarningOctagon,
} from "@phosphor-icons/react";
import type { View } from "../../../../packages/shared/state.ts";
import { displayFindingTitle, parseTraceStep } from "../lib/localize.ts";

type LandingViewProps = {
  state: View;
  onLaunchConsole: (page?: number) => void;
  onPromptImport: () => void;
  onOpenEngine: () => void;
};

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Ingest & Redact SARIF 2.1.0",
    summary:
      "Validates up to 200 results across 8 runs, scrubs secrets or emails, and fingerprints duplicates by tool, rule, path, and line hash.",
    endpoint: "POST /api/import",
    guarantee:
      "Deterministic SHA-256 grouping collapses 24 noisy PasarKita alerts into 6 verifiable findings while flagging conflicting runs.",
  },
  {
    num: "02",
    title: "Verify Priorities via Gemini Tool Calls",
    summary:
      "Gemini calls project_context, inventory, evidence, and propose in sequence. Any unverified finding ID is rejected server-side.",
    endpoint: "POST /api/analyze",
    guarantee:
      "Zero raw source code or customer log messages leave your Worker. Only internal IDs, severity levels, occurrence counts, and conflict flags are shared.",
  },
  {
    num: "03",
    title: "Authorize Tickets in the Web Console",
    summary:
      "Engineers edit owner, remediation plan, and verification criteria before approving or declining each proposal.",
    endpoint: "POST /api/decide",
    guarantee:
      "Headless CLI and MCP bearer keys receive HTTP 403 on approval endpoints, and optimistic version checks return HTTP 409 on concurrent edits.",
  },
  {
    num: "04",
    title: "Compare Follow-Up Builds Conservatively",
    summary:
      "Upload a post-fix SARIF scan to separate alerts into No Longer Observed, Still Present, and Newly Introduced.",
    endpoint: "POST /api/compare",
    guarantee:
      "Disappearing alerts never auto-close open tickets. Human engineers confirm closure only after re-checking source evidence.",
  },
] as const;

function SeverityIcon({ level }: { level: string }) {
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

export function LandingView({
  state,
  onLaunchConsole,
  onPromptImport,
  onOpenEngine,
}: LandingViewProps) {
  const [previewTab, setPreviewTab] = useState<
    "grouped" | "trace" | "approval"
  >("grouped");
  const [surfaceTab, setSurfaceTab] = useState<"cli" | "mcp">("cli");
  const [flowIdx, setFlowIdx] = useState(0);

  const totalRefs = state.findings.reduce((sum, f) => sum + f.refs.length, 0);
  const activeStep = WORKFLOW_STEPS[flowIdx];

  return (
    <div className="xe-landing">
      {/* Section 1: Asymmetric Split Hero */}
      <section className="xe-site-hero" id="product">
        <div className="xe-site-hero-copy">
          <button
            type="button"
            className="xe-hero-tag"
            onClick={onOpenEngine}
          >
            {state.ai ? (
              <Sparkle weight="fill" aria-hidden="true" />
            ) : (
              <Cpu weight="regular" aria-hidden="true" />
            )}
            <span>
              {state.ai
                ? "Gemini 2.5 Flash on Cloudflare Edge"
                : "Gemini-ready triage on Cloudflare Edge"}
            </span>
          </button>

          <h1>
            Evidence-verified security triage. Humans hold the release key.
          </h1>

          <p className="xe-site-hero-lead">
            Xenon condenses noisy SARIF scans, verifies priorities through
            Gemini tool calls, and gates every ticket on human approval.
          </p>

          <div className="xe-btn-row">
            <button
              type="button"
              className="xe-btn xe-btn-primary xe-btn-lg"
              onClick={() => onLaunchConsole(0)}
            >
              Launch Workspace
              <ArrowRight weight="bold" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="xe-btn xe-btn-ghost xe-btn-lg"
              onClick={onPromptImport}
            >
              <UploadSimple weight="bold" aria-hidden="true" />
              Import SARIF
            </button>
          </div>
        </div>

        {/* Real Live Sandbox Component Preview */}
        <div className="xe-preview-card" aria-label="Live sandbox preview">
          <div className="xe-preview-top">
            <span className="xe-matrix-title">
              PasarKita Sandbox ({totalRefs} alerts to {state.findings.length}{" "}
              findings)
            </span>
            <div className="xe-seg-group" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={previewTab === "grouped"}
                className={
                  "xe-seg-btn" + (previewTab === "grouped" ? " active" : "")
                }
                onClick={() => setPreviewTab("grouped")}
              >
                Grouped
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={previewTab === "trace"}
                className={
                  "xe-seg-btn" + (previewTab === "trace" ? " active" : "")
                }
                onClick={() => setPreviewTab("trace")}
              >
                Tool Loop
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={previewTab === "approval"}
                className={
                  "xe-seg-btn" + (previewTab === "approval" ? " active" : "")
                }
                onClick={() => setPreviewTab("approval")}
              >
                Sign-Off
              </button>
            </div>
          </div>

          <div className="xe-preview-body">
            {previewTab === "grouped" &&
              state.findings.slice(0, 4).map((f) => (
                <div key={f.key} className="xe-preview-row">
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <SeverityIcon level={f.level} />
                    <span className="truncate font-medium">
                      {displayFindingTitle(f)}
                    </span>
                  </span>
                  <span className="xe-code-inline shrink-0">
                    {f.refs.length}x
                  </span>
                </div>
              ))}

            {previewTab === "trace" &&
              (state.run ? (
                state.run.trace.map((raw, i) => {
                  const step = parseTraceStep(raw);
                  return (
                    <div key={i} className="xe-preview-row">
                      <span className="xe-trace-fn">
                        <CheckCircle weight="fill" aria-hidden="true" />
                        {step.fn}
                      </span>
                      <span className="truncate text-[#a6afbe]">
                        {step.detail}
                      </span>
                    </div>
                  );
                })
              ) : (
                <>
                  <div className="xe-preview-row">
                    <span className="xe-trace-fn">project_context()</span>
                    <span className="text-[#a6afbe]">
                      Scope & release policy
                    </span>
                  </div>
                  <div className="xe-preview-row">
                    <span className="xe-trace-fn">inventory()</span>
                    <span className="text-[#a6afbe]">
                      {state.findings.length} deduplicated findings
                    </span>
                  </div>
                  <div className="xe-preview-row">
                    <span className="xe-trace-fn">evidence(ids)</span>
                    <span className="text-[#a6afbe]">
                      Verify SARIF source pointers
                    </span>
                  </div>
                  <div className="xe-preview-row">
                    <span className="xe-trace-fn">propose(ids)</span>
                    <span className="text-[#a6afbe]">
                      Queue top 3 for human review
                    </span>
                  </div>
                </>
              ))}

            {previewTab === "approval" && (
              <>
                <div className="xe-preview-row">
                  <span className="font-medium">
                    Tickets created automatically by AI
                  </span>
                  <span className="xe-code-inline text-[#34d399]">0</span>
                </div>
                <div className="xe-preview-row">
                  <span className="font-medium">
                    Headless CLI / MCP approval attempts
                  </span>
                  <span className="xe-code-inline text-[#fb7185]">
                    HTTP 403
                  </span>
                </div>
                <div className="xe-preview-row">
                  <span className="font-medium">
                    Concurrent duplicate approvals
                  </span>
                  <span className="xe-code-inline text-[#fbbf24]">
                    HTTP 409
                  </span>
                </div>
                <div className="xe-preview-row">
                  <span className="font-medium">
                    Current sandbox open tickets
                  </span>
                  <span className="xe-code-inline">
                    {state.tickets.filter((t) => !t.done).length}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="xe-preview-foot">
            <span>Live session synced to Cloudflare D1</span>
            <button
              type="button"
              className="xe-inline-link"
              onClick={() =>
                onLaunchConsole(
                  previewTab === "approval" ? 2 : previewTab === "trace" ? 0 : 1,
                )
              }
            >
              Open in Workspace
              <ArrowUpRight weight="bold" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Section 2: Asymmetric 4-Cell Capabilities Bento (7/5 + 5/7) */}
      <section className="xe-site-section" id="capabilities">
        <div className="xe-site-section-head">
          <h2>Built for release-day signal, not dashboard theater.</h2>
          <p>
            Every stage enforces strict validation, verifiable SARIF pointers,
            and clear boundaries between machine analysis and human ownership.
          </p>
        </div>

        <div className="xe-bento-grid">
          <article className="xe-bento-card xe-bento-wide xe-bento-accent">
            <div>
              <h3>Deterministic SARIF 2.1.0 Fingerprinting</h3>
              <p>
                Groups repeated scanner results by tool, rule ID, artifact URI,
                and line hash. When two runs disagree on severity or line
                numbers, Xenon raises an explicit conflict flag instead of
                silently averaging them.
              </p>
            </div>
            <div className="xe-meta-cluster">
              <span className="xe-ui-chip">Up to 8 runs</span>
              <span className="xe-ui-chip">200 results max</span>
              <span className="xe-ui-chip">SHA-256 identity keys</span>
            </div>
          </article>

          <article className="xe-bento-card xe-bento-compact xe-bento-void">
            <div>
              <h3>Metadata-Only Gemini Privacy Boundary</h3>
              <p>
                Gemini never sees raw source paths, stack traces, or customer
                payloads. The Worker strips sensitive data before invoking
                function calls.
              </p>
            </div>
            <div className="xe-boundary-cols">
              <div className="xe-boundary-box">
                <span className="xe-boundary-label">Kept Local</span>
                <span>File URIs, log text, R2 report copies</span>
              </div>
              <div className="xe-boundary-box">
                <span className="xe-boundary-label">Sent to Model</span>
                <span>CK IDs, level, ref counts, conflicts</span>
              </div>
            </div>
          </article>

          <article className="xe-bento-card xe-bento-compact">
            <div>
              <h3>Browser-Only Human Sign-Off</h3>
              <p>
                Proposals only become remediation tickets when an engineer
                reviews evidence and submits a decision in the web console.
                Bearer keys cannot bypass review.
              </p>
            </div>
            <div className="xe-meta-cluster">
              <span className="xe-ui-chip">HttpOnly 30-day session</span>
              <span className="xe-ui-chip">Version-locked writes</span>
            </div>
          </article>

          <article className="xe-bento-card xe-bento-wide">
            <div className="xe-band-head">
              <div>
                <h3>One Edge API Across Web, CLI, and MCP</h3>
                <p>
                  Automate report uploads and triage from CI pipelines or local
                  AI coding agents using the same Cloudflare Worker state.
                </p>
              </div>
              <div className="xe-seg-group" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={surfaceTab === "cli"}
                  className={
                    "xe-seg-btn" + (surfaceTab === "cli" ? " active" : "")
                  }
                  onClick={() => setSurfaceTab("cli")}
                >
                  CLI
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={surfaceTab === "mcp"}
                  className={
                    "xe-seg-btn" + (surfaceTab === "mcp" ? " active" : "")
                  }
                  onClick={() => setSurfaceTab("mcp")}
                >
                  MCP stdio
                </button>
              </div>
            </div>

            <div className="xe-terminal">
              <div className="xe-terminal-bar">
                <span className="inline-flex items-center gap-2">
                  <TerminalWindow weight="regular" aria-hidden="true" />
                  {surfaceTab === "cli"
                    ? "Terminal workflow"
                    : "MCP client config"}
                </span>
                <button
                  type="button"
                  className="xe-inline-link"
                  onClick={() => onLaunchConsole(6)}
                >
                  Configure keys
                  <ArrowUpRight weight="bold" aria-hidden="true" />
                </button>
              </div>
              <pre>
                {surfaceTab === "cli"
                  ? "node apps/cli/main.ts import fixtures/before.json\nnode apps/cli/main.ts analyze\nnode apps/cli/main.ts compare fixtures/before.json fixtures/after.json"
                  : '{\n  "mcpServers": {\n    "xenon": { "command": "node", "args": ["apps/mcp/main.ts"] }\n  }\n}'}
              </pre>
            </div>
          </article>
        </div>
      </section>

      {/* Section 3: Interactive 4-Step Decision Pipeline */}
      <section className="xe-site-section" id="workflow">
        <div className="xe-site-section-head">
          <h2>How a release moves from raw scan to verified closure.</h2>
          <p>
            Select any stage to inspect its API contract and safety guarantee.
          </p>
        </div>

        <div className="xe-flow-grid">
          <div className="xe-flow-steps">
            {WORKFLOW_STEPS.map((step, i) => (
              <button
                key={step.num}
                type="button"
                className={"xe-flow-btn" + (flowIdx === i ? " active" : "")}
                onClick={() => setFlowIdx(i)}
              >
                <span className="xe-flow-num">{step.num}</span>
                <span>
                  <strong>{step.title}</strong>
                  <small>{step.summary}</small>
                </span>
              </button>
            ))}
          </div>

          <div className="xe-flow-detail">
            <div className="xe-stack-md">
              <span className="xe-ui-chip">{activeStep.endpoint}</span>
              <div>
                <h3 className="xe-band-title">{activeStep.title}</h3>
                <p className="xe-view-sub">{activeStep.guarantee}</p>
              </div>
            </div>

            <div className="xe-btn-row">
              <button
                type="button"
                className="xe-btn xe-btn-primary"
                onClick={() =>
                  onLaunchConsole(
                    flowIdx === 0 ? 1 : flowIdx === 1 ? 0 : flowIdx === 2 ? 2 : 4,
                  )
                }
              >
                Try this step in Workspace
                <ArrowRight weight="bold" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Editorial About & PasarKita Sandbox Context */}
      <section className="xe-site-section" id="about">
        <div className="xe-site-section-head">
          <span className="xe-ui-chip">About Xenon</span>
          <h2>
            Designed for small engineering teams shipping fast under real
            security stakes.
          </h2>
        </div>

        <div className="xe-about-grid">
          <div className="xe-about-prose">
            <p>
              Small product teams rarely have a dedicated AppSec analyst on
              standby before every release. Static analyzers emit dozens of
              overlapping SARIF warnings, while autonomous AI tools that
              auto-create tickets flood backlogs with unverified noise.
            </p>
            <p>
              <strong>Xenon</strong> was built around a simple division of
              labor: deterministic grouping and Gemini function calling handle
              evidence collection and prioritization, while engineers retain
              final authority over ticket creation and closure.
            </p>
            <p>
              <strong>What is PasarKita?</strong> Every new browser session
              automatically provisions an isolated sandbox preloaded with{" "}
              <strong>PasarKita</strong>, a synthetic e-commerce checkout
              repository (24 raw SARIF entries condensed into 6 unique findings)
              so reviewers can test triage, sign-off, and release comparison
              immediately with zero signup or real customer data.
            </p>
          </div>

          <div className="xe-spec-clusters">
            <div className="xe-spec-cluster">
              <h3>Edge Runtime & Storage</h3>
              <p>
                Hono API on Cloudflare Workers, transactional workspace state
                and audit history in Cloudflare D1, sanitized report archives in
                Cloudflare R2.
              </p>
            </div>
            <div className="xe-spec-cluster">
              <h3>Triage Intelligence</h3>
              <p>
                Gemini 2.5 Flash function calling (maximum 6 tool turns) with an
                offline deterministic rule engine fallback when no API key is
                configured.
              </p>
            </div>
            <div className="xe-spec-cluster">
              <h3>Security & Isolation</h3>
              <p>
                Strict CSP default-src self with self-hosted fonts, 30-day
                HttpOnly SameSite Strict cookies, rate-limited mutations, and
                read-only MCP / CLI approval boundaries.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Closing Launch Banner & Footer */}
      <section className="xe-cta-banner">
        <div>
          <h2>Ready to inspect the PasarKita release?</h2>
          <p>
            {state.findings.length} grouped findings and {totalRefs} SARIF
            pointers are already loaded in your isolated sandbox session.
          </p>
        </div>
        <button
          type="button"
          className="xe-btn xe-btn-primary xe-btn-lg"
          onClick={() => onLaunchConsole(0)}
        >
          Launch Workspace
          <ArrowRight weight="bold" aria-hidden="true" />
        </button>
      </section>

      <footer className="xe-site-footer">
        <span>
          Xenon Release Security Review (React 19, Hono, Cloudflare Workers,
          Gemini, MCP)
        </span>
        <div className="xe-footer-links">
          <button
            type="button"
            onClick={() =>
              document
                .getElementById("capabilities")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            Capabilities
          </button>
          <button
            type="button"
            onClick={() =>
              document
                .getElementById("workflow")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            Workflow
          </button>
          <button
            type="button"
            onClick={() =>
              document
                .getElementById("about")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            About
          </button>
          <button type="button" onClick={() => onLaunchConsole(0)}>
            Launch Workspace
          </button>
        </div>
      </footer>
    </div>
  );
}
