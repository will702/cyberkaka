import { z } from "zod";
import type { Finding } from "../reports/index.ts";
export type Settings = { GEMINI_API_KEY?: string; GEMINI_MODEL?: string };
export type Draft = {
  id: string;
  owner: string;
  action: string;
  check: string;
  why: string;
};
export type Run = {
  mode: string;
  trace: string[];
  drafts: Draft[];
  duration: number;
  goal: string;
};
const playbooks: Record<string, string[]> = {
  "LOG-01": [
    "Backend",
    "Samarkan identitas pelanggan sebelum pencatatan pembayaran.",
    "Uji transaksi sintetis dan pastikan log bebas identitas pelanggan.",
  ],
  "DEPS-02": [
    "Platform",
    "Tinjau pembaruan yang dilaporkan dan perbarui berkas kunci sesuai kompatibilitas.",
    "Uji regresi lulus dan laporan dependensi ditinjau ulang.",
  ],
  "DATA-03": [
    "Data",
    "Tetapkan masa simpan pesanan bersama pemilik data.",
    "Uji batas retensi dengan pesanan sintetis.",
  ],
};
export function draft(f: Finding, demo: boolean): Draft {
  const [owner, action, check] =
    demo && Object.hasOwn(playbooks, f.rule)
      ? playbooks[f.rule]
      : [
          "Engineering",
          "Tinjau bukti " +
            f.rule +
            " bersama pemilik komponen dan dokumentasikan perbaikan.",
          "Lampirkan hasil uji regresi serta laporan baru untuk " + f.id + ".",
        ];
  return {
    id: f.id,
    owner,
    action,
    check,
    why: f.conflict
      ? "Bukti berbeda. Konfirmasi sumber terlebih dahulu."
      : "Prioritas laporan " + f.level + " · " + f.refs.length + " bukti",
  };
}
const selection = z.object({ ids: z.array(z.string()).min(1).max(3) });
const tools = [
  {
    name: "project_context",
    description: "Retrieve the project scope and release decision policy.",
  },
  {
    name: "inventory",
    description: "Get severity, evidence counts and conflicts for the release.",
  },
  {
    name: "evidence",
    description:
      "Check up to three selected finding IDs against the source report.",
    parameters: {
      type: "OBJECT",
      properties: { ids: { type: "ARRAY", items: { type: "STRING" } } },
      required: ["ids"],
    },
  },
  {
    name: "propose",
    description:
      "Submit ordered checked IDs for human review. Explain priority in Indonesian.",
    parameters: {
      type: "OBJECT",
      properties: {
        ids: { type: "ARRAY", items: { type: "STRING" } },
        reasons: { type: "ARRAY", items: { type: "STRING" } },
      },
      required: ["ids", "reasons"],
    },
  },
];
export async function analyze(
  findings: Finding[],
  goal: string,
  env: Settings,
  demo = false,
): Promise<Run> {
  const start = Date.now(),
    trace: string[] = [],
    checked = new Set<string>();
  let drafts: Draft[] = [];
  const details = findings.map((f) => ({
    id: f.id,
    level: f.level,
    count: f.refs.length,
    conflict: f.conflict,
  }));
  let inventoryRead = false;
  const ai = !!env.GEMINI_API_KEY && findings.length > 0;
  function execute(name: string, args: unknown) {
    if (name === "project_context") {
      trace.push(
        "project_context · " +
          (demo ? "PasarKita · transaksi daring" : "Laporan pengguna"),
      );
      return {
        scope: demo
          ? "Synthetic e-commerce release, prioritize customer data and payment workflows"
          : "Developer supplied report. Do not infer business impact.",
        policy:
          "Human review required before ticket creation. Conflicts require explicit review.",
      };
    }
    if (name === "inventory") {
      inventoryRead = true;
      trace.push("inventory · " + details.length + " temuan unik");
      return { details };
    }
    if (!inventoryRead) throw Error("inventory required");
    const { ids } = selection.parse(args);
    if (new Set(ids).size !== ids.length) throw Error("duplicate");
    const rows = ids.map((id) => {
      const f = findings.find((f) => f.id === id);
      if (!f) throw Error("unknown");
      return f;
    });
    if (name === "evidence") {
      trace.push("evidence · " + ids.join(", "));
      return {
        sources: rows.map((f) => {
          checked.add(f.id);
          return {
            id: f.id,
            refs: f.refs,
            category:
              demo && Object.hasOwn(playbooks, f.rule)
                ? draft(f, demo).action
                : "review",
          };
        }),
      };
    }
    if (name !== "propose" || ids.some((id) => !checked.has(id)))
      throw Error("unverified");
    const reasons = z
      .object({
        reasons: z
          .array(z.string().trim().min(1).max(350))
          .length(ids.length)
          .optional(),
      })
      .parse(args).reasons;
    if (
      ai &&
      (!reasons || (demo && ids.length !== Math.min(3, findings.length)))
    )
      throw Error("incomplete proposal");
    trace.push("propose · " + ids.length + " usulan menunggu persetujuan");
    drafts = rows.map((f, i) => ({
      ...draft(f, demo),
      why: reasons?.[i] ?? draft(f, demo).why,
    }));
    return { ok: true };
  }
  if (!ai) {
    execute("project_context", {});
    execute("inventory", {});
    if (findings.length) {
      const ids = details.slice(0, 3).map((v) => v.id);
      execute("evidence", { ids });
      execute("propose", { ids });
    }
  } else {
    const contents: unknown[] = [
      {
        role: "user",
        parts: [
          {
            text:
              "Perform release triage. Call project_context, then inventory, evidence for priority items, then propose the three highest priority verified items (or all if fewer). Call evidence once with the three IDs. For each ID return one short Indonesian reason under 300 characters. Use only provided metadata. Never claim a fix. Goal: " +
              goal,
          },
        ],
      },
    ];
    const signal = AbortSignal.timeout(35000);
    for (let step = 0; step < 6 && !drafts.length; step++) {
      const res = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" +
          (env.GEMINI_MODEL || "gemini-2.5-flash") +
          ":generateContent",
        {
          method: "POST",
          signal,
          headers: {
            "x-goog-api-key": env.GEMINI_API_KEY!,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            contents,
            tools: [{ functionDeclarations: tools }],
            toolConfig: { functionCallingConfig: { mode: "ANY" } },
          }),
        },
      );
      if (!res.ok) throw Error("model unavailable");
      const body = (await res.json()) as {
        candidates: {
          content: {
            parts: {
              functionCall?: { name: string; args: unknown; id?: string };
            }[];
          };
        }[];
      };
      const turn = body.candidates[0].content;
      contents.push(turn);
      const parts = [];
      for (const { functionCall: call } of turn.parts) {
        if (!call) continue;
        if (drafts.length) throw Error("finished");
        parts.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: execute(call.name, call.args),
          },
        });
      }
      if (!parts.length) throw Error("no tool");
      contents.push({ role: "user", parts });
    }
    if (!drafts.length) throw Error("incomplete");
  }
  return {
    goal,
    mode: ai ? "Gemini" : "Aturan lokal",
    trace,
    drafts,
    duration: Date.now() - start,
  };
}
