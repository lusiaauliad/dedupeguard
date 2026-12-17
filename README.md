# DedupeGuard: Temukan File Duplikat, Hemat Penyimpanan

> Web app local-first untuk mendeteksi file yang tersimpan lebih dari satu kali. Isi file dicocokkan dengan hash **SHA-256** langsung di browser, tanpa unggah isi file ke server.

- **Status:** Prototipe, siap di-deploy ke Vercel
- **URL produksi:** _(isi dengan URL dari dashboard Vercel)_
- **Paket Pro:** Rp49.000 per bulan, **tanpa perpanjangan otomatis**

DedupeGuard dibuat sebagai jawaban atas masalah cloud yang ditemukan dalam riset tentang penyimpanan cloud. Pengguna sering mengunggah file yang sama berkali-kali sampai cloud penuh, penyimpanan HP tetap penuh walaupun sudah memakai cloud, tidak tahu file mana yang paling banyak memakan kapasitas, dan akhirnya terpaksa membeli kapasitas cloud yang makin mahal.

## Rute

| Rute | Fungsi |
| --- | --- |
| `/` | Landing page, pemindai file, riwayat, harga, asisten AI, dan FAQ |
| `/checkout` | Ringkasan paket + tombol **Bayar di Lynk.id** + langkah aktivasi |
| `/payment-success` | Struk dan konfirmasi pembayaran |
| `/activation` | Halaman Aktifkan Kode (wajib masuk akun) |
| `/login` | Masuk dengan magic link email (Supabase) |
| `/legal` | Syarat penggunaan dan kebijakan privasi |
| `/admin` | Halaman login admin, tidak ditautkan di navbar publik |
| `/analytics` | Dashboard analytics, hanya bisa dibuka setelah login admin |

Dengan `cleanUrls` di `vercel.json`, rute bisa dibuka tanpa `.html` (misalnya `/checkout`).

## Masalah dan solusi

| No. masalah (riset) | Masalah | Penanganan DedupeGuard |
| --- | --- | --- |
| 3 | Upload file yang sama berkali-kali sehingga cloud penuh | Deteksi file identik dari isinya (SHA-256), walaupun namanya berbeda |
| 9 | Penyimpanan device masih penuh padahal sudah memakai cloud | Pindai file atau folder di perangkat dan lihat ruang yang bisa dikosongkan |
| 22 | Tidak tahu file mana yang paling banyak memakai kapasitas | Ringkasan ruang terbuang, rincian per tipe file, dan rekomendasi mulai dari duplikat terbesar |
| 30 | Biaya cloud makin mahal saat butuh kapasitas lebih besar | Bersihkan duplikat dulu sebelum membeli kapasitas tambahan |
| 18 | Khawatir dengan keamanan data di cloud | Semua proses di browser, tanpa unggah isi file; akun hanya menyimpan email dan status paket |
| 6 | Lupa mematikan langganan | Paket berakhir sendiri, tidak diperpanjang otomatis |

## Fitur

