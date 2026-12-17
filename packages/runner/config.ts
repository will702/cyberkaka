import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { project, type Project } from "./session.ts";
/** Everything the runner keeps on this machine. */
export const home = process.env.XENON_HOME ?? join(homedir(), ".xenon");
/** For reading and pushing over HTTPS, at one host. The sandbox and the server never get it. */
export const token = process.env.XENON_GIT_TOKEN
  ? { value: process.env.XENON_GIT_TOKEN, host: process.env.XENON_GIT_TOKEN_HOST ?? "github.com" }
  : undefined;
export function projects(): Record<string, Project> {
  const file = join(home, "projects.json");
  return existsSync(file)
    ? z.record(z.string().regex(/^[\w-]{1,60}$/), project).parse(JSON.parse(readFileSync(file, "utf8")))
    : {};
}
