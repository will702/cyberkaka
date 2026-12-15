import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/outfit";
import "@fontsource-variable/geist";
import "@fontsource-variable/jetbrains-mono";
import {
  ArrowRight,
  ArrowsClockwise,
  Cpu,
  FolderSimple,
  House,
  List,
  Sparkle,
  UploadSimple,
  X,
} from "@phosphor-icons/react";
import type { View } from "../../packages/shared/state.ts";
import type { Finding } from "../../packages/reports/index.ts";
import { compare } from "../../packages/reports/index.ts";
import { ANALYSIS_GOALS, PAGES, api } from "./src/lib/constants.ts";
import { displayError, displayProject } from "./src/lib/localize.ts";
import { XenonWordmark } from "./src/components/BrandMark.tsx";
import { XenonFieldCanvas } from "./src/components/XenonFieldCanvas.tsx";
import { Dialogs } from "./src/components/Dialogs.tsx";
import { LandingView } from "./src/views/LandingView.tsx";
import { OverviewView } from "./src/views/OverviewView.tsx";
import { EvidenceView } from "./src/views/EvidenceView.tsx";
import { ApprovalView } from "./src/views/ApprovalView.tsx";
import { TicketsView } from "./src/views/TicketsView.tsx";
import { CompareView } from "./src/views/CompareView.tsx";
import { HistoryView } from "./src/views/HistoryView.tsx";
import { CliMcpView } from "./src/views/CliMcpView.tsx";
import "./style.css";

const CONSOLE_SLUGS = [
  "overview",
  "findings",
  "reviews",
  "tickets",
  "compare",
  "history",
  "cli",
] as const;

