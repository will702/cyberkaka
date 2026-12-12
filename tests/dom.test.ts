import { it, expect } from "vitest";
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
import { harness } from "./harness.ts";
it.skipIf(!process.env.JSDOM_PATH)(
  "runs built dashboard through approval, tickets and comparison",
  async () => {
    const { JSDOM } = createRequire(import.meta.url)(process.env.JSDOM_PATH!);
    const { window: w } = new JSDOM('<div id="root"></div>', {
      url: "http://localhost",
      runScripts: "outside-only",
    });
    const web = harness().browser();
    w.fetch = (url: string, opts: RequestInit) =>
      web(url.split("/").pop()!, opts.body && JSON.parse(String(opts.body)));
    w.HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    w.HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    const dir = "dist/assets/";
    const start = performance.now();
    try {
      w.eval(
        readFileSync(
          dir + readdirSync(dir).find((x) => x.endsWith(".js")),
          "utf8",
        ),
      );
      const until = async (text: string) => {
        for (let i = 0; i < 100; i++) {
          if (w.document.body.textContent.includes(text)) return;
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
        throw Error("Missing " + text + " in " + w.document.body.textContent);
      };
      const click = (text: string) =>
        [...w.document.querySelectorAll("button")]
          .find((b) => b.textContent.includes(text))
          .click();
      await until("24 entri, 6 temuan unik");
      click("Jalankan analisis");
      await until("Tinjau usulan");
      click("Tinjau usulan");
      await until("Setujui & buat tiket");
      click("Setujui & buat tiket");
      await until("TK-1");
      click("Tolak");
      await until("Ditolak");
      click("Setujui & buat tiket");
      await until("TK-2");
      click("Papan tiket");
      await until("Konfirmasi selesai");
      expect(w.document.querySelectorAll("article")).toHaveLength(2);
      click("Perbandingan");
      await until("Gunakan contoh lanjutan");
      click("Gunakan contoh lanjutan");
      await until("Tidak terlihat lagi · 2");
      console.log(
        "Synthetic DOM workflow ms",
        Math.round(performance.now() - start),
      );
    } finally {
      w.close();
    }
  },
);
