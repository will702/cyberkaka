import { it, expect } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { execFileSync } from "node:child_process";
it("serves six tools over MCP stdio and exposes no approval capability", async () => {
  const client = new Client({ name: "test", version: "1" });
  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: ["apps/mcp/main.ts"],
      }),
    );
    expect((await client.listTools()).tools.map((t) => t.name).sort()).toEqual([
      "compare_reports",
      "draft_remediation_plan",
      "get_finding_evidence",
      "list_findings",
      "list_projects",
      "summarize_security_status",
    ]);
  } finally {
    await client.close();
  }
});
it("compares files from the CLI", () => {
  const result = JSON.parse(
    execFileSync(
      process.execPath,
      [
        "apps/cli/main.ts",
        "compare",
        "fixtures/before.json",
        "fixtures/after.json",
      ],
      { encoding: "utf8" },
    ),
  );
  expect(result.missing.length).toBe(2);
});
