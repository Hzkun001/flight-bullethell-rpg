# Design Specification: Undertale-Style Pixel RPG Game Engine & Backend

**Status:** Approved by user  
**Date:** 2026-09-15  
**Topic:** Pixel RPG Game Engine with FlightPHP Backend  
**Framework:** FlightPHP 3.x (PSR-4, Dice DI, Twig, SimplePdo / JSON Dual-Store)

---

## 1. Executive Summary & Vision

This project introduces a complete, production-ready, highly polished 2D retro Pixel RPG inspired by the combat depth, moral philosophy, and aesthetic of *Undertale* and *Deltarune*.

The game combines:
1. **A Modular Canvas Game Engine (Frontend)** running at a rock-solid 60 FPS with fixed-timestep physics, dual-layer hitboxes, the legendary **Graze mechanic**, 4 harmonic bullet color rules (White, Cyan, Orange, Green), two distinct Soul modes (Red 8-way and Blue Gravity jump), dynamic battle box morphing, and tactile "game feel" juice (hit-stop, directional screen shake, and typewriter vocal synthesis).
2. **A Story-Driven Mini Adventure ("The Sunken Ruins")** with 4 distinct exploration rooms, interactive puzzle switches, visible wandering overworld monsters, and a 3-phase Guardian Boss with death-memory awareness, offering 3 branching moral outcomes (*True Pacifist*, *Neutral*, and *Genocide/Fighter*).
3. **An Enterprise FlightPHP 3.x Backend Architecture** built strictly to skeleton standards: Dice dependency injection, constructor injection, CSRF/CSP nonce protection via `SecurityHeadersMiddleware`, and an atomic `SaveRepository` with automatic dual-engine persistence (SimplePdo database or concurrency-safe flock JSON file fallback).

---

## 2. Gameplay Mechanics & Engine Physics

### 2.1. Fixed Timestep Game Loop
To eliminate bullet tunneling and erratic speeds across variable refresh rate monitors (60Hz, 144Hz, 240Hz):
- **Accumulator Loop**: $\Delta t = \frac{1}{60} \approx 0.016667\text{ s}$.
- **Rendering Interpolation**: Interpolates positions between previous and current physics states:
  $$P_{\text{render}} = P_{\text{prev}} \cdot (1 - \alpha) + P_{\text{curr}} \cdot \alpha \quad \text{where } \alpha = \frac{\text{accumulator}}{\Delta t}$$
- **Continuous Collision Detection (CCD)**: Fast-moving projectiles employ swept-ray line-segment vs circle intersection to guarantee zero wall or hitbox pass-through.

### 2.2. Dual Hitbox & The Graze Mechanic
The player's Soul features two concentric interaction radii:
- **Inner Core Hitbox ($R_{\text{core}} = 3\text{px}$)**: Centered in the heart. Touching a lethal bullet damages HP and triggers invulnerability frames (i-frames: 1.2s blink).
- **Outer Graze Sensor ($R_{\text{graze}} = 14\text{px}$)**:
  - Each bullet contains a unique `id` and a boolean `grazed`.
  - When $R_{\text{core}} < \text{distance} \le R_{\text{graze}}$ and `!grazed`:
    - Emits a burst of white spark particles.
    - Plays a high-frequency synthesized audio chime ($880\text{Hz} \to 1760\text{Hz}$).
    - Grants $+2.5\%$ to the **Determination Points (DP)** gauge (capped at $100\%$).
    - Sets `grazed = true` to prevent infinite DP accumulation on lingering bullets.

### 2.3. The 4 Harmonic Bullet Color Rules
On bullet intersection with the inner core hitbox:
1. **White**: Standard lethal bullet. Deals normal damage.
2. **Cyan (Blue - *"Stop & Don't Move"* )**: Safe if the player is stationary ($\|\mathbf{v}\| < 0.1$). Inflicts damage only if moving.
3. **Orange (*"Keep Moving"* )**: Safe if the player is continuously moving ($\|\mathbf{v}\| \ge 0.1$). Inflicts damage if stationary.
4. **Green (Healing Bullet)**: Restores $+3$ HP on contact with a sparkling green aura.

### 2.4. Soul Modes
- **Red Soul (Standard)**:
  - 8-directional normalized vector movement: $\mathbf{v} = \frac{\mathbf{d}}{\|\mathbf{d}\|} \cdot v_{\text{base}}$.
  - Normal speed: $v_{\text{base}} = 3.2\text{ px/frame}$.
  - **Focus Mode (Hold Shift / X)**: Drops $v_{\text{base}}$ to $1.6\text{ px/frame}$, illuminating the 3px inner core hitbox for micro-dodging dense bullet patterns.
