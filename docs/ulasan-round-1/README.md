# Ulasan pertama — Jurnal Algoritma

Status: **DRAF, belum siap dikirim ke OJS**. Folder ini memisahkan pekerjaan
tahap ulasan dari naskah sebelum review. Naskah sumber tidak ditimpa.

## Berkas

- `naskah-dengan-komentar.docx`: salinan persis DOCX reviewer.
- `naskah-revisi-DRAF.docx`: revisi format, abstrak, metode, tabel hasil,
  pembahasan, dan kesimpulan; menjelaskan keterlibatan satu orang penguji.
- `naskah-revisi-teks.md`: salinan teks untuk memudahkan peninjauan;
  format cetak dan huruf miring mengacu pada DOCX.
- `tanggapan-reviewer.md`: tanggapan per butir, termasuk komentar dalam DOCX.
- `komentar-docx.md`: lima komentar internal yang diekstrak dari DOCX sumber.
- `uji-tambahan.js` dan `hasil-uji.json`: pengujian tahap ulasan dan hasil aktual.
- `gambar/`: dua diagram SVG/PNG 2400 × 1300 piksel, serta tangkapan ulang
  arena dan eksplorasi 2560 × 1920 piksel yang sudah dimasukkan ke DOCX.
  Koordinat Gambar 1 disesuaikan dengan F01. Metadata tangkapan mencatat
  sumber aplikasi, metode render, ukuran cetak, dan checksum gambar.

## Yang harus diselesaikan sebelum pengiriman

1. Buka DOCX di Word/LibreOffice untuk memeriksa pemenggalan halaman, tabel
   panjang, persamaan, dan keterbacaan gambar. `keep_with_next` telah
   diterapkan pada judul dan paragraf kosong di antara judul dan isi,
   tetapi tata letak cetak belum diverifikasi secara visual.
2. Finalkan tanggapan reviewer setelah pemeriksaan di atas. Dua kasus gerak
   relatif masih tidak memenuhi kriteria dan harus tetap dilaporkan.

Jumlah penguji awal telah dikonfirmasi penulis: **satu orang**, dengan
bantuan skrip otomatis. Banyaknya skenario atau pengulangan skrip tidak
menambah jumlah penguji. Jumlah pengulangan fungsional historis yang pasti
belum dicatat pada paket ini; angka 15 ulangan dalam benchmark merujuk
pengukuran kinerja, bukan jumlah penguji atau ulangan pengujian fungsional.

## Gambar 3–4: selesai

Kedua adegan ditangkap ulang melalui renderer aplikasi dengan kanvas
2560 × 1920 piksel dan transformasi konteks 4×. Pada ukuran cetak tetap
5,4 × 4,05 inci, resolusi efektifnya sekitar 474 ppi. Teks dan geometri
digambar ulang; sprite tetap mengikuti aset pixel art aplikasi.
Adegan disiapkan lewat halaman capture dan API mesin yang sudah tersedia.
Gambar merupakan ilustrasi aplikasi, bukan pengukuran kinerja atau hasil
pengujian fungsional. Pemeriksaan visual kedua PNG dan kesesuaian payload
gambar di dalam DOCX sudah dilakukan; tata letak halaman DOCX belum.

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
Semua proyektil putih, radius 2, damage 4. Terdapat 17 kasus: 15 lulus dan
2 berstatus `BATASAN` terhadap kriteria kontak geometris selama interval.
Skrip keluar sukses bila hasil lulus dan dua keterbatasan yang didokumentasikan
sesuai observasi; ini **bukan** bukti bahwa 17 kasus memenuhi kriteria fisika.

F15 mempertahankan jarak relatif 6 piksel tetapi mesin menghasilkan hit.
F16 menyentuh inti pada awal interval tetapi mesin hanya menghasilkan graze.
F14–F16 memakai `stepPhysics` dengan gerak kanan bawaan 3,2 piksel per langkah.
Pengujian ini mendokumentasikan implementasi saat ini; algoritma aplikasi
tidak diubah. Tidak ada klaim uji pengguna atau uji ketahanan menyeluruh.

Angka benchmark tetap berasal dari naskah awal. Benchmark tidak diukur ulang;
hasil tambahan tahap ulasan tidak boleh disebut pengukuran historis tersebut.
