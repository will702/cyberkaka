import React, { useState } from "react";
import { Check, Copy, Key } from "@phosphor-icons/react";

type CliMcpViewProps = {
  secret: string;
  busy: boolean;
  onGenerateKey: () => void;
};

export function CliMcpView({ secret, busy, onGenerateKey }: CliMcpViewProps) {
  const [copied, setCopied] = useState<"" | "key" | "cli" | "mcp">("");

  const cliSnippet = `export CYBERKAKA_URL=${location.origin}\nexport CYBERKAKA_KEY=<your-bearer-key>\nnode apps/cli/main.ts login\nnode apps/cli/main.ts findings\nnode apps/cli/main.ts analyze`;
  const mcpSnippet = `{\n  "mcpServers": {\n    "xenon": {\n      "command": "node",\n      "args": ["/absolute/path/to/apps/mcp/main.ts"]\n    }\n  }\n}`;

  async function copyBlock(kind: "key" | "cli" | "mcp", text: string) {
    try {
      await navigator.clipboard?.writeText(text);
      setCopied(kind);
      setTimeout(() => setCopied(""), 1800);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div className="xe-cli-layout">
      <div className="xe-cli-intro">
        <h2>Headless Bearer Credentials</h2>
        <p>
          Bearer keys authorize read queries, SARIF uploads, and Gemini triage
          triggers from local terminals or Model Context Protocol clients.
          Human sign-off remains enforced in this web console. Issuing a new
          key revokes the previous token immediately.
        </p>

        <button
          type="button"
          className="xe-btn xe-btn-primary"
          disabled={busy}
          onClick={onGenerateKey}
        >
          <Key weight="bold" aria-hidden="true" />
          Generate bearer key
        </button>

        {secret && (
          <div className="xe-terminal mt-5">
            <div className="xe-terminal-bar">
              <span>Active bearer token (shown once)</span>
              <button
                type="button"
                className="xe-btn xe-btn-sm xe-btn-ghost"
                onClick={() => copyBlock("key", secret)}
              >
                {copied === "key" ? (
                  <Check weight="bold" aria-hidden="true" />
                ) : (
                  <Copy weight="regular" aria-hidden="true" />
                )}
                {copied === "key" ? "Copied" : "Copy"}
              </button>
            </div>
            <pre>{secret}</pre>
          </div>
        )}
      </div>

      <div className="xe-terminal-stack">
        <div className="xe-terminal">
          <div className="xe-terminal-bar">
            <span>CLI quickstart</span>
            <button
              type="button"
              className="xe-btn xe-btn-sm xe-btn-ghost"
              onClick={() => copyBlock("cli", cliSnippet)}
            >
              {copied === "cli" ? (
                <Check weight="bold" aria-hidden="true" />
              ) : (
                <Copy weight="regular" aria-hidden="true" />
              )}
              {copied === "cli" ? "Copied" : "Copy"}
            </button>
          </div>
          <pre>{cliSnippet}</pre>
        </div>

        <div className="xe-terminal">
          <div className="xe-terminal-bar">
            <span>MCP stdio server configuration</span>
            <button
              type="button"
              className="xe-btn xe-btn-sm xe-btn-ghost"
              onClick={() => copyBlock("mcp", mcpSnippet)}
            >
              {copied === "mcp" ? (
                <Check weight="bold" aria-hidden="true" />
              ) : (
                <Copy weight="regular" aria-hidden="true" />
              )}
              {copied === "mcp" ? "Copied" : "Copy"}
            </button>
          </div>
          <pre>{mcpSnippet}</pre>
        </div>
      </div>
    </div>
  );
}
