export type Settings = {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  GEMINI_THINKING?: string;
};
export type Usage = { calls: number; input: number; output: number };
const transient = [0, 429, 500, 502, 503, 504];
export async function loop(o: {
  env: Settings;
  system: string;
  prompt: string;
  history?: unknown[];
  tools: unknown[];
  run: (name: string, args: unknown) => unknown;
  done: () => boolean;
  turns: number;
  ms: number;
}): Promise<{ usage: Usage; finished: boolean }> {
  const contents: unknown[] = [
    ...(o.history ?? []),
    { role: "user", parts: [{ text: o.prompt }] },
  ];
  const budget = AbortSignal.timeout(o.ms);
  const thinking = o.env.GEMINI_THINKING ? Number(o.env.GEMINI_THINKING) : NaN;
  const send = async () => {
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/" +
            (o.env.GEMINI_MODEL || "gemini-2.5-flash") +
            ":generateContent",
          {
            method: "POST",
            signal: AbortSignal.any([budget, AbortSignal.timeout(30000)]),
            headers: {
              "x-goog-api-key": o.env.GEMINI_API_KEY!,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              systemInstruction: { role: "system", parts: [{ text: o.system }] },
              contents,
              tools: [{ functionDeclarations: o.tools }],
              toolConfig: { functionCallingConfig: { mode: "ANY" } },
              ...(Number.isFinite(thinking)
                ? {
                    generationConfig: {
                      thinkingConfig: { thinkingBudget: thinking },
                    },
                  }
                : {}),
            }),
          },
        );
        if (
          res.ok ||
          attempt ||
          budget.aborted ||
          !transient.includes(res.status)
        )
          return res;
      } catch {
        if (attempt || budget.aborted) throw Error("model unavailable");
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  };
  const usage: Usage = { calls: 0, input: 0, output: 0 };
  let finished = false;
  for (let step = 0; step < o.turns && !finished; step++) {
    const res = await send();
    if (!res.ok) throw Error("model unavailable");
    const body = (await res.json()) as {
      candidates?: {
        content?: {
          parts?: { functionCall?: { name: string; args: unknown; id?: string } }[];
        };
      }[];
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };
    usage.calls++;
    usage.input += body.usageMetadata?.promptTokenCount ?? 0;
    usage.output += body.usageMetadata?.candidatesTokenCount ?? 0;
    const turn = body.candidates?.[0]?.content;
    if (!turn?.parts?.length) throw Error("no tool");
    contents.push(turn);
    const parts = [];
    for (const { functionCall: call } of turn.parts) {
      if (!call) continue;
      if (finished) break;
      parts.push({
        functionResponse: {
          id: call.id,
          name: call.name,
          response: o.run(call.name, call.args),
        },
      });
    }
    if (!parts.length) throw Error("no tool");
    contents.push({ role: "user", parts });
    finished = o.done();
  }
  return { usage, finished };
}
