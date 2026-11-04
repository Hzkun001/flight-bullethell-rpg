# Audit seluruh 20 referensi

Audit pada 4 November 2026 mencakup keberadaan, identitas, metadata bibliografi dan kesesuaian klaim yang disitir. Bukan replikasi eksperimen semua makalah.

Sumber primer diprioritaskan. Metadata DOI/Crossref dibandingkan dengan laman dan PDF penerbit yang tersedia. Bila PDF versi terbit berbeda, ejaan/urutan di PDF dipakai secara konsisten dan perbedaannya dilaporkan. Tidak ada referensi yang dinyatakan palsu hanya karena satu permintaan HTTP gagal.

| No. | Status | Hasil dan batas audit | Sumber primer |
| --- | --- | --- | --- |
| 1 | TERVERIFIKASI | Rentang 12–31 cocok dengan PDF penerbit. Salinan pada situs penulis memiliki pagination 10–26; versi penerbit diprioritaskan. Relevansi: Definisi dan keluarga metode deteksi tabrakan 2D. | [sumber 1](https://doi.org/10.32968/psaie.2023.3.2), [sumber 2](https://api.crossref.org/works/10.32968/psaie.2023.3.2), [sumber 3](https://ojs.uni-miskolc.hu/index.php/psaie/article/download/2167/2938) |
| 2 | DIKOREKSI | Nomor artikel 110 dan panjang 14 halaman; seluruh delapan penulis dicatat. Metadata Crossref tersedia; akses langsung ACM dibatasi HTTP 403. Relevansi: SDF volume sapuan untuk penghindaran tabrakan kontinu bentuk umum; bukan metode titik-ke-segmen 2D yang sama. | [sumber 1](https://doi.org/10.1145/3658181), [sumber 2](https://api.crossref.org/works/10.1145/3658181), [sumber 3](https://dl.acm.org/doi/10.1145/3658181) |
| 3 | DIKOREKSI | Enam penulis dilengkapi dan metadata dicocokkan dengan PDF Eurographics. Relevansi: Paritas akar eksak pada CCD; bukan pembuktian keakuratan implementasi artikel ini. | [sumber 1](https://diglib.eg.org/items/d72767c6-6f5c-4651-ab42-3c4ab009cb2b), [sumber 2](https://diglib.eg.org/bitstream/handle/10.1111/cgf14479/v41i2pp355-363.pdf) |
| 4 | DIKOREKSI | Enam penulis dilengkapi; judul Inggris, volume, tahun dan halaman cocok dengan laman/PDF jurnal. Relevansi: Sumbu pemisah dinamis untuk menyaring pasangan segitiga. | [sumber 1](https://www.jcad.cn/en/article/doi/10.3724/SP.J.1089.2024.20070), [sumber 2](https://www.jcad.cn/cn/article/pdf/preview/10.3724/SP.J.1089.2024.20070.pdf) |
| 5 | DIKOREKSI | Tahun 2004 diganti 2005 sesuai penerbit dan situs penulis; prakata Desember 2004 bukan tahun penerbitan buku. Relevansi: Dasar geometri, kueri jarak dan ketahanan numerik. | [sumber 1](https://www.sciencedirect.com/book/monograph/9781558607323/real-time-collision-detection), [sumber 2](https://realtimecollisiondetection.net/) |
| 6 | VARIAN TERCATAT | PDF versi terbit menulis Pajar Pahruddin; metadata OJS/Crossref menulis Pajar Pahrudin. Naskah memilih ejaan PDF versi terbit; perbedaan dicatat, bukan disembunyikan. Relevansi: Implementasi collision detection pada gim petualangan Android. | [sumber 1](https://doi.org/10.51967/tepian.v4i1.2232), [sumber 2](https://api.crossref.org/works/10.51967/tepian.v4i1.2232), [sumber 3](https://e-journal.politanisamarinda.ac.id/index.php/tepian/article/download/2232/571) |
| 7 | VARIAN TERCATAT | Nama Zahro memakai apostrof pada PDF; metadata menuliskannya tanpa apostrof. Ejaan PDF dipakai. Relevansi: Bounding box dan FSM pada gim teka-teki/petualangan 3D. | [sumber 1](https://doi.org/10.31326/jisa.v8i2.2558), [sumber 2](https://api.crossref.org/works/10.31326/jisa.v8i2.2558), [sumber 3](https://ojs.trilogi.ac.id/index.php/JISA/article/download/2558/1382) |
| 8 | DIKOREKSI | Lima penulis dilengkapi; mononim Andi dan Robet tidak diduplikasi seperti pada beberapa metadata registry. Relevansi: FSM dan deteksi tabrakan pada gim edukasi vaksinasi. | [sumber 1](https://doi.org/10.22219/kinetik.v7i4.1470), [sumber 2](https://api.crossref.org/works/10.22219/kinetik.v7i4.1470), [sumber 3](https://kinetik.umm.ac.id/index.php/kinetik/article/download/1470/124124322) |
| 9 | TERVERIFIKASI | Judul, penulis, tanggal dan halaman cocok dengan metadata OJS primer. Permintaan Crossref terkena HTTP 429; PDF langsung tidak terbuka pada sesi audit. Tidak diklaim dibaca penuh. Relevansi: Deteksi tabrakan dan A* pada NPC World of New Normal. | [sumber 1](https://doi.org/10.26740/jinacs.v3n03.p322-333), [sumber 2](https://api.crossref.org/works/10.26740/jinacs.v3n03.p322-333), [sumber 3](https://ejournal.unesa.ac.id/index.php/jinacs/article/download/44513/37859) |
| 10 | DIKOREKSI | Empat penulis dilengkapi dari OJS dan metadata DOI; URL PDF yang dicoba tidak dapat diunduh. Relevansi diperiksa dari abstrak primer. Relevansi: Deteksi tabrakan serta Boids untuk gim pengenalan warna. | [sumber 1](https://doi.org/10.36520/jai.v8i1.94), [sumber 2](https://api.crossref.org/works/10.36520/jai.v8i1.94) |
| 11 | VARIAN TERCATAT | PDF versi terbit menyebut Firman Adhi Ardiansyah; OJS/Crossref menyebut Firman Ardiansyah. Dipilih nama lengkap pada PDF; empat penulis dicatat. Relevansi: Circle collision detection pada Scratch; MDLC, bukan GDLC. | [sumber 1](https://doi.org/10.36040/jati.v10i3.18028), [sumber 2](https://api.crossref.org/works/10.36040/jati.v10i3.18028), [sumber 3](https://ejournal.itn.ac.id/jati/article/download/18028/9536) |
| 12 | DIKOREKSI | 37 adalah nomor artikel, bukan nomor halaman. Empat penulis dilengkapi. Relevansi: Persamaan CCD pada tabrakan batu Go dalam augmented reality. | [sumber 1](https://doi.org/10.1007/s10055-023-00919-4), [sumber 2](https://api.crossref.org/works/10.1007/s10055-023-00919-4), [sumber 3](https://link.springer.com/content/pdf/10.1007/s10055-023-00919-4.pdf) |
| 13 | TERVERIFIKASI | Identitas dan metadata cocok; daftar penulis dilengkapi bila sebelumnya dipotong tanpa et al. Relevansi: GDLC/FSM pada Alpha Utopia bertema budaya. | [sumber 1](https://doi.org/10.33364/algoritma/v.20-1.1269), [sumber 2](https://api.crossref.org/works/10.33364/algoritma/v.20-1.1269), [sumber 3](https://jurnal.itg.ac.id/index.php/algoritma/article/download/1269/1034) |
| 14 | TERVERIFIKASI | Halaman 19 pada Crossref tidak lengkap; rentang 19–34 dikonfirmasi dari PDF versi terbit. Mononim Asriyanik dibersihkan dari titik metadata. Relevansi: GDLC pada Buana Ruh bergenre horor/platformer; bukan bukti bahwa Buana Ruh adalah RPG. | [sumber 1](https://journal.umg.ac.id/index.php/indexia/article/view/5215), [sumber 2](https://journal.umg.ac.id/index.php/indexia/article/download/5215/3111/17880) |
| 15 | DIKOREKSI | Empat penulis dilengkapi dari OJS dan PDF versi terbit; varian nama pada indeks sekunder tidak dipakai. Relevansi: GDLC untuk gim edukasi matematika Unity 2D. | [sumber 1](https://doi.org/10.55123/ijisit.v1i1.6), [sumber 2](https://api.crossref.org/works/10.55123/ijisit.v1i1.6), [sumber 3](https://ojs.literasisains.id/index.php/ijisit/article/download/6/3) |
| 16 | VARIAN TERCATAT | PDF versi terbit menampilkan Fredian Simajuntak lalu Micheal. Metadata OJS/Crossref menampilkan Micheal Micheal lalu Fredian Simanjuntak. Dipilih urutan dan ejaan PDF versi terbit; perbedaan tetap didokumentasikan. Relevansi: GDLC untuk simulasi pendakian; bukan klasifikasi role-playing game. | [sumber 1](https://doi.org/10.33884/cbis.v12i1.8167), [sumber 2](https://api.crossref.org/works/10.33884/cbis.v12i1.8167), [sumber 3](https://ejournal.upbatam.ac.id/index.php/cbis/article/download/8167/3708) |
| 17 | TERVERIFIKASI | Identitas dan metadata cocok; daftar penulis dilengkapi bila sebelumnya dipotong tanpa et al. Relevansi: Pengembangan aim trainer Unity. | [sumber 1](https://doi.org/10.33364/algoritma/v.22-1.1725), [sumber 2](https://api.crossref.org/works/10.33364/algoritma/v.22-1.1725), [sumber 3](https://jurnal.itg.ac.id/index.php/algoritma/article/download/1725/1332) |
| 18 | TERVERIFIKASI | Tanggal sumber 10 Juni 2004; menjelaskan langkah tetap dan akumulator. Relevansi: Langkah simulasi tetap dan akumulator. | [sumber 1](https://gafferongames.com/post/fix_your_timestep/) |
| 19 | TERVERIFIKASI | Dokumentasi resmi versi 24.21.0; tanggal akses dibedakan dari tanggal publikasi. Relevansi: performance.now() dan pengukuran waktu proses Node.js. | [sumber 1](https://nodejs.org/download/release/v24.21.0/docs/api/perf_hooks.html) |
| 20 | DIKOREKSI | Dokumentasi resmi versi 24.21.0; tanggal akses dibedakan dari tanggal publikasi. Judul sebelumnya OS and Process APIs tidak sama dengan judul halaman OS; judul diperbaiki. Dokumen Process diperiksa terpisah: https://nodejs.org/download/release/v24.21.0/docs/api/process.html Relevansi: Informasi OS dan CPU; metadata runtime aktual juga dicatat oleh skrip. | [sumber 1](https://nodejs.org/download/release/v24.21.0/docs/api/os.html) |

## Koreksi substantif pada pemakaian referensi

- Tahun buku Ericson menjadi 2005 berdasarkan penerbit dan situs penulis.
- Penulis bersama yang sebelumnya hilang dilengkapi; artikel bernomor 110
  dan 37 dibedakan dari nomor halaman.
- Identitas dan perbedaan ejaan/urutan penulis pada referensi 6, 7, 11, 16
  dicatat sebagai varian sumber. Audit ini tidak menebak nama legal penulis.
- Rentang Buana Ruh 19–34 dipertahankan karena PDF terbit mendukungnya,
  walaupun Crossref hanya memuat halaman awal 19.
- Pengantar naskah disesuaikan: referensi GDLC tidak otomatis berarti
  permainan peran. Contoh yang didukung adalah gim edukasi dan simulasi.
- Referensi 20 memakai judul halaman resmi “OS”; halaman “Process” diperiksa
  terpisah dalam audit. Tanggal akses dokumentasi dicatat tanpa mengarang
  tanggal publikasi halaman.

## Keterbatasan akses

ACM dan beberapa endpoint mengembalikan 403/429 atau tidak menyediakan PDF
langsung. Metadata registry DOI, laman penerbit yang tersedia dan abstrak
primer dipakai sesuai kolom sumber. PDF 9 dan 10 tidak berhasil diunduh;
tidak diklaim telah dibaca penuh. Dokumen yang identitas/metadata/abstraknya
terverifikasi tetap dibedakan dari makalah yang PDF-nya dibaca. Ketepatan
hasil empiris studi lain tidak dapat dibuktikan hanya dengan audit sitasi.
