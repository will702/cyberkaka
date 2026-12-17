import { spawn } from "node:child_process";
export type Options = {
  input?: Buffer | string;
  ms?: number;
  signal?: AbortSignal;
  /** Bytes of output to keep: the first and last half. */
  max?: number;
  env?: NodeJS.ProcessEnv;
};
export type Output = { code: number; out: Buffer; err: string; cut: number };
/** Run a trusted program on this machine. Arguments never pass through a shell. */
export function exec(bin: string, args: string[], o: Options = {}) {
  return new Promise<Output>((done, fail) => {
    const child = spawn(bin, args, {
      stdio: ["pipe", "pipe", "pipe"],
      signal: o.signal,
      env: o.env,
      timeout: o.ms ?? 120000,
      killSignal: "SIGKILL",
    });
    const half = (o.max ?? 64 << 20) >> 1;
    const head: Buffer[] = [];
    let size = 0,
      tail = Buffer.alloc(0),
      cut = 0,
      err = "";
    // An endless log must not fill our memory.
    child.stdout.on("data", (b: Buffer) => {
      const room = Math.max(0, half - size);
      if (room) head.push(b.subarray(0, room));
      size += Math.min(room, b.length);
      if (b.length > room) {
        const all = Buffer.concat([tail, b.subarray(room)]);
        cut += Math.max(0, all.length - half);
        tail = all.subarray(-half);
      }
    });
    child.stderr.on("data", (b: Buffer) => (err = (err + b).slice(-4000)));
    child.stdin.on("error", () => {});
    child.on("error", fail);
    child.on("close", (code) =>
      done({ code: code ?? -1, out: Buffer.concat([...head, tail]), err, cut }),
    );
    child.stdin.end(o.input);
  });
}
