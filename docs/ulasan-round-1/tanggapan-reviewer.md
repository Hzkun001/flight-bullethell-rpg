# Tanggapan kepada reviewer

Judul: Implementasi Continuous Collision Detection dan Sistem Hitbox Dua Zona
pada Gim Bullet-Hell Berbasis Web

Penulis terdaftar: Akhmad Hafidz Ardianto

Terima kasih atas masukan para reviewer. Revisi berikut mengacu pada subbab
agar tetap dapat ditelusuri setelah penomoran halaman berubah.
Penyuntingan bahasa dan pemeriksaan visual seluruh sembilan halaman PDF
telah diselesaikan pada 4 November 2026. Naskah revisi tersedia dalam
format DOCX dan PDF.

## Mitra Bestari A

| Masukan | Tanggapan dan lokasi revisi | Status |
| --- | --- | --- |
| Istilah asing belum dimiringkan, termasuk hitbox, graze, benchmark dalam abstrak. | Istilah asing dimiringkan dalam abstrak, kata kunci, isi, dan tabel DOCX. Data bibliografis dipertahankan. | Selesai; istilah diperiksa pada teks dan diagram serta PDF final. |
| Judul subbab terpisah halaman dari isinya. | Judul dan paragraf kosong di antara judul dan isi diberi pengaturan agar tetap bersama paragraf selanjutnya. | Selesai; setiap judul diperiksa bersama awal isinya pada PDF final. |
| Berapa orang yang terlibat dalam functional testing? | Subbab 2.3 menjelaskan bahwa pengujian melibatkan satu orang penguji yang menjalankan skrip otomatis berbasis assert pada Node.js dan memeriksa hasilnya. Jumlah skenario dan pengulangan eksekusi dibedakan dari jumlah orang yang menguji. | Selesai berdasarkan konfirmasi penulis. |

## Mitra Bestari B

| Masukan | Tanggapan dan lokasi revisi | Status |
| --- | --- | --- |
| Tambahkan kasus sekitar batas inti dan graze. | Subbab 2.3 dan Tabel 1 menambahkan F05–F10: jarak 4,99; 5; 5,01; 15,99; 16; 16,01 piksel. Keenam kasus sesuai kriteria dua ambang. | Selesai. |
| Tambahkan lintasan diagonal. | F11 mengenai inti dan F12 melewati zona graze secara diagonal. Keduanya sesuai kriteria. | Selesai. |
| Tambahkan proyektil yang tidak mengenai pemain. | F10 berada tepat di luar sensor dan F13 melintas pada jarak 30 piksel; tidak ada hit, penurunan HP, graze, atau tambahan DP. | Selesai. |
| Tambahkan perpindahan pemain selama langkah simulasi. | F14–F16 menjalankan satu langkah fisika dengan pemain bergerak. Pemeriksaan kini menggunakan segmen relatif dari posisi awal dan akhir kedua objek. Setelah perbaikan, F15 menghasilkan graze yang benar dan F16 mendeteksi kontak inti awal. Rumus pada 2.2, hasil pada 3.1, serta pembahasan dan kesimpulan diperbarui. | Selesai; seluruh 17 kasus lulus setelah perbaikan. Validasi terbatas pada gerak linear per langkah dan kasus yang diuji. |
| Gambar perlu ditingkatkan resolusinya (penilaian P). | Diagram Gambar 1–2 diekspor ulang dari SVG menjadi 2400 × 1300 piksel (sekitar 422 ppi). Gambar 3–4 ditangkap ulang dari renderer aplikasi pada kanvas 2560 × 1920 piksel dan dimasukkan ke DOCX pada lebar 5,4 inci (sekitar 474 ppi), dengan rasio aspek tetap. | Selesai; kedua tangkapan diperiksa secara visual dan payload gambar dalam DOCX diverifikasi. |
| Bantuan penyuntingan bahasa diperlukan (penilaian O). | Abstrak, metode, hasil, pembahasan, dan kesimpulan disunting untuk memperjelas kontribusi, hasil aktual, serta cakupan klaim. | Selesai; konsistensi istilah, singkatan, desimal, kalimat, dan tata letak diperiksa. Tidak diklaim sebagai sertifikasi penyunting profesional. |

