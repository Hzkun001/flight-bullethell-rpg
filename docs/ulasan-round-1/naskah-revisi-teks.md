# Salinan teks naskah revisi

Acuan format cetak dan huruf miring: naskah-revisi.docx / naskah-revisi.pdf.

Implementasi Continuous Collision Detection dan Sistem Hitbox Dua Zona pada Gim Bullet-Hell Berbasis Web

| Info Artikel |  | ABSTRAK |
| --- | --- | --- |
| Dikirim: 30 September 2026<br>Diterima: <br>Diterbitkan:  |  | Penelitian ini menerapkan continuous collision detection (CCD) berbasis jarak titik-ke-segmen dalam koordinat relatif pemain dan proyektil lingkaran pada gim bullet-hell berbasis web. Dua ambang hitbox membedakan kontak inti dan graze dengan memperhitungkan radius proyektil. Setelah perbaikan gerak relatif, seluruh 17 skenario deterministik memenuhi kriteria, termasuk batas kontak, lintasan diagonal, lintasan meleset, serta pemain bergerak. Validasi pada Chromium, Firefox, dan WebKit di enam viewport menghasilkan 306 eksekusi kasus yang sesuai harapan. Seluruh konfigurasi dijalankan pada satu komputer; viewport seluler/tablet bukan perangkat fisik tambahan. Benchmark terbaru menggunakan tiga beban dengan 20–500 proyektil, 300 pembaruan pemanasan, serta 30 ulangan yang masing-masing berisi 1.200 pembaruan terukur. Pada Node.js v24.21.0, Linux 7.2.9-arch1-1 x86-64, dan Intel Core i3-1005G1 1,20 GHz, median pembaruan untuk 500 proyektil adalah 0,011328 ms pada beban diam, 0,042349 ms pada proyektil bergerak, dan 0,033985 ms pada gerak relatif. Pengukuran mencakup keseluruhan pembaruan mesin dan tidak mengukur perenderan atau FPS. Kontribusi penelitian berupa dokumentasi implementasi dua ambang kontak, validasi kasus terpilih, dan pengukuran setelah perbaikan. Metode tetap mengasumsikan gerak linear per langkah dan belum divalidasi pada perangkat fisik tambahan. |
| Kata kunci:<br>Bullet-hell;<br>Continuous collision detection;<br>Gim web;<br>Graze;<br>Hitbox. |  | Penelitian ini menerapkan continuous collision detection (CCD) berbasis jarak titik-ke-segmen dalam koordinat relatif pemain dan proyektil lingkaran pada gim bullet-hell berbasis web. Dua ambang hitbox membedakan kontak inti dan graze dengan memperhitungkan radius proyektil. Setelah perbaikan gerak relatif, seluruh 17 skenario deterministik memenuhi kriteria, termasuk batas kontak, lintasan diagonal, lintasan meleset, serta pemain bergerak. Validasi pada Chromium, Firefox, dan WebKit di enam viewport menghasilkan 306 eksekusi kasus yang sesuai harapan. Seluruh konfigurasi dijalankan pada satu komputer; viewport seluler/tablet bukan perangkat fisik tambahan. Benchmark terbaru menggunakan tiga beban dengan 20–500 proyektil, 300 pembaruan pemanasan, serta 30 ulangan yang masing-masing berisi 1.200 pembaruan terukur. Pada Node.js v24.21.0, Linux 7.2.9-arch1-1 x86-64, dan Intel Core i3-1005G1 1,20 GHz, median pembaruan untuk 500 proyektil adalah 0,011328 ms pada beban diam, 0,042349 ms pada proyektil bergerak, dan 0,033985 ms pada gerak relatif. Pengukuran mencakup keseluruhan pembaruan mesin dan tidak mengukur perenderan atau FPS. Kontribusi penelitian berupa dokumentasi implementasi dua ambang kontak, validasi kasus terpilih, dan pengukuran setelah perbaikan. Metode tetap mengasumsikan gerak linear per langkah dan belum divalidasi pada perangkat fisik tambahan. |

1. PENDAHULUAN

Pada simulasi gim dua dimensi, interaksi objek sering ditentukan dengan memeriksa apakah bentuk atau batasnya saling tumpang tindih [1]. Pemeriksaan itu hanya memberi informasi pada posisi yang sedang diperiksa. Jika proyektil bergerak melampaui ukuran hitbox di antara dua langkah simulasi, lintasannya bisa melewati pemain tanpa kedua posisi ujung menunjukkan tumpang tindih. Kejadian ini disebut tunneling dan menjadi perhatian saat permainan memakai proyektil kecil dengan kecepatan tinggi [2], [3], [4], [5].

