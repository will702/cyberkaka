import React from "react";
import { History } from "lucide-react";
import type { View } from "../../../packages/shared/state.ts";

function categorize(event: string) {
  if (event.startsWith("Impor")) return "Impor";
  if (event.startsWith("Bandingkan")) return "Bandingkan";
  if (event.startsWith("Gemini") || event.startsWith("Aturan lokal"))
    return "Analisis";
  if (event.includes("Kunci")) return "Kunci";
  if (event.includes("selesai") || event.includes("dibuka")) return "Tiket";
  if (event.includes("approved") || event.includes("rejected"))
    return "Keputusan";
  return "Sesi";
}

export function AuditHistory({ history }: { history: View["history"] }) {
  return (
    <section className="card" style={{ marginTop: 0 }}>
      {history.length === 0 ? (
        <div className="flex items-center gap-2" style={{ color: "var(--text-muted)" }}>
          <History />
          <span>Belum ada tindakan.</span>
        </div>
      ) : (
        <ol className="audit-list">
          {history.map((h, i) => (
            <li key={i}>
              <span className="mono">{h.created} UTC</span>
              <strong>{categorize(h.event)}</strong>
              <span>{h.event}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
