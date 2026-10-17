# Implementasi continuous collision detection dan dual-layer hitbox pada game web bullet-hell

**Penulis**

### Info Artikel

**Jenis artikel:** Penelitian asli
**Korespondensi:** Penulis

### ABSTRAK

Pada simulasi dengan pembaruan diskret, proyektil dapat melintasi hitbox pemain sebelum posisi berikutnya diperiksa; keadaan ini dikenal sebagai *tunneling*. Penelitian ini menerapkan *continuous collision detection* (CCD) pada mesin bullet-hell berbasis JavaScript dengan menghitung jarak minimum pusat pemain ke segmen gerak proyektil. Jarak tersebut diuji terhadap hitbox inti dan sensor *graze* setelah radius proyektil diperhitungkan. Uji fungsional mencakup sapuan 60 piksel, kontak pada zona *graze* dan inti, serta segmen proyektil tanpa perpindahan. Benchmark lokal menjalankan mesin dengan 20–500 proyektil, 30 pembaruan pemanasan, dan 15 ulangan yang masing-masing berisi 120 pembaruan. Pada Node.js 24.21.0 di Linux 7.2.7-arch1-1 x86-64 dengan Intel Core i3-1005G1 1,20 GHz, median untuk 500 proyektil adalah 0,0186 ms per pembaruan (rentang 0,0116–0,0491 ms). Proyektil benchmark dibuat diam, sehingga hasil ini tidak mengukur lintasan sapuan bergerak atau waktu render browser.

**Kata kunci:** *bullet-hell; continuous collision detection; game web; graze; hitbox.*

## 1. PENDAHULUAN

Pada simulasi game dua dimensi, interaksi objek sering ditentukan dengan memeriksa apakah bentuk atau batasnya saling tumpang tindih [1]. Pemeriksaan itu hanya memberi informasi pada posisi yang sedang diperiksa. Jika proyektil bergerak melampaui ukuran hitbox di antara dua langkah simulasi, lintasannya bisa melewati pemain tanpa kedua posisi ujung menunjukkan tumpang tindih. Kejadian ini disebut *tunneling* dan menjadi perhatian saat permainan memakai proyektil kecil dengan kecepatan tinggi [2]–[5].

CCD memeriksa gerak selama interval simulasi sehingga evaluasi tidak terbatas pada posisi akhir. Berbagai penelitian menangani lintasan dan kebutuhan yang lebih umum, antara lain dengan *swept-volume signed distance field*, pengujian paritas akar eksak, dan sumbu pemisah dinamis untuk menyaring kandidat tabrakan [2]–[4]. Studi ini membatasi masalah pada proyektil berbentuk lingkaran yang bergerak translasi dan pemain yang direpresentasikan sebagai lingkaran. Untuk konfigurasi itu, jarak terdekat dari pusat pemain ke segmen yang menghubungkan posisi awal dan akhir proyektil menjadi dasar pengujian. Mesin yang diteliti menghitungnya tanpa pustaka fisika eksternal.

Publikasi tentang *collision detection* dalam game menerapkannya pada mekanik dan konteks permainan yang beragam [6]–[12]. Rujukan lain membahas pengembangan game melalui GDLC, termasuk game edukasi dan permainan peran [13]–[16]; satu studi berfokus pada perancangan *aim trainer* [17]. Naskah ini memusatkan kajian pada lintasan proyektil terhadap dua zona di sekitar posisi pemain. Zona inti menjalankan respons kontak sesuai tipe proyektil, sementara zona luar mencatat *graze* paling banyak satu kali per proyektil.

Pertanyaan penelitian yang dijawab ialah apakah pemeriksaan segmen mendeteksi lintasan uji yang melintasi pemain, apakah dua ambang hitbox mengklasifikasikan kontak inti dan *graze* sesuai kriteria, serta berapa waktu pembaruan mesin pada benchmark lokal dengan proyektil diam. Sumbangan praktis penelitian ini berupa dokumentasi implementasi jarak titik-ke-segmen, pengujian kasus terpilih, dan pelaporan batas benchmark. Hasilnya tidak mengukur kinerja lintasan bergerak atau membuktikan kestabilan 60 FPS di peramban.

## 2. METODE PENELITIAN