CCD memeriksa gerak selama interval simulasi sehingga evaluasi tidak terbatas pada posisi akhir. Pendekatan yang dirujuk mencakup swept-volume signed distance field, pengujian paritas akar eksak, dan sumbu pemisah dinamis [2], [3], [4]. Implementasi penelitian ini dibatasi pada proyektil lingkaran dan pemain berbentuk lingkaran dengan gerak linear di antara posisi awal dan akhir setiap langkah. Pada tahap revisi, jarak titik-ke-segmen dihitung dalam koordinat relatif kedua objek untuk mengklasifikasikan kontak inti dan graze tanpa pustaka fisika eksternal. Kontribusinya berupa dokumentasi penerapan dan pengujian dua ambang kontak pada mesin gim web, bukan algoritma umum untuk semua bentuk objek atau lintasan melengkung.

Publikasi tentang collision detection menerapkan metode tersebut pada berbagai mekanik gim [6], [7], [8], [9], [10], [11], [12]. Kajian Game Development Life Cycle (GDLC) juga mencakup beragam genre, antara lain gim edukasi dan simulasi pendakian [13], [14], [15], [16]; studi lain berfokus pada perancangan aim trainer [17]. Perbedaan ini tidak berarti semua gim tersebut menggunakan CCD atau dua ambang kontak. Penelitian ini memusatkan kajian pada lintasan relatif proyektil dan pemain, dengan respons kontak inti serta pencatatan graze paling banyak satu kali per proyektil.

Pertanyaan penelitian ialah apakah pemeriksaan segmen relatif mendeteksi lintasan uji yang melintasi pemain, apakah dua ambang hitbox mengklasifikasikan kontak inti dan graze sesuai kriteria, dan berapa waktu pembaruan mesin pada tiga beban terkontrol. Sumbangan praktis penelitian ini berupa dokumentasi implementasi, validasi kasus terpilih pada tiga mesin peramban, dan pengukuran ulang setelah perbaikan gerak relatif. Pengukuran pembaruan Node.js tidak membuktikan kestabilan 60 bingkai per detik (FPS) pada peramban.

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

Validasi integrasi dilakukan pada halaman permainan menggunakan Chromium 156, Firefox 157.0, dan WebKit 27.2 dalam mode headless pada satu komputer Linux. Setiap mesin diuji pada enam viewport: 1366 × 768, 1920 × 1080, 360 × 640, 390 × 844, 844 × 390, dan 820 × 1180 piksel CSS. Sebanyak 17 skenario yang sama dijalankan melalui alur pembaruan permainan, pertempuran, dan mesin proyektil pada tiap konfigurasi, sehingga terdapat 306 eksekusi kasus pada 18 konfigurasi. Hasil hit/HP/graze/DP, sinkronisasi pertempuran, masukan tombol, penangan kontrol virtual, keluaran kanvas, serta galat JavaScript diperiksa. Layar sambutan ditutup sebelum pengambilan bukti visual. Pola Overdrive juga diamati pada siklus animasi. Viewport seluler/tablet dan kejadian pointer sintetis merupakan emulasi pada komputer yang sama, bukan pengujian Android/iOS fisik atau penambahan penguji manusia.

Pengukuran ulang dilakukan pada implementasi setelah perbaikan gerak relatif. Skrip benchmark asli terlebih dahulu dijalankan kembali sebagai pemeriksaan pembanding; pengukuran tambahan memakai tiga beban: proyektil diam, proyektil bergerak dengan pemain diam, serta proyektil dan pemain bergerak. Setiap beban memakai 20, 50, 100, 200, atau 500 proyektil lingkaran berjari-jari 4 piksel, dengan pusat awal berjarak 80 piksel dari pusat arena. Proyektil bergerak mengikuti lingkaran dengan perubahan sudut 0,02 radian per langkah, sehingga segmen sapuannya tidak berpanjang nol. Pada beban gerak relatif, pemain bergantian bergerak ke kanan dan kiri setiap langkah dengan kecepatan bawaan 3,2 piksel. Masukan ini menjaga gerak relatif tetap terukur dan jumlah proyektil tetap konstan.

