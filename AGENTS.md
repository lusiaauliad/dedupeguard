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
| `checkout.html`, `checkout.js`, `checkout.css` | Checkout 3 langkah (mode demo) |
| `payment-success.html`, `payment-success.js` | Struk pembayaran |
| `admin.html`, `admin.js`, `admin-auth.js`, `admin.css` | Login admin |
| `analytics.html`, `analytics.js`, `analytics.css` | Dashboard analytics (wajib login admin) |
| `legal.html` | Syarat dan privasi |
| `plans.js` | Data paket, promo, PPN 11%, status langganan (dipakai bersama) |
| `api/admin-login.js`, `api/admin-verify.js`, `api/_lib/auth.js` | Login admin di server |
| `tests/` | Tes otomatis |
| `vercel.json` | cleanUrls, rewrite, header |

## Aturan kerja

1. **Bahasa:** semua teks yang tampil di website memakai Bahasa Indonesia. Pesan commit juga Bahasa Indonesia.
2. **Jalankan tes sebelum commit:** `npm test`. Jangan commit kalau ada tes yang gagal. Perbaiki dulu.
3. **Setiap selesai satu progres:** commit dengan pesan yang jelas, lalu `git push` ke `main` di repo utama. Vercel akan deploy otomatis dalam sekitar 1 menit.
4. **Cek hasil deploy:** setelah push, buka https://dedupeguard.vercel.app dan pastikan perubahannya sudah muncul.
5. **Jangan commit rahasia:** token, password, file `.env`, atau folder `.vercel/`.
6. **Jangan ubah tanpa diminta:** tulisan footer "Dibuat oleh Lusia Aulia", akun admin, dan struktur halaman yang sudah ada.
7. **Halaman admin tidak ditautkan di website.** Admin dibuka langsung lewat `/admin`.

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
npm test        # cek sintaks, tes harga/promo/PPN, tes login admin, validasi halaman
```

Akun admin bawaan: username `dedupeadmin`, password `dedupeadmin`.