### 2.1 Rancangan sistem

Objek yang dikaji adalah pembaruan mesin proyektil pada game web berbasis JavaScript melalui implementasi dan pengujian perangkat lunak. Waktu simulasi dikelola dengan akumulator dan langkah fisika tetap \(\Delta t = 1/60\) detik [18]. Sebelum proyektil dipindahkan, koordinat lamanya dicatat; setelah posisi baru dihitung, kedua koordinat itu menjadi ujung segmen yang diperiksa untuk tabrakan pada langkah tersebut.

### 2.2 Perhitungan jarak lintasan proyektil

Misalkan posisi proyektil sebelum dan sesudah pembaruan berturut-turut adalah \(A=(x_0,y_0)\) dan \(B=(x_1,y_1)\), sedangkan pusat pemain adalah \(P=(p_x,p_y)\). Vektor perpindahan proyektil adalah:

\[
\mathbf{v}=B-A=(x_1-x_0,\ y_1-y_0). \tag{1}
\]

Proyeksi parametrik titik \(P\) pada garis yang melalui \(A\) dan \(B\) dihitung sebagai:

\[
t=\frac{(P-A)\cdot\mathbf{v}}{\mathbf{v}\cdot\mathbf{v}}. \tag{2}
\]

Nilai proyeksi dibatasi ke interval segmen, \(\hat{t}=\max(0,\min(1,t))\). Titik terdekat pada segmen adalah \(C=A+\hat{t}\mathbf{v}\), sehingga jarak minimum menjadi:

\[
d=\|P-C\|=\sqrt{(p_x-c_x)^2+(p_y-c_y)^2}. \tag{3}
\]

Ketika \(A=B\), nilai penyebut pada Persamaan (2) menjadi nol; untuk kondisi ini, kode langsung menghitung jarak dari \(P\) ke \(A\). Pada proyektil lingkaran berjari-jari \(r_b\), kontak inti dicatat bila \(d \leq r_c + r_b\), dengan radius inti \(r_c=3\) piksel. Kontak di zona luar menghasilkan *graze* bila \(r_c + r_b < d \leq r_g + r_b\), radius sensor \(r_g=14\) piksel, dan proyektil tersebut belum pernah memberi respons *graze*. Objek balok dan penghalang diperiksa memakai jarak terhadap AABB; pemeriksaan itu terpisah dari uji segmen terhadap lingkaran.

Pada setiap pemeriksaan, \(P\) adalah posisi pemain saat ini. Implementasi menyapu lintasan proyektil, tetapi tidak memasukkan perpindahan pemain ke dalam segmen relatif.

Skema lintasan uji CCD dengan perpindahan sapuan 60 piksel ditunjukkan pada Gambar 1. Batas pusat proyektil untuk kontak inti dan *graze*, termasuk radius proyektil 2 piksel, ditunjukkan pada Gambar 2.

![Skema lintasan uji CCD](figures/figure_ccd_sweep_valid.png)
*Gambar 1: Lintasan uji dari (305, 200) ke (365, 200) melewati pusat pemain (320, 200); kedua ujung berada di luar batas kontak inti 5 piksel.*

![Ambang dual-layer hitbox](figures/figure_dual_layer_valid.png)
*Gambar 2: Batas pusat proyektil untuk kontak inti dan graze setelah radius proyektil diperhitungkan; contoh d = 10 piksel berada pada zona graze.*

### 2.3 Skenario pengujian

Pengujian fungsional menggunakan modul `assert` pada Node.js. Uji sapuan memanggil langsung `updateProjectilesAndCollisions()` setelah posisi proyektil disiapkan; uji ini tidak menjalankan seluruh alur `stepPhysics()` atau akumulator waktu. Pemain berada di \((320,200)\), proyektil berjari-jari 2 piksel memiliki posisi sebelumnya \((305,200)\), lalu posisinya diatur ke \((335,200)\). Pemanggilan fungsi menambah 30 piksel dan memeriksa segmen dari \((305,200)\) ke \((365,200)\). Kedua ujung berada di luar ambang inti 5 piksel, sedangkan segmen melintasi pusat pemain. Uji hitbox memeriksa *graze* pada jarak pusat 10 piksel dan kontak inti pada jarak 2 piksel. Satu uji tambahan menempatkan proyektil diam di pusat pemain untuk memastikan kasus segmen berpanjang nol tetap menghasilkan kontak. Assertion memeriksa jumlah tabrakan, HP, jumlah *graze*, dan poin DP.