Setiap kombinasi beban dan jumlah proyektil diukur dalam 30 ulangan. Tiap ulangan mencakup 300 pembaruan pemanasan dan 1.200 pembaruan terukur dengan langkah simulasi 1/60 detik. Durasi diukur menggunakan performance.now() [19] dan dibagi dengan 1.200 untuk memperoleh waktu rata-rata per pembaruan. Median dari 30 nilai dihitung sebagai rata-rata nilai terurut ke-15 dan ke-16; rentang adalah minimum–maksimum antarulangan. Pemeriksaan otomatis memastikan jumlah proyektil tetap, tidak ada hit atau graze, serta perpindahan benar-benar nonnol pada beban bergerak. Uji tersebut mengukur seluruh pembaruan mesin, termasuk biaya pembaruan lintasan, bukan waktu fungsi CCD secara terpisah.

2.4 Lingkungan pengukuran

Pengukuran ulang menggunakan Node.js v24.21.0 pada Linux 7.2.9-arch1-1 x86-64 dengan prosesor Intel Core i3-1005G1 1,20 GHz dan empat CPU logis. Informasi sistem dan CPU dicatat dengan API OS [20]; versi lingkungan eksekusi, hash mesin, commit, parameter uji, serta seluruh sampel disimpan bersama hasil. Pengukuran lama pada Linux 7.2.7-arch1-1 dipisahkan sebagai data historis. Beban proses lain, penjadwalan sistem, dan optimasi kompilasi saat eksekusi (just-in-time, JIT) tidak sepenuhnya dikendalikan. Semua pengujian peramban menggunakan komputer yang sama; perubahan viewport tidak menggantikan variasi perangkat keras.

3. HASIL DAN PEMBAHASAN

3.1 Pengujian fungsional

Hasil pengujian ulang setelah perbaikan gerak relatif dirangkum pada Tabel 1. Seluruh 17 kasus memenuhi kriteria kontak geometris yang ditentukan. Nilai dalam tanda kurung dipisahkan dengan titik koma dan menyatakan jumlah tabrakan, HP akhir, jumlah graze, serta DP akhir, dengan HP awal 20 dan DP awal 0. Hasil ini terbatas pada kasus deterministik yang diuji.

Tabel 1. Skenario dan kriteria pengujian fungsional

| Kasus dan kondisi | Harapan (tabrakan; HP; graze; DP) | Aktual / status |
| --- | --- | --- |
| F01 Sapuan horizontal 60 piksel | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS |
| F02 Graze d = 10 | (0; 20; 1; 2,5) | (0; 20; 1; 2,5) / LULUS |
| F03 Inti d = 2 | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS |
| F04 Segmen nol di pusat | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS |
| F05 Sapuan batas d = 4,99 | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS |
| F06 Sapuan batas d = 5 | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS |
| F07 Sapuan batas d = 5,01 | (0; 20; 1; 2,5) | (0; 20; 1; 2,5) / LULUS |
| F08 Sapuan batas d = 15,99 | (0; 20; 1; 2,5) | (0; 20; 1; 2,5) / LULUS |
| F09 Sapuan batas d = 16 | (0; 20; 1; 2,5) | (0; 20; 1; 2,5) / LULUS |
| F10 Sapuan batas d = 16,01 | (0; 20; 0; 0) | (0; 20; 0; 0) / LULUS |
| F11 Diagonal melintasi pusat | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS |
| F12 Diagonal pada zona graze | (0; 20; 1; 2,5) | (0; 20; 1; 2,5) / LULUS |
| F13 Lintasan meleset d = 30 | (0; 20; 0; 0) | (0; 20; 0; 0) / LULUS |
| F14 Pemain bergerak masuk inti | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS |
| F15 Pemain dan proyektil bergerak sejajar | (0; 20; 1; 2,5) | (0; 20; 1; 2,5) / LULUS |
| F16 Pemain meninggalkan kontak awal | (1; 16; 0; 0) | (1; 16; 0; 0) / LULUS |
| F17 Graze tidak berulang untuk proyektil sama | (0; 20; 1; 2,5) | (0; 20; 1; 2,5) / LULUS |

