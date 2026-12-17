import React, { useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  FileJson,
  UploadCloud,
  X,
} from "lucide-react";
import type { Finding } from "../../../packages/reports/index.ts";
import { copyText, severityLabel } from "./ui.ts";

export function AppDialog({
  detail,
  upload,
  busy,
  error,
  onClose,
  onRetry,
  onUploadFile,
  onLoadDemo,
}: {
  detail?: Finding;
  upload: string;
  busy: boolean;
  error: string;
  onClose: () => void;
  onRetry: () => void;
  onUploadFile: (file: File) => void;
  onLoadDemo: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [dragging, setDragging] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

  const open = Boolean(detail || upload);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open) {
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without `closedBy` (e.g. Safari)
  useEffect(() => {
    const el = dialogRef.current;
    if (!el || "closedBy" in HTMLDialogElement.prototype) return;

    const outside = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) onClose();
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
    };
  }, [onClose]);

  const locationText = detail
    ? detail.path + (detail.line ? ":" + detail.line : "")
    : "";

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={onClose}
    >
      <div className="flex items-start justify-between gap-4 mb-3">
        {detail ? (
          <span className={"level " + detail.level}>
            {severityLabel(detail.level)}
          </span>
        ) : (
          <span className="count-pill">SARIF 2.1.0</span>
        )}
        <button
          type="button"
          className="icon-btn"
          aria-label="Tutup"
          onClick={onClose}
        >
          <X />
        </button>
      </div>

      {detail && (
        <>
          <h3 id={titleId} style={{ fontSize: 18, marginBottom: 8 }}>
            {detail.title}
          </h3>
          <div className="flex items-center gap-2 flex-wrap mb-3">
            <span className="hero-stat mono">{detail.id}</span>
            <span className="hero-stat">{detail.tool}</span>
            <span className="hero-stat mono">{detail.rule}</span>
          </div>

          <div className="flex items-center justify-between gap-2 mb-1">
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--text-secondary)",
              }}
            >
              Lokasi artefak
            </span>
            <button
              type="button"
              className="btn sm"
              onClick={async () => {
                if (await copyText(locationText)) {
                  setCopiedPath(true);
                  setTimeout(() => setCopiedPath(false), 1600);
                }
              }}
            >
              {copiedPath ? (
                <>
                  <Check
                    style={{ width: 13, height: 13, color: "var(--sev-ok)" }}
                  />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy style={{ width: 13, height: 13 }} />
                  Salin lokasi
                </>
              )}
            </button>
          </div>
          <pre style={{ marginTop: 4 }}>{locationText}</pre>

          {detail.conflict && (
            <div className="callout warn">
              <strong
                className="flex items-center gap-1.5"
                style={{ color: "var(--sev-warning)" }}
              >
                <AlertTriangle style={{ width: 13, height: 13 }} />
                Konflik bukti terdeteksi
              </strong>
              Bukti berbeda. Periksa sumber asli.
            </div>
          )}

          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: "var(--text-secondary)",
              marginTop: 14,
            }}
          >
            Referensi laporan ({detail.refs.length})
          </div>
          <pre style={{ maxHeight: 190, overflowY: "auto" }}>
            {detail.refs.join("\n")}
          </pre>
        </>
      )}

      {upload && (
        <>
          <h3 id={titleId} style={{ fontSize: 18, marginBottom: 6 }}>
            Impor SARIF 2.1.0
          </h3>
          <p
            style={{
              margin: "0 0 12px",
              color: "var(--text-secondary)",
              fontSize: 13,
            }}
          >
            Maksimal 1 MB dan 200 entri. Gunakan data sintetis atau laporan yang
            telah disamarkan.
          </p>
          {upload === "import" && (
            <div className="callout" style={{ marginBottom: 14 }}>
              Impor mengganti analisis dan usulan saat ini. Tiket lama tetap
              tersimpan.
            </div>
          )}

          <div
            className={"dropzone" + (dragging ? " active" : "")}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file && !busy) onUploadFile(file);
            }}
          >
            <div className="flex items-center gap-2 mb-2">
              <UploadCloud style={{ color: "var(--accent)" }} />
              <span style={{ fontWeight: 600, fontSize: 13.5 }}>
                Seret & lepas berkas `.json` atau `.sarif`, atau pilih dari
                perangkat
              </span>
            </div>
            <input
              type="file"
              aria-label="Berkas SARIF"
              disabled={busy}
              accept=".json,.sarif"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) onUploadFile(file);
              }}
            />
          </div>

          {upload === "import" && (
            <button
              type="button"
              className="btn mt-4"
              disabled={busy}
              onClick={onLoadDemo}
            >
              <FileJson />
              Muat contoh awal
            </button>
          )}

          {error && (
            <div role="alert" style={{ marginTop: 14, marginBottom: 0 }}>
              <span>{error}</span>
              <button type="button" onClick={onRetry}>
                Muat ulang
              </button>
            </div>
          )}
        </>
      )}
    </dialog>
  );
}
