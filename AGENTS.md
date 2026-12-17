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
| `checkout.html`, `checkout.js`, `checkout.css` | Ringkasan paket + tombol **Bayar di Lynk.id** + langkah aktivasi |
| `activation.html`, `activation.js` | Halaman **Aktifkan Kode**: wajib login, kirim kode + token ke `/api/activate`, status paket dibaca dari tabel `subscriptions` (30/365 hari) |
| `login.html`, `login.js`, `auth.js` | Halaman **Masuk** (magic link email Supabase), navbar Masuk/Keluar di semua halaman publik, sinkron status paket ke localStorage |
| `payment-success.html`, `payment-success.js` | Struk aktivasi dari data pesanan lokal |
| `supabase/schema.sql` | Tabel `subscriptions` dan `redemptions`, RLS aktif, policy SELECT langganan sendiri |
| `admin.html`, `admin.js`, `admin-auth.js`, `admin.css` | Login admin |
| `analytics.html`, `analytics.js`, `analytics.css` | Dashboard analytics (wajib login admin) |
| `legal.html` | Syarat dan privasi |
| `plans.js` | Data paket, link Lynk.id (`lynk.{monthly,yearly}`), promo, status langganan, `getLynkUrl` (dipakai bersama) |
| `api/admin-login.js`, `api/admin-verify.js`, `api/_lib/auth.js` | Login admin di server (termasuk `safeEqual` timing-safe) |
| `api/activate.js` | POST `/api/activate` `{code}` + header `Authorization: Bearer <access_token>`: verifikasi token lewat Supabase `auth.getUser`, cocokkan kode dengan env `CODE_*` (timing-safe, delay 700 ms kalau salah), simpan hash SHA-256 di `redemptions` per (kode, akun) — kode Lynk.id sama untuk semua pembeli, jadi banyak akun boleh memakai kode yang sama; akun sama tidak diperpanjang selama paket aktif — upsert `subscriptions` pakai service role |
| `api/config.js` | GET `/api/config`: kembalikan `{supabaseUrl, supabaseAnonKey}` saja; service role TIDAK pernah dikirim ke browser |
| `api/_lib/supabase.js` | Helper server Supabase: `getUser`, `findRedemption`, `insertRedemption`, `getSubscription`, `upsertSubscription` |
| `.env.example` | Contoh env var `CODE_*`, tanpa rahasia |
| `tests/` | Tes otomatis |
| `vercel.json` | cleanUrls, rewrite, header |

## Aturan kerja

1. **Bahasa:** semua teks yang tampil di website memakai Bahasa Indonesia. Pesan commit juga Bahasa Indonesia.
2. **Jalankan tes sebelum commit:** `npm test`. Jangan commit kalau ada tes yang gagal. Perbaiki dulu.
3. **Setiap selesai satu progres:** commit dengan pesan yang jelas, lalu `git push` ke `main` di repo utama. Vercel akan deploy otomatis dalam sekitar 1 menit.
4. **Cek hasil deploy:** setelah push, buka https://dedupeguard.vercel.app dan pastikan perubahannya sudah muncul.
5. **Jangan commit rahasia:** token, password, file `.env`, atau folder `.vercel/`. Jangan pernah menulis kode aktivasi asli di kode, README, atau commit.
6. **Pembayaran Lynk.id:** satu-satunya produk aktif adalah Pro bulanan (`https://lynk.id/lusiaaulia/qqxr00934ql7`). Link per periode disimpan di `plans.js` (`PLANS.<id>.lynk`); kosong berarti tombol "Segera hadir" nonaktif. Harga final tanpa pajak. Aktivasi hanya lewat `POST /api/activate` dengan kode yang cocok dengan env `CODE_PRO_MONTHLY`, `CODE_PRO_YEARLY`, `CODE_TEAM_MONTHLY`, `CODE_TEAM_YEARLY` (kosong diabaikan, timing-safe, delay 700 ms kalau salah, trim + case-insensitive). Tidak boleh ada cara aktivasi tanpa kode valid (tidak ada mode demo atau sandbox).
7. **Jangan ubah tanpa diminta:** tulisan footer "Dibuat oleh Lusia Aulia", akun admin, dan struktur halaman yang sudah ada.
8. **Halaman admin tidak ditautkan di website.** Admin dibuka langsung lewat `/admin`.
9. **Akun pengguna (Supabase):** magic link email. Env Vercel: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Jangan pernah menulis nilai kunci ke repo atau file `.env` yang ter-commit. Service role key hanya boleh dipakai di server (`api/_lib/supabase.js`, `api/activate.js`); browser hanya menerima URL + anon key lewat `/api/config`. Aktivasi paket wajib login (401 tanpa token valid). RLS: pengguna hanya SELECT `subscriptions` miliknya sendiri; tidak ada policy insert/update untuk pengguna; `redemptions` tidak bisa dibaca pengguna. Status paket sumber utamanya tabel `subscriptions`, localStorage hanya salinan untuk pemindai.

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
npm test        # cek sintaks, tes harga/promo, tes login admin, tes /api/activate, tes /api/config, validasi halaman
```

Akun admin bawaan: username `dedupeadmin`, password `dedupeadmin`.