- **Blue Soul (Gravity Mode - Boss Phase 2)**:
  - Affected by vertical gravity: $g = 0.42\text{ px/frame}^2$.
  - Horizontal movement retains full left/right steering ($3.2\text{ px/frame}$).
  - **Variable Jump Height**: Pressing Up / Space applies an upward impulse $v_{\text{jump}} = -7.2\text{ px/frame}$. Releasing early truncates upward velocity ($v_y = \max(v_y, -2.0)$), allowing precise short hops vs high leaps.

### 2.5. Battle System & Turn State Machine
The battle engine operates a finite state machine:
- `ENCOUNTER_INTRO`: Heart flies from protagonist into the arena box; screen flashes 3 times.
- `MENU_SELECTION`: Player navigates the 4 main buttons using the Soul cursor:
  1. `[ FIGHT ]`: Opens a horizontal timing bar. A vertical indicator sweeps across a target gauge. Pressing Z/Enter triggers a hit. Timing precision determines damage (center = CRITICAL HIT with slash animation).
  2. `[ ACT ]`: Contextual actions for each monster (`Check`, `Compliment`, `Joke`, etc.). Successfully performing proper acts fills the monster's Mercy Gauge until its name turns glowing Yellow.
  3. `[ ITEM ]`: Inventory consumption (e.g. *Butterscotch Pie* +20 HP, *Monster Candy* +10 HP).
  4. `[ MERCY ]`: `Spare` (wins peacefully if yellow, or advances pacifist boss dialogue) or `Flee` (heart sprouts legs and flees).
  5. `[ DEFEND ]`: Reduces incoming damage on the next turn by $50\%$ and grants $+10\text{ DP}$ immediately.
- `DP_SPELLS` (Castable when DP is sufficient):
  - *Heal Prayer (16 DP)*: Restores 6 HP without using inventory items.
  - *Pacify / Soothe (32 DP)*: Instantly spares an enemy that has been pacified/exhausted through ACT.
  - *Soul Cleave (24 DP)*: Dual-slash critical attack for combat runs.
- `ENEMY_TURN`: The battle box smoothly morphs to dodging dimensions. Monster dialogue appears in a comic bubble, then projectiles spawn for 4.5 to 6 seconds.
- `VICTORY` / `GAME_OVER`: Displays summary (EXP/Gold or heart shattering with Retry prompt).

### 2.6. Game Feel & "Juice" Specifications
- **Hit-Stop (Freeze Frame)**: 4 frames (66ms) on critical strikes; 3 frames (50ms) on player damage.
- **Directional Decaying Screen Shake**: Directional displacement vector decaying exponentially:
  $$\mathbf{S}(t) = A_0 \cdot e^{-\lambda t} \begin{pmatrix} \cos\theta \\ \sin\theta \end{pmatrix}$$
- **Dynamic Box Morphing**: Bounding rectangle dimensions tween with cubic easing:
  $$f(t) = 3t^2 - 2t^3$$
- **Vocal Bleep Synthesis**: Different pitch frequencies generated per character during typewriter dialogue (e.g., Hopkins at $480\text{Hz}$, Ignis at $120\text{Hz}$).

---

## 3. World & Narrative Content: "The Sunken Ruins"

### 3.1. Exploration Rooms
1. **Room 1: The Petal Bed**:
   - Starting flowerbed where the protagonist awakens.
   - Golden spinning SAVE Star with contextual determination dialogue:
     *"The gentle scent of golden petals fills you with DETERMINATION."*
   - Ancient pillar inspectable with Delta Rune lore engraving.
2. **Room 2: Hall of the Prism**:
   - Switch Puzzle: 3 stone pressure plates (Red, Blue, Yellow).
   - Inscription: *"The one who stands still sees truth; the one who never stops walking embraces the light."* (Foreshadows Cyan & Orange mechanics).
3. **Room 3: The Echoing Crossroad**:
   - Visible roaming monsters in the overworld (no frustrating blind random encounters).
   - **Hopkins (The Nervous Frog)**: Attacks with jumping flies and bouncing white orbs. ACTs: `Check`, `Ribbit`, `Compliment`.
   - **Phantasma (The Melancholic Ghost)**: Attacks with weeping tear streams. ACTs: `Check`, `Tell Joke`, `Cheer`.
