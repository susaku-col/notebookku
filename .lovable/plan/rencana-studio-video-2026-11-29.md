# Rencana: Studio Video

## Hasil yang dibuat
- Tambahkan tahap **Studio Video** setelah **Ekspor**, sambil mempertahankan lima tahap dan ekspor PDF yang ada.
- Pengguna dapat memasangkan berkas video miliknya ke adegan, melihat pratinjau sesuai rasio proyek, meninjau urutan klip, dan memutar narasi bersama video.
- Sediakan unduhan video WebM dari peramban. MP4 dan pembuatan video AI Higgsfield tetap dinyatakan belum tersedia sampai jalur render dan kredensial penyedia siap.

## Langkah
1. Tambahkan metadata video per adegan ke data proyek dan validasi unggahan video.
2. Sediakan penyimpanan video privat dengan akses berdasarkan pemilik, serta bersihkan berkas saat klip atau proyek dihapus.
3. Bangun tahap video dengan pemutar, daftar/timeline adegan, pemilihan klip, dan kendali putar.
4. Rakit adegan, teks layar, dan narasi menjadi WebM di peramban; tampilkan kemajuan, kegagalan, dan unduhan.
5. Uji batas unggahan, penyimpanan data video, alur render, serta tampilan desktop dan ponsel.

## Rincian teknis
- Pertahankan satu rute TanStack dan gunakan penyimpanan proyek privat yang sudah ada.
- Jangan memasukkan Electron, SQLite lokal, FFmpeg native, atau biner Whisper Windows dari arsip ke runtime web.
- Gunakan API media peramban untuk pratinjau dan WebM; keluaran MP4 serta generasi AI tetap tercatat sebagai pekerjaan terpisah yang membutuhkan runtime/provider kompatibel.