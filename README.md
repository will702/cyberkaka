<!-- Setelah logo/banner jadi, simpan di docs/branding/ lalu aktifkan baris ini:
<p align="center"><img src="docs/branding/banner.png" alt="CyberKaka" width="100%"></p>
-->

<h1 align="center">CyberKaka</h1>

<p align="center">
  <b>Pendamping tinjauan keamanan rilis untuk tim pengembang kecil.</b><br>
  Laporan SARIF masuk, prioritas berbasis bukti keluar, manusia yang memutuskan.
</p>

<p align="center">
  <img alt="TypeScript 5.9" src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB">
  <img alt="Hono" src="https://img.shields.io/badge/Hono-4-E36002?logo=hono&logoColor=white">
  <img alt="Cloudflare Workers" src="https://img.shields.io/badge/Cloudflare-Workers%20%C2%B7%20D1%20%C2%B7%20R2-F38020?logo=cloudflare&logoColor=white">
  <img alt="Gemini" src="https://img.shields.io/badge/Gemini-function%20calling-8E75B2?logo=googlegemini&logoColor=white">
  <img alt="MCP" src="https://img.shields.io/badge/MCP-stdio-4547C4">
</p>

<p align="center">
  <a href="#fitur">Fitur</a> ·
  <a href="#arsitektur">Arsitektur</a> ·
  <a href="#menjalankan-demo">Demo</a> ·
  <a href="#server-sendiri-dengan-docker">Docker</a> ·
  <a href="#cli-dan-mcp">CLI & MCP</a> ·
  <a href="#pengujian-dan-penerapan">Pengujian</a>
</p>

## Fitur

| | Fitur | Penjelasan |
|---|---|---|
| 📥 | **Impor SARIF 2.1.0** | Entri berulang dikelompokkan. Contoh sintetis: 24 entri menjadi 6 temuan. |
| 🤖 | **Agen prioritas** | Gemini memanggil alat dan mengusulkan paling banyak 3 prioritas. |
| 🔎 | **Jejak bukti** | Setiap temuan menautkan referensi `runs[i].results[j]`. |
| ✅ | **Persetujuan manusia** | Tiket hanya lahir dari persetujuan di web. |
| 🔁 | **Perbandingan rilis** | Menandai temuan bertahan, tidak terlihat dan baru. |
| 🔌 | **Tiga antarmuka** | Web, CLI dan server MCP memakai API yang sama. |

## Arsitektur

```mermaid
flowchart LR
  subgraph Klien
    W["Web (React)"]
    C["CLI"]
    M["Server MCP (stdio)"]
  end
  subgraph CF["Cloudflare"]
    A["Worker: API Hono"]
    D[("D1: keadaan dan riwayat")]
    R[("R2: salinan laporan")]
  end
  G["Gemini API"]
  W -- "kuki HttpOnly" --> A
  C -- "kunci Bearer" --> A
  M -- "kunci Bearer" --> A
  A <--> D
  A --> R
  A <-- "metadata terbatas" --> G
```

### Alur keputusan

```mermaid
sequenceDiagram
  actor U as Pengembang
  participant A as API
  participant G as Gemini
  participant D as D1
  U->>A: Impor SARIF
  A->>A: Validasi, samarkan, kelompokkan
  A->>D: Simpan temuan
  U->>A: Jalankan analisis
  loop Maksimal 6 putaran
    A->>G: Hasil alat dan metadata
    G-->>A: project_context, inventory, evidence, propose
  end
  A->>A: Tolak ID yang belum diperiksa
  A->>D: Simpan usulan
  U->>A: Setujui atau tolak (web saja)
  A->>D: Tiket dan riwayat, terikat versi
```

## Menjalankan demo

Gunakan Node.js 24.12+ atau 26, npm dan Wrangler 4 (diuji dengan 4.151.1 untuk pengemasan). Jalankan dari akar repositori.

```sh
npm install -g wrangler@4.151.1
npm ci
npm run dev
```

Buka http://127.0.0.1:8787. Peramban menerima ruang PasarKita tersendiri melalui kuki HttpOnly selama 30 hari. Tidak perlu akun atau kata sandi. Gunakan profil baru untuk memulai ruang terpisah. Perubahan antarmuka memerlukan pembangunan ulang.

