# RENCANA PEMBARUAN FUNGSIONAL — "UNDERTALE: The Sunken Ruins"

Dokumen ini adalah **rencana eksekusi** (belum implementasi) untuk pembaruan seluruh
aspek fungsional / alur bisnis game. Berbasis kondisi kode saat ini
(commit `c326efd`). Setiap item punya: tujuan, lokasi file, perubahan, dan kriteria terima.

Stack: FlightPHP 3.x (backend) + Vanilla JS Canvas engine (frontend) + SQLite/JSON (save).

---

## 0. Ringkasan Arsitektur Saat Ini

```
Overworld ──encounter──> Battle ──resolve──> Overworld
   │                                    │
   │ save star                          │ game_over → Title
   ▼                                    ▼
POST /api/game/save            GET /api/game/save/@name
   │                                    │
   ▼                                    ▼
SaveRepository (SimplePdo → file fallback)
   │
   ▼
GameIntegrityValidator (HMAC-SHA256 + validasi stats)
```

State machine frontend (`game-main.js`): `TITLE → OVERWORLD ⇄ BATTLE → ENDING → TITLE`.

---

## 1. ASPEK: AUTENTIKASI & KEPEMILIKAN SAVE (Owner Token)

**Masalah saat ini**
- `owner_token` disimpan di session PHP dan dikirim ke client hanya lewat `GameController::index` untuk view. Tapi `storeSave` **mewajibkan** `owner_token` di session — jika user buka API langsung tanpa membuka `/game` dulu, save selalu 403.
- Belum ada binding antara nama slot dan owner selain string token di dalam JSON save.
- `loadSave` membolehkan siapa pun memuat slot siapa pun (hanya `owner_token` yang di-strip) → kebocoran data lintas pemain bila nama slot ditebak.

**Rencana**
| # | Perubahan | File |
|---|-----------|------|
| 1.1 | Tambah endpoint `GET /api/game/session` yang mengembalikan `owner_token` (idempoten: buat jika belum ada). Frontend memanggil ini saat boot sebelum save. | `GameApiController.php`, `routes.php`, `game-main.js` |
| 1.2 | `loadSave` menyertakan flag `is_owner` (bool) hasil perbandingan token, bukan hanya strip. Slot milik orang lain tetap boleh dibaca (leaderboard publik) tapi frontend tahu ini bukan save-nya. | `GameApiController.php` |
| 1.3 | Validasi `owner_token` dipusatkan lewat helper `Session::ensureOwnerToken()` agar tidak duplikasi logika di dua controller. | `GameController`, `GameApiController` |
| 1.4 | (Opsional/aman) Rate-limit ringan per session pada POST save (mis. maksimum N save/detik) untuk cegah spam. | `SecurityHeadersMiddleware` atau middleware baru `SaveRateLimitMiddleware` |

**Kriteria terima**
- User bisa POST save walau belum pernah membuka `/game` (token dibuat otomatis).
- `GET /api/game/save/@name` mengembalikan `is_owner: true|false`.
- Test unit baru untuk: token auto-create, `is_owner` benar.

---

## 2. ASPEK: INTEGRITAS & ANTI-CHEAT SAVE

**Masalah saat ini**
- Secret HMAC default `'undertale-flight-secret'` **hardcoded** di `GameIntegrityValidator` — siapa pun yang baca source bisa memalsukan signature.
- `verifySignature` tidak diverifikasi saat `loadSave` (hanya saat overwrite dengan `previous_signature`). Save yang dimodifikasi manual di file belum ditolak.
- Field `dp`, `exp`, `gold`, `inventory` tidak divalidasi sama sekali (bisa negatif / tak wajar).
- `updated_at` / `slot_name` dikecualikan dari signature (benar), tapi tidak ada proteksi anti-replay lintas slot.

