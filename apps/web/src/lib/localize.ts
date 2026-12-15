import type { Finding } from "../../../../packages/reports/index.ts";
import type { Draft } from "../../../../packages/agent/index.ts";

/**
 * Translates built-in Indonesian backend/fixture demo strings into idiomatic English
 * without touching backend source files, preserving authentic project naming (PasarKita).
 */

const DEMO_TITLES: Record<string, string> = {
  "Data pelanggan muncul di log pembayaran":
    "Customer PII exposed in payment transaction logs",
  "Pembaruan dependensi tertunda":
    "Pending security update in locked runtime dependency",
  "Masa simpan data belum ditentukan":
    "Order retention window not enforced by data policy",
  "Pemilik layanan belum tercatat":
    "Service ownership metadata missing from release manifest",
  "Dokumentasi pengujian belum lengkap":
    "Regression verification notes incomplete for checkout flow",
  "Konfigurasi cadangan perlu ditinjau":
    "Backup snapshot configuration requires release review",
  "Kebijakan retensi log belum ditinjau":
    "Audit log retention schedule pending compliance check",
};

const DEMO_OWNERS: Record<string, string> = {
  Backend: "Payments Engineering",
  Platform: "Platform Infrastructure",
  Data: "Data Governance",
  Engineering: "Core Engineering",
};

const DEMO_ACTIONS: Record<string, string> = {
  "Samarkan identitas pelanggan sebelum pencatatan pembayaran.":
    "Redact customer identifiers and payment tokens before structured log emission.",
  "Tinjau pembaruan yang dilaporkan dan perbarui berkas kunci sesuai kompatibilitas.":
    "Evaluate advisory impact and upgrade lockfile dependencies to patched versions.",
  "Tetapkan masa simpan pesanan bersama pemilik data.":
    "Define automated TTL retention rules for order records with data stewards.",
};

const DEMO_CHECKS: Record<string, string> = {
  "Uji transaksi sintetis dan pastikan log bebas identitas pelanggan.":
    "Run synthetic checkout suite and verify zero PII fields appear in log sinks.",
  "Uji regresi lulus dan laporan dependensi ditinjau ulang.":
    "All regression suites pass and clean SARIF dependency scan is attached.",
  "Uji batas retensi dengan pesanan sintetis.":
    "Verify automated purge job against synthetic expired order fixtures.",
};

const ERROR_MAP: Record<string, string> = {
  "Maksimal 1 MB.": "Maximum payload size is 1 MB.",
  "Permintaan tidak valid.": "Invalid request payload.",
  "Origin ditolak.": "Cross-origin request rejected.",
  "Terlalu banyak permintaan. Coba lagi sebentar.":
    "Rate limit reached. Wait a moment and try again.",
  "Sesi tidak aktif.": "Workspace session expired.",
  "Perlu persetujuan di web.": "Human approval can only be submitted from the web console.",
  "Versi berubah. Muat ulang untuk memeriksa keputusan.":
    "Workspace state changed in another client. Refresh to sync latest decisions.",
  "Gunakan SARIF 2.1.0 sesuai format CyberKaka (maks. 200 entri).":
    "Provide a valid SARIF 2.1.0 report (up to 8 runs and 200 results).",
  "Impor laporan baru untuk memulai analisis berikutnya.":
    "Import a fresh SARIF report before starting a new triage run.",
  "Analisis gagal. Coba lagi. Keputusan sebelumnya tetap tersimpan.":
    "Agent triage failed. Retry when ready; previous decisions remain intact.",
  "Ruang demo penuh.": "Workspace storage quota reached.",
  "Periksa kembali isian.": "Check all required form fields.",
  "Layanan tidak tersedia.": "Service temporarily unavailable.",
};

export function scrubPunctuation(input: string): string {
  return input
    .replace(/[\u00B7\u2013\u2014]/g, " / ")
    .replace(/\s+\/\s+/g, " / ")
    .trim();
}

export function displayProject(name: string, _demo: boolean): string {
  return scrubPunctuation(name);
}

export function displayTool(tool: string): string {
  if (tool === "Kaka Demo") return "SARIF 2.1.0";
  return scrubPunctuation(tool);
}

export function displayFindingTitle(finding: Finding): string {
  return DEMO_TITLES[finding.title] ?? scrubPunctuation(finding.title);
}

export function displayMode(mode?: string, aiConfigured?: boolean): string {
  if (!mode) return aiConfigured ? "Gemini 2.5 Flash" : "Rule-based triage";
  if (mode === "Gemini") return "Gemini 2.5 Flash";
  if (mode === "Aturan lokal") return "Rule-based triage";
  return scrubPunctuation(mode);
}

