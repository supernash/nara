# NARA v10 untuk GitHub Pages

Ekstrak ZIP, lalu unggah **isi folder** ke root branch yang dipublikasikan GitHub Pages. Pastikan di root terlihat index.html, .nojekyll, dan folder vendor. Jangan unggah ZIP-nya langsung. Jika folder vendor tidak bisa diunggah dengan browser, salin semua isi ZIP ke clone repo dengan Git atau GitHub Desktop, lalu commit dan push. Pengaturan GitHub Pages yang sudah aktif tidak perlu diganti.

Setelah deployment berhasil, buka halaman publik NARA, muat ulang, dan pastikan header tertulis **PDF READER V10**. Pilih Suara → Piper Indonesia atau Piper English → Coba suara. Model diunduh pada pemakaian pertama tiap bahasa. Saat jalur lokal dipilih, teks tidak dikirim untuk sintesis.

# NARA • Versi uji baca sambil dengar

1. Sajikan folder ini melalui HTTP/HTTPS (contoh: GitHub Pages, atau jalankan `python -m http.server 8080` lalu buka `http://localhost:8080`). Jangan membuka `index.html` langsung dari file manager.
2. Buka **Koleksi → Impor ebook** dan pilih PDF berisi teks. Contoh dua halaman tersedia dalam ZIP ini.
3. Tekan **Bacakan** untuk memulai dari kalimat pertama halaman saat ini. Ketuk teks PDF untuk mencoba memulai dari kalimat itu. **Ikuti bacaan** menjaga sorotan tetap terlihat. **Jeda → Lanjutkan** mengulang kalimat yang sedang dibacakan saat dijeda. Narasi berlanjut lintas halaman sampai akhir PDF atau sampai dijeda/dihentikan. Saat browser menandai halaman tersembunyi (misalnya layar terkunci atau pindah tab), narasi dijeda dan tidak mulai lagi otomatis. Tekan **Lanjutkan** setelah kembali. **Berhenti** mengakhiri sesi; tombol **Bacakan** memulai dari awal halaman saat ini.
4. Gunakan **Suara** untuk mengganti bahasa, suara yang disediakan perangkat, dan kecepatan. Untuk PDF, gunakan **Zoom halaman** atau **Pas layar**. PDF selalu memakai halaman asli; memulai narasi tidak mengubahnya menjadi teks saja. Pengaturan **Aa** tetap tersedia untuk buku teks/EPUB.

PDF disimpan di browser. PDF.js dimuat dari CDN. Suara di perangkat digunakan secara bawaan; opsi suara jaringan memerlukan izin karena mesin suara dapat menerima teks. Kualitas suara bergantung pada browser dan suara yang terpasang. PDF hasil pindai bisa ditampilkan tetapi tidak dibacakan tanpa OCR. Urutan bacaan dan sorotan dokumen kompleks, terutama PDF multikolom, bisa tidak akurat.

## Perbaikan pembagian kalimat
Pergantian baris di PDF tidak mengakhiri kalimat. Coba **Contoh-NARA.pdf** untuk memeriksa satu kalimat yang melintasi beberapa baris, lalu periksa singkatan **Dr.** dan angka desimal. Sorotan tidak mencakup titik penutup. Kalimat yang terpotong tepat di pergantian halaman masih diproses per halaman.

PDF contoh v7 berisi ilustrasi yang bisa diperbesar saat TTS berjalan. Pada halaman tanpa teks, gambar tetap bisa dilihat tetapi tidak disuarakan.

### V8
Gunakan **Coba PDF berilustrasi** untuk membuka contoh tanpa menyimpannya ke koleksi. Tampilan PDF asli dirender sebelum ekstraksi ucapan sehingga masalah ekstraksi tidak menghilangkan halaman. Di **Suara**, pilih salah satu bahasa yang tersedia, pilih suara, lalu tekan **Coba suara**. Suara lokal adalah bawaan. Katalog bergantung pada perangkat dan browser; suara daring hanya tersedia bila browser menyediakannya dan pemakai mengizinkannya. ElevenLabs tidak terpasang.

### V9
**Koleksi** dibuka dalam dialog tersendiri. Penyimpanan sementara digunakan bila IndexedDB tidak dapat dibuka. Suara perangkat tetap bawaan. Opsi **Piper Indonesia** (eksperimental) mengunduh model dari repositori Piper sekitar 63 MB pada penggunaan pertama dan menjalankan inferensi di perangkat. Teks dokumen tidak dikirim untuk disintesis. Coba suara, lalu pilih mana yang terasa lebih alami pada perangkatmu. Model dan atribusi: https://huggingface.co/rhasspy/piper-voices/tree/main/id/id_ID/news_tts/medium ; mesin: https://github.com/Mintplex-Labs/piper-tts-web ; ONNX Runtime: https://github.com/microsoft/onnxruntime .

### V10
TTS Piper tersedia untuk Indonesia dan Inggris (Lessac), masing-masing dengan model lokal setelah unduhan awal sekitar 63 MB. Gunakan suara Inggris untuk bacaan dominan bahasa Inggris. Untuk istilah campur bahasa, buka **Suara → Kamus pelafalan** dan masukkan satu pasangan istilah/pelafalan per baris. Huruf besar dan kecil dibedakan. Bentuk tertulis dan sorotan di PDF tidak diganti. Contoh pembeda bawaan: Mr., Mrs., dan MR. Kamus tidak mendeteksi semua istilah atau mengganti bahasa otomatis. Model Inggris: https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/lessac/medium .