function parseHash(): { mode: "site" | "console"; page: number } {
  const raw = window.location.hash.replace(/^#/, "");
  if (raw === "console" || raw.startsWith("console/")) {
    const slug = raw.split("/")[1] ?? "overview";
    const idx = CONSOLE_SLUGS.indexOf(slug as (typeof CONSOLE_SLUGS)[number]);
    return { mode: "console", page: idx >= 0 ? idx : 0 };
  }
  return { mode: "site", page: 0 };
}

function App() {
  const initial = parseHash();
  const [s, set] = useState<View>();
  const [error, fail] = useState("");
  const [mode, setMode] = useState<"site" | "console">(initial.mode);
  const [page, go] = useState(initial.page);
  const [busy, wait] = useState(false);
  const [q, search] = useState("");
  const [goal, choose] = useState<string>(ANALYSIS_GOALS[0].wire);
  const [detail, show] = useState<Finding>();
  const [upload, prompt] = useState("");
  const [secret, reveal] = useState("");
  const [menu, toggle] = useState(false);

  const dialog = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHash();
      setMode(next.mode);
      if (next.mode === "console") go(next.page);
      toggle(false);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (detail || upload) dialog.current?.showModal();
    else dialog.current?.close();
  }, [detail, upload]);

  const close = () => {
    show(undefined);
    prompt("");
  };

  const openSite = (sectionId?: string) => {
    setMode("site");
    toggle(false);
    window.location.hash = sectionId ? "#" + sectionId : "#product";
    if (sectionId) {
      window.requestAnimationFrame(() => {
        document
          .getElementById(sectionId)
          ?.scrollIntoView({ behavior: "smooth" });
      });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const openConsole = (n = 0) => {
    setMode("console");
    go(n);
    search("");
    toggle(false);
    reveal("");
    window.location.hash = "#console/" + CONSOLE_SLUGS[n];
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (
        mode !== "console" ||
        inField ||
        detail ||
        upload ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }
      if (e.key >= "1" && e.key <= "7") {
        e.preventDefault();
        openConsole(Number(e.key) - 1);
      } else if (e.key === "/") {
        if (page > 1) openConsole(1);
        e.preventDefault();
        window.requestAnimationFrame(() => searchRef.current?.focus());
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, page, detail, upload]);

  async function sync(action?: string, input: object = {}, target?: number) {
    wait(true);
    fail("");
    try {
      if (action) {
        const r = await api(action, { ...input, version: s?.version });
        if (action === "key") reveal(r.key);
      }
      const state = await api("state").catch(async (e) => {
        if (e.message !== "expired" || s) throw e;
        await api("session", {});
        return api("state");
      });
      set(state);
      close();
      if (target !== undefined) {
        openConsole(target);
      }
    } catch (e) {
      fail(
        e instanceof Error && e.message === "expired"
          ? "Session expired. Reload workspace to continue."
          : displayError((e as Error).message),
      );
    } finally {
      wait(false);
    }
  }

  useEffect(() => {
    void sync();
  }, []);

  if (!s) {
    return (
      <>
        <XenonFieldCanvas active />
        <main className="xe-boot">
          <div className="xe-boot-card">
            <XenonWordmark />
            <p>{error || "Loading Xenon workspace..."}</p>
            {error && (
              <button
                type="button"
                className="xe-btn xe-btn-primary"
                onClick={() => sync()}
              >
                Retry connection
              </button>
            )}
          </div>
        </main>
      </>
    );
  }

  const { findings, run, decisions, tickets } = s;
  const pending =
    run?.drafts.filter((d) => !decisions.some((v) => v.id === d.id)) ?? [];
  const count = findings.reduce((n, f) => n + f.refs.length, 0);
  const diff = s.after && compare(findings, s.after);
  const current = PAGES[page];
  const projectLabel = displayProject(s.project, s.demo);

  const warning = error ? (
    <div className="xe-alert" role="alert">
      <span>{error}</span>
      <button
        type="button"
        className="xe-btn xe-btn-sm xe-btn-decline"
        onClick={() => sync()}
      >
        Sync state
      </button>
    </div>
  ) : null;

  return (
    <>
      <XenonFieldCanvas active={busy} />

      <div className="xe-shell">
        <div className="xe-header-wrap">
          {mode === "site" ? (
            <>
              <header className="xe-header">
                <div className="xe-header-left">
                  <XenonWordmark onClick={() => openSite()} />
                </div>

                <nav className="xe-topnav" aria-label="Product navigation">
                  <button
                    type="button"
                    className="xe-nav-link"
                    onClick={() => openSite("capabilities")}
                  >
                    Capabilities
                  </button>
                  <button
                    type="button"
                    className="xe-nav-link"
                    onClick={() => openSite("workflow")}
                  >
                    Workflow
                  </button>
                  <button
                    type="button"
                    className="xe-nav-link"
                    onClick={() => openSite("about")}
                  >
                    About
                  </button>
                </nav>

                <div className="xe-header-right">
                  <button
                    type="button"
                    className="xe-engine-btn"
                    onClick={() => prompt("engine")}
                  >
                    {s.ai ? (
                      <Sparkle weight="fill" aria-hidden="true" />
                    ) : (
                      <Cpu weight="regular" aria-hidden="true" />
                    )}
                    <span>{s.ai ? "Gemini ready" : "Local rules"}</span>
                  </button>
                  <button
                    type="button"
                    className="xe-btn xe-btn-sm xe-btn-primary"
                    onClick={() => openConsole(0)}
                  >
                    Launch Workspace
                    <ArrowRight weight="bold" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="xe-mobile-btn"
                    aria-expanded={menu}
                    onClick={() => toggle(!menu)}
                  >
                    {menu ? (
                      <X weight="bold" aria-hidden="true" />
                    ) : (
                      <List weight="bold" aria-hidden="true" />
                    )}
                    <span>{menu ? "Close" : "Menu"}</span>
                  </button>
                </div>
              </header>

              <nav
                className={"xe-mobile-drawer" + (menu ? " open" : "")}
                aria-label="Mobile product navigation"
              >
                <button
                  type="button"
                  className="xe-nav-link"
                  onClick={() => openSite("capabilities")}
                >
                  Capabilities
                </button>
                <button
                  type="button"
                  className="xe-nav-link"
                  onClick={() => openSite("workflow")}
                >
                  Workflow
                </button>
                <button
                  type="button"
                  className="xe-nav-link"
                  onClick={() => openSite("about")}
                >
                  About
                </button>
                <button
                  type="button"
                  className="xe-nav-link"
                  onClick={() => {
                    toggle(false);
                    prompt("engine");
                  }}
                >
                  {s.ai ? "Engine: Gemini ready" : "Engine: Local rules"}
                </button>
              </nav>
            </>
          ) : (
            <>
              <header className="xe-header">
                <div className="xe-header-left">
                  <XenonWordmark onClick={() => openSite()} />
                  <span className="xe-divider-slash" aria-hidden="true">
                    /
                  </span>
                  <button
                    type="button"
                    className="xe-workspace-btn"
                    onClick={() => prompt("import")}
                    title="Switch SARIF report or reload PasarKita sample"
                  >
                    <FolderSimple weight="regular" aria-hidden="true" />
                    <span>
                      {s.demo ? `Sample: ${projectLabel}` : projectLabel}
                    </span>
                  </button>
                </div>

                <nav className="xe-topnav" aria-label="Workspace navigation">
                  {PAGES.map((item, i) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.name}
                        type="button"
                        className="xe-nav-link"
                        aria-current={i === page ? "page" : undefined}
                        onClick={() => openConsole(i)}
                      >
                        <Icon
                          weight={i === page ? "fill" : "regular"}
                          aria-hidden="true"
                        />
                        <span>{item.name}</span>
                        {i === 2 && pending.length > 0 && (
                          <span className="xe-nav-badge">{pending.length}</span>
                        )}
                      </button>
                    );
                  })}
                </nav>

                <div className="xe-header-right">
                  <button
                    type="button"
                    className="xe-engine-btn"
                    onClick={() => prompt("engine")}
                  >
                    {s.ai ? (
                      <Sparkle weight="fill" aria-hidden="true" />
                    ) : (
                      <Cpu weight="regular" aria-hidden="true" />
                    )}
                    <span>{s.ai ? "Gemini ready" : "Local rules"}</span>
                  </button>
                  <button
                    type="button"
                    className="xe-btn xe-btn-sm xe-btn-ghost"
                    onClick={() => prompt("import")}
                  >
                    <UploadSimple weight="bold" aria-hidden="true" />
                    Import
                  </button>
                  <button
                    type="button"
                    className={"xe-icon-btn" + (busy ? " spinning" : "")}
                    aria-label="Sync workspace"
                    onClick={() => sync()}
                    disabled={busy}
                  >
                    <ArrowsClockwise weight="bold" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="xe-mobile-btn"
                    aria-expanded={menu}
                    onClick={() => toggle(!menu)}
                  >
                    {menu ? (
                      <X weight="bold" aria-hidden="true" />
                    ) : (
                      <List weight="bold" aria-hidden="true" />
                    )}
                    <span>{menu ? "Close" : "Menu"}</span>
                  </button>
                </div>
              </header>

              <nav
                className={"xe-mobile-drawer" + (menu ? " open" : "")}
                aria-label="Mobile workspace navigation"
              >
                <button
                  type="button"
                  className="xe-nav-link"
                  onClick={() => openSite()}
                >
                  <House weight="regular" aria-hidden="true" />
                  <span>Home & About</span>
                </button>
                {PAGES.map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      className="xe-nav-link"
                      aria-current={i === page ? "page" : undefined}
                      onClick={() => openConsole(i)}
                    >
                      <Icon
                        weight={i === page ? "fill" : "regular"}
                        aria-hidden="true"
                      />
                      <span>{item.name}</span>
                      {i === 2 && pending.length > 0 && (
                        <span className="xe-nav-badge">{pending.length}</span>
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="xe-nav-link"
                  onClick={() => {
                    toggle(false);
                    prompt("engine");
                  }}
                >
                  <Cpu weight="regular" aria-hidden="true" />
                  <span>
                    {s.ai ? "Engine: Gemini ready" : "Engine: Local rules"}
                  </span>
                </button>
              </nav>
            </>
          )}
        </div>

        {mode === "site" ? (
          <LandingView
            state={s}
            onLaunchConsole={openConsole}
            onPromptImport={() => prompt("import")}
            onOpenEngine={() => prompt("engine")}
          />
        ) : (
          <main key={page} className="xe-page">
            {warning}

            {page > 0 && (
              <div className="xe-view-head">
                <div>
                  <h1>{current.title}</h1>
                  <p className="xe-view-sub">{current.subtitle}</p>
                </div>
                {page === 1 && (
                  <button
                    type="button"
                    className="xe-btn xe-btn-primary"
                    onClick={() => prompt("import")}
                  >
                    <UploadSimple weight="bold" aria-hidden="true" />
                    Import SARIF
                  </button>
                )}
              </div>
            )}

            {page === 0 && (
              <OverviewView
                state={s}
                count={count}
                pendingCount={pending.length}
                goal={goal}
                query={q}
                busy={busy}
                searchRef={searchRef}
                onGoalChange={choose}
                onQueryChange={search}
                onAnalyze={() => sync("analyze", { goal })}
                onOpenEngine={() => prompt("engine")}
                onNavigate={openConsole}
                onSelectFinding={show}
              />
            )}

            {page === 1 && (
              <EvidenceView
                findings={findings}
                query={q}
                searchRef={searchRef}
                onQueryChange={search}
                onSelectFinding={show}
              />
            )}

            {page === 2 && (
              <ApprovalView
                state={s}
                busy={busy}
                onNavigate={openConsole}
                onSelectFinding={show}
                onDecide={(payload) => sync("decide", payload)}
              />
            )}

            {page === 3 && (
              <TicketsView
                tickets={tickets}
                busy={busy}
                onSelectFinding={show}
                onToggleTicket={(ticket, done) =>
                  sync("ticket", { done, ticket })
                }
              />
            )}

            {page === 4 && (
              <CompareView
                diff={diff}
                busy={busy}
                onPromptCompare={() => prompt("compare")}
                onLoadDemoCompare={() => sync("compare", { demo: true })}
                onSelectFinding={show}
              />
            )}

            {page === 5 && <HistoryView history={s.history} />}

            {page === 6 && (
              <CliMcpView
                secret={secret}
                busy={busy}
                onGenerateKey={() => sync("key")}
              />
            )}
          </main>
        )}

        <Dialogs
          dialogRef={dialog}
          detail={detail}
          upload={upload}
          aiConfigured={s.ai}
          busy={busy}
          warning={warning}
          onClose={close}
          onFail={fail}
          onSync={sync}
          onOpenConsole={openConsole}
        />
      </div>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
