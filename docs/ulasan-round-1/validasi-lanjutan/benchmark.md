# Pengukuran ulang benchmark setelah perbaikan CCD

Diukur pada 2026-11-04T06:54:45.843Z, commit `fcacaad989a0`, Node.js v24.21.0, Linux 7.2.9-arch1-1 x64, Intel(R) Core(TM) i3-1005G1 CPU @ 1.20GHz.

Skrip benchmark asli dijalankan ulang tanpa perubahan; log lengkap pada `benchmark-asli.log`. Angka perkiraan aset audio dalam log adalah bagian skrip lama, bukan hasil pengukuran CCD.

Pengukuran tambahan memakai 30 ulangan, 300 pembaruan pemanasan dan 1.200 pembaruan terukur per ulangan. Seluruh sampel disimpan pada `hasil-benchmark.json`. Median untuk 30 sampel dihitung dari rata-rata sampel terurut ke-15 dan ke-16.

| Beban | Proyektil | Median ms/pembaruan | Min–maks ms |
| --- | ---: | ---: | --- |
| diam | 20 | 0.000597 | 0.000386–0.004972 |
| diam | 50 | 0.001232 | 0.000910–0.001712 |
| diam | 100 | 0.001922 | 0.001708–0.003463 |
| diam | 200 | 0.004061 | 0.003748–0.005585 |
| diam | 500 | 0.011328 | 0.009802–0.014799 |
| proyektil-bergerak | 20 | 0.001444 | 0.001129–0.003174 |
| proyektil-bergerak | 50 | 0.003093 | 0.002771–0.004733 |
| proyektil-bergerak | 100 | 0.009155 | 0.006130–0.012691 |
| proyektil-bergerak | 200 | 0.016089 | 0.011507–0.023807 |
| proyektil-bergerak | 500 | 0.042349 | 0.031763–0.064099 |
| gerak-relatif | 20 | 0.002404 | 0.001986–0.005975 |
| gerak-relatif | 50 | 0.005246 | 0.004735–0.009322 |
| gerak-relatif | 100 | 0.009734 | 0.005964–0.012989 |
| gerak-relatif | 200 | 0.013290 | 0.011730–0.020274 |
| gerak-relatif | 500 | 0.033985 | 0.029259–0.049203 |

Proyektil bergerak mengikuti posisi pada lingkaran radius 80 piksel dengan
kenaikan sudut 0,02 radian per langkah; sapuan antarposisi memiliki panjang
nonnol. Pemain pada beban gerak relatif bergantian ke kanan/kiri setiap
langkah dengan kecepatan bawaan 3,2 piksel. Skrip menegaskan jumlah objek tetap,
tidak ada hit/graze, dan posisi awal/akhir benar-benar berbeda pada mode bergerak.
Dengan demikian, pengukuran memakai cabang proyeksi segmen relatif, termasuk
biaya pemindahan proyektil dan keseluruhan pembaruan mesin.

Hasil bukan waktu fungsi CCD murni, tidak mengukur render/FPS, dan tidak
membuktikan kapasitas maksimum. Hanya satu komputer fisik; beban sistem,
penjadwalan, dan optimasi JIT tidak sepenuhnya dikendalikan. Perbedaan nilai
antarbeban tidak boleh dianggap sebagai bukti bahwa gerak relatif lebih cepat
atau lebih lambat secara kausal. Tidak ada klaim peningkatan kinerja berdasarkan
perbandingan dengan angka historis pada sistem operasi yang berbeda.
