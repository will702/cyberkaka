import React, { useState } from "react";
import { ChevronRight, Send, Sparkles } from "lucide-react";
import type { Finding } from "../../../packages/reports/index.ts";
import type { Message } from "../../../packages/agent/ask.ts";

export function AgentChat({
  chat,
  findings,
  busy,
  aiConfigured,
  onAsk,
  onInspect,
}: {
  chat: Message[];
  findings: Finding[];
  busy: boolean;
  aiConfigured: boolean;
  onAsk: (question: string) => void;
  onInspect: (f: Finding) => void;
}) {
  const [question, setQuestion] = useState("");

  return (
    <div>
      <section className="card" style={{ marginTop: 0 }}>
        <div className="flex items-center gap-2.5 flex-wrap">
          <Sparkles style={{ color: "var(--accent)" }} />
          <h3>Tanya agen tentang laporan aktif</h3>
          <span className="count-pill">
            {aiConfigured ? "Gemini" : "Aturan lokal"}
          </span>
        </div>
        <p
          style={{
            margin: "6px 0 14px",
            color: "var(--text-secondary)",
            fontSize: 13,
          }}
        >
          Jawaban disusun agen dari bukti yang diperiksanya dan merujuk ID
          temuan. Agen tidak dapat memutuskan atau mengubah tiket.
        </p>
        <form
          className="flex gap-2 items-center"
          onSubmit={(e) => {
            e.preventDefault();
            const q = question.trim();
            if (!q || busy || !aiConfigured) return;
            onAsk(q);
            setQuestion("");
          }}
        >
          <input
            className="select-control"
            style={{ flex: 1, minWidth: 0 }}
            aria-label="Pertanyaan untuk agen"
            placeholder="Mis. mengapa CK-101 diprioritaskan?"
            maxLength={500}
            value={question}
            disabled={!aiConfigured}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <button
            type="submit"
            className="btn primary"
            disabled={busy || !aiConfigured || !question.trim()}
          >
            <Send />
            {busy ? "Menjawab…" : "Tanya"}
          </button>
        </form>
        {!aiConfigured && (
          <div className="callout warn" style={{ marginBottom: 0 }}>
            Tanya agen memerlukan Gemini. Isi GEMINI_API_KEY lalu mulai ulang
            Wrangler.
          </div>
        )}
      </section>

      {chat.length === 0 && (
        <div className="callout">Belum ada pertanyaan untuk laporan ini.</div>
      )}

      {chat.map((m) => (
        <section className="card" key={m.id} aria-label="Jawaban agen">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <strong>{m.question}</strong>
            <span
              className="mono"
              style={{ fontSize: 12, color: "var(--text-muted)" }}
            >
              {new Date(m.created).toLocaleString("id-ID")}
            </span>
          </div>
          <p style={{ whiteSpace: "pre-wrap" }}>{m.answer}</p>
          {m.cites.length > 0 ? (
            <div className="filter-chips">
              {m.cites.map((id) => (
                <button
                  type="button"
                  key={id}
                  className="chip"
                  onClick={() => {
                    const f = findings.find((x) => x.id === id);
                    if (f) onInspect(f);
                  }}
                >
                  {id}
                  <ChevronRight style={{ width: 12, height: 12 }} />
                </button>
              ))}
            </div>
          ) : (
            <span className="row-meta">
              Jawaban tanpa rujukan temuan; periksa bukti sendiri.
            </span>
          )}
        </section>
      ))}
    </div>
  );
}
