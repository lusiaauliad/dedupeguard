# DedupeGuard: Temukan File Duplikat, Hemat Penyimpanan

> Web app local-first untuk mendeteksi file yang tersimpan lebih dari satu kali. Isi file dicocokkan dengan hash **SHA-256** langsung di browser, tanpa unggah isi file ke server.

- **Status:** Prototipe, siap di-deploy ke Vercel
- **URL produksi:** _(isi dengan URL dari dashboard Vercel)_
- **Paket Pro:** Rp49.000 per bulan, **tanpa perpanjangan otomatis**

DedupeGuard dibuat sebagai jawaban atas masalah cloud yang dirangkum di README utama Kelompok 5 AI. Pengguna sering mengunggah file yang sama berkali-kali sampai cloud penuh, penyimpanan HP tetap penuh walaupun sudah memakai cloud, tidak tahu file mana yang paling banyak memakan kapasitas, dan akhirnya terpaksa membeli kapasitas cloud yang makin mahal.

## Rute

| Rute | Fungsi |
| --- | --- |
| `/` | Landing page, pemindai file, riwayat, harga, asisten AI, dan FAQ |
| `/checkout` | Checkout 3 langkah: data diri, pembayaran, konfirmasi |
| `/payment-success` | Struk dan konfirmasi pembayaran |
| `/legal` | Syarat penggunaan dan kebijakan privasi |
| `/admin` | Halaman login admin, tidak ditautkan di navbar publik |
| `/analytics` | Dashboard analytics, hanya bisa dibuka setelah login admin |

Dengan `cleanUrls` di `vercel.json`, rute bisa dibuka tanpa `.html` (misalnya `/checkout`).

## Masalah dan solusi

| No. masalah (README kelompok) | Masalah | Penanganan DedupeGuard |
| --- | --- | --- |
| 3 | Upload file yang sama berkali-kali sehingga cloud penuh | Deteksi file identik dari isinya (SHA-256), walaupun namanya berbeda |
| 9 | Penyimpanan device masih penuh padahal sudah memakai cloud | Pindai file atau folder di perangkat dan lihat ruang yang bisa dikosongkan |
| 22 | Tidak tahu file mana yang paling banyak memakai kapasitas | Ringkasan ruang terbuang, rincian per tipe file, dan rekomendasi mulai dari duplikat terbesar |
| 30 | Biaya cloud makin mahal saat butuh kapasitas lebih besar | Bersihkan duplikat dulu sebelum membeli kapasitas tambahan |
| 18 | Khawatir dengan keamanan data di cloud | Semua proses di browser, tanpa unggah dan tanpa akun |
| 6 | Lupa mematikan langganan | Paket berakhir sendiri, tidak diperpanjang otomatis |

## Fitur

- **Pemindai file:** pilih file, tarik dan lepas, atau pilih satu folder sekaligus (Pro). File di daftar bisa dihapus satu per satu.
- **Cepat:** hanya file dengan ukuran yang sama yang di-hash, karena file dengan ukuran berbeda pasti tidak identik.
- **Hasil yang jelas:** progress bar, filter Semua / Duplikat / Asli, keterangan "salinan dari …", dan estimasi ruang yang bisa dihemat.
- **Riwayat pemindaian:** tersimpan di IndexedDB, termasuk rincian per tipe file.
- **Ekspor CSV (Pro):** laporan lengkap berisi nama file, ukuran, status, file asli, dan hash.
- **Asisten AI:** terhubung ke Ollama lokal (`llama3.2:1b`) dengan indikator online/offline. Kalau Ollama tidak berjalan, otomatis memakai rekomendasi bawaan.
- **Checkout mode demo:** QRIS, Virtual Account (BCA, BNI, BRI, Mandiri, Permata), E-Wallet (GoPay, OVO, DANA, ShopeePay), dan kartu kredit/debit. Kode promo, PPN 11%, validasi form, dan struk yang bisa dicetak atau disimpan sebagai PDF.
- **Dashboard analytics dengan login admin** (mengikuti gaya dashboard admin Miss Matcha): KPI, grafik Harian/Mingguan/Bulanan, analitik pemindaian, penjualan, daftar pesanan, dan ekspor CSV. Tombol **Muat data demo** mengisi contoh data untuk presentasi.
- **Responsif dan PWA:** tampilan HP dengan menu ☰, serta manifest supaya bisa dipasang di layar utama.

