# SymphoniaTic Frontend

![Astro](https://img.shields.io/badge/Astro-v7%20SSR-FF5D01?style=flat-square&logo=astro&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Playwright](https://img.shields.io/badge/E2E-Playwright-2EAD33?style=flat-square&logo=playwright&logoColor=white)

Aplikasi web resmi untuk platform reservasi tiket konser musik klasik **SymphoniaTic**, dibangun dengan **Astro v7 SSR (`@astrojs/node`)**, **React 19**, **Tailwind CSS v4**, dan **Three.js** menggunakan sistem visual *Swiss Editorial Brutalist Event Zine* ([`DESIGN.md`](./DESIGN.md)).

---

## Daftar Isi

- [Tech Stack](#tech-stack)
- [Prasyarat & Setup Lokal](#prasyarat--setup-lokal)
- [Variabel Lingkungan (`.env`)](#variabel-lingkungan-env)
- [Perintah CLI](#perintah-cli)
- [Struktur Direktori & Rute](#struktur-direktori--rute)
- [Fitur Utama Berdasarkan Peran (Role)](#fitur-utama-berdasarkan-peran-role)
- [Keamanan & Higienitas UI](#keamanan--higienitas-ui)
- [Pengujian & Pipeline CI/CD](#pengujian--pipeline-cicd)

---

## Tech Stack

- **Framework & Runtime:** Astro v7 (`output: 'server'`, adapter `@astrojs/node` standalone) + Node.js `>=22.12.0`
- **UI & State:** React 19 (`@astrojs/react`), TypeScript 6, Radix UI primitives, Lucide React
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **3D & Animasi:** Three.js (visualisasi ruang konser 3D *Stage Preview*), Framer Motion, GSAP
- **E-Ticket & Pass Engine:** HTML5 Canvas (`ticketCanvas.ts`), `jspdf` (ekspor A4 PDF), `qrcode.react`
- **Gate QR Scanner:** `html5-qrcode` (kamera langsung, unggah gambar QR, & input manual)
- **Charting:** Recharts (metrik pendapatan & distribusi kategori admin)

---

## Prasyarat & Setup Lokal

Pastikan backend Go (`SymphoniaTic-BE`) berjalan di port `8082` sebelum menjalankan frontend.

```bash
cd fe
cp .env.example .env
npm install
npm run dev
```
Server development aktif di `http://localhost:4321`.

---

## Variabel Lingkungan (`.env`)

| Variabel | Default | Keterangan |
| :--- | :--- | :--- |
| `PUBLIC_API_BASE_URL` | `http://localhost:8082/api/v1` | Endpoint dasar REST API backend (diakses via `getApiBaseUrl()`) |
| `PUBLIC_MIDTRANS_CLIENT_KEY` | - | Client Key Midtrans Snap untuk memuat `snap.js` |
| `PUBLIC_MIDTRANS_IS_PRODUCTION` | `false` | `false` memuat Snap Sandbox; `true` memuat Snap Production |

---

## Perintah CLI

| Perintah | Keterangan |
| :--- | :--- |
| `npm run dev` | Menjalankan server development Astro SSR di `http://localhost:4321` |
| `npm run build` | Membangun bundle produksi SSR ke `dist/` |
| `npm run preview` | Menjalankan preview dari hasil build produksi lokal |
| `npm test` | Menjalankan seluruh unit test TypeScript (`node --test src/lib/*.test.ts`) |
| `npm run test:e2e` | Menjalankan seluruh pengujian browser Playwright E2E (`e2e/*.spec.ts`) |
| `npx tsc --noEmit --ignoreDeprecations 6.0` | Memeriksa validitas tipe TypeScript tanpa mengemit file |

---

## Struktur Direktori & Rute

```text
fe/
├── e2e/                        # Pengujian Playwright E2E (smoke, booking flow, gate scanner, super admin)
├── public/                     # Aset statis, font, poster, dan sampel audio konser
├── src/
│   ├── components/
│   │   ├── admin/              # Portal RBAC (AdminApp, AdminLogin, OrdersPanel, EventsPanel, RefundsPanel, GateScannerPanel, StaffPanel, AuditLogsPanel, BroadcastPanel, PromosPanel, MetricsPanel)
│   │   ├── auth/               # LoginForm, RegisterForm, ForgotPasswordForm (OTP + ganti email)
│   │   ├── dashboard/          # UserDashboard (Ringkasan, Tiket, Pencarian, Refund, Profil & Preferensi)
│   │   ├── landing/            # Katalog konser, Stage3DPreview, SeatingPlanVisualizer, Modals (BookingModal & OrdersDrawer), data.ts
│   │   ├── redeem/             # Portal cek tiket & TicketDetailPage (/ticket/[code])
│   │   ├── refund/             # Form pengajuan refund publik & pelacakan status
│   │   └── ui/                 # Primitif UI bersama (InfoAlert, TicketPassSwitcher, form-controls, dialog, table, dll.)
│   ├── context/                # AuthContext (manajemen sesi user JWT)
│   ├── layouts/                # Layout.astro (metadata, font, Midtrans Snap script)
│   ├── lib/                    # Utilitas murni + unit test (*.test.ts): paymentUtils, checkoutQuota, qrPayload, stage3d-coords, ticketCanvas, timeUtils
│   ├── pages/                  # Rute SSR Astro: /, /events, /concert/[id], /login, /register, /forgot-password, /dashboard, /redeem, /ticket/[code], /refund, /unsubscribe, /admin, 404.astro
│   └── styles/                 # Global CSS & token Tailwind v4
├── DESIGN.md                   # Panduan sistem desain (Swiss Editorial Brutalist)
└── PRD.md                      # Dokumen kebutuhan produk
```

---

## Fitur Utama Berdasarkan Peran (Role)

### 1. Penonton (`USER` & Guest)
- **Eksplorasi Konser & Stage 3D Preview:** Katalog pertunjukan simfoni/resital, pratinjau sudut pandang panggung 3D (Three.js), denah kursi interaktif, rundown acara, & pratinjau audio.
- **Checkout & Siklus Pembayaran Midtrans Snap:**
  - Pemilihan kursi spesifik, validasi promo real-time, countdown batas waktu bayar, dan auto-sync status saat timer habis.
  - **Pembatalan Pesanan (`PENDING_PAYMENT`)** langsung dari Modal Checkout, `OrdersDrawer`, `UserDashboard`, maupun `/ticket/[code]` dengan dialog konfirmasi untuk melepas kursi dan kode promo.
- **Manajemen Tiket & E-Ticket Pass (`/dashboard` & `/ticket/[code]`):**
  - Unduh pas tiket ke **PNG** resolusi tinggi atau **PDF A4** (termasuk pass terpisah per kursi pada pembelian jamak).
  - **Kirim Ulang E-Ticket ke Email**, pencarian order (`orderCode`, judul konser, venue), dan tampilan batas waktu bayar.
- **Refund & Profil Akun:**
  - Pengajuan refund terverifikasi OTP (guest) atau 1-klik dari dashboard (member), pelacakan progres 3 tahap, serta pembatalan (*withdraw*) pengajuan refund berstatus `PENDING`.
  - Pengelolaan profil lengkap: data diri, rekening/e-wallet refund default, preferensi langganan email promo, dan ubah kata sandi.

### 2. Super Administrator (`SUPER_ADMIN`)
- **Manajemen Staf (RBAC):** Membuat, mengubah, mengaktifkan/menonaktifkan, mereset kata sandi, dan menghapus akun staf (`SUPER_ADMIN`, `ADMIN`, `PETUGAS`).
- **Log Audit & Keamanan IP:** Pencarian log aktivitas kronologis multi-filter, ekspor CSV, serta pemblokiran/pembukaan blokir alamat IP.

### 3. Administrator Operasional (`ADMIN`)
- **Metrik & Rekonsiliasi Finansial:** Ringkasan pendapatan, tiket terjual, distribusi kategori kursi, serta ekspor laporan CSV.
- **Manajemen Konser, Promo & Broadcast:** CRUD event & kategori, tutup/buka penjualan, pembatalan konser, penjadwalan ulang, *batch refund* massal, kode promo, dan email broadcast dengan retry penerima gagal.
- **Manajemen Pesanan & Refund:** Sinkronisasi manual status Midtrans, pembaruan status order aman (menolak transisi ilegal), **Undo Check-In**, serta persetujuan/penolakan pengajuan refund.

### 4. Petugas Gate (`PETUGAS`)
- **Pemindai QR Gate:** Validasi tiket via kamera, unggah gambar QR, atau input kode manual dengan dukungan *per-seat check-in* dan mode uji coba *Bypass Open Gate*.
- **Progres Kehadiran & Pencarian Lapangan:** Ringkasan jumlah penonton masuk per konser, pencarian order (*read-only*), Check-in Manual, serta **Undo Check-In** jika terjadi salah pindai.

---

## Keamanan & Higienitas UI

- **Tanpa Login Bypass Portal Admin:** [AdminLogin.tsx](./src/components/admin/AdminLogin.tsx) mewajibkan input username dan kata sandi staf resmi secara penuh tanpa tombol pengisian kredensial demo atau password *hardcoded*.
- **Proteksi QR & Unduhan Tiket:** QR Code dan tombol cetak PDF/PNG hanya aktif untuk tiket berstatus lunas/aktif; order `PENDING_PAYMENT`, `REFUND_REQUESTED`, `REFUNDED`, `CANCELLED`, `EXPIRED`, `FAILED`, atau konser yang dibatalkan otomatis mengunci QR Code dan menampilkan `InfoAlert` panduan tindakan berikutnya.
- **Alert Informatif Kontekstual (`InfoAlert`):** Setiap state penting (menunggu bayar, batas waktu habis, pembatalan, proses refund, panduan gate) dilengkapi pesan penjelas dalam Bahasa Indonesia.

---

## Pengujian & Pipeline CI/CD

### Menjalankan Pengujian Secara Lokal
```bash
cd fe
npx tsc --noEmit --ignoreDeprecations 6.0
npm test
npm run build
```

### GitHub Actions (`.github/workflows/ci.yml`)
Berjalan otomatis pada `push` (`main`, `master`, `refactor/**`) dan `pull_request` (`main`, `master`):
1. `npm ci`
2. `npm test` (unit test `src/lib/*.test.ts`)
3. `npm run build` (kompilasi production Astro SSR)
4. `npx playwright install --with-deps chromium` & `npm run test:e2e -- e2e/smoke.spec.ts`
