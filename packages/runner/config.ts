import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { project, type Project } from "./session.ts";
/** Everything the runner keeps on this machine. */
export const home = process.env.XENON_HOME ?? join(homedir(), ".xenon");
/** Reads and pushes over HTTPS. It never leaves the supervisor. */
export const token = process.env.XENON_GIT_TOKEN;
export function projects(): Record<string, Project> {
  const file = join(home, "projects.json");
  return existsSync(file)
    ? z.record(z.string().regex(/^[\w-]{1,60}$/), project).parse(JSON.parse(readFileSync(file, "utf8")))
    : {};
}
