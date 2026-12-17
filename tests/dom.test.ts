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
      const go = async (page: string, text: string) => {
        w.location.hash = "console/" + page;
        await until(text);
      };
      await until("Every security decision, sealed.");
      await go("review", "24 report entries grouped into 6 findings");
      click("Run analysis");
      await until("3 proposals waiting");
      click("Approve and open ticket");
      await until("2 proposals waiting");
      click("Decline");
      await until("1 proposal waiting");
      click("Approve and open ticket");
      await until("Every proposal is decided");
      await go("tickets", "2 open tickets");
      expect(w.document.querySelectorAll("article")).toHaveLength(2);
      await go("compare", "No follow-up report is loaded");
      click("Use sample follow-up");
      await until("Not seen any more 2");
      click("Check fixes");
      await until("Advice only");
      console.log(
        "Synthetic DOM workflow ms",
        Math.round(performance.now() - start),
      );
    } finally {
      w.close();
    }
  },
);