Kasus F05–F10 memeriksa jarak minimum 4,99; 5,00; 5,01; 15,99; 16,00; dan 16,01 piksel. Kontak tepat pada ambang inti 5 piksel dicatat sebagai hit, sedangkan kontak tepat pada ambang luar 16 piksel dicatat sebagai graze. Kasus F11–F13 mencakup lintasan diagonal yang mengenai inti, diagonal pada zona graze, dan lintasan meleset. F17 memastikan satu proyektil tidak memberikan graze berulang. Seluruh kasus deterministik; tidak digunakan sampel lintasan acak atau analisis statistik.

3.2 Hasil benchmark mesin proyektil

Median waktu rata-rata per pembaruan dan rentang antarulangan untuk ketiga beban dirangkum pada Tabel 2. Semua nilai berasal dari pengukuran ulang implementasi yang sudah memperhitungkan gerak relatif; nilai historis sebelum perbaikan tidak dicampurkan ke dalam tabel ini.

Tabel 2. Waktu pembaruan setelah perbaikan CCD relatif (30 ulangan per beban)

| Beban | Proyektil | Median (ms) | Min.–maks. (ms) |
| --- | --- | --- | --- |
| Diam | 20 | 0,000597 | 0,000386–0,004972 |
| Diam | 50 | 0,001232 | 0,000910–0,001712 |
| Diam | 100 | 0,001922 | 0,001708–0,003463 |
| Diam | 200 | 0,004061 | 0,003748–0,005585 |
| Diam | 500 | 0,011328 | 0,009802–0,014799 |
| Proyektil bergerak | 20 | 0,001444 | 0,001129–0,003174 |
| Proyektil bergerak | 50 | 0,003093 | 0,002771–0,004733 |
| Proyektil bergerak | 100 | 0,009155 | 0,006130–0,012691 |
| Proyektil bergerak | 200 | 0,016089 | 0,011507–0,023807 |
| Proyektil bergerak | 500 | 0,042349 | 0,031763–0,064099 |
| Gerak relatif | 20 | 0,002404 | 0,001986–0,005975 |
| Gerak relatif | 50 | 0,005246 | 0,004735–0,009322 |
| Gerak relatif | 100 | 0,009734 | 0,005964–0,012989 |
| Gerak relatif | 200 | 0,013290 | 0,011730–0,020274 |
| Gerak relatif | 500 | 0,033985 | 0,029259–0,049203 |

Pada 500 proyektil, median pembaruan untuk beban diam, proyektil bergerak, dan gerak relatif berturut-turut adalah 0,011328, 0,042349, dan 0,033985 ms. Seluruh sampel, termasuk nilai minimum dan maksimum, disimpan untuk menunjukkan variasi antarulangan. Pengukuran mencakup keseluruhan BulletEngine.update dan biaya pembaruan posisi, sehingga tidak mengisolasi waktu fungsi CCD. Perbedaan antarbaris juga dipengaruhi penjadwalan dan optimasi JIT; hasil tidak menunjukkan hubungan sebab-akibat bahwa satu jenis gerak selalu lebih cepat. Nilai ini tidak mengukur waktu perenderan, FPS, atau kapasitas maksimum pada perangkat lain.

3.3 Pembahasan dan keterbatasan

Pada kasus pemain tetap, pemeriksaan segmen mendeteksi lintasan yang melintasi pemain meskipun kedua ujungnya berada di luar inti. Pengujian di sekitar dua ambang juga sesuai dengan aturan d ≤ 5 piksel untuk inti dan 5 < d ≤ 16 piksel untuk graze. Pada F15, pemain bergerak dari (320; 250) ke (323,2; 250) dan proyektil dari (326; 250) ke (329,2; 250). Jarak relatif tetap 6 piksel; setelah perbaikan, mesin mencatat satu graze, HP tetap 20, dan DP bertambah menjadi 2,5. Pada F16, proyektil diam di (315; 250) menyentuh ambang inti pemain pada awal langkah. Walaupun pemain kemudian bergerak ke (323,2; 250), pemeriksaan relatif tetap mencatat satu tabrakan dengan HP akhir 16. Implementasi sebelum perbaikan masing-masing menghasilkan kontak semu dan melewatkan kontak awal; hasil historis itu dipisahkan dari hasil pengujian ulang.

