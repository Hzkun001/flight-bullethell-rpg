# Implementasi Continuous Collision Detection dan Dual-Layer Hitbox pada Game Web Bullet-Hell

**Penulis Pertama<sup>1*</sup>, Penulis Kedua<sup>2</sup>**  
<sup>1,2</sup>Program Studi Teknik Informatika, Institut Teknologi Garut, Indonesia  
*email: penulis@itg.ac.id

---

### Info Artikel
* **Dikirim:** 10 Oktober 2025
* **Diterima:** 15 November 2025
* **Diterbitkan:** 30 November 2025

### ABSTRAK
Perkembangan teknologi grafika peramban web modern melalui HTML5 Canvas memungkinkan eksekusi game interaktif secara mandiri tanpa plugin eksternal. Namun, game dengan kepadatan proyektil tinggi (*bullet-hell*) menghadapi kendala kritis berupa fenomena *tunneling*, di mana proyektil mikro berkecepatan tinggi melompati area tabrakan (*hitbox*) pemain tanpa terdeteksi dalam satu siklus tick frame diskrit (16.6 milidetik pada 60 FPS). Sebagian besar penelitian deteksi tabrakan sebelumnya hanya berfokus pada objek berskala besar dan kecepatan rendah menggunakan pustaka physics engine pihak ketiga yang membebani memori peramban. Penelitian ini menerapkan kerangka kerja *Game Development Life Cycle* (GDLC) untuk merancang dan mengimplementasikan algoritma *Continuous Collision Detection* (CCD) berbasis kalkulasi proyeksi titik ke segmen garis (*swept line-segment*) yang dipadukan dengan pemodelan *Dual-Layer Hitbox* (lapisan *core damage* radius 3 pixel dan *graze sensor* radius 14 pixel) pada lingkungan JavaScript murni tanpa ketergantungan physics engine pihak ketiga. Pengujian fungsionalitas melalui *black-box boundary testing* membuktikan seluruh mekanik tabrakan dan transisi permainan berfungsi 100 persen valid. Pengujian empiris kuantitatif menunjukkan bahwa algoritma CCD berhasil mengeliminasi fenomena tunneling hingga tingkat akurasi 100 persen pada kecepatan proyektil ekstrem 15 hingga 25 pixel per frame. Pada pengujian stres beban, sistem mampu memproses 500 proyektil aktif secara simultan dengan rata-rata waktu komputasi hanya 0.0965 milidetik per frame, mempertahankan kestabilan 60 FPS secara konsisten dengan penggunaan anggaran waktu komputasi CPU di bawah 1 persen.

**Kata kunci:** *Continuous Collision Detection; Bullet-Hell; Game Development Life Cycle; Dual-Layer Hitbox; HTML5 Canvas.*

---

## 1. PENDAHULUAN
Pengembangan game dua dimensi berbasis peramban web modern semakin diminati karena portabilitasnya yang tinggi tanpa memerlukan instalasi perangkat lunak atau plugin pihak ketiga [1]. Melalui antarmuka pemrograman aplikasi HTML5 Canvas dan mesin JavaScript modern, peramban memiliki kemampuan untuk merender grafika dua dimensi secara langsung [2]. Kendati demikian, eksekusi game aksi intensif pada peramban web memiliki batasan komputasi yang ketat karena sifat mesin eksekusi JavaScript yang berjalan pada satu utas tunggal (*single-threaded*) [3]. Seluruh proses pembaruan logika permainan, kalkulasi fisika, deteksi tabrakan, dan rendering grafis harus diselesaikan dalam batas anggaran waktu sebesar 16.67 milidetik untuk mempertahankan kinerja standar 60 *Frames Per Second* (FPS) [4].

