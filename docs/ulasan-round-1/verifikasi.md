# Verifikasi lokal

Waktu pencatatan: 2026-11-03T18:22:29+08:00.

- Sumber DOCX identik byte per byte dengan berkas reviewer di `docs/`.
- SHA-256 sumber: `fe14b5d4e6d1810a77d3ef4823c290d53ad6d31c381346bc00f1629688662748`.
- Arsip DOCX revisi lolos pemeriksaan ZIP dan dapat dibuka oleh python-docx.
- Empat gambar inline dipertahankan; diagram 1–2 menjadi 2400 × 1300 piksel.
- Tabel fungsional memuat satu baris judul dan 17 baris hasil.
- Tabel benchmark historis tetap memuat lima beban dan nilainya tidak diubah.
- Properti keep_with_next judul dan italic istilah hitbox, graze, benchmark,
  tunneling, game, bullet-hell diperiksa secara programatis di luar referensi.
- Pengujian tambahan: 15 memenuhi kriteria, 2 batasan gerak relatif tercatat.
- Bullet Engine: 15/15 lulus.
- Overworld: 31/31 lulus.
- PHPUnit: 59 tes, 181 assertion, lulus.
- PHPStan: tidak ada error.

Tata letak hasil cetak belum diperiksa karena Word/LibreOffice tidak tersedia.
Tidak ada pengukuran ulang benchmark atau pengujian partisipan baru.
Jumlah penguji awal dikonfirmasi penulis pada 2026-11-04: satu orang
dengan bantuan skrip otomatis. Subbab 2.3 dan tanggapan reviewer diperbarui;
penanda konfirmasi dihapus. Perubahan ini hanya menyangkut dokumen; hasil
tes di atas tetap merupakan hasil eksekusi sebelumnya.