**Rencana**
| # | Perubahan | File |
|---|-----------|------|
| 2.1 | Pindahkan secret ke config: `game.signature_secret` dari `.env` (`GAME_SIGNATURE_SECRET`). Fallback tetap ada untuk dev, tapi warn bila default dipakai di produksi. | `GameIntegrityValidator.php`, `config_sample.php`, `Config::ENV_MAP`, `.env.example`, `services.php` |
| 2.2 | Validasi tambahan di `validateSaveState`: `gold >= 0`, `exp >= 0`, `dp >= 0`, `inventory` harus array string ≤ kapasitas 8, `room_id` dalam 1..4. | `GameIntegrityValidator.php` |
| 2.3 | `loadSave` (dan/atau `SaveRepository::load`) mengembalikan status `signature_valid`; frontend menampilkan warning bila save tampered dan menolak CONTINUE sampai di-acknowledge. | `GameApiController.php`, `SaveRepository.php`, `game-main.js` |
| 2.4 | Tambahkan test: signature invalid terdeteksi, field negatif ditolak, secret dari config dipakai. | `GameIntegrityValidatorTest.php` |

**Kriteria terima**
- Secret tidak lagi hardcoded (dapat di-inject dari config/env).
- Save tampered tidak bisa di-continue tanpa peringatan.
- Field numerik negatif / inventory tak wajar → 422.

---

## 3. ASPEK: ALUR SIMPAN/MUAT (Save / Load Flow)

**Masalah saat ini**
- `saveGameToBackend` mengirim field terbatas (`player_name, lv, hp, room_id, kills, spares, playtime_seconds, inventory`). Field penting engine (`puzzleSolved`, `puzzleSequence`, `monsters`, `ignis`, `gold`, `exp`, `dp`) **tidak terkirim** → CONTINUE kehilangan progres puzzle & status monster.
- `deserializeState` bisa baca format kaya (`data.player`, `data.monsters`), tapi data yang disimpan tidak pernah kaya → selalu jatuh ke fallback dangkal.
- Tidak ada handling konflik dua tab / dua device (last-write-wins tanpa peringatan).
- `continueSavedGame` mencoba backend lalu localStorage tanpa memberi tahu user slot mana yang dipakai.

**Rencana**
| # | Perubahan | File |
|---|-----------|------|
| 3.1 | Kirim `serializeState()` lengkap sebagai `save_data` (nested) **plus** field flat untuk leaderboard. Backend simpan keduanya. | `game-main.js`, `SaveRepository.php` (`save_data` sudah menyimpan seluruh payload → cukup pastikan payload kaya) |
| 3.2 | `GameApiController::storeSave` memvalidasi payload kaya: cek `player` objek, `monsters` objek bila ada, `puzzleSequence` array string. | `GameApiController.php`, `GameIntegrityValidator.php` |
| 3.3 | Tambah `POST /api/game/save` parameter `client_timestamp`/`device_id` opsional; server tolak bila `updated_at` server lebih baru dari `client_timestamp` yang dikirim (deteksi overwrite basi). Praktisnya: kirim `payload['client_updated_at']` dan bandingkan. | `GameApiController.php`, `SaveRepository.php`, `game-main.js` |
| 3.4 | Frontend: tampilkan banner "Loaded from Cloud" vs "Loaded from Local" setelah CONTINUE. | `game-main.js` (render title/overworld toast) |
| 3.5 | Simpan otomatis (autosave) saat transisi ruangan & setelah battle, bukan hanya di SAVE star. | `overworld-engine.js` (`startRoomTransition`, `resolveMonster`) → via callback `onSave` |

**Kriteria terima**
- CONTINUE memulihkan `puzzleSolved` dan status monster.
- Autosave terjadi otomatis tanpa kehilangan progres bila tab ditutup.
- Tidak ada regresi pada test SaveRepository/GameApiController.

---

## 4. ASPEK: LEADERBOARD & PERINGKAT

**Masalah saat ini**
- Peringkat disortir `kills ASC, playtime ASC`. Definisi "skor" tidak eksplisit dan tidak fair untuk genocide runner (kill dianggap buruk selalu).
- Papan hanya menampilkan semua entry tanpa pembagian kategori (Pacifist / Neutral / Genocide).
- Belum ada dedup per pemain (satu nama bisa menuhin papan).
- `leaderboard()` API hardcode limit 15; view hardcode 20.

