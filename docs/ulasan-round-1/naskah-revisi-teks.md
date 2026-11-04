# Salinan teks naskah revisi

Format cetak dan huruf miring mengacu pada DOCX/PDF.

Implementasi Continuous Collision Detection dan Sistem Hitbox Dua Zona pada Gim Bullet-Hell Berbasis Web

Info Artikel |  | ABSTRAK
Dikirim: 30 September 2026<br>Diterima: <br>Diterbitkan:  |  | Pada simulasi diskret, proyektil dapat melintasi hitbox pemain sebelum posisi berikutnya diperiksa (tunneling). Penelitian ini mendokumentasikan penerapan continuous collision detection (CCD) berbasis jarak titik-ke-segmen dalam koordinat relatif pemain dan proyektil lingkaran pada gim bullet-hell berbasis web. Radius proyektil diperhitungkan pada ambang hitbox inti dan sensor graze. Gerak diaproksimasi sebagai linear di antara posisi awal dan akhir setiap langkah. Setelah perbaikan gerak relatif, seluruh 17 kasus deterministik memenuhi kriteria, meliputi sapuan 60 piksel, kontak inti dan graze, segmen nol, batas kedua zona, lintasan diagonal, lintasan meleset, perpindahan pemain, dan pencegahan graze berulang. Pemeriksaan relatif mengatasi kontak semu pada gerak sejajar dan kontak awal yang terlewat ketika pemain menjauh pada kasus uji. Benchmark historis sebelum perbaikan pada 20–500 proyektil diam menggunakan 30 pembaruan pemanasan dan 15 ulangan, masing-masing 120 pembaruan. Pada Node.js 24.21.0, Linux 7.2.7-arch1-1 x86-64, dan Intel Core i3-1005G1 1,20 GHz, median untuk 500 proyektil adalah 0,0186 ms per pembaruan (rentang 0,0116–0,0491 ms). Angka ini bukan pengukuran kinerja implementasi baru dan tidak mengukur perenderan peramban. Kontribusi penelitian berupa dokumentasi implementasi dua ambang kontak, pengujian, dan batas validasinya.
Kata kunci:<br>Bullet-hell;<br>Continuous collision detection;<br>Gim web;<br>Graze;<br>Hitbox. |  | Pada simulasi diskret, proyektil dapat melintasi hitbox pemain sebelum posisi berikutnya diperiksa (tunneling). Penelitian ini mendokumentasikan penerapan continuous collision detection (CCD) berbasis jarak titik-ke-segmen dalam koordinat relatif pemain dan proyektil lingkaran pada gim bullet-hell berbasis web. Radius proyektil diperhitungkan pada ambang hitbox inti dan sensor graze. Gerak diaproksimasi sebagai linear di antara posisi awal dan akhir setiap langkah. Setelah perbaikan gerak relatif, seluruh 17 kasus deterministik memenuhi kriteria, meliputi sapuan 60 piksel, kontak inti dan graze, segmen nol, batas kedua zona, lintasan diagonal, lintasan meleset, perpindahan pemain, dan pencegahan graze berulang. Pemeriksaan relatif mengatasi kontak semu pada gerak sejajar dan kontak awal yang terlewat ketika pemain menjauh pada kasus uji. Benchmark historis sebelum perbaikan pada 20–500 proyektil diam menggunakan 30 pembaruan pemanasan dan 15 ulangan, masing-masing 120 pembaruan. Pada Node.js 24.21.0, Linux 7.2.7-arch1-1 x86-64, dan Intel Core i3-1005G1 1,20 GHz, median untuk 500 proyektil adalah 0,0186 ms per pembaruan (rentang 0,0116–0,0491 ms). Angka ini bukan pengukuran kinerja implementasi baru dan tidak mengukur perenderan peramban. Kontribusi penelitian berupa dokumentasi implementasi dua ambang kontak, pengujian, dan batas validasinya.

1. PENDAHULUAN

Pada simulasi gim dua dimensi, interaksi objek sering ditentukan dengan memeriksa apakah bentuk atau batasnya saling tumpang tindih [1]. Pemeriksaan itu hanya memberi informasi pada posisi yang sedang diperiksa. Jika proyektil bergerak melampaui ukuran hitbox di antara dua langkah simulasi, lintasannya bisa melewati pemain tanpa kedua posisi ujung menunjukkan tumpang tindih. Kejadian ini disebut tunneling dan menjadi perhatian saat permainan memakai proyektil kecil dengan kecepatan tinggi [2], [3], [4], [5].

