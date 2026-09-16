/**
 * Main Game Loop Orchestrator & Backend Wiring
 * Bootstraps the HTML5 Canvas 640x480 engine, coordinates state transitions between
 * Title Screen, OverworldEngine, and BattleEngine, manages input normalization,
 * and wires the REST Save API (/api/game/save, /api/game/save/@name, /api/game/leaderboard).
 */
(function(root) {
    'use strict';

    /**
     * Fixed physics timestep constant (60 Hz)
     */
    const FIXED_DT = 1 / 60;

    /**
     * Top-Level Game States
     */
    const GAME_STATES = {
        TITLE: 'TITLE',
        OVERWORLD: 'OVERWORLD',
        BATTLE: 'BATTLE',
        ENDING: 'ENDING'
    };

    /**
     * Get Base API URL from environment or global
     */
    function getApiBaseUrl() {
        let base = (typeof window !== 'undefined' && window.GAME_BASE_URL) || '/';
        if (!base.endsWith('/')) {
            base += '/';
        }
        return base;
    }

    /**
     * Safe Audio Playback Helpers
     */
    function safeAudioChime(chime) {
        try {
            const synth = (typeof window !== 'undefined' && window.AudioSynth) ||
                          (typeof root !== 'undefined' && root.AudioSynth);
            if (synth && typeof synth.playChime === 'function') {
                synth.playChime(chime);
            }
        } catch (_) {}
    }

    function safeStartBgm(theme) {
        try {
            const synth = (typeof window !== 'undefined' && window.AudioSynth) ||
                          (typeof root !== 'undefined' && root.AudioSynth);
            if (synth && typeof synth.startBgm === 'function') {
                synth.startBgm(theme);
            }
        } catch (_) {}
    }

    function safeStopBgm() {
        try {
            const synth = (typeof window !== 'undefined' && window.AudioSynth) ||
                          (typeof root !== 'undefined' && root.AudioSynth);
            if (synth && typeof synth.stopBgm === 'function') {
                synth.stopBgm();
            }
        } catch (_) {}
    }

    /**
     * Format seconds into MM:SS
     */
    function formatPlaytime(seconds) {
        const s = Math.max(0, Math.floor(seconds || 0));
        const mins = Math.floor(s / 60);
        const secs = s % 60;
        return (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
    }

    /**
     * GameMain Orchestrator Class
     */
    class GameMain {
        constructor(options = {}) {
            this.state = GAME_STATES.TITLE;
            this.canvas = null;
            this.ctx = null;
            this.isRunning = false;
            this.lastTimestamp = 0;
            this.accumulator = 0;
            this.totalPlaytime = 0;

            // Engine Singletons
            this.overworld = (options && options.overworld) ||
                            (typeof window !== 'undefined' && window.OverworldEngine) ||
                            (typeof root !== 'undefined' && root.OverworldEngine) || null;
            this.battle = (options && options.battle) ||
                         (typeof window !== 'undefined' && window.BattleEngine) ||
                         (typeof root !== 'undefined' && root.BattleEngine) || null;

            if (this.overworld) {
                this.overworld.onEncounter = (monsterKey) => this.startBattleEncounter(monsterKey);
                this.overworld.onSave = (saveData) => this.saveGameToBackend(saveData);
                this.overworld.onGameComplete = (endingSummary) => this.handleGameComplete(endingSummary);
            }

            // Normalized Input State
            this.input = {
                up: false, down: false, left: false, right: false,
                confirm: false, cancel: false, menu: false,
                keys: {}
            };
            this.prevInput = {
                up: false, down: false, left: false, right: false,
                confirm: false, cancel: false, menu: false
            };

            // Title Screen Menu State
            this.titleMenu = {
                selectedIndex: 0, // 0: NEW GAME, 1: CONTINUE, 2: LEADERBOARD
                hasExistingSave: false,
                saveSummary: null,
                soulTimer: 0,
                flashTimer: 0
            };

            // Ending Sequence State
            this.endingData = null;
            this.endingTimer = 0;

            // Audio unlocked flag
            this.audioUnlocked = false;

            // Bindings
            this.loop = this.loop.bind(this);
            this.handleKeyDown = this.handleKeyDown.bind(this);
            this.handleKeyUp = this.handleKeyUp.bind(this);
            this.unlockAudio = this.unlockAudio.bind(this);
        }

        /**
         * Initialize Game Main Engine
         */
        init(canvasElement = null) {
            // Locate canvas if in browser environment
            if (typeof document !== 'undefined') {
                this.canvas = canvasElement || document.getElementById('game-canvas');
                if (this.canvas && typeof this.canvas.getContext === 'function') {
                    this.ctx = this.canvas.getContext('2d');
                    if (this.ctx) {
                        this.ctx.imageSmoothingEnabled = false;
                    }
                }
                // Flag to prevent HTML placeholder canvas text
                if (typeof window !== 'undefined') {
                    window.__GAME_ENGINE_LOADED__ = true;
                }
            }

            // Reference Sub-Engines
            this.overworld = (typeof window !== 'undefined' && window.OverworldEngine) ||
                            (typeof root !== 'undefined' && root.OverworldEngine);
            this.battle = (typeof window !== 'undefined' && window.BattleEngine) ||
                         (typeof root !== 'undefined' && root.BattleEngine);

            // Connect Overworld Callbacks
            if (this.overworld) {
                this.overworld.onEncounter = (monsterKey) => this.startBattleEncounter(monsterKey);
                this.overworld.onSave = (saveData) => this.saveGameToBackend(saveData);
                this.overworld.onGameComplete = (endingSummary) => this.handleGameComplete(endingSummary);
            }

            // Preload external assets (with instant procedural fallback)
            const assetMgr = (typeof window !== 'undefined' && window.AssetManager) ||
                             (typeof root !== 'undefined' && root.AssetManager);
            if (assetMgr && typeof assetMgr.loadAll === 'function') {
                assetMgr.loadAll(getApiBaseUrl());
            }

            // Bind Event Listeners
            this.bindEvents();

            // Check for existing save slot
            this.checkExistingSave();

            // Start Main Loop
            this.startLoop();
        }

        /**
         * Bind keyboard and touch listeners
         */
        bindEvents() {
            if (typeof window === 'undefined' || typeof document === 'undefined') return;

            window.addEventListener('keydown', this.handleKeyDown, { passive: false });
            window.addEventListener('keyup', this.handleKeyUp, { passive: false });

            // User gesture audio context unlocking
            window.addEventListener('pointerdown', this.unlockAudio, { once: true });
            window.addEventListener('keydown', this.unlockAudio, { once: true });
        }

        unlockAudio() {
            if (this.audioUnlocked) return;
            this.audioUnlocked = true;
            const synth = (typeof window !== 'undefined' && window.AudioSynth) ||
                          (typeof root !== 'undefined' && root.AudioSynth);
            if (synth && typeof synth.resume === 'function') {
                synth.resume();
            }
        }

        handleKeyDown(e) {
            this.unlockAudio();
            const code = e.code || '';
            const key = e.key || '';
            this.input.keys[code] = true;
            this.input.keys[key] = true;

            // Prevent browser scrolling on arrow keys / space
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
                e.preventDefault();
            }
        }

        handleKeyUp(e) {
            const code = e.code || '';
            const key = e.key || '';
            this.input.keys[code] = false;
            this.input.keys[key] = false;
        }

        /**
         * Check for existing save in localStorage and Backend API
         */
        async checkExistingSave(name = 'FRISK') {
            // 1. Quick check localStorage
            try {
                if (typeof localStorage !== 'undefined') {
                    const localRaw = localStorage.getItem('undertale_save_' + name);
                    if (localRaw) {
                        const localData = JSON.parse(localRaw);
                        if (localData && localData.player_name) {
                            this.titleMenu.hasExistingSave = true;
                            this.titleMenu.saveSummary = {
                                name: localData.player_name,
                                lv: localData.lv || 1,
                                roomId: localData.room_id || 1,
                                playtime: localData.playtime_seconds || 0
                            };
                        }
                    }
                }
            } catch (_) {}

            // 2. Fetch from FlightPHP Backend API: GET /api/game/save/@name
            try {
                const url = getApiBaseUrl() + 'api/game/save/' + encodeURIComponent(name);
                if (typeof window === 'undefined' && !url.startsWith('http')) {
                    return;
                }
                const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
                if (res.ok) {
                    const json = await res.json();
                    if (json && json.success && json.data) {
                        const backendSave = json.data;
                        this.titleMenu.hasExistingSave = true;
                        this.titleMenu.saveSummary = {
                            name: backendSave.player_name || name,
                            lv: backendSave.lv || 1,
                            roomId: backendSave.room_id || 1,
                            playtime: backendSave.playtime_seconds || 0
                        };
                    }
                }
            } catch (_) {}
        }

        /**
         * Start the 60 FPS requestAnimationFrame loop
         */
        startLoop() {
            if (this.isRunning) return;
            this.isRunning = true;
            this.lastTimestamp = (typeof performance !== 'undefined' ? performance.now() : Date.now());

            if (typeof requestAnimationFrame !== 'undefined') {
                requestAnimationFrame(this.loop);
            }
        }

        /**
         * Main Frame Loop with fixed-timestep physics accumulator
         */
        loop(currentTimestamp) {
            if (!this.isRunning) return;

            const now = currentTimestamp || (typeof performance !== 'undefined' ? performance.now() : Date.now());
            let frameTime = (now - this.lastTimestamp) / 1000;
            this.lastTimestamp = now;

            // Clamp max frame time to 0.1s to avoid delta explosion on background tab switch
            if (frameTime > 0.1) frameTime = 0.1;

            this.accumulator += frameTime;

            // Update normalized input flags
            this.updateInputState();

            // Run fixed physics ticks
            while (this.accumulator >= FIXED_DT) {
                this.update(FIXED_DT);
                this.accumulator -= FIXED_DT;
            }

            // Render current frame
            if (this.ctx) {
                this.render(this.ctx);
            }

            // Save previous input state for edge-detection
            this.prevInput = {
                up: this.input.up,
                down: this.input.down,
                left: this.input.left,
                right: this.input.right,
                confirm: this.input.confirm,
                cancel: this.input.cancel,
                menu: this.input.menu
            };

            if (typeof requestAnimationFrame !== 'undefined') {
                requestAnimationFrame(this.loop);
            }
        }

        /**
         * Normalize current inputs from raw key states
         */
        updateInputState() {
            const k = this.input.keys;

            this.input.up = Boolean(k.ArrowUp || k.KeyW || k.w || k.W);
            this.input.down = Boolean(k.ArrowDown || k.KeyS || k.s || k.S);
            this.input.left = Boolean(k.ArrowLeft || k.KeyA || k.a || k.A);
            this.input.right = Boolean(k.ArrowRight || k.KeyD || k.d || k.D);
            this.input.confirm = Boolean(k.KeyZ || k.z || k.Z || k.Enter || k.Space);
            this.input.cancel = Boolean(k.KeyX || k.x || k.X || k.ShiftLeft || k.ShiftRight || k.Shift);
            this.input.menu = Boolean(k.KeyC || k.c || k.C || k.ControlLeft || k.ControlRight || k.Control);
        }

        /**
         * Update active game state
         */
        update(dt = FIXED_DT) {
            this.totalPlaytime += dt;

            switch (this.state) {
                case GAME_STATES.TITLE:
                    this.updateTitle(dt);
                    break;
                case GAME_STATES.OVERWORLD:
                    if (this.overworld && typeof this.overworld.update === 'function') {
                        this.overworld.update(this.input, dt);
                    }
                    break;
                case GAME_STATES.BATTLE:
                    if (this.battle && typeof this.battle.update === 'function') {
                        this.battle.update(this.input, dt);
                    }
                    break;
                case GAME_STATES.ENDING:
                    this.updateEnding(dt);
                    break;
            }
        }

        /**
         * Title Screen State Logic
         */
        updateTitle(dt) {
            const tm = this.titleMenu;
            tm.soulTimer += dt;
            tm.flashTimer += dt;

            // Menu selection (Up / Down)
            const optionCount = tm.hasExistingSave ? 3 : 2;

            if (this.input.up && !this.prevInput.up) {
                tm.selectedIndex = (tm.selectedIndex - 1 + optionCount) % optionCount;
                safeAudioChime('graze');
            }
            if (this.input.down && !this.prevInput.down) {
                tm.selectedIndex = (tm.selectedIndex + 1) % optionCount;
                safeAudioChime('graze');
            }

            // Confirm selection [Z / Enter]
            if (this.input.confirm && !this.prevInput.confirm) {
                if (tm.selectedIndex === 0) {
                    // NEW GAME
                    this.startNewGame();
                } else if (tm.selectedIndex === 1 && tm.hasExistingSave) {
                    // CONTINUE
                    this.continueSavedGame();
                } else {
                    // LEADERBOARD
                    if (typeof window !== 'undefined') {
                        window.location.href = getApiBaseUrl() + 'leaderboard';
                    }
                }
            }
        }

        /**
         * Start a fresh new game
         */
        startNewGame() {
            safeAudioChime('bell');
            if (this.overworld) {
                if (typeof this.overworld.reset === 'function') {
                    this.overworld.reset();
                }
                this.overworld.player = {
                    name: 'FRISK',
                    lv: 1,
                    hp: 20,
                    maxHp: 20,
                    kills: 0,
                    spares: 0,
                    gold: 0,
                    exp: 0,
                    dp: 0,
                    inventory: ['Monster Candy', 'Butterscotch Pie'],
                    x: 160,
                    y: 280,
                    width: 22,
                    height: 14,
                    direction: 'down',
                    isMoving: false,
                    walkTimer: 0,
                    animFrame: 0,
                    speed: 130,
                    runSpeed: 200,
                    isRunning: false
                };
                this.overworld.currentRoomId = 1;
                this.overworld.playtimeSeconds = 0;
            }

            safeStartBgm('overworld');
            this.state = GAME_STATES.OVERWORLD;
        }

        /**
         * Continue game from saved slot
         */
        async continueSavedGame(name = 'FRISK') {
            safeAudioChime('bell');
            let loaded = false;

            // 1. Try Backend API first
            try {
                const url = getApiBaseUrl() + 'api/game/save/' + encodeURIComponent(name);
                const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
                if (res.ok) {
                    const json = await res.json();
                    if (json && json.success && json.data) {
                        if (this.overworld) {
                            this.overworld.deserializeState(json.data);
                        }
                        loaded = true;
                    }
                }
            } catch (_) {}

            // 2. Fall back to localStorage
            if (!loaded) {
                try {
                    if (typeof localStorage !== 'undefined') {
                        const localRaw = localStorage.getItem('undertale_save_' + name);
                        if (localRaw) {
                            const localData = JSON.parse(localRaw);
                            if (this.overworld) {
                                this.overworld.deserializeState(localData);
                            }
                            loaded = true;
                        }
                    }
                } catch (_) {}
            }

            safeStartBgm('overworld');
            this.state = GAME_STATES.OVERWORLD;
        }

        /**
         * Transition from Overworld to Battle
         */
        startBattleEncounter(monsterKey) {
            this.state = GAME_STATES.BATTLE;
            const stats = this.overworld ? this.overworld.getPlayerStats() : null;

            if (this.battle && typeof this.battle.startBattle === 'function') {
                this.battle.startBattle(monsterKey, stats, (battleResult) => {
                    this.handleBattleComplete(monsterKey, battleResult);
                });
            }
        }

        /**
         * Transition from Battle back to Overworld
         */
        handleBattleComplete(monsterKey, result) {
            if (result && result.result === 'game_over') {
                // Return to Title Screen on Quit
                safeStopBgm();
                this.state = GAME_STATES.TITLE;
                return;
            }

            // Sync updated stats back into Overworld Engine
            if (this.overworld && typeof this.overworld.resolveMonster === 'function') {
                this.overworld.resolveMonster(monsterKey, result);
            }

            // Resume Overworld BGM
            safeStartBgm('overworld');
            this.state = GAME_STATES.OVERWORLD;
        }

        /**
         * Save game to FlightPHP backend: POST /api/game/save
         */
        async saveGameToBackend(saveData) {
            try {
                const url = getApiBaseUrl() + 'api/game/save';
                if (typeof window === 'undefined' && !url.startsWith('http')) {
                    return;
                }
                const payload = {
                    player_name: saveData.player_name || 'FRISK',
                    lv: saveData.lv || 1,
                    hp: saveData.hp !== undefined ? saveData.hp : 20,
                    room_id: saveData.room_id || 1,
                    kills: saveData.kills || 0,
                    spares: saveData.spares || 0,
                    playtime_seconds: saveData.playtime_seconds || 0,
                    inventory: saveData.inventory || ['Monster Candy']
                };

                const res = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify(payload)
                });

                if (res.ok) {
                    this.titleMenu.hasExistingSave = true;
                    this.titleMenu.saveSummary = {
                        name: payload.player_name,
                        lv: payload.lv,
                        roomId: payload.room_id,
                        playtime: payload.playtime_seconds
                    };
                }
            } catch (err) {
                console.warn('Backend save synchronization notice:', err);
            }
        }

        /**
         * Handle Ending Trigger when Grand Gate is crossed
         */
        handleGameComplete(endingSummary) {
            safeStopBgm();
            this.endingData = endingSummary;
            this.endingTimer = 0;
            this.state = GAME_STATES.ENDING;

            // Submit completed run to backend for leaderboard ranking
            if (endingSummary && endingSummary.player) {
                const p = endingSummary.player;
                this.saveGameToBackend({
                    player_name: p.name,
                    lv: p.lv,
                    hp: p.hp,
                    room_id: 4,
                    kills: p.kills,
                    spares: p.spares,
                    playtime_seconds: Math.floor(endingSummary.playtimeSeconds || 0),
                    inventory: p.inventory
                });
            }

            // Audio for endings
            if (endingSummary.route === 'true_pacifist') {
                safeAudioChime('save');
            } else if (endingSummary.route === 'genocide') {
                safeAudioChime('hit');
            } else {
                safeAudioChime('bell');
            }
        }

        /**
         * Update Ending Sequence
         */
        updateEnding(dt) {
            this.endingTimer += dt;

            // Advance / Return to Title Screen on [Z / Enter] after 2 seconds
            if (this.endingTimer > 2.0 && this.input.confirm && !this.prevInput.confirm) {
                safeAudioChime('bell');
                this.state = GAME_STATES.TITLE;
            }
        }

        // ==========================================
        // CANVAS 2D RENDERING PIPELINE
        // ==========================================

        /**
         * Render Active Game State
         */
        render(ctx) {
            if (!ctx) return;

            switch (this.state) {
                case GAME_STATES.TITLE:
                    this.renderTitle(ctx);
                    break;
                case GAME_STATES.OVERWORLD:
                    if (this.overworld && typeof this.overworld.render === 'function') {
                        this.overworld.render(ctx);
                    }
                    break;
                case GAME_STATES.BATTLE:
                    if (this.battle && typeof this.battle.render === 'function') {
                        this.battle.render(ctx);
                    }
                    break;
                case GAME_STATES.ENDING:
                    this.renderEnding(ctx);
                    break;
            }
        }

        /**
         * Render Title Screen
         */
        renderTitle(ctx) {
            // Pitch Black void with starry flecks
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, 640, 480);

            // Subtle floating stars
            ctx.fillStyle = '#ffffff';
            for (let i = 0; i < 20; i++) {
                const sx = (i * 37 + this.titleMenu.soulTimer * 4) % 640;
                const sy = (i * 29 + i * 11) % 480;
                ctx.fillRect(sx, sy, 2, 2);
            }

            // Title Banner
            ctx.fillStyle = '#ffd700';
            ctx.font = 'bold 32px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('D E T E R M I N A T I O N', 320, 120);

            // Subtitle
            ctx.fillStyle = '#8b9bb4';
            ctx.font = '16px monospace';
            ctx.fillText('* The Sunken Ruins *', 320, 160);

            // Delta Rune Winged Emblem
            ctx.fillStyle = '#ffff66';
            ctx.beginPath();
            ctx.arc(320, 195, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillRect(310, 206, 5, 5);
            ctx.fillRect(325, 206, 5, 5);
            ctx.fillRect(317.5, 216, 5, 5);

            // Menu Options
            const tm = this.titleMenu;
            const options = ['NEW GAME'];
            if (tm.hasExistingSave) {
                options.push('CONTINUE');
            }
            options.push('LEADERBOARD');

            ctx.font = '20px monospace';
            options.forEach((opt, idx) => {
                const isSel = (tm.selectedIndex === idx);
                ctx.fillStyle = isSel ? '#ffff00' : '#ffffff';
                const oy = 280 + idx * 44;
                ctx.fillText(`[ ${opt} ]`, 320, oy);

                // Red Soul Cursor next to selection
                if (isSel) {
                    const soulX = 205;
                    ctx.fillStyle = '#ff0000';
                    ctx.beginPath();
                    ctx.arc(soulX - 3, oy - 9, 5, Math.PI, 0, false);
                    ctx.arc(soulX + 3, oy - 9, 5, Math.PI, 0, false);
                    ctx.lineTo(soulX, oy);
                    ctx.closePath();
                    ctx.fill();
                }
            });

            // Save slot preview if hovering CONTINUE
            if (tm.hasExistingSave && tm.selectedIndex === 1 && tm.saveSummary) {
                const s = tm.saveSummary;
                ctx.fillStyle = '#8b9bb4';
                ctx.font = '14px monospace';
                ctx.fillText(`Saved Slot: ${s.name} | LV ${s.lv} | Time: ${formatPlaytime(s.playtime)}`, 320, 420);
            }

            // Controls Prompt Footer
            ctx.fillStyle = '#555555';
            ctx.font = '13px monospace';
            ctx.fillText('[Z / Enter] Confirm   [↑↓] Select', 320, 455);
        }

        /**
         * Render Story Ending Presentation & Moral Outcome Card
         */
        renderEnding(ctx) {
            const ed = this.endingData || { route: 'neutral', player: { name: 'FRISK', lv: 1, kills: 0, spares: 0 } };
            const p = ed.player || {};
            const route = ed.route;

            // Background Theme
            if (route === 'true_pacifist') {
                // Golden Dawn Horizon
                const grad = ctx.createLinearGradient(0, 0, 0, 480);
                grad.addColorStop(0, '#ff9900');
                grad.addColorStop(0.4, '#ffdd55');
                grad.addColorStop(0.8, '#4a69bd');
                grad.addColorStop(1, '#1e3799');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, 640, 480);

                // Sun
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(320, 200, 45, 0, Math.PI * 2);
                ctx.fill();
            } else if (route === 'genocide') {
                // Crimson Void
                ctx.fillStyle = '#080002';
                ctx.fillRect(0, 0, 640, 480);

                // Crimson red floating ash
                ctx.fillStyle = 'rgba(255, 0, 0, 0.4)';
                for (let i = 0; i < 25; i++) {
                    const ax = (i * 33 + this.endingTimer * 8) % 640;
                    const ay = (i * 27 + this.endingTimer * 12) % 480;
                    ctx.fillRect(ax, ay, 3, 3);
                }
            } else {
                // Neutral Starry Twilight
                const grad = ctx.createLinearGradient(0, 0, 0, 480);
                grad.addColorStop(0, '#120c1f');
                grad.addColorStop(0.7, '#241a38');
                grad.addColorStop(1, '#3b2d56');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, 640, 480);

                ctx.fillStyle = '#ffffff';
                for (let i = 0; i < 30; i++) {
                    ctx.fillRect((i * 41) % 640, (i * 31) % 300, 2, 2);
                }
            }

            // Center Ending Card Frame
            ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
            ctx.fillRect(50, 40, 540, 400);
            ctx.strokeStyle = (route === 'true_pacifist') ? '#ffd700' : (route === 'genocide' ? '#ff0000' : '#ffffff');
            ctx.lineWidth = 4;
            ctx.strokeRect(50, 40, 540, 400);

            // Ending Title
            ctx.textAlign = 'center';
            ctx.font = 'bold 24px monospace';

            if (route === 'true_pacifist') {
                ctx.fillStyle = '#ffd700';
                ctx.fillText('TRUE PACIFIST ENDING', 320, 85);
            } else if (route === 'genocide') {
                ctx.fillStyle = '#ff3333';
                ctx.fillText('GENOCIDE / FALLEN ENDING', 320, 85);
            } else {
                ctx.fillStyle = '#ffffff';
                ctx.fillText('NEUTRAL ENDING', 320, 85);
            }

            // Narrative Story Epilogue
            ctx.font = '15px monospace';
            ctx.fillStyle = '#e0e0e0';

            if (route === 'true_pacifist') {
                ctx.fillText('The heavy stone barrier crumbled beneath the warmth of empathy.', 320, 130);
                ctx.fillText('Hopkins learned to hop with pride. Phantasma wore their dapper smile.', 320, 158);
                ctx.fillText('And Ignis guided the way with a lantern that shall never fade.', 320, 186);
                ctx.fillStyle = '#ffff66';
                ctx.fillText('"Thank you, FRISK. The surface world awaits your kindness."', 320, 224);
            } else if (route === 'genocide') {
                ctx.fillText('An unnatural silence descends upon the Sunken Ruins.', 320, 130);
                ctx.fillText('Not a ribbit. Not a whisper. Not a single flame.', 320, 158);
                ctx.fillText('Your LV ascended, but only cold dust remains in your wake.', 320, 186);
                ctx.fillStyle = '#ff4444';
                ctx.fillText('"Since when were you the one in control?"', 320, 224);
            } else {
                ctx.fillText('You stepped through the ancient archway alone into the twilight.', 320, 130);
                ctx.fillText('The Sunken Ruins settle into a quiet, reflective peace.', 320, 158);
                ctx.fillText('Memories of those you encountered linger within the stone.', 320, 186);
                ctx.fillStyle = '#a29bfe';
                ctx.fillText('"Take care of yourself, human. Wherever the road leads."', 320, 224);
            }

            // Final Run Statistics Box
            ctx.fillStyle = '#111118';
            ctx.fillRect(100, 255, 440, 110);
            ctx.strokeStyle = '#333344';
            ctx.lineWidth = 2;
            ctx.strokeRect(100, 255, 440, 110);

            ctx.font = '16px monospace';
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'left';
            ctx.fillText(`NAME: ${p.name || 'FRISK'}`, 130, 288);
            ctx.fillText(`LV:   ${p.lv || 1}`, 360, 288);
            ctx.fillText(`KILLS:  ${p.kills || 0}`, 130, 318);
            ctx.fillText(`SPARES: ${p.spares || 0}`, 360, 318);
            ctx.fillText(`TIME:   ${formatPlaytime(ed.playtimeSeconds)}`, 130, 348);
            ctx.fillText(`ROUTE:  ${route.toUpperCase()}`, 360, 348);

            // Return to Title Prompt
            ctx.textAlign = 'center';
            ctx.font = 'bold 16px monospace';
            ctx.fillStyle = '#ffd700';
            const bounce = Math.sin(this.endingTimer * 6) * 3;
            ctx.fillText('[ Press Z / Enter to Return to Title ]', 320, 410 + bounce);
        }
    }

    // Auto-bootstrap on DOMContentLoaded in browser
    const mainInstance = new GameMain();
    mainInstance.GameMain = GameMain;
    root.GameMain = mainInstance;

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => mainInstance.init());
        } else {
            mainInstance.init();
        }
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { GameMain, gameMain: mainInstance, GAME_STATES };
    }
})(typeof window !== 'undefined' ? window : globalThis);