## Komentar di dalam DOCX

| ID komentar | Tanggapan dan lokasi revisi |
| --- | --- |
| 0 — Hasil fungsional dan kontribusi pada abstrak | Abstrak kini menyebut seluruh 17 kasus memenuhi kriteria setelah perbaikan gerak relatif, serta asumsi gerak linear per langkah. Kontribusi dibatasi pada dokumentasi penerapan dua ambang untuk proyektil lingkaran. |
| 1 — Perbedaan terhadap pendekatan terdahulu | Pendahuluan membedakan fokus metode yang dirujuk dan penerapan jarak titik-ke-segmen untuk klasifikasi inti/graze. Tidak ditambahkan klaim kebaruan universal. |
| 2 — Perpindahan pemain | Subbab 2.2 kini mendefinisikan segmen relatif A=B₀−P₀ dan B=B₁−P₁. Subbab 2.3, 3.1, dan 3.3 menyajikan pengujian ulang, hasil perbaikan, serta batas asumsi linier dan pengecualian AABB. |
| 3 — Hasil aktual dan harapan | Tabel 1 memuat 17 kasus dengan tuple jumlah tabrakan, HP, graze, DP untuk harapan dan aktual, serta status LULUS untuk seluruh kasus setelah perbaikan. Hasil awal yang memuat dua batasan tetap diarsipkan terpisah. Semua kondisi awal dan damage dijelaskan. |
| 4 — Batas interpretasi benchmark | Subbab 2.3–2.4 dan 3.2–3.3 menjelaskan pengukuran ulang setelah perbaikan: tiga beban, 20–500 proyektil, 300 pemanasan, 30 ulangan × 1.200 pembaruan. Tabel 2, abstrak dan kesimpulan memakai hasil baru. Data historis dipisahkan; waktu pembaruan tidak dipakai untuk menyimpulkan 60 FPS atau efektivitas umum CCD. |

## Ringkasan verifikasi

Pengujian ulang tahap ulasan: 17 dari 17 kasus memenuhi kriteria.
Empat tes regresi gagal sebelum perbaikan dan lulus sesudahnya.
Suite aplikasi: Bullet Engine 19/19, Overworld 31/31, PHPUnit 59 tes
(181 assertion), serta PHPStan lulus. Data terbaru tersedia pada
`hasil-uji.json`; hasil awal disimpan pada `hasil-uji-sebelum-perbaikan.json`.
Tidak dilakukan studi pengguna baru. Benchmark telah diukur ulang setelah
perbaikan dan menggantikan angka historis dalam naskah.

Validasi integrasi pada halaman `/game` diperluas ke Chromium 156,
Firefox 157.0 dan WebKit 27.2, masing-masing enam viewport. Semua 306 eksekusi
(17 skenario yang sama × 18 konfigurasi) memenuhi kriteria, tanpa galat
JavaScript tercatat. HP/DP, gerak, kontrol virtual sintetis, kanvas, dan pola
Overdrive juga diperiksa. Ini tetap satu komputer fisik dan satu penguji;
perangkat fisik tambahan, Safari iOS dan gestur sentuh nyata belum diuji.
Bukti serta prosedur pada `validasi-lanjutan/lintas-browser.md`.

Seluruh 20 referensi diaudit terhadap sumber primer yang tersedia. Nama
penulis, tahun, halaman/nomor artikel dan judul dokumen dikoreksi secara
konsisten pada naskah, BibTeX dan RIS. Perbedaan PDF dan metadata pada
referensi 6, 7, 11 dan 16 dicatat. Audit metadata dan relevansi tidak berarti
semua artikel direplikasi atau seluruh PDF dapat diakses. Rincian per
referensi pada `validasi-lanjutan/audit-referensi.md`.
