# Materi teknis untuk presentasi CyberKaka

Satu bagian untuk satu slide. Diagram ada di [README](../../README.md#arsitektur) (salin ke [mermaid.live](https://mermaid.live) untuk ekspor PNG/SVG).

## 1. Tumpukan teknologi

| Lapisan | Teknologi | Alasan |
|---|---|---|
| Antarmuka web | React 19, CSS, Phosphor Icons, Vite 8 | Satu halaman, aset statis disajikan Worker |
| API | Hono 4 di Cloudflare Workers | Ringan, satu penerapan untuk web dan API |
| Validasi | Zod 4 | Memeriksa SARIF, keputusan dan argumen alat model |
| Basis data | Cloudflare D1 (SQLite) | Keadaan ruang, versi, riwayat |
| Berkas | Cloudflare R2 | Salinan laporan yang sudah dinormalisasi |
| AI | Gemini function calling (`gemini-2.5-flash`) | Urutan alat dipilih model |
| Integrasi | CLI Node.js, server MCP (stdio) | Dipakai dari terminal dan agen koding |
| Bahasa | TypeScript 5.9 | Tipe bersama lintas web, API, CLI, MCP |
| Pengujian | Vitest 5, Playwright | Uji alur, kontrak MCP, uji langsung |

## 2. Struktur monorepo

```
apps/web         Antarmuka React
apps/api         API Hono (Worker)
apps/cli         Perintah cyberkaka
apps/mcp         Server MCP
packages/reports Parser SARIF, pengelompokan, perbandingan
packages/agent   Alat agen dan loop Gemini
packages/shared  Tipe keadaan dan klien API
migrations       Skema D1
```

## 3. Arsitektur sistem

Tiga klien, satu API, satu sumber keadaan.

- Web memakai kuki sesi `HttpOnly`, `SameSite=Strict`.
- CLI dan MCP memakai kunci Bearer yang hanya boleh impor, analisis dan bandingkan.
- D1 menyimpan keadaan dan riwayat. R2 menyimpan salinan laporan.

## 4. Pengolahan laporan

1. Validasi SARIF 2.1.0: maksimal 8 runs, 200 hasil, 1 MiB.
2. Samarkan token, kata sandi dan email dengan pola (penyamaran dasar).
3. Kunci kelompok = SHA-256(alat, aturan, lokasi, sidik entri). Tanpa sidik: baris dan pesan.
4. Perbedaan tingkat, judul atau baris dalam satu kelompok ditandai **konflik**.
5. Urutkan: error, warning, note, none, unknown.

## 5. Desain agen

| Alat | Fungsi |
|---|---|
| `project_context` | Lingkup proyek dan kebijakan keputusan |
| `inventory` | Tingkat, jumlah bukti, konflik |
| `evidence` | Memeriksa maksimal 3 temuan terhadap sumber |
| `propose` | Mengajukan prioritas dan alasan |

Pagar pengaman:

- Maksimal 6 putaran, batas waktu 35 detik.
- Model menerima judul dan aturan yang disamarkan serta alias jalur berkas. Jalur asli tidak dikirim.
- Usulan untuk ID yang belum diperiksa ditolak.
- Teks tindakan berasal dari panduan atau templat, bukan dari model. Alasan prioritas ditulis model.
- Model gagal: analisis berhenti, tidak ada tiket.
- Tanpa kunci: mode **Aturan lokal**, ditampilkan di layar (bukan AI).

## 6. Keamanan aplikasi

| Risiko | Kendali |
|---|---|
| Persetujuan otomatis oleh agen/skrip | Kunci klien tidak punya hak `decide` |
| Keputusan ganda | Optimistic concurrency pada nomor versi |
| CSRF | Pemeriksaan Origin, `SameSite=Strict`, wajib JSON |
| Pencurian token dari basis data | Token dan kunci disimpan sebagai hash SHA-256 |
| Penyalahgunaan | 30 permintaan POST per menit per IP, badan maksimal 1 MiB |
| XSS dan clickjacking | CSP ketat, `frame-ancestors 'none'`, `nosniff` |
| Injeksi prompt dari laporan | Isi laporan tidak dikirim ke model. MCP menandai data sebagai tidak dipercaya |

## 7. Model data

- `spaces(id, client, version, data, event, expires)`: satu ruang per sesi, berlaku 30 hari.
- `history(space, version, event, created)`: diisi pemicu `record_change` pada setiap perubahan.

## 8. API

| Endpoint | Fungsi | Kunci CLI/MCP |
|---|---|---|
| `POST /api/session` | Buat ruang demo | tidak dipakai |
| `GET /api/state` | Keadaan dan riwayat | ya |
| `POST /api/import` | Impor SARIF | ya |
| `POST /api/analyze` | Jalankan agen | ya |
| `POST /api/compare` | Laporan lanjutan | ya |
| `POST /api/decide` | Setujui atau tolak | tidak |
| `POST /api/ticket` | Selesaikan atau buka tiket | tidak |
| `POST /api/key` | Buat atau rotasi kunci | tidak |

MCP menyediakan 6 alat: `list_projects`, `list_findings`, `get_finding_evidence`, `summarize_security_status`, `compare_reports`, `draft_remediation_plan`.

## 9. Hasil uji (data sintetis PasarKita)

- 24 entri menjadi 6 temuan (75% lebih sedikit baris tinjauan).
- 2 persetujuan dan 1 penolakan menghasilkan tepat 2 tiket.
- Perbandingan: 4 bertahan, 2 tidak terlihat, 1 baru.

**Belum diverifikasi:** perilaku Gemini dengan kunci asli, penerapan publik, dan dampak waktu kerja tim nyata. Jangan menyatakan sebaliknya di slide.

## 10. Keterbatasan dan rencana lanjut

- Belum ada identitas organisasi, kuki berfungsi sebagai akses pemilik ruang.
- Satu laporan aktif dan satu pembanding per ruang.
- Data kedaluwarsa belum dibersihkan otomatis.
- Berikutnya: uji laporan dari beberapa alat, kebijakan masa simpan, identitas tim, biaya per tinjauan.
