import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ShieldCheck,
  LayoutDashboard,
  ScanSearch,
  ClipboardCheck,
  Columns3,
  GitCompareArrows,
  History,
  Terminal,
  ChevronRight,
  Upload,
  ArrowRight,
  Search,
  Box,
  Layers,
  Check,
  X,
  Menu,
  RefreshCw,
  FileJson,
  Workflow,
  Command,
  KeyRound,
  Activity,
} from "lucide-react";
import type { View } from "../../packages/shared/state.ts";
import type { Finding } from "../../packages/reports/index.ts";
import { compare } from "../../packages/reports/index.ts";
import "./style.css";
const pages = [
  "Tinjauan rilis",
  "Bukti",
  "Persetujuan",
  "Papan tiket",
  "Perbandingan",
  "Riwayat",
  "CLI & MCP",
];
const icons = [
  LayoutDashboard,
  ScanSearch,
  ClipboardCheck,
  Columns3,
  GitCompareArrows,
  History,
  Terminal,
];
const labels: Record<string, string> = {
  error: "Galat",
  warning: "Peringatan",
  note: "Catatan",
  none: "Tanpa tingkat",
  unknown: "Belum dinilai",
};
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
function Signal() {
  return (
    <svg className="signal" aria-hidden="true" viewBox="0 0 360 224">
      {Array.from({ length: 29 }, (_, i) => (
        <path
          key={i}
          fill="none"
          stroke={i % 5 ? "#acb8ff" : "#ecfaff"}
          strokeWidth={i % 5 ? 1 : 2}
          opacity={0.28 + i * 0.018}
          transform={"translate(" + i * 3 + " " + i * 1.1 + ")"}
          d="M125 14 L205 42 V99 Q205 148 125 186 Q45 148 45 99 V42Z"
        />
      ))}
      <path
        stroke="#fff"
        strokeWidth="9"
        fill="none"
        d="m181 125 20 20 39-47"
      />
    </svg>
  );
}
function App() {
  const [s, set] = useState<View>(),
    [error, fail] = useState(""),
    [page, go] = useState(0),
    [busy, wait] = useState(false),
    [q, search] = useState(""),
    [goal, choose] = useState("Prioritaskan risiko rilis"),
    [detail, show] = useState<Finding>(),
    [upload, prompt] = useState(""),
    [secret, reveal] = useState(""),
    [menu, toggle] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (detail || upload) dialog.current?.showModal();
    else dialog.current?.close();
  }, [detail, upload]);
  const close = () => {
    show(undefined);
    prompt("");
  };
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
        go(target);
        search("");
      }
    } catch (e) {
      fail(
        e instanceof Error && e.message === "expired"
          ? "Sesi berakhir. Muat ulang halaman."
          : (e as Error).message,
      );
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void sync();
  }, []);
  if (!s)
    return (
      <main>
        {error || "Menyiapkan ruang kerja…"}
        {error && <button onClick={() => sync()}>Coba lagi</button>}
      </main>
    );
  const { findings, run, decisions, tickets } = s;
  const pending =
    run?.drafts.filter((d) => !decisions.some((v) => v.id === d.id)) ?? [];
  const count = findings.reduce((n, f) => n + f.refs.length, 0);
  const diff = s.after && compare(findings, s.after);
  const nav = (n: number) => {
    go(n);
    search("");
    toggle(false);
    reveal("");
  };
  const list = (rows: Finding[]) => (
    <div className="list">
      {rows.length === 0 && <p className="pad">Tidak ada temuan.</p>}
      {rows.map((f) => (
        <button className="row" key={f.key} onClick={() => show(f)}>
          <span className={"level " + f.level}>{labels[f.level]}</span>
          <span className="grow min-w-0">
            <strong>{f.title}</strong>
            <small>
              {f.id} · {f.rule} · {f.path}
              {f.line && ":" + f.line}
            </small>
          </span>
          <span className="refs">
            <Layers />
            {f.refs.length} bukti
          </span>
          <ChevronRight />
        </button>
      ))}
    </div>
  );
  const warning = error && (
    <div role="alert">
      {error} <button onClick={() => sync()}>Muat ulang</button>
    </div>
  );
  return (
    <div className="shell">
      <aside className={menu ? "open" : ""}>
        <div className="brand">
          <span>
            <ShieldCheck />
          </span>
          CyberKaka
        </div>
        <div className="project">
          <Box />
          <div>
            <strong>{s.project}</strong>
            <small>{s.demo ? "Ruang demo" : "Laporan impor"}</small>
          </div>
        </div>
        <nav>
          {pages.map((name, i) => {
            const Icon = icons[i];
            return (
              <button
                key={name}
                aria-current={i === page ? "page" : undefined}
                onClick={() => nav(i)}
              >
                <Icon />
                {name}
                {i === 2 && pending.length > 0 && <b>{pending.length}</b>}
              </button>
            );
          })}
        </nav>
        <footer>
          <Activity />
          {s.ai ? "Gemini dikonfigurasi" : "Mode aturan lokal"}
        </footer>
      </aside>
      <section className="body">
        <header>
          <button
            aria-label="Menu"
            className="mobile"
            onClick={() => toggle(!menu)}
          >
            <Menu />
          </button>
          {s.project}
          <ChevronRight />
          <strong>{pages[page]}</strong>
          <button
            className="ml-auto"
            aria-label="Muat ulang"
            onClick={() => sync()}
            disabled={busy}
          >
            <RefreshCw />
          </button>
          <span className="avatar">PK</span>
        </header>
        <main>
          {warning}
          <div className="heading">
            <h1>{pages[page]}</h1>
            {page < 2 && (
              <button className="btn" onClick={() => prompt("import")}>
                <Upload />
                Impor SARIF
              </button>
            )}
          </div>
          {page === 0 && (
            <>
              <section className="hero">
                <Signal />
                <div className="relative">
                  <div className="flex items-center gap-2">
                    <Workflow />{" "}
                    {run ? run.mode : s.ai ? "Analis Gemini" : "Analis lokal"}
                  </div>
                  <h2>
                    {count} entri, {findings.length} temuan unik
                  </h2>
                  <p>
                    {run
                      ? pending.length + " usulan menunggu keputusan Anda."
                      : count -
                        findings.length +
                        " entri berulang telah digabungkan."}
                  </p>
                  <div className="actions">
                    {run ? (
                      <button
                        className="btn"
                        onClick={() => nav(pending.length ? 2 : 3)}
                      >
                        {pending.length ? "Tinjau usulan" : "Lihat tiket"}
                        <ArrowRight />
                      </button>
                    ) : (
                      <>
                        <select
                          aria-label="Tujuan analisis"
                          value={goal}
                          onChange={(e) => choose(e.target.value)}
                        >
                          <option>Prioritaskan risiko rilis</option>
                          <option>Periksa bukti yang berbeda</option>
                        </select>
                        <button
                          className="btn"
                          disabled={busy || !count}
                          onClick={() => sync("analyze", { goal })}
                        >
                          {busy ? "Memproses…" : "Jalankan analisis"}
                          <ArrowRight />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </section>
              {run && (
                <article>
                  <h3>Langkah analisis · {run.duration} ms</h3>
                  {run.trace.map((t, i) => (
                    <p key={i} className="flex gap-2 items-center">
                      <Check />
                      {t}
                    </p>
                  ))}
                </article>
              )}
            </>
          )}
          {page < 2 && (
            <section className="panel">
              <div className="toolbar">
                <h3>
                  Temuan <b>{findings.length}</b>
                </h3>
                <label>
                  <Search />
                  <input
                    type="search"
                    aria-label="Cari temuan"
                    placeholder="Cari temuan…"
                    value={q}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
              </div>
              {list(
                findings.filter((f) =>
                  [f.rule, f.title, f.path, f.id]
                    .join(" ")
                    .toLowerCase()
                    .includes(q.toLowerCase()),
                ),
              )}
            </section>
          )}
          {page === 2 &&
            (!run ? (
              <button className="btn" onClick={() => nav(0)}>
                Mulai dari tinjauan rilis <ArrowRight />
              </button>
            ) : (
              run.drafts.map((d) => {
                const f = findings.find((v) => v.id === d.id)!,
                  decision = decisions.find((v) => v.id === d.id);
                return (
                  <article key={s.report + d.id}>
                    <button className="link" onClick={() => show(f)}>
                      {d.id} · Lihat bukti <ChevronRight />
                    </button>
                    <h3>{f.title}</h3>
                    <p>{d.why}</p>
                    {decision ? (
                      <strong>
                        {decision.ticket
                          ? "Disetujui · " + decision.ticket
                          : "Ditolak"}
                      </strong>
                    ) : (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const status = (
                            (e.nativeEvent as SubmitEvent)
                              .submitter as HTMLButtonElement
                          )?.value;
                          if (status && !busy)
                            sync("decide", {
                              ...Object.fromEntries(
                                new FormData(e.currentTarget),
                              ),
                              id: d.id,
                              status,
                            });
                        }}
                      >
                        <label>
                          Penanggung jawab
                          <input
                            name="owner"
                            maxLength={60}
                            defaultValue={d.owner}
                            required
                          />
                        </label>
                        <label>
                          Tindakan
                          <textarea
                            name="action"
                            maxLength={450}
                            defaultValue={d.action}
                            required
                          />
                        </label>
                        <label>
                          Kriteria penerimaan
                          <textarea
                            name="check"
                            maxLength={450}
                            defaultValue={d.check}
                            required
                          />
                        </label>
                        <div className="actions">
                          <button
                            className="btn"
                            value="rejected"
                            disabled={busy}
                          >
                            <X />
                            Tolak
                          </button>
                          <button
                            className="btn primary"
                            value="approved"
                            disabled={busy}
                          >
                            <Check />
                            Setujui & buat tiket
                          </button>
                        </div>
                      </form>
                    )}
                  </article>
                );
              })
            ))}
          {page === 3 && (
            <div className="grid md:grid-cols-2 gap-5">
              {[false, true].map((done) => (
                <div key={String(done)}>
                  <h3>
                    {done ? "Selesai" : "Terbuka"}{" "}
                    <b>{tickets.filter((t) => t.done === done).length}</b>
                  </h3>
                  {tickets
                    .filter((t) => t.done === done)
                    .map((t) => (
                      <article key={t.ticket}>
                        <button
                          className="link"
                          onClick={() => show(t.finding)}
                        >
                          {t.ticket} · {t.owner}
                          <ChevronRight />
                        </button>
                        <h3>{t.finding.title}</h3>
                        <p>{t.action}</p>
                        <p>{t.check}</p>
                        <button
                          className="btn"
                          disabled={busy}
                          onClick={() =>
                            sync("ticket", { done: !done, ticket: t.ticket })
                          }
                        >
                          {done ? "Buka kembali" : "Konfirmasi selesai"}
                        </button>
                      </article>
                    ))}
                </div>
              ))}
            </div>
          )}
          {page === 4 && (
            <>
              <div className="actions">
                <button
                  className="btn primary"
                  onClick={() => prompt("compare")}
                >
                  Impor laporan lanjutan
                </button>
                <button
                  className="btn"
                  disabled={busy}
                  onClick={() => sync("compare", { demo: true })}
                >
                  Gunakan contoh lanjutan
                </button>
              </div>
              <p>
                Temuan yang hilang tetap perlu dikonfirmasi. Status tiket tidak
                berubah otomatis.
              </p>
              {diff &&
                (["missing", "persistent", "added"] as const).map((k, i) => (
                  <section key={k} className="panel">
                    <h3 className="pad">
                      {["Tidak terlihat lagi", "Masih terlihat", "Baru"][i]} ·{" "}
                      {diff[k].length}
                    </h3>
                    {list(diff[k])}
                  </section>
                ))}
            </>
          )}
          {page === 5 && (
            <article>
              {!s.history.length && "Belum ada tindakan."}
              {s.history.map((h, i) => (
                <div className="py-3 border-b border-slate-100" key={i}>
                  <small>{h.created} UTC</small>
                  {h.event}
                </div>
              ))}
            </article>
          )}
          {page === 6 && (
            <article>
              <h3 className="flex gap-2 items-center">
                <Command />
                Hubungkan perangkat
              </h3>
              <p>
                Kunci dapat membaca data, mengimpor laporan dan menjalankan
                analisis. Persetujuan hanya tersedia di web. Kunci baru
                membatalkan kunci sebelumnya.
              </p>
              <button
                className="btn primary"
                disabled={busy}
                onClick={() => sync("key")}
              >
                <KeyRound />
                Buat kunci baru
              </button>
              {secret && <pre>{secret}</pre>}
              <pre>
                CYBERKAKA_URL={location.origin} CYBERKAKA_KEY=… cyberkaka login
                {"\n"}cyberkaka findings{"\n"}cyberkaka-mcp
              </pre>
            </article>
          )}
        </main>
      </section>
      <dialog ref={dialog} onCancel={close}>
        <button className="float-right" aria-label="Tutup" onClick={close}>
          <X />
        </button>
        {detail && (
          <>
            <span className={"level " + detail.level}>
              {labels[detail.level]}
            </span>
            <h3>{detail.title}</h3>
            <p>
              {detail.id} · {detail.tool} · {detail.rule}
            </p>
            <pre>
              {detail.path} {detail.line}
            </pre>
            {detail.conflict && (
              <strong>Bukti berbeda. Periksa sumber asli.</strong>
            )}
            <p>Referensi laporan</p>
            <pre>{detail.refs.join("\n")}</pre>
          </>
        )}
        {upload && (
          <>
            <h3>Impor SARIF 2.1.0</h3>
            <p>
              Maksimal 1 MB dan 200 entri. Gunakan data sintetis atau laporan
              yang telah disamarkan.
            </p>
            {upload === "import" && (
              <p>
                Impor mengganti analisis dan usulan saat ini. Tiket lama tetap
                tersimpan.
              </p>
            )}
            <input
              type="file"
              aria-label="Berkas SARIF"
              disabled={busy}
              accept=".json,.sarif"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                if (file.size > 1048576) return fail("Maksimal 1 MB.");
                try {
                  await sync(
                    upload,
                    { report: JSON.parse(await file.text()) },
                    upload === "import" ? 0 : 4,
                  );
                } catch {
                  fail("Berkas JSON tidak valid.");
                }
              }}
            />
            {upload === "import" && (
              <button
                className="btn mt-4"
                disabled={busy}
                onClick={() => sync("import", { demo: true }, 0)}
              >
                <FileJson />
                Muat contoh awal
              </button>
            )}
            {warning}
          </>
        )}
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