CCD memeriksa gerak selama interval simulasi sehingga evaluasi tidak terbatas pada posisi akhir. Pendekatan yang dirujuk mencakup swept-volume signed distance field, pengujian paritas akar eksak, dan sumbu pemisah dinamis [2], [3], [4]. Implementasi penelitian ini dibatasi pada proyektil lingkaran dan pemain berbentuk lingkaran dengan gerak linear di antara posisi awal dan akhir setiap langkah. Pada tahap revisi, jarak titik-ke-segmen dihitung dalam koordinat relatif kedua objek untuk mengklasifikasikan kontak inti dan graze tanpa pustaka fisika eksternal. Kontribusinya berupa dokumentasi penerapan dan pengujian dua ambang kontak pada mesin gim web, bukan algoritma umum untuk semua bentuk objek atau lintasan melengkung.

Publikasi tentang collision detection dalam gim menerapkannya pada mekanik dan konteks permainan yang beragam [6], [7], [8], [9], [10], [11], [12]. Rujukan lain membahas pengembangan gim melalui Game Development Life Cycle (GDLC), termasuk gim edukasi dan permainan peran [13], [14], [15], [16]; satu studi berfokus pada perancangan aim trainer [17]. Naskah ini memusatkan kajian pada lintasan proyektil terhadap dua zona di sekitar posisi pemain. Zona inti menjalankan respons kontak sesuai tipe proyektil, sementara zona luar mencatat graze paling banyak satu kali per proyektil.

Pertanyaan penelitian yang dijawab ialah apakah pemeriksaan segmen mendeteksi lintasan uji yang melintasi pemain, apakah dua ambang hitbox mengklasifikasikan kontak inti dan graze sesuai kriteria, serta berapa waktu pembaruan mesin pada benchmark lokal dengan proyektil diam. Sumbangan praktis penelitian ini berupa dokumentasi implementasi jarak titik-ke-segmen, pengujian kasus terpilih, dan pelaporan batas benchmark. Hasilnya tidak mengukur kinerja lintasan bergerak atau membuktikan kestabilan 60 bingkai per detik (FPS) di peramban.

2. METODE PENELITIAN

2.1 Rancangan sistem

Objek yang dikaji adalah pembaruan mesin proyektil pada gim web berbasis JavaScript melalui implementasi dan pengujian perangkat lunak. Waktu simulasi dikelola dengan akumulator dan langkah fisika tetap Δt = 1/60 detik [18]. Pada awal setiap langkah, posisi pemain dan proyektil dicatat. Setelah keduanya diperbarui, pemeriksaan tabrakan menggunakan posisi awal dan akhir dari interval yang sama. Gerak dalam interval diaproksimasi sebagai translasi linear.

2.2 Perhitungan jarak lintasan proyektil

Misalkan posisi proyektil pada awal dan akhir langkah adalah B₀=(x₀,y₀) dan B₁=(x₁,y₁), sedangkan posisi pemain adalah P₀ dan P₁. Ujung segmen relatif ditentukan sebagai A=B₀−P₀ dan B=B₁−P₁. Pemain kemudian direpresentasikan oleh titik asal O=(0,0). Vektor perpindahan relatif adalah:

v = B − A = (B₁ − B₀) − (P₁ − P₀)    (1)

Proyeksi parametrik titik asal O pada garis yang melalui A dan B dihitung sebagai:

t = −(A · v) / (v · v)    (2)

Nilai proyeksi dibatasi ke interval segmen, t̂ = max(0,min(1,t)). Titik terdekat adalah C=A+t̂v, sehingga jarak minimum relatif menjadi:

d = |C| = √(cₓ² + cᵧ²)    (3)

Ketika A=B, penyebut Persamaan (2) bernilai nol; kode langsung menghitung d=|A|. Kondisi ini mencakup dua objek diam atau dua objek dengan perpindahan yang sama. Pada proyektil lingkaran berjari-jari rb, kontak inti dicatat bila d ≤ rc + rb, dengan radius inti rc=3 piksel. Graze dicatat bila rc + rb < d ≤ rg + rb, radius sensor rg=14 piksel, dan proyektil belum pernah memberikan graze. Kontak pada awal interval termasuk dalam pemeriksaan karena t̂ dapat bernilai nol. Objek balok dan penghalang tetap diperiksa memakai jarak terhadap kotak pembatas sejajar sumbu (axis-aligned bounding box, AABB) pada posisi akhir; pemeriksaan relatif dalam penelitian ini dibatasi pada proyektil lingkaran. Lintasan melengkung di dalam satu langkah tidak dihitung secara eksak.