Benchmark dijalankan dengan `tests/benchmark-engine.js`. Untuk jumlah 20, 50, 100, 200, dan 500 proyektil, skrip menempatkan objek secara radial sejauh 80 piksel dari pemain. Kecepatan proyektil nol menjaga jumlah objek tetap konstan. Konsekuensinya, setiap pembaruan memeriksa segmen berpanjang nol; benchmark ini tidak mengukur biaya proyeksi untuk lintasan sapuan bergerak. Tiap ulangan mencakup 30 pembaruan pemanasan dan 120 pembaruan terukur, dengan 15 ulangan per jumlah objek. Durasi diukur memakai `performance.now()` dari modul `node:perf_hooks` [19]. Nilai tabel adalah median waktu rata-rata per pembaruan dari 15 ulangan serta rentang minimum–maksimum. Assertion memastikan jumlah proyektil tetap utuh selama pengukuran.

### 2.4 Lingkungan pengukuran

Pengukuran dilakukan pada Node.js 24.21.0, Linux 7.2.7-arch1-1 x86-64, dengan prosesor Intel Core i3-1005G1 1,20 GHz. Versi runtime, sistem operasi, arsitektur, dan model CPU dicatat oleh skrip benchmark [20]. Beban proses lain dan konfigurasi browser tidak dikendalikan; hasil ini hanya menggambarkan satu eksekusi benchmark pada lingkungan tersebut.

## 3. HASIL DAN PEMBAHASAN

### 3.1 Pengujian fungsional

Empat skenario yang diuji dengan assertion dan kriteria kelulusannya dirangkum pada Tabel 1.

**Tabel 1. Skenario dan kriteria pengujian fungsional**

| Kasus | Kondisi uji | Kriteria yang diperiksa |
|---|---|---|
| Lintasan cepat | Segmen sapuan 60 piksel melintasi pusat pemain dalam satu langkah | Tabrakan tercatat dan HP berkurang sesuai damage |
| Sensor graze | Jarak pusat 10 piksel; radius proyektil 2 piksel | *Graze* tercatat, DP bertambah, HP tidak berkurang |
| Hitbox inti | Jarak pusat 2 piksel; radius proyektil 2 piksel | Tabrakan inti tercatat dan HP berkurang |
| Segmen diam | Panjang segmen nol | Jarak dihitung langsung tanpa membagi dengan nol |

Keempat skenario tersebut diuji secara fungsional. Suite tidak menggunakan sampel lintasan acak atau analisis statistik.

### 3.2 Hasil benchmark mesin proyektil

Median waktu pembaruan dan rentang antarulangan untuk lima jumlah proyektil dirangkum pada Tabel 2.

**Tabel 2. Waktu pembaruan mesin pada benchmark Node.js (15 ulangan)**

| Jumlah proyektil | Ulangan | Median waktu per pembaruan (ms) | Rentang min.–maks. (ms) |
|---:|---:|---:|---:|
| 20 | 15 | 0,0037 | 0,0016–0,0312 |
| 50 | 15 | 0,0022 | 0,0018–0,0076 |
| 100 | 15 | 0,0037 | 0,0021–0,0059 |
| 200 | 15 | 0,0077 | 0,0047–0,0099 |
| 500 | 15 | 0,0186 | 0,0116–0,0491 |

Median waktu tidak naik secara monoton pada beban rendah: nilai 50 proyektil lebih kecil daripada nilai 20 proyektil. Median kemudian meningkat menjadi 0,0186 ms pada 500 proyektil. Rentang antarulangan cukup lebar, terutama untuk beban rendah yang memiliki waktu ukur singkat. Angka ini mengukur keseluruhan `BulletEngine.update` dengan proyektil diam; karena semua lintasan yang diperiksa berpanjang nol, hasilnya tidak mengukur cabang proyeksi lintasan bergerak secara terpisah. Pengukuran ini juga bukan waktu render browser dan tidak menetapkan batas kapasitas atau jaminan 60 FPS.

