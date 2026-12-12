#!/usr/bin/env node
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { client, config } from "../../packages/shared/client.ts";
import { compare, parse } from "../../packages/reports/index.ts";
const [cmd, ...args] = process.argv.slice(2);
const file = (path: string) => JSON.parse(readFileSync(path, "utf8"));
async function main() {
  if (cmd === "login") {
    const { project } = await client().state();
    if (process.env.CYBERKAKA_KEY) {
      const temp = config + "." + crypto.randomUUID();
      writeFileSync(
        temp,
        JSON.stringify({
          key: process.env.CYBERKAKA_KEY,
          url: process.env.CYBERKAKA_URL ?? "http://127.0.0.1:8787",
        }),
        { mode: 0o600, flag: "wx" },
      );
      renameSync(temp, config);
    }
    return { project };
  }
  if (cmd === "compare" && args.length === 2)
    return compare(await parse(file(args[0])), await parse(file(args[1])));
  if (cmd === "import")
    return (await client().change("import", { report: file(args[0]) }))
      .findings;
  if (cmd === "analyze") return (await client().change("analyze")).run;
  if (cmd === "findings" || cmd === "tickets")
    return (await client().state())[cmd];
  throw Error(
    "cyberkaka login | import file | analyze | findings | tickets | compare before after",
  );
}
main()
  .then((x) => console.log(JSON.stringify(x, null, 2)))
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
