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

1. Lihat 24 entri yang dikelompokkan menjadi 6 temuan. Buka salah satu baris untuk melihat referensi sumber.
2. Jalankan analisis. Periksa catatan pemanggilan alat, lalu pilih **Tinjau usulan**.
3. Edit tindakan dan kriteria. Setujui dua usulan dan tolak satu. Periksa dua tiket terbuka serta riwayatnya.
4. Di **Perbandingan**, pilih contoh lanjutan. Dua temuan tidak muncul lagi, empat tetap terlihat dan satu baru muncul. Konfirmasi penyelesaian hanya setelah memeriksa ulang bukti.
5. Impor contoh awal untuk memulai tinjauan berikutnya. Tiket lama tetap tersimpan. Gunakan tombol muat ulang setelah perubahan dari klien lain.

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

Tanpa kunci, demo menggunakan aturan deterministik yang ditandai di layar. Untuk penilaian agen AI, isi berkas lokal `.dev.vars` yang diabaikan Git dengan `GEMINI_API_KEY` dan opsional `GEMINI_MODEL` (bawaan `gemini-2.5-flash`). Pilih model yang tersedia di akun dan mendukung pemanggilan fungsi. Mulai ulang Wrangler. Uji dengan kunci valid sebelum merekam. Kegagalan model menghentikan analisis.

Gemini memilih urutan panggilan alat dan prioritas berdasarkan konteks, tingkat laporan, jumlah referensi, dan konflik. Model menerima ID internal serta metadata terbatas. Judul, lokasi berkas dan isi laporan pengguna tidak dikirim. Backend memeriksa ID dan bukti, lalu mengisi rancangan tindakan dari panduan demo atau templat umum. Untuk laporan pengguna, sesuaikan tindakan saat meninjau. Hasil ini tidak membuktikan adanya kerentanan maupun keberhasilan perbaikan.

## Format dan batas data

Gunakan data sintetis yang telah disamarkan. Lihat [contoh awal](fixtures/before.json) dan [lanjutan](fixtures/after.json). Dukungan SARIF 2.1.0 dibatasi hingga 8 runs, 200 hasil dan 1 MiB per permintaan JSON termasuk pembungkus. Setiap hasil memerlukan ruleId, message.text, satu locations[].physicalLocation.artifactLocation.uri dan nama alat pada run. Kunci kelompok memadukan alat, aturan, lokasi dan primaryLocationLineHash bila tersedia. Alternatifnya memakai nomor baris dan pesan. Bandingkan laporan dengan cakupan yang sama. Perubahan jalur atau format dapat menghasilkan perbedaan semu.

Satu ruang demo menyimpan satu laporan aktif dan satu pembanding. R2 menyimpan salinan terstruktur dengan penyamaran dasar. D1 menyimpan keadaan, keputusan dan riwayat. Kuki merupakan akses pemilik ruang demo, tanpa pengelolaan identitas organisasi. Kedaluwarsa membatasi akses, data tersimpan hingga dibersihkan operator. Jangan gunakan data pelanggan. Batasi biaya model di akun penyedia sebelum membuka demo.

## CLI dan MCP

Di menu **CLI & MCP**, buat kunci. Rotasi membatalkan kunci sebelumnya. Simpan melalui variabel lingkungan tanpa mencatat kunci di riwayat perintah.

```sh
export CYBERKAKA_URL=http://127.0.0.1:8787
printf 'Kunci: '; stty -echo; read -r CYBERKAKA_KEY; stty echo; echo
export CYBERKAKA_KEY
node apps/cli/main.ts login
unset CYBERKAKA_KEY
node apps/cli/main.ts import fixtures/before.json
node apps/cli/main.ts analyze
node apps/cli/main.ts findings
node apps/cli/main.ts tickets
node apps/cli/main.ts compare fixtures/before.json fixtures/after.json
```

Login menyimpan konfigurasi di ~/.cyberkaka.json dengan izin 0600. Perbandingan dua berkas berjalan lokal. Impor melalui CLI menggantikan laporan aktif seperti impor web. Untuk nama perintah singkat, jalankan `npm link` dari akar proyek.

Tambahkan server stdio ke klien MCP dengan jalur absolut instalasi Anda.

```json
{"mcpServers":{"cyberkaka":{"command":"node","args":["/absolute/path/cyberkaka/apps/mcp/main.ts"]}}}
```

Alat baca meliputi list_projects, list_findings, get_finding_evidence, summarize_security_status, compare_reports. draft_remediation_plan menjalankan analisis dan menyimpan usulan. Klien tidak bisa memberi persetujuan. Perlakukan teks laporan sebagai data yang tidak dipercaya.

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

React, React DOM, Hono, Zod, SDK MCP TypeScript, Vite, Tailwind CSS dan Vitest (MIT), Lucide React (ISC), TypeScript dan Playwright (Apache-2.0). Ketentuan penyedia berlaku untuk Cloudflare dan Gemini. Lisensi dependensi tetap milik masing-masing pemegang hak. Belum ada lisensi distribusi yang ditetapkan tim untuk kode proyek.

Referensi desain teknis meliputi [GitHub SARIF](https://docs.github.com/en/code-security/reference/code-scanning/sarif-files/sarif-support), [DefectDojo](https://github.com/DefectDojo/django-DefectDojo) dan [Cloudflare Security Audit Skill](https://github.com/cloudflare/security-audit-skill). Data PasarKita sepenuhnya sintetis. Lihat [catatan kompetisi](docs/competition/README.md) untuk batas verifikasi dan penggunaan AI.
