# Salinan teks naskah revisi (draf)

Implementasi Continuous Collision Detection dan Sistem Hitbox Dua Zona pada gim Bullet-Hell Berbasis Web

Info Artikel |  | ABSTRAK
Dikirim: 30 September 2026Diterima: Diterbitkan:  |  | Pada simulasi diskret, proyektil dapat melintasi hitbox pemain sebelum posisi berikutnya diperiksa (tunneling). Penelitian ini mendokumentasikan penerapan continuous collision detection (CCD) berbasis jarak titik-ke-segmen untuk proyektil lingkaran dengan hitbox inti dan sensor graze pada gim bullet-hell berbasis web. Radius proyektil diperhitungkan pada kedua ambang kontak. Pada tahap ulasan, 17 kasus deterministik diuji melalui assertion, meliputi sapuan 60 piksel, kontak inti dan graze, segmen nol, batas kedua zona, lintasan diagonal, lintasan meleset, perpindahan pemain, dan pencegahan graze berulang. Sebanyak 15 kasus memenuhi kriteria; dua kasus gerak pemain menunjukkan kontak semu atau kontak awal yang terlewat karena metode belum menghitung lintasan relatif. Benchmark historis pada 20–500 proyektil diam menggunakan 30 pembaruan pemanasan dan 15 ulangan, masing-masing 120 pembaruan. Pada Node.js 24.21.0, Linux 7.2.7-arch1-1 x86-64, dan Intel Core i3-1005G1 1,20 GHz, median untuk 500 proyektil adalah 0,0186 ms per pembaruan (rentang 0,0116–0,0491 ms). Hasil ini terbatas pada konfigurasi tersebut dan tidak mengukur lintasan sapuan bergerak atau render peramban. Kontribusi penelitian berupa dokumentasi implementasi dua ambang kontak beserta pengujian dan batasannya.
Kata kunci:Bullet-hell;Continuous collision detection;Game web;Graze;Hitbox. |  |

1. PENDAHULUAN

Pada simulasi game dua dimensi, interaksi objek sering ditentukan dengan memeriksa apakah bentuk atau batasnya saling tumpang tindih [1]. Pemeriksaan itu hanya memberi informasi pada posisi yang sedang diperiksa. Jika proyektil bergerak melampaui ukuran hitbox di antara dua langkah simulasi, lintasannya bisa melewati pemain tanpa kedua posisi ujung menunjukkan tumpang tindih. Kejadian ini disebut tunneling dan menjadi perhatian saat permainan memakai proyektil kecil dengan kecepatan tinggi [2], [3], [4], [5].

CCD memeriksa gerak selama interval simulasi sehingga evaluasi tidak terbatas pada posisi akhir. Pendekatan yang dirujuk mencakup swept-volume signed distance field, pengujian paritas akar eksak, dan sumbu pemisah dinamis [2], [3], [4]. Implementasi dalam penelitian ini dibatasi pada proyektil lingkaran yang bergerak translasi terhadap pusat pemain yang diperlakukan tetap pada posisi saat pemeriksaan. Jarak titik-ke-segmen digunakan untuk membedakan kontak inti dan graze, tanpa pustaka fisika eksternal. Dengan demikian, kontribusinya adalah penerapan dan pengujian dua ambang kontak pada mesin gim web, bukan algoritma umum untuk semua bentuk objek atau CCD relatif dua objek bergerak.

Publikasi tentang collision detection dalam game menerapkannya pada mekanik dan konteks permainan yang beragam [6], [7], [8], [9], [10], [11], [12]. Rujukan lain membahas pengembangan game melalui GDLC, termasuk game edukasi dan permainan peran [13], [14], [15], [16]; satu studi berfokus pada perancangan aim trainer [17]. Naskah ini memusatkan kajian pada lintasan proyektil terhadap dua zona di sekitar posisi pemain. Zona inti menjalankan respons kontak sesuai tipe proyektil, sementara zona luar mencatat graze paling banyak satu kali per proyektil.