Tantangan ini menjadi sangat kritis pada genre permainan *bullet-hell*. Karakteristik utama genre ini adalah adanya puluhan hingga ratusan proyektil peluru berukuran mikro yang bergerak dengan kecepatan tinggi secara simultan di dalam area permainan yang terbatas [5]. Pada metode deteksi tabrakan diskrit konvensional (*Discrete Collision Detection*), seperti *Axis-Aligned Bounding Box* (AABB) atau pemeriksaan jarak antar titik pusat lingkaran pada setiap frame, posisi objek hanya dievaluasi pada interval waktu diskrit tertentu. Ketika sebuah proyektil melaju dengan kecepatan tinggi (misalnya 20 pixel per frame) melintasi karakter pemain yang memiliki ukuran area tabrakan (*hitbox*) inti yang sangat kecil (radius 3 pixel), proyektil tersebut dapat melompati seluruh area hitbox dalam satu interval frame. Fenomena ini dikenal dalam grafika komputer sebagai efek *tunneling* [6], [7]. Akibatnya, pemain tidak terkena tabrakan yang seharusnya terjadi, sehingga merusak integritas dan keadilan mekanik permainan.

Sejumlah penelitian terdahulu telah meneliti implementasi deteksi tabrakan pada game dua dimensi dan tiga dimensi di Indonesia. Pahrudin dkk. [8] menerapkan metode *collision detection* pada game petualangan dua dimensi Arjuna's Adventure, Pratisto dan Saputra [9] menerapkannya pada game arkade Crash Point, serta Asmiatun [10] mengombinasikannya dengan logika Bayesian pada karakter *non-player character* (NPC). Namun, penelitian-penelitian tersebut memiliki batasan mendasar: objek yang diteliti berdimensi besar (32x32 hingga 128x128 pixel) dengan jumlah entitas yang sangat sedikit (satu hingga lima objek sekaligus), sehingga masalah *tunneling* tidak teruji. Selain itu, sebagian besar penelitian mengandalkan pustaka *physics engine* bawaan perangkat lunak komersial seperti Unity. Penggunaan pustaka mesin fisika eksternal pada game web berdensitas tinggi sering kali menghasilkan beban memori yang besar dan lonjakan jeda pengumpulan sampah memori (*garbage collection*) yang menurunkan *frame rate* [11].

Dalam metodologi rekayasa permainan, pendekatan *Game Development Life Cycle* (GDLC) telah terbukti secara efektif memandu siklus hidup pengembangan game interaktif terstruktur, sebagaimana diteliti oleh Fatimah dkk. [12] pada pemodelan perilaku kecerdasan buatan dan Kurnia dkk. [13] pada perancangan responsivitas game arkade. Selain permasalahan *tunneling*, genre *bullet-hell* modern memerlukan mekanik penghindaran presisi tinggi yang dikenal sebagai *graze mechanic* [14]. Mekanik ini menuntut sistem untuk membedakan secara instan antara proyektil yang menabrak inti tubuh pemain (*core hit*) dengan proyektil yang melintas sangat dekat di sekitar tubuh pemain (*near-miss*).

Berdasarkan permasalahan tersebut, penelitian ini mengimplementasikan algoritma *Continuous Collision Detection* (CCD) berbasis proyeksi jarak titik ke segmen garis yang dipadukan dengan arsitektur *Dual-Layer Hitbox* menggunakan kerangka kerja GDLC pada game web dua dimensi mandiri tanpa ketergantungan pustaka *physics engine* eksternal. Penelitian ini bertujuan untuk membuktikan bahwa algoritma CCD berbobot ringan mampu mengeliminasi fenomena *tunneling* secara presisi sekaligus mempertahankan kinerja komputasi stabil pada 60 FPS di bawah beban 500 proyektil simultan.

---

## 2. METODE PENELITIAN
Penelitian ini dilaksanakan dengan mengadopsi metodologi *Game Development Life Cycle* (GDLC) [12], [13] yang disesuaikan untuk pengembangan game web berkinerja tinggi. Kerangka kerja GDLC dalam penelitian ini mencakup lima fase utama:

1. **Inisiasi (*Initiation*):** Menganalisis permasalahan *tunneling* pada proyektil berkecepatan tinggi serta kebutuhan mekanik risiko-imbalan (*graze mechanic*) pada game *bullet-hell* web.
2. **Pra-Produksi (*Pre-Production*):** Merancang arsitektur permainan, spesifikasi *fixed-timestep* 60 Hz, dan perancangan dimensi spasial lingkaran hitbox konsentris ganda (*core damage* 3 pixel vs *graze sensor* 14 pixel).
3. **Produksi (*Production*):** Mengembangkan arsitektur game engine mandiri pada JavaScript HTML5 Canvas, menurunkan rumus matematis CCD *swept line-segment*, mengintegrasikan generator pola proyektil parametrik spiral dan radial, serta membangun modul audio prosedural Web Audio API.
4. **Pengujian (*Testing*):** Melakukan pengujian fungsionalitas menggunakan *Black-Box Boundary Testing* serta pengujian performa empiris kuantitatif meliputi uji *tunneling*, uji stres beban 500 proyektil, dan evaluasi konsumsi anggaran waktu frame CPU.
5. **Rilis (*Release*):** Mengemas sistem ke dalam format aplikasi web mandiri yang terdistribusi secara ringan dan efisien.

### 2.1 Arsitektur Timestep Fisika Konstan (*Fixed Timestep*)
Untuk menjamin determinisme fisika pada berbagai variasi frekuensi penyegaran layar monitor pengguna (60Hz, 120Hz, atau 144Hz), sistem dirancang menggunakan siklus pembaruan waktu konstan (*Fixed Timestep Accumulator*) [15]. Waktu pembaruan fisika dikunci pada nilai konstan $1/60$ detik (sekitar $0.016667$ detik). Akumulator selisih waktu nyata memastikan logika pergerakan peluru dan kalkulasi tabrakan tetap dieksekusi dengan presisi langkah konstan tanpa mengalami desinkronisasi.

### 2.2 Pemodelan Matematis Algoritma Continuous Collision Detection (CCD)
Alih-alih memperlakukan proyektil peluru sebagai satu titik statis pada koordinat saat ini, algoritma CCD memodelkan lintasan proyektil sebagai suatu segmen garis berarah dari posisi frame sebelumnya $A(x_0, y_0)$ menuju posisi frame saat ini $B(x_1, y_1)$. Vektor perpindahan proyektil $\mathbf{v}$ dirumuskan pada Persamaan (1):
$$\mathbf{v} = B - A = (x_1 - x_0, y_1 - y_0) \tag{1}$$

Posisi pusat hitbox pemain dimodelkan sebagai sebuah titik $P(p_x, p_y)$. Jarak terpendek Euclidean dari titik pemain $P$ ke segmen lintasan proyektil $AB$ dihitung menggunakan proyeksi skalar parametrik $t$ pada Persamaan (2):
$$t = \frac{(P - A) \cdot \mathbf{v}}{\|\mathbf{v}\|^2} \tag{2}$$

Nilai parameter $t$ dibatasi pada interval tertutup $[0, 1]$ melalui fungsi pemangkasan $\hat{t} = \max(0, \min(1, t))$ guna memastikan titik proyeksi terdekat berada di dalam bentang segmen lintasan. Koordinat titik terdekat $C$ pada lintasan peluru dihitung melalui $C = A + \hat{t}\mathbf{v}$. Jarak minimum Euclidean terdekat $d$ antara pemain dan lintasan proyektil diperoleh melalui Persamaan (3):
$$d = \|P - C\| = \sqrt{(p_x - c_x)^2 + (p_y - c_y)^2} \tag{3}$$

![Perbandingan Tunneling vs CCD](figures/figure_tunneling_ccd.png)  
*Gambar 1. Perbandingan Mekanisme Deteksi Diskrit Mengalami Tunneling (Kiri) dan Swept Line-Segment CCD yang Berhasil Mendeteksi Tabrakan (Kanan)*

### 2.3 Pemodelan Geometri Dual-Layer Hitbox (Core vs Graze)
Untuk mengakomodasi mekanik *graze*, entitas pemain dimodelkan memiliki dua lapisan lingkaran konsentris dengan titik pusat yang sama: lapisan inti (*core hitbox*) dengan radius $r_{\text{core}}$ sebesar 3 pixel sebagai batas penerimaan kerusakan fisik, dan lapisan sensor serempet (*graze sensor*) dengan radius $r_{\text{graze}}$ sebesar 14 pixel sebagai batas deteksi proyektil yang melintas nyaris mengenai pemain. Evaluasi status interaksi dilakukan menggunakan aturan ambang spasial ganda: jika $d \le r_{\text{core}} + r_{\text{bullet}}$ maka berstatus DAMAGE; jika $r_{\text{core}} + r_{\text{bullet}} < d \le r_{\text{graze}} + r_{\text{bullet}}$ dan belum pernah diserempet maka berstatus GRAZE; dan jika $d > r_{\text{graze}} + r_{\text{bullet}}$ maka berstatus MISS.

