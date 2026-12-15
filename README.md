# DedupeGuard

**Smart Duplicate File Detection**

DedupeGuard adalah aplikasi web untuk menemukan file yang tersimpan lebih dari satu kali. Isi file dibandingkan menggunakan hash **SHA-256**, sehingga file yang identik tetap terdeteksi walaupun namanya berbeda. Semua proses berjalan langsung di browser, tanpa upload ke server.

## Halaman

| Halaman | Fungsi |
| --- | --- |
| `index.html` | Landing page, scanner file, riwayat scan, pricing, AI assistant, FAQ |
| `checkout.html` | Alur checkout 3 langkah: Data diri → Pembayaran → Konfirmasi + struk |
| `analytics.html` | Dashboard analytics: KPI, grafik Daily/Weekly/Monthly, scan analytics, sales & revenue, daftar order, export CSV |

## Fitur

**Scanner**
- Pilih file atau drag & drop, plus pilih satu folder sekaligus (Pro)
- Daftar file terpilih bisa dihapus satu per satu atau dikosongkan sekaligus
- Optimasi: hanya file dengan ukuran yang sama yang di-hash (lebih cepat)
- Progress bar, filter hasil (All / Duplicates / Originals), info "copy of …"
- Ringkasan: total file, jumlah duplikat, estimasi ruang yang bisa dihemat
- Export laporan CSV (Pro)

**Riwayat scan.** Disimpan di IndexedDB, termasuk rincian per tipe file (Images, Videos, Documents, dll).

**Pricing & checkout (mode demo)**
- Paket Free / Pro / Team, tagihan bulanan atau tahunan (hemat 20%)
- Kode promo: `HEMAT20`, `DEDUPE10`, `WELCOME25K`
- Perhitungan PPN 11%
- Metode bayar: QRIS, Virtual Account (BCA/BNI/BRI/Mandiri/Permata), E-Wallet, Kartu kredit/debit
- Validasi form (email, nomor HP Indonesia, nomor kartu dengan algoritma Luhn, masa berlaku, CVC)
- Kartu uji: `4242 4242 4242 4242` → berhasil, `4000 0000 0000 0002` → ditolak
- Struk pembayaran yang bisa dicetak atau disimpan sebagai PDF
- Setelah bayar, paket langsung aktif (badge "Pro" di navbar, limit file terbuka)

> Checkout ini **demo**: tidak ada pembayaran sungguhan, dan nomor kartu tidak disimpan. Untuk pembayaran nyata perlu payment gateway (misalnya Midtrans/Xendit) dan backend.

**Analytics** (terinspirasi dashboard admin Miss Matcha)
- KPI: total revenue, jumlah order, rata-rata nilai order, total scan, duplikat, ruang yang bisa dihemat
- Grafik per periode Daily / Weekly / Monthly
- Scan analytics: aktivitas scan, donut chart ruang terbuang per tipe file, tabel per tipe file, log scan
- Sales: gross/net revenue, PPN, diskon, estimasi MRR, revenue per paket, metode bayar, kode promo, kota
- Orders: pencarian, filter paket, export CSV
- Tombol **Load demo data** untuk presentasi (bisa dihapus lagi dengan **Remove demo data**)

**AI Assistant**
- Terhubung ke Ollama lokal (`llama3.2:1b`), dengan indikator status online/offline
- Kalau Ollama tidak berjalan, otomatis memakai rekomendasi bawaan berdasarkan hasil scan

## Menjalankan di VS Code

1. Buka folder `dedupeguard` di **Visual Studio Code** (File → Open Folder).
2. VS Code akan menyarankan ekstensi yang direkomendasikan (Live Server, Prettier). Klik **Install All**.
3. Klik kanan `index.html`, lalu pilih **Open with Live Server**. Website terbuka di `http://127.0.0.1:5500`.
4. Opsional: tekan **F5** dan pilih salah satu konfigurasi (Website / Checkout / Analytics) untuk debugging di Chrome.

Alternatif tanpa Live Server (butuh Node.js):

```bash
npm run dev
```

> Jangan buka `index.html` dengan double-click (`file://`). Hashing SHA-256 dan IndexedDB butuh `http://localhost` atau HTTPS.

## Mengaktifkan AI (Ollama)

```bash
ollama run llama3.2:1b
```

Kalau website dibuka dari domain lain (misalnya Vercel), izinkan origin tersebut:

```bash
# Windows (PowerShell)
$env:OLLAMA_ORIGINS="*"; ollama serve
# macOS / Linux
OLLAMA_ORIGINS="*" ollama serve
```

## Deploy ke Vercel

1. Push ke GitHub.
2. Di Vercel: **Add New Project**, lalu pilih repository ini.
3. Framework Preset: **Other**. Build command dikosongkan.
4. Klik **Deploy**.

Kalau proyek ada di subfolder (misalnya repo kelompok), atur **Root Directory** ke `dedupeguard`.

## Struktur File

```
dedupeguard/
├── index.html        # Halaman utama
├── checkout.html     # Halaman checkout
├── analytics.html    # Dashboard analytics
├── style.css         # Style utama (dipakai semua halaman)
├── checkout.css
├── analytics.css
├── plans.js          # Data paket, promo, PPN, langganan (dipakai bersama)
├── script.js         # Scanner, riwayat, pricing, AI
├── checkout.js
├── analytics.js
├── package.json      # npm run dev
└── .vscode/          # Pengaturan & rekomendasi ekstensi VS Code
```

## Data & Privasi

- File tidak pernah di-upload. Hashing dilakukan di browser.
- Riwayat scan disimpan di **IndexedDB**, sedangkan order dan status paket di **localStorage**, pada browser yang sama.
- Menghapus data browser akan menghapus riwayat, order, dan status paket.

## Lisensi

MIT