## Paket harga

| | Gratis | Pro | Tim |
| --- | --- | --- | --- |
| Harga | Rp0 | Rp49.000/bulan atau Rp470.000/tahun | Rp149.000/bulan atau Rp1.430.000/tahun |
| File per pemindaian | 25 | Tanpa batas | Tanpa batas |
| Pindai folder | Tidak | Ya | Ya |
| Riwayat | 5 terakhir | Lengkap | Lengkap |
| Ekspor CSV | Tidak | Ya | Ya |
| Anggota | 1 | 1 | Hingga 5 |
| Perpanjangan | - | Tidak otomatis | Tidak otomatis |

Harga belum termasuk PPN 11%. Kode promo untuk demo: `HEMAT20` (diskon 20%), `DEDUPE10` (diskon 10%), `WELCOME25K` (potongan Rp25.000).

Checkout berjalan dalam **mode demo**: tidak ada pembayaran sungguhan dan nomor kartu tidak disimpan. Kartu uji `4242 4242 4242 4242` akan berhasil, sedangkan `4000 0000 0000 0002` akan ditolak (untuk mencoba alur gagal bayar). Pembayaran sungguhan butuh payment gateway dan backend.

## Akses langsung (production)

Setiap push ke GitHub otomatis ter-deploy oleh Vercel. Pengaturan proyek di Vercel:

| Pengaturan | Repo pribadi (`lusiaauliad/dedupeguard`) | Repo kelompok (`Kelompok-5-AI`) |
| --- | --- | --- |
| Framework Preset | Other | Other |
| Root Directory | `./` | `dedupeguard` |
| Build Command | kosongkan | kosongkan |
| Output Directory | kosongkan | kosongkan |

## Vercel Web Analytics

Semua halaman sudah memuat script Vercel Web Analytics (`/_vercel/insights/script.js`), sehingga jumlah pengunjung, halaman yang paling sering dibuka, negara, dan perangkat tampil di kartu **Analytics** pada dashboard Vercel. Fitur ini perlu diaktifkan sekali: **Project → Analytics → Enable**, lalu redeploy. Saat dijalankan lokal, script ini tidak aktif dan tidak mengganggu website.

Dashboard Vercel Analytics berbeda dengan halaman `/analytics` milik DedupeGuard. Vercel Analytics menghitung pengunjung website, sedangkan `/analytics` menampilkan data pemindaian dan penjualan.

## Login admin

Dashboard analytics dilindungi login. Buka `/admin`, masukkan akun admin, lalu dashboard terbuka selama 8 jam (atau sampai klik **Keluar**).

| | Akun bawaan |
| --- | --- |
| Username | `dedupeadmin` |
| Password | `dedupeadmin` |

Password tidak ditulis polos di kode. Yang disimpan hanya hash SHA-256-nya, dan pengecekan dilakukan oleh fungsi server `/api/admin-login`. Setelah login, browser menerima token bertanda tangan yang dicek ulang oleh `/api/admin-verify` setiap kali dashboard dibuka.

**Mengganti akun (disarankan sebelum dipakai sungguhan).** Repository ini publik dan password bawaannya sederhana, jadi untuk keamanan yang sebenarnya, atur akun sendiri di Vercel: **Project → Settings → Environment Variables → Add**, lalu **Deployments → ⋯ → Redeploy**.

| Variabel | Fungsi |
| --- | --- |
| `ADMIN_USERNAME` | Username admin baru (menggantikan `dedupeadmin`) |
| `ADMIN_PASSWORD` | Password admin baru (menggantikan password bawaan) |
| `ADMIN_SECRET` | Kunci acak panjang untuk menandatangani token login |

Saat dijalankan lokal (Live Server atau `python -m http.server`), fungsi `/api` tidak berjalan, jadi akun bawaan dicek langsung di browser. Mode ini hanya aktif di `localhost`.