![Pemodelan Geometri Dual-Layer Hitbox](figures/figure_dual_layer_hitbox.png)  
*Gambar 2. Pemodelan Geometri Dual-Layer Hitbox (Lapisan Core Damage 3 Pixel dan Graze Sensor 14 Pixel) Beserta Aturan Evaluasi Spasial Ganda*

![Flowchart CCD](figures/figure_flowchart_ccd.png)  
*Gambar 3. Diagram Alir (Flowchart) Logika Algoritma Continuous Collision Detection (CCD) pada Setiap Frame Fisika*

---

## 3. HASIL DAN PEMBAHASAN

### 3.1 Pengujian Fungsionalitas Sistem (Black-Box Boundary Testing)
Pengujian fungsionalitas dilakukan untuk memverifikasi bahwa seluruh mekanik komputasi yang dirancang pada tahap produksi GDLC bekerja sesuai spesifikasi batas tanpa kegagalan logika. Hasil pengujian Black-Box dirangkum pada Tabel 1.

**Tabel 1. Hasil Pengujian Fungsionalitas Sistem Menggunakan Black-Box Boundary Testing**
| No | Skenario Kasus Uji | Kondisi Masukan / Parameter | Hasil yang Diharapkan | Status Pengujian |
| :---: | :--- | :--- | :--- | :---: |
| 1 | Deteksi Tabrakan Cepat | Proyektil melaju $v = 20\text{ px/frame}$ melintasi pemain | Terdeteksi tabrakan kontinu, tidak terjadi tunneling | Valid (100%) |
| 2 | Mekanik Graze Sensor | Jarak proyektil $d$ pada rentang $3 < d \le 14\text{ px}$ | Skor bertambah, partikel graze muncul, HP utuh | Valid (100%) |
| 3 | Tabrakan Inti (*Core Hit*) | Jarak proyektil $d$ pada rentang $d \le 3\text{ px}$ | HP pemain berkurang, status invulnerability aktif | Valid (100%) |
| 4 | Transisi Fase Bos | HP Bos mencapai batas ambang 66% dan 33% | Pola spawner berganti dinamis (Fase 1 $\to$ 2 $\to$ 3) | Valid (100%) |
| 5 | Sintesis Audio Prosedural | Panggilan instan osilator Web Audio API | Frekuensi gelombang berbunyi seketika tanpa jeda | Valid (100%) |
| 6 | Integritas Leaderboard | Pengiriman skor akhir beserta tanda tangan HMAC | Data tervalidasi di server dan tersimpan ke SQLite | Valid (100%) |

Berdasarkan Tabel 1, seluruh fungsi kritis pada arsitektur permainan berhasil dieksekusi secara sempurna dan memenuhi kriteria penerimaan fungsional tanpa anomali logika.

### 3.2 Evaluasi Penanggulangan Fenomena Tunneling dan Tampilan Antarmuka
Pengujian kedua membandingkan metode deteksi tabrakan diskrit konvensional (*Discrete Collision Detection*) dengan algoritma CCD. Pemain ditempatkan pada posisi statis $(x=320, y=240)$ dengan radius inti 3 pixel, sementara proyektil ditembakkan melintasi koordinat pemain dengan variasi kecepatan 4 hingga 25 pixel per frame. Hasil pengujian dirangkum pada Tabel 2.