Pertanyaan penelitian yang dijawab ialah apakah pemeriksaan segmen mendeteksi lintasan uji yang melintasi pemain, apakah dua ambang hitbox mengklasifikasikan kontak inti dan graze sesuai kriteria, serta berapa waktu pembaruan mesin pada benchmark lokal dengan proyektil diam. Sumbangan praktis penelitian ini berupa dokumentasi implementasi jarak titik-ke-segmen, pengujian kasus terpilih, dan pelaporan batas benchmark. Hasilnya tidak mengukur kinerja lintasan bergerak atau membuktikan kestabilan 60 FPS di peramban.

2. METODE PENELITIAN

2.1 Rancangan sistem

Objek yang dikaji adalah pembaruan mesin proyektil pada game web berbasis JavaScript melalui implementasi dan pengujian perangkat lunak. Waktu simulasi dikelola dengan akumulator dan langkah fisika tetap Δt = 1/60 detik [18]. Sebelum proyektil dipindahkan, koordinat lamanya dicatat; setelah posisi baru dihitung, kedua koordinat itu menjadi ujung segmen yang diperiksa untuk tabrakan pada langkah tersebut.

2.2 Perhitungan jarak lintasan proyektil

Misalkan posisi proyektil sebelum dan sesudah pembaruan berturut-turut adalah A=(x₀,y₀) dan B=(x₁,y₁), sedangkan pusat pemain adalah P=(pₓ,pᵧ). Vektor perpindahan proyektil adalah:

v = B − A = (x₁ − x₀, y₁ − y₀)  (1)

Proyeksi parametrik titik P pada garis yang melalui A dan B dihitung sebagai:

t = ((P − A) · v) / (v · v)  (2)

Nilai proyeksi dibatasi ke interval segmen, t̂ = max(0,min(1,t)). Titik terdekat pada segmen adalah C=A+t̂v, sehingga jarak minimum menjadi:

d = |P − C| = √((pₓ − cₓ)² + (pᵧ − cᵧ)²) (3)

Ketika A=B, nilai penyebut pada Persamaan (2) menjadi nol; untuk kondisi ini, kode langsung menghitung jarak dari P ke A. Pada proyektil lingkaran berjari-jari rb, kontak inti dicatat bila d ≤ rc + rb, dengan radius inti rc=3 piksel. Kontak di zona luar menghasilkan graze bila rc + rb < d ≤ rg + rb, radius sensor rg=14 piksel, dan proyektil tersebut belum pernah memberi respons graze. Objek balok dan penghalang diperiksa memakai jarak terhadap AABB; pemeriksaan itu terpisah dari uji segmen terhadap lingkaran. Pada setiap pemeriksaan, P adalah posisi pemain saat ini. Implementasi menyapu lintasan proyektil, tetapi tidak memasukkan perpindahan pemain ke dalam segmen relatif.

Skema lintasan uji CCD dengan perpindahan sapuan 60 piksel ditunjukkan pada Gambar 1. Batas pusat proyektil untuk kontak inti dan graze, termasuk radius proyektil 2 piksel, ditunjukkan pada Gambar 2.

Gambar 1: Lintasan uji dari (305, 250) ke (365, 250) melewati pusat pemain (320, 250); kedua ujung berada di luar batas kontak inti 5 piksel.

Gambar 2: Batas pusat proyektil untuk kontak inti dan graze setelah radius proyektil diperhitungkan; contoh d = 10 piksel berada pada zona graze.

2.3 Skenario pengujian

