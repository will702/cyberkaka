import { z } from "zod";
import { redactCode } from "../reports/index.ts";
import type { Work } from "./git.ts";
import { openSandbox, type Command } from "./sandbox.ts";
/** Pinned, so the program that made a plan is the one that applies it. */
export const terraformImage = "hashicorp/terraform@sha256:6d6999dfef9c3b8c2e2b34bd13cd8c5f856b17565933d505c62add4893891a0f";
const host = z.string().regex(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/);
/** Which variable Terraform sees, and which variable of the runner holds its value. */
const tokens = z.record(z.string().regex(/^[A-Z_][A-Z0-9_]{0,80}$/), z.string().regex(/^[A-Z_][A-Z0-9_]{0,80}$/));
/**
 * Terraform, for any provider. The defaults are for Cloudflare; another cloud is
 * other values here, not other code.
 */
export const infra = z.strictObject({
  /** The folder of the repository with the Terraform files. */
  dir: z.string().regex(/^(\.|[\w][\w./-]{0,200})$/).default("."),
  environment: z.string().regex(/^[\w-]{1,60}$/).default("production"),
  image: z.string().default(terraformImage),
  /** Only these may be installed. A provider is a program that gets the token. */
  providers: z.array(z.string()).min(1).default(["registry.terraform.io/cloudflare/cloudflare"]),
  /** Reachable while providers are downloaded. No token is there then. */
  registries: z.array(host).min(1).default(["registry.terraform.io", "releases.hashicorp.com", "github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com"]),
  /** Reachable while a token is there: the cloud, and where the state is kept. */
  hosts: z.array(host).default(["api.cloudflare.com"]),
  read: tokens.default({ CLOUDFLARE_API_TOKEN: "XENON_CF_READ_TOKEN" }),
  write: tokens.default({ CLOUDFLARE_API_TOKEN: "XENON_CF_WRITE_TOKEN" }),
  /** `runner` keeps the state file on this machine. Only for trying things out: a killed apply loses it. */
  state: z.enum(["remote", "runner"]).default("remote"),
});
export type Infra = z.infer<typeof infra>;
export type Change = { address: string; kind: "create" | "update" | "destroy" | "replace"; lines: string[] };
type Raw = {
  resource_changes?: {
    address: string;
    change: { actions: string[]; before?: Rec | null; after?: Rec | null; after_unknown?: Rec; before_sensitive?: unknown; after_sensitive?: unknown };
  }[];
  configuration?: { provider_config?: { [k: string]: { full_name?: string } }; root_module?: Module };
};
type Rec = { [k: string]: unknown };
type Module = { resources?: { address: string; provisioners?: unknown[] }[]; module_calls?: { [k: string]: { module?: Module } } };
const show = (v: unknown) => {
  const s = JSON.stringify(v) ?? "null";
  return s.length > 80 ? s.slice(0, 80) + "…" : s;
};
const builtin = "terraform.io/builtin/terraform";
/** Why this configuration may not run with a token, or nothing. */
export function refusal(plan: Raw, cfg: Pick<Infra, "providers">): string | undefined {
  const used = Object.values(plan.configuration?.provider_config ?? {}).map((p) => p.full_name ?? "unknown");
  const odd = used.find((p) => p !== builtin && !cfg.providers.includes(p));
  if (odd) return "The provider " + odd.slice(0, 100) + " is not allowed for this project.";
  const walk = (m?: Module): string | undefined =>
    m?.resources?.find((r) => r.provisioners?.length)?.address ??
    Object.values(m?.module_calls ?? {}).map((c) => walk(c.module)).find(Boolean);
  const runs = walk(plan.configuration?.root_module);
  if (runs) return runs.slice(0, 100) + " has a provisioner, which runs commands that no plan shows.";
}
/** What a plan would do, without any value Terraform marks as sensitive. */
export function changes(plan: Raw): Change[] {
  return (plan.resource_changes ?? []).flatMap(({ address, change: c }) => {
    const acts = c.actions.join();
    const kind = acts === "create" ? "create" : acts === "update" ? "update" : acts === "delete" ? "destroy" : acts.includes("delete") ? "replace" : undefined;
    if (!kind) {
      // Not knowing an action must never look like nothing happening.
      if (acts !== "no-op" && acts !== "read") throw Error("This runner does not understand the action " + acts.slice(0, 40) + ".");
      return [];
    }
    const before = c.before ?? {},
      after = c.after ?? {};
    const secret = (k: string) => [c.before_sensitive, c.after_sensitive].some((s) => s === true || !!(s as Rec | undefined)?.[k]);
    const lines = [...new Set([...Object.keys(before), ...Object.keys(after), ...Object.keys(c.after_unknown ?? {})])]
      .sort()
      .flatMap((k) => {
        const unknown = !!c.after_unknown?.[k];
        if (!unknown && JSON.stringify(before[k]) === JSON.stringify(after[k])) return [];
        const was = secret(k) ? "(sensitive)" : show(before[k]),
          now = unknown ? "(known after apply)" : secret(k) ? "(sensitive)" : show(after[k]);
        return [k + ": " + (kind === "create" ? now : kind === "destroy" ? was : was + " → " + now)];
      });
    return [{ address, kind, lines: lines.slice(0, 30) }];
  });
}
export type Target = { remote: string; dir: string; environment: string; commit: string; applied?: string };
const first = "Change infrastructure with Terraform";
const never = "nothing recorded on this runner";
/** The whole change, in the words the person approves and the passkey signs. */
export function infraPlan(t: Target, list: Change[]) {
  const count = (k: Change["kind"]) => list.filter((c) => c.kind === k).length;
  const name = (c: Change) => "  " + c.kind + " " + (/^[\x21-\x7e]+$/.test(c.address) ? c.address : JSON.stringify(c.address));
  const gone = list.filter((c) => c.kind === "destroy" || c.kind === "replace");
  return redactCode(
    [
      first,
      "Remote: " + t.remote,
      "Folder: " + t.dir,
      "Environment: " + t.environment,
      "Commit: " + t.commit,
      "Applied before: " + (t.applied ?? never),
      "",
      `Changes: ${list.length} (${count("create")} to create, ${count("update")} to update, ${count("replace")} to replace, ${count("destroy")} to destroy)`,
      ...(gone.length ? ["", "CANNOT BE UNDONE. These are deleted, with whatever they hold:", ...gone.map(name)] : []),
      "",
      ...list.flatMap((c) => [name(c), ...c.lines.map((l) => "      " + l)]),
      "",
      "What could break: anything that uses what is listed above.",
      "To undo the rest: apply the commit from before" + (t.applied ? ", " + t.applied + "." : ". None is recorded, so write the old values back by hand."),
    ].join("\n"),
  );
}
export const isInfra = (plan: string) => plan.startsWith(first + "\n");
export function readInfra(plan: string): Target {
  const [remote, dir, environment, commit, before] = plan.split("\n").slice(1, 6).map((l) => l.slice(l.indexOf(": ") + 2));
  if (!isInfra(plan) || !/^[0-9a-f]{40}$/.test(commit ?? "") || !(before === never || /^[0-9a-f]{40}$/.test(before)))
    throw Error("This runner does not understand that plan.");
  return { remote, dir, environment, commit, applied: before === never ? undefined : before };
}
/** The values for one kind of access. Reading and writing must not share a token. */
export function access(cfg: Infra, env: NodeJS.ProcessEnv) {
  const get = (map: Infra["read"]) =>
    Object.fromEntries(
      Object.entries(map).map(([name, from]) => {
        if (!env[from]) throw Error("Set " + from + " on this runner first.");
        return [name, env[from]];
      }),
    );
  const read = get(cfg.read),
    write = get(cfg.write);
  if (Object.values(write).some((v) => Object.values(read).includes(v)))
    throw Error("Reading and changing need two different tokens, and the one for reading must not be able to change anything.");
  return { read, write };
}
const file = "xenon.plan";
/**
 * Read what is there and make a plan, in a sandbox that reaches only the cloud.
 * The token that can change things is not in here until `apply`.
 */