export function displayDraft(draft: Draft): Draft {
  let action = DEMO_ACTIONS[draft.action] ?? draft.action;
  const genericAction = draft.action.match(
    /^Tinjau bukti (.+) bersama pemilik komponen dan dokumentasikan perbaikan\.$/,
  );
  if (genericAction) {
    action = `Review ${genericAction[1]} evidence with the component owner and document the remediation patch.`;
  }

  let check = DEMO_CHECKS[draft.check] ?? draft.check;
  const genericCheck = draft.check.match(
    /^Lampirkan hasil uji regresi serta laporan baru untuk (.+)\.$/,
  );
  if (genericCheck) {
    check = `Attach passing regression test logs and an updated SARIF scan for ${genericCheck[1]}.`;
  }

  let why = draft.why;
  if (why === "Bukti berbeda. Konfirmasi sumber terlebih dahulu.") {
    why = "Conflicting evidence detected across runs. Verify raw source lines before patching.";
  } else {
    const prioMatch = why.match(/^Prioritas laporan (\w+)\s*·\s*(\d+) bukti$/);
    if (prioMatch) {
      why = `Ranked by ${prioMatch[1]} severity across ${prioMatch[2]} grouped SARIF occurrences.`;
    }
  }

  return {
    ...draft,
    owner: DEMO_OWNERS[draft.owner] ?? scrubPunctuation(draft.owner),
    action: scrubPunctuation(action),
    check: scrubPunctuation(check),
    why: scrubPunctuation(why),
  };
}

export function parseTraceStep(raw: string): { fn: string; detail: string } {
  if (raw.startsWith("project_context")) {
    const isDemo = raw.includes("PasarKita");
    return {
      fn: "project_context()",
      detail: isDemo
        ? "Loaded PasarKita release scope and approval policy"
        : "Loaded report scope and human approval policy",
    };
  }
  const inv = raw.match(/^inventory\s*·\s*(\d+)/);
  if (inv) {
    return {
      fn: "inventory()",
      detail: `Indexed ${inv[1]} unique deduplicated findings`,
    };
  }
  const ev = raw.match(/^evidence\s*·\s*(.+)$/);
  if (ev) {
    return {
      fn: "evidence()",
      detail: `Verified source locations for ${ev[1]}`,
    };
  }
  const prop = raw.match(/^propose\s*·\s*(\d+)/);
  if (prop) {
    return {
      fn: "propose()",
      detail: `Queued ${prop[1]} verified remediation proposals for review`,
    };
  }
  return {
    fn: "step()",
    detail: scrubPunctuation(raw),
  };
}

export function displayHistoryEvent(raw: string): string {
  if (raw === "Demo") return "Initialized PasarKita sandbox workspace";
  if (raw === "Kunci klien diperbarui") return "Rotated CLI and MCP bearer key";

  const imp = raw.match(/^Impor\s*·\s*([a-f0-9-]+)\s*·\s*(\d+) temuan$/i);
  if (imp) {
    return `Imported SARIF report (${imp[1].slice(0, 8)}) with ${imp[2]} unique findings`;
  }

  const cmp = raw.match(/^Bandingkan\s*·\s*([a-f0-9-]+)\s*·\s*(\d+) tidak terlihat$/i);
  if (cmp) {
    return `Compared follow-up report (${cmp[1].slice(0, 8)}): ${cmp[2]} baseline findings no longer observed`;
  }

  const tkDone = raw.match(/^(TK-\d+) selesai dikonfirmasi$/);
  if (tkDone) return `Confirmed ticket ${tkDone[1]} resolved after verification`;

  const tkOpen = raw.match(/^(TK-\d+) dibuka kembali$/);
  if (tkOpen) return `Reopened ticket ${tkOpen[1]} for follow-up inspection`;

  if (raw.startsWith("Aturan lokal · ") || raw.startsWith("Gemini · ")) {
    const engine = raw.startsWith("Gemini") ? "Gemini 2.5 Flash" : "Rule-based triage";
    return `Completed ${engine} run (project_context -> inventory -> evidence -> propose)`;
  }

  const parts = raw.split(" · ");
  if (parts.length >= 7 && (parts[2] === "approved" || parts[2] === "rejected")) {
    const [, findingId, status, ticketId, owner] = parts;
    return status === "approved"
      ? `Approved ${findingId} and opened ${ticketId} assigned to ${DEMO_OWNERS[owner] ?? owner}`
      : `Declined proposal for ${findingId}`;
  }

  return scrubPunctuation(raw);
}

export function displayError(message: string): string {
  return ERROR_MAP[message] ?? scrubPunctuation(message);
}