**Rencana**
| # | Perubahan | File |
|---|-----------|------|
| 4.1 | Definisikan **skor gabungan** eksplisit: mis. `score = (spares * 100) - (kills * 50) - playtime_seconds/60` atau kategori terpisah. Diskusikan dengan user; default usulan: **papan per kategori** (Pacifist, Neutral, Genocide) + kolom skor. | `SaveRepository::getLeaderboard`, `leaderboard.twig` |
| 4.2 | Tambah filter kategori via query `?route=pacifist|neutral|genocide` pada API & view. | `GameApiController.php`, `GameController.php`, `routes.php`, `leaderboard.twig` |
| 4.3 | Dedup: satu entry terbaik per `player_name` (dan per owner bila terautentikasi). | `SaveRepository::getLeaderboard` |
| 4.4 | Tampilkan peringkat global (#), peringkat kategori, dan badge route (sudah ada sebagian) + waktu tempuh. | `leaderboard.twig`, `game-main.js` (title menu) |
| 4.5 | Test: sorting per kategori, dedup, limit param. | `SaveRepositoryTest.php`, `GameApiControllerTest.php` |

**Kriteria terima**
- API & view mendukung filter kategori.
- Papan deduplikasi per pemain.
- Aturan peringkat didokumentasikan di `docs/`/README.

---

## 5. ASPEK: STATE MACHINE & ALUR PERMAINAN (Frontend)

**Masalah saat ini**
- `handleGameComplete` menyimpan `room_id: 4` hardcoded (tidak berbahaya tapi tidak semantik).
- Setelah ENDING, `state = TITLE` tapi `titleMenu.hasExistingSave` tidak di-refresh → slot baru muncul setelah reload.
- `handleBattleComplete` untuk `game_over` kembali ke TITLE tanpa menawarkan CONTINUE dari autosave terakhir.
- Tidak ada pause menu (selain save prompt & stats C).
- `updateTitle` → LEADERBOARD navigasi penuh (`window.location.href`) keluar dari canvas.

**Rencana**
| # | Perubahan | File |
|---|-----------|------|
| 5.1 | Setelah ending/tamat, refresh `checkExistingSave()` agar CONTINUE langsung tersedia. | `game-main.js` |
| 5.2 | `game_over` menawarkan pilihan: RETRY dari autosave terakhir / ke Title (menggunakan `GAME_STATES` baru `GAME_OVER`). | `game-main.js`, `battle-engine.js` |
| 5.3 | Tambah **Pause Menu** (tombol C saat OVERWORLD & BATTLE): Resume, Save, Stats, Return to Title. State `PAUSED`. | `game-main.js`, `overworld-engine.js` |
| 5.4 | LEADERBOARD in-canvas overlay (tanpa meninggalkan halaman) atau minimal konfirmasi sebelum keluar. | `game-main.js` |
| 5.5 | Simpan `playtimeSeconds` lintas save/continue secara konsisten (saat ini totalPlaytime terpisah dari engine). | `game-main.js`, `overworld-engine.js` |

**Kriteria terima**
- Playtest: ending → bisa langsung CONTINUE tanpa reload.
- Pause menu berfungsi tanpa menyebabkan input "stuck".
- Test JS (`tests/test-overworld-engine.js`) diperluas untuk state transitions.

---

## 6. ASPEK: KONTEN GAMEPLAY (Ruins, Battle, Puzzle)

**Masih bolong / bisa diperdalam**
- Hanya 4 ruangan (Room 1–4) dengan 3 monster (Hopkins, Phantasma, Ignis). Cek `initRooms()` untuk detail.
- Puzzle hanya di Room 2 (urutan Red→Blue→Orange).

**Rencana**
| # | Perubahan | File |
|---|-----------|------|
| 6.1 | Audit `initRooms()` & dokumentasikan peta ruangan + trigger (encounter, save star, puzzle, ending gate) di `docs/GAME-DESIGN.md`. | `overworld-engine.js`, docs |
| 6.2 | Tambah minimal 1 ruangan opsional dengan reward (item/EXP) untuk memperkuat loop eksplorasi. | `overworld-engine.js`, `asset-manager.js` |
| 6.3 | Verifikasi keseimbangan: HP/DP/damage monster vs LV player (lihat `battle-engine.js`, `MONSTER_DEFINITIONS`). | `battle-engine.js` |
| 6.4 | Pastikan semua 3 route ending reachable & teruji (kondisi `triggerEnding`). | `overworld-engine.js` |

**Kriteria terima**
- Peta & trigger terdokumentasi.
- Semua route ending bisa dicapai pada playtest terarah.

---

## 7. ASPEK: OBSERVABILITAS & ERROR HANDLING

**Masalah saat ini**
- Banyak `catch (_) {}` menelan error diam-diam (frontend & `services.php` DB init).
- `SaveRepository` menelan exception lalu fallback file tanpa log.
- Frontend `console.warn` digunakan, tapi tidak ada pelaporan terpusat.

**Rencana**
| # | Perubahan | File |
|---|-----------|------|
| 7.1 | Ganti `catch (_) {}` frontend dengan helper `safeLog(category, err)` yang bisa di-toggle via config/env (`app.debug`). | `game-main.js`, `overworld-engine.js` |
| 7.2 | Backend: log kegagalan DB/fallback via `error_log` atau logger Tracy alih-alih diam. | `SaveRepository.php`, `services.php` |
| 7.3 | Kirim `X-Request-Id` / log endpoint? (opsional, evaluasi biaya) | middleware |
| 7.4 | Pastikan pesan error API tidak membocorkan detail internal (sudah 422/403/500 generik — verifikasi). | `GameApiController.php` |

**Kriteria terima**
- Error tidak lagi hilang tanpa jejak di mode debug.
- Test tetap hijau; tidak ada `catch` kosong pada jalur kritikal.

---

## 8. ASPEK: KEAMANAN & KONFIGURASI

**Rencana**
| # | Perubahan | File |
|---|-----------|------|
| 8.1 | Tambah `GAME_SIGNATURE_SECRET` ke `.env.example` + dokumentasi di `SECURITY.md`. | `.env.example`, `SECURITY.md` |
| 8.2 | Pastikan file save di `app/storage/saves/` tidak dapat diakses langsung via web (cek `.htaccess` / server config). | `public/.htaccess`, `docs` |
| 8.3 | Batasi ukuran body POST save (mis. 64KB) untuk cegah payload besar. | `SecurityHeadersMiddleware` / middleware baru |
| 8.4 | Cek CSP `script-src` masih `'self'` + nonce; pastikan tidak ada inline baru tanpa nonce. | `SecurityHeadersMiddleware.php`, view |

**Kriteria terima**
- Secret terdokumentasi & tidak hardcoded.
- Batas ukuran body berlaku dan teruji.

---

## 9. ASPEK: PENGUJIAN & KUALITAS

**Rencana**
| # | Perubahan |
|---|-----------|
| 9.1 | Perluas `tests/test-overworld-engine.js` untuk: save/deserialize kaya, ending routes, pause, autosave. |
| 9.2 | Tambah test unit PHP: session token auto-create, `is_owner`, signature tamper, filter leaderboard, dedup. |
| 9.3 | Pastikan `composer check` (PHPUnit + PHPStan level 8) hijau setelah setiap fase. |
| 9.4 | (Opsional) CI workflow menjalankan PHPUnit + PHPStan + node test. |

**Kriteria terima**
- Coverage alur bisnis utama (save, load, battle resolve, ending) teruji.
- `composer check` hijau.

---

## 10. URUTAN EKSEKUSI USULAN (Phase)

> Eksekusi bertahap, tiap fase harus lulus `composer check` + node test sebelum lanjut.

| Fase | Cakupan | Risiko |
|------|---------|--------|
| **P1** | Aspek 1 (owner token) + 8.1/8.3 (secret & body limit) | Rendah |
| **P2** | Aspek 2 (integritas & anti-cheat) + 9.2 (test validasi) | Sedang |
| **P3** | Aspek 3 (save/load kaya + autosave) | **Tinggi** (kompatibilitas save lama) |
| **P4** | Aspek 5 (state machine: pause, game over, refresh) | Sedang |
| **P5** | Aspek 4 (leaderboard kategori + dedup) | Sedang |
| **P6** | Aspek 6 (konten gameplay) + docs | Rendah–Sedang |
| **P7** | Aspek 7 (observability) + 8.2/8.4 (security polish) + 9.1/9.3 | Rendah |

**Prinsip lintas fase (dari AGENTS.md)**
- Tanpa `Flight::` facade di app layer; inject `Engine`.
- Tanpa `$_ENV` di luar bootstrap.
- Setiap perubahan aplikasi wajib disertai test + `composer check`.
- Satu pola per concern.

---

## 11. PERTANYAAN TERBUKA (butuh keputusan user sebelum eksekusi)

1. **Aturan leaderboard**: papan global tunggal dengan skor gabungan, atau papan terpisah per kategori (Pacifist/Neutral/Genocide)?
2. **Autosave**: boleh menimpa slot otomatis tanpa konfirmasi, atau hanya slot khusus "AUTOSAVE"?
3. **Pause menu**: perlu tombol in-canvas (mouse/touch) selain keyboard C?
4. **Kompatibilitas save lama**: perlu migrasi save format lama ke baru, atau reset (musim baru)?
5. **Konten baru** (Aspek 6): tambah ruangan/monster baru, atau cukup polish 4 ruangan yang ada?
6. **Rate-limit & body limit**: nilai ambang yang diinginkan.

---

*Dokumen ini belum mengubah kode apa pun. Menunggu persetujuan untuk mulai dari Fase P1.*

---

## STATUS EKSEKUSI — SELESAI (P1–P7)

Semua fase dieksekusi. Keputusan default yang dipakai:

| Pertanyaan | Keputusan |
|------------|-----------|
| Leaderboard | Papan tunggal dengan **filter kategori** (All/Pacifist/Neutral/Genocide) + dedup per pemain |
| Autosave | Menimpa slot yang sama secara otomatis (tanpa slot terpisah), ditandai `autosave: true` |
| Pause menu | Keyboard (C buka, Z pilih, X kembali) |
| Save lama | Kompatibel (deserialize mendukung format flat & kaya) |
| Konten baru | Cukup polish 4 ruangan yang ada + dokumentasi GAME-DESIGN.md |
| Rate/body limit | `game.max_save_bytes` = 65536 byte (env `GAME_MAX_SAVE_BYTES`) |

### Ringkasan perubahan per aspek

| Aspek | Hasil |
|-------|-------|
| 1. Owner token | `ensureOwnerToken()` di 2 controller; endpoint `GET /api/game/session`; `loadSave` kirim `is_owner` |
| 2. Integritas | Secret dari config/env; validasi `gold/exp/dp/inventory/room_id/puzzleSequence` + `player` nested; `signature_valid` di respons |
| 3. Save/Load | `buildSavePayload()` kaya (puzzle+monster); `autosave()` saat transisi & battle; banner Cloud/Local |
| 4. Leaderboard | Filter `?route=`; dedup per pemain; kolom rank & route; tab filter di view |
| 5. State machine | `PAUSED` + `GAME_OVER`; refresh slot setelah ending; retry dari checkpoint |
| 6. Konten | `docs/GAME-DESIGN.md` (peta, trigger, monster, aturan ending) |
| 7. Observability | `logFallback()` server; `safeLog()` frontend (gated `window.GAME_DEBUG`); proteksi `.htaccess` |

### Verifikasi
- `composer test` — 54 tes lulus (1 skipped pre-existing)
- `composer analyse` — PHPStan level 8, 0 error
- `node tests/test-overworld-engine.js` — 17 tes lulus

### Catatan terbuka untuk iterasi berikutnya
- ~~Tambah ruangan opsional berhadiah (Aspek 6.2).~~ **SELESAI** — Room 5 "The Hidden Vault" dengan treasure chest sekali-klaim.
- ~~Autosave slot terpisah.~~ **SELESAI** — autosave menulis ke `<nama>_auto`, save manual ke `<nama>`.
- ~~Rate-limit per session (Aspek 1.4).~~ **SELESAI** — `save_rate_limit` (20/10s) → HTTP 429.