- **Pemindai file:** pilih file, tarik dan lepas, atau pilih satu folder sekaligus (Pro). File di daftar bisa dihapus satu per satu.
- **Cepat:** hanya file dengan ukuran yang sama yang di-hash, karena file dengan ukuran berbeda pasti tidak identik.
- **Hasil yang jelas:** progress bar, filter Semua / Duplikat / Asli, keterangan "salinan dari …", dan estimasi ruang yang bisa dihemat.
- **Riwayat pemindaian:** tersimpan di IndexedDB, termasuk rincian per tipe file.
- **Ekspor CSV (Pro):** laporan lengkap berisi nama file, ukuran, status, file asli, dan hash.
- **Asisten AI:** terhubung ke Ollama lokal (`llama3.2:1b`) dengan indikator online/offline. Kalau Ollama tidak berjalan, otomatis memakai rekomendasi bawaan.
- **Pembayaran Lynk.id + aktivasi kode:** tombol **Upgrade ke Pro** (bulanan) membuka produk Lynk.id (Rp49.000, harga final tanpa pajak). Setelah membayar, Lynk.id mengirim kode aktivasi; pembeli masuk dulu dengan magic link email (Supabase) lalu memasukkan kode itu di halaman **Aktifkan Kode** (`activation.html`). Server memeriksa kode lewat `POST /api/activate` terhadap env var `CODE_*` (perbandingan timing-safe, jeda 700 ms kalau salah), lalu menyimpan paket di tabel `subscriptions` akun selama 30 hari (bulanan) atau 365 hari (tahunan), tanpa perpanjangan otomatis. Kode Lynk.id sama untuk semua pembeli, jadi satu kode boleh dipakai banyak akun; akun yang sama boleh mengulang kode dan masa aktif tidak diperpanjang selama paketnya masih aktif (idempoten). Pro tahunan dan paket Tim masih **Segera hadir**; tinggal mengisi link Lynk.id di `plans.js`.
- **Akun pengguna (Supabase):** magic link email tanpa password. Navbar semua halaman menampilkan **Masuk** kalau belum login, atau email + tombol **Keluar** kalau sudah. Status paket dibaca dari tabel `subscriptions` milik akun (RLS: pengguna hanya bisa SELECT barisnya sendiri; penulisan hanya lewat service role di server).
- **Dashboard analytics dengan login admin** (mengikuti gaya dashboard admin Miss Matcha): KPI, grafik Harian/Mingguan/Bulanan, analitik pemindaian, penjualan, daftar pesanan, dan ekspor CSV. Tombol **Muat data demo** mengisi contoh data untuk presentasi.
- **Responsif dan PWA:** tampilan HP dengan menu ☰, serta manifest supaya bisa dipasang di layar utama.

## Paket harga

| | Gratis | Pro | Tim |
| --- | --- | --- | --- |
| Harga | Rp0 | Rp49.000/bulan atau Rp470.000/tahun | Rp149.000/bulan atau Rp1.430.000/tahun |
| File per pemindaian | 10 | Tanpa batas | Tanpa batas |
| Pindai folder | Tidak | Ya | Ya |
| Riwayat | 1 terakhir | Lengkap | Lengkap |
| Daftar duplikat | 3 teratas (ringkasan tetap lengkap) | Semua | Semua |
| Ekspor CSV | Tidak | Ya | Ya |
| Anggota | 1 | 1 | Hingga 5 |
| Perpanjangan | - | Tidak otomatis | Tidak otomatis |

Harga yang tertera adalah harga final (tanpa pajak tambahan). Kode promo yang masih ada di `plans.js`: `HEMAT20` (diskon 20%), `DEDUPE10` (diskon 10%), `WELCOME25K` (potongan Rp25.000).

### Alur pembayaran Lynk.id