Pengujian fungsional dilakukan secara otomatis menggunakan modul assert pada Node.js, bukan melalui survei pengguna atau pengujian kegunaan. Pengujian melibatkan satu orang penguji yang menjalankan skrip otomatis dan memeriksa hasilnya. Jumlah skenario dan pengulangan eksekusi skrip dibedakan dari jumlah orang yang melakukan pengujian. Pada tahap ulasan, pengujian diperluas menjadi 17 kasus deterministik yang dijalankan terhadap BulletEngine. Empat kasus dasar mencakup sapuan horizontal 60 piksel, graze pada jarak 10 piksel, kontak inti pada jarak 2 piksel, dan segmen nol di pusat pemain. Seluruh kasus menggunakan HP awal 20, DP awal 0, radius inti 3 piksel, radius graze 14 piksel, radius proyektil 2 piksel, serta proyektil putih dengan damage 4. Segmen sapuan 60 piksel pada pengujian tambahan dibentuk langsung dari (305,250) ke (365,250) dalam satu pembaruan; konfigurasi ini menggantikan penataan posisi bertahap pada pengujian awal.

Kasus tambahan memeriksa jarak pada kedua sisi ambang kontak dengan selisih 0,01 piksel, lintasan diagonal, lintasan meleset, gerak pemain dalam satu langkah 1/60 detik, serta graze berulang. Untuk pemain bergerak, kriteria kontak didasarkan pada jarak relatif selama interval, termasuk kontak pada awal interval. Hasil aktual diperiksa melalui jumlah tabrakan, HP, jumlah graze, dan DP. Skrip serta keluaran lengkap disediakan sebagai lampiran pengujian tahap ulasan; dua ketidaksesuaian terhadap kriteria relatif dicatat secara terpisah sebagai batasan.

Benchmark dijalankan dengan tests/benchmark-engine.js. Untuk jumlah 20, 50, 100, 200, dan 500 proyektil, skrip menempatkan objek secara radial sejauh 80 piksel dari pemain. Kecepatan proyektil nol menjaga jumlah objek tetap konstan. Konsekuensinya, setiap pembaruan memeriksa segmen berpanjang nol; benchmark ini tidak mengukur biaya proyeksi untuk lintasan sapuan bergerak. Tiap ulangan mencakup 30 pembaruan pemanasan dan 120 pembaruan terukur, dengan 15 ulangan per jumlah objek. Durasi diukur memakai performance.now() dari modul node:perf_hooks [19]. Nilai tabel adalah median waktu rata-rata per pembaruan dari 15 ulangan serta rentang minimum–maksimum. Assertion memastikan jumlah proyektil tetap utuh selama pengukuran.

2.4 Lingkungan pengukuran

Pengukuran dilakukan pada Node.js 24.21.0, Linux 7.2.7-arch1-1 x86-64, dengan prosesor Intel Core i3-1005G1 1,20 GHz. Versi runtime, sistem operasi, arsitektur, dan model CPU dicatat oleh skrip benchmark [20]. Beban proses lain dan konfigurasi browser tidak dikendalikan; hasil ini hanya menggambarkan satu eksekusi benchmark pada lingkungan tersebut.

3. HASIL DAN PEMBAHASAN

3.1 Pengujian fungsional

Hasil 17 kasus pengujian pada tahap ulasan dirangkum pada Tabel 1. Sebanyak 15 kasus memenuhi kriteria kontak geometris yang ditentukan, sedangkan dua kasus gerak pemain menunjukkan keterbatasan implementasi. Kolom nilai menyatakan (jumlah tabrakan, HP akhir, jumlah graze, DP akhir), dengan HP awal 20 dan DP awal 0.

Tabel 1. Skenario dan kriteria pengujian fungsional

