import { chromium } from "playwright";
import assert from "node:assert/strict";
const url = process.env.CYBERKAKA_URL ?? "http://127.0.0.1:8787";
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (/Content Security Policy/.test(m.text())) problems.push(m.text());
  });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const go = (name: RegExp) =>
    page.getByRole("navigation").getByRole("link", { name }).click();
  await page.goto(url);
  await page.locator(".hero code").waitFor();
  assert.ok(!(await page.locator(".payload").innerText()).includes("checkout/"));
  await page.getByLabel("Entry 2").fill("edited");
  await page.getByText("Broken from entry 2").waitFor();
  await click("Undo the edit");
  await page.getByText("All four seals match").waitFor();
  await page.getByRole("link", { name: "Open workspace" }).first().click();
  await page.getByText("24 report entries grouped into 6 findings").waitFor();
  await click("Run analysis");
  await page.getByText("3 proposals waiting").waitFor();
  await click("Approve and open ticket");
  await page.getByText("2 proposals waiting").waitFor();
  await click("Decline");
  await page.getByText("1 proposal waiting").waitFor();
  await click("Approve and open ticket");
  await page.getByText("Every proposal is decided").waitFor();
  await go(/^Compare/);
  await click("Use sample follow-up");
  await click("Check fixes");
  await page.getByText("Advice only; no ticket was changed.").waitFor();
  await go(/^Tickets/);
  await page.getByText("2 open tickets").waitFor();
  await click("Confirm fixed");
  await page.getByRole("heading", { name: "Confirmed fixed" }).waitFor();
  await go(/^Ledger/);
  await page.getByText("8 entries verified").waitFor();
  const hash = await page.locator(".chain code").last().getAttribute("title");
  await page.getByLabel("Receipt or hash").fill(hash!);
  await page.getByText("Match. This is entry 0").waitFor();
  await page.getByLabel("Receipt or hash").fill("0".repeat(64));
  await page.getByText("No entry has this hash").waitFor();
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const hash of ["", "console/review", "console/tickets", "console/compare", "console/ledger", "console/connect"]) {
      await page.evaluate((h) => { location.hash = h; }, hash);
      await page.locator(hash ? ".console" : ".landing").waitFor();
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        "overflow at " + width + " on " + hash,
      );
    }
  }
  assert.deepEqual(problems, []);
  console.log("Browser workflow OK");
} finally {
  await browser.close();
}
