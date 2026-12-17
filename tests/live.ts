import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(process.env.CYBERKAKA_URL ?? "http://127.0.0.1:8787");
  const click = async (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.getByText("24 entri, 6 temuan unik").waitFor();
  await click("Jalankan analisis");
  await click("Tinjau usulan");
  await click("Setujui & buat tiket");
  await page.getByText("Disetujui · TK-1").waitFor();
  await click("Tolak");
  await page.getByText("Ditolak").waitFor();
  await click("Setujui & buat tiket");
  await page.getByText("Disetujui · TK-2").waitFor();
  await click("Papan tiket");
  assert.equal(await page.getByText("Konfirmasi selesai").count(), 2);
  await click("Perbandingan");
  await click("Gunakan contoh lanjutan");
  await page.getByText("Tidak terlihat lagi · 2").waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Menu");
  await click("Tinjauan rilis");
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await click("Menu");
  await click("Tanya agen");
  await page.getByText("Tanya agen tentang laporan aktif").waitFor();
  assert.equal(await page.getByRole("button", { name: "Tanya", exact: true }).first().isDisabled(), true);
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  console.log("Browser workflow OK");
} finally {
  await browser.close();
}
