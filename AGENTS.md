# AGENTS.md — DedupeGuard

Panduan untuk agen AI (Hermes Agent) yang mengerjakan proyek ini. Pemilik proyek: Lusia Aulia (GitHub: `lusiaauliad`).

## Tentang proyek

DedupeGuard adalah web app untuk mendeteksi file duplikat langsung di browser dengan hash SHA-256. File tidak diunggah ke server.

- Website produksi: https://dedupeguard.vercel.app
- Repo utama: https://github.com/lusiaauliad/dedupeguard (branch `main`)
- Repo kelompok: https://github.com/valentinagatha/Kelompok-5-AI (folder `dedupeguard/`)
- Hosting: Vercel, deploy otomatis setiap push ke `main` di repo utama
- Teknologi: HTML, CSS, dan JavaScript murni tanpa build step, ditambah Vercel Functions di folder `api/`

## Struktur penting

| File | Fungsi |
| --- | --- |
| `index.html`, `script.js`, `style.css` | Landing page, pemindai file, riwayat, harga, asisten AI |
| `checkout.html`, `checkout.js`, `checkout.css` | Checkout 3 langkah: panggil `/api/checkout` lalu redirect ke Sumopod QRIS, fallback mode demo kalau 503 |
| `payment-success.html`, `payment-success.js` | Struk pembayaran; verifikasi status ke `/api/payment-status` sebelum mengaktifkan paket |
| `admin.html`, `admin.js`, `admin-auth.js`, `admin.css` | Login admin |
| `analytics.html`, `analytics.js`, `analytics.css` | Dashboard analytics (wajib login admin) |
| `legal.html` | Syarat dan privasi |
| `plans.js` | Data paket, promo, PPN 11%, status langganan (dipakai bersama) |
| `api/admin-login.js`, `api/admin-verify.js`, `api/_lib/auth.js` | Login admin di server |
| `api/checkout.js` | POST `/api/checkout`: harga dihitung server via `calculateOrder` (plans.js), buat payment QRIS Sumopod, balikin `paymentLinkUrl` |
| `api/payment-status.js` | GET `/api/payment-status?order_id=`: cek status pembayaran ke Sumopod |
| `api/_lib/sumopod.js` | Konfigurasi dan request ke API Sumopod (header `X-Api-Key`) |
| `.env.example` | Contoh env var pembayaran, tanpa rahasia |
| `tests/` | Tes otomatis |
| `vercel.json` | cleanUrls, rewrite, header |

## Aturan kerja

1. **Bahasa:** semua teks yang tampil di website memakai Bahasa Indonesia. Pesan commit juga Bahasa Indonesia.
2. **Jalankan tes sebelum commit:** `npm test`. Jangan commit kalau ada tes yang gagal. Perbaiki dulu.
3. **Setiap selesai satu progres:** commit dengan pesan yang jelas, lalu `git push` ke `main` di repo utama. Vercel akan deploy otomatis dalam sekitar 1 menit.
4. **Cek hasil deploy:** setelah push, buka https://dedupeguard.vercel.app dan pastikan perubahannya sudah muncul.
5. **Jangan commit rahasia:** token, password, file `.env`, atau folder `.vercel/`. Jangan pernah menulis API key Sumopod di kode, README, atau commit.
6. **Pembayaran Sumopod:** env var `SUMOPOD_API_KEY` (wajib untuk pembayaran), `SUMOPOD_BASE_URL` (default `https://api-pay-sandbox.sumopod.com/api/v1`), `SUMOPOD_MODE` (default `sandbox`). Harga selalu dihitung di server dengan `calculateOrder` dari `plans.js`; jangan percaya `amount` dari browser. Kalau `SUMOPOD_API_KEY` kosong, `/api/checkout` harus menjawab 503 dan checkout jatuh ke mode demo. Paket dan order analytics hanya boleh aktif setelah status `paid` dari `/api/payment-status`.
7. **Jangan ubah tanpa diminta:** tulisan footer "Dibuat oleh Lusia Aulia", akun admin, dan struktur halaman yang sudah ada.
8. **Halaman admin tidak ditautkan di website.** Admin dibuka langsung lewat `/admin`.

## Menyamakan ke repo kelompok

Repo kelompok berisi proyek milik anggota lain (`moviu`, `rumahku`, `sortsnap-app`, `documind`, dan lainnya). **Hanya folder `dedupeguard/` yang boleh diubah.** Jangan mengubah folder lain atau `README.md` utama kelompok.

Langkah menyamakan (repo kelompok berada di folder sebelah repo utama):

```bash
cd ../Kelompok-5-AI
git pull
rm -rf dedupeguard && mkdir dedupeguard
# salin semua isi repo utama KECUALI folder .git
(cd ../dedupeguard && git ls-files -z | xargs -0 -I{} cp --parents {} ../Kelompok-5-AI/dedupeguard/)
git status --porcelain | grep -v "dedupeguard/"   # harus kosong
git add dedupeguard
git commit -m "DedupeGuard: <ringkasan progres>"
git push
```

Kalau `git status --porcelain | grep -v "dedupeguard/"` menampilkan sesuatu, **berhenti** dan tanyakan ke pemilik proyek.

## Pengembangan lokal

```bash
npm run dev     # http://localhost:5500
npm test        # cek sintaks, tes harga/promo/PPN, tes login admin, tes api checkout/payment-status, validasi halaman
```

Akun admin bawaan: username `dedupeadmin`, password `dedupeadmin`.
