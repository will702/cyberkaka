import { it, expect, vi } from "vitest";
import { harness } from "./harness.ts";
import { compare, parse, clean } from "../packages/reports/index.ts";
import { analyze } from "../packages/agent/index.ts";
import before from "../fixtures/before.json";
import after from "../fixtures/after.json";
import type { View } from "../packages/shared/state.ts";
it("groups evidence and uses conservative comparisons", async () => {
  const first = await parse(before),
    second = await parse(after);
  expect(first.map((f) => f.refs.length)).toEqual([8, 6, 4, 3, 2, 1]);
  const { persistent, missing, added } = compare(first, second);
  expect([persistent.length, missing.length, added.length]).toEqual([4, 2, 1]);
  expect(clean("token=example me@test.co")).not.toContain("example");
  const conflict = structuredClone(before);
  conflict.runs[0].results[1].level = "note";
  expect((await parse(conflict))[0].conflict).toBe(true);
});
it("isolates sessions, requires human decisions and resists repeated approvals", async () => {
  const { browser, uploads } = harness();
  const web = browser(),
    other = browser();
  const state = async () => (await (await web("state")).json()) as View;
  expect((await web("state")).status).toBe(401);
  await web("session", {});
  await other("session", {});
  expect((await web("import", { version: 0, report: {} })).status).toBe(400);
  expect((await web("import", { version: 0, report: before })).status).toBe(
    200,
  );
  expect(uploads.size).toBe(1);
  const { key } = (await (await web("key", { version: 1 })).json()) as {
    key: string;
  };
  expect((await other("analyze", { version: 2 }, key)).status).toBe(200);
  const { run, version } = await state();
  expect(run!.drafts.length).toBe(3);
  expect(((await (await other("state")).json()) as View).run).toBeUndefined();
  const approve = { ...run!.drafts[0], version, status: "approved" };
  expect((await web("decide", approve, key)).status).toBe(403);
  const race = await Promise.all([
    web("decide", approve),
    web("decide", approve),
  ]);
  expect(race.map((v) => v.status).sort()).toEqual([200, 409]);
  expect((await web("decide", { ...approve, version: 4 })).status).toBe(409);
  await web("decide", { ...run!.drafts[1], version: 4, status: "rejected" });
  await web("decide", { ...run!.drafts[2], version: 5, status: "approved" });
  await web("compare", { version: 6, demo: true });
  const review = await state();
  expect(review.tickets).toHaveLength(2);
  expect(review.tickets.every((t) => !t.done)).toBe(true);
  expect(review.history).toHaveLength(7);
  expect(review.after).toHaveLength(5);
  await web("ticket", { version: 7, ticket: "TK-1", done: true });
  expect((await state()).tickets[0].done).toBe(true);
  await web("key", { version: 8 });
  expect((await other("state", undefined, key)).status).toBe(401);
});
it("only proposes verified IDs and never sends raw findings to Gemini", async () => {
  const findings = await parse(before);
  const calls = ["inventory", "evidence", "propose"];
  const mock = vi.fn(async (_url: string, opts: RequestInit) => {
    expect(opts.body).not.toContain("payment.ts");
    return Response.json({
      candidates: [
        {
          content: {
            role: "model",
            parts: [
              {
                functionCall: {
                  name: calls.shift(),
                  args: { ids: ["CK-101"], reasons: ["Periksa bukti rilis"] },
                },
              },
            ],
          },
        },
      ],
    });
  });
  vi.stubGlobal("fetch", mock);
  try {
    const run = await analyze(findings, "release", { GEMINI_API_KEY: "fake" });
    expect(run.trace).toHaveLength(3);
    expect(run.drafts[0].id).toBe("CK-101");
    calls.push("inventory", "propose");
    await expect(
      analyze(findings, "release", { GEMINI_API_KEY: "fake" }),
    ).rejects.toThrow("unverified");
    mock.mockResolvedValueOnce(new Response("", { status: 503 }));
    await expect(
      analyze(findings, "release", { GEMINI_API_KEY: "fake" }),
    ).rejects.toThrow("unavailable");
  } finally {
    vi.unstubAllGlobals();
  }
});
it("rejects oversized input and untrusted IDs without writing changes", async () => {
  const web = harness().browser();
  await web("session", {});
  expect(
    (await web("import", { version: 0, report: "x".repeat(1024 * 1024) }))
      .status,
  ).toBe(413);
  expect(
    (
      await web("decide", {
        version: 0,
        id: "CK-999",
        owner: "Admin",
        action: "x",
        check: "x",
        status: "approved",
      })
    ).status,
  ).toBe(409);
  const state = (await (await web("state")).json()) as View;
  expect(state.version).toBe(0);
  expect(state.tickets).toHaveLength(0);
});