Skema lintasan uji CCD dengan perpindahan sapuan 60 piksel ditunjukkan pada Gambar 1. Batas pusat proyektil untuk kontak inti dan graze, termasuk radius proyektil 2 piksel, ditunjukkan pada Gambar 2.

Gambar 1. Lintasan uji dari (305; 250) ke (365; 250) melewati pusat pemain (320; 250); kedua ujung berada di luar batas kontak inti 5 piksel.

Gambar 2. Batas pusat proyektil untuk kontak inti dan graze setelah radius proyektil diperhitungkan; contoh d = 10 piksel berada pada zona graze.

2.3 Skenario pengujian

Pengujian fungsional melibatkan satu orang penguji yang menjalankan skrip otomatis berbasis modul assert pada Node.js dan memeriksa hasilnya. Jumlah skenario dan pengulangan eksekusi dibedakan dari jumlah penguji. Pada tahap ulasan, pengujian diperluas menjadi 17 kasus deterministik terhadap BulletEngine. Empat kasus dasar mencakup sapuan horizontal 60 piksel, graze pada jarak 10 piksel, kontak inti pada jarak 2 piksel, dan segmen nol di pusat pemain. Seluruh kasus menggunakan poin kesehatan (health points, HP) awal 20, poin determinasi (determination points, DP) awal 0, radius inti 3 piksel, radius graze 14 piksel, radius proyektil 2 piksel, serta proyektil putih dengan pengurangan HP sebesar 4 saat kontak inti. Sapuan 60 piksel dibentuk langsung dari (305; 250) ke (365; 250) dalam satu pembaruan.

Kasus tambahan memeriksa jarak pada kedua sisi ambang kontak dengan selisih 0,01 piksel, lintasan diagonal, lintasan meleset, gerak pemain dalam satu langkah 1/60 detik, serta graze berulang. Untuk pemain bergerak, kriteria kontak didasarkan pada jarak relatif selama interval, termasuk kontak pada awal interval. Hasil aktual diperiksa melalui jumlah tabrakan, HP, jumlah graze, dan DP. Dua ketidaksesuaian pada evaluasi awal tahap ulasan diperbaiki dengan pemeriksaan relatif, kemudian seluruh 17 kasus dijalankan kembali. Skrip dan hasil sebelum serta sesudah perbaikan disertakan dalam lampiran tahap ulasan.

Validasi integrasi tambahan dilakukan pada halaman permainan di Chromium versi 156 dalam mode headless pada Linux. Sebanyak 17 skenario yang sama dijalankan melalui alur pembaruan permainan, pertempuran, dan mesin proyektil, dengan kondisi awal terkontrol dan masukan tombol. Gerak eksplorasi serta pola pertempuran bawaan juga diperiksa pada siklus animasi yang berjalan. Pemeriksaan ini tidak menambah jumlah skenario atau penguji dan tidak mengukur FPS. Laporan serta tangkapan layar disertakan dalam lampiran validasi peramban.

Benchmark dijalankan dengan tests/benchmark-engine.js. Untuk jumlah 20, 50, 100, 200, dan 500 proyektil, skrip menempatkan objek secara radial sejauh 80 piksel dari pemain. Kecepatan proyektil nol menjaga jumlah objek tetap konstan. Konsekuensinya, setiap pembaruan memeriksa segmen berpanjang nol; benchmark ini tidak mengukur biaya proyeksi untuk lintasan sapuan bergerak. Tiap ulangan mencakup 30 pembaruan pemanasan dan 120 pembaruan terukur, dengan 15 ulangan per jumlah objek. Durasi diukur memakai performance.now() dari modul node:perf_hooks [19]. Nilai tabel adalah median waktu rata-rata per pembaruan dari 15 ulangan serta rentang minimum–maksimum. Pemeriksaan otomatis memastikan jumlah proyektil tetap utuh selama pengukuran. Angka benchmark yang dilaporkan berasal dari pengukuran sebelum perbaikan gerak relatif dan dipertahankan sebagai data historis.

2.4 Lingkungan pengukuran

Benchmark historis dijalankan pada Node.js 24.21.0, Linux 7.2.7-arch1-1 x86-64, dan prosesor Intel Core i3-1005G1 1,20 GHz. Skrip mencatat versi lingkungan eksekusi, sistem operasi, arsitektur, dan model CPU [20]. Beban proses lain tidak dikendalikan, sehingga hasilnya terbatas pada satu eksekusi di lingkungan tersebut. Lingkungan pengujian ulang fungsional dicatat pada hasil-uji.json; validasi integrasi peramban dicatat pada browser/hasil-browser.json.