1. Di landing page, tombol **Upgrade ke Pro** (periode bulanan) membuka produk Lynk.id: https://lynk.id/lusiaaulia/qqxr00934ql7. Pro tahunan dan paket Tim tampil **Segera hadir** (nonaktif) sampai link Lynk.id diisi di `plans.js` (`PLANS.pro.lynk.yearly`, `PLANS.team.lynk.*`).
2. `checkout.html` hanya ringkasan paket + tombol **Bayar di Lynk.id** + langkah aktivasi.
3. Setelah pembayaran berhasil, Lynk.id mengirim kode aktivasi ke pembeli.
4. Pembeli membuka `login.html` (**Masuk**) dan meminta magic link email; setelah klik tautan di email, pembeli kembali dalam keadaan sudah masuk.
5. Pembeli membuka `activation.html` (**Aktifkan Kode**) dan memasukkan kode. Browser mengirim `POST /api/activate` dengan header `Authorization: Bearer <access_token>` dan body `{ code }`. Tanpa login atau token tidak valid → 401.
6. Server memverifikasi token lewat Supabase (`auth.getUser`), lalu membandingkan kode dengan env var `CODE_PRO_MONTHLY`, `CODE_PRO_YEARLY`, `CODE_TEAM_MONTHLY`, `CODE_TEAM_YEARLY` (yang kosong diabaikan; tidak case-sensitive; spasi awal/akhir diabaikan; timing-safe; jeda 700 ms kalau salah).
7. Hash SHA-256 kode dicatat di tabel `redemptions` per pasangan (kode, akun). Karena kode Lynk.id sama untuk semua pembeli, setiap akun yang login dengan kode valid boleh aktif; akun yang sama tidak mencatat kode yang sama dua kali. Kalau paket akun itu masih aktif dengan plan/periode yang sama, masa aktif tidak diperpanjang (idempoten). Server lalu upsert tabel `subscriptions` dengan service role key.
8. Paket aktif selama 30 hari (bulanan) atau 365 hari (tahunan), tidak diperpanjang otomatis. Halaman aktivasi membaca status paket dari tabel `subscriptions` milik akun; status itu juga disalin ke localStorage supaya pemindai tahu paket yang aktif. Struk sederhana tersedia di `payment-success.html`.

Tidak ada mode demo dan tidak ada alur aktivasi tanpa kode valid. Kode aktivasi tidak pernah ditulis di repo; hanya di environment variable Vercel.

### Environment variable aktivasi

Salin `.env.example` menjadi `.env` untuk pengembangan lokal (file `.env` sudah di-ignore dan tidak boleh di-commit). Di Vercel: **Project → Settings → Environment Variables**, lalu **Redeploy**.

| Variabel | Wajib | Fungsi |
| --- | --- | --- |
| `CODE_PRO_MONTHLY` | untuk Pro bulanan | Kode aktivasi paket Pro bulanan (30 hari). |
| `CODE_PRO_YEARLY` | opsional | Kode aktivasi paket Pro tahunan (365 hari). |
| `CODE_TEAM_MONTHLY` | opsional | Kode aktivasi paket Tim bulanan. |
| `CODE_TEAM_YEARLY` | opsional | Kode aktivasi paket Tim tahunan. |
| `SUPABASE_URL` | untuk akun | URL proyek Supabase (mis. `https://xxxx.supabase.co`). |
| `SUPABASE_ANON_KEY` | untuk akun | Anon key publik; dikirim ke browser lewat `/api/config`. |
| `SUPABASE_SERVICE_ROLE_KEY` | untuk akun | Service role key; **hanya dipakai server**, tidak pernah dikirim ke browser. |

Variabel yang kosong diabaikan. Kalau semua kode kosong, `/api/activate` menjawab 503. Jangan pernah menulis nilai kunci Supabase ke repo atau file `.env` yang ter-commit.

### Skema Supabase

Jalankan `supabase/schema.sql` di Supabase Dashboard → SQL Editor (aman dijalankan ulang; bagian akhirnya memigrasi unique lama `code_hash` menjadi `(code_hash, user_id)`). Isinya:

