# Matriks pengujian lintas mesin peramban dan ukuran layar

Dilakukan pada 4 November 2026 pada **satu komputer fisik Linux x86-64**. Tidak ada HP/tablet fisik tambahan yang terdeteksi melalui ADB. Ukuran seluler/tablet di bawah merupakan konfigurasi viewport, bukan bukti pengujian Android/iOS fisik.

| Mesin | Versi | Konfigurasi | Viewport CSS | Kasus | Galat JS |
| --- | --- | --- | --- | --- | --- |
| chromium | Chrome for Testing 156 | desktop-hd | 1366 × 768 | 17/17 | 0 |
| chromium | Chrome for Testing 156 | desktop-fhd | 1920 × 1080 | 17/17 | 0 |
| chromium | Chrome for Testing 156 | mobile-small | 360 × 640 | 17/17 | 0 |
| chromium | Chrome for Testing 156 | mobile-portrait | 390 × 844 | 17/17 | 0 |
| chromium | Chrome for Testing 156 | mobile-landscape | 844 × 390 | 17/17 | 0 |
| chromium | Chrome for Testing 156 | tablet | 820 × 1180 | 17/17 | 0 |
| firefox | 157.0 | desktop-hd | 1366 × 768 | 17/17 | 0 |
| firefox | 157.0 | desktop-fhd | 1920 × 1080 | 17/17 | 0 |
| firefox | 157.0 | mobile-small | 360 × 640 | 17/17 | 0 |
| firefox | 157.0 | mobile-portrait | 390 × 844 | 17/17 | 0 |
| firefox | 157.0 | mobile-landscape | 844 × 390 | 17/17 | 0 |
| firefox | 157.0 | tablet | 820 × 1180 | 17/17 | 0 |
| webkit | 27.2 | desktop-hd | 1366 × 768 | 17/17 | 0 |
| webkit | 27.2 | desktop-fhd | 1920 × 1080 | 17/17 | 0 |
| webkit | 27.2 | mobile-small | 360 × 640 | 17/17 | 0 |
| webkit | 27.2 | mobile-portrait | 390 × 844 | 17/17 | 0 |
| webkit | 27.2 | mobile-landscape | 844 × 390 | 17/17 | 0 |
| webkit | 27.2 | tablet | 820 × 1180 | 17/17 | 0 |

Total **306 eksekusi kasus** (17 kasus yang sama × 18 konfigurasi) memenuhi
harapan. Ini tetap 17 skenario, bukan 306 skenario berbeda. Selain hasil
hit/HP/graze/DP, diperiksa sinkronisasi HP/DP pertempuran, gerak eksplorasi
melalui kejadian tombol, handler kontrol virtual, render kanvas, dan tidak
adanya overflow horizontal. Pola Overdrive juga diperiksa pada loop animasi.

Layar sambutan HTML ditutup dengan kejadian tombol yang merambat dari
document. Skrip awal yang hanya menyiapkan state mesin membiarkan overlay
menutupi screenshot; prosedur itu diperbaiki lalu seluruh matriks diulang.
Laporan JSON dan screenshot di folder ini berasal dari pengulangan tersebut.
Ke-18 screenshot diperiksa melalui lembar kontak per mesin peramban.

Chromium dijalankan melalui agent-browser dengan Chrome for Testing.
Firefox dan WebKit memakai Playwright 1.64.1 dengan profil sementara karena
agent-browser tidak menyediakan mesin tersebut. WebKit 27.2 di Linux bukan
Safari di perangkat Apple. Dependensi yang kurang diekstrak dari paket Ubuntu
berhash terverifikasi hanya ke bundle WebKit milik tugas; tidak memasang
paket sistem atau mengakses profil peramban pribadi.

## Mengulang

Jalankan server PHP aplikasi pada loopback dengan port bebas. Tetapkan
`GAME_URL` ke `/game` pada port tersebut dan `TMPDIR` ke direktori scratch
milik tugas di bawah `~/tmp`. Untuk Chromium:

```bash
python docs/ulasan-round-1/validasi-lanjutan/matriks-chromium.py
```

Untuk Firefox dan WebKit, tetapkan `PLAYWRIGHT_MODULE` ke lokasi paket
Playwright, kemudian:

```bash
node docs/ulasan-round-1/validasi-lanjutan/matriks-playwright.cjs
```

Skrip menggunakan persiapan dan pengujian yang sama dengan pemeriksaan
browser sebelumnya. Semua konteks/sesi ditutup setelah tiap konfigurasi.
Hash mesin yang dimuat browser dicocokkan dengan berkas sumber lokal.

## Batas cakupan pengujian

- **Cakupan ditetapkan pada satu komputer fisik**, sesuai keputusan penulis
  pada 4 November 2026. HP/tablet/komputer kedua tidak diuji dan tidak lagi
  menjadi pekerjaan tertunda. Reviewer meminta variasi skenario tanpa
  menetapkan jumlah perangkat.
- Semua konfigurasi memakai satu OS/CPU. Mengubah viewport, DPR atau user
  agent tidak menggantikan perangkat keras lain.
- Handler pointer virtual diperiksa dengan kejadian sintetis. Runtime
  melaporkan `navigator.maxTouchPoints = 0`; tidak diklaim sebagai bukti
  digitizer atau gesture sentuh native. Tampilan kontrol sentuh berbeda
  pada emulasi; keterpakaian pada layar nyata memerlukan perangkat fisik.
- Pemeriksaan visual menunjukkan kanvas 4:3 tetap diberi letterbox pada
  layar potret. Ini bukan pengukuran keterbacaan oleh responden manusia.
- Tidak ada pengujian Safari iOS, Chrome Android fisik, performa GPU/FPS,
  seluruh jalur permainan, atau studi kegunaan manusia.