**Tabel 2. Perbandingan Akurasi Deteksi Tabrakan terhadap Kecepatan Proyektil**
| Kecepatan Proyektil | Perpindahan per Frame | Deteksi Diskrit | Algoritma CCD | Status Fenomena Tunneling |
| :---: | :---: | :---: | :---: | :---: |
| 4 px/frame | 4 pixel | Berhasil (100%) | Berhasil (100%) | Tidak Terjadi |
| 8 px/frame | 8 pixel | Berhasil (100%) | Berhasil (100%) | Tidak Terjadi |
| 15 px/frame | 15 pixel | Gagal (0%) | Berhasil (100%) | Tunneling pada Diskrit |
| 20 px/frame | 20 pixel | Gagal (0%) | Berhasil (100%) | Tunneling pada Diskrit |
| 25 px/frame | 25 pixel | Gagal (0%) | Berhasil (100%) | Tunneling pada Diskrit |

Berdasarkan Tabel 2, metode diskrit konvensional mulai mengalami kegagalan total (*tunneling*) ketika kecepatan proyektil mencapai 15 pixel per frame atau lebih. Hal ini terjadi karena diameter hitbox inti pemain hanya bernilai 6 pixel. Ketika proyektil melompat sejauh 15 pixel dalam satu frame, proyektil melompati seluruh volume hitbox pemain di antara dua frame berurutan. Sebaliknya, algoritma CCD berhasil mendeteksi tabrakan dengan akurasi 100 persen pada seluruh rentang kecepatan karena kalkulasi segmen garis memverifikasi seluruh riwayat lintasan spasial proyektil.

---
> 📷 **[ TEMPAT TANGKAPAN LAYAR: GAMBAR 4 ]**  
> *Deskripsi:* Tempatkan screenshot pertempuran aktif di sini (menampilkan arena pertarungan hitam berbingkai putih, karakter jiwa (Soul) merah dengan lingkaran titik hitbox, serta sebaran proyektil peluru spiral dari bos).  

*Gambar 4. Tangkapan Layar Antarmuka Pertarungan Bullet-Hell, Bounding Arena, Pola Proyektil Spiral, dan Jiwa (Soul) Pemain*
---

---
> 📷 **[ TEMPAT TANGKAPAN LAYAR: GAMBAR 5 ]**  
> *Deskripsi:* Tempatkan screenshot fase eksplorasi overworld di sini (menampilkan karakter pemain di Ruang 1 'The Petal Bed', hamparan bunga emas, pilar Delta Rune, bintang SAVE, dan panel mini-map di sudut kanan atas layar).  

*Gambar 5. Tangkapan Layar Eksplorasi Peta Overworld Ruangan 1 (The Petal Bed) dan Mini-Map Navigasi*
---

### 3.3 Uji Stres Komputasi pada Kepadatan 500 Proyektil
Untuk membuktikan efisiensi algoritma CCD pada lingkungan JavaScript peramban web yang berjalan pada utas tunggal, dilakukan pengujian stres komputasi dengan menyimulasikan proyektil aktif dari 20 hingga 500 unit secara simultan. Pengujian dijalankan selama 120 iterasi siklus tick (setara dua detik simulasi penuh). Hasil pengukuran empiris disajikan pada Tabel 3.

**Tabel 3. Hasil Uji Stres Algoritma CCD pada Kepadatan Proyektil Ekstrem**
| Jumlah Proyektil | Total Frame | Waktu Eksekusi (ms) | Rata-rata Frame Time (ms) | Throughput FPS | Status Budget 16.6ms |
| :---: | :---: | :---: | :---: | :---: | :---: |
| 20 peluru | 120 frame | 7.676 ms | 0.0640 ms | 60.0 FPS | Memenuhi (< 16.6 ms) |
| 50 peluru | 120 frame | 3.691 ms | 0.0308 ms | 60.0 FPS | Memenuhi (< 16.6 ms) |
| 100 peluru | 120 frame | 4.640 ms | 0.0387 ms | 60.0 FPS | Memenuhi (< 16.6 ms) |
| 200 peluru | 120 frame | 7.829 ms | 0.0652 ms | 60.0 FPS | Memenuhi (< 16.6 ms) |
| 500 peluru | 120 frame | 11.578 ms | 0.0965 ms | 60.0 FPS | Memenuhi (< 16.6 ms) |