### 3.3 Pembahasan dan keterbatasan

Uji lintasan yang melintasi pemain menunjukkan bahwa fungsi pemeriksaan segmen mencatat kontak meskipun posisi ujung tidak berada di hitbox inti. Jarak titik-ke-segmen juga memberi dasar geometris untuk menerapkan dua ambang setelah radius proyektil ditambahkan. Namun, posisi pemain diperlakukan sebagai tetap saat lintasan proyektil diperiksa. Implementasi belum menghitung lintasan relatif apabila pemain dan proyektil sama-sama berpindah dalam satu langkah.

Kesimpulan uji tetap terbatas pada empat kasus deterministik; belum ada uji lintasan acak atau kombinasi kecepatan dan radius. Pemain yang bergerak juga belum diuji sebagai objek kedua dalam CCD. Benchmark mengukur keseluruhan `BulletEngine.update` pada satu konfigurasi perangkat dengan proyektil diam, sehingga tidak mencakup cabang proyeksi untuk lintasan nonnol ataupun render Canvas di berbagai browser. Beban proses lain tidak dikendalikan. Validasi berikutnya perlu mencakup lintasan bergerak, variasi radius, perpindahan pemain, dan pengukuran render pada browser serta perangkat yang dicatat.

Gambar 3 dan Gambar 4 memperlihatkan konteks aplikasi tempat mesin proyektil digunakan: arena pertempuran dan area eksplorasi. Keduanya mendokumentasikan tampilan game, bukan keluaran pengujian fungsional atau benchmark.

![Arena pertempuran Bullet-Hell](screenshots/gameplay_battle.png)
*Gambar 3: Arena pertempuran dengan pola proyektil, indikator graze, dan status CCD.*

![Area eksplorasi overworld](screenshots/gameplay_overworld.png)
*Gambar 4: Area eksplorasi overworld pada game yang sama.*

## 4. KESIMPULAN

Penelitian ini mendokumentasikan CCD jarak titik-ke-segmen untuk proyektil lingkaran dan dua ambang hitbox yang memperhitungkan radius proyektil. Empat assertion menguji lintasan 60 piksel, *graze*, kontak inti, dan segmen tanpa perpindahan. Pada benchmark proyektil diam, median `BulletEngine.update` untuk 500 objek adalah 0,0186 ms (rentang 0,0116–0,0491 ms) di Node.js 24.21.0 pada Linux 7.2.7-arch1-1. Hasil ini tidak mengukur lintasan sapuan bergerak atau kinerja render browser.

Penelitian selanjutnya perlu membandingkan CCD dengan deteksi diskret pada lintasan terkontrol, memasukkan gerak pemain ke dalam pemeriksaan relatif, dan mengukur render browser pada perangkat yang ditentukan.

## REFERENSI

