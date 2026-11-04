# Ulasan pertama — Jurnal Algoritma

Status: **penyuntingan akhir dan pemeriksaan tata letak selesai; belum dikirim ke OJS**. Folder ini memisahkan pekerjaan
tahap ulasan dari naskah sebelum review. Naskah sumber tidak ditimpa.

## Berkas

- `naskah-dengan-komentar.docx`: salinan persis DOCX reviewer.
- `naskah-revisi.docx`: revisi format, abstrak, metode, tabel hasil,
  pembahasan, dan kesimpulan; menjelaskan keterlibatan satu orang penguji.
- `naskah-revisi.pdf`: hasil render sembilan halaman yang sudah diperiksa.
- `pemeriksaan-editorial.md`: perubahan bahasa dan pemeriksaan tiap halaman.
- `naskah-revisi-teks.md`: salinan teks untuk memudahkan peninjauan;
  format cetak dan huruf miring mengacu pada DOCX.
- `tanggapan-reviewer.md`: tanggapan per butir, termasuk komentar dalam DOCX.
- `komentar-docx.md`: lima komentar internal yang diekstrak dari DOCX sumber.
- `uji-tambahan.js` dan `hasil-uji.json`: 17 kasus setelah perbaikan gerak relatif.
- `hasil-uji-sebelum-perbaikan.json`: hasil awal, disimpan sebagai jejak evaluasi.
- `gambar/`: dua diagram SVG/PNG 2400 × 1300 piksel, serta tangkapan ulang
  arena dan eksplorasi 2560 × 1920 piksel yang sudah dimasukkan ke DOCX.
  Koordinat Gambar 1 disesuaikan dengan F01. Metadata tangkapan mencatat
  sumber aplikasi, metode render, ukuran cetak, dan checksum gambar.

## Hasil pemeriksaan akhir

DOCX dirender dengan LibreOffice 26.8.2.2 dan seluruh sembilan halaman PDF
sudah diperiksa. Judul subbab tetap bersama awal isi, caption bersama gambar,
header tabel diulang saat tabel berlanjut, dan entri referensi tidak terbelah
antarhalaman. Istilah asing, padanan bahasa, singkatan, dan angka diseragamkan.

Nomor edisi, tahun terbit, halaman publikasi, dan DOI contoh pada header
templat dibersihkan. DOI ditandai untuk diisi penerbit; tanggal penerimaan
dan penerbitan tetap menunggu penerbit. Tidak dibuat nomor publikasi baru.
Pemeriksaan ini mencakup bahasa dan tata letak. Audit 20 referensi dilakukan
terpisah dalam validasi lanjutan; tidak diklaim sebagai sertifikasi penyunting
profesional.

Jumlah penguji awal telah dikonfirmasi penulis: **satu orang**, dengan
bantuan skrip otomatis. Banyaknya skenario atau pengulangan skrip tidak
menambah jumlah penguji. Jumlah pengulangan fungsional historis yang pasti
belum dicatat pada paket ini. Benchmark terbaru menggunakan 30 ulangan per
kombinasi beban dan jumlah proyektil; angka ini bukan jumlah penguji atau
ulangan pengujian fungsional historis.

## Gambar 3–4: selesai

Kedua adegan ditangkap ulang melalui renderer aplikasi dengan kanvas
2560 × 1920 piksel dan transformasi konteks 4×. Pada ukuran cetak tetap
5,4 × 4,05 inci, resolusi efektifnya sekitar 474 ppi. Teks dan geometri
digambar ulang; sprite tetap mengikuti aset pixel art aplikasi.
Adegan disiapkan lewat halaman capture dan API mesin yang sudah tersedia.
Gambar merupakan ilustrasi aplikasi, bukan pengukuran kinerja atau hasil
pengujian fungsional. Pemeriksaan visual kedua PNG dan kesesuaian payload
gambar di dalam DOCX sudah dilakukan. Gambar dan caption juga sudah
diperiksa pada PDF final.

## Validasi pada game

Pemeriksaan browser sesudah perbaikan sudah dilakukan pada halaman `/game`.
Seluruh 17 skenario lulus melalui alur permainan dan mesin pertempuran;
gerak eksplorasi serta pola pertempuran berjalan juga diperiksa.
Lihat [laporan dan batas pemeriksaan browser](browser/README.md).

## Bukti pengujian

Jalankan dari root repositori:

```bash
node docs/ulasan-round-1/uji-tambahan.js
node tests/test-bullet-engine.js
node tests/test-overworld-engine.js
```

Keluaran pengujian tambahan mencatat commit aplikasi, runtime, waktu eksekusi,
koordinat, hasil harapan, dan hasil aktual. Matriks nilai adalah
`[jumlah tabrakan, HP akhir, jumlah graze, DP akhir]`; HP awal 20, DP awal 0.
Semua proyektil putih, radius 2, damage 4. Terdapat 17 kasus: seluruhnya lulus setelah perbaikan gerak relatif
pada commit `f0aeb1840c50`. Skrip memeriksa hasil aktual terhadap harapan tanpa
pengecualian untuk kegagalan yang sebelumnya diketahui. Hasil awal (15 lulus,
2 batasan) disimpan pada `hasil-uji-sebelum-perbaikan.json` sebagai data historis.

F15 kini mempertahankan jarak relatif 6 piksel dan menghasilkan graze,
bukan hit. F16 kini mendeteksi kontak inti pada awal interval meskipun pemain
kemudian menjauh. F14–F16 memakai `stepPhysics` dengan gerak kanan bawaan
3,2 piksel per langkah. Empat regresi dalam suite aplikasi meliputi gerak
sejajar horizontal, vertikal, diagonal, dan kontak awal saat menjauh; keempatnya
gagal sebelum perbaikan dan lulus sesudahnya. Suite Bullet Engine menjadi
19/19 dan Overworld tetap 31/31, disertai PHPUnit 59 tes dan PHPStan lulus.

Perbaikan membentuk segmen relatif dari selisih posisi proyektil dan pemain
pada awal serta akhir interval yang sama, lalu mengukur jaraknya ke titik asal.
Gerak diaproksimasi linier per langkah. Pemeriksaan AABB tetap memakai posisi
akhir; lintasan melengkung belum diuji secara eksak. Jumlah kasus yang lulus
bukan bukti ketahanan terhadap seluruh variasi permainan.

## Validasi lanjutan — 4 November 2026

- **Benchmark ulang selesai:** tiga jenis beban, lima jumlah proyektil,
  30 ulangan per kombinasi. Tabel 2 memakai hasil implementasi baru;
  tabel lama disimpan terpisah sebagai `validasi-lanjutan/benchmark-historis.json`.
- **Lintas mesin peramban selesai:** Chromium, Firefox, dan WebKit pada
  enam viewport; 306 eksekusi dari 17 skenario yang sama, seluruhnya lulus.
- **Cakupan perangkat ditetapkan pada satu komputer Linux oleh penulis.**
  Tidak ada pekerjaan perangkat kedua yang tertunda. Emulasi tidak dihitung
  sebagai Android/iOS nyata; hasil tidak digeneralisasi ke perangkat lain.
- **Audit 20 referensi selesai** untuk keberadaan, metadata dan relevansi
  sitiran. Koreksi disinkronkan ke naskah, BibTeX dan RIS. Empat varian
  ejaan/urutan penulis dicatat; pembatasan akses sumber dilaporkan.

Lihat [ringkasan dan bukti validasi lanjutan](validasi-lanjutan/README.md).
Tidak ada klaim FPS, studi pengguna baru, atau replikasi seluruh makalah.
