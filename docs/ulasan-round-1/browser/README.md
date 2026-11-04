# Validasi pada halaman game — 2026-11-04

Validasi ini memakai halaman `/game` dari server PHP lokal, Chrome for Testing
156 headless, sesi agent-browser terpisah, dan kode aplikasi pada commit
`a2709ed`. SHA-256 berkas mesin yang dimuat browser cocok dengan berkas lokal.
Tidak memakai halaman capture, mock mesin, atau backend palsu.

## Hasil

- Layar judul dibuka dengan tombol Z; dialog pembuka diselesaikan sebelum
  menguji gerak pemain. Gerak eksplorasi melalui kejadian tombol kanan
  memindahkan x dari 160 ke sekitar 186 pada loop animasi yang berjalan.
- Seluruh 17 skenario artikel dijalankan sebagai adegan terkontrol pada
  instance mesin pertempuran yang dipakai game, melalui:
  `GameMain.update → BattleEngine.update → BulletEngine.update → stepPhysics`.
- Semua 17 tuple hasil sama dengan harapan; HP dan DP pada BattleEngine
  sinkron dengan BulletEngine. Tidak memanggil fungsi jarak secara terpisah.
- F15: HP 20, hit 0, graze 1, DP 2,5.
- F16: HP 16, hit 1, graze 0, DP 0.
- Pola pertempuran `pattern_ignis_overdrive` juga berjalan dengan
  requestAnimationFrame dan input tombol: pemain bergerak dari x=300 ke
  sekitar 357,6; pengamatan akhir mencatat 108 tick pola dan 161 proyektil.
- Tidak ada galat JavaScript yang tercatat oleh browser pada sesi pemeriksaan.
- Tiga screenshot diperiksa visual; canvas tidak kosong, HP dan indikator
  terlihat. Tampilan DP menggunakan persen bulat, sedangkan laporan JSON
  menyimpan nilai internal lengkap (misalnya 2,5).

`hasil-browser.json` memuat hasil, versi browser, hash mesin dan screenshot.
Bukti ini menambah validasi integrasi untuk kasus yang sama; bukan 17 kasus
baru, studi pengguna baru, pengukuran FPS, atau validasi semua perangkat.

## Mengulang pemeriksaan

1. Jalankan aplikasi lokal dengan server PHP pada alamat loopback dan port
   kosong. Pakai sesi agent-browser baru dengan Chrome for Testing headless.
2. Buka `/game`, mulai permainan dengan Z, selesaikan dialog pembuka sampai
   eksplorasi aktif, lalu jalankan:

   ```bash
   agent-browser --session flight-review-validasi eval --stdin < docs/ulasan-round-1/browser/uji-browser.js
   ```

3. Skrip menghentikan animasi setelah uji gerak untuk menjalankan satu langkah
   terkontrol per kasus. Posisi awal, proyektil putih, HP 20, DP 0, dan arena
   disiapkan lewat instance mesin nyata; tidak mengubah kode aplikasi.
4. Untuk bukti visual kasus spesifik, jalankan
   `runArticleBrowserCase("F15")` atau `runArticleBrowserCase("F16")` melalui
   `agent-browser eval`, lalu screenshot elemen `#game-canvas`.
5. Jalankan `uji-pertempuran-berjalan.js` dengan `eval --stdin` untuk uji loop
   animasi pada pola bawaan. Ambil `articleBrowserReport` untuk laporan gabungan.
6. Periksa `agent-browser errors`, lalu tutup sesi dan server milik tugas.

Angka waktu dan jumlah proyektil pada pertempuran berjalan dapat berbeda
antarulangan. Skrip memeriksa gerak, keadaan pertempuran, kemajuan tick, dan
keberadaan proyektil, bukan persamaan durasi atau kapasitas tetap.

## Batas pemeriksaan

Satu browser di Linux. Skenario artikel diposisikan secara terkontrol dan
melangkah melalui alur game, bukan dimainkan seluruhnya oleh manusia.
Pengamatan pertempuran berjalan hanya pemeriksaan singkat, bukan pengujian
seluruh permainan sampai tamat atau jaminan bebas bug. Asumsi CCD tetap gerak
linier per langkah, dengan pemeriksaan AABB terpisah.