Validasi fungsional tetap terbatas pada 17 skenario deterministik dengan radius proyektil 2 piksel dan proyektil putih. Seluruh 306 eksekusi pada tiga mesin peramban dan enam viewport memenuhi kriteria yang sama; rangkaian tes aplikasi juga memeriksa gerak sejajar vertikal dan diagonal. Namun, semuanya menggunakan satu komputer Linux. Tidak ada HP/tablet fisik kedua yang terhubung, Safari iOS tidak diuji, dan WebKit Linux tidak disamakan dengan Safari pada perangkat Apple. Kejadian pointer sintetis tidak membuktikan perilaku sensor layar atau gestur sentuh pada perangkat nyata. Metode CCD mengasumsikan gerak linear per langkah, tidak menghitung lintasan melengkung secara eksak, dan belum menerapkan sapuan relatif pada objek AABB. Benchmark terbaru mencakup cabang segmen bergerak dan gerak relatif, tetapi bukan pengukuran FPS atau perenderan GPU. Penelitian lanjutan perlu mencakup perangkat fisik tambahan, variasi radius dan bentuk objek, serta pengukuran perenderan.

Gambar 3 dan Gambar 4 memperlihatkan konteks aplikasi tempat mesin proyektil digunakan: arena pertempuran dan area eksplorasi. Keduanya mendokumentasikan tampilan gim, bukan keluaran pengujian fungsional atau benchmark.

Gambar 3. Arena pertempuran dengan pola proyektil, indikator graze, dan status CCD.

Gambar 4. Area eksplorasi overworld pada gim yang sama.

4. KESIMPULAN

Penelitian ini mendokumentasikan CCD jarak titik-ke-segmen dalam koordinat relatif pemain dan proyektil lingkaran, dengan dua ambang hitbox yang memperhitungkan radius proyektil. Seluruh 17 skenario memenuhi kriteria pada 18 konfigurasi peramban/viewport, dengan total 306 eksekusi pada satu komputer. Benchmark setelah perbaikan, dengan 30 ulangan, mencatat median pembaruan 500 proyektil sebesar 0,011328 ms untuk beban diam, 0,042349 ms untuk proyektil bergerak, dan 0,033985 ms untuk gerak relatif pada Node.js v24.21.0 dan Linux 7.2.9-arch1-1. Hasil ini terbatas pada konfigurasi uji dan asumsi gerak linear per langkah; perubahan viewport tidak membuktikan kompatibilitas perangkat fisik lain, dan waktu pembaruan tidak membuktikan kinerja perenderan peramban.

Penelitian selanjutnya perlu membandingkan CCD dan deteksi diskret pada lintasan terkontrol, menguji variasi radius dan gerak, serta memvalidasi perangkat fisik tambahan dan waktu perenderan pada lingkungan yang dicatat.

REFERENSI

[1] P. Mileff, “Collision detection in 2D games,” Production Systems and Information Engineering, vol. 11, no. 3, pp. 12–31, 2023, doi: 10.32968/psaie.2023.3.2.

[2] J. Wang et al., “Implicit Swept Volume SDF: Enabling Continuous Collision-Free Trajectory Generation for Arbitrary Shapes,” ACM Transactions on Graphics, vol. 43, no. 4, Art. no. 110, pp. 1–14, 2024, doi: 10.1145/3658181.

[3] B. Wang, Z. Ferguson, X. Jiang, M. Attene, D. Panozzo, and T. Schneider, “Fast and Exact Root Parity for Continuous Collision Detection,” Computer Graphics Forum, vol. 41, no. 2, pp. 355–363, 2022, doi: 10.1111/cgf.14479.

[4] R. Zhang, Z. Yang, G. Sun, G. Tao, Q. Huo, and J. Wang, “Linear Dynamic Separating Axis Algorithm for Continuous Collision Detection,” Journal of Computer-Aided Design & Computer Graphics, vol. 36, no. 10, pp. 1647–1652, 2024, doi: 10.3724/SP.J.1089.2024.20070.

[5] C. Ericson, Real-Time Collision Detection. Morgan Kaufmann, 2005. ISBN: 9781558607323.

[6] P. Pahruddin, S. Lailiyah, and D. A. Setiawan, “Application of Collision Detection in Arjuna's Adventure Game,” TEPIAN, vol. 4, no. 1, pp. 45–51, 2023, doi: 10.51967/tepian.v4i1.2232.

[7] N. A. Nayottama, F. S. Wahyuni, and H. Z. Zahro', “Development of the 3D Game “Lavender's Warmth” Using the Collision Detection Method,” JISA(Jurnal Informatika dan Sains), vol. 8, no. 2, pp. 246–252, 2025, doi: 10.31326/jisa.v8i2.2558.