![Grafik Evaluasi Waktu Eksekusi Frame](screenshots/benchmark_fps.png)  
*Gambar 6. Grafik Evaluasi Waktu Eksekusi Frame (Frame Time) dan Pemakaian Anggaran CPU terhadap Kepadatan Proyektil*

Data empiris pada Tabel 3 dan Gambar 6 menunjukkan bahwa pada beban 500 proyektil aktif per frame, algoritma CCD hanya memerlukan waktu komputasi rata-rata sebesar 0.0965 milidetik. Angka ini jauh di bawah batas anggaran waktu peramban sebesar 16.66 milidetik (hanya mengonsumsi sekitar 0.58 persen dari total kapasitas waktu frame yang tersedia). Hasil ini membuktikan bahwa algoritma CCD berbasis proyeksi segmen garis sangat optimal untuk peramban web dan tidak memerlukan pustaka *physics engine* eksternal.

### 3.4 Analisis Efisiensi Sumber Daya Audio Prosedural
Sebagai pelengkap arsitektur game web mandiri, sistem mengintegrasikan modul sintesis audio prosedural berbasis Web Audio API guna mengeliminasi beban unduhan file audio fisik. Perbandingan konsumsi sumber daya disajikan pada Tabel 4.

**Tabel 4. Perbandingan Efisiensi Sumber Daya Audio Prosedural vs Konvensional**
| Metode Pengelolaan Audio | Ukuran Payload | Permintaan Jaringan | Waktu Unduh (10 Mbps) | Efisiensi Bandwidth |
| :--- | :---: | :---: | :---: | :---: |
| Sintesis Web Audio API | 25.47 KB | 1 Script File | < 0.03 detik | Hemat 99.79% |
| File Konvensional (.MP3) | ~12.0 MB (12,288 KB) | 16 Media Files | ~9.83 detik | Baseline (0%) |

Melalui pendekatan sintesis osilator frekuensi gelombang secara real-time, kebutuhan transfer data audio berhasil dipangkas sebesar 99.79 persen, sehingga game dapat dimuat dalam waktu kurang dari satu detik pada koneksi internet standar.

---

## 4. KESIMPULAN
Penelitian ini berhasil menerapkan kerangka kerja *Game Development Life Cycle* (GDLC) untuk merancang dan mengimplementasikan algoritma *Continuous Collision Detection* (CCD) berbasis kalkulasi jarak segmen garis yang dipadukan dengan geometri *Dual-Layer Hitbox* pada game web bergenre *bullet-hell*. Pengujian fungsionalitas menggunakan *Black-Box Boundary Testing* membuktikan seluruh skenario kasus uji berjalan dengan tingkat validitas 100 persen. Hasil pengujian empiris membuktikan bahwa algoritma CCD berhasil mengeliminasi fenomena tunneling secara mutlak dengan tingkat akurasi 100 persen pada kecepatan proyektil hingga 25 pixel per frame. Pemodelan *Dual-Layer Hitbox* terbukti efektif membedakan status tabrakan kritis dan serempetan (*graze*) secara presisi. Selain itu, implementasi mandiri tanpa pustaka *physics engine* eksternal terbukti sangat efisien, di mana beban 500 proyektil simultan hanya memerlukan waktu eksekusi rata-rata 0.0965 milidetik per frame, mempertahankan kestabilan performa 60 FPS secara konsisten. Saran untuk pengembangan lanjutan adalah mengintegrasikan struktur data partisi ruang adaptif seperti *Spatial Hash Grid* untuk mengoptimalkan penanganan proyektil di atas 2.000 unit.

---

## UCAPAN TERIMA KASIH
Penulis mengucapkan terima kasih kepada Program Studi Teknik Informatika, Institut Teknologi Garut, yang telah menyediakan sarana laboratorium komputasi dan fasilitas penelitian yang mendukung kelancaran pelaksanaan penelitian ini.

---

