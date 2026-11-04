# Pemeriksaan bahasa dan tata letak akhir

Selesai pada 4 November 2026. Berkas acuan: `naskah-revisi.docx` dan
`naskah-revisi.pdf`. PDF terdiri atas **delapan halaman A4** yang dirender
langsung dari DOCX dengan LibreOffice **26.8.2.2** dalam profil sementara
terpisah. Seluruh halaman diperiksa sebagai gambar hasil render.

## Penyuntingan bahasa

- Menyeragamkan gim, peramban, linear, perenderan, dan siklus animasi.
- Memiringkan istilah asing dalam judul, abstrak, isi, tabel, dan diagram.
- Menjelaskan HP, DP, GDLC, AABB, dan FPS pada kemunculan awal yang relevan.
- Merapikan penjelasan satu penguji dan membedakannya dari jumlah kasus
  serta ulangan. Tidak menambahkan angka pengulangan yang tidak tercatat.
- Menyajikan desimal dengan koma dan tuple dengan titik koma agar tidak
  rancu, tanpa mengubah nilai numerik.
- Menyelaraskan keterangan gambar, koordinat, tabel hasil, dan singkatan.
- Memperbaiki kapitalisasi Node.js contributors dalam daftar referensi;
  judul dan data rujukan lainnya dipertahankan.
- Membersihkan sisa komentar tanpa jangkar dan memastikan tidak ada
  perubahan terlacak pada naskah final. Berkas reviewer asli tetap tersimpan.

## Pemeriksaan halaman

| Halaman | Isi dan hasil pemeriksaan |
| --- | --- |
| 1 | Judul, abstrak, kata kunci, dan pendahuluan terbaca. Judul pendahuluan bersama paragraf awal. Logo, metadata penerbit, dan footer tidak menimpa isi. |
| 2 | Subbab 2.1–2.2 bersama isinya; ketiga rumus relatif dan simbolnya terbaca. Tidak ada judul yang tertinggal sendirian. |
| 3 | Diagram 1–2 utuh, huruf miring pada diagram 2 terlihat, caption tetap bersama gambarnya. Subbab 2.3 diikuti isi. |
| 4 | Metode pengujian dan lingkungan, bagian 3/3.1, caption Tabel 1, serta baris awal tabel terbaca. |
| 5 | Tabel 1 berlanjut dengan header berulang; baris kasus tidak terpotong. Tabel benchmark utuh. Subbab 3.3 bersama awal isi. |
| 6 | Pembahasan lanjutan dan Gambar 3 terbaca; caption tetap bersama gambar dan tidak menimpa footer. |
| 7 | Gambar 4 dan caption bersama, kesimpulan diikuti isi, serta referensi awal terbaca. Entri referensi tidak dipecah antarhalaman. |
| 8 | Referensi lanjutan dan URL terbaca, tidak ada teks keluar margin. |

Header isi disederhanakan menjadi nama penulis dari sumber dan
"Jurnal Algoritma | Naskah revisi". Contoh edisi Mei 2024, nomor halaman
publikasi x-xx, serta DOI contoh tidak dipakai sebagai data publikasi.
DOI ditandai untuk diisi penerbit; tanggal diterima/diterbitkan tetap kosong.
Ini tidak menetapkan atau mengubah penugasan edisi resmi oleh penerbit.

## Pemeriksaan data dan berkas

- Seluruh 17 tuple harapan/aktual pada Tabel 1 dicocokkan dengan
  `hasil-uji.json`, termasuk nilai DP 2,5; seluruhnya sama.
- Lima baris benchmark historis dipastikan identik nilainya dengan versi
  sebelumnya. Angka tetap dijelaskan sebagai pengukuran sebelum perbaikan.
- Empat gambar dipertahankan. Gambar 3–4 dalam DOCX identik byte per byte
  dengan PNG resolusi tinggi yang telah diverifikasi.
- Diagram 2 disunting pada label dan huruf miring, tanpa mengubah geometri
  atau ukuran ekspor 2400 × 1300 piksel.
- Header/penomoran halaman, properti penahan judul/caption, pengulangan
  header tabel, serta keutuhan entri referensi diperiksa.
- Seluruh font pada PDF tertanam. LibreOffice di Linux memakai pengganti
  font lokal, termasuk Liberation Serif/Sans; PDF menjadi acuan tampilan
  yang telah diperiksa.

SHA-256 DOCX: `fdd85f8b4775738b06d4f8e73026fd0adad06c243175ecffbe3f87bdc817b26a`

SHA-256 PDF: `ba41e30578c607cb085860401354999208b1088ae520a55a63db8eef2dc40774`

## Batas pemeriksaan

Pemeriksaan ini merupakan penyuntingan dan pemeriksaan tata letak, bukan
sertifikasi penyunting profesional atau audit ulang validitas setiap sumber
referensi. Tampilan DOCX di Word dapat berbeda menurut versi dan font;
PDF yang disertakan adalah hasil render yang diperiksa. Tidak ada perubahan
kode aplikasi, tes ulang aplikasi, atau pengukuran benchmark baru pada tahap
ini. Batas metode dan pengujian dari tahap sebelumnya tetap berlaku.
