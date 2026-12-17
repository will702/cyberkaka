export const severityLabels: Record<string, string> = {
  error: "Galat",
  warning: "Peringatan",
  note: "Catatan",
  none: "Tanpa tingkat",
  unknown: "Belum dinilai",
};

export function severityLabel(level: string) {
  return severityLabels[level] ?? severityLabels.unknown;
}

export const verdictLabels: Record<string, string> = {
  kemungkinan_diperbaiki: "Kemungkinan diperbaiki",
  perlu_pindai_ulang: "Perlu pemindaian ulang",
  masih_terlihat: "Masih terlihat",
  temuan_baru: "Temuan baru",
};

export function verdictLabel(verdict: string) {
  return verdictLabels[verdict] ?? verdict;
}

export const verdictColors: Record<string, string> = {
  kemungkinan_diperbaiki: "var(--sev-ok)",
  perlu_pindai_ulang: "var(--sev-warning)",
  masih_terlihat: "var(--sev-error)",
  temuan_baru: "var(--sev-note)",
};

// Follow-up findings reuse baseline IDs, so added items live in their own
// namespace and are matched by section.
export function verdictFor(
  verification:
    { items: { id: string; verdict: string; note: string }[] } | undefined,
  id: string,
  section: "missing" | "persistent" | "added",
) {
  return verification?.items.find(
    (item) =>
      item.id === id &&
      (item.verdict === "temuan_baru") === (section === "added"),
  );
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