3. HASIL DAN PEMBAHASAN

3.1 Pengujian fungsional

Hasil pengujian ulang setelah perbaikan gerak relatif dirangkum pada Tabel 1. Seluruh 17 kasus memenuhi kriteria kontak geometris yang ditentukan. Nilai dalam tanda kurung dipisahkan dengan titik koma dan menyatakan jumlah tabrakan, HP akhir, jumlah graze, serta DP akhir, dengan HP awal 20 dan DP awal 0. Hasil ini terbatas pada kasus deterministik yang diuji.

Tabel 1. Skenario dan kriteria pengujian fungsional

Kasus dan kondisi | Harapan (tabrakan; HP; graze; DP) | Aktual / status
F01 Sapuan horizontal 60 piksel | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS
F02 Graze d = 10 | (0; 20; 1; 2,5) | (0; 20; 1; 2,5) / LULUS
F03 Inti d = 2 | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS
F04 Segmen nol di pusat | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS
F05 Sapuan batas d = 4,99 | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS
F06 Sapuan batas d = 5 | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS
F07 Sapuan batas d = 5,01 | (0; 20; 1; 2,5) | (0; 20; 1; 2,5) / LULUS
F08 Sapuan batas d = 15,99 | (0; 20; 1; 2,5) | (0; 20; 1; 2,5) / LULUS
F09 Sapuan batas d = 16 | (0; 20; 1; 2,5) | (0; 20; 1; 2,5) / LULUS
F10 Sapuan batas d = 16,01 | (0; 20; 0; 0) | (0; 20; 0; 0) / LULUS
F11 Diagonal melintasi pusat | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS
F12 Diagonal pada zona graze | (0; 20; 1; 2,5) | (0; 20; 1; 2,5) / LULUS
F13 Lintasan meleset d = 30 | (0; 20; 0; 0) | (0; 20; 0; 0) / LULUS
F14 Pemain bergerak masuk inti | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS
F15 Pemain dan proyektil bergerak sejajar | (0; 20; 1; 2,5) | (0; 20; 1; 2,5) / LULUS
F16 Pemain meninggalkan kontak awal | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS
F17 Graze tidak berulang untuk proyektil sama | (0; 20; 1; 2,5) | (0; 20; 1; 2,5) / LULUS

Kasus F05–F10 memeriksa jarak minimum 4,99; 5,00; 5,01; 15,99; 16,00; dan 16,01 piksel. Kontak tepat pada ambang inti 5 piksel dicatat sebagai hit, sedangkan kontak tepat pada ambang luar 16 piksel dicatat sebagai graze. Kasus F11–F13 mencakup lintasan diagonal yang mengenai inti, diagonal pada zona graze, dan lintasan meleset. F17 memastikan satu proyektil tidak memberikan graze berulang. Seluruh kasus deterministik; tidak digunakan sampel lintasan acak atau analisis statistik.

3.2 Hasil benchmark mesin proyektil

Median waktu pembaruan dan rentang antarulangan untuk lima jumlah proyektil dirangkum pada Tabel 2. Tabel ini mempertahankan data historis sebelum perbaikan gerak relatif.

Tabel 2. Waktu pembaruan mesin pada benchmark Node.js (15 ulangan)

Jumlah proyektil | Ulangan | Median waktu per pembaruan (ms) | Rentang min.–maks. (ms)
20 | 15 | 0,0037 | 0,0016–0,0312
50 | 15 | 0,0022 | 0,0018–0,0076
100 | 15 | 0,0037 | 0,0021–0,0059
200 | 15 | 0,0077 | 0,0047–0,0099
500 | 15 | 0,0186 | 0,0116–0,0491

Median waktu tidak naik secara monoton pada beban rendah: nilai 50 proyektil lebih kecil daripada nilai 20 proyektil. Median kemudian meningkat menjadi 0,0186 ms pada 500 proyektil. Rentang antarulangan cukup lebar, terutama untuk beban rendah yang memiliki waktu ukur singkat. Angka ini mengukur keseluruhan BulletEngine.update dengan proyektil diam; karena semua lintasan yang diperiksa berpanjang nol, hasilnya tidak mengukur cabang proyeksi lintasan bergerak secara terpisah. Pengukuran ini juga bukan waktu perenderan peramban dan tidak menetapkan batas kapasitas atau jaminan 60 FPS. Nilai tersebut tidak mengukur biaya pemeriksaan relatif pada implementasi baru.

