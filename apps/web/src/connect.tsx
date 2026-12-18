import type { Sync } from "./lib.ts";
import { Code } from "./parts.tsx";

export function Connect({
  ai,
  secret,
  busy,
  sync,
}: {
  ai: boolean;
  secret: string;
  busy: string;
  sync: Sync;
}) {
  return (
    <div className="xe-stack">
      <div className="page-head">
        <h1>Connect</h1>
        <p>
          Use Xenon from a terminal, a pipeline or a coding agent. A key can
          import, analyze and compare. It cannot decide or close tickets.
        </p>
      </div>

      <div className="xe-cli-layout">
        <section className="xe-cli-intro" aria-labelledby="key-title">
          <h2 id="key-title">Client key</h2>
          <p>Creating a key replaces the previous one right away.</p>
          <p className="xe-spec-line">
            Read, import and analyze allowed / Approve and close blocked (HTTP
            403)
          </p>

          {secret ? (
            <Code title="Copy it now. It will not be shown again.">
              {secret}
            </Code>
          ) : (
            <button
              type="button"
              className="button primary"
              disabled={!!busy}
              onClick={() => sync("key")}
            >
              Create key
            </button>
          )}

          <div className="xe-engine-note">
            <h3 id="engine-title">Analysis engine</h3>
            {ai ? (
              <p>Gemini is connected on this server.</p>
            ) : (
              <>
                <p>
                  This server uses fixed local rules. Add a Gemini key to{" "}
                  <code>.dev.vars</code> (Wrangler) or <code>.env</code>{" "}
                  (Docker) and restart to turn on the agent and chat.
                </p>
                <Code title="Settings">
                  {"GEMINI_API_KEY=your-key\nGEMINI_MODEL=gemini-2.5-flash"}
                </Code>
              </>
            )}
          </div>
        </section>

        <div className="xe-terminal-stack">
          <Code title="Command line">
            {`export XENON_URL=${location.origin}
read -rs XENON_KEY && export XENON_KEY
node apps/cli/main.ts login
node apps/cli/main.ts scan --import
node apps/cli/main.ts analyze`}
          </Code>
          <Code title="MCP client">
            {JSON.stringify(
              {
                mcpServers: {
                  xenon: {
                    command: "node",
                    args: ["/absolute/path/apps/mcp/main.ts"],
                  },
                },
              },
              null,
              2,
            )}
          </Code>
        </div>
      </div>
    </div>
  );
}
