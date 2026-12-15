// Pengganti lokal untuk binding Cloudflare (D1, R2, Rate Limiting) agar
// apps/api berjalan di Node.js/Docker tanpa perubahan kode.
import { DatabaseSync } from "node:sqlite";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

type Value = string | number | null;

/** Subset D1 yang dipakai API, di atas node:sqlite. */
export function sqlite(path: string) {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;");
  const statement = (sql: string, values: Value[] = []) => {
    const s = db.prepare(sql);
    return {
      bind: (...next: Value[]) => statement(sql, next),
      run: async () => ({ success: true, meta: s.run(...values) }),
      first: async () => s.get(...values) ?? null,
      all: async () => ({ success: true, results: s.all(...values) }),
    };
  };
  const d1 = { prepare: (sql: string) => statement(sql) };
  return { db, d1: d1 as unknown as D1Database };
}

/** Jalankan migrations/*.sql yang belum tercatat, berurutan. */
export function migrate(db: DatabaseSync, dir: string) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS _migrations(name TEXT PRIMARY KEY, applied TEXT DEFAULT CURRENT_TIMESTAMP)",
  );
  const done = new Set(
    db
      .prepare("SELECT name FROM _migrations")
      .all()
      .map((r) => String(r.name)),
  );
  const pending = readdirSync(dir)
    .filter((f) => f.endsWith(".sql") && !done.has(f))
    .sort();
  for (const name of pending) {
    db.exec("BEGIN");
    try {
      db.exec(readFileSync(join(dir, name), "utf8"));
      db.prepare("INSERT INTO _migrations(name) VALUES(?)").run(name);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  return pending;
}

/** Subset R2 (put/list/delete) yang menyimpan objek sebagai berkas. */
export function folder(root: string) {
  root = resolve(root);
  const path = (key: string) => {
    const full = resolve(root, key);
    if (!full.startsWith(root + sep)) throw Error("Kunci objek tidak valid.");
    return full;
  };
  async function keys(dir = root): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    const nested = await Promise.all(
      entries.map((e) =>
        e.isDirectory()
          ? keys(join(dir, e.name))
          : [relative(root, join(dir, e.name)).split(sep).join("/")],
      ),
    );
    return nested.flat().sort();
  }
  const bucket = {
    async put(key: string, value: string) {
      const file = path(key);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, value);
    },
    async get(key: string) {
      const text = await readFile(path(key), "utf8").catch(() => null);
      return text === null ? null : { text: async () => text };
    },
    async list({ prefix = "" }: { prefix?: string } = {}) {
      const objects = (await keys())
        .filter((k) => k.startsWith(prefix))
        .map((key) => ({ key }));
      return { objects, truncated: false };
    },
    async delete(key: string | string[]) {
      for (const k of [key].flat()) await rm(path(k), { force: true });
    },
  };
  return bucket as unknown as R2Bucket;
}

/** Rate limit jendela tetap di memori, setara binding `ratelimits`. */
export function limiter(limit: number, periodSeconds: number) {
  const windows = new Map<string, { start: number; count: number }>();
  return {
    async limit({ key }: { key: string }) {
      const now = Date.now();
      let w = windows.get(key);
      if (!w || now - w.start >= periodSeconds * 1000) {
        if (windows.size > 10_000) windows.clear();
        w = { start: now, count: 0 };
        windows.set(key, w);
      }
      return { success: ++w.count <= limit };
    },
  } as RateLimit;
}
