=# GAME DESIGN — UNDERTALE: The Sunken Ruins

Dokumen desain gameplay: peta ruangan, trigger, monster, puzzle, dan aturan rute ending.
Basis kode: `public/assets/js/overworld-engine.js`, `battle-engine.js`, `game-main.js`.

---

## 1. Alur Permainan (High-Level)

```
TITLE ──NEW GAME──▶ OVERWORLD ⇄ BATTLE ──(Grand Gate)──▶ ENDING ──▶ TITLE
  │                     │                                    
CONTINUE               SAVE ▸ bintang SAVE / autosave
```

State machine (`GameMain`, `GAME_STATES`):
- `TITLE` — menu: NEW GAME / CONTINUE (bila ada slot) / LEADERBOARD
- `OVERWORLD` — eksplorasi 4 ruangan
- `BATTLE` — pertarungan turn-based (ACT / FIGHT / ITEM / MERCY)
- `PAUSED` — menu pause (RESUME / SAVE / STATS / RETURN TO TITLE)
- `GAME_OVER` — layar kalah, opsi retry dari checkpoint terakhir
- `ENDING` — kartu hasil akhir sesuai rute

---

## 2. Peta Ruangan

| # | Nama | Isi Utama | Keluar |
|---|------|-----------|--------|
| **1** | The Petal Bed | Flowerbed (inspect), Delta Rune Pillar (inspect) | Timur → Room 2 |
| **2** | Hall of the Prism | Riddle Tablet (teka-teki), 3 pressure plate (Ruby/Sapphire/Amber) | Barat → Room 1; Timur → Room 3 (terkunci sampai puzzle selesai); **Selatan → Room 8 (Crystal Grotto)** |
| **3** | The Echoing Crossroad | Ruins Sign (inspect), monster roaming Hopkins & Phantasma, SAVE star | Barat → Room 2; Timur → Room 4; **Utara → Room 5 (Hidden Vault)**; **Selatan → Room 6 (Whispering Cavern)** |
| **4** | The Hearth Chamber | Brazier x2 (inspect), Ignis boss, Grand Gate, SAVE star | Barat → Room 3; Gerbang utara → ENDING |
| **5** | The Hidden Vault | Plaque (lore), **Treasure Chest** (reward sekali) | Selatan → Room 3 |
| **6** | The Whispering Cavern | Black pool (inspect), echoing rock (inspect) | Utara → Room 3; Timur → Room 7 |
| **7** | The Forgotten Library | Open tome (lore Ignis), **Hidden stash** (reward sekali) | Barat → Room 6 |
| **8** | Crystal Grotto | Azure crystals, resonance crystal (inspect) | Utara → Room 2; Selatan → Room 9 |
| **9** | The Deep Spring | Mossy stele (lore), **Healing Spring** (full heal sekali), NPC Spring Spirit | Utara → Room 8 |
| **10** | The Sunken Shrine (RAHASIA) | Forgotten Idol (NPC), **Altar** (Heart Locket, +30 EXP, +80 GOLD) | Utara → Room 6 (**butuh Rusty Key**) |

### 2.0 Progresi & cabang eksplorasi

Jalur utama: **1 → 2 → 3 → 4 → (ending)**. Cabang opsional untuk eksplorasi:
- **Room 3 → 5** (Hidden Vault): treasure chest.
- **Room 3 → 6 → 7** (Whispering Cavern → Forgotten Library): lore + **hidden stash berisi Rusty Key** + NPC Scribe.
- **Room 2 → 8 → 9** (Crystal Grotto → Deep Spring): inspectables + **healing spring** + NPC Spring Spirit.
- **Room 6 → 10** (Sunken Shrine, **RAHASIA**): gerbang besi terkunci — butuh **Rusty Key** dari Library. Berisi reward terbesar.

### 2.0b Sistem Eksplorasi

- **NPC talkable**: Froggit Elder (Room 1, petunjuk), Scribe (Room 7, lore + hint), Spring Spirit (Room 9), Forgotten Idol (Room 10). Tanda `!` muncul saat pemain mendekat.
- **Mini-map**: pojok kanan atas, hanya menampilkan ruangan yang sudah **dikunjungi** (`visitedRooms`), ruangan aktif berdenyut.
- **JOURNAL (in-game)**: buka menu `[C]` → **JOURNAL**. Tiga tab:
  - **ROOMS** — daftar ruangan yang dikunjungi + penanda ★ (treasure diambil), ♥ (spring dipakai), ☻ (ada NPC).
  - **MONSTERS** — bestiary: setiap monster mencatat `encounters / spared / slain` (Hopkins, Phantasma, Lumen Wisp, Ignis).
  - **LORE** — catatan relik yang dibaca & NPC yang ditemui.
  - Navigasi: `[←/→]` ganti tab, `[↑/↓]` scroll, `[X]` kembali. Data (`journal.seenMonsters`, `journal.readLore`) tersimpan di save.
