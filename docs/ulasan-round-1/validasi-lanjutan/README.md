# Status validasi lanjutan — 4 November 2026

| Pekerjaan | Status | Bukti |
| --- | --- | --- |
| Benchmark setelah perbaikan | Selesai: 3 beban × 5 jumlah proyektil × 30 ulangan | [Metode dan hasil](benchmark.md), [sampel mentah](hasil-benchmark.json), [skrip](benchmark-relatif.js) |
| Lintas mesin peramban | Selesai: Chromium, Firefox, WebKit × 6 viewport; 306/306 eksekusi dari 17 skenario yang sama memenuhi kriteria | [Matriks dan batas pengujian](lintas-browser.md), `hasil-chromium.json`, `hasil-firefox-webkit.json`, 18 screenshot |
| Cakupan perangkat fisik | **Ditetapkan: satu komputer Linux**, sesuai keputusan penulis; tidak ada pekerjaan perangkat kedua yang tertunda | Hasil berlaku pada lingkungan uji ini; emulasi tidak membuktikan kompatibilitas perangkat fisik lain |
| Audit seluruh 20 referensi | Selesai untuk keberadaan, metadata dan relevansi sitiran; 4 varian sumber dicatat | [Audit per referensi](audit-referensi.md), [manifest](referensi-terverifikasi.json), ekspor BibTeX/RIS |
| Integrasi ke naskah | Selesai: abstrak, metode, Tabel 2, pembahasan, kesimpulan dan referensi | [DOCX](../naskah-revisi.docx), [PDF sembilan halaman](../naskah-revisi.pdf), [pemeriksaan editorial](../pemeriksaan-editorial.md) |

Tabel benchmark lama diarsipkan dalam `benchmark-historis.json`; nilainya
bukan hasil implementasi baru. Skrip benchmark asli juga dijalankan kembali
pada `benchmark-asli.log`. Pengukuran tambahan mencakup seluruh pembaruan
mesin dengan gerak nonnol, bukan fungsi CCD terisolasi atau FPS.

Audit menggunakan sumber primer; pembatasan akses ACM/PDF, termasuk
referensi 9 dan 10, dijelaskan dalam laporan. Empat perbedaan nama/urutan
penulis tidak disembunyikan. Audit tidak mereplikasi kesimpulan empiris
seluruh makalah. Tanggal akses dokumen web dibedakan dari tahun publikasi.

Verifikasi aplikasi pada tahap ini: Bullet Engine 19/19, Overworld 31/31,
PHPUnit 59 tes/181 assertion dan PHPStan lulus. Tidak ada perubahan kode
aplikasi pada tiga pekerjaan validasi lanjutan ini. Jumlah penguji tetap
satu orang dengan bantuan skrip otomatis.

Penulis menetapkan penggunaan satu komputer pada 4 November 2026. Komentar
reviewer yang diterima meminta variasi skenario, tanpa menetapkan jumlah
perangkat. Kasus batas inti/graze, diagonal, meleset dan pemain bergerak
sudah tercakup dalam hasil pengujian. Pengujian perangkat fisik tambahan
berada di luar cakupan revisi ini; keterbatasannya tetap dinyatakan.
