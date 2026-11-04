# Pemeriksaan bahasa, data dan tata letak terkini

Selesai pada 4 November 2026. Acuan: `naskah-revisi.docx` dan
`naskah-revisi.pdf`. PDF **sembilan halaman A4** dirender langsung dari DOCX
menggunakan LibreOffice 26.8.2.2 dengan profil sementara terpisah. Seluruh
halaman hasil render diperiksa setelah integrasi hasil validasi terbaru.

## Pemeriksaan halaman

| Halaman | Hasil pemeriksaan |
| --- | --- |
| 1 | Judul, abstrak baru, kata kunci dan pendahuluan terbaca; judul pendahuluan bersama isinya. Istilah asing miring, angka benchmark dan batas satu komputer tercantum. |
| 2 | Pertanyaan penelitian, metode 2.1–2.2 serta tiga rumus relatif utuh; judul bersama awal isi. |
| 3 | Diagram 1–2 dan caption utuh; subbab 2.3 diikuti isi tentang satu penguji dan kondisi kasus. |
| 4 | Metode browser dan protokol benchmark baru terbaca; lingkungan dan JIT dijelaskan; bagian 3/3.1 bersama isi. |
| 5 | Seluruh 17 kasus Tabel 1 dan 15 baris benchmark Tabel 2 terbaca, tanpa pemotongan baris; kedua caption bersama tabel. |
| 6 | Interpretasi benchmark, pembahasan gerak relatif dan batas penelitian terbaca; judul 3.3 bersama isi. |
| 7 | Gambar 3–4 dan caption utuh, tidak menimpa footer. |
| 8 | Kesimpulan dan referensi 1–14 terbaca; setiap entri referensi tetap utuh. |
| 9 | Referensi 15–20 dan URL terbaca dalam margin. |

## Bahasa dan penyajian

- Istilah asing dimiringkan pada judul, abstrak, isi, tabel dan diagram.
  GDLC dijabarkan pada pendahuluan dan JIT pada metode pengukuran.
- Desimal memakai koma; tuple memakai titik koma. Nama jurnal/buku miring.
- Satu penguji dibedakan dari jumlah kasus, konfigurasi, dan ulangan.
- Header memakai nama penulis dari sumber dan “Jurnal Algoritma | Naskah
  revisi”. Data edisi/DOI contoh dibersihkan; DOI dan tanggal penerbitan
  menunggu penerbit. Tidak dibuat data penugasan edisi baru.
- Properti judul/caption tetap bersama isi/objek, baris tabel tidak dipecah,
  header tabel berulang, dan entri referensi tidak terbelah.
- Komentar dan perubahan terlacak tidak tersisa pada naskah revisi.
  Berkas reviewer asli dan salinannya tetap identik byte per byte.

## Data dan artefak

- Tabel 1 tetap sesuai `hasil-uji.json`: seluruh 17 tuple harapan dan aktual.
- Tabel 2 sesuai 15 hasil pada `validasi-lanjutan/hasil-benchmark.json`;
  median serta min–maks dibulatkan enam desimal. Tabel historis diarsipkan
  terpisah dan tidak dicampurkan ke pengukuran baru.
- Seluruh 20 entri sesuai manifest referensi terverifikasi; BibTeX dan RIS
  diperbarui. Audit lengkap beserta empat varian nama/urutan penulis dan
  pembatasan akses ada di `validasi-lanjutan/audit-referensi.md`.
- Empat gambar dipertahankan; payload identik dengan versi sebelum
  validasi lanjutan. Gambar 3–4 tetap identik dengan PNG resolusi tinggi.
- Font PDF tertanam; LibreOffice Linux memakai pengganti font lokal,
  termasuk Liberation Serif/Sans. PDF merupakan acuan render yang diperiksa.

SHA-256 DOCX: `db07685db8c3c21984e005f61fd25eef5f5ccb980fe9d9e74fb29d2e9ff5d90c`

SHA-256 PDF: `bfed3a04186d0cc17bd046678d021cf58ae37a9346be81fb0c281f4a825ee68d`

## Batas pemeriksaan

Tampilan DOCX di Microsoft Word belum diperiksa dan dapat berbeda menurut
versi serta font. Pemeriksaan ini bukan sertifikasi penyunting profesional.
Audit referensi tidak berarti semua PDF dapat diakses atau eksperimennya
direplikasi. Pengujian perangkat fisik tambahan, sentuhan nyata, Safari iOS
serta performa GPU/FPS belum dilakukan. Semua konfigurasi browser memakai
satu komputer Linux; emulasi tidak dinyatakan sebagai perangkat fisik lain.
