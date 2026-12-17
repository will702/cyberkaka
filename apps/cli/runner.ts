import { createInterface } from "node:readline";
import { origin } from "../../packages/shared/client.ts";
import { home, projects, token } from "../../packages/runner/config.ts";
import { available, tidy } from "../../packages/runner/sandbox.ts";
import { openSession } from "../../packages/runner/session.ts";
import { loadIdentity, saveIdentity, supervisor, type Call } from "../../packages/runner/supervisor.ts";
const usage = `xenon runner pair <url>            Pair with the code from Connect (asked for, or XENON_PAIR_CODE)
xenon runner start                 Wait for approved work and do it
xenon runner work <project> <branch>
                                   Use the code tools in a sandbox: one "tool {json}" per line
xenon runner push <project> <branch>
                                   Ask for approval to push a xenon/* branch

Projects are listed in ${home}/projects.json`;
const post = (url: string, key?: string): Call => async (step, body) => {
  const res = await fetch(origin(url) + "/api/runner/" + step, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
    headers: { "content-type": "application/json", ...(key ? { authorization: "Bearer " + key } : {}) },
    body: JSON.stringify(body),
  });
  const out = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw Error(out.error ?? "The server answered " + res.status + ".");
  return out;
};
/** Without control characters: a file in a diff could otherwise rewrite the screen. */
const note = (line: string) =>
  process.stderr.write(line.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, "?") + "\n");
export async function runner([cmd, ...args]: string[]): Promise<unknown> {
  if (cmd === "pair" && args.length === 1) {
    let code = process.env.XENON_PAIR_CODE;
    if (!code) {
      const lines = createInterface({ input: process.stdin, output: process.stderr });
      code = await new Promise<string>((done) => lines.question("Pairing code: ", done));
      lines.close();
    }
    const me = await post(args[0])("pair", { code: code.trim() });
    saveIdentity(home, { ...me, url: origin(args[0]) });
    return { paired: me.id, site: me.origin, passkeys: me.passkeys.length };
  }
  if (cmd === "work" && args.length === 2) {
    const all = projects();
    if (!Object.hasOwn(all, args[0])) throw Error("That project is not in " + home + "/projects.json");
    const stop = new AbortController();
    const session = await openSession(all[args[0]], { home, branch: args[1], token, signal: stop.signal });
    const lines = createInterface({ input: process.stdin });
    process.once("SIGINT", () => (stop.abort(), lines.close()));
    note("Ready. Edits that are not committed are lost when this ends.");
    try {
      for await (const line of lines) {
        if (!line.trim()) continue;
        const [, name, input] = /^\s*(\S+)\s*(.*)$/.exec(line)!;
        let parsed: unknown;
        try {
          parsed = input ? JSON.parse(input) : {};
        } catch {
          console.log(JSON.stringify({ error: "Write the input as JSON." }));
          continue;
        }
        console.log(JSON.stringify(await session.call(name, parsed)));
      }
    } finally {
      await session.close();
    }
    return;
  }
  if (cmd !== "push" && cmd !== "start") throw Error(usage);
  const me = loadIdentity(home);
  if (!me) throw Error("Pair this runner first: xenon runner pair <url>");
  const boss = supervisor({ me, call: post(me.url, me.key), home, projects: projects(), token, log: note });
  if (cmd === "push") {
    if (args.length !== 2) throw Error(usage);
    const { plan, diff, ...asked } = await boss.propose(args[0], args[1]);
    note(diff + "\n" + plan + "\n");
    return { ...asked, next: "Approve it in Connect while `xenon runner start` is running." };
  }
  const problem = await available();
  if (problem) note(problem + " Pushes work, but no code can run.");
  else await tidy();
  let on = true;
  let wake = () => {};
  const stop = () => ((on = false), wake());
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  note("Runner " + me.id + " is waiting for " + me.url);
  while (on) {
    let more = false;
    try {
      await boss.recover();
      more = await boss.once();
    } catch (e) {
      note((e as Error).message);
      if (/not paired/.test((e as Error).message)) throw e;
    }
    if (!more && on)
      await new Promise<void>((done) => {
        const timer = setTimeout(done, 10000);
        wake = () => (clearTimeout(timer), done());
      });
  }
  return { stopped: true };
}
