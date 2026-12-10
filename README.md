# NARA v2 — Tablet Web Reader

Website statis, bukan PWA. Jalankan `python -m http.server 8000` dari folder ini. Buka http://localhost:8000. Untuk tablet pada Wi-Fi yang sama, buka http://IP-LAPTOP:8000 (izinkan firewall jaringan privat). Untuk hosting, unggah seluruh isi folder ke GitHub Pages dan gunakan HTTPS. Jangan membuka port router untuk pengujian lokal.

Impor PDF/EPUB/TXT. PDF dan EPUB menggunakan CDN versi tetap dan membutuhkan internet saat impor. Koleksi teks dan progres bagian tersimpan di IndexedDB per browser. Sampul berupa inisial, bukan gambar asli. Mode dua kolom adalah aliran teks, bukan pagination buku asli. Klik kalimat untuk memulai narasi dari sana. Pilih bahasa dan suara lokal/jaringan yang tersedia. Suara jaringan dapat mengirim teks ke penyedia suara perangkat. Tidak ada API key atau layanan neural independen. Kualitas, jeda, pause dan playback layar terkunci bergantung browser. Tidak ada OCR, DRM, sinkronisasi cloud atau service worker. Jangan menghapus data situs jika ingin mempertahankan koleksi.

Uji di Safari iPad dan Chrome Android: impor setiap format, refresh, navigasi, bookmark, suara ID/EN, pause/resume, timer, orientasi, tema, fokus dan audio. Belum diuji pada perangkat fisik.