[8] Andi, J. Charles, O. Pribadi, C. Juliandy, and Robet, “Game Development "Kill Corona Virus" For Education About Vaccination Using Finite State Machine and Collision Detection,” Kinetik: Game Technology, Information System, Computer Network, Computing, Electronics, and Control, vol. 7, no. 4, pp. 317–326, 2022, doi: 10.22219/kinetik.v7i4.1470.

[9] D. N. Yohanes and N. Rochmawati, “Implementasi Algoritma Collision Detection dan A*(A Star) pada Non Player Character Game World Of New Normal,” Journal of Informatics and Computer Science (JINACS), vol. 3, no. 3, pp. 322–333, 2022, doi: 10.26740/jinacs.v3n03.p322-333.

[10] Chandra, J. T. K. Perangin-Angin, P. Octaviandy, and R. Wijaya, “Permainan Monster Defence Dengan Metode Collision Detection Dan Boids Sebagai Media Edukasi Pengenalan Warna Bagi Anak-Anak,” Jurnal Armada Informatika, vol. 8, no. 1, pp. 1–7, 2024, doi: 10.36520/jai.v8i1.94.

[11] F. A. Ardiansyah, A. K. Hidayah, A. Wijaya, and M. Imanullah, “PENGEMBANGAN GAME UP 2 DOWN BIRDIE MELALUI INTEGRASI ALGORITMA CIRCLE COLLISION DETECTION MENGGUNAKAN PLATFORM SCRATCH,” JATI (Jurnal Mahasiswa Teknik Informatika), vol. 10, no. 3, pp. 4353–4358, 2026, doi: 10.36040/jati.v10i3.18028.

[12] D. Lee, S. Won, J. Kim, and H. Kwon, “ARGo: augmented reality-based mobile Go stone collision game,” Virtual Reality, vol. 28, no. 1, Art. no. 37, 2024, doi: 10.1007/s10055-023-00919-4.

[13] D. D. S. Fatimah, E. Satria, and F. Hermawan, “Penerapan Finite State Machine pada Alpha Utopia Menggunakan Metode Game Development Life Cycle,” Jurnal Algoritma, vol. 20, no. 1, pp. 120–128, 2023, doi: 10.33364/algoritma/v.20-1.1269.

[14] S. R. Fauzy, Asriyanik, and F. F. Azzahra, “IMPLEMENTASI GAME DEVELOPMENT LIFE CYCLE DALAM PEMBUATAN GAME BUANA RUH,” INDEXIA, vol. 5, no. 01, pp. 19–34, 2023, doi: 10.30587/indexia.v5i01.5215.

[15] J. A. Widjaja, L. Jefferson, M. F. B. Siahaan, and A. Chow, “Utilizing Game Development Life Cycle Method to Develop an Educational Game for Basic Mathematics Using Unity 2D Game Engine,” IJISIT: International Journal of Computer Science and Information Technology, vol. 1, no. 1, pp. 20–30, 2024, doi: 10.55123/ijisit.v1i1.6.

[16] F. Simajuntak and Micheal, “PERANCANGAN GAME FPP MOUNTAIN CLIMBING LIFE SIMULATION MENGGUNAKAN METODE GDLC,” Computer Based Information System Journal, vol. 12, no. 1, pp. 1–11, 2024, doi: 10.33884/cbis.v12i1.8167.

[17] M. R. Giandhani and R. Elsen, “Rancang Bangun Game Aim Trainer Untuk Pemain Game FPS Menggunakan Game Engine Unity,” Jurnal Algoritma, vol. 22, no. 1, pp. 434–446, 2025, doi: 10.33364/algoritma/v.22-1.1725.

[18] G. Fiedler, “Fix Your Timestep!,” 2004. [Online]. Available: https://gafferongames.com/post/fix_your_timestep/. Accessed: Nov. 4, 2026.

[19] Node.js contributors, “Performance measurement APIs,” Node.js v24.21.0 Documentation. [Online]. Available: https://nodejs.org/download/release/v24.21.0/docs/api/perf_hooks.html. Accessed: Nov. 4, 2026.

[20] Node.js contributors, “OS,” Node.js v24.21.0 Documentation. [Online]. Available: https://nodejs.org/download/release/v24.21.0/docs/api/os.html. Accessed: Nov. 4, 2026.