- **Gerbang terkunci** (`requiresItem`): mis. gate Room 6 butuh `Rusty Key`. Menyentuh tanpa kunci → pesan, tidak pindah ruangan.
- **Monster baru**: **Lumen Wisp** (Room 6) — roaming encounter, HP 40, bisa spared/defeated.
- Collectible dilacak di `claimedRewards` / `claimedSprings` (key `"roomId:itemId"`); kunjungan di `visitedRooms`. Semua ikut tersimpan di save.



### 2.1 Trigger penting per ruangan

- **Room 1**: dua `inspectables` (flowerbed, pillar) — hanya dialog lore.
- **Room 2**: `plates` dengan urutan benar **Red → Blue → Orange**. Salah urutan → reset ke kosong. Gerbang barat Room 2 (`isLocked: () => !puzzleSolved`) membuka akses ke Room 3.
- **Room 3**: AI roaming `hopkins` & `phantasma` memicu encounter saat bersentuhan; ada SAVE star.
- **Room 4**: Ignis memblokir archway sebelum resolved. Barrier api (y≈90) memblokir gerbang permukaan sampai Ignis defeated **atau** spared. Setelah itu gerbang utara memicu `triggerEnding()`.
- **Room 5 (Hidden Vault)**: ruangan opsional diakses dari pintu utara Room 3. Berisi **Treasure Chest** yang memberikan reward **sekali** (item `Butterscotch Pie`, +15 EXP, +25 GOLD) via `claimTreasure()`. Autosave otomatis saat reward diklaim.

### 2.2 Grace period setelah battle (anti soft-lock)

Setelah **setiap** battle selesai, `resolveMonster()`:
- Menyetel `encounterCooldown = 1.5` detik → touch encounter diabaikan sementara.
- Memanggil `nudgePlayerFromMonster()` → mendorong pemain keluar dari radius encounter monster, sehingga battle yang di-**flee** tidak langsung ter-trigger ulang (mencegah loop terkunci).
- Autosave otomatis.

Saat **CONTINUE/save dimuat**, `deserializeState()` memanggil `placePlayerInRoom()` untuk menempatkan pemain di spawn aman ruangan tsb + memberi `encounterCooldown = 1.0`.

---

## 3. Monster & Pertarungan

Definisi monster ada di `battle-engine.js` (`MONSTER_DEFINITIONS`).

| Monster | Lokasi | Catatan |
|---------|--------|---------|
| Hopkins | Room 3 (roaming) | Bisa FIGHT (kill) atau MERCY (spare) |
| Phantasma | Room 3 (roaming) | Bisa FIGHT / MERCY |
| Lumen Wisp | Room 6 (roaming) | Bisa FIGHT / MERCY; HP 40, EXP 22, GOLD 30 |
| Ignis (Boss) | Room 4 | Guardian; menentukan akses gerbang permukaan |

Setelah battle selesai, `OverworldEngine.resolveMonster()` menyinkronkan:
- `hp`, `inventory`, `kills`, `spares`, `gold`, `exp`, **`dp`**
- status monster (`alive/defeated/spared`)
- `updatePlayerLevel()` berdasarkan kills
- **autosave** otomatis

### 3.1b Boss — Guardian Ignis (3 fase)

Boss punya sistem fase di `BattleEngine` (`checkIgnisPhaseTransitions`). Ambang HP proporsional terhadap `maxHp` (90): Phase 2 ≈ 66% (60 HP), Phase 3 ≈ 40% (36 HP).

| Fase | Kondisi masuk | Soul mode | Attack pattern |
|------|---------------|-----------|----------------|
| **1** | awal / `enemyTurnCount < 2` | red | `pattern_ignis_flame` (5.0s) |
| **2** | `hp <= 60` **atau** `enemyTurnCount >= 2` | **blue** (gravity) | `pattern_ignis_gravity` (5.0s) |
| **3** | `hp <= 36` **atau** `pacifistCount >= 3` **atau** `enemyTurnCount >= 5` | red | `pattern_ignis_hesitant` (flame menjauh saat HP<5) |

Di Phase 3, `enemy.canSpare = true` → MERCY → Spare menang damai (`triggerIgnisPacifistYield`).

**Keseimbangan (retuned agar tidak terlalu sulit):**
- HP Ignis **90** (dulu 120), ATK **5** (dulu 6).
- FIGHT player: weak 12-15, normal 26-30+2·LV, critical 38-45+3·LV.
- Soul Cleave: **45-54** dmg → 2 hit.
- Normal hit ≈ 28-32 @LV1 → **3-4 hit** untuk kalahkan boss.
- Heal Prayer: **12 DP / +10 HP** (dulu 16 DP / +6 HP). Pacify: 24 DP. Soul Cleave: 20 DP.
- Item: Monster Candy **+15 HP**, Butterscotch Pie **+30 HP** (dulu +10/+20).
- Start inventory: **2× Monster Candy + 1× Butterscotch Pie**.
- Bullet Ignis: spiral flame dmg 2, beams 3, gravity obstacle 2-3 (dulu 3-4).

