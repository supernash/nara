# NARA • Versi uji baca sambil dengar

1. Sajikan folder ini melalui HTTP/HTTPS (contoh: GitHub Pages, atau jalankan `python -m http.server 8080` lalu buka `http://localhost:8080`). Jangan membuka `index.html` langsung dari file manager.
2. Buka **Koleksi → Impor ebook** dan pilih PDF berisi teks. Contoh dua halaman tersedia dalam ZIP ini.
3. Tekan **Bacakan** untuk memulai dari kalimat pertama halaman saat ini. Ketuk teks PDF untuk mencoba memulai dari kalimat itu. **Ikuti bacaan** menjaga sorotan tetap terlihat. **Jeda → Lanjutkan** mengulang kalimat yang sedang dibacakan saat dijeda. Narasi berlanjut lintas halaman sampai akhir PDF atau sampai dijeda/dihentikan. Saat browser menandai halaman tersembunyi (misalnya layar terkunci atau pindah tab), narasi dijeda dan tidak mulai lagi otomatis. Tekan **Lanjutkan** setelah kembali. **Berhenti** mengakhiri sesi; tombol **Bacakan** memulai dari awal halaman saat ini.
4. Gunakan **Suara** untuk mengganti bahasa, suara yang disediakan perangkat, dan kecepatan. Untuk PDF, gunakan **Zoom halaman** atau **Pas layar**. PDF selalu memakai halaman asli; memulai narasi tidak mengubahnya menjadi teks saja. Pengaturan **Aa** tetap tersedia untuk buku teks/EPUB.

PDF disimpan di browser. PDF.js dimuat dari CDN. Suara di perangkat digunakan secara bawaan; opsi suara jaringan memerlukan izin karena mesin suara dapat menerima teks. Kualitas suara bergantung pada browser dan suara yang terpasang. PDF hasil pindai bisa ditampilkan tetapi tidak dibacakan tanpa OCR. Urutan bacaan dan sorotan dokumen kompleks, terutama PDF multikolom, bisa tidak akurat.

## Perbaikan pembagian kalimat
Pergantian baris di PDF tidak mengakhiri kalimat. Coba **Contoh-NARA.pdf** untuk memeriksa satu kalimat yang melintasi beberapa baris, lalu periksa singkatan **Dr.** dan angka desimal. Sorotan tidak mencakup titik penutup. Kalimat yang terpotong tepat di pergantian halaman masih diproses per halaman.

PDF contoh v7 berisi ilustrasi yang bisa diperbesar saat TTS berjalan. Pada halaman tanpa teks, gambar tetap bisa dilihat tetapi tidak disuarakan.
