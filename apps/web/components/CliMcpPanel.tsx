import React, { useEffect, useState } from "react";
import { Check, Command, Copy, KeyRound, ShieldAlert } from "lucide-react";
import { copyText } from "./ui.ts";

function CopyBlock({
  label,
  code,
}: {
  label: string;
  code: string;
}) {
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(""), 2200);
    return () => clearTimeout(timer);
  }, [status]);

  return (
    <div className="copy-block">
      <div className="flex items-center justify-between gap-2 mb-1">
        <span
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: "var(--text-secondary)",
          }}
        >
          {label}
        </span>
        <button
          type="button"
          className="btn sm copy-button"
          aria-live="polite"
          onClick={async () => setStatus(await copyText(code) ? "Tersalin" : "Gagal menyalin")}
        >
          {status === "Tersalin" ? (
            <>
              <Check style={{ width: 13, height: 13, color: "var(--sev-ok)" }} />
              Tersalin
            </>
          ) : (
            <>
              <Copy style={{ width: 13, height: 13 }} />
              {status || "Salin"}
            </>
          )}
        </button>
      </div>
      <pre style={{ marginTop: 4 }}>{code}</pre>
    </div>
  );
}

export function CliMcpPanel({
  secret,
  busy,
  onGenerateKey,
}: {
  secret: string;
  busy: boolean;
  onGenerateKey: () => void;
}) {
  const cliSnippet =
    "CYBERKAKA_URL=" +
    location.origin +
    " CYBERKAKA_KEY=… cyberkaka login\ncyberkaka findings\ncyberkaka-mcp";

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        xenon: {
          command: "cyberkaka-mcp",
        },
      },
    },
    null,
    2,
  );

  return (
    <section className="card" style={{ marginTop: 0 }}>
      <div className="flex items-center gap-2.5">
        <Command style={{ color: "var(--accent)" }} />
        <h3>Hubungkan perangkat Xenon CLI & MCP</h3>
      </div>

      <p
        style={{
          margin: "10px 0 14px",
          color: "var(--text-secondary)",
          fontSize: 13.5,
        }}
      >
        Kunci dapat membaca data, mengimpor laporan dan menjalankan analisis.
        Persetujuan hanya tersedia di web. Kunci baru membatalkan kunci
        sebelumnya.
      </p>

      <div className="callout warn" style={{ marginBottom: 16 }}>
        <strong className="flex items-center gap-1.5" style={{ color: "var(--sev-warning)" }}>
          <ShieldAlert style={{ width: 13, height: 13 }} />
          Batas otorisasi agen & CLI
        </strong>
        Klien eksternal (CLI & MCP) tidak pernah dapat menyetujui usulan atau
        membuat tiket secara sepihak.
      </div>

      <button
        type="button"
        className="btn primary"
        disabled={busy}
        onClick={onGenerateKey}
      >
        <KeyRound />
        Buat kunci baru
      </button>

      {secret && (
        <CopyBlock
          key={secret}
          label="Kunci akses baru (tampil satu kali)"
          code={secret}
        />
      )}

      <CopyBlock label="Perintah CLI" code={cliSnippet} />
      <CopyBlock label="Konfigurasi MCP (stdio)" code={mcpSnippet} />
    </section>
  );
}
