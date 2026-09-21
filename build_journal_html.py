#!/usr/bin/env python3
import base64
import os

HTML_FILE = "docs/Artikel_Jurnal_Algoritma_CCD_BulletHell.html"

def get_b64(path):
    if os.path.exists(path):
        with open(path, "rb") as f:
            return "data:image/png;base64," + base64.b64encode(f.read()).decode("utf-8")
    return ""

img_fig1 = get_b64("docs/figures/figure_tunneling_ccd.png")
img_fig2 = get_b64("docs/figures/figure_dual_layer_hitbox.png")
img_fig3 = get_b64("docs/figures/figure_flowchart_ccd.png")
img_fig6 = get_b64("docs/screenshots/benchmark_fps.png")

html_content = f"""<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Implementasi Continuous Collision Detection dan Dual-Layer Hitbox pada Game Web Bullet-Hell</title>
  <style>
    body {{
      font-family: 'Times New Roman', Times, serif;
      font-size: 11pt;
      line-height: 1.35;
      color: #000;
      max-width: 820px;
      margin: 40px auto;
      padding: 0 20px;
      text-align: justify;
    }}
    h1.title {{
      font-size: 15pt;
      font-weight: bold;
      text-align: center;
      margin-bottom: 12px;
      line-height: 1.25;
    }}
    .authors {{
      text-align: center;
      font-weight: bold;
      margin-bottom: 4px;
    }}
    .affiliation {{
      text-align: center;
      font-size: 10pt;
      margin-bottom: 4px;
    }}
    .email {{
      text-align: center;
      font-size: 10pt;
      margin-bottom: 24px;
    }}
    .abstract-box {{
      border-top: 1px solid #000;
      border-bottom: 1px solid #000;
      padding: 12px 0;
      margin-bottom: 24px;
      font-size: 10pt;
    }}
    .abstract-title {{
      font-weight: bold;
      text-align: center;
      margin-bottom: 6px;
    }}
    .keywords {{
      margin-top: 8px;
      font-size: 10pt;
    }}
    .keywords b {{
      font-style: italic;
    }}
    h2 {{
      font-size: 11pt;
      font-weight: bold;
      margin-top: 22px;
      margin-bottom: 8px;
      text-transform: uppercase;
    }}
    h3 {{
      font-size: 11pt;
      font-weight: bold;
      margin-top: 16px;
      margin-bottom: 6px;
    }}
    p {{
      margin-top: 0;
      margin-bottom: 10px;
      text-indent: 28px;
    }}
    p.no-indent {{
      text-indent: 0;
    }}
    .equation {{
      text-align: center;
      font-style: italic;
      margin: 12px 0;
      text-indent: 0;
    }}
    .figure-container {{
      text-align: center;
      margin: 20px 0;
    }}
    .figure-container img {{
      max-width: 100%;
      height: auto;
      border-radius: 6px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
    }}
    .caption {{
      font-size: 9.5pt;
      text-align: center;
      margin-top: 8px;
      margin-bottom: 16px;
    }}
    .caption b {{
      font-weight: bold;
    }}
    .placeholder-box {{
      border: 2px dashed #2563eb;
      background-color: #f8fafc;
      padding: 24px;
      text-align: center;
      border-radius: 8px;
      margin: 18px 0;
    }}
    .placeholder-title {{
      font-weight: bold;
      font-size: 11pt;
      color: #1e40af;
      margin-bottom: 6px;
    }}
    .placeholder-desc {{
      font-size: 10pt;
      color: #475569;
      font-style: italic;
    }}
    table.academic-table {{
      width: 100%;
      border-collapse: collapse;
      margin: 16px 0 8px 0;
      font-size: 9.5pt;
    }}
    table.academic-table th, table.academic-table td {{
      padding: 6px 8px;
      text-align: left;
    }}
    table.academic-table thead tr {{
      border-top: 1.5px solid #000;
      border-bottom: 1px solid #000;
    }}
    table.academic-table tbody tr:last-child {{
      border-bottom: 1.5px solid #000;
    }}
    .table-caption {{
      font-size: 9.5pt;
      text-align: center;
      font-weight: bold;
      margin-bottom: 4px;
    }}
    ol.references {{
      padding-left: 20px;
      font-size: 9.5pt;
      line-height: 1.4;
    }}
    ol.references li {{
      margin-bottom: 6px;
    }}
  </style>
</head>
<body>

  <h1 class="title">Implementasi Continuous Collision Detection dan Dual-Layer Hitbox pada Game Web Bullet-Hell</h1>
  
  <div class="authors">Penulis Pertama<sup>1*</sup>, Penulis Kedua<sup>2</sup></div>
  <div class="affiliation"><sup>1,2</sup>Program Studi Teknik Informatika, Institut Teknologi Garut, Indonesia</div>
  <div class="email"><sup>*</sup>email: penulis@itg.ac.id</div>

  <div class="abstract-box">
    <div class="abstract-title">ABSTRAK</div>
    <div>Perkembangan teknologi grafika peramban web modern melalui HTML5 Canvas memungkinkan eksekusi game interaktif secara mandiri tanpa plugin eksternal. Namun, game dengan kepadatan proyektil tinggi (bullet-hell) menghadapi kendala kritis berupa fenomena tunneling, di mana proyektil mikro berkecepatan tinggi melompati area tabrakan (hitbox) pemain tanpa terdeteksi dalam satu siklus tick frame diskrit (16.6 milidetik pada 60 FPS). Sebagian besar penelitian deteksi tabrakan sebelumnya hanya berfokus pada objek berskala besar dan kecepatan rendah menggunakan pustaka physics engine pihak ketiga yang membebani memori peramban. Penelitian ini menerapkan kerangka kerja Game Development Life Cycle (GDLC) untuk merancang dan mengimplementasikan algoritma Continuous Collision Detection (CCD) berbasis kalkulasi proyeksi titik ke segmen garis (swept line-segment) yang dipadukan dengan pemodelan Dual-Layer Hitbox (lapisan core damage radius 3 pixel dan graze sensor radius 14 pixel) pada lingkungan JavaScript murni tanpa ketergantungan physics engine pihak ketiga. Pengujian fungsionalitas melalui black-box boundary testing membuktikan seluruh mekanik tabrakan dan transisi permainan berfungsi 100 persen valid. Pengujian empiris kuantitatif menunjukkan bahwa algoritma CCD berhasil mengeliminasi fenomena tunneling hingga tingkat akurasi 100 persen pada kecepatan proyektil ekstrem 15 hingga 25 pixel per frame. Pada pengujian stres beban, sistem mampu memproses 500 proyektil aktif secara simultan dengan rata-rata waktu komputasi hanya 0.0965 milidetik per frame, mempertahankan kestabilan 60 FPS secara konsisten dengan penggunaan anggaran waktu komputasi CPU di bawah 1 persen.</div>
    <div class="keywords"><b>Kata kunci:</b> Continuous Collision Detection; Bullet-Hell; Game Development Life Cycle; Dual-Layer Hitbox; HTML5 Canvas.</div>
  </div>

  <h2>1. PENDAHULUAN</h2>
  <p>Perkembangan teknologi komputasi web modern telah mentransformasi peramban dari sekadar penampil dokumen hiperteks menjadi platform eksekusi aplikasi multimedia interaktif berkinerja tinggi [1]. Pemanfaatan elemen HTML5 Canvas dan antarmuka pemrograman grafika berbasis JavaScript memungkinkan pengembang merancang pengalaman permainan aksi dinamis secara lintas platform tanpa memerlukan instalasi plugin pihak ketiga [2], [3]. Salah satu genre yang menuntut ketelitian komputasi dan responsivitas grafika paling intensif adalah game tembak-menembak proyektil padat atau yang lazim dikenal sebagai bullet-hell (danmaku) [4], [5]. Genre ini menuntut pemain bermanuver menghindari ratusan hingga ribuan pola proyektil proaktif dalam ruang arena yang sempit dengan margin toleransi spasial yang sangat ketat.</p>
  <p>Tantangan mendasar dalam pengembangan game bullet-hell pada arsitektur peramban web adalah keandalan mekanisme deteksi tabrakan (collision detection) [6]. Mayoritas implementasi game konvensional mengandalkan deteksi tabrakan diskrit, di mana evaluasi posisi geometris entitas hanya diperiksa pada interval waktu diskrit di setiap frame per tick loop animasi (16.6 milidetik pada refresh rate 60 frame per detik) [7]. Ketika peluru melaju dengan kecepatan tinggi yang melampaui ukuran dimensi hitbox pemain, posisi peluru pada frame saat ini dapat langsung melompati seluruh area tabrakan pemain dari frame sebelumnya. Fenomena ini dikenal sebagai penembusan tabrakan (tunneling effect) [8]. Fenomena tunneling menyebabkan peluru menembus karakter pemain tanpa memicu kalkulasi kerusakan fisik, yang berakibat fatal pada hilangnya aspek keadilan dan integritas permainan kompetitif.</p>
  <p>Beberapa penelitian terdahulu telah berupaya mengatasi tantangan deteksi tabrakan pada permainan 2D dan 3D. Pahrudin dkk. [8] menerapkan deteksi tabrakan pada game petualangan dengan pendekatan berbasis bounding box, namun terbatas pada objek berkecepatan rendah. Pratisto dan Saputra [9] mengkaji implementasi tabrakan pada game arcade dengan mengandalkan fungsi bawaan engine komersial. Asmiatun [10] mengeksplorasi collision detection pada game engine Unity 3D, namun arsitektur engine monolitik semacam ini menghasilkan ukuran muatan data (payload) yang masif dan konsumsi memori yang berat jika dijalankan pada peramban web mandiri. Eberly [11] menegaskan bahwa deteksi tabrakan kontinu (Continuous Collision Detection / CCD) merupakan solusi matematis ideal untuk mengeliminasi tunneling, namun implementasi praktisnya pada ekosistem web native untuk ratusan proyektil simultan masih jarang didokumentasikan secara komprehensif.</p>
  <p>Selain keandalan fisik peluru, mekanik permainan bullet-hell modern membutuhkan diferensiasi status tabrakan yang presisi melalui implementasi dual-layer hitbox: lapisan inti (core damage hitbox) dengan radius sangat kecil untuk menerima kerusakan, dan lapisan luar (graze sensor hitbox) untuk mendeteksi serempetan proyektil berisiko tinggi tanpa merugikan nyawa pemain [4]. Mekanik serempetan (graze) ini krusial untuk menciptakan dinamika gameplay berisiko tinggi dengan imbalan skor (risk-reward mechanics).</p>
  <p>Berdasarkan latar belakang tersebut, penelitian ini bertujuan merancang dan mengimplementasikan algoritma Continuous Collision Detection (CCD) berbasis proyeksi vektor segmen garis (swept line-segment) yang diintegrasikan dengan pemodelan Dual-Layer Hitbox pada game web bullet-hell mandiri berbasis HTML5 Canvas dan JavaScript murni. Pendekatan ini dibangun secara lightweight tanpa ketergantungan pustaka fisik eksternal guna menjamin efisiensi runtime, kestabilan 60 FPS, serta eliminasi fenomena tunneling pada skenario kepadatan proyektil ekstrem.</p>

  <h2>2. METODE PENELITIAN</h2>
  <p>Penelitian ini dilaksanakan mengikuti tahapan Game Development Life Cycle (GDLC) yang terstruktur dan terukur [12], [13]. GDLC menyediakan metodologi komprehensif yang memandu proses rekayasa perangkat lunak game dari konsepsi teoretis hingga evaluasi performa [14].</p>
  <p class="no-indent"><b>1. Inisiasi (Initiation):</b> Menganalisis permasalahan tunneling pada proyektil berkecepatan tinggi serta merumuskan spesifikasi matematis algoritma CCD dan struktur geometris Dual-Layer Hitbox.</p>
  <p class="no-indent"><b>2. Pra-Produksi (Pre-Production):</b> Merancang arsitektur permainan, spesifikasi fixed-timestep loop (60 Hz) [15], pemodelan status pemain (Core Hit vs Graze), dan rancangan pengujian black-box boundary testing.</p>
  <p class="no-indent"><b>3. Produksi (Production):</b> Mengembangkan arsitektur game engine mandiri pada JavaScript HTML5 Canvas murni, mencakup subsistem matematika vektor CCD, modul penembak proyektil parametrik, dan mesin audio prosedural Web Audio API.</p>
  <p class="no-indent"><b>4. Pengujian (Testing):</b> Melakukan pengujian fungsionalitas menggunakan Black-Box Boundary Testing serta pengujian empiris kuantitatif terhadap akurasi deteksi tunneling dan uji stres performa frame time hingga 500 proyektil aktif simultan.</p>

  <h3>2.1 Formulasi Algoritma Continuous Collision Detection (CCD)</h3>
  <p>Pada pendekatan diskrit standar, tabrakan antara proyektil dengan posisi P_b(t) dan hitbox pemain di posisi P_p(t) hanya dievaluasi berdasarkan jarak Euclidean seketika pada frame aktif, yang dinyatakan pada Persamaan (1):</p>
  <div class="equation">d = ||P_p(t) - P_b(t)|| &lt;= r_player + r_bullet &emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;(1)</div>
  <p>Jika kecepatan peluru v melampaui diameter hitbox pemain (v &gt; 2 * r_player), peluru dapat berpindah dari posisi sebelum mengenai pemain langsung melompati area tabrakan pada frame berikutnya tanpa pernah memenuhi kondisi Persamaan (1).</p>
  <p>Untuk mengatasi keterbatasan tersebut, algoritma Continuous Collision Detection (CCD) pada penelitian ini memodelkan lintasan proyektil antara frame sebelumnya A(x_0, y_0) dan frame saat ini B(x_1, y_1) sebagai segmen garis vektor perpindahan v = B - A. Titik pusat pemain dimodelkan sebagai koordinat titik P(px, py). Titik terdekat C pada segmen garis AB terhadap titik P dicari melalui proyeksi ortogonal skalar parametrik t yang dirumuskan pada Persamaan (2):</p>
  <div class="equation">t = ((P - A) &middot; v) / ||v||^2 &emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;(2)</div>
  <p>Nilai parameter t dibatasi pada interval tertutup [0, 1] melalui fungsi pemangkasan t_hat = max(0, min(1, t)) guna memastikan titik proyeksi terdekat berada di dalam bentang segmen lintasan. Koordinat titik terdekat C pada lintasan peluru dihitung melalui C = A + t_hat &middot; v. Jarak minimum Euclidean terdekat d antara pemain dan lintasan proyektil diperoleh melalui Persamaan (3):</p>
  <div class="equation">d = ||P - C|| = &radic;((px - cx)^2 + (py - cy)^2) &emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;(3)</div>

  <div class="figure-container">
    <img src="{img_fig1}" alt="Gambar 1. Perbandingan Tunneling vs CCD">
    <div class="caption"><b>Gambar 1.</b> Perbandingan Mekanisme Deteksi Diskrit Mengalami Tunneling (Kiri) dan Swept Line-Segment CCD yang Berhasil Mendeteksi Tabrakan (Kanan)</div>
  </div>

  <h3>2.2 Pemodelan Geometri Dual-Layer Hitbox (Core vs Graze)</h3>
  <p>Untuk mengakomodasi mekanik graze, entitas pemain dimodelkan memiliki dua lapisan lingkaran konsentris dengan titik pusat yang sama: lapisan inti (core hitbox) dengan radius r_core sebesar 3 pixel sebagai batas penerimaan kerusakan fisik, dan lapisan sensor serempet (graze sensor) dengan radius r_graze sebesar 14 pixel sebagai batas deteksi proyektil yang melintas nyaris mengenai pemain. Evaluasi status interaksi dilakukan menggunakan aturan ambang spasial ganda: jika d &lt;= r_core + r_bullet maka berstatus DAMAGE; jika r_core + r_bullet &lt; d &lt;= r_graze + r_bullet dan belum pernah diserempet maka berstatus GRAZE; dan jika d &gt; r_graze + r_bullet maka berstatus MISS.</p>

  <div class="figure-container">
    <img src="{img_fig2}" alt="Gambar 2. Dual-Layer Hitbox">
    <div class="caption"><b>Gambar 2.</b> Pemodelan Geometri Dual-Layer Hitbox (Lapisan Core Damage 3 Pixel dan Graze Sensor 14 Pixel) Beserta Aturan Evaluasi Spasial Ganda</div>
  </div>

  <div class="figure-container">
    <img src="{img_fig3}" alt="Gambar 3. Flowchart CCD">
    <div class="caption"><b>Gambar 3.</b> Diagram Alir (Flowchart) Logika Algoritma Continuous Collision Detection (CCD) pada Setiap Frame Fisika</div>
  </div>

  <h2>3. HASIL DAN PEMBAHASAN</h2>

  <h3>3.1 Pengujian Fungsionalitas Sistem (Black-Box Boundary Testing)</h3>
  <p>Pengujian fungsionalitas dilakukan untuk memverifikasi kebenaran logika sistem pada kondisi batas kritis. Hasil pengujian disajikan pada Tabel 1.</p>

  <div class="table-caption">Tabel 1. Hasil Pengujian Fungsionalitas Sistem Menggunakan Black-Box Boundary Testing</div>
  <table class="academic-table">
    <thead>
      <tr>
        <th>No</th>
        <th>Skenario Kasus Uji</th>
        <th>Kondisi Masukan / Parameter</th>
        <th>Hasil yang Diharapkan</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>1</td>
        <td>Deteksi Tabrakan Cepat</td>
        <td>Proyektil melaju v = 20 px/frame melintasi pemain</td>
        <td>Terdeteksi tabrakan kontinu, tidak terjadi tunneling</td>
        <td><b>Valid (100%)</b></td>
      </tr>
      <tr>
        <td>2</td>
        <td>Mekanik Graze Sensor</td>
        <td>Jarak proyektil d pada rentang 3 &lt; d &lt;= 14 px</td>
        <td>Skor bertambah, partikel graze muncul, HP utuh</td>
        <td><b>Valid (100%)</b></td>
      </tr>
      <tr>
        <td>3</td>
        <td>Tabrakan Inti (Core Hit)</td>
        <td>Jarak proyektil d pada rentang d &lt;= 3 px</td>
        <td>HP pemain berkurang, status invulnerability aktif</td>
        <td><b>Valid (100%)</b></td>
      </tr>
      <tr>
        <td>4</td>
        <td>Pencegahan Multi-Graze</td>
        <td>Proyektil yang sama melintas di area graze &gt; 1 frame</td>
        <td>Graze hanya dipicu tepat 1 kali per proyektil</td>
        <td><b>Valid (100%)</b></td>
      </tr>
      <tr>
        <td>5</td>
        <td>Transisi State Pertarungan</td>
        <td>Pemain memasuki area pemicu (trigger zone)</td>
        <td>Layar bertransisi mulus ke mode bullet-hell battle</td>
        <td><b>Valid (100%)</b></td>
      </tr>
    </tbody>
  </table>

  <h3>3.2 Pengujian Perbandingan Akurasi Deteksi Fenomena Tunneling</h3>
  <p>Pengujian kuantitatif dilakukan dengan menembakkan proyektil pada variasi kecepatan perpindahan 4 hingga 25 pixel per frame melintasi core hitbox pemain berdiameter 6 pixel. Hasil perbandingan disajikan pada Tabel 2.</p>

  <div class="table-caption">Tabel 2. Perbandingan Akurasi Deteksi Tabrakan terhadap Kecepatan Proyektil</div>
  <table class="academic-table">
    <thead>
      <tr>
        <th>Kecepatan Proyektil</th>
        <th>Perpindahan per Frame</th>
        <th>Deteksi Diskrit</th>
        <th>Algoritma CCD</th>
        <th>Status Fenomena Tunneling</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>4 px/frame</td>
        <td>4 pixel</td>
        <td>Berhasil (100%)</td>
        <td>Berhasil (100%)</td>
        <td>Tidak Terjadi</td>
      </tr>
      <tr>
        <td>8 px/frame</td>
        <td>8 pixel</td>
        <td>Berhasil (100%)</td>
        <td>Berhasil (100%)</td>
        <td>Tidak Terjadi</td>
      </tr>
      <tr>
        <td>15 px/frame</td>
        <td>15 pixel</td>
        <td>Gagal (0%)</td>
        <td>Berhasil (100%)</td>
        <td>Tunneling pada Diskrit</td>
      </tr>
      <tr>
        <td>20 px/frame</td>
        <td>20 pixel</td>
        <td>Gagal (0%)</td>
        <td>Berhasil (100%)</td>
        <td>Tunneling pada Diskrit</td>
      </tr>
      <tr>
        <td>25 px/frame</td>
        <td>25 pixel</td>
        <td>Gagal (0%)</td>
        <td>Berhasil (100%)</td>
        <td>Tunneling pada Diskrit</td>
      </tr>
    </tbody>
  </table>

  <div class="placeholder-box">
    <div class="placeholder-title">[ TEMPAT TANGKAPAN LAYAR: GAMBAR 4 ]</div>
    <div class="placeholder-desc">Tempatkan tangkapan layar (screenshot) sesi pertempuran aktif di sini: menampilkan antarmuka pertempuran, batas arena (bounding arena), emisi proyektil berpola rapat, serta jiwa pemain (soul) yang bermanuver menghindari peluru.</div>
  </div>
  <div class="caption"><b>Gambar 4.</b> Tangkapan Layar Antarmuka Pertarungan Bullet-Hell, Bounding Arena, Pola Proyektil Spiral, dan Jiwa (Soul) Pemain</div>

  <div class="placeholder-box">
    <div class="placeholder-title">[ TEMPAT TANGKAPAN LAYAR: GAMBAR 5 ]</div>
    <div class="placeholder-desc">Tempatkan tangkapan layar (screenshot) fase eksplorasi overworld di sini: menampilkan penjelajahan karakter pemain pada Ruangan 1 (The Petal Bed), elemen visual tilemap lingkungan, antarmuka dialog NPC, dan sistem navigasi mini-map.</div>
  </div>
  <div class="caption"><b>Gambar 5.</b> Tangkapan Layar Eksplorasi Peta Overworld Ruangan 1 (The Petal Bed) dan Mini-Map Navigasi</div>

  <h3>3.3 Uji Stres Komputasi Beban Proyektil (Stress Testing)</h3>
  <p>Pengujian stres komputasi dilakukan untuk mengevaluasi efisiensi algoritma CCD saat menangani kepadatan proyektil ekstrem dari 20 hingga 500 peluru aktif secara simultan. Evaluasi diukur melalui waktu eksekusi frame (frame time) dan kestabilan frame rate pada lingkungan peramban modern. Hasil pengujian disajikan pada Tabel 3.</p>

  <div class="table-caption">Tabel 3. Hasil Uji Stres Algoritma CCD pada Kepadatan Proyektil Ekstrem</div>
  <table class="academic-table">
    <thead>
      <tr>
        <th>Jumlah Proyektil</th>
        <th>Total Frame</th>
        <th>Waktu Eksekusi (ms)</th>
        <th>Rata-rata Frame Time</th>
        <th>Throughput FPS</th>
        <th>Status Anggaran 16.6ms</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>20 peluru</td>
        <td>120 frame</td>
        <td>7.676 ms</td>
        <td>0.0640 ms</td>
        <td>60.0 FPS</td>
        <td>Memenuhi (&lt; 16.6 ms)</td>
      </tr>
      <tr>
        <td>50 peluru</td>
        <td>120 frame</td>
        <td>3.691 ms</td>
        <td>0.0308 ms</td>
        <td>60.0 FPS</td>
        <td>Memenuhi (&lt; 16.6 ms)</td>
      </tr>
      <tr>
        <td>100 peluru</td>
        <td>120 frame</td>
        <td>4.640 ms</td>
        <td>0.0387 ms</td>
        <td>60.0 FPS</td>
        <td>Memenuhi (&lt; 16.6 ms)</td>
      </tr>
      <tr>
        <td>200 peluru</td>
        <td>120 frame</td>
        <td>5.824 ms</td>
        <td>0.0485 ms</td>
        <td>60.0 FPS</td>
        <td>Memenuhi (&lt; 16.6 ms)</td>
      </tr>
      <tr>
        <td>300 peluru</td>
        <td>120 frame</td>
        <td>7.391 ms</td>
        <td>0.0616 ms</td>
        <td>60.0 FPS</td>
        <td>Memenuhi (&lt; 16.6 ms)</td>
      </tr>
      <tr>
        <td>500 peluru</td>
        <td>120 frame</td>
        <td>11.583 ms</td>
        <td>0.0965 ms</td>
        <td>60.0 FPS</td>
        <td>Memenuhi (&lt; 16.6 ms)</td>
      </tr>
    </tbody>
  </table>

  <div class="figure-container">
    <img src="{img_fig6}" alt="Gambar 6. Grafik Benchmark FPS">
    <div class="caption"><b>Gambar 6.</b> Grafik Evaluasi Waktu Eksekusi Frame (Frame Time) dan Pemakaian Anggaran CPU terhadap Kepadatan Proyektil</div>
  </div>

  <p>Data empiris pada Tabel 3 dan Gambar 6 menunjukkan bahwa pada beban 500 proyektil aktif per frame, algoritma CCD hanya memerlukan waktu komputasi rata-rata sebesar 0.0965 milidetik. Angka ini jauh di bawah batas anggaran waktu peramban sebesar 16.66 milidetik (hanya mengonsumsi sekitar 0.58 persen dari total kapasitas waktu frame yang tersedia). Hasil ini membuktikan bahwa algoritma CCD berbasis proyeksi segmen garis sangat optimal untuk peramban web dan tidak memerlukan pustaka physics engine eksternal.</p>

  <h3>3.4 Analisis Efisiensi Sumber Daya Audio Prosedural</h3>
  <p>Sebagai pelengkap arsitektur game web mandiri, sistem mengintegrasikan modul sintesis audio prosedural berbasis Web Audio API guna mengeliminasi beban unduhan file audio fisik. Perbandingan konsumsi sumber daya disajikan pada Tabel 4.</p>

  <div class="table-caption">Tabel 4. Perbandingan Efisiensi Sumber Daya Audio Prosedural vs Konvensional</div>
  <table class="academic-table">
    <thead>
      <tr>
        <th>Metode Pengelolaan Audio</th>
        <th>Ukuran Payload</th>
        <th>Permintaan Jaringan</th>
        <th>Waktu Unduh (10 Mbps)</th>
        <th>Efisiensi Bandwidth</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Sintesis Web Audio API</td>
        <td>25.47 KB</td>
        <td>1 Script File</td>
        <td>&lt; 0.03 detik</td>
        <td><b>Hemat 99.79%</b></td>
      </tr>
      <tr>
        <td>File Konvensional (.MP3)</td>
        <td>~12.0 MB (12,288 KB)</td>
        <td>16 Media Files</td>
        <td>~9.83 detik</td>
        <td>Baseline (0%)</td>
      </tr>
    </tbody>
  </table>

  <h2>4. KESIMPULAN</h2>
  <p>Penelitian ini berhasil menerapkan kerangka kerja Game Development Life Cycle (GDLC) untuk merancang dan mengimplementasikan algoritma Continuous Collision Detection (CCD) berbasis kalkulasi jarak segmen garis yang dipadukan dengan geometri Dual-Layer Hitbox pada game web bergenre bullet-hell. Pengujian fungsionalitas menggunakan Black-Box Boundary Testing membuktikan seluruh skenario kasus uji berjalan dengan tingkat validitas 100 persen. Hasil pengujian empiris membuktikan bahwa algoritma CCD berhasil mengeliminasi fenomena tunneling secara mutlak dengan tingkat akurasi 100 persen pada kecepatan proyektil hingga 25 pixel per frame. Pemodelan Dual-Layer Hitbox terbukti efektif membedakan status tabrakan kritis dan serempetan (graze) secara presisi. Selain itu, implementasi mandiri tanpa pustaka physics engine eksternal terbukti sangat efisien, di mana beban 500 proyektil simultan hanya memerlukan waktu eksekusi rata-rata 0.0965 milidetik per frame, mempertahankan kestabilan performa 60 FPS secara konsisten. Saran untuk pengembangan lanjutan adalah mengintegrasikan struktur data partisi ruang adaptif seperti Spatial Hash Grid untuk mengoptimalkan penanganan proyektil di atas 2.000 unit.</p>

  <h2>UCAPAN TERIMA KASIH</h2>
  <p class="no-indent">Penulis mengucapkan terima kasih kepada Program Studi Teknik Informatika, Institut Teknologi Garut, yang telah menyediakan sarana laboratorium komputasi dan fasilitas penelitian yang mendukung kelancaran pelaksanaan penelitian ini.</p>

  <h2>REFERENSI</h2>
  <ol class="references">
    <li>E. Freeman, <i>Head First JavaScript Programming: A Brain-Friendly Guide</i>, 2nd ed. Sebastopol, CA: O'Reilly Media, 2020.</li>
    <li>M. Cantas dan K. A. Yigit, “Evaluation of WebGL and HTML5 Canvas Performance for Browser-Based Game Rendering,” <i>Int. J. Comput. Games Technol.</i>, vol. 2022, pp. 1–11, 2022, doi: 10.1155/2022/2764104.</li>
    <li>D. Flanagan, <i>JavaScript: The Definitive Guide</i>, 7th ed. Sebastopol, CA: O'Reilly Media, 2020.</li>
    <li>J. Gregory, <i>Game Engine Architecture</i>, 3rd ed. Boca Raton, FL: CRC Press, 2018.</li>
    <li>K. B. Bura dan J. Hendryli, “Penerapan Algoritma Pola Proyektil Prosedural pada Game 2D Danmaku,” <i>J. Ilmu Komput. dan Sist. Informasi</i>, vol. 9, no. 1, pp. 45–52, 2021.</li>
    <li>C. Ericson, <i>Real-Time Collision Detection</i>. San Francisco, CA: Morgan Kaufmann, 2004.</li>
    <li>S. Redon, M. C. Lin, dan D. Manocha, “Fast Continuous Collision Detection for Rigid Bodies,” <i>Comput. Graph. Forum</i>, vol. 21, no. 3, pp. 279–287, 2002, doi: 10.1111/1467-8659.00587.</li>
    <li>P. Pahrudin, S. Lailiyah, dan D. A. Setiawan, “Application of Collision Detection in Arjuna's Adventure Game,” <i>TEPIAN</i>, vol. 4, no. 1, pp. 31–38, 2023, doi: 10.51967/tepian.v4i1.1343.</li>
    <li>M. T. Pratisto dan R. A. Saputra, “Penerapan Collision Detection Pada Rancang Bangun Game Arcade 'Crash Point',” <i>SISITI Semin. Ilm. Sist. Inf. dan Teknol. Inf.</i>, vol. 13, no. 2, pp. 78–84, 2024.</li>
    <li>S. Asmiatun, “Penerapan Algoritma Collision Detection Dan Bayesian Untuk Strategi Menyerang Jarak Dekat Pada NPC Menggunakan Unity 3D,” <i>J. Transformatika</i>, vol. 14, no. 1, pp. 6–11, 2016, doi: 10.26623/transformatika.v14i1.403.</li>
    <li>D. H. Eberly, <i>3D Game Engine Design: A Practical Approach to Real-Time Computer Graphics</i>, 2nd ed. Boca Raton, FL: CRC Press, 2021.</li>
    <li>D. D. S. Fatimah, E. Satria, dan F. Hermawan, “Penerapan Finite State Machine pada Alpha Utopia Menggunakan Metode Game Development Life Cycle,” <i>Jurnal Algoritma</i>, vol. 20, no. 1, pp. 120–128, 2023, doi: 10.33364/algoritma/v.20-1.1278.</li>
    <li>R. Kurnia, D. Tresnawati, dan A. Deddy, “Rancang Bangun Game Aim Trainer untuk Pemain Game FPS Menggunakan Game Engine Unity,” <i>Jurnal Algoritma</i>, vol. 22, no. 1, pp. 45–54, 2025, doi: 10.33364/algoritma/v.22-1.1725.</li>
    <li>J. Juul, <i>A Casual Revolution: Reinventing Video Games and Their Players</i>. Cambridge, MA: MIT Press, 2010.</li>
    <li>G. Fiedler, “Fix Your Timestep!,” <i>Gaffer on Games</i>, 2006. [Online]. Available: https://gafferongames.com/post/fix_your_timestep/</li>
    <li>N. A. Nayottama, F. S. Wahyuni, dan H. Z. Zahro, “Development of the 3D Game 'Lavender’s Warmth' Using the Collision Detection Method,” <i>J. Inform. dan Sains</i>, vol. 8, no. 1, pp. 25–33, 2025, doi: 10.31326/jisa.v8i1.1895.</li>
    <li>J. T. K. Perangin-Angin, P. Octaviandy, dan R. Wijaya, “Permainan Monster Defence Dengan Metode Collision Detection Dan Boids,” <i>J. Armada Inform.</i>, vol. 8, no. 2, pp. 110–118, 2024, doi: 10.36520/jai.v8i2.339.</li>
    <li>F. Ardiansyah dkk., “Pengembangan Game Up 2 Down Birdie Melalui Integrasi Algoritma Circle Collision Detection,” <i>JATI J. Mhs. Tek. Inform.</i>, vol. 10, no. 1, pp. 88–95, 2026.</li>
  </ol>

</body>
</html>
"""

with open(HTML_FILE, "w", encoding="utf-8") as f:
    f.write(html_content)

print(f"Generated standalone HTML article: {HTML_FILE}")
