# Draf tanggapan kepada reviewer

Judul: Implementasi Continuous Collision Detection dan Sistem Hitbox Dua Zona
pada Gim Bullet-Hell Berbasis Web

Penulis terdaftar: Akhmad Hafidz Ardianto

Terima kasih atas masukan para reviewer. Revisi berikut mengacu pada subbab
agar tetap dapat ditelusuri setelah penomoran halaman berubah.
**Dokumen ini masih draf:** pemeriksaan tata letak akhir masih perlu
diselesaikan sebelum pengiriman.

## Mitra Bestari A

| Masukan | Tanggapan dan lokasi revisi | Status |
| --- | --- | --- |
| Istilah asing belum dimiringkan, termasuk hitbox, graze, benchmark dalam abstrak. | Istilah asing dimiringkan dalam abstrak, kata kunci, isi, dan tabel DOCX. Data bibliografis dipertahankan. | Diterapkan; pemeriksaan editorial akhir tetap diperlukan. |
| Judul subbab terpisah halaman dari isinya. | Judul dan paragraf kosong di antara judul dan isi diberi pengaturan agar tetap bersama paragraf selanjutnya. | Pengaturan diterapkan; hasil pagination perlu dibuka di Word/LibreOffice. |
| Berapa orang yang terlibat dalam functional testing? | Subbab 2.3 menjelaskan bahwa pengujian melibatkan satu orang penguji yang menjalankan skrip otomatis berbasis assert pada Node.js dan memeriksa hasilnya. Jumlah skenario dan pengulangan eksekusi dibedakan dari jumlah orang yang menguji. | Selesai berdasarkan konfirmasi penulis. |

## Mitra Bestari B

| Masukan | Tanggapan dan lokasi revisi | Status |
| --- | --- | --- |
| Tambahkan kasus sekitar batas inti dan graze. | Subbab 2.3 dan Tabel 1 menambahkan F05–F10: jarak 4,99; 5; 5,01; 15,99; 16; 16,01 piksel. Keenam kasus sesuai kriteria dua ambang. | Selesai. |
| Tambahkan lintasan diagonal. | F11 mengenai inti dan F12 melewati zona graze secara diagonal. Keduanya sesuai kriteria. | Selesai. |
| Tambahkan proyektil yang tidak mengenai pemain. | F10 berada tepat di luar sensor dan F13 melintas pada jarak 30 piksel; tidak ada hit, penurunan HP, graze, atau tambahan DP. | Selesai. |
| Tambahkan perpindahan pemain selama langkah simulasi. | F14–F16 menjalankan satu langkah fisika dengan pemain bergerak. F14 sesuai kriteria, F15 menghasilkan kontak semu, dan F16 melewatkan kontak inti awal. Subbab 3.3 dan kesimpulan menjelaskan dua keterbatasan ini. | Pengujian ditambahkan; keterbatasan algoritma belum diperbaiki dan tidak dinyatakan lulus. |
| Gambar perlu ditingkatkan resolusinya (penilaian P). | Diagram Gambar 1–2 diekspor ulang dari SVG menjadi 2400 × 1300 piksel (sekitar 422 ppi). Gambar 3–4 ditangkap ulang dari renderer aplikasi pada kanvas 2560 × 1920 piksel dan dimasukkan ke DOCX pada lebar 5,4 inci (sekitar 474 ppi), dengan rasio aspek tetap. | Selesai; kedua tangkapan diperiksa secara visual dan payload gambar dalam DOCX diverifikasi. |
| Bantuan penyuntingan bahasa diperlukan (penilaian O). | Abstrak, metode, hasil, pembahasan, dan kesimpulan disunting untuk memperjelas kontribusi, hasil aktual, serta cakupan klaim. | Penyuntingan dilakukan; bukan klaim penyuntingan profesional. |

## Komentar di dalam DOCX

| ID komentar | Tanggapan dan lokasi revisi |
| --- | --- |
| 0 — Hasil fungsional dan kontribusi pada abstrak | Abstrak kini menyebut 15 dari 17 kasus memenuhi kriteria dan dua keterbatasan gerak pemain. Kontribusi dibatasi pada dokumentasi penerapan dua ambang untuk proyektil lingkaran. |
| 1 — Perbedaan terhadap pendekatan terdahulu | Pendahuluan membedakan fokus metode yang dirujuk dan penerapan jarak titik-ke-segmen untuk klasifikasi inti/graze. Tidak ditambahkan klaim kebaruan universal. |
| 2 — Perpindahan pemain | Subbab 2.2 tetap mengungkap bahwa perpindahan relatif belum dihitung; subbab 2.3, 3.1, dan 3.3 kini menyertakan pengujian aktual dan contoh kegagalannya. |
| 3 — Hasil aktual dan harapan | Tabel 1 memuat 17 kasus dengan tuple jumlah tabrakan, HP, graze, DP untuk harapan dan aktual, serta status LULUS atau BATASAN. Semua kondisi awal dan damage dijelaskan. |
| 4 — Batas interpretasi benchmark | Subbab 3.2–3.3, abstrak, dan kesimpulan membatasi angka pada proyektil diam dan lingkungan Node.js historis. Pengujian tahap ulasan tidak digunakan untuk menyimpulkan 60 FPS atau efektivitas umum CCD. |

## Ringkasan verifikasi

Pengujian tahap ulasan: 15 kasus memenuhi kriteria, 2 kasus menunjukkan batasan.
Suite aplikasi yang sudah tersedia: Bullet Engine 15/15 dan Overworld 31/31
lulus pada eksekusi lokal. Data lengkap tersedia pada `hasil-uji.json`.
Tidak dilakukan studi pengguna baru atau pengukuran ulang benchmark.
