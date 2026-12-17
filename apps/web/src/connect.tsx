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
    <>
      <div className="page-head">
        <h1>Connect</h1>
        <p>
          Use Xenon from a terminal, a pipeline or a coding agent. A key can
          import, analyze and compare. It cannot decide or close tickets.
        </p>
      </div>
      <section aria-labelledby="key-title">
        <h2 id="key-title">Client key</h2>
        <p>Creating a key replaces the previous one right away.</p>
        {secret ? (
          <Code title="Copy it now. It will not be shown again.">{secret}</Code>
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
      </section>
      <section className="pair">
        <Code title="Command line">
          {`export CYBERKAKA_URL=${location.origin}
read -rs CYBERKAKA_KEY && export CYBERKAKA_KEY
node apps/cli/main.ts login
node apps/cli/main.ts scan --import
node apps/cli/main.ts analyze`}
        </Code>
        <Code title="MCP client">
          {JSON.stringify(
            {
              mcpServers: {
                cyberkaka: {
                  command: "node",
                  args: ["/absolute/path/apps/mcp/main.ts"],
                },
              },
            },
            null,
            2,
          )}
        </Code>
      </section>
      <section aria-labelledby="engine-title">
        <h2 id="engine-title">Analysis engine</h2>
        {ai ? (
          <p>Gemini is connected on this server.</p>
        ) : (
          <>
            <p>
              This server uses fixed local rules. Add a Gemini key to{" "}
              <code>.dev.vars</code> (Wrangler) or <code>.env</code> (Docker)
              and restart to turn on the agent and chat.
            </p>
            <Code title="Settings">
              {"GEMINI_API_KEY=your-key\nGEMINI_MODEL=gemini-2.5-flash"}
            </Code>
          </>
        )}
      </section>
    </>
  );
}