Kasus dan kondisi | Harapan (hit, HP, graze, DP) | Aktual / status
F01 Sapuan horizontal 60 px | [1, 16, 0, 0] | [1, 16, 0, 0] / LULUS
F02 Graze d=10 | [0, 20, 1, 2.5] | [0, 20, 1, 2.5] / LULUS
F03 Inti d=2 | [1, 16, 0, 0] | [1, 16, 0, 0] / LULUS
F04 Segmen nol di pusat | [1, 16, 0, 0] | [1, 16, 0, 0] / LULUS
F05 Sapuan batas d=4.99 | [1, 16, 0, 0] | [1, 16, 0, 0] / LULUS
F06 Sapuan batas d=5 | [1, 16, 0, 0] | [1, 16, 0, 0] / LULUS
F07 Sapuan batas d=5.01 | [0, 20, 1, 2.5] | [0, 20, 1, 2.5] / LULUS
F08 Sapuan batas d=15.99 | [0, 20, 1, 2.5] | [0, 20, 1, 2.5] / LULUS
F09 Sapuan batas d=16 | [0, 20, 1, 2.5] | [0, 20, 1, 2.5] / LULUS
F10 Sapuan batas d=16.01 | [0, 20, 0, 0] | [0, 20, 0, 0] / LULUS
F11 Diagonal melintasi pusat | [1, 16, 0, 0] | [1, 16, 0, 0] / LULUS
F12 Diagonal pada zona graze | [0, 20, 1, 2.5] | [0, 20, 1, 2.5] / LULUS
F13 Lintasan meleset d=30 | [0, 20, 0, 0] | [0, 20, 0, 0] / LULUS
F14 Pemain bergerak masuk inti | [1, 16, 0, 0] | [1, 16, 0, 0] / LULUS
F15 Pemain dan proyektil bergerak sejajar | [0, 20, 1, 2.5] | [1, 16, 0, 0] / BATASAN
F16 Pemain meninggalkan kontak awal | [1, 16, 0, 0] | [0, 20, 1, 2.5] / BATASAN
F17 Graze tidak berulang untuk proyektil sama | [0, 20, 1, 2.5] | [0, 20, 1, 2.5] / LULUS

Kasus F05–F10 memeriksa jarak minimum 4,99; 5,00; 5,01; 15,99; 16,00; dan 16,01 piksel. Kontak tepat pada ambang inti 5 piksel dicatat sebagai hit, sedangkan kontak tepat pada ambang luar 16 piksel dicatat sebagai graze. Kasus F11–F13 mencakup lintasan diagonal yang mengenai inti, diagonal pada zona graze, dan lintasan meleset. F17 memastikan satu proyektil tidak memberikan graze berulang. Seluruh kasus deterministik; tidak digunakan sampel lintasan acak atau analisis statistik.

3.2 Hasil benchmark mesin proyektil

Median waktu pembaruan dan rentang antarulangan untuk lima jumlah proyektil dirangkum pada Tabel 2.

Tabel 2. Waktu pembaruan mesin pada benchmark Node.js (15 ulangan)

Jumlah proyektil | Ulangan | Median waktu per pembaruan (ms) | Rentang min.–maks. (ms)
20 | 15 | 0,0037 | 0,0016–0,0312
50 | 15 | 0,0022 | 0,0018–0,0076
100 | 15 | 0,0037 | 0,0021–0,0059
200 | 15 | 0,0077 | 0,0047–0,0099
500 | 15 | 0,0186 | 0,0116–0,0491

Median waktu tidak naik secara monoton pada beban rendah: nilai 50 proyektil lebih kecil daripada nilai 20 proyektil. Median kemudian meningkat menjadi 0,0186 ms pada 500 proyektil. Rentang antarulangan cukup lebar, terutama untuk beban rendah yang memiliki waktu ukur singkat. Angka ini mengukur keseluruhan BulletEngine.update dengan proyektil diam; karena semua lintasan yang diperiksa berpanjang nol, hasilnya tidak mengukur cabang proyeksi lintasan bergerak secara terpisah. Pengukuran ini juga bukan waktu render browser dan tidak menetapkan batas kapasitas atau jaminan 60 FPS.

3.3 Pembahasan dan keterbatasan

Pada kasus pemain tetap, pemeriksaan segmen mendeteksi lintasan yang melintasi pemain meskipun kedua ujungnya berada di luar inti. Pengujian di sekitar dua ambang juga sesuai dengan aturan d ≤ 5 piksel untuk inti dan 5 < d ≤ 16 piksel untuk graze. Namun, pemeriksaan hanya menggunakan posisi pemain setelah pembaruan. Pada F15, pemain bergerak dari (320,250) ke (323,2;250) dan proyektil dari (326,250) ke (329,2;250); jarak relatif tetap 6 piksel, sehingga semestinya graze, tetapi mesin mencatat hit. Pada F16, proyektil diam di (315,250) semula menyentuh ambang inti pemain pada (320,250). Pemain bergerak ke (323,2;250), sehingga mesin hanya mencatat graze dan melewatkan kontak inti pada awal interval. Kedua kasus ini tidak memenuhi kriteria CCD relatif dan dilaporkan sebagai batasan, bukan keberhasilan pengujian.

