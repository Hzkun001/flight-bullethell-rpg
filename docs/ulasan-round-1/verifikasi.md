# Verifikasi lokal

Waktu pencatatan: 2026-11-03T18:22:29+08:00.

- Sumber DOCX identik byte per byte dengan berkas reviewer di `docs/`.
- SHA-256 sumber: `fe14b5d4e6d1810a77d3ef4823c290d53ad6d31c381346bc00f1629688662748`.
- Arsip DOCX revisi lolos pemeriksaan ZIP dan dapat dibuka oleh python-docx.
- Empat gambar inline dipertahankan; diagram 1–2 menjadi 2400 × 1300 piksel.
- Tabel fungsional memuat satu baris judul dan 17 baris hasil.
- Tabel benchmark historis tetap memuat lima beban dan nilainya tidak diubah.
- Properti keep_with_next judul dan italic istilah hitbox, graze, benchmark,
  tunneling, game, bullet-hell diperiksa secara programatis di luar referensi.
- Pengujian tambahan: 15 memenuhi kriteria, 2 batasan gerak relatif tercatat.
- Bullet Engine: 15/15 lulus.
- Overworld: 31/31 lulus.
- PHPUnit: 59 tes, 181 assertion, lulus.
- PHPStan: tidak ada error.

Tata letak hasil cetak belum diperiksa karena Word/LibreOffice tidak tersedia.
Tidak ada pengukuran ulang benchmark atau pengujian partisipan baru.
Jumlah penguji awal dikonfirmasi penulis pada 2026-11-04: satu orang
dengan bantuan skrip otomatis. Subbab 2.3 dan tanggapan reviewer diperbarui;
penanda konfirmasi dihapus. Perubahan ini hanya menyangkut dokumen; hasil
tes di atas tetap merupakan hasil eksekusi sebelumnya.

## Pembaruan resolusi Gambar 3–4

- Tangkapan ulang menggunakan Chrome for Testing headless dalam sesi
  agent-browser terpisah, dengan aset aplikasi selesai dimuat.
- Kedua PNG berukuran 2560 × 1920, bukan hasil resize bitmap lama.
- Teks dan bentuk dirender ulang pada konteks kanvas berskala 4×;
  pixel art tetap menggunakan aset asli dengan smoothing dimatikan.
- Kedua gambar diperiksa secara visual: adegan utuh dan tidak ada margin
  halaman browser di luar kanvas. Arena menampilkan 188 proyektil.
- Gambar terpasang pada ukuran 5,4 × 4,05 inci (sekitar 474 ppi).
- Perbandingan arsip membuktikan hanya dua payload gambar DOCX berubah;
  XML dokumen, caption, tabel, relasi, dan format tidak berubah.
- Payload gambar dalam DOCX identik byte per byte dengan kedua PNG baru.
- Naskah sumber reviewer tetap identik dengan salinan aslinya.
- Metadata dan SHA-256 terdapat pada `gambar/metadata-tangkapan.json`.

Tidak ada perubahan kode aplikasi. Tes aplikasi tidak diulang untuk
perubahan gambar dan dokumentasi ini. Tata letak halaman DOCX belum dirender.

## Perbaikan gerak relatif — 2026-11-04

Bagian verifikasi awal di atas merupakan riwayat sebelum perbaikan.
Status terbaru:

- Implementasi: commit `f0aeb1840c50`.
- Empat regresi gerak sejajar horizontal, vertikal, diagonal, dan kontak
  awal saat menjauh terbukti gagal pada implementasi lama.
- Sesudah perbaikan: Bullet Engine 19/19 dan Overworld 31/31 lulus.
- PHPUnit: 59 tes, 181 assertion, lulus; PHPStan tanpa error.
- Pengujian artikel: seluruh 17 hasil aktual sesuai harapan; tidak ada
  pengecualian knownActual. Hasil awal 15/17 tetap disimpan terpisah.
- Rumus koordinat relatif, abstrak, metode, hasil, dan kesimpulan disesuaikan.
- Benchmark historis dipertahankan dan secara eksplisit dibatasi pada
  implementasi sebelum perbaikan. Benchmark tidak diukur ulang.
- Gambar resolusi tinggi, ukuran cetak, dan caption dipertahankan.

Metode tetap mengasumsikan gerak linier per langkah dan tidak memperluas
sapuan relatif ke AABB. Tata letak cetak DOCX belum diperiksa.

## Validasi integrasi browser setelah perbaikan

Pada 2026-11-04, halaman `/game` dijalankan melalui server PHP lokal dan
Chrome for Testing 156 headless. Seluruh 17 skenario lulus melalui
GameMain/BattleEngine/BulletEngine dengan input tombol, serta HP/DP sinkron.
Gerak eksplorasi dan pertempuran beranimasi juga diperiksa; tidak ada
galat JavaScript tercatat. Detail, hash mesin, dan screenshot terdapat
pada `browser/hasil-browser.json` dan `browser/README.md`.
Pengujian satu peramban ini tidak menggantikan uji manusia atau pengukuran
FPS. Paragraf metode ditambahkan tanpa mengubah hasil benchmark historis.

## Pemeriksaan editorial akhir — 2026-11-04

Catatan sebelumnya tentang tata letak yang belum diperiksa merupakan
riwayat. Status terbaru: penyuntingan bahasa dan pemeriksaan visual delapan
halaman selesai. Berkas final: `naskah-revisi.docx` dan `naskah-revisi.pdf`.
Detail pemeriksaan per halaman dan batasnya pada `pemeriksaan-editorial.md`.

Nilai pada Tabel 1 dicocokkan kembali dengan JSON hasil 17 kasus; hanya
penyajian desimal dan pemisah tuple yang diubah. Tabel benchmark historis
identik nilainya. Gambar 3–4 tetap identik byte per byte. Diagram 2 hanya
disunting label dan huruf miring, lalu diekspor ulang dengan ukuran sama.
Tidak ada perubahan aplikasi atau pengukuran baru pada tahap editorial.