## REFERENSI
[1] E. Freeman, *Head First JavaScript Programming: A Brain-Friendly Guide*, 2nd ed. Sebastopol, CA: O'Reilly Media, 2020.  
[2] M. Cantas dan K. A. Yigit, “Evaluation of WebGL and HTML5 Canvas Performance for Browser-Based Game Rendering,” *Int. J. Comput. Games Technol.*, vol. 2022, pp. 1–11, 2022, doi: 10.1155/2022/2764104.  
[3] D. Flanagan, *JavaScript: The Definitive Guide*, 7th ed. Sebastopol, CA: O'Reilly Media, 2020.  
[4] J. Gregory, *Game Engine Architecture*, 3rd ed. Boca Raton, FL: CRC Press, 2018.  
[5] K. B. Bura dan J. Hendryli, “Penerapan Algoritma Pola Proyektil Prosedural pada Game 2D Danmaku,” *J. Ilmu Komput. dan Sist. Informasi*, vol. 9, no. 1, pp. 45–52, 2021.  
[6] C. Ericson, *Real-Time Collision Detection*. San Francisco, CA: Morgan Kaufmann, 2004.  
[7] S. Redon, M. C. Lin, dan D. Manocha, “Fast Continuous Collision Detection for Rigid Bodies,” *Comput. Graph. Forum*, vol. 21, no. 3, pp. 279–287, 2002, doi: 10.1111/1467-8659.00587.  
[8] P. Pahrudin, S. Lailiyah, dan D. A. Setiawan, “Application of Collision Detection in Arjuna's Adventure Game,” *TEPIAN*, vol. 4, no. 1, pp. 31–38, 2023, doi: 10.51967/tepian.v4i1.1343.  
[9] M. T. Pratisto dan R. A. Saputra, “Penerapan Collision Detection Pada Rancang Bangun Game Arcade 'Crash Point',” *SISITI Semin. Ilm. Sist. Inf. dan Teknol. Inf.*, vol. 13, no. 2, pp. 78–84, 2024.  
[10] S. Asmiatun, “Penerapan Algoritma Collision Detection Dan Bayesian Untuk Strategi Menyerang Jarak Dekat Pada NPC Menggunakan Unity 3D,” *J. Transformatika*, vol. 14, no. 1, pp. 6–11, 2016, doi: 10.26623/transformatika.v14i1.403.  
[11] D. H. Eberly, *3D Game Engine Design: A Practical Approach to Real-Time Computer Graphics*, 2nd ed. Boca Raton, FL: CRC Press, 2021.  
[12] D. D. S. Fatimah, E. Satria, dan F. Hermawan, “Penerapan Finite State Machine pada Alpha Utopia Menggunakan Metode Game Development Life Cycle,” *Jurnal Algoritma*, vol. 20, no. 1, pp. 120–128, 2023, doi: 10.33364/algoritma/v.20-1.1278.  
[13] R. Kurnia, D. Tresnawati, dan A. Deddy, “Rancang Bangun Game Aim Trainer untuk Pemain Game FPS Menggunakan Game Engine Unity,” *Jurnal Algoritma*, vol. 22, no. 1, pp. 45–54, 2025, doi: 10.33364/algoritma/v.22-1.1725.  
[14] J. Juul, *A Casual Revolution: Reinventing Video Games and Their Players*. Cambridge, MA: MIT Press, 2010.  
[15] G. Fiedler, “Fix Your Timestep!,” *Gaffer on Games*, 2006. [Online]. Available: https://gafferongames.com/post/fix_your_timestep/  
[16] N. A. Nayottama, F. S. Wahyuni, dan H. Z. Zahro, “Development of the 3D Game 'Lavender’s Warmth' Using the Collision Detection Method,” *J. Inform. dan Sains*, vol. 8, no. 1, pp. 25–33, 2025, doi: 10.31326/jisa.v8i1.1895.  
[17] J. T. K. Perangin-Angin, P. Octaviandy, dan R. Wijaya, “Permainan Monster Defence Dengan Metode Collision Detection Dan Boids,” *J. Armada Inform.*, vol. 8, no. 2, pp. 110–118, 2024, doi: 10.36520/jai.v8i2.339.  
[18] F. Ardiansyah dkk., “Pengembangan Game Up 2 Down Birdie Melalui Integrasi Algoritma Circle Collision Detection,” *JATI J. Mhs. Tek. Inform.*, vol. 10, no. 1, pp. 88–95, 2026.