Kesimpulan pengujian terbatas pada 17 kasus deterministik dengan radius proyektil 2 piksel dan proyektil putih. Kasus gerak pemain dijalankan melalui satu stepPhysics dengan masukan ke kanan dan kecepatan bawaan 3,2 piksel per langkah. F14 memenuhi kriteria saat pemain masuk ke inti, sedangkan F15 dan F16 menunjukkan bahwa hasil tersebut tidak dapat digeneralisasi ke seluruh gerak pemain. Benchmark tetap merupakan pengukuran historis keseluruhan BulletEngine.update pada satu perangkat dengan proyektil diam; pengujian tambahan tahap ulasan bukan pengukuran ulang benchmark. Hasil benchmark tidak mencakup biaya lintasan nonnol, render Canvas, atau variasi peramban. Pengembangan berikutnya perlu memakai lintasan relatif pemain–proyektil serta menguji variasi radius, kecepatan, dan perangkat.

Gambar 3 dan Gambar 4 memperlihatkan konteks aplikasi tempat mesin proyektil digunakan: arena pertempuran dan area eksplorasi. Keduanya mendokumentasikan tampilan game, bukan keluaran pengujian fungsional atau benchmark.

Gambar 3: Arena pertempuran dengan pola proyektil, indikator graze, dan status CCD.

Gambar 4: Area eksplorasi overworld pada game yang sama.

4. KESIMPULAN

Penelitian ini mendokumentasikan penerapan CCD jarak titik-ke-segmen untuk proyektil lingkaran dengan dua ambang hitbox yang memperhitungkan radius proyektil. Pada tahap ulasan, 15 dari 17 kasus deterministik memenuhi kriteria, mencakup sapuan 60 piksel, kontak inti, graze, segmen nol, batas kontak, lintasan diagonal, lintasan meleset, dan pencegahan graze berulang. Dua kasus gerak pemain memperlihatkan kontak semu dan kontak awal yang terlewat karena perpindahan relatif belum dihitung. Pada benchmark historis proyektil diam, median pembaruan untuk 500 objek adalah 0,0186 ms (rentang 0,0116–0,0491 ms) di Node.js 24.21.0 pada Linux 7.2.7-arch1-1. Nilai tersebut tidak mengukur lintasan sapuan bergerak atau kinerja render peramban.

Penelitian selanjutnya perlu membandingkan CCD dengan deteksi diskret pada lintasan terkontrol, memasukkan gerak pemain ke dalam pemeriksaan relatif, dan mengukur render browser pada perangkat yang ditentukan.

REFERENSI

[1]P. Mileff, “Collision detection in 2D games,” Prod. Syst. Inf. Eng., vol. 11, no. 3, pp. 12–31, 2023, doi: 10.32968/psaie.2023.3.2.

[2]J. Wang, “Implicit swept volume SDF: Enabling continuous collision-free trajectory generation for arbitrary shapes,” ACM Trans. Graph., vol. 43, no. 4, p. 110, 2024, doi: 10.1145/3658181.

[3]B. Wang, “Fast and exact root parity for continuous collision detection,” Comput. Graph. Forum, vol. 41, no. 2, pp. 355–363, 2022, doi: 10.1111/cgf.14479.

[4]R. Zhang, “Linear dynamic separating axis algorithm for continuous collision detection,” J. Comput. Des. Comput. Graph., vol. 36, no. 10, pp. 1647–1652, 2024, doi: 10.3724/SP.J.1089.2024.20070.

[5]C. Ericson, Real-Time Collision Detection. San Francisco, CA: Morgan Kaufmann, 2004.

