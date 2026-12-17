#!/usr/bin/env node
// Checks a ledger downloaded from Xenon. Works offline and needs no packages or server.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { verifyChain, type Entry } from "../../packages/shared/seal.ts";
import {
  checkAnchors,
  logged,
  type Body,
  type LogEntry,
  type Signed,
} from "../../packages/shared/checkpoint.ts";
const usage = `Usage: node apps/verify/main.ts ledger.json [--key publisher.pem [--checkpoints folder]]

  ledger.json     The file from "Download log" on the Ledger page
  --key           The publisher's public key. Get it from the public repository,
                  not from the server you are checking
  --checkpoints   The checkpoints folder of a clone of that repository`;
type File = {
  entries: Entry[];
  state?: string;
  checkpoint?: { body: string; signature: string; log: LogEntry | null } | null;
};
const args = process.argv.slice(2);
const option = (name: string) => {
  const at = args.indexOf(name);
  return at < 0 ? undefined : args.splice(at, 2)[1];
};
const keyFile = option("--key"),
  folder = option("--checkpoints");
const broken = (message: string): never => {
  console.log("BROKEN  " + message);
  process.exit(1);
};
try {
  if (args.length !== 1 || args[0].startsWith("-") || (folder && !keyFile)) throw Error(usage);
  const { entries, state, checkpoint } = JSON.parse(readFileSync(args[0], "utf8")) as File;
  const chain = await verifyChain(entries, state);
  if (!chain.ok)
    broken(chain.broken === undefined ? "Nothing in this ledger is sealed." : `Entry ${chain.broken}. ${chain.reason}`);
  const last = entries.at(-1)!;
  console.log(`OK      ${chain.sealed} sealed entries link together, up to entry ${last.version}.`);
  if (chain.unsealed)
    console.log(`NOTE    ${chain.unsealed} entries from before sealing cannot be checked.`);
  if (!keyFile) {
    console.log("NOTE    Without --key this cannot show whether the server rebuilt the whole ledger.");
  } else {
    const key = readFileSync(keyFile, "utf8").replace(/-----[^-]+-----|\s/g, "");
    const own: Signed[] = checkpoint
      ? [{ body: checkpoint.body, signature: checkpoint.signature, key }]
      : [];
    const files: Signed[] = folder
      ? readdirSync(folder)
          .filter((f) => /^\d+\.json$/.test(f))
          .sort()
          .map((f) => JSON.parse(readFileSync(join(folder, f), "utf8")))
      : own;
    if (!files.length) throw Error("There are no checkpoints to compare with.");
    if (folder && (JSON.parse(files[0].body) as Body).n !== 1)
      broken("The first published checkpoint is missing.");
    const found = await checkAnchors(entries, files, key);
    if (!found.ok) broken(found.reason!);
    if (found.through === undefined)
      console.log(`NOTE    ${found.checked} checkpoints are valid, but none covers this ledger yet.`);
    else {
      console.log(`OK      Published checkpoints match, up to entry ${found.through}.`);
      if (last.version > found.through)
        console.log(`NOTE    Entries after ${found.through} could still be rewritten by the server.`);
    }
    if (!folder)
      console.log("NOTE    That checkpoint came from the server. Use --checkpoints to compare with the public copy.");
    if (checkpoint?.log) {
      const when = await logged(own[0], checkpoint.log);
      if (!when) broken("The transparency log did not sign this checkpoint.");
      console.log(`OK      The public transparency log held the checkpoint at ${when!.toISOString()}.`);
    }
  }
} catch (e) {
  console.error((e as Error).message);
  process.exit(2);
}
