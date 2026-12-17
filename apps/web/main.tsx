import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  Box,
  ClipboardCheck,
  Columns3,
  GitCompareArrows,
  History,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Moon,
  RefreshCw,
  ScanSearch,
  Sun,
  Terminal,
  Upload,
} from "lucide-react";
import type { View } from "../../packages/shared/state.ts";
import type { Finding } from "../../packages/reports/index.ts";
import { compare } from "../../packages/reports/index.ts";
import { AgentChat } from "./components/AgentChat.tsx";
import { AgentTrace } from "./components/AgentTrace.tsx";
import { AppDialog } from "./components/AppDialog.tsx";
import { ApprovalQueue } from "./components/ApprovalQueue.tsx";
import { AuditHistory } from "./components/AuditHistory.tsx";
import { CliMcpPanel } from "./components/CliMcpPanel.tsx";
import { ComparisonView } from "./components/ComparisonView.tsx";
import { FindingsPanel, FindingsList } from "./components/FindingsPanel.tsx";
import { TicketBoard } from "./components/TicketBoard.tsx";
import { XenonLogo } from "./components/XenonMark.tsx";
import "./style.css";

const pages = [
  "Tinjauan rilis",
  "Bukti",
  "Persetujuan",
  "Papan tiket",
  "Perbandingan",
  "Riwayat",
  "CLI & MCP",
  "Tanya agen",
];

const icons = [
  LayoutDashboard,
  ScanSearch,
  ClipboardCheck,
  Columns3,
  GitCompareArrows,
  History,
  Terminal,
  MessageSquare,
];

async function api(path: string, body?: object) {
  const res = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = (await res.json()) as View & { error: string; key: string };
  if (res.status === 401 && path === "state") throw Error("expired");
  if (!res.ok) throw Error(result.error);
  return result;
}