3.3 Pembahasan dan keterbatasan

Pada kasus pemain tetap, pemeriksaan segmen mendeteksi lintasan yang melintasi pemain meskipun kedua ujungnya berada di luar inti. Pengujian di sekitar dua ambang juga sesuai dengan aturan d ≤ 5 piksel untuk inti dan 5 < d ≤ 16 piksel untuk graze. Pada F15, pemain bergerak dari (320; 250) ke (323,2; 250) dan proyektil dari (326; 250) ke (329,2; 250). Jarak relatif tetap 6 piksel; setelah perbaikan, mesin mencatat satu graze, HP tetap 20, dan DP bertambah menjadi 2,5. Pada F16, proyektil diam di (315; 250) menyentuh ambang inti pemain pada awal langkah. Walaupun pemain kemudian bergerak ke (323,2; 250), pemeriksaan relatif tetap mencatat satu tabrakan dengan HP akhir 16. Implementasi sebelum perbaikan masing-masing menghasilkan kontak semu dan melewatkan kontak awal; hasil historis itu dipisahkan dari hasil pengujian ulang.

Validasi artikel terbatas pada 17 kasus deterministik dengan radius proyektil 2 piksel dan proyektil putih. F14–F16 memakai satu langkah stepPhysics dengan masukan ke kanan dan kecepatan bawaan 3,2 piksel per langkah. Rangkaian tes regresi aplikasi juga memeriksa gerak sejajar vertikal dan diagonal. Validasi integrasi pada satu peramban menghasilkan keluaran yang sama dan sinkronisasi HP/DP yang sesuai. Metode tetap mengasumsikan gerak linear di antara dua posisi, tidak menghitung lintasan melengkung secara eksak, dan tidak menerapkan sapuan relatif pada objek AABB. Benchmark pada Tabel 2 berasal dari implementasi sebelum perbaikan gerak relatif, sehingga tidak mewakili kinerja implementasi baru. Pengukuran ulang benchmark, pengukuran perenderan Canvas, serta validasi lintas peramban belum dilakukan. Penelitian lanjutan perlu menguji variasi radius, kecepatan, bentuk objek, dan perangkat.

Gambar 3 dan Gambar 4 memperlihatkan konteks aplikasi tempat mesin proyektil digunakan: arena pertempuran dan area eksplorasi. Keduanya mendokumentasikan tampilan gim, bukan keluaran pengujian fungsional atau benchmark.

Gambar 3. Arena pertempuran dengan pola proyektil, indikator graze, dan status CCD.

Gambar 4. Area eksplorasi overworld pada gim yang sama.

4. KESIMPULAN

Penelitian ini mendokumentasikan penerapan CCD jarak titik-ke-segmen dalam koordinat relatif pemain dan proyektil lingkaran, dengan dua ambang hitbox yang memperhitungkan radius proyektil. Setelah perbaikan gerak relatif, seluruh 17 kasus deterministik memenuhi kriteria, termasuk gerak sejajar dan kontak awal ketika pemain menjauh. Cakupan validasi tetap terbatas pada kasus yang diuji dan asumsi gerak linear per langkah. Benchmark historis sebelum perbaikan, dengan proyektil diam, mencatat median pembaruan 500 objek sebesar 0,0186 ms (rentang 0,0116–0,0491 ms) di Node.js 24.21.0 pada Linux 7.2.7-arch1-1. Angka tersebut bukan pengukuran ulang implementasi baru dan tidak mengukur perenderan peramban.

Penelitian selanjutnya perlu membandingkan CCD dengan deteksi diskret pada lintasan terkontrol, memperluas validasi gerak relatif pada variasi radius dan lintasan, serta mengukur ulang pembaruan mesin dan perenderan peramban pada perangkat yang ditentukan.

REFERENSI

[1] P. Mileff, “Collision detection in 2D games,” Prod. Syst. Inf. Eng., vol. 11, no. 3, pp. 12–31, 2023, doi: 10.32968/psaie.2023.3.2.

[2] J. Wang, “Implicit swept volume SDF: Enabling continuous collision-free trajectory generation for arbitrary shapes,” ACM Trans. Graph., vol. 43, no. 4, p. 110, 2024, doi: 10.1145/3658181.