4. **Room 4: The Hearth Chamber (Guardian Boss "Ignis")**:
   - Fiery keeper of the gate to the surface world.
   - **Phase 1 (Red Soul)**: Fiery spiral bullets and alternating Cyan/Orange flame sweeps.
   - **Phase 2 (Blue Soul / Gravity)**: Ignis ignites his lantern, shifting the soul to Blue. Player must jump over advancing flame waves.
   - **Phase 3 (Moral Climax)**: If the player consistently selects `[ACT] / [MERCY]`, Ignis's attacks become erratic and actively steer away from the player when HP < 5.
   - **Death Memory**: If the player falls in battle and reloads, Ignis comments on the player's uncanny familiarity with his attacks.

### 3.2. Three Multiple Endings
- **True Pacifist Ending**: Cleared with $LV = 1, Kills = 0$. All monsters and Ignis spared. Unlocks golden sunrise scene, special epilogue dialogue, and entry into the Hall of Fame.
- **Neutral Ending**: Some monsters defeated, Ignis spared (or vice versa). Melancholic resolution reflecting on loss.
- **Genocide / Fighter Ending**: Slaying Hopkins, Phantasma, and Ignis. World goes eerily silent, save texts turn cold (*"Determination."*), ending in a dark, haunting climax.

---

## 4. Technical Architecture: FlightPHP Backend & Data Flow

### 4.1. Directory Layout
```
app/
├── Controller/
│   ├── GameController.php       # Serves Twig view with CSP nonce
│   └── GameApiController.php    # REST API for save, load, leaderboard
├── Service/
│   ├── SaveRepository.php       # Dual persistence (Database / JSON file)
│   ├── GameIntegrityValidator.php # Validates stats, kills, LV, HMAC signature
│   └── AudioAssetHelper.php     # Asset URL resolver
├── views/
│   └── game/
│       ├── index.twig           # Game viewport, retro CRT canvas, touch UI
│       └── leaderboard.twig     # High score / Pacifist speedrun records
public/
└── assets/
    ├── sprites/                 # Character & battle spritesheets (PNG)
    └── audio/                   # Retro BGM and audio packs
```

### 4.2. REST API Endpoints
| Method | Route | Description | Payload / Response |
|--------|-------|-------------|-------------------|
| `GET` | `/game` | Main game view | HTML rendered with Twig + CSP nonce |
| `GET` | `/api/game/save/@name` | Load save slot | Returns JSON save state or 404 |
| `POST` | `/api/game/save` | Store save slot | Validates payload, returns `{success: true}` |
| `GET` | `/api/game/leaderboard` | Top runs | Returns sorted Pacifist & Speedrun entries |

### 4.3. Dual-Persistence Strategy (`SaveRepository`)
The repository automatically checks:
1. **Primary**: If `DatabaseFactory::isEnabled($config)` is true and a functional PDO connection exists, uses SQL table `game_saves`.
2. **Fallback**: If PDO drivers are missing or DB is disabled, uses atomic JSON file storage under `app/storage/saves/{slot_name}.json` with exclusive file locking (`LOCK_EX` via `flock`). This ensures zero dependency failure on any PHP host.

### 4.4. Security & Validation (`GameIntegrityValidator`)
- **Mathematical Invariant Check**:
  $$\text{MaxHP} == 20 + (\text{LV} - 1) \times 4$$
  $$\text{If } \text{Kills} == 0 \implies \text{LV} == 1 \text{ and } \text{EXP} == 0$$
- **HMAC Signatures**: Save payloads include an HMAC hash to detect client-side payload tampering.
- **CSP Nonce**: Inline game bootstrap script uses `nonce="{{ csp_nonce }}"` strictly complying with `SecurityHeadersMiddleware`.

---

## 5. Testing & Quality Verification

1. **PHPUnit Unit Tests**:
   - `tests/Unit/GameControllerTest.php`: Tests view rendering, nonce injection, and response headers.
   - `tests/Unit/GameApiControllerTest.php`: Tests REST save, load, and validation errors.
   - `tests/Unit/SaveRepositoryTest.php`: Tests atomic JSON fallback and database read/write.
   - `tests/Unit/GameIntegrityValidatorTest.php`: Tests tampering detection, mathematical invariants, and moral path checks.
2. **Static Analysis**:
   - PHPStan level 8 compliant (`phpstan.neon.dist`).
3. **Frontend Verification**:
   - 60 FPS performance profiling, zero memory leaks on entity pools, accurate graze detection, and responsive touch/keyboard handling.