function readInitialTheme(): "dark" | "light" {
  try {
    return localStorage.getItem("xenon_theme") === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

function App() {
  const [view, setView] = useState<View>();
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  const [operation, setOperation] = useState("");
  const busy = !!operation;
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const [query, setQuery] = useState("");
  const [goal, setGoal] = useState("Prioritaskan risiko rilis");
  const [focus, setFocus] = useState("");
  const [maxProposals, setMaxProposals] = useState(3);
  const [detail, setDetail] = useState<Finding>();
  const [upload, setUpload] = useState("");
  const [secret, setSecret] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">(readInitialTheme);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("xenon_theme", theme);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (menuOpen || e.key !== "/" || detail || upload || page > 1) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [detail, upload, page, menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const desktop = matchMedia("(min-width: 951px)");
    const close = () => setMenuOpen(false);
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        menuButton.current?.focus();
      }
    };
    sidebar.current?.querySelector<HTMLButtonElement>('[aria-current="page"]')?.focus();
    desktop.addEventListener("change", close);
    window.addEventListener("keydown", escape);
    return () => {
      desktop.removeEventListener("change", close);
      window.removeEventListener("keydown", escape);
    };
  }, [menuOpen]);

  const closeModal = () => {
    setDetail(undefined);
    setUpload("");
  };

  async function sync(action?: string, input: object = {}, target?: number) {
    setOperation(action ?? "refresh");
    setError("");
    try {
      if (action) {
        const r = await api(action, { ...input, version: view?.version });
        if (action === "key") setSecret(r.key);
      }
      const state = await api("state").catch(async (e) => {
        if (e.message !== "expired" || view) throw e;
        await api("session", {});
        return api("state");
      });
      setView(state);
      closeModal();
      if (target !== undefined) {
        setPage(target);
        setQuery("");
      }
    } catch (e) {
      setError(
        e instanceof Error && e.message === "expired"
          ? "Sesi berakhir. Muat ulang halaman."
          : (e as Error).message,
      );
    } finally {
      setOperation("");
    }
  }

  useEffect(() => {
    void sync();
  }, []);

  if (!view) {
    return (
      <main className="content" style={{ maxWidth: 720, paddingTop: 64 }}>
        <div className="card">
          <div className="flex items-center gap-3 mb-3">
            <XenonLogo />
            <div>
              <span className="brand-title">Xenon</span>
              <span className="brand-sub">Cybersecurity Agentic AI</span>
            </div>
          </div>
          <p style={{ color: "var(--text-secondary)", margin: "8px 0 14px" }}>
            {error || "Menyiapkan ruang kerja keamanan Xenon…"}
          </p>
          {error && (
            <button
              type="button"
              className="btn primary"
              onClick={() => sync()}
            >
              Coba lagi
            </button>
          )}
        </div>
      </main>
    );
  }

  const { findings, run, decisions, tickets } = view;
  const pending =
    run?.drafts.filter((d) => !decisions.some((v) => v.id === d.id)) ?? [];
  const count = findings.reduce((n, f) => n + f.refs.length, 0);
  const diff = view.after && compare(findings, view.after);
  const openTickets = tickets.filter((t) => !t.done).length;
  const conflictCount = findings.filter((f) => f.conflict).length;
  const deferred = run?.deferred ?? [];
  const deferredRows = deferred.flatMap((d) =>
    findings.filter((f) => f.id === d.id),
  );

  const navigate = (n: number) => {
    if (menuOpen) menuButton.current?.focus();
    window.scrollTo(0, 0);
    setPage(n);
    setQuery("");
    setMenuOpen(false);
    setSecret("");
  };

  const handleUploadFile = async (file: File) => {
    if (file.size > 1048576) {
      setError("Maksimal 1 MB.");
      return;
    }
    try {
      await sync(
        upload,
        { report: JSON.parse(await file.text()) },
        upload === "import" ? 0 : 4,
      );
    } catch {
      setError("Berkas JSON tidak valid.");
    }
  };

  return (
    <div className="shell">
      {menuOpen && (
        <div
          className="drawer-backdrop"
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside id="navigation" ref={sidebar} className={"sidebar" + (menuOpen ? " open" : "")}>
        <div className="brand">
          <XenonLogo />
          <div>
            <span className="brand-title">Xenon</span>
            <span className="brand-sub">Agentic Security</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Navigasi utama">
          {pages.map((name, i) => {
            const Icon = icons[i];
            return (
              <button
                type="button"
                key={name}
                aria-current={i === page ? "page" : undefined}
                onClick={() => navigate(i)}
              >
                <Icon />
                {name}
                {i === 2 && pending.length > 0 && (
                  <span className="nav-badge">{pending.length}</span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      <section className="body">
        <header className="topbar">
          <button
            type="button"
            aria-label="Menu"
            ref={menuButton}
            aria-controls="navigation"
            aria-expanded={menuOpen}
            className="icon-btn mobile"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Menu />
          </button>
          <Box aria-hidden="true" />
          <strong className="project-name">{view.project}</strong>
          <span className="project-meta">{view.demo ? "Ruang demo" : "Laporan impor"}</span>

          <div className="ml-auto flex items-center gap-2">
            <span className="engine-status">
              <span
                className={"status-dot" + (view.ai ? "" : " local")}
                aria-hidden="true"
              />
              {view.ai ? "Gemini" : "Aturan lokal"}
            </span>

            <button
              type="button"
              className="icon-btn"
              aria-label="Ubah tema"
              title={
                theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap"
              }
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun /> : <Moon />}
            </button>

            <button
              type="button"
              className="icon-btn"
              aria-label="Muat ulang"
              title="Muat ulang data"
              onClick={() => sync()}
              disabled={busy}
            >
              <RefreshCw />
            </button>
          </div>
        </header>

        <main className="content" inert={menuOpen}>
          {error && (
            <div role="alert">
              <span>{error}</span>
              <button type="button" onClick={() => sync()}>
                Muat ulang
              </button>
            </div>
          )}

          <div className="heading-row">
            <h1>{pages[page]}</h1>
            {page < 2 && (
              <button
                type="button"
                className="btn"
                onClick={() => setUpload("import")}
              >
                <Upload />
                Impor SARIF
              </button>
            )}
          </div>

          {page === 0 && (
            <>
              <section className="release">
                <div className="release-overview">
                  <div>
                    <h2>{count} entri, {findings.length} temuan unik</h2>
                    <p>{count - findings.length} entri berulang telah digabungkan.</p>
                  </div>
                  <dl className="release-counts num">
                    <div><dt>Konflik bukti</dt><dd>{conflictCount}</dd></div>
                    <div><dt>Usulan tertunda</dt><dd>{pending.length}</dd></div>
                    <div><dt>Tiket terbuka</dt><dd>{openTickets}</dd></div>
                  </dl>
                  {run && (
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => navigate(pending.length ? 2 : 3)}
                    >
                      {pending.length ? "Tinjau usulan" : "Lihat tiket"}
                      <ArrowRight />
                    </button>
                  )}
                </div>
                {!run && (
                  <div className="actions">
                    <select
                      className="select-control"
                      disabled={busy}
                      aria-label="Tujuan analisis"
                      value={goal}
                      onChange={(e) => setGoal(e.target.value)}
                    >
                      <option>Prioritaskan risiko rilis</option>
                      <option>Periksa bukti yang berbeda</option>
                      <option>Fokus khusus…</option>
                    </select>
                    {goal === "Fokus khusus…" && (
                      <input
                        className="select-control"
                        disabled={busy}
                        aria-label="Fokus analisis"
                        placeholder="Mis. utamakan data pelanggan dan pembayaran"
                        maxLength={300}
                        value={focus}
                        onChange={(e) => setFocus(e.target.value)}
                      />
                    )}
                    <select
                      className="select-control"
                      disabled={busy}
                      aria-label="Jumlah usulan"
                      value={maxProposals}
                      onChange={(e) =>
                        setMaxProposals(Number(e.target.value))
                      }
                    >
                      {[3, 5, 10, 20].map((n) => (
                        <option key={n} value={n}>
                          {n} usulan
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn primary"
                      disabled={
                        busy ||
                        !count ||
                        (goal === "Fokus khusus…" && !focus.trim())
                      }
                      onClick={() =>
                        sync("analyze", {
                          goal:
                            goal === "Fokus khusus…"
                              ? focus.trim()
                              : goal,
                          maxProposals,
                        })
                      }
                    >
                      {operation === "analyze" ? "Menganalisis…" : "Jalankan analisis"}
                      <ArrowRight />
                    </button>
                  </div>
                )}
              </section>

              <AgentTrace
                run={run}
                busy={operation === "analyze"}
                goal={goal === "Fokus khusus…" ? focus.trim() : goal}
                aiConfigured={view.ai}
              />

              {deferredRows.length > 0 && (
                <section className="panel" aria-label="Temuan yang ditunda agen">
                  <h3 className="pad">
                    Ditunda agen{" "}
                    <span className="count-pill">{deferredRows.length}</span>{" "}
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 400,
                        color: "var(--text-muted)",
                      }}
                    >
                      Catatan agen, bukan keputusan.
                    </span>
                  </h3>
                  <FindingsList
                    rows={deferredRows}
                    onSelect={setDetail}
                    note={(f) =>
                      deferred.find((d) => d.id === f.id)?.reason ?? ""
                    }
                  />
                </section>
              )}
            </>
          )}

          {page < 2 && (
            <FindingsPanel
              findings={findings}
              query={query}
              onQueryChange={setQuery}
              onSelect={setDetail}
              searchRef={searchRef}
            />
          )}

          {page === 2 && (
            <ApprovalQueue
              report={view.report}
              findings={findings}
              run={run}
              decisions={decisions}
              busy={busy}
              onInspect={setDetail}
              onDecide={(payload) => sync("decide", payload)}
              onStartReview={() => navigate(0)}
              onOpenTickets={() => navigate(3)}
            />
          )}

          {page === 3 && (
            <TicketBoard
              tickets={tickets}
              verification={view.verification}
              busy={busy}
              onInspect={setDetail}
              onToggleDone={(ticket, done) =>
                sync("ticket", { done, ticket })
              }
            />
          )}

          {page === 4 && (
            <ComparisonView
              diff={diff}
              busy={busy}
              aiConfigured={view.ai}
              verification={view.verification}
              onVerify={() => sync("verify")}
              onImportCompare={() => setUpload("compare")}
              onUseDemoCompare={() => sync("compare", { demo: true })}
              onSelectFinding={setDetail}
            />
          )}

          {page === 5 && <AuditHistory history={view.history} />}

          {page === 6 && (
            <CliMcpPanel
              secret={secret}
              busy={busy}
              onGenerateKey={() => sync("key")}
            />
          )}

          {page === 7 && (
            <AgentChat
              chat={view.chat ?? []}
              findings={findings}
              busy={operation === "ask"}
              aiConfigured={view.ai}
              onAsk={(question) => sync("ask", { question })}
              onInspect={setDetail}
            />
          )}
        </main>
      </section>

      <AppDialog
        detail={detail}
        upload={upload}
        busy={busy}
        error={error}
        onClose={closeModal}
        onRetry={() => sync()}
        onUploadFile={handleUploadFile}
        onLoadDemo={() => sync("import", { demo: true }, 0)}
      />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