Antarmuka web berbahasa Inggris.

1. Buka **Open workspace**. 24 entri dikelompokkan menjadi 6 temuan. Buka salah satu baris untuk melihat referensi sumber.
2. Di **Review**, pilih **Run analysis**. Buka rincian langkah untuk memeriksa pemanggilan alat.
3. Edit tindakan dan kriteria. Setujui dua usulan dan tolak satu. Periksa dua tiket terbuka di **Tickets**.
4. Di **Compare**, pilih **Use sample follow-up**, lalu **Check fixes**. Dua temuan tidak muncul lagi, empat tetap terlihat dan satu baru muncul. Konfirmasi penyelesaian hanya setelah memeriksa ulang bukti.
5. Di **Ledger**, lihat hasil verifikasi catatan dan simpan tanda terima.
6. Impor contoh awal untuk memulai tinjauan berikutnya. Tiket dan catatan lama tetap tersimpan.

## Server sendiri dengan Docker

Selain Cloudflare, CyberKaka bisa jalan sebagai server Node.js biasa di VPS. `apps/server/main.ts` memakai API yang sama dengan Worker. Penggantinya: D1 menjadi SQLite (`node:sqlite`), R2 menjadi folder berkas, dan rate limit disimpan di memori. Semua data ada di volume `/data`.

```sh
cp .env.example .env    # isi GEMINI_API_KEY bila ingin mode AI
docker compose up -d --build
```

Buka http://127.0.0.1:8787. Port hanya terbuka di localhost. Untuk HTTPS dengan sertifikat otomatis, arahkan DNS domain ke server, buka port 80 dan 443, lalu jalankan profil Caddy.

```sh
DOMAIN=cyberkaka.contoh.id docker compose --profile https up -d --build
```

| Variabel | Bawaan | Fungsi |
|---|---|---|
| `PORT`, `HOST` | `8787`, `0.0.0.0` di image | Alamat server |
| `DATA_DIR` | `/data` di image | Basis data SQLite dan salinan laporan |
| `TRUST_PROXY` | `1` di compose | Baca `X-Forwarded-For/Proto` dari reverse proxy. Matikan bila port dibuka langsung ke internet |
| `RATE_LIMIT`, `RATE_PERIOD` | `30`, `60` | Batas POST per IP per periode (detik) |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | kosong | Mode agen Gemini |

Migrasi di `migrations/` diterapkan otomatis saat server mulai. Ruang kedaluwarsa dibersihkan setiap jam. Di Cloudflare, pembersihan berjalan lewat Cron Trigger harian. `GET /api/health` dipakai untuk healthcheck. Tanpa Docker, jalankan `npm run build` lalu `npm start` (Node.js 24). Cadangkan volume dengan `docker compose cp cyberkaka:/data ./cadangan`. Bila Docker Hub membatasi unduhan, ganti base image lewat `--build-arg NODE_IMAGE=<mirror>/node:24-slim`.

## Mesin analisis

Tanpa kunci, demo menggunakan aturan deterministik yang ditandai di layar. Untuk penilaian agen AI, isi berkas lokal `.dev.vars` yang diabaikan Git dengan `GEMINI_API_KEY` dan opsional `GEMINI_MODEL` (bawaan `gemini-2.5-flash`) serta `GEMINI_THINKING` (anggaran token penalaran; tanpa ini memakai bawaan model). Pilih model yang tersedia di akun dan mendukung pemanggilan fungsi. Mulai ulang Wrangler. Uji dengan kunci valid sebelum merekam.

Agen Gemini memanggil alat bertahap: konteks proyek, inventaris temuan, bukti untuk temuan yang dipilih, keputusan manusia sebelumnya, lalu usulan dan catatan penundaan. Tujuan analisis bisa dipilih atau ditulis bebas hingga 300 karakter; batas usulan diatur 3–20. Setiap usulan berisi penanggung jawab, tindakan, kriteria penerimaan, alasan prioritas, serta perkiraan kategori OWASP, CWE dari daftar tetap dan tingkat keyakinan. Temuan yang tidak diusulkan dicatat sebagai ditunda beserta alasannya; catatan ini bukan keputusan.

