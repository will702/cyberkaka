import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import app from "../apps/api/index.ts";
export function harness(env: object = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("migrations/0001.sql", "utf8"));
  const DB = {
    prepare(sql: string) {
      const statement = db.prepare(sql);
      return {
        bind(...values: string[]) {
          return {
            run: () => ({ meta: statement.run(...values) }),
            first: () => statement.get(...values),
            all: () => ({ results: statement.all(...values) }),
          };
        },
      };
    },
  };
  const uploads = new Map();
  const bindings = {
    DB,
    REPORTS: { put: (key: string, value: string) => uploads.set(key, value) },
    LIMIT: { limit: async () => ({ success: true }) },
    ...env,
  };
  function browser() {
    let cookie = "";
    return async (path: string, body?: unknown, key?: string) => {
      const res = await app.request(
        "http://localhost/api/" + path,
        {
          method: body ? "POST" : "GET",
          body: JSON.stringify(body),
          headers: {
            "content-type": "application/json",
            ...(key ? { authorization: "Bearer " + key } : { cookie }),
          },
        },
        bindings,
      );
      if (res.headers.has("set-cookie"))
        cookie = res.headers.get("set-cookie")!.split(";")[0];
      return res;
    };
  }
  return { browser, uploads, app, bindings };
}