> Catatan: data analytics tersimpan di browser masing-masing (IndexedDB dan localStorage), jadi login ini melindungi akses ke halaman dashboard, bukan memindahkan data ke server.

## Pengembangan lokal (VS Code)

Proyek ini memakai HTML, CSS, dan JavaScript murni tanpa build step.

1. Buka folder `dedupeguard` di **Visual Studio Code** (File → Open Folder).
2. Klik **Install All** saat VS Code menyarankan ekstensi (Live Server, Prettier, ESLint).
3. Klik kanan `index.html`, lalu pilih **Open with Live Server**. Website terbuka di `http://127.0.0.1:5500`.
4. Opsional: tekan **F5** dan pilih *Website DedupeGuard*, *Halaman Checkout*, atau *Dashboard Analytics* untuk debugging di Chrome.

Tanpa VS Code:

```bash
cd dedupeguard
python -m http.server 8000
# buka http://localhost:8000
```

> Jangan buka `index.html` dengan klik ganda (`file://`). Hashing SHA-256 dan IndexedDB butuh `http://localhost` atau HTTPS.

### Mengaktifkan asisten AI (Ollama)

```bash
ollama run llama3.2:1b
```

Kalau website dibuka dari Vercel, izinkan origin tersebut sebelum menjalankan Ollama:

```bash
# Windows (PowerShell)
$env:OLLAMA_ORIGINS="*"; ollama serve
# macOS / Linux
OLLAMA_ORIGINS="*" ollama serve
```

## Pengujian

```bash
cd dedupeguard
npm test
```

Atau jalankan satu per satu:

```bash
node --check script.js
node --test tests/plans.test.cjs     # harga, promo, PPN, kategori file
node --test tests/admin-auth.test.cjs  # login admin, token, dan sesi kedaluwarsa
node tests/validate-dom.cjs          # ID di JS ada di HTML, link antarhalaman tidak rusak
```

## Struktur folder proyek

```
dedupeguard/
├── index.html              # Landing page dan pemindai
├── checkout.html           # Checkout 3 langkah
├── payment-success.html    # Struk dan konfirmasi pembayaran
├── legal.html              # Syarat dan kebijakan privasi
├── admin.html              # Login admin, tidak ditautkan di navbar
├── analytics.html          # Dashboard analytics, wajib login admin
├── style.css               # Gaya utama, dipakai semua halaman
├── checkout.css            # Gaya checkout dan struk
├── analytics.css           # Gaya dashboard
├── admin.css               # Gaya halaman login admin
├── plans.js                # Data paket, promo, PPN, dan status langganan (dipakai bersama)
├── script.js               # Pemindai, riwayat, harga, dan asisten AI
├── checkout.js             # Alur checkout sisi klien
├── payment-success.js      # Menampilkan struk dari data pesanan
├── analytics.js            # Grafik, KPI, data demo, dan ekspor CSV
├── admin.js                # Logika form login admin
├── admin-auth.js           # Login, cek sesi, dan logout admin (sisi browser)
├── favicon.svg             # Ikon situs
├── manifest.webmanifest    # Konfigurasi PWA
├── vercel.json             # cleanUrls dan rewrite /dedupeguard
├── package.json            # npm run dev dan npm test
├── api/
│   ├── admin-login.js      # POST /api/admin-login
│   ├── admin-verify.js     # GET /api/admin-verify
│   └── _lib/auth.js        # Token dan pengecekan password
├── tests/
│   ├── plans.test.cjs
│   ├── admin-auth.test.cjs
│   └── validate-dom.cjs
└── .vscode/                # Rekomendasi ekstensi, pengaturan, dan konfigurasi debug
```

## Data dan privasi

- Isi file tidak pernah diunggah. Hashing dilakukan di browser.
- Riwayat pemindaian disimpan di **IndexedDB**, sedangkan pesanan dan status paket di **localStorage**, pada browser yang sama.
- Nomor kartu, CVC, dan masa berlaku tidak disimpan.
- Menghapus data browser akan menghapus riwayat, pesanan, dan status paket.

---

Dibuat oleh Kelompok 5 AI.