**Aturan penting:**
- **Hanya ACT damai** (`talk`/`plead`/`reason`/`refuse`) yang menaikkan `pacifistCount`. **`check` TIDAK menghitung** (cegah spare lewat spam Check).
- Fase 2→3 bisa dicapai murni lewat `enemyTurnCount >= 5` → pemain damai **tidak pernah stuck** di Phase 2.
- Boss **tidak bisa di-flee** ("You cannot run from a Guardian of the Gate!").
- `player.deathCount` naik tiap game over → memicu **death-memory meta-dialogue** Ignis.


### 3.1 Kurva Level (kills → LV)

| Kills | LV | Max HP |
|-------|----|--------|
| 0 | 1 | 20 |
| 1 | 2 | 24 |
| 2 | 3 | 28 |
| ≥3 | 4 | 99 (lihat catatan) |

> `GameIntegrityValidator::calculateMaxHp()` menggunakan `20 + (lv-1)*4` dan menutup di 99 untuk LV ≥ 20. Kedua sumber harus tetap konsisten.

---

## 4. Aturan Rute Ending

Ditentukan di `OverworldEngine.triggerEnding()`:

| Kondisi | Rute |
|---------|------|
| `kills === 0 && spares >= 1` | `true_pacifist` |
| `kills >= 3` | `genocide` |
| lainnya | `neutral` |

Klasifikasi server-side (`SaveRepository::classifyRoute`) mencerminkan aturan ini untuk pengelompokan leaderboard.

---

## 5. Sistem Save

| Jalur | Kapan | Slot | Payload |
|-------|-------|------|---------|
| Manual (bintang SAVE / Pause→SAVE) | Pemain menyentuh SAVE star atau menu pause | `<nama>` (mis. `FRISK`) | `buildSavePayload()` lengkap |
| Autosave | Transisi ruangan & setelah battle | `<nama>_auto` (mis. `FRISK_auto`) | payload sama, ditandai `autosave: true` |

**Penting**: autosave memakai slot terpisah (`_auto`) sehingga **tidak menimpa save manual** pemain.

Payload menyertakan field **flat** (untuk leaderboard & validasi server) **plus** snapshot **nested** (`player`, `roomId`, `puzzleSequence`, `monsters`, `ignis`, `treasureClaimed`) agar CONTINUE memulihkan progres puzzle, status monster, dan reward vault.

`continueSavedGame()` mencoba slot dengan prioritas: **manual cloud → autosave cloud → manual lokal → autosave lokal**. Tujuan: `is_owner`, `signature_valid`; frontend menampilkan banner "Loaded from Cloud/Local" dan peringatan bila signature tidak valid.

### Batas & rate limit (server)
- `game.max_save_bytes` (env `GAME_MAX_SAVE_BYTES`, default 65536, hard cap 1 MB) → 413 bila lewat.
- `game.save_rate_limit` = 20 tulisan / `game.save_rate_window` = 10 detik per sesi → 429 bila lewat. Set `save_rate_limit` = 0 untuk menonaktifkan.

---

## 6. Progression & Item

- Item awal NEW GAME: `Monster Candy` (+10 HP), `Butterscotch Pie` (+20 HP).
- Item dikonsumsi dari menu (C → ITEM) untuk memulihkan HP.
- `SAVE star` menyembuhkan HP penuh.
- Hidden Vault chest memberi `Butterscotch Pie` + EXP + GOLD (sekali saja).

---

## 7. Checklist Keseimbangan (untuk audit lanjutan)

- [ ] Verifikasi damage/HP monster di `MONSTER_DEFINITIONS` terhadap LV pemain.
- [ ] Pastikan ketiga rute ending dapat dicapai (0 kills+spare, ≥3 kills, campuran).
- [ ] Pastikan puzzle Room 2 selalu dapat diselesaikan tanpa soft-lock.
- [x] Autosave memakai slot terpisah (`_auto`) — tidak menimpa save manual.
- [x] Reward vault bersifat sekali (`treasureClaimed`).
- [x] Grace period pasca-battle mencegah re-encounter instan (soft-lock).
- [x] CONTINUE menempatkan pemain di spawn aman (`placePlayerInRoom`).
- [x] DP tersinkron kembali setelah battle (`resolveMonster`).
- [x] Retry game-over gagal-muat kembali ke Title (bukan dunia kosong).

---

*Dokumen ini hasil pembaruan fungsional Fase P6. Perbarui bila ruangan/monster berubah.*