[3] B. Wang, “Fast and exact root parity for continuous collision detection,” Comput. Graph. Forum, vol. 41, no. 2, pp. 355–363, 2022, doi: 10.1111/cgf.14479.

[4] R. Zhang, “Linear dynamic separating axis algorithm for continuous collision detection,” J. Comput. Des. Comput. Graph., vol. 36, no. 10, pp. 1647–1652, 2024, doi: 10.3724/SP.J.1089.2024.20070.

[5] C. Ericson, Real-Time Collision Detection. San Francisco, CA: Morgan Kaufmann, 2004.

[6] P. Pahruddin, S. Lailiyah, and D. A. Setiawan, “Application of collision detection in Arjuna’s Adventure game,” TEPIAN, vol. 4, no. 1, pp. 45–51, 2023, doi: 10.51967/tepian.v4i1.2232.

[7] N. A. Nayottama, F. S. Wahyuni, and H. Z. Zahro, “Development of the 3D game ‘Lavender’s Warmth’ using the collision detection method,” J. Inform. dan Sains, vol. 8, no. 2, pp. 246–252, 2025, doi: 10.31326/jisa.v8i2.2558.

[8] Andi, “Game development ‘Kill Corona Virus’ for education about vaccination using finite state machine and collision detection,” Kinet. Game Technol. Inf. Syst. Comput. Network, Comput. Electron. Control, vol. 7, no. 4, pp. 317–326, 2022, doi: 10.22219/kinetik.v7i4.1470.

[9] D. N. Yohanes and N. Rochmawati, “Implementasi algoritma collision detection dan A* (A Star) pada non-player character game World of New Normal,” J. Informatics Comput. Sci., vol. 3, no. 3, pp. 322–333, 2022, doi: 10.26740/jinacs.v3n03.p322-333.

[10] Chandra, “Permainan Monster Defence dengan metode collision detection dan boids sebagai media edukasi pengenalan warna bagi anak-anak,” J. Armada Inform., vol. 8, no. 1, pp. 1–7, 2024, doi: 10.36520/jai.v8i1.94.

[11] F. Ardiansyah, “Pengembangan game Up 2 Down Birdie melalui integrasi algoritma Circle Collision Detection menggunakan platform Scratch,” JATI J. Mhs. Tek. Inform., vol. 10, no. 3, pp. 4353–4358, 2026, doi: 10.36040/jati.v10i3.18028.

[12] D. Lee, “ARGo: Augmented reality-based mobile Go stone collision game,” Virtual Real., vol. 28, p. 37, 2024, doi: 10.1007/s10055-023-00919-4.

[13] D. D. S. Fatimah, E. Satria, and F. Hermawan, “Penerapan finite state machine pada Alpha Utopia menggunakan metode Game Development Life Cycle,” J. Algoritm., vol. 20, no. 1, pp. 120–128, 2023, doi: 10.33364/algoritma/v.20-1.1269.

[14] S. R. Fauzy, Asriyanik, and F. F. Azzahra, “Implementasi Game Development Life Cycle dalam pembuatan game Buana Ruh,” Indexia, vol. 5, no. 1, pp. 19–34, 2023, doi: 10.30587/indexia.v5i01.5215.

[15] J. A. Widjaja, “Utilizing Game Development Life Cycle method to develop an educational game for basic mathematics using Unity 2D game engine,” Int. J. Comput. Sci. Inf. Technol., vol. 1, no. 1, pp. 20–30, 2024, doi: 10.55123/ijisit.v1i1.6.

[16] M. Micheal and F. Simanjuntak, “Perancangan game FPP Mountain Climbing Life Simulation menggunakan metode GDLC,” Comput. Based Inf. Syst. J., vol. 12, no. 1, pp. 1–11, 2024, doi: 10.33884/cbis.v12i1.8167.

[17] M. R. Giandhani and R. Elsen, “Rancang bangun game Aim Trainer untuk pemain game FPS menggunakan game engine Unity,” J. Algoritm., vol. 22, no. 1, pp. 434–446, 2025, doi: 10.33364/algoritma/v.22-1.1725.

[18] G. Fiedler, “Fix Your Timestep!,” 2004. [Online]. Available: https://gafferongames.com/post/fix_your_timestep/

[19] Node.js contributors, “Performance measurement APIs,” 2026. [Online]. Available: https://nodejs.org/download/release/v24.21.0/docs/api/perf_hooks.html

[20] Node.js contributors, “OS and Process APIs,” 2026. [Online]. Available: https://nodejs.org/download/release/v24.21.0/docs/api/os.html