[1] P. Mileff, “Collision detection in 2D games,” *Production Systems and Information Engineering*, vol. 11, no. 3, pp. 12–31, 2023, doi: 10.32968/psaie.2023.3.2.
[2] J. Wang dkk., “Implicit swept volume SDF: Enabling continuous collision-free trajectory generation for arbitrary shapes,” *ACM Transactions on Graphics*, vol. 43, no. 4, Art. no. 110, 2024, doi: 10.1145/3658181.
[3] B. Wang dkk., “Fast and exact root parity for continuous collision detection,” *Computer Graphics Forum*, vol. 41, no. 2, pp. 355–363, 2022, doi: 10.1111/cgf.14479.
[4] R. Zhang dkk., “Linear dynamic separating axis algorithm for continuous collision detection,” *Journal of Computer-Aided Design & Computer Graphics*, vol. 36, no. 10, pp. 1647–1652, 2024, doi: 10.3724/SP.J.1089.2024.20070.
[5] C. Ericson, *Real-Time Collision Detection*. San Francisco, CA: Morgan Kaufmann, 2004.
[6] P. Pahruddin, S. Lailiyah, dan D. A. Setiawan, “Application of collision detection in Arjuna's Adventure game,” *TEPIAN*, vol. 4, no. 1, pp. 45–51, 2023, doi: 10.51967/tepian.v4i1.2232.
[7] N. A. Nayottama, F. S. Wahyuni, dan H. Z. Zahro, “Development of the 3D game ‘Lavender’s Warmth’ using the collision detection method,” *Jurnal Informatika dan Sains*, vol. 8, no. 2, pp. 246–252, 2025, doi: 10.31326/jisa.v8i2.2558.
[8] Andi dkk., “Game development ‘Kill Corona Virus’ for education about vaccination using finite state machine and collision detection,” *KINETIK: Game Technology, Information System, Computer Network, Computing, Electronics, and Control*, vol. 7, no. 4, pp. 317–326, 2022, doi: 10.22219/kinetik.v7i4.1470.
[9] D. N. Yohanes dan N. Rochmawati, “Implementasi algoritma collision detection dan A\* (A Star) pada non-player character game World of New Normal,” *Journal of Informatics and Computer Science*, vol. 3, no. 3, pp. 322–333, 2022, doi: 10.26740/jinacs.v3n03.p322-333.
[10] Chandra dkk., “Permainan Monster Defence dengan metode collision detection dan boids sebagai media edukasi pengenalan warna bagi anak-anak,” *Jurnal Armada Informatika*, vol. 8, no. 1, pp. 1–7, 2024, doi: 10.36520/jai.v8i1.94.
[11] F. Ardiansyah dkk., “Pengembangan game Up 2 Down Birdie melalui integrasi algoritma Circle Collision Detection menggunakan platform Scratch,” *JATI: Jurnal Mahasiswa Teknik Informatika*, vol. 10, no. 3, pp. 4353–4358, 2026, doi: 10.36040/jati.v10i3.18028.
[12] D. Lee dkk., “ARGo: Augmented reality-based mobile Go stone collision game,” *Virtual Reality*, vol. 28, art. no. 37, 2024, doi: 10.1007/s10055-023-00919-4.
[13] D. D. S. Fatimah, E. Satria, dan F. Hermawan, “Penerapan finite state machine pada Alpha Utopia menggunakan metode Game Development Life Cycle,” *Jurnal Algoritma*, vol. 20, no. 1, pp. 120–128, 2023, doi: 10.33364/algoritma/v.20-1.1269.
[14] S. R. Fauzy, Asriyanik, dan F. F. Azzahra, “Implementasi Game Development Life Cycle dalam pembuatan game Buana Ruh,” *Indexia*, vol. 5, no. 1, pp. 19–34, 2023, doi: 10.30587/indexia.v5i01.5215.
[15] J. A. Widjaja dkk., “Utilizing Game Development Life Cycle method to develop an educational game for basic mathematics using Unity 2D game engine,” *International Journal of Computer Science and Information Technology*, vol. 1, no. 1, pp. 20–30, 2024, doi: 10.55123/ijisit.v1i1.6.
[16] M. Micheal dan F. Simanjuntak, “Perancangan game FPP Mountain Climbing Life Simulation menggunakan metode GDLC,” *Computer Based Information System Journal*, vol. 12, no. 1, pp. 1–11, 2024, doi: 10.33884/cbis.v12i1.8167.
[17] M. R. Giandhani dan R. Elsen, “Rancang bangun game Aim Trainer untuk pemain game FPS menggunakan game engine Unity,” *Jurnal Algoritma*, vol. 22, no. 1, pp. 434–446, 2025, doi: 10.33364/algoritma/v.22-1.1725.
[18] G. Fiedler, “Fix Your Timestep!,” *Gaffer on Games*, Jun. 10, 2004. [Online]. Available: https://gafferongames.com/post/fix_your_timestep/. Accessed: Sep. 29, 2026.
[19] Node.js contributors, “Performance measurement APIs,” *Node.js v24.21.0 Documentation*. [Online]. Available: https://nodejs.org/download/release/v24.21.0/docs/api/perf_hooks.html. Accessed: Sep. 29, 2026.
[20] Node.js contributors, “OS and Process APIs,” *Node.js v24.21.0 Documentation*. [Online]. Available: https://nodejs.org/download/release/v24.21.0/docs/api/os.html; https://nodejs.org/download/release/v24.21.0/docs/api/process.html. Accessed: Sep. 29, 2026.