- `subscriptions` (`user_id` PK → `auth.users`, `plan`, `period`, `activated_at`, `expires_at`) dengan RLS aktif dan policy SELECT hanya untuk baris milik sendiri.
- `redemptions` (`id`, `code_hash`, `user_id`, `plan`, `period`, `redeemed_at`) dengan UNIQUE (`code_hash`, `user_id`), RLS aktif tanpa policy pengguna.
- Tidak ada policy insert/update/delete untuk pengguna; penulisan hanya dari server memakai service role key.
- Di Supabase Auth → URL Configuration, tambahkan domain produksi (`https://dedupeguard.vercel.app`) ke **Redirect URLs** supaya magic link kembali ke halaman yang benar.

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
node --test tests/plans.test.cjs     # harga, promo, link Lynk.id, kategori file
node --test tests/admin-auth.test.cjs  # login admin, token, dan sesi kedaluwarsa
node --test tests/activate.test.cjs  # /api/activate: wajib token, kode benar/salah, kode sama boleh untuk banyak akun
node --test tests/config.test.cjs    # /api/config: hanya URL + anon key, service role tidak bocor
node tests/validate-dom.cjs          # ID di JS ada di HTML, link antarhalaman tidak rusak
```

## Struktur folder proyek

```
dedupeguard/
├── index.html              # Landing page dan pemindai
├── checkout.html           # Ringkasan paket + tombol Bayar di Lynk.id
├── activation.html         # Halaman Aktifkan Kode
├── login.html              # Halaman Masuk (magic link email)
├── payment-success.html    # Struk dan konfirmasi aktivasi
├── legal.html              # Syarat dan kebijakan privasi
├── admin.html              # Login admin, tidak ditautkan di navbar
├── analytics.html          # Dashboard analytics, wajib login admin
├── style.css               # Gaya utama, dipakai semua halaman
├── checkout.css            # Gaya checkout dan struk
├── analytics.css           # Gaya dashboard
├── admin.css               # Gaya halaman login admin
├── plans.js                # Data paket, link Lynk.id, promo, dan status langganan (dipakai bersama)
├── script.js               # Pemindai, riwayat, harga, dan asisten AI
├── checkout.js             # Ringkasan paket dan tombol Lynk.id
├── activation.js           # Kirim kode ke /api/activate (dengan token login) lalu tampilkan status dari Supabase
├── auth.js                 # Klien Supabase (magic link), navbar Masuk/Keluar, sinkron status paket
├── login.js                # Logika form magic link email
├── payment-success.js      # Menampilkan struk dari data pesanan
├── analytics.js            # Grafik, KPI, data demo, dan ekspor CSV
├── admin.js                # Logika form login admin
├── admin-auth.js           # Login, cek sesi, dan logout admin (sisi browser)
├── favicon.svg             # Ikon situs
├── manifest.webmanifest    # Konfigurasi PWA
├── vercel.json             # cleanUrls dan rewrite /dedupeguard
├── package.json            # npm run dev dan npm test
├── api/
│   ├── activate.js         # POST /api/activate (verifikasi token + kode, tulis subscriptions/redemptions)
│   ├── config.js           # GET /api/config (URL + anon key Supabase, tanpa service role)
│   ├── admin-login.js      # POST /api/admin-login
│   ├── admin-verify.js     # GET /api/admin-verify
│   └── _lib/
│       ├── auth.js         # Token, pengecekan password, dan safeEqual
│       └── supabase.js     # Helper server: getUser, redemptions, subscriptions (service role)
├── supabase/
│   └── schema.sql          # Tabel subscriptions + redemptions, RLS, policy SELECT milik sendiri
├── tests/
│   ├── plans.test.cjs
│   ├── admin-auth.test.cjs
│   ├── activate.test.cjs
│   ├── config.test.cjs
│   └── validate-dom.cjs
├── .env.example            # Contoh environment variable, tanpa rahasia
└── .vscode/                # Rekomendasi ekstensi, pengaturan, dan konfigurasi debug
```

## Data dan privasi

- Isi file tidak pernah diunggah. Hashing dilakukan di browser.
- Riwayat pemindaian disimpan di **IndexedDB**, sedangkan status paket dan data aktivasi di **localStorage**, pada browser yang sama.
- Akun pengguna (opsional, untuk aktivasi paket): server hanya menyimpan **email** dan **status paket** (paket, periode, tanggal aktif, tanggal berakhir) beserta hash SHA-256 kode aktivasi. File yang dipindai tetap tidak pernah diunggah.
- Pembayaran diproses sepenuhnya oleh Lynk.id; DedupeGuard tidak menyimpan data kartu atau data pembayaran.
- Menghapus data browser akan menghapus riwayat, pesanan, dan status paket.

---

Dibuat oleh Lusia Aulia.