export async function planning(
  cfg: Infra,
  work: Work,
  keys: ReturnType<typeof access>,
  o: { state?: Buffer; signal?: AbortSignal; open?: typeof openSandbox } = {},
) {
  const box = await (o.open ?? openSandbox)(cfg.image, { ms: 30 * 60000 });
  const all = [...Object.values(keys.read), ...Object.values(keys.write)].filter((v) => v.length > 5);
  const scrub = (s: string) => redactCode(all.reduce((t, v) => t.replaceAll(v, "[hidden]"), s));
  const folder = cfg.dir === "." ? undefined : cfg.dir,
    at = (name: string) => (folder ? folder + "/" : "") + name;
  const net = cfg.hosts.length ? cfg.hosts : undefined;
  const tf = async (args: string[], extra: Partial<Command> = {}) => {
    const r = await box.run({
      command: ["terraform", ...args], folder, signal: o.signal,
      env: { TF_IN_AUTOMATION: "1", TF_INPUT: "0", CHECKPOINT_DISABLE: "1" }, ...extra,
    });
    return { ...r, output: scrub(r.output) };
  };
  const must = async (what: string, r: Awaited<ReturnType<typeof tf>>, ok = [0]) => {
    if (r.stopped || !ok.includes(r.code)) throw Error(what + " failed" + (r.stopped ? " (" + r.stopped + ")" : "") + ":\n" + r.output.slice(-800));
    return r;
  };
  /** 0 when the code and what is there agree, 2 when they differ. */
  const differs = async (out: string[] = []) =>
    (await must("terraform plan", await tf(["plan", "-input=false", "-no-color", "-lock=false", "-detailed-exitcode", ...out], { secrets: keys.read, network: net }), [0, 2])).code === 2;
  try {
    await box.fill(await work.tar());
    await box.remove(at(file));
    // Providers and modules come down while no token is here.
    await must("terraform init", await tf(["init", "-backend=false", "-input=false", "-no-color"], { network: cfg.registries }));
    const found = await box.run({ command: ["find", ".terraform/providers", "-mindepth", "3", "-maxdepth", "3"], folder });
    for (const line of found.code ? [] : found.output.split("\n").filter(Boolean)) {
      const name = line.replace(/^\.terraform\/providers\//, "");
      if (!cfg.providers.includes(name)) throw Error("The provider " + name.slice(0, 100) + " is not allowed for this project.");
    }
    if (cfg.state === "remote") {
      await must("terraform init", await tf(["init", "-input=false", "-no-color"], { secrets: keys.read, network: net }));
      const kept = JSON.parse(String((await box.read(at(".terraform/terraform.tfstate"))) ?? "{}")) as { backend?: { type?: string } };
      if (!kept.backend?.type || kept.backend.type === "local")
        throw Error("This configuration keeps its state in the sandbox, where it would be lost. Give it a remote backend.");
    } else if (o.state) await box.write(at("terraform.tfstate"), o.state);
    const any = await differs(["-out=" + file]);
    const shown = await must("terraform show", await box.run({ command: ["terraform", "show", "-json", file], folder, report: true, signal: o.signal }));
    const raw = JSON.parse(shown.output) as Raw;
    const no = refusal(raw, cfg);
    if (no) throw Error(no);
    const list = changes(raw);
    if (any !== list.length > 0) throw Error("Terraform reports differences that this runner cannot list.");
    return {
      changes: list,
      /** Do exactly what the plan file says, now with the token that can. Returns the state to keep, if any. */
      async apply() {
        const r = await tf(["apply", "-input=false", "-no-color", file], { secrets: keys.write, network: net, ms: 30 * 60000 });
        const state = cfg.state === "runner" ? await box.read(at("terraform.tfstate"), 64 << 20) : undefined;
        return { ok: !r.code && !r.stopped, output: r.output.slice(-1500), state };
      },
      differs: () => differs(),
      close: box.close,
    };
  } catch (e) {
    await box.close();
    throw e;
  }
}