[6]P. Pahruddin, S. Lailiyah, and D. A. Setiawan, “Application of collision detection in Arjuna’s Adventure game,” TEPIAN, vol. 4, no. 1, pp. 45–51, 2023, doi: 10.51967/tepian.v4i1.2232.

[7]N. A. Nayottama, F. S. Wahyuni, and H. Z. Zahro, “Development of the 3D game ‘Lavender’s Warmth’ using the collision detection method,” J. Inform. dan Sains, vol. 8, no. 2, pp. 246–252, 2025, doi: 10.31326/jisa.v8i2.2558.

[8]Andi, “Game development ‘Kill Corona Virus’ for education about vaccination using finite state machine and collision detection,” Kinet. Game Technol. Inf. Syst. Comput. Network, Comput. Electron. Control, vol. 7, no. 4, pp. 317–326, 2022, doi: 10.22219/kinetik.v7i4.1470.

[9]D. N. Yohanes and N. Rochmawati, “Implementasi algoritma collision detection dan A* (A Star) pada non-player character game World of New Normal,” J. Informatics Comput. Sci., vol. 3, no. 3, pp. 322–333, 2022, doi: 10.26740/jinacs.v3n03.p322-333.

[10]Chandra, “Permainan Monster Defence dengan metode collision detection dan boids sebagai media edukasi pengenalan warna bagi anak-anak,” J. Armada Inform., vol. 8, no. 1, pp. 1–7, 2024, doi: 10.36520/jai.v8i1.94.

[11]F. Ardiansyah, “Pengembangan game Up 2 Down Birdie melalui integrasi algoritma Circle Collision Detection menggunakan platform Scratch,” JATI J. Mhs. Tek. Inform., vol. 10, no. 3, pp. 4353–4358, 2026, doi: 10.36040/jati.v10i3.18028.

[12]D. Lee, “ARGo: Augmented reality-based mobile Go stone collision game,” Virtual Real., vol. 28, p. 37, 2024, doi: 10.1007/s10055-023-00919-4.

[13]D. D. S. Fatimah, E. Satria, and F. Hermawan, “Penerapan finite state machine pada Alpha Utopia menggunakan metode Game Development Life Cycle,” J. Algoritm., vol. 20, no. 1, pp. 120–128, 2023, doi: 10.33364/algoritma/v.20-1.1269.

[14]S. R. Fauzy, Asriyanik, and F. F. Azzahra, “Implementasi Game Development Life Cycle dalam pembuatan game Buana Ruh,” Indexia, vol. 5, no. 1, pp. 19–34, 2023, doi: 10.30587/indexia.v5i01.5215.

[15]J. A. Widjaja, “Utilizing Game Development Life Cycle method to develop an educational game for basic mathematics using Unity 2D game engine,” Int. J. Comput. Sci. Inf. Technol., vol. 1, no. 1, pp. 20–30, 2024, doi: 10.55123/ijisit.v1i1.6.

[16]M. Micheal and F. Simanjuntak, “Perancangan game FPP Mountain Climbing Life Simulation menggunakan metode GDLC,” Comput. Based Inf. Syst. J., vol. 12, no. 1, pp. 1–11, 2024, doi: 10.33884/cbis.v12i1.8167.

[17]M. R. Giandhani and R. Elsen, “Rancang bangun game Aim Trainer untuk pemain game FPS menggunakan game engine Unity,” J. Algoritm., vol. 22, no. 1, pp. 434–446, 2025, doi: 10.33364/algoritma/v.22-1.1725.

[18]G. Fiedler, “Fix Your Timestep!,” 2004. [Online]. Available: https://gafferongames.com/post/fix_your_timestep/

[19]N. j. contributors, “Performance measurement APIs,” 2026. [Online]. Available: https://nodejs.org/download/release/v24.21.0/docs/api/perf_hooks.html

[20]N. j. contributors, “OS and Process APIs,” 2026. [Online]. Available: https://nodejs.org/download/release/v24.21.0/docs/api/os.html
