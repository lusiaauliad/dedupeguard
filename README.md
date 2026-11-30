DedupeGuard

Smart Duplicate File Detection

DedupeGuard merupakan aplikasi berbasis web yang dirancang untuk membantu pengguna menemukan file yang tersimpan lebih dari satu kali. Dengan membandingkan isi file menggunakan SHA-256, aplikasi ini dapat mengenali file yang identik dan memperkirakan kapasitas penyimpanan yang berpotensi dihemat.

Apa yang Bisa Dilakukan?

* Pemeriksaan File — Memilih beberapa file sekaligus untuk dianalisis.
* Drag and Drop — Memasukkan file secara langsung melalui area pemindaian.
* Pencocokan Konten — Memeriksa kesamaan isi file menggunakan hash SHA-256, bukan hanya berdasarkan nama file.
* Hasil Pemindaian — Membedakan file yang pertama ditemukan (Original) dengan file yang terdeteksi sama (Duplicate).
* Perhitungan Ruang Penyimpanan — Menampilkan jumlah file duplikat dan estimasi ukuran penyimpanan yang bisa dihemat.
* Riwayat Aktivitas — Menyimpan hasil pemeriksaan sebelumnya agar dapat dilihat kembali.
* Bantuan AI — Menyediakan asisten berbasis Ollama untuk menjawab pertanyaan dan memberikan saran seputar pengelolaan file.

Menjalankan DedupeGuard di Komputer

Sebelum digunakan, buka folder proyek melalui Visual Studio Code.

Cara menjalankannya:

1. Buka index.html di VS Code.
2. Klik kanan pada area kode.
3. Pilih Open with Live Server.
4. Halaman DedupeGuard akan terbuka di browser.

Untuk mulai menggunakan aplikasi, masukkan file yang ingin diperiksa melalui tombol pemilihan file atau fitur drag and drop. Selanjutnya, tekan Scan Files dan tunggu sampai hasil pemeriksaan ditampilkan.

Hasilnya akan menunjukkan file Original, file Duplicate, serta estimasi kapasitas penyimpanan yang berpotensi dihemat.

Mengaktifkan Asisten AI

DedupeGuard juga dilengkapi asisten AI yang dijalankan menggunakan Ollama secara lokal.

Pastikan Ollama dan model Llama 3.2:1b sudah tersedia di komputer. Jalankan model melalui terminal:

ollama run llama3.2:1b

Setelah itu, gunakan bagian DedupeGuard AI Assistant pada website. Ketik pertanyaan yang ingin diajukan dan tekan Ask AI untuk memperoleh jawaban.

Publikasi Website melalui Vercel

Website DedupeGuard dapat dipublikasikan agar halaman aplikasinya bisa diakses melalui internet.

Tahapan publikasi:

1. Simpan pembaruan proyek ke repository GitHub.
2. Masuk ke dashboard Vercel.
3. Hubungkan repository DedupeGuard dengan Vercel.
4. Gunakan pengaturan Framework Preset Other.
5. Untuk website statis ini, tidak diperlukan perintah build khusus.
6. Jalankan proses Deploy dan tunggu sampai selesai.

Vercel akan memberikan alamat website yang dapat dibagikan kepada pengguna lain.

Perlu diperhatikan bahwa publikasi website tidak sekaligus memindahkan Ollama ke server. Fitur AI masih membutuhkan Ollama yang berjalan di komputer lokal pengguna.

Pengolahan Data dan Privasi

DedupeGuard dirancang agar pemeriksaan file dapat dilakukan langsung dari browser. File yang dipilih dibaca untuk menghasilkan hash SHA-256 dan membandingkan kesamaan kontennya.

Beberapa hal terkait penyimpanan data:

* File yang diperiksa tidak perlu diunggah ke server untuk proses deteksi.
* Informasi riwayat pemindaian disimpan menggunakan IndexedDB pada browser.
* Riwayat tetap tersedia ketika halaman dibuka kembali melalui browser dan perangkat yang sama.
* Asisten AI menggunakan layanan Ollama lokal.

Hal yang Perlu Diperhatikan

* Waktu pemeriksaan dapat bertambah apabila jumlah atau ukuran file yang dipilih semakin besar.
* Riwayat pemindaian tersimpan pada browser yang digunakan, bukan otomatis tersinkronisasi ke perangkat lain.
* Penghapusan data browser dapat memengaruhi riwayat yang tersimpan.
* Penggunaan AI memerlukan instalasi Ollama dan model yang sesuai.
* Fitur AI lokal tidak otomatis bisa diakses oleh pengunjung melalui website yang sudah dipublikasikan di Vercel.

Lisensi

Proyek ini menggunakan lisensi MIT.
