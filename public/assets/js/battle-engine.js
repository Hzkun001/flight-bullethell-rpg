/**
 * Battle State Machine & Dialog System
 * Undertale/Deltarune-style turn-based combat engine with timing strike minigame,
 * monster ACT/Spare system, DP tension spells, 3-phase Guardian Ignis boss fight,
 * death memory, and game-over soul shatter.
 */
(function(root) {
    'use strict';

    /**
     * Battle State Enum
     */
    const BATTLE_STATES = {
        ENCOUNTER_INTRO: 'ENCOUNTER_INTRO',
        MENU_SELECT: 'MENU_SELECT',
        PLAYER_ATTACK: 'PLAYER_ATTACK',
        ACT_SELECT: 'ACT_SELECT',
        DP_SPELLS: 'DP_SPELLS',
        ITEM_SELECT: 'ITEM_SELECT',
        MERCY_SELECT: 'MERCY_SELECT',
        DEFEND: 'DEFEND',
        ENEMY_TURN: 'ENEMY_TURN',
        VICTORY: 'VICTORY',
        GAME_OVER: 'GAME_OVER'
    };

    /**
     * Bottom Menu Buttons
     */
    const MENU_BUTTONS = [
        { id: 'fight', label: 'FIGHT', state: BATTLE_STATES.PLAYER_ATTACK },
        { id: 'act', label: 'ACT', state: BATTLE_STATES.ACT_SELECT },
        { id: 'item', label: 'ITEM', state: BATTLE_STATES.ITEM_SELECT },
        { id: 'mercy', label: 'MERCY', state: BATTLE_STATES.MERCY_SELECT },
        { id: 'defend', label: 'DEFEND', state: BATTLE_STATES.DEFEND }
    ];

    /**
     * Tension / DP Spells
     */
    const DP_SPELLS_DATA = [
        {
            id: 'heal_prayer',
            name: 'Heal Prayer',
            cost: 12,
            desc: 'Heal Prayer (12 DP): Restores 10 HP without items'
        },
        {
            id: 'pacify',
            name: 'Pacify / Soothe',
            cost: 24,
            desc: 'Pacify / Soothe (24 DP): Instantly spare pacified enemy'
        },
        {
            id: 'soul_cleave',
            name: 'Soul Cleave',
            cost: 20,
            desc: 'Soul Cleave (20 DP): Dual-slash heavy critical strike'
        }
    ];

    /**
     * Monster Encounter Definitions
     */
    const MONSTER_DEFINITIONS = {
        hopkins: {
            key: 'hopkins',
            name: 'Hopkins',
            maxHp: 30,
            atk: 4,
            def: 2,
            exp: 10,
            gold: 15,
            bgm: 'battle',
            voice: 'hopkins',
            pattern: 'pattern_hopkins',
            sprite: 'hopkins',
            spriteWidth: 32,
            spriteHeight: 32,
            initialFlavor: '* Hopkins is shivering in the tall grass.',
            flavorTexts: [
                '* Hopkins nervously fidgets with its webbed toes.',
                '* Hopkins makes a tiny gulping noise.',
                '* Smells like swamp mist and nervous sweat.',
                '* Hopkins seems ready to be spared.'
            ],
            dialogues: [
                'Ribbit... please don\'t step on me...',
                'Is it warm out here, or is it just me?',
                'R-ribbit! You\'re actually nice!',
                'Ribbit! Ribbit!! Thank you!!'
            ],
            acts: [
                { id: 'check', name: 'Check' },
                { id: 'ribbit', name: 'Ribbit Back' },
                { id: 'compliment', name: 'Compliment' }
            ]
        },
        phantasma: {
            key: 'phantasma',
            name: 'Phantasma',
            maxHp: 35,
            atk: 3,
            def: 1,
            exp: 15,
            gold: 20,
            bgm: 'battle',
            voice: 'phantasma',
            pattern: 'pattern_phantasma',
            sprite: 'phantasma',
            spriteWidth: 32,
            spriteHeight: 32,
            initialFlavor: '* Phantasma floats listlessly into view.',
            flavorTexts: [
                '* Phantasma is pretending to be a puddle.',
                '* A cool, melancholic breeze sweeps past.',
                '* Phantasma is adjusting their spectral posture.',
                '* Phantasma looks ready to be spared.'
            ],
            dialogues: [
                'I\'m really not feeling up to this today...',
                'Oh... tears again... sorry...',
                'Heh... that was almost funny...',
                'Do you really think my hat looks dapper...?'
            ],
            acts: [
                { id: 'check', name: 'Check' },
                { id: 'joke', name: 'Tell Joke' },
                { id: 'cheer', name: 'Cheer' }
            ]
        },
        wisp: {
            key: 'wisp',
            name: 'Lumen Wisp',
            maxHp: 40,
            atk: 4,
            def: 2,
            exp: 22,
            gold: 30,
            bgm: 'battle',
            voice: 'phantasma',
            pattern: 'pattern_phantasma',
            sprite: 'phantasma',
            spriteWidth: 32,
            spriteHeight: 32,
            initialFlavor: '* A pale wisp drifts out of the Cavern gloom.',
            flavorTexts: [
                '* The wisp pulses with soft, curious light.',
                '* It seems to be leading you somewhere...',
                '* The Wisp hums a note that sounds almost like a word.',
                '* The Wisp\'s light steadies, as if it trusts you.'
            ],
            dialogues: [
                '...you followed me here...',
                'I have waited so long for someone to see me.',
                'Do you think the surface is as bright as they say?',
                'I... I think I would like to stay and watch you.'
            ],
            acts: [
                { id: 'check', name: 'Check' },
                { id: 'joke', name: 'Tell Joke' },
                { id: 'cheer', name: 'Cheer' }
            ]
        },
        ignis: {
            key: 'ignis',
            name: 'Guardian Ignis',
            maxHp: 90,
            atk: 5,
            def: 4,
            exp: 50,
            gold: 100,
            bgm: 'boss',
            voice: 'ignis',
            pattern: 'pattern_ignis_flame',
            sprite: 'ignis',
            spriteWidth: 48,
            spriteHeight: 48,
            isBoss: true,
            initialFlavor: '* Guardian Ignis stands enveloped in roaring hellfire! The air itself begins to burn!',
            flavorTexts: [
                '* Guardian Ignis stands enveloped in roaring hellfire! The air itself begins to burn!',
                '* Scorching shockwaves pulse from the lantern! The heat is suffocating!',
                '* Ignis glares through dancing embers with ferocious, ancient fury!',
                '* The roaring flame roars like an unleashed beast, hungering for battle!',
                '* Even through the blinding inferno, Ignis\'s resolve begins to waver...'
            ],
            dialogues: [
                'None shall pass the Hearth! Burn to cinders, intruder!',
                'My flame has consumed armies! You will not extinguish my eternal watch!',
                'Crumble beneath the crushing weight of gravity and ash!',
                'Why... why do your eyes show no fear against this inferno?!',
                '...Go. Before the ancient fire consumes us both.'
            ],
            acts: [
                { id: 'check', name: 'Check' },
                { id: 'talk', name: 'Talk' },
                { id: 'plead', name: 'Plead' },
                { id: 'reason', name: 'Reason' },
                { id: 'refuse', name: 'Refuse to Fight' }
            ]
        },
        ignis_overdrive: {
            key: 'ignis_overdrive',
            name: 'Ignis Overdrive (Danmaku Trial)',
            maxHp: 200,
            atk: 5,
            def: 5,
            exp: 100,
            gold: 250,
            bgm: 'boss',
            voice: 'ignis',
            pattern: 'pattern_ignis_overdrive',
            sprite: 'ignis',
            spriteWidth: 48,
            spriteHeight: 48,
            isBoss: true,
            initialFlavor: '* Guardian Ignis unleashes full Danmaku Overdrive! Dodge the storm!',
            flavorTexts: [
                '* High-density danmaku fills the arena! Core hitbox active!',
                '* Graze bullets closely to build Determination Points!',
                '* Continuous Collision Detection protects your soul from tunneling!',
                '* 100+ projectiles weaving through the air!'
            ],
            dialogues: [
                'Witness the true power of the ancient flame!',
                'Can your soul slip through the eye of the vortex?!',
                'Continuous Collision Detection... let us test its limits!',
                'Stand strong! Do not lose your determination!'
            ],
            acts: [
                { id: 'check', name: 'Check' },
                { id: 'focus', name: 'Focus Soul' },
                { id: 'endure', name: 'Endure' }
            ]
        }
    };

    /**
     * Safe Audio Playback Helpers
     */
    function playAudio(chimeName) {
        try {
            const synth = (typeof window !== 'undefined' && window.AudioSynth) ||
                          (typeof root !== 'undefined' && root.AudioSynth);
            if (synth && typeof synth.playChime === 'function') {
                synth.playChime(chimeName);
            }
        } catch (_) {}
    }

    function playBleep(character) {
        try {
            const synth = (typeof window !== 'undefined' && window.AudioSynth) ||
                          (typeof root !== 'undefined' && root.AudioSynth);
            if (synth && typeof synth.playBleep === 'function') {
                synth.playBleep(character);
            }
        } catch (_) {}
    }

    function startBgm(themeName) {
        try {
            const synth = (typeof window !== 'undefined' && window.AudioSynth) ||
                          (typeof root !== 'undefined' && root.AudioSynth);
            if (synth && typeof synth.startBgm === 'function') {
                synth.startBgm(themeName);
            }
        } catch (_) {}
    }

    function stopBgm() {
        try {
            const synth = (typeof window !== 'undefined' && window.AudioSynth) ||
                          (typeof root !== 'undefined' && root.AudioSynth);
            if (synth && typeof synth.stopBgm === 'function') {
                synth.stopBgm();
            }
        } catch (_) {}
    }

    function getSpriteImage(name) {
        try {
            const mgr = (typeof window !== 'undefined' && window.AssetManager) ||
                        (typeof root !== 'undefined' && root.AssetManager);
            if (mgr && typeof mgr.getImage === 'function') {
                return mgr.getImage(name);
            }
        } catch (_) {}
        return null;
    }

    /**
     * Parse normalized controller/keyboard inputs
     */
    function parseInput(input) {
        if (!input) {
            return {
                up: false, down: false, left: false, right: false,
                confirm: false, cancel: false, menu: false, focus: false, jump: false
            };
        }

        const keys = input.keys || {};

        const up = Boolean(
            input.up || input.ArrowUp || input.KeyW || input.w || input.W ||
            keys.ArrowUp || keys.KeyW || keys.w || keys.W
        );

        const down = Boolean(
            input.down || input.ArrowDown || input.KeyS || input.s || input.S ||
            keys.ArrowDown || keys.KeyS || keys.s || keys.S
        );

        const left = Boolean(
            input.left || input.ArrowLeft || input.KeyA || input.a || input.A ||
            keys.ArrowLeft || keys.KeyA || keys.a || keys.A
        );

        const right = Boolean(
            input.right || input.ArrowRight || input.KeyD || input.d || input.D ||
            keys.ArrowRight || keys.KeyD || keys.d || keys.D
        );

        const isKeyZ = Boolean(
            input.KeyZ || input.z || input.Z || input.interact ||
            keys.KeyZ || keys.z || keys.Z
        );

        const isEnter = Boolean(
            input.Enter || input.enter || keys.Enter
        );

        const confirm = Boolean(
            input.confirm || isKeyZ || isEnter ||
            keys.KeyZ || keys.z || keys.Z || keys.Enter
        );

        const interact = Boolean(
            isKeyZ || (input.confirm && !isEnter)
        );

        const enter = Boolean(isEnter);

        const cancel = Boolean(
            input.cancel || input.KeyX || input.x || input.X || input.Shift ||
            keys.KeyX || keys.x || keys.X || keys.Shift || keys.ShiftLeft || keys.ShiftRight
        );

        const menu = Boolean(
            input.menu || input.KeyC || input.c || input.C || input.Control ||
            keys.KeyC || keys.c || keys.C || keys.Control || keys.ControlLeft
        );

        const focus = cancel;
        const jump = up || Boolean(input.jump || input.Space || keys.Space || keys[' ']);

        return { up, down, left, right, confirm, cancel, menu, focus, jump, interact, enter };
    }

    class BattleEngine {
        constructor(options = {}) {
            this.STATES = BATTLE_STATES;
            this.state = BATTLE_STATES.MENU_SELECT;
            this.stateTimer = 0;

            // Connected BulletEngine
            this.bulletEngine = options.bulletEngine ||
                (typeof window !== 'undefined' && window.BulletEngine) ||
                (typeof root !== 'undefined' && root.BulletEngine) ||
                null;

            // Persistent Death Memory across retries / encounters
            this.deathMemory = {
                ignis: 0,
                hopkins: 0,
                phantasma: 0
            };

            // Player State
            this.player = {
                name: 'FRISK',
                lv: 1,
                hp: 20,
                maxHp: 20,
                dp: 0,
                inventory: ['Monster Candy', 'Monster Candy', 'Butterscotch Pie'],
                kills: 0,
                spares: 0
            };

            // Active Enemy State
            this.enemy = null;
            this.enemyTurnCount = 0;
            this.ignisPhase = 1; // 1, 2, 3 for boss
            this.pacifistCount = 0; // Tracks peaceful actions against Ignis

            // Callback on encounter conclusion
            this.onComplete = null;

            // Menu Navigation State
            this.selectedButton = 0; // 0: FIGHT, 1: ACT, 2: ITEM, 3: MERCY, 4: DEFEND
            this.subIndex = 0;       // Selection index in sub-menus (ACT, ITEM, MERCY, SPELLS)
            this.prevInput = parseInput(null);

            // Dialogue & Text Box
            this.dialogueText = '';
            this.dialogueDisplayed = '';
            this.dialogueCharIndex = 0;
            this.dialogueSpeed = 0.028; // Seconds per character
            this.dialogueTimer = 0;
            this.dialogueSpeaker = 'narrator';
            this.isDialogueComplete = true;
            this.dialogueQueue = [];
            this.dialogueCallback = null;
            this.dialogueFastForwarded = false;

            // Monster Speech Bubble
            this.bubbleText = '';
            this.bubbleDisplayed = '';
            this.bubbleCharIndex = 0;
            this.bubbleTimer = 0;
            this.isBubbleActive = false;
            this.bubbleDuration = 1.8;

            // Timing Reticle Strike Minigame ([FIGHT])
            this.attackGauge = {
                x: 120,
                y: 285,
                width: 400,
                height: 38,
                reticleX: 120,
                speed: 380, // px per second
                direction: 1, // 1 for right, -1 for left (loops/bounces until player confirms)
                targetX: 320, // randomized yellow sweet-spot position
                targetWidth: 28, // width of yellow target zone (±14px)
                active: false,
                struck: false,
                damage: 0,
                isCritical: false,
                isMiss: false
            };

            // Visual Effects & Juice
            this.screenFlashes = 0;
            this.flashAlpha = 0;
            this.introSoulPos = { x: 320, y: 180 };
            this.slashEffect = { active: false, timer: 0, duration: 0.35, isCritical: false };
            this.damagePopups = []; // { text, x, y, vy, color, alpha, life }
            this.sparkles = [];     // Victory / spare sparkles
            this.gameOverStep = 0;  // 0: freeze, 1: cracked, 2: shattered, 3: text prompt
            this.gameOverTimer = 0;
            this.soulShards = [];   // Flying heart fragments on death
            this.fleeAnimation = { active: false, x: 0, y: 0, timer: 0 };
            this.hitStopFrames = 0;

            // Register custom patterns with BulletEngine
            this._setupCustomPatterns();
        }

        /**
         * Connects hesitant fire pattern for Guardian Ignis Phase 3.
         */
        _setupCustomPatterns() {
            if (!this.bulletEngine || typeof this.bulletEngine.registerPattern !== 'function') {
                return;
            }

            // Ignis Phase 3 Hesitant Fire Pattern
            this.bulletEngine.registerPattern('pattern_ignis_hesitant', (engine, tick, diff, dt) => {
                const box = engine.box;
                const cx = box.x + box.width / 2;
                const cy = box.y + 35;

                // Spawns wandering hesitant flame bullets
                if (tick % 13 === 0 && tick < 320) {
                    const angle = Math.random() * Math.PI * 2;
                    const speed = 1.9 * diff;

                    engine.spawnBullet({
                        type: 'circle',
                        color: 'white',
                        x: cx + (Math.random() - 0.5) * 60,
                        y: cy,
                        vx: Math.cos(angle) * speed,
                        vy: Math.sin(angle) * speed,
                        radius: 4,
                        damage: 1, // Hesitant flames deal gentle minimal damage
                        updateFn: (b) => {
                            // Hesitant flames actively steer away from player heart when HP < 5!
                            if (engine.hp < 5) {
                                const dx = b.x - engine.player.x;
                                const dy = b.y - engine.player.y;
                                const dist = Math.sqrt(dx * dx + dy * dy);
                                if (dist < 46) {
                                    const force = ((46 - dist) / 46) * 4.2;
                                    b.vx += (dx / (dist || 1)) * force;
                                    b.vy += (dy / (dist || 1)) * force;
                                }
                            }
                            b.x += b.vx;
                            b.y += b.vy;
                        }
                    });
                }
            });
        }

        /**
         * Start a new battle encounter.
         * @param {string} monsterKey 'hopkins' | 'phantasma' | 'ignis'
         * @param {object} [playerStats]
         * @param {function} [onComplete]
         */
        startBattle(monsterKey, playerStats = null, onComplete = null) {
            const key = String(monsterKey || 'hopkins').toLowerCase();
            const template = MONSTER_DEFINITIONS[key] || MONSTER_DEFINITIONS.hopkins;

            // Deep clone monster definition for fresh encounter state
            this.enemy = {
                key: template.key,
                name: template.name,
                hp: template.maxHp,
                maxHp: template.maxHp,
                atk: template.atk,
                def: template.def,
                exp: template.exp,
                gold: template.gold,
                bgm: template.bgm,
                voice: template.voice,
                pattern: template.pattern,
                sprite: template.sprite,
                spriteWidth: template.spriteWidth,
                spriteHeight: template.spriteHeight,
                isBoss: Boolean(template.isBoss),
                flavorTexts: [...template.flavorTexts],
                dialogues: [...template.dialogues],
                acts: template.acts.map(a => ({ ...a })),
                canSpare: false,
                complimentCount: 0,
                cheerCount: 0,
                hasDapperHat: false,
                isDead: false,
                dissolveAlpha: 1.0
            };

            // Player Stats
            if (playerStats) {
                this.player.name = playerStats.name || 'FRISK';
                this.player.lv = playerStats.lv || 1;
                this.player.hp = playerStats.hp !== undefined ? playerStats.hp : 20;
                this.player.maxHp = playerStats.maxHp !== undefined ? playerStats.maxHp : 20;
                this.player.dp = playerStats.dp !== undefined ? playerStats.dp : 0;
                this.player.inventory = Array.isArray(playerStats.inventory)
                    ? [...playerStats.inventory]
                    : ['Monster Candy', 'Monster Candy', 'Butterscotch Pie'];
                this.player.kills = playerStats.kills || 0;
                this.player.spares = playerStats.spares || 0;
                if (playerStats.deathCount !== undefined && key === 'ignis') {
                    this.deathMemory.ignis = Math.max(this.deathMemory.ignis, playerStats.deathCount);
                }
            }

            this.onComplete = onComplete;
            this.enemyTurnCount = 0;
            this.ignisPhase = 1;
            this.pacifistCount = 0;
            this.selectedButton = 0;
            this.subIndex = 0;
            this.bossGhostHp = this.enemy ? this.enemy.hp : 100;
            this.bossEmbers = [];

            // Sync with BulletEngine
            if (this.bulletEngine) {
                this.bulletEngine.reset(true);
                this.bulletEngine.setHp(this.player.hp);
                this.bulletEngine.setMaxHp(this.player.maxHp);
                this.bulletEngine.setDp(this.player.dp);
                this.bulletEngine.setDefending(false);
                this.bulletEngine.setSoulMode('red');
                this.bulletEngine.onPatternComplete = () => this.handleDodgingComplete();
                this.bulletEngine.onDamage = (dmg, hp) => {
                    this.player.hp = hp;
                    if (hp <= 0) {
                        this.triggerGameOver();
                    }
                };
            }

            // Setup encounter intro sequence
            this.state = BATTLE_STATES.ENCOUNTER_INTRO;
            this.stateTimer = 0;
            this.screenFlashes = 3;
            this.flashAlpha = 1.0;
            this.introSoulPos = { x: 320, y: 150 };

            playAudio('bell');

            // Switch BGM
            if (this.enemy.isBoss) {
                startBgm('boss');
            } else {
                startBgm('battle');
            }

            // Initial Flavor Text
            this.setDialogue(template.initialFlavor, 'narrator');
        }

        /**
         * Alias for startBattle matching task brief interface.
         */
        startEncounter(enemyType, onComplete) {
            return this.startBattle(enemyType, null, onComplete);
        }

        /**
         * Word-wraps text so no line exceeds maxChars, preserving manual \n.
         * @param {string} text
         * @param {number} maxChars
         * @returns {string}
         */
        wrapText(text, maxChars = 42) {
            if (!text) return '';
            const paragraphs = String(text).split('\n');
            const resultLines = [];

            for (let p = 0; p < paragraphs.length; p++) {
                const paragraph = paragraphs[p];
                if (paragraph.length <= maxChars) {
                    resultLines.push(paragraph);
                    continue;
                }

                const words = paragraph.split(' ');
                let currentLine = '';

                for (let w = 0; w < words.length; w++) {
                    const word = words[w];
                    if (!word) continue;

                    if (currentLine.length === 0) {
                        if (word.length > maxChars) {
                            let rem = word;
                            while (rem.length > maxChars) {
                                resultLines.push(rem.slice(0, maxChars));
                                rem = rem.slice(maxChars);
                            }
                            currentLine = rem;
                        } else {
                            currentLine = word;
                        }
                    } else if (currentLine.length + 1 + word.length <= maxChars) {
                        currentLine += ' ' + word;
                    } else {
                        resultLines.push(currentLine);
                        if (word.length > maxChars) {
                            let rem = word;
                            while (rem.length > maxChars) {
                                resultLines.push(rem.slice(0, maxChars));
                                rem = rem.slice(maxChars);
                            }
                            currentLine = rem;
                        } else {
                            currentLine = word;
                        }
                    }
                }

                if (currentLine.length > 0) {
                    resultLines.push(currentLine);
                }
            }

            return resultLines.join('\n');
        }

        /**
         * Set current typewriter dialogue text.
         */
        setDialogue(text, speaker = 'narrator', onDone = null) {
            this.dialogueText = this.wrapText(String(text || ''), 42);
            this.dialogueDisplayed = '';
            this.dialogueCharIndex = 0;
            this.dialogueTimer = 0;
            this.dialogueSpeaker = speaker;
            this.isDialogueComplete = false;
            this.dialogueCallback = onDone;
            this.dialogueFastForwarded = false;
        }

        /**
         * Set monster comic speech bubble.
         */
        setSpeechBubble(text, duration = 2.0) {
            this.bubbleText = this.wrapText(String(text || ''), 22);
            this.bubbleDisplayed = '';
            this.bubbleCharIndex = 0;
            this.bubbleTimer = 0;
            this.isBubbleActive = true;
            this.bubbleDuration = duration;
        }

        /**
         * Main Update Loop
         * @param {object} rawInput
         * @param {number} dt Delta time in seconds
         */
        update(rawInput, dt) {
            const input = parseInput(rawInput);
            this.stateTimer += dt;

            // Hit stop (freeze frames)
            if (this.hitStopFrames > 0) {
                const frames = Math.max(1, Math.round(dt * 60));
                this.hitStopFrames = Math.max(0, this.hitStopFrames - frames);
                return;
            }

            // Flash effect decay
            if (this.flashAlpha > 0) {
                this.flashAlpha = Math.max(0, this.flashAlpha - dt * 4.0);
            }

            // Update floating damage popups
            for (let i = this.damagePopups.length - 1; i >= 0; i--) {
                const pop = this.damagePopups[i];
                pop.y += pop.vy * dt;
                pop.life -= dt;
                pop.alpha = Math.max(0, pop.life / pop.maxLife);
                if (pop.life <= 0) {
                    this.damagePopups.splice(i, 1);
                }
            }

            // Update sparkles
            for (let i = this.sparkles.length - 1; i >= 0; i--) {
                const sp = this.sparkles[i];
                sp.x += sp.vx * dt;
                sp.y += sp.vy * dt;
                sp.life -= dt;
                if (sp.life <= 0) {
                    this.sparkles.splice(i, 1);
                }
            }

            // Update Boss ghost damage lag bar
            if (this.enemy) {
                if (this.bossGhostHp === undefined || this.bossGhostHp < this.enemy.hp) {
                    this.bossGhostHp = this.enemy.hp;
                } else if (this.bossGhostHp > this.enemy.hp) {
                    this.bossGhostHp = Math.max(this.enemy.hp, this.bossGhostHp - dt * 25);
                }
            }

            // Update Boss floating ember particles (for Ignis)
            if (this.enemy && (this.enemy.key === 'ignis' || this.enemy.key === 'ignis_overdrive')) {
                if (!this.bossEmbers) this.bossEmbers = [];
                if (this.bossEmbers.length < 48 && Math.random() < 0.6) {
                    this.bossEmbers.push({
                        x: (Math.random() - 0.5) * 140,
                        y: 35 + Math.random() * 25,
                        vx: (Math.random() - 0.5) * 32,
                        vy: -(36 + Math.random() * 46),
                        size: 1.8 + Math.random() * 2.8,
                        life: 1.0 + Math.random() * 0.9,
                        maxLife: 1.9
                    });
                }
                for (let i = this.bossEmbers.length - 1; i >= 0; i--) {
                    const e = this.bossEmbers[i];
                    e.x += e.vx * dt;
                    e.y += e.vy * dt;
                    e.life -= dt;
                    if (e.life <= 0) {
                        this.bossEmbers.splice(i, 1);
                    }
                }
            }

            // Update Typewriter Dialogue
            this.updateDialogue(input, dt);

            // Update Monster Speech Bubble
            this.updateSpeechBubble(dt);

            // State Machine Dispatch
            switch (this.state) {
                case BATTLE_STATES.ENCOUNTER_INTRO:
                    this.updateEncounterIntro(dt);
                    break;
                case BATTLE_STATES.MENU_SELECT:
                    this.updateMenuSelect(input);
                    break;
                case BATTLE_STATES.PLAYER_ATTACK:
                    this.updatePlayerAttack(input, dt);
                    break;
                case BATTLE_STATES.ACT_SELECT:
                    this.updateActSelect(input);
                    break;
                case BATTLE_STATES.DP_SPELLS:
                    this.updateDpSpells(input);
                    break;
                case BATTLE_STATES.ITEM_SELECT:
                    this.updateItemSelect(input);
                    break;
                case BATTLE_STATES.MERCY_SELECT:
                    this.updateMercySelect(input);
                    break;
                case BATTLE_STATES.DEFEND:
                    this.updateDefend(input);
                    break;
                case BATTLE_STATES.ENEMY_TURN:
                    this.updateEnemyTurn(rawInput, input, dt);
                    break;
                case BATTLE_STATES.VICTORY:
                    this.updateVictory(input, dt);
                    break;
                case BATTLE_STATES.GAME_OVER:
                    this.updateGameOver(input, dt);
                    break;
                case 'ACT_RESULT':
                    this.updateActResult(input);
                    break;
                case 'SPELL_PACIFY_WIN':
                    this.updateSpellPacifyWin(input);
                    break;
                case 'FLEEING':
                    this.updateFleeing(dt);
                    break;
            }

            // Save input state for edge detection
            this.prevInput = input;
        }

        /**
         * Typewriter Dialogue Updater
         */
        updateDialogue(input, dt) {
            if (this.isDialogueComplete) return;

            // Fast-forward on confirm, enter, or cancel press
            if ((input.confirm && !this.prevInput.confirm) || (input.enter && !this.prevInput.enter) || (input.cancel && !this.prevInput.cancel)) {
                this.dialogueDisplayed = this.dialogueText;
                this.dialogueCharIndex = this.dialogueText.length;
                this.isDialogueComplete = true;
                if (input.confirm || input.enter) {
                    this.dialogueFastForwarded = true;
                }
                return;
            }

            this.dialogueTimer += dt;
            if (this.dialogueTimer >= this.dialogueSpeed) {
                this.dialogueTimer = 0;
                if (this.dialogueCharIndex < this.dialogueText.length) {
                    const ch = this.dialogueText[this.dialogueCharIndex];
                    this.dialogueDisplayed += ch;
                    this.dialogueCharIndex++;

                    // Bleep sound on printable letters
                    if (ch !== ' ' && ch !== '\n') {
                        playBleep(this.dialogueSpeaker);
                    }

                    if (this.dialogueCharIndex >= this.dialogueText.length) {
                        this.isDialogueComplete = true;
                        if (typeof this.dialogueCallback === 'function') {
                            this.dialogueCallback();
                        }
                    }
                }
            }
        }

        /**
         * Monster Comic Speech Bubble Updater
         */
        updateSpeechBubble(dt) {
            if (!this.isBubbleActive) return;

            this.bubbleTimer += dt;
            const targetLen = this.bubbleText.length;
            const speed = 0.032;

            if (this.bubbleCharIndex < targetLen) {
                const charsToAdd = Math.floor(this.bubbleTimer / speed);
                if (charsToAdd > 0) {
                    this.bubbleTimer = 0;
                    for (let c = 0; c < charsToAdd && this.bubbleCharIndex < targetLen; c++) {
                        const ch = this.bubbleText[this.bubbleCharIndex];
                        this.bubbleDisplayed += ch;
                        this.bubbleCharIndex++;
                        if (ch !== ' ') {
                            playBleep(this.enemy ? this.enemy.voice : 'default');
                        }
                    }
                }
            }
        }

        /**
         * State: ENCOUNTER_INTRO
         * Flashes screen 3 times, soul jumps into arena box.
         */
        updateEncounterIntro(dt) {
            const targetX = 320;
            const targetY = 320;

            // Soul jumping arc animation
            const progress = Math.min(1, this.stateTimer / 0.85);
            this.introSoulPos.x = 320;
            // Parabolic arc: jump up slightly, then land in box center
            const arcY = Math.sin(progress * Math.PI) * -40;
            this.introSoulPos.y = (180 + (targetY - 180) * progress) + arcY;

            if (this.stateTimer >= 0.85) {
                this.state = BATTLE_STATES.MENU_SELECT;
                this.stateTimer = 0;
                if (this.bulletEngine) {
                    this.bulletEngine.setBox(60, 240, 520, 150);
                    this.bulletEngine.centerPlayerInBox();
                }
            }
        }

        /**
         * State: MENU_SELECT
         * Navigate [FIGHT], [ACT], [ITEM], [MERCY], [DEFEND] with soul cursor.
         */
        updateMenuSelect(input) {
            const numButtons = MENU_BUTTONS.length;

            if (input.left && !this.prevInput.left) {
                this.selectedButton = (this.selectedButton - 1 + numButtons) % numButtons;
                playAudio('graze');
            } else if (input.right && !this.prevInput.right) {
                this.selectedButton = (this.selectedButton + 1) % numButtons;
                playAudio('graze');
            }

            // Quick Menu Shortcut for DP Spells [C / Menu]
            if (input.menu && !this.prevInput.menu) {
                this.state = BATTLE_STATES.DP_SPELLS;
                this.subIndex = 0;
                this.stateTimer = 0;
                playAudio('graze');
                return;
            }

            // Confirm Selection [Z / Enter]
            if (input.confirm && !this.prevInput.confirm) {
                playAudio('bell');
                const btn = MENU_BUTTONS[this.selectedButton];
                this.subIndex = 0;
                this.stateTimer = 0;

                switch (btn.id) {
                    case 'fight':
                        this.initPlayerAttack();
                        break;
                    case 'act':
                        this.state = BATTLE_STATES.ACT_SELECT;
                        break;
                    case 'item':
                        this.state = BATTLE_STATES.ITEM_SELECT;
                        break;
                    case 'mercy':
                        this.state = BATTLE_STATES.MERCY_SELECT;
                        break;
                    case 'defend':
                        this.triggerDefend();
                        break;
                }
            }
        }

        /**
         * Initialize Timing Reticle Strike Minigame ([FIGHT])
         */
        initPlayerAttack() {
            this.state = BATTLE_STATES.PLAYER_ATTACK;
            const gauge = this.attackGauge;
            gauge.reticleX = gauge.x;
            gauge.direction = 1;
            gauge.active = true;
            gauge.struck = false;
            gauge.isCritical = false;
            gauge.isMiss = false;
            gauge.damage = 0;

            // Randomize yellow target zone position across the gauge with margin
            const margin = 50;
            const minTarget = gauge.x + margin;
            const maxTarget = gauge.x + gauge.width - margin;
            gauge.targetX = Math.round(minTarget + Math.random() * (maxTarget - minTarget));
        }

        /**
         * State: PLAYER_ATTACK
         * Horizontal timing gauge with sweeping reticle that loops/bounces continuously
         * until the player presses Confirm [Z / Enter / Space / Touch].
         */
        updatePlayerAttack(input, dt) {
            const gauge = this.attackGauge;

            if (gauge.active && !gauge.struck) {
                // Reticle sweeps and bounces continuously back and forth
                gauge.reticleX += gauge.speed * gauge.direction * dt;

                // Bounce off right edge
                if (gauge.reticleX >= gauge.x + gauge.width) {
                    gauge.reticleX = gauge.x + gauge.width;
                    gauge.direction = -1;
                }
                // Bounce off left edge
                else if (gauge.reticleX <= gauge.x) {
                    gauge.reticleX = gauge.x;
                    gauge.direction = 1;
                }

                // Player strikes with Confirm [Z / Enter]
                if (input.confirm && !this.prevInput.confirm) {
                    this.executePlayerStrike();
                    return;
                }
            } else if (gauge.struck) {
                // Post-strike display timer
                if (this.stateTimer >= 1.25) {
                    if (this.enemy.hp <= 0) {
                        this.triggerVictoryBySlay();
                    } else {
                        this.startEnemyTurn();
                    }
                }
            }
        }

        /**
         * Player timing strike calculation
         * Hitting the yellow bar deals full/critical damage.
         * Outside the yellow bar deals only very minimal damage (scratch).
         */
        executePlayerStrike() {
            const gauge = this.attackGauge;
            gauge.struck = true;
            this.stateTimer = 0;

            const targetX = gauge.targetX || (gauge.x + gauge.width / 2);
            const dist = Math.abs(gauge.reticleX - targetX);
            const yellowHalfWidth = 14; // Matches the 28px wide yellow target zone

            if (dist <= 6) {
                // BULLSEYE CRITICAL! (Dead center of yellow target)
                gauge.isCritical = true;
                const base = 42 + Math.floor(Math.random() * 8);
                gauge.damage = base + this.player.lv * 3;
                this.hitStopFrames = 4; // 4-frame hit stop on crit
                playAudio('slash');

                if (this.bulletEngine) {
                    this.bulletEngine.triggerScreenShake(14, 6.0, 0);
                }

                this.triggerSlashEffect(true);
                this.addDamagePopup(`CRITICAL! ${gauge.damage}`, 320, 110, '#ffeb3b');
            } else if (dist <= yellowHalfWidth) {
                // HIT ON YELLOW BAR! (Full hit)
                gauge.isCritical = true;
                const base = 28 + Math.floor(Math.random() * 6);
                gauge.damage = base + this.player.lv * 2;
                this.hitStopFrames = 3;
                playAudio('slash');

                if (this.bulletEngine) {
                    this.bulletEngine.triggerScreenShake(8, 6.0, 0);
                }

                this.triggerSlashEffect(false);
                this.addDamagePopup(`${gauge.damage}`, 320, 110, '#ffff55');
            } else {
                // MISSED YELLOW BAR -> Minimal scratch damage
                gauge.isCritical = false;
                gauge.damage = Math.max(1, Math.min(3, Math.floor(this.player.lv * 0.5)));
                playAudio('hit');

                this.triggerSlashEffect(false);
                this.addDamagePopup(`WEAK ${gauge.damage}`, 320, 110, '#8899aa');
            }

            // Deduct damage from enemy
            this.enemy.hp = Math.max(0, this.enemy.hp - gauge.damage);

            // Check Boss Phase Transitions for Ignis
            if (this.enemy.isBoss && this.enemy.key === 'ignis') {
                this.checkIgnisPhaseTransitions();
            }
        }

        /**
         * Player Miss
         */
        executePlayerMiss() {
            const gauge = this.attackGauge;
            gauge.struck = true;
            gauge.isMiss = true;
            gauge.damage = 0;
            this.stateTimer = 0;
            this.addDamagePopup('MISS', 320, 110, '#888888');
        }

        /**
         * Trigger Slash Visual Effect
         */
        triggerSlashEffect(isCritical) {
            this.slashEffect.active = true;
            this.slashEffect.timer = 0;
            this.slashEffect.isCritical = isCritical;
        }

        /**
         * Add floating damage number popup
         */
        addDamagePopup(text, x, y, color = '#ffffff') {
            this.damagePopups.push({
                text,
                x,
                y,
                vy: -35,
                color,
                alpha: 1.0,
                life: 1.2,
                maxLife: 1.2
            });
        }

        /**
         * State: ACT_SELECT
         * Monster-specific interactions:
         * Hopkins: Check, Ribbit Back, Compliment (2x turns Yellow).
         * Phantasma: Check, Tell Joke, Cheer (turns tears to Dapper Hat, Yellow).
         * Ignis: Talk, Plead, Reason, Refuse to Fight.
         */
        updateActSelect(input) {
            const acts = this.getAvailableActs();

            if (input.cancel && !this.prevInput.cancel) {
                this.state = BATTLE_STATES.MENU_SELECT;
                playAudio('graze');
                return;
            }

            if (input.up && !this.prevInput.up) {
                this.subIndex = (this.subIndex - 1 + acts.length) % acts.length;
                playAudio('graze');
            } else if (input.down && !this.prevInput.down) {
                this.subIndex = (this.subIndex + 1) % acts.length;
                playAudio('graze');
            }

            if (input.confirm && !this.prevInput.confirm) {
                playAudio('bell');
                const act = acts[this.subIndex];

                if (act.id === 'spells_menu') {
                    this.state = BATTLE_STATES.DP_SPELLS;
                    this.subIndex = 0;
                    return;
                }

                this.executeAct(act.id);
            }
        }

        /**
         * Get available acts including DP Spells shortcut
         */
        getAvailableActs() {
            const baseActs = this.enemy ? this.enemy.acts : [];
            return [
                ...baseActs,
                { id: 'spells_menu', name: '✨ DP SPELLS...' }
            ];
        }

        /**
         * Execute monster-specific ACT
         */
        executeAct(actId) {
            const key = this.enemy.key;

            if (key === 'hopkins') {
                if (actId === 'check') {
                    this.showActResult('HOPKINS - ATK 4 DEF 2\n* A nervous amphibian who hops when startled.');
                } else if (actId === 'ribbit') {
                    this.showActResult('* You croaked back at Hopkins.\n* Hopkins seems surprised and less tense.');
                } else if (actId === 'compliment') {
                    this.enemy.complimentCount++;
                    if (this.enemy.complimentCount === 1) {
                        this.showActResult('* You complimented Hopkins on his smooth skin.\n* Hopkins blushes a bright green.');
                    } else {
                        this.enemy.canSpare = true;
                        playAudio('save');
                        this.showActResult('* You praised Hopkins\'s spectacular jumping form!\n* Hopkins is overjoyed! Name turned YELLOW!');
                    }
                }
            } else if (key === 'phantasma') {
                if (actId === 'check') {
                    this.showActResult('PHANTASMA - ATK 3 DEF 1\n* A melancholic ghost floating through the ruins.');
                } else if (actId === 'joke') {
                    this.showActResult('* You told a joke about a ghost and a skeleton.\n* Phantasma gives a faint, polite chuckle.');
                } else if (actId === 'cheer') {
                    this.enemy.cheerCount++;
                    if (this.enemy.cheerCount === 1) {
                        this.showActResult('* You cheered Phantasma on and praised their spiritual form!\n* Phantasma looks up with glistening eyes.');
                    } else {
                        this.enemy.hasDapperHat = true;
                        this.enemy.canSpare = true;
                        playAudio('save');
                        this.showActResult('* You gave Phantasma a standing ovation!\n* Tears transformed into a Dapper Hat!\n* Name turned YELLOW!');
                    }
                }
            } else if (key === 'ignis') {
                // Only genuine peace gestures count toward Ignis's pacifist
                // route. "Check" is informational and must NOT count, or the
                // boss could be spared by spamming Check.
                const peacefulActs = ['talk', 'plead', 'reason', 'refuse'];
                if (peacefulActs.indexOf(actId) !== -1) {
                    this.pacifistCount++;
                }

                if (actId === 'check') {
                    this.showActResult('GUARDIAN IGNIS - ATK 6 DEF 4\n* Ancient keeper of the Hearth Gate.');
                } else if (actId === 'talk') {
                    this.showActResult('* You talked about the sunny world on the surface.\n* Ignis\'s grip on the lantern wavers.');
                } else if (actId === 'plead') {
                    this.showActResult('* You pleaded that there has to be another way.\n* Ignis: "I took an oath to protect this gate..."');
                } else if (actId === 'reason') {
                    this.showActResult('* You reasoned that violence only breeds more sorrow.\n* Ignis lowers his flames slightly.');
                } else if (actId === 'refuse') {
                    this.showActResult('* You put your hands in your pockets and refused to fight.\n* Ignis looks visibly conflicted.');
                }

                // Check boss phase 3 trigger via pacifism
                this.checkIgnisPhaseTransitions();
            } else if (key === 'ignis_overdrive') {
                if (actId === 'check') {
                    this.showActResult('IGNIS OVERDRIVE - ATK 5 DEF 5\n* High-density bullet hell trial. Graze close and focus your soul!');
                } else if (actId === 'focus') {
                    this.showActResult('* You focused your Soul\'s wavelength.\n* Inner core hitbox glows brighter! Graze radius expanded!');
                } else if (actId === 'endure') {
                    this.enemy.canSpare = true;
                    playAudio('save');
                    this.showActResult('* You stood firm amidst the Danmaku vortex with unshakable determination!\n* Ignis lowers his lantern in deep respect! Name turned YELLOW!');
                }
            }
        }

        /**
         * Show ACT text result and transition to enemy turn on confirm
         */
        showActResult(text) {
            this.setDialogue(text, 'narrator', null);
            this.state = 'ACT_RESULT';
        }

        /**
         * State: DP_SPELLS
         * Tension abilities:
         * Heal Prayer (16 DP) -> restores 6 HP
         * Pacify / Soothe (32 DP) -> instant spare on pacified enemies
         * Soul Cleave (24 DP) -> dual-slash critical attack
         */
        updateDpSpells(input) {
            const spells = DP_SPELLS_DATA;
            const total = spells.length + 1; // +1 for [Back]

            if (input.cancel && !this.prevInput.cancel) {
                this.state = BATTLE_STATES.MENU_SELECT;
                playAudio('graze');
                return;
            }

            if (input.up && !this.prevInput.up) {
                this.subIndex = (this.subIndex - 1 + total) % total;
                playAudio('graze');
            } else if (input.down && !this.prevInput.down) {
                this.subIndex = (this.subIndex + 1) % total;
                playAudio('graze');
            }

            if (input.confirm && !this.prevInput.confirm) {
                if (this.subIndex === spells.length) {
                    // [Back]
                    this.state = BATTLE_STATES.MENU_SELECT;
                    playAudio('graze');
                    return;
                }

                const spell = spells[this.subIndex];
                this.castSpell(spell.id);
            }
        }

        /**
         * Spell casting logic
         */
        castSpell(spellId) {
            const spell = DP_SPELLS_DATA.find(s => s.id === spellId);
            if (!spell) return false;

            const currentDp = this.bulletEngine ? this.bulletEngine.getDp() : this.player.dp;
            if (currentDp < spell.cost) {
                playAudio('hit');
                this.setDialogue(`* Not enough DP! Need ${spell.cost} DP.`, 'narrator');
                return false;
            }

            // Deduct DP
            const newDp = currentDp - spell.cost;
            if (this.bulletEngine) {
                this.bulletEngine.setDp(newDp);
            }
            this.player.dp = newDp;

            if (spellId === 'heal_prayer') {
                // Heal Prayer: restores 10 HP
                const curHp = this.bulletEngine ? this.bulletEngine.getHp() : this.player.hp;
                const newHp = Math.min(this.player.maxHp, curHp + 10);
                if (this.bulletEngine) {
                    this.bulletEngine.setHp(newHp);
                }
                this.player.hp = newHp;
                playAudio('heal');
                this.emitSparkles(320, 300, '#00ff88', 12);
                this.showActResult('* You cast Heal Prayer!\n* Restored 10 HP!');
            } else if (spellId === 'pacify') {
                // Pacify / Soothe: instant spare if yellow or exhausted
                if (this.enemy.canSpare || (this.enemy.isBoss && this.ignisPhase === 3)) {
                    playAudio('save');
                    this.emitSparkles(320, 110, '#ffd700', 20);
                    this.setDialogue('* You cast Soothe!\n* The enemy felt a peaceful warmth and fell fast asleep...', 'narrator');
                    this.state = 'SPELL_PACIFY_WIN';
                } else {
                    playAudio('hit');
                    this.showActResult('* You cast Soothe, but the enemy is not pacified yet!');
                }
            } else if (spellId === 'soul_cleave') {
                // Soul Cleave: dual-slash critical strike
                playAudio('slash');
                const dmg = 45 + Math.floor(Math.random() * 10);
                this.enemy.hp = Math.max(0, this.enemy.hp - dmg);
                this.triggerSlashEffect(true);
                this.hitStopFrames = 4;
                if (this.bulletEngine) {
                    this.bulletEngine.triggerScreenShake(12, 6.0, 0);
                }
                this.addDamagePopup(`SOUL CLEAVE! ${dmg}`, 320, 110, '#ff3366');

                if (this.enemy.hp <= 0) {
                    this.setDialogue(`* Soul Cleave sliced through with decisive force!\n* Dealt ${dmg} damage!`, 'narrator', () => {
                        this.triggerVictoryBySlay();
                    });
                    this.state = 'ACT_RESULT';
                } else {
                    if (this.enemy.isBoss && this.enemy.key === 'ignis') {
                        this.checkIgnisPhaseTransitions();
                    }
                    this.showActResult(`* You unleashed Soul Cleave!\n* Dealt ${dmg} damage to ${this.enemy.name}!`);
                }
            }
        }

        /**
         * State: ITEM_SELECT
         * Use items (Monster Candy +10 HP, Butterscotch Pie +20 HP).
         */
        updateItemSelect(input) {
            const items = this.player.inventory;

            if (input.cancel && !this.prevInput.cancel) {
                this.state = BATTLE_STATES.MENU_SELECT;
                playAudio('graze');
                return;
            }

            if (items.length === 0) {
                this.setDialogue('* (Your inventory is empty.)', 'narrator');
                if (input.confirm && !this.prevInput.confirm) {
                    this.state = BATTLE_STATES.MENU_SELECT;
                }
                return;
            }

            if (input.up && !this.prevInput.up) {
                this.subIndex = (this.subIndex - 1 + items.length) % items.length;
                playAudio('graze');
            } else if (input.down && !this.prevInput.down) {
                this.subIndex = (this.subIndex + 1) % items.length;
                playAudio('graze');
            }

            if (input.confirm && !this.prevInput.confirm) {
                const item = items.splice(this.subIndex, 1)[0];
                this.subIndex = Math.max(0, Math.min(items.length - 1, this.subIndex));

                let healAmount = 15;
                let msg = `* You used ${item}.`;

                if (item === 'Monster Candy') {
                    healAmount = 15;
                    msg = '* You ate the Monster Candy. Tastes like licorice and sweet dust! Restored 15 HP.';
                } else if (item === 'Butterscotch Pie') {
                    healAmount = 30;
                    msg = '* You ate the Butterscotch Pie. The nostalgic aroma fills your soul! Restored 30 HP.';
                }

                const curHp = this.bulletEngine ? this.bulletEngine.getHp() : this.player.hp;
                const newHp = Math.min(this.player.maxHp, curHp + healAmount);
                if (this.bulletEngine) {
                    this.bulletEngine.setHp(newHp);
                }
                this.player.hp = newHp;
                playAudio('heal');
                this.emitSparkles(320, 320, '#00ff88', 12);
                this.showActResult(msg);
            }
        }

        /**
         * State: MERCY_SELECT
         * Spare (wins peacefully if yellow) or Flee (heart runs off).
         */
        updateMercySelect(input) {
            const options = ['Spare', 'Flee'];

            if (input.cancel && !this.prevInput.cancel) {
                this.state = BATTLE_STATES.MENU_SELECT;
                playAudio('graze');
                return;
            }

            if (input.up && !this.prevInput.up || input.down && !this.prevInput.down) {
                this.subIndex = (this.subIndex + 1) % options.length;
                playAudio('graze');
            }

            if (input.confirm && !this.prevInput.confirm) {
                if (this.subIndex === 0) {
                    // SPARE
                    if (this.enemy.canSpare) {
                        this.triggerVictoryBySpare();
                    } else if (this.enemy.isBoss && this.enemy.key === 'ignis' && this.ignisPhase === 3) {
                        // Boss Ignis moral climax spared
                        this.triggerIgnisPacifistYield();
                    } else {
                        playAudio('hit');
                        this.showActResult(`* You spared ${this.enemy.name}, but its name wasn't yellow yet...`);
                    }
                } else {
                    // FLEE
                    if (this.enemy.isBoss) {
                        playAudio('hit');
                        this.showActResult('* You cannot run from a Guardian of the Gate!');
                    } else {
                        this.triggerFlee();
                    }
                }
            }
        }

        /**
         * State: DEFEND
         * Cuts incoming damage on next turn by 50% and awards +10 DP immediately.
         */
        triggerDefend() {
            if (this.bulletEngine) {
                this.bulletEngine.setDefending(true);
                const dp = Math.min(100, this.bulletEngine.getDp() + 10);
                this.bulletEngine.setDp(dp);
                this.player.dp = dp;
            }
            playAudio('graze');
            this.showActResult('* You braced yourself against incoming attacks!\n* Defense increased by 50%! Gained +10 DP!');
        }

        updateDefend(input) {
            // Handled via showActResult
        }

        /**
         * Flee execution: heart sprouts running legs and dashes off-screen
         */
        triggerFlee() {
            this.state = 'FLEEING';
            this.fleeAnimation.active = true;
            this.fleeAnimation.x = 320;
            this.fleeAnimation.y = 445;
            this.fleeAnimation.timer = 0;
            playAudio('graze');
        }

        /**
         * State: ACT_RESULT
         * Advances to next phase after player confirms ACT result dialogue
         */
        updateActResult(input) {
            // If dialogue was fast-forwarded on this frame, require next press to advance
            if (this.dialogueFastForwarded) {
                this.dialogueFastForwarded = false;
                return;
            }

            const advancePressed = (input.confirm && !this.prevInput.confirm) ||
                                   (input.enter && !this.prevInput.enter);
            if (advancePressed) {
                if (typeof this.dialogueCallback === 'function') {
                    const cb = this.dialogueCallback;
                    this.dialogueCallback = null;
                    cb();
                    return;
                }

                if (this.enemy && this.enemy.hp <= 0) {
                    this.triggerVictoryBySlay();
                } else {
                    this.startEnemyTurn();
                }
            }
        }

        /**
         * State: SPELL_PACIFY_WIN
         * Player confirmed pacify spare dialogue
         */
        updateSpellPacifyWin(input) {
            const advancePressed = (input.confirm && !this.prevInput.confirm) ||
                                   (input.enter && !this.prevInput.enter);
            if (advancePressed) {
                this.triggerVictoryBySpare();
            }
        }

        /**
         * State: FLEEING
         * Soul heart dashes off-screen to the left
         */
        updateFleeing(dt) {
            const f = this.fleeAnimation;
            f.timer += dt;
            f.x -= 280 * dt;

            if (f.x < -30) {
                f.active = false;
                this.state = BATTLE_STATES.MENU_SELECT;
                if (typeof this.onComplete === 'function') {
                    const cb = this.onComplete;
                    this.onComplete = null;
                    cb({ result: 'fled', kills: 0, spares: 0 });
                }
            }
        }

        /**
         * Guardian Ignis Boss: Check & Trigger Phase Transitions
         */
        checkIgnisPhaseTransitions() {
            // Thresholds are proportional to max HP so they stay correct if the
            // boss HP is retuned. Phase 2 at ~66%, Phase 3 at ~40%.
            const maxHp = this.enemy.maxHp || 80;
            const phase2Hp = Math.ceil(maxHp * 0.66);
            const phase3Hp = Math.ceil(maxHp * 0.40);

            // Phase 1 -> Phase 2 (Soul shifts to Blue Gravity Mode).
            // Advances on damage dealt OR after a couple of turns so a
            // purely-pacifist player is never stuck in Phase 1 forever.
            if (this.ignisPhase === 1 && (this.enemy.hp <= phase2Hp || this.enemyTurnCount >= 2)) {
                this.ignisPhase = 2;
                if (this.bulletEngine) {
                    this.bulletEngine.setSoulMode('blue');
                    this.bulletEngine.triggerScreenShake(14, 6.0, 0);
                }
                playAudio('hit');
            }
            // Phase 2 -> Phase 3 (Hesitant Flames; Ignis becomes spareable).
            // Reached by sparing progress, by bringing his HP low, OR after
            // several turns — guarantees a pacifist run always reaches the
            // moral climax instead of looping Phase 2 indefinitely.
            else if (this.ignisPhase === 2 && (
                this.enemy.hp <= phase3Hp ||
                this.pacifistCount >= 3 ||
                this.enemyTurnCount >= 5
            )) {
                this.ignisPhase = 3;
                if (this.bulletEngine) {
                    this.bulletEngine.setSoulMode('red');
                }
                this.enemy.canSpare = true; // Can be spared in Phase 3
            }
        }

        /**
         * Starts the Enemy Turn
         */
        startEnemyTurn() {
            this.state = BATTLE_STATES.ENEMY_TURN;
            this.enemyTurnCount++;
            this.stateTimer = 0;

            // Pick monster dialogue bubble line
            let dialogueLine = '';
            if (this.enemy.key === 'ignis') {
                if (this.deathMemory.ignis > 0 && this.enemyTurnCount === 1) {
                    // Death Memory Meta-Dialogue!
                    dialogueLine = 'You return from the ashes... yet the flames hunger all the same!';
                } else if (this.ignisPhase === 1) {
                    dialogueLine = this.enemyTurnCount === 1
                        ? 'None shall pass the Hearth! Burn to cinders, intruder!'
                        : 'My flame has consumed armies! You will not extinguish my eternal watch!';
                } else if (this.ignisPhase === 2) {
                    dialogueLine = 'Crumble beneath the crushing weight of gravity and ash!';
                } else {
                    dialogueLine = 'Why... why do your eyes show no fear against this inferno?!';
                }
            } else if (this.enemy.canSpare) {
                dialogueLine = this.enemy.dialogues[this.enemy.dialogues.length - 1];
            } else {
                const idx = (this.enemyTurnCount - 1) % (this.enemy.dialogues.length - 1);
                dialogueLine = this.enemy.dialogues[idx];
            }

            this.setSpeechBubble(dialogueLine, 1.6);

            // Select attack pattern
            let pattern = this.enemy.pattern;
            if (this.enemy.key === 'ignis_overdrive') {
                const turnMod = (this.enemyTurnCount - 1) % 4;
                if (turnMod === 0) {
                    pattern = 'pattern_danmaku_spiral';
                } else if (turnMod === 1) {
                    pattern = 'pattern_danmaku_nova';
                } else if (turnMod === 2) {
                    pattern = 'pattern_danmaku_needles';
                } else {
                    pattern = 'pattern_ignis_overdrive';
                }
            } else if (this.enemy.key === 'ignis') {
                if (this.ignisPhase === 1) {
                    pattern = 'pattern_ignis_flame';
                } else if (this.ignisPhase === 2) {
                    pattern = 'pattern_ignis_gravity';
                } else {
                    pattern = 'pattern_ignis_hesitant';
                }
            }

            // Spawn dodging pattern in BulletEngine
            if (this.bulletEngine) {
                this.bulletEngine.spawnPattern(pattern, 1.0);
            }
        }

        /**
         * State: ENEMY_TURN
         * Dodging pattern active. BulletEngine handles physics.
         */
        updateEnemyTurn(rawInput, input, dt) {
            // Update BulletEngine dodging pattern
            if (this.bulletEngine) {
                this.bulletEngine.update(rawInput, dt);
                this.player.hp = this.bulletEngine.getHp();
                this.player.dp = this.bulletEngine.getDp();

                // Player died in battle
                if (this.player.hp <= 0) {
                    this.triggerGameOver();
                    return;
                }
            }
        }

        /**
         * Triggered when dodging pattern completes its duration
         */
        handleDodgingComplete() {
            if (this.state !== BATTLE_STATES.ENEMY_TURN) return;

            // Reset defending status
            if (this.bulletEngine) {
                this.bulletEngine.setDefending(false);
                this.bulletEngine.morphBox(60, 240, 520, 150, 0.3);
            }

            // Check Boss Phase Transitions
            if (this.enemy && this.enemy.isBoss && this.enemy.key === 'ignis') {
                this.checkIgnisPhaseTransitions();
            }

            // Select flavor text for next turn
            let flavor = '* The battle continues.';
            if (this.enemy && this.enemy.flavorTexts.length > 0) {
                const fIdx = (this.enemyTurnCount) % this.enemy.flavorTexts.length;
                flavor = this.enemy.flavorTexts[fIdx];
            }

            this.setDialogue(flavor, 'narrator');
            this.state = BATTLE_STATES.MENU_SELECT;
            this.isBubbleActive = false;
        }

        /**
         * Ignis yields peacefully in Phase 3
         */
        triggerIgnisPacifistYield() {
            playAudio('save');
            this.emitSparkles(320, 110, '#ffd700', 30);
            this.setSpeechBubble('...Go. Before I remember my oath.', 2.5);
            this.setDialogue('* You chose to spare Ignis.\n* Ignis slowly lowers his lantern...\n* "You have shown me what lies in the human soul."', 'narrator', () => {
                this.triggerVictoryBySpare();
            });
            this.state = 'ACT_RESULT';
        }

        /**
         * Victory by Slaying
         */
        triggerVictoryBySlay() {
            this.state = BATTLE_STATES.VICTORY;
            this.stateTimer = 0;
            this.enemy.isDead = true;
            this.player.kills++;
            playAudio('slash');
            stopBgm();

            this.setDialogue(
                `* YOU WON!\n* You earned ${this.enemy.exp} EXP and ${this.enemy.gold} Gold.`,
                'narrator'
            );
        }

        /**
         * Victory by Sparing (Peaceful sparkles)
         */
        triggerVictoryBySpare() {
            this.state = BATTLE_STATES.VICTORY;
            this.stateTimer = 0;
            this.player.spares++;
            playAudio('save');
            this.emitSparkles(320, 110, '#ffd700', 25);
            stopBgm();

            this.setDialogue(
                `* YOU WON!\n* You earned 0 EXP and ${this.enemy.gold} Gold.\n* ${this.enemy.name} was spared.`,
                'narrator'
            );
        }

        /**
         * State: VICTORY
         */
        updateVictory(input, dt) {
            const advancePressed = (input.confirm && !this.prevInput.confirm) ||
                                   (input.enter && !this.prevInput.enter);
            if (advancePressed) {
                if (typeof this.onComplete === 'function') {
                    const cb = this.onComplete;
                    this.onComplete = null;
                    const result = this.enemy.isDead ? 'won' : 'spared';
                    cb({
                        result,
                        monster: this.enemy.key,
                        kills: this.enemy.isDead ? 1 : 0,
                        spares: this.enemy.isDead ? 0 : 1,
                        exp: this.enemy.isDead ? this.enemy.exp : 0,
                        gold: this.enemy.gold,
                        hp: this.player.hp,
                        dp: this.player.dp,
                        inventory: [...this.player.inventory]
                    });
                }
            }
        }

        /**
         * Trigger Game Over (Heart Shatter)
         */
        triggerGameOver() {
            this.state = BATTLE_STATES.GAME_OVER;
            this.gameOverStep = 0;
            this.gameOverTimer = 0;
            stopBgm();
            playAudio('hit');

            if (this.bulletEngine) {
                this.bulletEngine.stopPattern();
                this.bulletEngine.clearBullets();
            }

            // Increment death memory for boss
            if (this.enemy && this.enemy.key === 'ignis') {
                this.deathMemory.ignis++;
            }
        }

        /**
         * State: GAME_OVER
         * Heart cracks and shatters with game over sound, retry prompt.
         */
        updateGameOver(input, dt) {
            this.gameOverTimer += dt;

            if (this.gameOverStep === 0 && this.gameOverTimer >= 0.5) {
                // Step 1: Heart cracks down the middle
                this.gameOverStep = 1;
                playAudio('hit');
            } else if (this.gameOverStep === 1 && this.gameOverTimer >= 1.2) {
                // Step 2: Heart shatters into 6 flying shards
                this.gameOverStep = 2;
                playAudio('hit');
                this.soulShards = [];
                for (let i = 0; i < 6; i++) {
                    const angle = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.4;
                    const speed = 120 + Math.random() * 80;
                    this.soulShards.push({
                        x: 320,
                        y: 240,
                        vx: Math.cos(angle) * speed,
                        vy: Math.sin(angle) * speed,
                        angle: 0,
                        rotSpeed: (Math.random() - 0.5) * 8
                    });
                }
            } else if (this.gameOverStep === 2 && this.gameOverTimer >= 2.2) {
                // Step 3: Typewriter determination text
                this.gameOverStep = 3;
                this.setDialogue(
                    `You cannot give up just yet...\n\n${this.player.name}! Stay determined!`,
                    'narrator'
                );
            }

            // Soul Shards movement runs continuously whenever shattered (step >= 2)
            if (this.gameOverStep >= 2) {
                for (let shard of this.soulShards) {
                    shard.x += shard.vx * dt;
                    shard.y += shard.vy * dt;
                    shard.vy += 120 * dt; // Shard gravity
                    shard.angle += shard.rotSpeed * dt;
                }
            }

            if (this.gameOverStep === 3) {
                // Retry prompt navigation [Left / Right]
                if (input.left && !this.prevInput.left) {
                    this.subIndex = 0; // RETRY
                    playAudio('graze');
                } else if (input.right && !this.prevInput.right) {
                    this.subIndex = 1; // QUIT
                    playAudio('graze');
                }

                if (input.confirm && !this.prevInput.confirm) {
                    if (this.subIndex === 0) {
                        // RETRY: restart encounter with death memory intact
                        playAudio('bell');
                        this.startBattle(this.enemy ? this.enemy.key : 'hopkins', {
                            name: this.player.name,
                            lv: this.player.lv,
                            hp: this.player.maxHp,
                            maxHp: this.player.maxHp,
                            dp: 0,
                            inventory: [...this.player.inventory],
                            kills: this.player.kills,
                            spares: this.player.spares
                        }, this.onComplete);
                    } else {
                        // QUIT
                        if (typeof this.onComplete === 'function') {
                            const cb = this.onComplete;
                            this.onComplete = null;
                            cb({ result: 'game_over' });
                        }
                    }
                }
            }
        }

        /**
         * Emit sparkling star particles
         */
        emitSparkles(x, y, color = '#ffd700', count = 12) {
            for (let i = 0; i < count; i++) {
                const angle = Math.random() * Math.PI * 2;
                const speed = 30 + Math.random() * 70;
                this.sparkles.push({
                    x,
                    y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    color,
                    life: 0.8 + Math.random() * 0.6,
                    maxLife: 1.4,
                    size: 3 + Math.floor(Math.random() * 3)
                });
            }
        }

        // =========================================================================
        // RENDERING
        // =========================================================================

        /**
         * Render Battle Scene onto 640x480 Canvas Context
         * @param {CanvasRenderingContext2D} ctx
         */
        render(ctx) {
            if (!ctx) return;

            // Clear screen
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, 640, 480);

            // Directional screen shake offset from BulletEngine
            let shakeX = 0;
            let shakeY = 0;
            if (this.bulletEngine && typeof this.bulletEngine.getShakeOffset === 'function') {
                const s = this.bulletEngine.getShakeOffset();
                shakeX = s.x || 0;
                shakeY = s.y || 0;
            }

            ctx.save();
            ctx.translate(shakeX, shakeY);

            // If Game Over, render dedicated game over screen
            if (this.state === BATTLE_STATES.GAME_OVER) {
                this.renderGameOver(ctx);
                ctx.restore();
                return;
            }

            // 1. Render Boss Health Bar (if enemy is a boss or specifically Ignis)
            if (this.enemy && (this.enemy.isBoss || this.enemy.key === 'ignis' || this.enemy.key === 'ignis_overdrive')) {
                this.renderBossBar(ctx);
            }

            // 2. Render Enemy Sprite & Visuals
            this.renderEnemy(ctx);

            // 3. Render Monster Comic Speech Bubble
            if (this.isBubbleActive && this.bubbleDisplayed) {
                this.renderSpeechBubble(ctx);
            }

            // 4. Render Battle Arena Box & Contents
            this.renderBattleBox(ctx);

            // 5. Render Stats Bar (HP, DP, Name, LV)
            this.renderStatsBar(ctx);

            // 6. Render Bottom Action Buttons
            this.renderMenuButtons(ctx);

            // 7. Render Floating Popups & Slashes
            this.renderEffects(ctx);

            // 8. Screen Flash Overlay
            if (this.flashAlpha > 0) {
                ctx.fillStyle = `rgba(255, 255, 255, ${this.flashAlpha})`;
                ctx.fillRect(0, 0, 640, 480);
            }

            ctx.restore();
        }

        /**
         * Render Luxurious Boss Health Bar & Title Banner
         * @param {CanvasRenderingContext2D} ctx
         */
        renderBossBar(ctx) {
            if (!this.enemy) return;

            const enemy = this.enemy;
            const barW = 380;
            const barH = 12;
            const barX = (640 - barW) / 2; // 130
            const barY = 22;

            ctx.save();

            // 1. Header: Boss Title & Phase Crest
            let phaseTitle = 'PHASE I • SACRED FLAME';
            if (enemy.key === 'ignis_overdrive') {
                phaseTitle = 'DANMAKU OVERDRIVE TRIAL';
            } else if (this.ignisPhase === 2) {
                phaseTitle = 'PHASE II • GRAVITY DOMAIN';
            } else if (this.ignisPhase === 3) {
                phaseTitle = enemy.canSpare ? 'PHASE III • SOUL HARMONY' : 'PHASE III • MORAL CLIMAX';
            }

            // Outer Gilded Crest Text
            ctx.font = 'bold 11px "Courier New", Courier, monospace';
            ctx.textAlign = 'left';
            ctx.fillStyle = '#ffd700';
            ctx.fillText(`✦ ${enemy.name.toUpperCase()} ✦`, barX, barY - 7);

            ctx.textAlign = 'right';
            ctx.fillStyle = this.ignisPhase === 2 ? '#00e5ff' : (this.ignisPhase === 3 ? '#ffeaa7' : '#ff7675');
            ctx.fillText(phaseTitle, barX + barW, barY - 7);

            // 2. Bar Base Frame (Deep Obsidian Base)
            ctx.fillStyle = 'rgba(20, 8, 14, 0.9)';
            ctx.fillRect(barX, barY, barW, barH);

            const hpMax = enemy.maxHp || 100;
            const hpCur = Math.max(0, Math.min(hpMax, enemy.hp));
            const hpPct = hpCur / hpMax;

            // Ghost damage lag bar
            if (this.bossGhostHp !== undefined && this.bossGhostHp > hpCur) {
                const ghostPct = Math.min(1, this.bossGhostHp / hpMax);
                ctx.fillStyle = 'rgba(255, 200, 100, 0.7)';
                ctx.fillRect(barX, barY, barW * ghostPct, barH);
            }

            // Main Fiery HP Gradient Fill
            if (hpPct > 0) {
                if (ctx.createLinearGradient) {
                    const fillGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
                    fillGrad.addColorStop(0, '#e74c3c'); // Crimson
                    fillGrad.addColorStop(0.5, '#f39c12'); // Amber
                    fillGrad.addColorStop(1, '#f1c40f'); // Gold
                    ctx.fillStyle = fillGrad;
                } else {
                    ctx.fillStyle = '#e74c3c';
                }
                ctx.fillRect(barX, barY, barW * hpPct, barH);

                // Fine retro vertical hatching
                ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
                for (let x = barX + 4; x < barX + barW * hpPct; x += 6) {
                    ctx.fillRect(x, barY, 1, barH);
                }
            }

            // 3. Ornate Metallic Gold Frame & End Brackets
            ctx.strokeStyle = '#ffd700';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(barX, barY, barW, barH);

            // Inner trim
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.lineWidth = 1;
            ctx.strokeRect(barX + 1, barY + 1, barW - 2, barH - 2);

            // Corner decorative brass notches
            ctx.fillStyle = '#ffd700';
            ctx.fillRect(barX - 2, barY - 2, 4, 4);
            ctx.fillRect(barX + barW - 2, barY - 2, 4, 4);
            ctx.fillRect(barX - 2, barY + barH - 2, 4, 4);
            ctx.fillRect(barX + barW - 2, barY + barH - 2, 4, 4);

            // Numeric HP text (subtle pill below bar on right)
            ctx.font = 'bold 9px monospace';
            ctx.textAlign = 'right';
            ctx.fillStyle = '#dcdde1';
            ctx.fillText(`${Math.ceil(hpCur)} / ${hpMax}`, barX + barW, barY + barH + 10);

            ctx.restore();
        }

        /**
         * Render Enemy Sprite
         */
        renderEnemy(ctx) {
            if (!this.enemy) return;

            const enemy = this.enemy;
            const cx = 320;
            const cy = 110;

            // Idle floating animation
            const hover = Math.sin(this.stateTimer * 3.0) * 4;

            ctx.save();
            ctx.translate(cx, cy + hover);

            // Enemy Dissolve on death
            if (enemy.isDead) {
                ctx.globalAlpha = Math.max(0, 1.0 - (this.stateTimer * 0.8));
            }

            // Draw Sprite
            const spriteImg = getSpriteImage(enemy.sprite);
            const w = enemy.spriteWidth * 3; // Upscale 3x
            const h = enemy.spriteHeight * 3;

            // Ignis Blazing Boss Presence & Dynamic Flame Aura
            if (enemy.key === 'ignis' || enemy.key === 'ignis_overdrive') {
                this.renderIgnisAura(ctx, w, h);
            }

            if (spriteImg) {
                // Draw first frame of sprite
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(
                    spriteImg,
                    0, 0, enemy.spriteWidth, enemy.spriteHeight,
                    -w / 2, -h / 2, w, h
                );
            } else {
                // Procedural fallback
                this.renderProceduralEnemy(ctx, enemy, w, h);
            }

            // Dapper Hat for Phantasma
            if (enemy.key === 'phantasma' && enemy.hasDapperHat) {
                this.renderDapperHat(ctx, 0, -h / 2);
            }

            // Compliment Cheek Blush for Hopkins
            if (enemy.key === 'hopkins' && enemy.complimentCount > 0) {
                ctx.fillStyle = 'rgba(255, 80, 120, 0.7)';
                ctx.beginPath();
                ctx.arc(-w * 0.25, 2, 6, 0, Math.PI * 2);
                ctx.arc(w * 0.25, 2, 6, 0, Math.PI * 2);
                ctx.fill();
            }

            // Golden Starlight Halo when Spared / Yellow Name
            if (enemy.canSpare) {
                const starAngle = this.stateTimer * 2.2;
                ctx.strokeStyle = '#ffff00';
                ctx.lineWidth = 2;
                ctx.strokeRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8);

                // Rotating starlight sparkles
                for (let s = 0; s < 4; s++) {
                    const sa = starAngle + (Math.PI * 2 * s) / 4;
                    const sx = Math.cos(sa) * (w * 0.65);
                    const sy = Math.sin(sa) * (h * 0.65);
                    ctx.fillStyle = '#ffff55';
                    ctx.fillRect(sx - 2, sy - 2, 4, 4);
                }
            }

            ctx.restore();
        }

        /**
         * Render Ignis Dynamic Blazing Boss Aura, Floating Embers, and Lantern Glow
         */
        renderIgnisAura(ctx, w, h) {
            const isPhase2 = (this.ignisPhase === 2);
            const isPhase3 = (this.ignisPhase === 3);
            const isPacifist = (isPhase3 && this.enemy && this.enemy.canSpare);

            // 1. Ambient Radial Fire Aura
            if (ctx.createRadialGradient) {
                const pulse = 0.88 + Math.sin(this.stateTimer * 4.0) * 0.12;
                const auraR = 98 * pulse;
                const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, auraR);

                if (isPhase2) {
                    // Gravity Domain: Fierce Violet & Cyan Flame
                    aura.addColorStop(0, 'rgba(155, 89, 182, 0.60)');
                    aura.addColorStop(0.5, 'rgba(0, 229, 255, 0.28)');
                    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
                } else if (isPacifist) {
                    // Starlight Harmony: Golden Serenity
                    aura.addColorStop(0, 'rgba(255, 235, 59, 0.55)');
                    aura.addColorStop(0.6, 'rgba(255, 180, 50, 0.20)');
                    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
                } else {
                    // Blazing Inferno: Fiery Crimson & Blazing Orange
                    aura.addColorStop(0, 'rgba(255, 60, 10, 0.68)');
                    aura.addColorStop(0.45, 'rgba(255, 140, 10, 0.35)');
                    aura.addColorStop(0.8, 'rgba(200, 30, 0, 0.12)');
                    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
                }

                ctx.fillStyle = aura;
                ctx.beginPath();
                ctx.arc(0, 0, auraR, 0, Math.PI * 2);
                ctx.fill();
            }

            // 2. Floating Embers drifting upward behind Ignis
            if (this.bossEmbers && this.bossEmbers.length > 0) {
                for (let i = 0; i < this.bossEmbers.length; i++) {
                    const e = this.bossEmbers[i];
                    const alpha = Math.max(0, e.life / e.maxLife);
                    ctx.fillStyle = isPhase2 ? `rgba(0, 229, 255, ${alpha})` : (isPacifist ? `rgba(255, 235, 59, ${alpha})` : `rgba(255, 120, 20, ${alpha})`);
                    ctx.fillRect(e.x - e.size / 2, e.y - e.size / 2, e.size, e.size);
                }
            }

            // 3. Sacred Lantern Warm Glow (Right hand area)
            const lanX = w * 0.3;
            const lanY = -h * 0.15;
            if (ctx.createRadialGradient) {
                const lanGlow = ctx.createRadialGradient(lanX, lanY, 2, lanX, lanY, 32);
                lanGlow.addColorStop(0, 'rgba(255, 235, 59, 0.7)');
                lanGlow.addColorStop(0.5, 'rgba(255, 140, 0, 0.25)');
                lanGlow.addColorStop(1, 'rgba(255, 100, 0, 0)');
                ctx.fillStyle = lanGlow;
                ctx.beginPath();
                ctx.arc(lanX, lanY, 32, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        /**
         * Procedural Enemy Rendering Fallback
         */
        renderProceduralEnemy(ctx, enemy, w, h) {
            if (enemy.key === 'hopkins') {
                ctx.fillStyle = '#4e9a06';
                ctx.fillRect(-w / 2, -h / 2, w, h);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(-w * 0.35, -h * 0.35, w * 0.25, h * 0.25);
                ctx.fillRect(w * 0.1, -h * 0.35, w * 0.25, h * 0.25);
            } else if (enemy.key === 'phantasma') {
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(0, -h * 0.15, w * 0.4, Math.PI, 0);
                ctx.rect(-w * 0.4, -h * 0.15, w * 0.8, h * 0.5);
                ctx.fill();
                ctx.fillStyle = '#111111';
                ctx.fillRect(-w * 0.2, -h * 0.15, 6, 12);
                ctx.fillRect(w * 0.1, -h * 0.15, 6, 12);
            } else if (enemy.key === 'wisp') {
                // Soft glowing orb
                ctx.fillStyle = '#dff2ff';
                ctx.beginPath();
                ctx.arc(0, 0, w * 0.42, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(-w * 0.12, -w * 0.12, w * 0.16, 0, Math.PI * 2);
                ctx.fill();
            } else {
                // Guardian Ignis
                ctx.fillStyle = '#8c1928';
                ctx.fillRect(-w / 2, -h / 2, w, h);
                ctx.fillStyle = '#ffd700';
                ctx.fillRect(w * 0.3, -h * 0.2, 16, 28); // Lantern
                ctx.fillStyle = '#ff5a00';
                ctx.fillRect(w * 0.33, -h * 0.25, 10, 14); // Flame
            }
        }

        /**
         * Render Phantasma Dapper Hat
         */
        renderDapperHat(ctx, x, y) {
            ctx.fillStyle = '#111111';
            ctx.fillRect(x - 14, y - 22, 28, 18); // Top hat cylinder
            ctx.fillRect(x - 22, y - 4, 44, 4);   // Hat brim
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x - 14, y - 8, 28, 4);   // White ribbon band
        }

        /**
         * Render Monster Comic Speech Bubble
         */
        renderSpeechBubble(ctx) {
            const bx = 380;
            const by = 46;
            const bw = 220;
            const lineH = 18;

            const lines = this.bubbleDisplayed.split('\n');
            const bh = Math.max(76, 24 + lines.length * lineH);

            ctx.save();
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 3;

            // Rounded rectangle bubble
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
                ctx.roundRect(bx, by, bw, bh, 8);
            } else {
                ctx.rect(bx, by, bw, bh);
            }
            ctx.fill();
            ctx.stroke();

            // Bubble tail pointing left towards monster
            ctx.beginPath();
            ctx.moveTo(bx, by + 28);
            ctx.lineTo(bx - 16, by + 36);
            ctx.lineTo(bx, by + 44);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Clip text inside bubble
            if (typeof ctx.rect === 'function' && typeof ctx.clip === 'function') {
                ctx.beginPath();
                ctx.rect(bx + 4, by + 4, bw - 8, bh - 8);
                ctx.clip();
            }

            // Dialogue text inside bubble
            ctx.fillStyle = '#000000';
            ctx.font = 'bold 13px monospace';
            ctx.textAlign = 'left';

            lines.forEach((l, idx) => {
                ctx.fillText(l, bx + 12, by + 22 + idx * lineH);
            });

            ctx.restore();
        }

        /**
         * Render Battle Box & Active Content
         */
        renderBattleBox(ctx) {
            if (this.state === BATTLE_STATES.ENEMY_TURN && this.bulletEngine) {
                // In Enemy Turn, let BulletEngine draw the morphed arena box, bullets, and soul
                this.bulletEngine.render(ctx);
                return;
            }

            // Default Menu Box (60, 240, 520, 150)
            const bx = 60;
            const by = 240;
            const bw = 520;
            const bh = 150;

            // Deep obsidian gradient base
            if (ctx.createRadialGradient) {
                const bgGrad = ctx.createRadialGradient(
                    bx + bw / 2, by + bh / 2, 20,
                    bx + bw / 2, by + bh / 2, 300
                );
                bgGrad.addColorStop(0, '#120c1c');
                bgGrad.addColorStop(1, '#06030c');
                ctx.fillStyle = bgGrad;
            } else {
                ctx.fillStyle = '#06030c';
            }
            ctx.fillRect(bx, by, bw, bh);

            // Outer gold accent glow
            ctx.strokeStyle = 'rgba(255, 215, 0, 0.20)';
            ctx.lineWidth = 8;
            ctx.strokeRect(bx - 2, by - 2, bw + 4, bh + 4);

            // Main beveled border
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 4;
            ctx.strokeRect(bx + 2, by + 2, bw - 4, bh - 4);

            // Inner gold trim
            ctx.strokeStyle = 'rgba(255, 215, 0, 0.40)';
            ctx.lineWidth = 1;
            ctx.strokeRect(bx + 5, by + 5, bw - 10, bh - 10);

            // 4 Corner ruby mounts
            const cornerSize = 7;
            const corners = [
                [bx, by],
                [bx + bw - cornerSize, by],
                [bx, by + bh - cornerSize],
                [bx + bw - cornerSize, by + bh - cornerSize]
            ];
            corners.forEach(([cxPos, cyPos]) => {
                ctx.fillStyle = '#b33939';
                ctx.fillRect(cxPos, cyPos, cornerSize, cornerSize);
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 1;
                ctx.strokeRect(cxPos, cyPos, cornerSize, cornerSize);
            });

            // Box Interior Content by State
            switch (this.state) {
                case BATTLE_STATES.ENCOUNTER_INTRO:
                    this.renderIntroHeart(ctx);
                    break;
                case BATTLE_STATES.PLAYER_ATTACK:
                    this.renderAttackGauge(ctx);
                    break;
                case BATTLE_STATES.ACT_SELECT:
                    this.renderActMenu(ctx, bx, by);
                    break;
                case BATTLE_STATES.DP_SPELLS:
                    this.renderDpSpellsMenu(ctx, bx, by);
                    break;
                case BATTLE_STATES.ITEM_SELECT:
                    this.renderItemMenu(ctx, bx, by);
                    break;
                case BATTLE_STATES.MERCY_SELECT:
                    this.renderMercyMenu(ctx, bx, by);
                    break;
                default:
                    this.renderDialogueText(ctx, bx, by);
                    break;
            }
        }

        /**
         * Render Soul leaping into arena during ENCOUNTER_INTRO
         */
        renderIntroHeart(ctx) {
            this.renderSoulHeart(ctx, this.introSoulPos.x, this.introSoulPos.y, 'red');
        }

        /**
         * Render Typewriter Dialogue Text inside Menu Box
         */
        renderDialogueText(ctx, bx, by) {
            const padX = 24;
            const padY = 32;
            const lineH = 26;
            const bw = 520;
            const bh = 150;

            ctx.save();
            if (typeof ctx.rect === 'function' && typeof ctx.clip === 'function') {
                ctx.beginPath();
                ctx.rect(bx + 4, by + 4, bw - 8, bh - 8);
                ctx.clip();
            }

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 18px "Courier New", Courier, monospace';
            ctx.textAlign = 'left';

            const lines = this.dialogueDisplayed.split('\n');
            lines.forEach((line, idx) => {
                ctx.fillText(line, bx + padX, by + padY + idx * lineH);
            });

            ctx.restore();
        }

        /**
         * Render Timing Reticle Strike Minigame Gauge
         */
        renderAttackGauge(ctx) {
            const gauge = this.attackGauge;

            // Gauge background & border
            ctx.fillStyle = '#000000';
            ctx.fillRect(gauge.x, gauge.y, gauge.width, gauge.height);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.strokeRect(gauge.x, gauge.y, gauge.width, gauge.height);

            // Target strike zone (Randomized yellow target zone)
            const targetX = gauge.targetX || (gauge.x + gauge.width / 2);
            const yellowHalfWidth = 14;

            // Translucent yellow fill
            ctx.fillStyle = 'rgba(255, 235, 59, 0.40)';
            ctx.fillRect(targetX - yellowHalfWidth, gauge.y + 2, yellowHalfWidth * 2, gauge.height - 4);

            // Fine vertical hatching inside the yellow zone (authentic retro bar look)
            ctx.fillStyle = 'rgba(255, 235, 59, 0.25)';
            for (let hx = targetX - yellowHalfWidth + 2; hx < targetX + yellowHalfWidth; hx += 4) {
                ctx.fillRect(hx, gauge.y + 2, 2, gauge.height - 4);
            }

            // Bright yellow sweet-spot center line
            ctx.strokeStyle = '#ffeb3b';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(targetX, gauge.y);
            ctx.lineTo(targetX, gauge.y + gauge.height);
            ctx.stroke();

            // Sweeping Reticle Bar (white during loop, gold on crit/yellow hit)
            ctx.fillStyle = gauge.isCritical ? '#ffeb3b' : '#ffffff';
            ctx.fillRect(gauge.reticleX - 2, gauge.y - 4, 4, gauge.height + 8);
        }

        /**
         * Render ACT Menu
         */
        renderActMenu(ctx, bx, by) {
            const acts = this.getAvailableActs();
            ctx.font = 'bold 20px "Courier New", Courier, monospace';
            ctx.textAlign = 'left';

            acts.forEach((act, idx) => {
                const isSelected = (idx === this.subIndex);
                const col = idx % 2;
                const row = Math.floor(idx / 2);
                const x = bx + 50 + col * 240;
                const y = by + 40 + row * 34;

                if (isSelected) {
                    this.renderSoulHeart(ctx, x - 26, y - 6, 'red');
                    ctx.fillStyle = '#ffeb3b';
                } else {
                    ctx.fillStyle = '#ffffff';
                }

                ctx.fillText(`* ${act.name}`, x, y);
            });
        }

        /**
         * Render DP Spells Menu
         */
        renderDpSpellsMenu(ctx, bx, by) {
            const spells = DP_SPELLS_DATA;
            const curDp = this.bulletEngine ? this.bulletEngine.getDp() : this.player.dp;

            ctx.save();
            if (typeof ctx.rect === 'function' && typeof ctx.clip === 'function') {
                ctx.beginPath();
                ctx.rect(bx + 4, by + 4, 520 - 8, 150 - 8);
                ctx.clip();
            }

            ctx.font = 'bold 15px "Courier New", Courier, monospace';
            ctx.textAlign = 'left';

            spells.forEach((sp, idx) => {
                const isSelected = (idx === this.subIndex);
                const y = by + 34 + idx * 28;
                const canAfford = (curDp >= sp.cost);

                if (isSelected) {
                    this.renderSoulHeart(ctx, bx + 24, y - 5, 'red');
                    ctx.fillStyle = canAfford ? '#ffeb3b' : '#ff6666';
                } else {
                    ctx.fillStyle = canAfford ? '#ffffff' : '#666666';
                }

                ctx.fillText(`* ${sp.desc}`, bx + 48, y);
            });

            // [Back] option
            const isBackSelected = (this.subIndex === spells.length);
            const backY = by + 34 + spells.length * 28;
            if (isBackSelected) {
                this.renderSoulHeart(ctx, bx + 24, backY - 5, 'red');
                ctx.fillStyle = '#ffeb3b';
            } else {
                ctx.fillStyle = '#888888';
            }
            ctx.fillText('* [Back to Actions]', bx + 48, backY);

            ctx.restore();
        }

        /**
         * Render Item Inventory Menu
         */
        renderItemMenu(ctx, bx, by) {
            const items = this.player.inventory;
            ctx.font = 'bold 20px "Courier New", Courier, monospace';
            ctx.textAlign = 'left';

            if (items.length === 0) {
                ctx.fillStyle = '#888888';
                ctx.fillText('* (No items in inventory)', bx + 40, by + 40);
                return;
            }

            items.forEach((item, idx) => {
                const isSelected = (idx === this.subIndex);
                const col = idx % 2;
                const row = Math.floor(idx / 2);
                const x = bx + 50 + col * 240;
                const y = by + 40 + row * 34;

                if (isSelected) {
                    this.renderSoulHeart(ctx, x - 26, y - 6, 'red');
                    ctx.fillStyle = '#ffeb3b';
                } else {
                    ctx.fillStyle = '#ffffff';
                }

                ctx.fillText(`* ${item}`, x, y);
            });
        }

        /**
         * Render Mercy Menu (Spare / Flee)
         */
        renderMercyMenu(ctx, bx, by) {
            const options = [
                { id: 'spare', label: 'Spare', yellow: Boolean(this.enemy && this.enemy.canSpare) },
                { id: 'flee', label: 'Flee', yellow: false }
            ];

            ctx.font = 'bold 20px "Courier New", Courier, monospace';
            ctx.textAlign = 'left';

            options.forEach((opt, idx) => {
                const isSelected = (idx === this.subIndex);
                const y = by + 40 + idx * 36;

                if (isSelected) {
                    this.renderSoulHeart(ctx, bx + 24, y - 6, 'red');
                }

                if (opt.yellow) {
                    ctx.fillStyle = '#ffff00'; // Glowing yellow spare name
                } else if (isSelected) {
                    ctx.fillStyle = '#ffeb3b';
                } else {
                    ctx.fillStyle = '#ffffff';
                }

                ctx.fillText(`* ${opt.label}`, bx + 50, y);
            });
        }

        /**
         * Render Player Stats Bar (Name, LV, HP, DP)
         */
        renderStatsBar(ctx) {
            const sy = 414;
            ctx.font = 'bold 15px "Courier New", Courier, monospace';
            ctx.textAlign = 'left';

            // Name & LV
            ctx.fillStyle = '#ffd700';
            ctx.fillText(`${this.player.name}   LV ${this.player.lv}`, 60, sy);

            // HP Bar
            const hpX = 240;
            const hpW = 100;
            const hpCur = this.bulletEngine ? this.bulletEngine.getHp() : this.player.hp;
            const hpMax = this.player.maxHp;
            const hpPct = Math.max(0, Math.min(1, hpCur / (hpMax || 1)));

            ctx.fillStyle = '#ffeb3b';
            ctx.fillText('HP', hpX, sy);

            // HP bar frame & background
            ctx.fillStyle = '#6a0a0a';
            ctx.fillRect(hpX + 28, sy - 14, hpW + 4, 16);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.lineWidth = 1;
            ctx.strokeRect(hpX + 28, sy - 14, hpW + 4, 16);

            // Vibrant yellow HP fill
            if (hpPct > 0) {
                ctx.fillStyle = '#ffea00';
                ctx.fillRect(hpX + 30, sy - 12, hpW * hpPct, 12);
            }

            ctx.fillStyle = '#ffffff';
            ctx.fillText(`${hpCur} / ${hpMax}`, hpX + hpW + 40, sy);

            // DP Tension Bar
            const dpX = 470;
            const dpW = 60;
            const dpCur = this.bulletEngine ? this.bulletEngine.getDp() : this.player.dp;
            const dpPct = Math.max(0, Math.min(1, dpCur / 100));

            ctx.fillStyle = '#00ffff';
            ctx.fillText('DP', dpX, sy);

            // DP bar frame & background
            ctx.fillStyle = '#102230';
            ctx.fillRect(dpX + 28, sy - 14, dpW + 4, 16);
            ctx.strokeStyle = 'rgba(0, 229, 255, 0.4)';
            ctx.lineWidth = 1;
            ctx.strokeRect(dpX + 28, sy - 14, dpW + 4, 16);

            // Neon cyan DP fill
            if (dpPct > 0) {
                ctx.fillStyle = '#00e5ff';
                ctx.fillRect(dpX + 30, sy - 12, dpW * dpPct, 12);
            }

            ctx.fillStyle = '#ffffff';
            ctx.fillText(`${Math.floor(dpCur)}%`, dpX + dpW + 36, sy);
        }

        /**
         * Render Bottom Action Buttons [FIGHT] [ACT] [ITEM] [MERCY] [DEFEND]
         */
        renderMenuButtons(ctx) {
            const btnW = 104;
            const btnH = 38;
            const startX = 40;
            const gap = 12;
            const y = 432;

            ctx.font = 'bold 16px "Courier New", Courier, monospace';
            ctx.textAlign = 'center';

            MENU_BUTTONS.forEach((btn, idx) => {
                const bx = startX + idx * (btnW + gap);
                const isSelected = (idx === this.selectedButton && this.state === BATTLE_STATES.MENU_SELECT);

                // Button base (deep obsidian)
                ctx.fillStyle = isSelected ? 'rgba(35, 18, 10, 0.95)' : 'rgba(12, 8, 18, 0.9)';
                ctx.fillRect(bx, y, btnW, btnH);

                // Button border (gilded glow on selection)
                if (isSelected) {
                    ctx.strokeStyle = '#ffd700';
                    ctx.lineWidth = 2.5;
                    ctx.strokeRect(bx, y, btnW, btnH);
                    ctx.strokeStyle = 'rgba(255, 140, 0, 0.5)';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(bx - 2, y - 2, btnW + 4, btnH + 4);
                } else {
                    ctx.strokeStyle = '#8a4820';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(bx, y, btnW, btnH);
                }

                ctx.fillStyle = isSelected ? '#ffd700' : '#e76f51';
                ctx.fillText(btn.label, bx + btnW / 2 + 8, y + 24);

                if (isSelected) {
                    this.renderSoulHeart(ctx, bx + 12, y + 11, 'red');
                }
            });

            // Running flee animation
            if (this.state === 'FLEEING' && this.fleeAnimation.active) {
                this.renderFleeingHeart(ctx);
            }
        }

        /**
         * Render Soul Heart Icon
         */
        renderSoulHeart(ctx, x, y, mode = 'red') {
            const color = (mode === 'blue') ? '#0066ff' : '#ff0000';
            ctx.fillStyle = color;
            ctx.fillRect(x + 2, y + 3, 5, 5);
            ctx.fillRect(x + 9, y + 3, 5, 5);
            ctx.fillRect(x + 1, y + 5, 14, 4);
            ctx.fillRect(x + 3, y + 9, 10, 3);
            ctx.fillRect(x + 5, y + 12, 6, 2);
            ctx.fillRect(x + 7, y + 14, 2, 1);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x + 7, y + 6, 2, 2);
        }

        /**
         * Render Fleeing Soul Heart with animated legs (strictly read-only)
         */
        renderFleeingHeart(ctx) {
            const f = this.fleeAnimation;
            this.renderSoulHeart(ctx, f.x, f.y, 'red');

            // Running legs
            const leg = Math.sin(f.timer * 22) * 5;
            ctx.fillStyle = '#ff0000';
            ctx.fillRect(f.x + 3, f.y + 15, 3, 6 + leg);
            ctx.fillRect(f.x + 10, f.y + 15, 3, 6 - leg);
        }

        /**
         * Render Visual Effects (Slash line, Popups, Sparkles)
         */
        renderEffects(ctx) {
            // Slash Animation
            if (this.slashEffect.active) {
                this.slashEffect.timer += 0.016;
                const p = this.slashEffect.timer / this.slashEffect.duration;
                if (p < 1.0) {
                    ctx.save();
                    ctx.strokeStyle = this.slashEffect.isCritical ? '#ffff00' : '#ffffff';
                    ctx.lineWidth = this.slashEffect.isCritical ? 8 : 4;
                    ctx.beginPath();
                    const cx = 320;
                    const cy = 110;
                    ctx.moveTo(cx - 70 + p * 140, cy - 60 + p * 120);
                    ctx.lineTo(cx - 100 + p * 140, cy - 90 + p * 120);
                    ctx.stroke();
                    ctx.restore();
                } else {
                    this.slashEffect.active = false;
                }
            }

            // Damage Popups
            this.damagePopups.forEach(pop => {
                ctx.save();
                ctx.globalAlpha = pop.alpha;
                ctx.fillStyle = pop.color;
                ctx.font = 'bold 24px "Courier New", Courier, monospace';
                ctx.textAlign = 'center';
                ctx.fillText(pop.text, pop.x, pop.y);
                ctx.restore();
            });

            // Sparkles
            this.sparkles.forEach(sp => {
                ctx.fillStyle = sp.color;
                ctx.fillRect(sp.x, sp.y, sp.size, sp.size);
            });
        }

        /**
         * Dedicated Game Over Screen (Heart Shatter & Retry Prompt)
         */
        renderGameOver(ctx) {
            // Step 0: Frozen heart in darkness
            if (this.gameOverStep === 0) {
                this.renderSoulHeart(ctx, 312, 232, 'red');
            }
            // Step 1: Cracked Heart
            else if (this.gameOverStep === 1) {
                this.renderSoulHeart(ctx, 312, 232, 'red');
                ctx.strokeStyle = '#000000';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(320, 234);
                ctx.lineTo(318, 240);
                ctx.lineTo(322, 244);
                ctx.lineTo(319, 248);
                ctx.stroke();
            }
            // Step 2 & 3: Flying Shards & Text Prompt
            else {
                ctx.fillStyle = '#ff0000';
                this.soulShards.forEach(sh => {
                    ctx.save();
                    ctx.translate(sh.x, sh.y);
                    ctx.rotate(sh.angle);
                    ctx.fillRect(-3, -3, 6, 6);
                    ctx.restore();
                });

                if (this.gameOverStep === 3) {
                    ctx.fillStyle = '#ffffff';
                    ctx.font = 'bold 20px "Courier New", Courier, monospace';
                    ctx.textAlign = 'center';

                    const lines = this.dialogueDisplayed.split('\n');
                    lines.forEach((l, idx) => {
                        ctx.fillText(l, 320, 160 + idx * 30);
                    });

                    // Retry Prompt
                    const ry = 360;
                    ctx.font = 'bold 22px "Courier New", Courier, monospace';

                    const isRetry = (this.subIndex === 0);
                    ctx.fillStyle = isRetry ? '#ffeb3b' : '#888888';
                    ctx.fillText('[ RETRY ]', 240, ry);
                    if (isRetry) {
                        this.renderSoulHeart(ctx, 160, ry - 14, 'red');
                    }

                    const isQuit = (this.subIndex === 1);
                    ctx.fillStyle = isQuit ? '#ffeb3b' : '#888888';
                    ctx.fillText('[ QUIT ]', 400, ry);
                    if (isQuit) {
                        this.renderSoulHeart(ctx, 330, ry - 14, 'red');
                    }
                }
            }
        }

        // Getters and helper status queries
        getState() { return this.state; }
        setState(st) { this.state = st; }
        getEnemy() { return this.enemy; }
        getPlayerStats() { return { ...this.player }; }
        getBulletEngine() { return this.bulletEngine; }
        reset() {
            this.state = BATTLE_STATES.MENU_SELECT;
            this.enemy = null;
            this.selectedButton = 0;
            this.subIndex = 0;
        }
    }

    // Attach singleton instance and class constructor to root
    const battleInstance = new BattleEngine();
    battleInstance.BattleEngine = BattleEngine;
    root.BattleEngine = battleInstance;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { BattleEngine, battleEngine: battleInstance };
    }
})(typeof window !== 'undefined' ? window : globalThis);