Model menerima ID, tingkat, aturan dan judul yang telah disamarkan untuk seluruh temuan, serta alat, alias lokasi berkas (misalnya `file-01.ts`) dan nomor baris hanya untuk temuan yang diminta lewat alat bukti. Lokasi berkas asli tidak dikirim, termasuk yang Anda ketik di tujuan atau pertanyaan, dan baru dikembalikan saat jawaban ditampilkan. Jalur di dalam teks bebas dikenali dengan pola, jadi tetap gunakan laporan yang sudah dibersihkan. Keputusan sebelumnya, tujuan dan pertanyaan ikut dikirim. Referensi sumber tidak dikirim. Server menolak ID yang belum diperiksa, CWE di luar daftar dan jumlah usulan yang tidak sesuai di ruang demo; penolakan dikembalikan ke model untuk diperbaiki dalam batas 12 langkah dan 90 detik. Satu kegagalan jaringan dicoba ulang sekali. Jika model gagal total, analisis berhenti dan keputusan sebelumnya tetap tersimpan. Hasil sebagian ditandai. Penggunaan token tercatat pada jejak. Hasil ini tidak membuktikan adanya kerentanan maupun keberhasilan perbaikan.

Setelah laporan lanjutan dimuat, **Check fixes** meminta agen menilai setiap temuan yang hilang, bertahan atau baru: kemungkinan diperbaiki, perlu pemindaian ulang, masih terlihat atau temuan baru. Penilaian ini saran; status tiket hanya berubah lewat tombol konfirmasi di web. Tanpa kunci, pembanding memakai aturan lokal yang konservatif.

**Ask the agent** menyediakan tanya jawab tentang laporan aktif di web. Jawaban ditulis dalam bahasa Inggris dan boleh merujuk temuan yang sudah diperiksa agen; rujukan ditampilkan sebagai tautan ke bukti. Dua puluh pesan terakhir disimpan per ruang dan dihapus saat laporan baru diimpor.

## Catatan tersegel

Setiap perubahan ruang disimpan dengan hash SHA-256 yang mencakup hash entri sebelumnya, waktu, peristiwa dan isi ruang. `GET /api/proof` mengembalikan seluruh rantai, dan halaman **Ledger** menghitung ulang semuanya di peramban. Mengubah, menghapus atau menukar entri akan terdeteksi.

Ini bukan blockchain. Pengelola server dapat menulis ulang seluruh catatan. Tanda terima yang Anda simpan mengungkap penulisan ulang sampai entri itu, bukan entri sesudahnya. Entri sebelum migrasi `0002.sql` tidak tersegel.

## Format dan batas data

Gunakan data sintetis yang telah disamarkan. Lihat [contoh awal](fixtures/before.json) dan [lanjutan](fixtures/after.json). Dukungan SARIF 2.1.0 dibatasi hingga 8 runs, 200 hasil dan 1 MiB per permintaan JSON termasuk pembungkus. Setiap hasil memerlukan ruleId, message.text, satu locations[].physicalLocation.artifactLocation.uri dan nama alat pada run. Kunci kelompok memadukan alat, aturan, lokasi dan primaryLocationLineHash bila tersedia. Alternatifnya memakai nomor baris dan pesan. Bandingkan laporan dengan cakupan yang sama. Perubahan jalur atau format dapat menghasilkan perbedaan semu.

Satu ruang demo menyimpan satu laporan aktif dan satu pembanding. R2 menyimpan salinan terstruktur dengan penyamaran dasar. D1 menyimpan keadaan, keputusan, penolakan terakhir (maksimal 50) dan riwayat. Kuki merupakan akses pemilik ruang demo, tanpa pengelolaan identitas organisasi. Kedaluwarsa membatasi akses, data tersimpan hingga dibersihkan operator. Jangan gunakan data pelanggan. Batasi biaya model di akun penyedia sebelum membuka demo.

## CLI dan MCP

Di menu **CLI & MCP**, buat kunci. Rotasi membatalkan kunci sebelumnya. Simpan melalui variabel lingkungan tanpa mencatat kunci di riwayat perintah.

```sh
export CYBERKAKA_URL=http://127.0.0.1:8787
printf 'Kunci: '; stty -echo; read -r CYBERKAKA_KEY; stty echo; echo
export CYBERKAKA_KEY
node apps/cli/main.ts login
unset CYBERKAKA_KEY
node apps/cli/main.ts import fixtures/before.json
node apps/cli/main.ts analyze "utamakan data pelanggan" --max 5
node apps/cli/main.ts findings
node apps/cli/main.ts tickets
node apps/cli/main.ts compare fixtures/before.json fixtures/after.json
node apps/cli/main.ts scan --target . --import
```

Login menyimpan konfigurasi di ~/.cyberkaka.json dengan izin 0600. Perbandingan dua berkas berjalan lokal. Impor melalui CLI menggantikan laporan aktif seperti impor web. `analyze` menerima tujuan bebas dan `--max n` untuk batas usulan. `verify` menjalankan penilaian perbaikan setelah laporan lanjutan dimuat. `scan` menjalankan pemindai lokal yang terpasang (semgrep, trivy, npm audit), mengubah keluarannya menjadi SARIF CyberKaka dengan maksimal 200 entri, menyimpan `scan-<waktu>.sarif` dan, dengan `--import` atau `--follow-up`, mengunggahnya sebagai laporan aktif atau pembanding. Pemindai dipanggil tanpa shell dengan batas 180 detik; Semgrep memakai `--metrics=off`. Konverter mengikuti format SARIF Semgrep dan Trivy yang terdokumentasi, jadi cocokkan dengan keluaran versi Anda. Untuk nama perintah singkat, jalankan `npm link` dari akar proyek.

Tambahkan server stdio ke klien MCP dengan jalur absolut instalasi Anda.

```json
{"mcpServers":{"cyberkaka":{"command":"node","args":["/absolute/path/cyberkaka/apps/mcp/main.ts"]}}}
```

Alat baca meliputi list_projects, list_findings, get_finding_evidence, get_proposals, get_decisions, summarize_security_status dan compare_reports. draft_remediation_plan menjalankan analisis dengan tujuan dan batas usulan opsional, verify_fixes menjalankan penilaian perbaikan, dan import_report mengunggah berkas SARIF lokal sebagai laporan aktif atau pembanding. Sumber daya `cyberkaka://report/findings`, `proposals` dan `decisions` serta prompt `triage_release` tersedia untuk klien. Klien tidak bisa memberi persetujuan; tanya agen hanya ada di web. Perlakukan teks laporan sebagai data yang tidak dipercaya.

## Pengujian dan penerapan

```sh
npm run build
npm test
# Opsional setelah build, dengan jsdom 31 terpasang
JSDOM_PATH=jsdom npm test
# Di terminal kedua saat npm run dev aktif
npx playwright install chromium
npm run e2e
wrangler deploy --dry-run
```

Untuk penerapan terpisah, buat D1 dengan `wrangler d1 create cyberkaka`, ganti nilai local-only di wrangler.jsonc dengan ID hasilnya, dan buat bucket privat melalui `wrangler r2 bucket create cyberkaka-reports`. Terapkan `wrangler d1 migrations apply DB --remote`, jalankan `npm run build` dan `wrangler deploy`. Atur rahasia menggunakan `wrangler secret put GEMINI_API_KEY`. Pastikan konfigurasi nama sumber daya, kuota, kunci dan izin sesuai akun. Periksa sesi baru, mode Gemini, alur persetujuan dan perbandingan pada URL publik sebelum menyerahkan.

## Teknologi dan atribusi

React, React DOM, Hono, Zod, SDK MCP TypeScript, Vite, Phosphor Icons dan Vitest (MIT), Source Serif 4, Geist dan JetBrains Mono (OFL-1.1), TypeScript dan Playwright (Apache-2.0). Ketentuan penyedia berlaku untuk Cloudflare dan Gemini. Lisensi dependensi tetap milik masing-masing pemegang hak. Belum ada lisensi distribusi yang ditetapkan tim untuk kode proyek.

Referensi desain teknis meliputi [GitHub SARIF](https://docs.github.com/en/code-security/reference/code-scanning/sarif-files/sarif-support), [DefectDojo](https://github.com/DefectDojo/django-DefectDojo) dan [Cloudflare Security Audit Skill](https://github.com/cloudflare/security-audit-skill). Data PasarKita sepenuhnya sintetis. Lihat [catatan kompetisi](docs/competition/README.md) untuk batas verifikasi dan penggunaan AI.
