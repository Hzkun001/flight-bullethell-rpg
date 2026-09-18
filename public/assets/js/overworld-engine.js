/**
 * Overworld Exploration Engine & Puzzle System
 * Undertale-style top-down 2D RPG exploration engine running on a fixed 60 FPS timestep.
 * Features 4 distinct rooms in "The Sunken Ruins", wall collision physics, 4-way walking animations,
 * inspectable Delta Rune pillars, 3-plate color switch puzzle, visible wandering monsters,
 * interactive spinning golden SAVE Star with backend FlightPHP save wiring, and moral route tracking.
 */
(function(root) {
    'use strict';

    /**
     * Fixed physics timestep constant (60 Hz)
     */
    const FIXED_DT = 1 / 60;

    /**
     * Overworld State Enum
     */
    const OVERWORLD_STATES = {
        EXPLORING: 'EXPLORING',
        DIALOGUE: 'DIALOGUE',
        SAVE_PROMPT: 'SAVE_PROMPT',
        MENU: 'MENU',
        TRANSITION: 'TRANSITION'
    };

    /**
     * Audio playback helpers
     */
    function playAudioChime(chime) {
        try {
            const synth = (typeof window !== 'undefined' && window.AudioSynth) ||
                          (typeof root !== 'undefined' && root.AudioSynth);
            if (synth && typeof synth.playChime === 'function') {
                synth.playChime(chime);
            }
        } catch (_) {}
    }

    function playAudioBleep(speaker) {
        try {
            const synth = (typeof window !== 'undefined' && window.AudioSynth) ||
                          (typeof root !== 'undefined' && root.AudioSynth);
            if (synth && typeof synth.playBleep === 'function') {
                synth.playBleep(speaker);
            }
        } catch (_) {}
    }

    function startAudioBgm(theme) {
        try {
            const synth = (typeof window !== 'undefined' && window.AudioSynth) ||
                          (typeof root !== 'undefined' && root.AudioSynth);
            if (synth && typeof synth.startBgm === 'function') {
                synth.startBgm(theme);
            }
        } catch (_) {}
    }

    function stopAudioBgm() {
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
     * Axis-Aligned Bounding Box (AABB) intersection check
     */
    function aabbIntersect(r1, r2) {
        return (
            r1.x < r2.x + r2.width &&
            r1.x + r1.width > r2.x &&
            r1.y < r2.y + r2.height &&
            r1.y + r1.height > r2.y
        );
    }

    /**
     * Distance between two points
     */
    function distance(x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        return Math.sqrt(dx * dx + dy * dy);
    }

    /**
     * Format seconds into MM:SS
     */
    function formatTime(seconds) {
        const s = Math.max(0, Math.floor(seconds || 0));
        const mins = Math.floor(s / 60);
        const secs = s % 60;
        return (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
    }

    /**
     * Overworld Engine Class
     */
    class OverworldEngine {
        constructor() {
            this.state = OVERWORLD_STATES.EXPLORING;
            this.playtimeSeconds = 0;

            // Player State
            this.player = {
                name: 'FRISK',
                lv: 1,
                hp: 20,
                maxHp: 20,
                kills: 0,
                spares: 0,
                gold: 0,
                exp: 0,
                dp: 0,
                deathCount: 0,
                inventory: ['Monster Candy', 'Monster Candy', 'Butterscotch Pie'],
                x: 160,
                y: 280,
                width: 22,
                height: 14, // Collision box centered near feet
                direction: 'down', // 'down' | 'left' | 'right' | 'up'
                isMoving: false,
                walkTimer: 0,
                animFrame: 0,
                speed: 130, // Normal walk px/s
                runSpeed: 200, // Hold cancel/shift px/s
                isRunning: false
            };

            // Current Room
            this.currentRoomId = 1;
            this.transitionAlpha = 0;
            this.transitioning = false;
            this.targetTransition = null;

            // Dialogue System State
            this.dialogueQueue = [];
            this.dialogueSpeaker = 'narrator';
            this.currentDialogueText = '';
            this.dialogueDisplayed = '';
            this.dialogueCharIndex = 0;
            this.dialogueTimer = 0;
            this.dialogueCharSpeed = 0.028; // ~35 chars/sec
            this.isDialogueComplete = false;
            this.onDialogueFinish = null;

            // SAVE Prompt State
            this.savePrompt = {
                active: false,
                selectedIndex: 0, // 0: SAVE, 1: RETURN
                savedMessageTimer: 0,
                isSaved: false,
                roomName: 'The Petal Bed'
            };

            // In-Game Menu State
            this.menu = {
                active: false,
                category: 'main', // 'main' | 'item' | 'stat' | 'journal'
                selectedIndex: 0,
                itemIndex: 0,
                journalTab: 0, // 0: Rooms, 1: Monsters, 2: Lore
                journalScroll: 0
            };

            // Puzzle System State (Room 2: Hall of the Prism)
            this.puzzleSequence = [];
            this.puzzleExpected = ['red', 'blue', 'orange'];
            this.puzzleSolved = false;
            this.gateOffset = 0; // Animates gate opening

            // Encounter grace period. After any battle ends we ignore touch
            // encounters for a short window and nudge the player away from the
            // monster, so a fled fight cannot instantly re-trigger (soft-lock).
            this.encounterCooldown = 0;
            this.postBattleMonsterKey = null;

            // Monsters roaming in overworld (Room 3)
            this.monsters = {
                hopkins: {
                    key: 'hopkins',
                    name: 'Hopkins',
                    x: 230,
                    y: 230,
                    baseY: 230,
                    width: 32,
                    height: 32,
                    vx: 40,
                    hopTimer: 0,
                    hopVy: 0,
                    isHopping: false,
                    alive: true,
                    defeated: false,
                    spared: false,
                    talkCount: 0
                },
                phantasma: {
                    key: 'phantasma',
                    name: 'Phantasma',
                    x: 430,
                    y: 260,
                    baseY: 260,
                    width: 32,
                    height: 32,
                    vx: -30,
                    floatTimer: 0,
                    alive: true,
                    defeated: false,
                    spared: false,
                    talkCount: 0
                }
            };

            // Guardian Ignis Boss (Room 4)
            this.ignis = {
                key: 'ignis',
                name: 'Guardian Ignis',
                x: 320,
                y: 200,
                width: 48,
                height: 48,
                encountered: false,
                defeated: false,
                spared: false,
                talkCount: 0
            };

            // Lumen Wisp (Room 6 roaming encounter)
            this.wisp = {
                key: 'wisp',
                name: 'Lumen Wisp',
                x: 500,
                y: 200,
                baseY: 200,
                width: 28,
                height: 28,
                vx: -26,
                floatTimer: 0,
                alive: true,
                defeated: false,
                spared: false,
                talkCount: 0
            };

            // Interactive Save Stars
            this.saveStars = {
                1: { x: 380, y: 260, width: 24, height: 24, animTimer: 0, animFrame: 0 },
                4: { x: 120, y: 260, width: 24, height: 24, animTimer: 0, animFrame: 0 }
            };

            // Hidden Vault treasure (optional reward for explorers)
            this.treasureClaimed = false;
            this.treasureReward = {
                item: 'Butterscotch Pie',
                exp: 15,
                gold: 25
            };

            // Per-room collectibles for the expanded map (keyed "roomId:itemId")
            this.claimedRewards = {};
            this.claimedSprings = {};

            // Visited rooms (for the mini-map) — start room is always known
            this.visitedRooms = { 1: true };

            // Journal (in-game log): monsters fought + lore entries read
            this.journal = {
                seenMonsters: {},   // key -> { encounters, spared, slain }
                readLore: {}        // loreId -> true
            };

            // Ambient particle systems (petal specks, flame embers, mist)
            this.particles = [];
            this.initParticles();

            // Controller input state tracking
            this.prevInput = {
                up: false, down: false, left: false, right: false,
                confirm: false, cancel: false, menu: false
            };

            // External callbacks
            this.onEncounter = null;
            this.onSave = null;
            this.onGameComplete = null;

            // Room definitions
            this.initRooms();
        }

        /**
         * Initialize the 4 Exploration Rooms of The Sunken Ruins
         */
        initRooms() {
            this.rooms = {
                1: {
                    id: 1,
                    name: 'The Petal Bed',
                    width: 640,
                    height: 480,
                    walls: [
                        { x: 0, y: 0, width: 640, height: 100 }, // Top wall
                        { x: 0, y: 420, width: 640, height: 60 }, // Bottom wall
                        { x: 0, y: 0, width: 40, height: 480 },  // Left wall
                        { x: 600, y: 0, width: 40, height: 210 }, // Right wall top
                        { x: 600, y: 310, width: 40, height: 170 }, // Right wall bottom
                        { x: 300, y: 80, width: 44, height: 50 } // Delta Rune Pillar
                    ],
                    npcs: [
                        {
                            id: 'froggit_elder',
                            name: 'Froggit Elder',
                            x: 480, y: 250, width: 26, height: 26,
                            color: '#4e9a06',
                            // Repeatable dialogue after the first hint
                            dialogue: [
                                '* "Ribbit, ribbit. A human, here in the Ruins?"',
                                '* "I am old, but I still remember the way."',
                                '* "To the east lies the Prism Hall. Mind the colored stones."',
                                '* "South of the Crossroad is a cavern. The brave find what the timid miss."',
                                '* "press [C] to open your JOURNAL, little one. Stay determined."'
                            ]
                        }
                    ],
                    doors: [
                        {
                            x: 600, y: 210, width: 40, height: 100,
                            targetRoom: 2, targetX: 70, targetY: 260
                        }
                    ],
                    inspectables: [
                        {
                            id: 'flowerbed',
                            x: 90, y: 220, width: 140, height: 120,
                            dialogue: [
                                '* A bed of bright golden flowers broke your fall.',
                                '* The petals are remarkably soft and fragrant.'
                            ]
                        },
                        {
                            id: 'pillar',
                            x: 290, y: 70, width: 64, height: 70,
                            dialogue: [
                                '* An ancient stone pillar stands before you.',
                                '* The legendary Delta Rune is engraved into the rock.',
                                '* "The winged circle watches over three triangles of destiny."'
                            ]
                        }
                    ]
                },
                2: {
                    id: 2,
                    name: 'Hall of the Prism',
                    width: 640,
                    height: 480,
                    walls: [
                        { x: 0, y: 0, width: 640, height: 100 }, // Top wall
                        { x: 0, y: 420, width: 220, height: 60 }, // Bottom wall left
                        { x: 420, y: 420, width: 220, height: 60 }, // Bottom wall right (gap = grotto door)
                        { x: 0, y: 0, width: 40, height: 210 },  // Left wall top
                        { x: 0, y: 310, width: 40, height: 170 }, // Left wall bottom
                        { x: 600, y: 0, width: 40, height: 210 }, // Right wall top
                        { x: 600, y: 310, width: 40, height: 170 }, // Right wall bottom
                        { x: 295, y: 80, width: 50, height: 35 } // Riddle Tablet
                    ],
                    doors: [
                        {
                            x: 0, y: 210, width: 40, height: 100,
                            targetRoom: 1, targetX: 570, targetY: 260
                        },
                        {
                            x: 600, y: 210, width: 40, height: 100,
                            targetRoom: 3, targetX: 70, targetY: 260,
                            isLocked: () => !this.puzzleSolved
                        },
                        {
                            x: 220, y: 420, width: 200, height: 60,
                            targetRoom: 8, targetX: 320, targetY: 150
                        }
                    ],
                    inspectables: [
                        {
                            id: 'tablet',
                            x: 285, y: 70, width: 70, height: 50,
                            dialogue: [
                                '* An ancient riddle is chiseled into the stone tablet:',
                                '* "First, the warmth of rubies (Red)."',
                                '* "Then, the calm of sapphire (Blue)."',
                                '* "Finally, the courage of amber (Orange)."',
                                '* "Walk the colored stones in order, and the iron gate shall rise."'
                            ]
                        },
                        {
                            id: 'gate',
                            x: 580, y: 210, width: 30, height: 100,
                            dialogue: () => {
                                if (this.puzzleSolved) {
                                    return ['* The grand iron portcullis has risen. The path eastward is open!'];
                                }
                                return [
                                    '* A massive iron portcullis blocks the archway.',
                                    '* Three colored runes on the wall remain unlit.'
                                ];
                            }
                        }
                    ],
                    plates: [
                        { id: 'red', name: 'Ruby', color: '#e74c3c', glow: '#ff7675', x: 180, y: 260, width: 40, height: 40, pressed: false },
                        { id: 'blue', name: 'Sapphire', color: '#3498db', glow: '#74b9ff', x: 320, y: 260, width: 40, height: 40, pressed: false },
                        { id: 'orange', name: 'Amber', color: '#e67e22', glow: '#fab1a0', x: 460, y: 260, width: 40, height: 40, pressed: false }
                    ]
                },
                3: {
                    id: 3,
                    name: 'The Echoing Crossroad',
                    width: 640,
                    height: 480,
                    walls: [
                        { x: 0, y: 0, width: 250, height: 100 }, // Top wall left
                        { x: 390, y: 0, width: 250, height: 100 }, // Top wall right (gap = north vault door)
                        { x: 0, y: 420, width: 240, height: 60 }, // Bottom wall left
                        { x: 400, y: 420, width: 240, height: 60 }, // Bottom wall right (gap = south cavern door)
                        { x: 0, y: 0, width: 40, height: 210 },  // Left wall top
                        { x: 0, y: 310, width: 40, height: 170 }, // Left wall bottom
                        { x: 600, y: 0, width: 40, height: 210 }, // Right wall top
                        { x: 600, y: 310, width: 40, height: 170 }, // Right wall bottom
                        // Decorative Stone Pillars
                        { x: 170, y: 130, width: 40, height: 60 },
                        { x: 430, y: 130, width: 40, height: 60 },
                        { x: 170, y: 310, width: 40, height: 60 },
                        { x: 430, y: 310, width: 40, height: 60 }
                    ],
                    doors: [
                        {
                            x: 0, y: 210, width: 40, height: 100,
                            targetRoom: 2, targetX: 570, targetY: 260
                        },
                        {
                            x: 600, y: 210, width: 40, height: 100,
                            targetRoom: 4, targetX: 70, targetY: 260
                        },
                        {
                            x: 250, y: 0, width: 140, height: 100,
                            targetRoom: 5, targetX: 320, targetY: 360
                        },
                        {
                            x: 240, y: 420, width: 160, height: 60,
                            targetRoom: 6, targetX: 320, targetY: 150
                        }
                    ],
                    inspectables: [
                        {
                            id: 'ruins_sign',
                            x: 290, y: 80, width: 60, height: 40,
                            dialogue: [
                                '* A weathered signpost reads:',
                                '* "North-East: Hearth Chamber of the Guardian."',
                                '* "North: The Hidden Vault — for those who seek."',
                                '* "South: Whispering Cavern — deeper into the dark."',
                                '* "Listen closely to the echoes. Not all who wander wish to fight."'
                            ]
                        }
                    ]
                },
                5: {
                    id: 5,
                    name: 'The Hidden Vault',
                    width: 640,
                    height: 480,
                    walls: [
                        { x: 0, y: 0, width: 640, height: 100 }, // Top wall
                        { x: 0, y: 420, width: 640, height: 60 }, // Bottom wall
                        { x: 0, y: 0, width: 40, height: 210 },  // Left wall top
                        { x: 0, y: 310, width: 40, height: 170 }, // Left wall bottom
                        { x: 600, y: 0, width: 40, height: 480 } // Right wall (solid)
                    ],
                    doors: [
                        {
                            x: 270, y: 420, width: 100, height: 60,
                            targetRoom: 3, targetX: 320, targetY: 140
                        }
                    ],
                    inspectables: [
                        {
                            id: 'vault_plaque',
                            x: 250, y: 80, width: 140, height: 40,
                            dialogue: [
                                '* A tarnished plaque is bolted above the treasure:',
                                '* "To the kind soul who spares rather than slays —',
                                '*  the Ruins return your mercy, tenfold."'
                            ]
                        },
                        {
                            id: 'vault_chest',
                            x: 300, y: 250, width: 44, height: 40,
                            isTreasure: true,
                            dialogue: () => {
                                if (this.treasureClaimed) {
                                    return ['* The empty chest stands open. Its gift is already yours.'];
                                }
                                return [];
                            }
                        }
                    ]
                },
                6: {
                    id: 6,
                    name: 'Whispering Cavern',
                    width: 640,
                    height: 480,
                    walls: [
                        { x: 0, y: 0, width: 220, height: 100 }, // Top wall left
                        { x: 420, y: 0, width: 220, height: 100 }, // Top wall right (gap = north crossroad door)
                        { x: 0, y: 420, width: 220, height: 60 }, // Bottom wall left
                        { x: 420, y: 420, width: 220, height: 60 }, // Bottom wall right (gap = locked gate)
                        { x: 0, y: 0, width: 40, height: 210 },  // Left wall top
                        { x: 0, y: 310, width: 40, height: 170 }, // Left wall bottom
                        { x: 600, y: 0, width: 40, height: 210 }, // Right wall top
                        { x: 600, y: 310, width: 40, height: 170 }, // Right wall bottom
                        // Cavern rock formations
                        { x: 120, y: 180, width: 60, height: 40 },
                        { x: 460, y: 300, width: 70, height: 40 }
                    ],
                    doors: [
                        {
                            x: 220, y: 0, width: 200, height: 100,
                            targetRoom: 3, targetX: 320, targetY: 380
                        },
                        {
                            x: 600, y: 210, width: 40, height: 100,
                            targetRoom: 7, targetX: 70, targetY: 260
                        },
                        {
                            x: 220, y: 420, width: 200, height: 60,
                            targetRoom: 10, targetX: 320, targetY: 150,
                            requiresItem: 'Rusty Key'
                        }
                    ],
                    inspectables: [
                        {
                            id: 'cavern_pool',
                            x: 280, y: 220, width: 120, height: 70,
                            dialogue: [
                                '* A still, black pool reflects nothing at all.',
                                '* Faint whispers seem to rise from its depths:',
                                '* "...turn back... or go deeper..."',
                                '* (Something glimmers beneath the surface.)'
                            ]
                        },
                        {
                            id: 'cavern_echo',
                            x: 150, y: 120, width: 60, height: 45,
                            dialogue: [
                                '* You call out — your voice echoes seven times.',
                                '* On the seventh echo, a different voice answers.',
                                '* It sounds... grateful that you came this far.'
                            ]
                        }
                    ]
                },
                7: {
                    id: 7,
                    name: 'The Forgotten Library',
                    width: 640,
                    height: 480,
                    walls: [
                        { x: 0, y: 0, width: 640, height: 100 }, // Top wall
                        { x: 0, y: 420, width: 640, height: 60 }, // Bottom wall
                        { x: 0, y: 0, width: 40, height: 210 },  // Left wall top
                        { x: 0, y: 310, width: 40, height: 170 }, // Left wall bottom
                        { x: 600, y: 0, width: 40, height: 210 }, // Right wall top
                        { x: 600, y: 310, width: 40, height: 170 }, // Right wall bottom
                        // Bookshelf rows
                        { x: 120, y: 130, width: 140, height: 40 },
                        { x: 380, y: 130, width: 140, height: 40 },
                        { x: 120, y: 320, width: 140, height: 40 },
                        { x: 380, y: 320, width: 140, height: 40 }
                    ],
                    doors: [
                        {
                            x: 0, y: 210, width: 40, height: 100,
                            targetRoom: 6, targetX: 560, targetY: 260
                        }
                    ],
                    npcs: [
                        {
                            id: 'scribe',
                            name: 'The Scribe',
                            x: 320, y: 240, width: 26, height: 26,
                            color: '#c8b8e8',
                            dialogue: () => {
                                const lines = [
                                    '* A translucent figure pores over the shelves.',
                                    '* "I have catalogued these Ruins for a thousand years."'
                                ];
                                if (!this.claimedRewards['7:library_shelf']) {
                                    lines.push('* "A loose board near the lower shelf hides something. Look closely."');
                                } else {
                                    lines.push('* "You found the stash. Knowledge rewards the curious."');
                                }
                                lines.push('* "The Guardian below is not evil. He is only afraid."');
                                return lines;
                            }
                        }
                    ],
                    inspectables: [
                        {
                            id: 'library_tome',
                            x: 280, y: 120, width: 80, height: 45,
                            dialogue: [
                                '* A heavy tome lies open, untouched by dust:',
                                '* "Chapter VII — The Hearth Guardian\'s Oath."',
                                '* "Ignis swore to bar the surface from the dead,',
                                '*  never knowing the barrier would outlive his grief."'
                            ]
                        },
                        {
                            id: 'library_shelf',
                            x: 470, y: 300, width: 80, height: 50,
                            isTreasure: true,
                            reward: { item: 'Rusty Key', exp: 12, gold: 40 },
                            dialogue: [
                                '* Behind a loose shelf board you find a hidden stash!',
                                '* You gained a Rusty Key, 12 EXP, and 40 GOLD!',
                                '* (A gate in the Whispering Cavern might want this.)'
                            ]
                        }
                    ]
                },
                8: {
                    id: 8,
                    name: 'Crystal Grotto',
                    width: 640,
                    height: 480,
                    walls: [
                        { x: 0, y: 0, width: 220, height: 100 }, // Top wall left
                        { x: 420, y: 0, width: 220, height: 100 }, // Top wall right (gap = north hall door)
                        { x: 0, y: 420, width: 640, height: 60 }, // Bottom wall
                        { x: 0, y: 0, width: 40, height: 210 },  // Left wall top
                        { x: 0, y: 310, width: 40, height: 170 }, // Left wall bottom
                        { x: 600, y: 0, width: 40, height: 210 }, // Right wall top
                        { x: 600, y: 310, width: 40, height: 170 }, // Right wall bottom
                        // Crystal clusters
                        { x: 100, y: 150, width: 50, height: 50 },
                        { x: 480, y: 150, width: 50, height: 50 }
                    ],
                    doors: [
                        {
                            x: 220, y: 0, width: 200, height: 100,
                            targetRoom: 2, targetX: 320, targetY: 380
                        },
                        {
                            x: 270, y: 420, width: 100, height: 60,
                            targetRoom: 9, targetX: 320, targetY: 150
                        }
                    ],
                    inspectables: [
                        {
                            id: 'grotto_crystal',
                            x: 280, y: 200, width: 80, height: 80,
                            dialogue: [
                                '* A great azure crystal hums with quiet power.',
                                '* It seems to resonate with your determination.',
                                '* (Touching it restores you — but only once.)'
                            ]
                        }
                    ]
                },
                9: {
                    id: 9,
                    name: 'The Deep Spring',
                    width: 640,
                    height: 480,
                    walls: [
                        { x: 0, y: 0, width: 220, height: 100 }, // Top wall left
                        { x: 420, y: 0, width: 220, height: 100 }, // Top wall right (gap = north grotto door)
                        { x: 0, y: 420, width: 640, height: 60 }, // Bottom wall
                        { x: 0, y: 0, width: 40, height: 480 },  // Left wall (solid)
                        { x: 600, y: 0, width: 40, height: 480 } // Right wall (solid)
                    ],
                    doors: [
                        {
                            x: 220, y: 0, width: 200, height: 100,
                            targetRoom: 8, targetX: 320, targetY: 380
                        }
                    ],
                    inspectables: [
                        {
                            id: 'deep_spring',
                            x: 270, y: 240, width: 100, height: 80,
                            isSpring: true,
                            dialogue: [
                                '* A warm spring glows at the heart of the cavern.',
                                '* Stepping into it, your wounds close and hope returns.',
                                '* (HP fully restored. Save your progress.)'
                            ]
                        },
                        {
                            id: 'spring_stele',
                            x: 280, y: 100, width: 80, height: 45,
                            dialogue: [
                                '* A mossy stele is carved with an old promise:',
                                '* "Even underground, kindness finds its way to the light."'
                            ]
                        }
                    ],
                    npcs: [
                        {
                            id: 'spring_spirit',
                            name: 'Spring Spirit',
                            x: 460, y: 260, width: 24, height: 24,
                            color: '#8affd8',
                            dialogue: [
                                '* A gentle light coalesces into a small, smiling form.',
                                '* "You carry much weight for one so small."',
                                '* "Drink from the spring. It remembers every kind soul."',
                                '* "When your heart is heavy, return here. It will always welcome you."'
                            ]
                        }
                    ]
                },
                10: {
                    id: 10,
                    name: 'The Sunken Shrine',
                    width: 640,
                    height: 480,
                    walls: [
                        { x: 0, y: 0, width: 220, height: 100 }, // Top wall left
                        { x: 420, y: 0, width: 220, height: 100 }, // Top wall right (gap = north cavern gate)
                        { x: 0, y: 420, width: 640, height: 60 }, // Bottom wall
                        { x: 0, y: 0, width: 40, height: 480 },  // Left wall (solid)
                        { x: 600, y: 0, width: 40, height: 480 }, // Right wall (solid)
                        // Shrine columns
                        { x: 140, y: 160, width: 30, height: 120 },
                        { x: 470, y: 160, width: 30, height: 120 }
                    ],
                    doors: [
                        {
                            x: 220, y: 0, width: 200, height: 100,
                            targetRoom: 6, targetX: 320, targetY: 380
                        }
                    ],
                    npcs: [
                        {
                            id: 'shrine_guardian',
                            name: 'Forgotten Idol',
                            x: 320, y: 200, width: 28, height: 28,
                            color: '#ffb86b',
                            dialogue: () => {
                                const keys = [
                                    '* The idol\'s hollow eyes flicker to life.',
                                    '* "Few descend this far. Fewer still return with kindness intact."'
                                ];
                                if (!this.claimedRewards['10:shrine_altar']) {
                                    keys.push('* "The altar before me holds one final gift. Take it, determined one."');
                                } else {
                                    keys.push('* "You have claimed the Shrine\'s blessing. Walk with light."');
                                }
                                return keys;
                            }
                        }
                    ],
                    inspectables: [
                        {
                            id: 'shrine_altar',
                            x: 290, y: 300, width: 60, height: 50,
                            isTreasure: true,
                            reward: { item: 'Heart Locket', exp: 30, gold: 80 },
                            dialogue: [
                                '* The ancient altar opens, releasing a warm golden light.',
                                '* You gained a Heart Locket, 30 EXP, and 80 GOLD!',
                                '* (A treasure for those who truly explored every path.)'
                            ]
                        }
                    ]
                },
                4: {
                    id: 4,
                    name: 'The Hearth Chamber',
                    width: 640,
                    height: 480,
                    walls: [
                        { x: 0, y: 0, width: 250, height: 110 }, // Top wall left
                        { x: 390, y: 0, width: 250, height: 110 }, // Top wall right
                        { x: 0, y: 420, width: 640, height: 60 }, // Bottom wall
                        { x: 0, y: 0, width: 40, height: 210 },  // Left wall top
                        { x: 0, y: 310, width: 40, height: 170 }, // Left wall bottom
                        { x: 600, y: 0, width: 40, height: 480 } // Right wall (solid)
                    ],
                    doors: [
                        {
                            x: 0, y: 210, width: 40, height: 100,
                            targetRoom: 3, targetX: 570, targetY: 260
                        }
                    ],
                    inspectables: [
                        {
                            id: 'hearth_lantern',
                            x: 210, y: 90, width: 30, height: 30,
                            dialogue: ['* A stone brazier burns with steady, warm fire.']
                        },
                        {
                            id: 'hearth_lantern_r',
                            x: 400, y: 90, width: 30, height: 30,
                            dialogue: ['* The flames flicker softly, banishing the underground cold.']
                        },
                        {
                            id: 'ignis_corpse',
                            x: 300, y: 190, width: 40, height: 40,
                            isIgnisDust: true,
                            dialogue: () => {
                                if (this.ignis.defeated) {
                                    return [
                                        '* (A quiet mound of warm ashes rests on the stone.)',
                                        '* (The fire in the guardian\'s lantern has gone out.)'
                                    ];
                                }
                                return [];
                            }
                        }
                    ]
                }
            };
        }

        /**
         * Reset overworld entities, puzzles, and states for a fresh game session
         */
        reset() {
            this.puzzleSequence = [];
            this.puzzleSolved = false;
            this.gateOffset = 0;
            this.treasureClaimed = false;
            this.claimedRewards = {};
            this.claimedSprings = {};
            this.visitedRooms = { 1: true };
            this.journal = { seenMonsters: {}, readLore: {} };
            this.encounterCooldown = 0;
            this.postBattleMonsterKey = null;

            if (this.monsters) {
                if (this.monsters.hopkins) {
                    this.monsters.hopkins.alive = true;
                    this.monsters.hopkins.defeated = false;
                    this.monsters.hopkins.spared = false;
                    this.monsters.hopkins.talkCount = 0;
                    this.monsters.hopkins.x = 230;
                    this.monsters.hopkins.y = 230;
                    this.monsters.hopkins.baseY = 230;
                    this.monsters.hopkins.isHopping = false;
                }
                if (this.monsters.phantasma) {
                    this.monsters.phantasma.alive = true;
                    this.monsters.phantasma.defeated = false;
                    this.monsters.phantasma.spared = false;
                    this.monsters.phantasma.talkCount = 0;
                    this.monsters.phantasma.x = 430;
                    this.monsters.phantasma.y = 260;
                    this.monsters.phantasma.baseY = 260;
                }
            }

            if (this.ignis) {
                this.ignis.encountered = false;
                this.ignis.defeated = false;
                this.ignis.spared = false;
                this.ignis.talkCount = 0;
            }

            if (this.wisp) {
                this.wisp.alive = true;
                this.wisp.defeated = false;
                this.wisp.spared = false;
                this.wisp.talkCount = 0;
                this.wisp.x = 500;
                this.wisp.baseY = 200;
                this.wisp.vx = -26;
            }

            this.initRooms();
            this.currentRoomId = 1;
            this.player.x = 160;
            this.player.y = 280;
            this.player.direction = 'down';
            this.dialogueQueue = [];
            this.isDialogueComplete = true;
            this.state = OVERWORLD_STATES.EXPLORING;
        }

        /**
         * Initialize ambient floating particles
         */
        initParticles() {
            this.particles = [];
            for (let i = 0; i < 28; i++) {
                this.particles.push({
                    x: Math.random() * 640,
                    y: Math.random() * 480,
                    vx: (Math.random() - 0.5) * 12,
                    vy: -10 - Math.random() * 15,
                    size: 1 + Math.random() * 2.5,
                    alpha: 0.2 + Math.random() * 0.6,
                    life: Math.random() * 3,
                    maxLife: 2 + Math.random() * 3
                });
            }
        }

        /**
         * Update Overworld physics, interactions, and animations
         */
        update(rawInput, dt = FIXED_DT) {
            const timeDelta = Math.min(dt, 0.05); // Clamp dt to prevent physics tunneling
            this.playtimeSeconds += timeDelta;

            // Normalize input
            const input = this.parseInput(rawInput);

            // Update Save Star Animations
            Object.values(this.saveStars).forEach(star => {
                star.animTimer += timeDelta;
                if (star.animTimer >= 0.16) {
                    star.animTimer = 0;
                    star.animFrame = (star.animFrame + 1) % 4;
                }
            });

            // Update Ambient Particles
            this.updateParticles(timeDelta);

            // Decay the post-battle encounter grace period
            if (this.encounterCooldown > 0) {
                this.encounterCooldown = Math.max(0, this.encounterCooldown - timeDelta);
            }

            // State Machine Handling
            if (this.state === OVERWORLD_STATES.TRANSITION) {
                this.updateTransition(timeDelta);
                this.prevInput = { ...input };
                return;
            }

            if (this.state === OVERWORLD_STATES.DIALOGUE) {
                this.updateDialogue(input, timeDelta);
                this.prevInput = { ...input };
                return;
            }

            if (this.state === OVERWORLD_STATES.SAVE_PROMPT) {
                this.updateSavePrompt(input, timeDelta);
                this.prevInput = { ...input };
                return;
            }

            if (this.state === OVERWORLD_STATES.MENU) {
                this.updateMenu(input, timeDelta);
                this.prevInput = { ...input };
                return;
            }

            // Normal Overworld Exploration Mode
            this.updateExploration(input, timeDelta);

            // Menu trigger (Press [C] or Ctrl)
            if (input.menu && !this.prevInput.menu) {
                this.openMenu();
            }

            this.prevInput = { ...input };
        }

        /**
         * Update normal exploration movement & triggers
         */
        updateExploration(input, dt) {
            const p = this.player;

            // Running speed check (Hold Cancel / Shift / X)
            p.isRunning = Boolean(input.cancel);
            const currentSpeed = p.isRunning ? p.runSpeed : p.speed;

            // Directional Input Vector
            let dx = 0;
            let dy = 0;
            if (input.left) dx -= 1;
            if (input.right) dx += 1;
            if (input.up) dy -= 1;
            if (input.down) dy += 1;

            if (dx !== 0 && dy !== 0) {
                // Normalize diagonal movement
                const invLen = 1 / Math.SQRT2;
                dx *= invLen;
                dy *= invLen;
            }

            p.isMoving = (dx !== 0 || dy !== 0);

            if (p.isMoving) {
                // Set facing direction based on dominant input
                if (Math.abs(dy) >= Math.abs(dx)) {
                    p.direction = dy > 0 ? 'down' : 'up';
                } else {
                    p.direction = dx > 0 ? 'right' : 'left';
                }

                // Walk animation timer
                p.walkTimer += dt;
                const stepDuration = p.isRunning ? 0.12 : 0.18;
                if (p.walkTimer >= stepDuration) {
                    p.walkTimer = 0;
                    p.animFrame = (p.animFrame + 1) % 4;
                }
            } else {
                p.walkTimer = 0;
                p.animFrame = 0; // Reset to idle frame
            }

            // Move with axis-separated collision detection for smooth wall sliding
            const newX = p.x + dx * currentSpeed * dt;
            const newY = p.y + dy * currentSpeed * dt;

            // Check X collision
            if (!this.checkWallCollision(newX, p.y)) {
                p.x = newX;
            }
            // Check Y collision
            if (!this.checkWallCollision(p.x, newY)) {
                p.y = newY;
            }

            // Room-specific triggers and roaming entities
            this.updateRoomEntities(input, dt);

            // Doorway transition checks
            this.checkDoorways();

            // Interaction button [Z / Enter]
            if (input.confirm && !this.prevInput.confirm) {
                this.checkInteractions();
            }
        }

        /**
         * Check AABB collisions against current room walls, solid obstacles & closed gates
         */
        checkWallCollision(testPx, testPy) {
            const p = this.player;
            const room = this.rooms[this.currentRoomId];
            if (!room) return false;

            const playerBox = {
                x: testPx - p.width / 2,
                y: testPy - p.height / 2,
                width: p.width,
                height: p.height
            };

            // 1. Room Boundary & Static Walls
            for (let i = 0; i < room.walls.length; i++) {
                if (aabbIntersect(playerBox, room.walls[i])) {
                    return true;
                }
            }

            // 2. Room 2: Closed Iron Gate Collision
            if (this.currentRoomId === 2 && !this.puzzleSolved) {
                const gateBox = { x: 580, y: 210, width: 24, height: 100 };
                if (aabbIntersect(playerBox, gateBox)) {
                    return true;
                }
            }

            // 3. Room 4: Ignis Boss Collision (blocks surface archway before fight)
            if (this.currentRoomId === 4 && !this.ignis.encountered && !this.ignis.defeated && !this.ignis.spared) {
                const ignisBox = { x: 300, y: 180, width: 40, height: 40 };
                if (aabbIntersect(playerBox, ignisBox)) {
                    return true;
                }
            }

            // 4. Room 4: Ignis Barrier Flame (blocks north exit before resolution)
            if (this.currentRoomId === 4 && !this.ignis.defeated && !this.ignis.spared) {
                const barrierBox = { x: 260, y: 90, width: 120, height: 25 };
                if (aabbIntersect(playerBox, barrierBox)) {
                    return true;
                }
            }

            return false;
        }

        /**
         * Update entities, puzzles, and roaming monsters in active room
         */
        updateRoomEntities(input, dt) {
            const p = this.player;

            // === ROOM 2: Switch Puzzle ===
            if (this.currentRoomId === 2 && !this.puzzleSolved) {
                const room = this.rooms[2];
                const playerBox = {
                    x: p.x - p.width / 2,
                    y: p.y - p.height / 2,
                    width: p.width,
                    height: p.height
                };

                room.plates.forEach(plate => {
                    const plateBox = {
                        x: plate.x - plate.width / 2,
                        y: plate.y - plate.height / 2,
                        width: plate.width,
                        height: plate.height
                    };

                    const isSteppingOn = aabbIntersect(playerBox, plateBox);

                    if (isSteppingOn && !plate.pressed) {
                        // Check if this plate is the next expected plate in sequence
                        const nextExpected = this.puzzleExpected[this.puzzleSequence.length];

                        if (plate.id === nextExpected) {
                            // Correct step!
                            plate.pressed = true;
                            this.puzzleSequence.push(plate.id);
                            playAudioChime('graze');

                            // Check if puzzle is fully solved!
                            if (this.puzzleSequence.length === this.puzzleExpected.length) {
                                this.puzzleSolved = true;
                                playAudioChime('heal');
                                this.setDialogue([
                                    '* An ancient chime echoes through the hall...',
                                    '* The three prism lights ignite in brilliant harmony!',
                                    '* The grand iron portcullis rises!'
                                ], 'narrator');
                            }
                        } else {
                            // Incorrect step! Reset all plates
                            playAudioChime('hit');
                            room.plates.forEach(pl => { pl.pressed = false; });
                            this.puzzleSequence = [];
                            this.setDialogue([
                                '* A hollow buzz sounds from below the floor.',
                                '* The switch mechanism clicks and resets.'
                            ], 'narrator');
                        }
                    }
                });
            }

            // === ROOM 3: Roaming Monsters ===
            if (this.currentRoomId === 3) {
                // 1. Hopkins (nervous frog)
                const hop = this.monsters.hopkins;
                if (hop.alive && !hop.defeated && !hop.spared) {
                    // Left-right roaming
                    hop.x += hop.vx * dt;
                    if (hop.x < 180) { hop.x = 180; hop.vx = Math.abs(hop.vx); }
                    if (hop.x > 340) { hop.x = 340; hop.vx = -Math.abs(hop.vx); }

                    // Little periodic hops
                    hop.hopTimer += dt;
                    if (hop.hopTimer > 1.8) {
                        hop.hopTimer = 0;
                        hop.isHopping = true;
                        hop.hopVy = -60;
                    }
                    if (hop.isHopping) {
                        hop.hopVy += 160 * dt;
                        hop.y += hop.hopVy * dt;
                        if (hop.y >= hop.baseY) {
                            hop.y = hop.baseY;
                            hop.isHopping = false;
                            hop.hopVy = 0;
                        }
                    }

                    // Touch encounter check (respects post-battle grace period)
                    if (this.encounterCooldown <= 0 && distance(p.x, p.y, hop.x, hop.y) < 26) {
                        this.triggerEncounter('hopkins');
                        return;
                    }
                }

                // 2. Phantasma (melancholic ghost)
                const ghost = this.monsters.phantasma;
                if (ghost.alive && !ghost.defeated && !ghost.spared) {
                    // Floating sine-wave roam
                    ghost.floatTimer += dt * 2.2;
                    ghost.x += ghost.vx * dt;
                    ghost.y = ghost.baseY + Math.sin(ghost.floatTimer) * 14;

                    if (ghost.x < 370) { ghost.x = 370; ghost.vx = Math.abs(ghost.vx); }
                    if (ghost.x > 530) { ghost.x = 530; ghost.vx = -Math.abs(ghost.vx); }

                    // Touch encounter check (respects post-battle grace period)
                    if (this.encounterCooldown <= 0 && distance(p.x, p.y, ghost.x, ghost.y) < 26) {
                        this.triggerEncounter('phantasma');
                        return;
                    }
                }
            }

            // === ROOM 6: Roaming Lumen Wisp ===
            if (this.currentRoomId === 6) {
                const wisp = this.wisp;
                if (wisp.alive && !wisp.defeated && !wisp.spared) {
                    // Slow sine-wave drift
                    wisp.floatTimer += dt * 1.6;
                    wisp.x += wisp.vx * dt;
                    wisp.y = wisp.baseY + Math.sin(wisp.floatTimer) * 18;

                    if (wisp.x < 180) { wisp.x = 180; wisp.vx = Math.abs(wisp.vx); }
                    if (wisp.x > 520) { wisp.x = 520; wisp.vx = -Math.abs(wisp.vx); }

                    if (this.encounterCooldown <= 0 && distance(p.x, p.y, wisp.x, wisp.y) < 26) {
                        this.triggerEncounter('wisp');
                        return;
                    }
                }
            }

            // === ROOM 4: Guardian Ignis Boss Encounter & Ending Gate ===
            if (this.currentRoomId === 4) {
                // Guardian Ignis trigger
                if (!this.ignis.encountered && !this.ignis.defeated && !this.ignis.spared) {
                    if (this.encounterCooldown <= 0 && distance(p.x, p.y, this.ignis.x, this.ignis.y) < 65) {
                        this.triggerIgnisEncounter();
                        return;
                    }
                }

                // Grand Surface Gate (Ending Trigger)
                // Open once Ignis is spared or defeated
                if (this.ignis.defeated || this.ignis.spared) {
                    if (p.x >= 280 && p.x <= 360 && p.y <= 92) {
                        this.triggerEnding();
                    }
                }
            }
        }

        /**
         * Check doorways between rooms
         */
        checkDoorways() {
            const p = this.player;
            const room = this.rooms[this.currentRoomId];
            if (!room || !room.doors) return;

            const playerBox = {
                x: p.x - p.width / 2,
                y: p.y - p.height / 2,
                width: p.width,
                height: p.height
            };

            for (let i = 0; i < room.doors.length; i++) {
                const door = room.doors[i];
                if (door.isLocked && door.isLocked()) {
                    continue;
                }

                if (aabbIntersect(playerBox, door)) {
                    // Item-gated door: require the key in inventory.
                    if (door.requiresItem) {
                        const hasItem = Array.isArray(this.player.inventory)
                            && this.player.inventory.indexOf(door.requiresItem) !== -1;
                        if (!hasItem) {
                            // Only nag once per door until the player steps away.
                            const nagKey = 'gate:' + this.currentRoomId + ':' + i;
                            if (!this._gateNag || this._gateNag !== nagKey) {
                                this._gateNag = nagKey;
                                playAudioChime('hit');
                                this.setDialogue([
                                    '* The iron gate is sealed shut.',
                                    `* (It needs a ${door.requiresItem} to open.)`
                                ], 'narrator');
                            }
                            return;
                        }
                    }

                    // No requirement (or requirement met): open it.
                    this._gateNag = null;
                    this.startRoomTransition(door.targetRoom, door.targetX, door.targetY);
                    break;
                }
            }

            // Clear the nag flag once the player is no longer touching any door.
            const overlapping = room.doors.some(d => aabbIntersect(playerBox, d));
            if (!overlapping) {
                this._gateNag = null;
            }
        }

        /**
         * Smooth room fade-out / fade-in transition
         */
        startRoomTransition(targetRoomId, spawnX, spawnY) {
            this.state = OVERWORLD_STATES.TRANSITION;
            this.transitioning = true;
            this.transitionAlpha = 0;
            this.targetTransition = {
                roomId: targetRoomId,
                spawnX,
                spawnY,
                phase: 'fadeOut'
            };
        }

        updateTransition(dt) {
            const tr = this.targetTransition;
            if (!tr) {
                this.state = OVERWORLD_STATES.EXPLORING;
                return;
            }

            if (tr.phase === 'fadeOut') {
                this.transitionAlpha += dt * 4.5;
                if (this.transitionAlpha >= 1.0) {
                    this.transitionAlpha = 1.0;
                    this.currentRoomId = tr.roomId;
                    this.visitedRooms[this.currentRoomId] = true;
                    this.player.x = tr.spawnX;
                    this.player.y = tr.spawnY;
                    tr.phase = 'fadeIn';
                }
            } else if (tr.phase === 'fadeIn') {
                this.transitionAlpha -= dt * 4.5;
                if (this.transitionAlpha <= 0) {
                    this.transitionAlpha = 0;
                    this.targetTransition = null;
                    this.state = OVERWORLD_STATES.EXPLORING;
                    // Autosave once we are safely settled in the new room.
                    this.autosave();
                }
            }
        }

        /**
         * Handle [Z / Enter] Confirm / Interaction
         */
        checkInteractions() {
            const p = this.player;
            const room = this.rooms[this.currentRoomId];

            // Interaction sensor vector extending 24px in player's facing direction
            let sensorX = p.x;
            let sensorY = p.y;
            if (p.direction === 'up') sensorY -= 26;
            if (p.direction === 'down') sensorY += 26;
            if (p.direction === 'left') sensorX -= 26;
            if (p.direction === 'right') sensorX += 26;

            const sensorBox = {
                x: sensorX - 14,
                y: sensorY - 14,
                width: 28,
                height: 28
            };

            // 1. SAVE Star Check (Rooms 1 & 4)
            const star = this.saveStars[this.currentRoomId];
            if (star) {
                const starBox = {
                    x: star.x - star.width / 2,
                    y: star.y - star.height / 2,
                    width: star.width,
                    height: star.height
                };

                if (aabbIntersect(sensorBox, starBox) || distance(p.x, p.y, star.x, star.y) < 32) {
                    this.openSavePrompt();
                    return;
                }
            }

            // 2. Talkable NPCs (after the save star so it wins priority)
            if (room && room.npcs) {
                for (let i = 0; i < room.npcs.length; i++) {
                    const npc = room.npcs[i];
                    const npcBox = {
                        x: npc.x - npc.width / 2,
                        y: npc.y - npc.height / 2,
                        width: npc.width,
                        height: npc.height
                    };
                    if (aabbIntersect(sensorBox, npcBox) ||
                        distance(p.x, p.y, npc.x, npc.y) < 40) {
                        const lines = typeof npc.dialogue === 'function' ? npc.dialogue() : npc.dialogue;
                        if (lines && lines.length > 0) {
                            // Journal: meeting an NPC records a lore entry
                            this.journal.readLore['npc:' + (npc.id || 'unknown')] = true;
                            this.setDialogue(lines, npc.id || 'narrator');
                            return;
                        }
                    }
                }
            }

            // 3. Room Inspectable Props
            if (room && room.inspectables) {
                for (let i = 0; i < room.inspectables.length; i++) {
                    const item = room.inspectables[i];
                    if (aabbIntersect(sensorBox, item)) {
                        // Treasure (custom or the classic vault chest) grants
                        // its reward once per room+id.
                        if (item.isTreasure === true) {
                            this.claimTreasure(item);
                            return;
                        }

                        // Healing spring: full heal once per room+id.
                        if (item.isSpring === true) {
                            this.useSpring(item);
                            return;
                        }

                        let lines = typeof item.dialogue === 'function' ? item.dialogue() : item.dialogue;
                        if (lines && lines.length > 0) {
                            // Journal: reading an inspectable records a lore entry
                            this.journal.readLore['prop:' + this.currentRoomId + ':' + (item.id || i)] = true;
                            this.setDialogue(lines, 'narrator');
                            return;
                        }
                    }
                }
            }

            // 3. Spared Hopkins Dialogue (Room 3)
            if (this.currentRoomId === 3 && this.monsters.hopkins.spared) {
                const hop = this.monsters.hopkins;
                if (distance(p.x, p.y, hop.x, hop.y) < 38) {
                    hop.talkCount++;
                    this.setDialogue([
                        '* Hopkins gives a peaceful, happy ribbit.',
                        '* "Ribbit! The sun above sounds lovely..."',
                        '* (Hopkins is glad you showed kindness.)'
                    ], 'hopkins');
                    return;
                }
            }

            // 4. Spared Phantasma Dialogue (Room 3)
            if (this.currentRoomId === 3 && this.monsters.phantasma.spared) {
                const ghost = this.monsters.phantasma;
                if (distance(p.x, p.y, ghost.x, ghost.y) < 38) {
                    ghost.talkCount++;
                    this.setDialogue([
                        '* Phantasma tips their stylish Dapper Hat with pride.',
                        '* "I feel rather dashing today, honestly."',
                        '* "Thank you for cheering me up, human."'
                    ], 'phantasma');
                    return;
                }
            }

            // 5. Spared Ignis Dialogue (Room 4)
            if (this.currentRoomId === 4 && this.ignis.spared) {
                if (distance(p.x, p.y, this.ignis.x, this.ignis.y) < 45) {
                    this.ignis.talkCount++;
                    this.setDialogue([
                        '* Ignis watches the open archway with a serene smile.',
                        '* "Go forward, child of the sun."',
                        '* "May your heart stay as warm as the hearth."',
                        '* "You have proven that compassion burns brighter than any flame."'
                    ], 'ignis');
                    return;
                }
            }
        }

        /**
         * Trigger Overworld Battle Encounter
         */
        triggerEncounter(monsterKey) {
            playAudioChime('bell');
            this.recordMonsterSeen(monsterKey);
            if (typeof this.onEncounter === 'function') {
                this.onEncounter(monsterKey);
            }
        }

        /**
         * Record that a monster has been encountered (for the journal).
         */
        recordMonsterSeen(monsterKey) {
            const key = String(monsterKey || '').toLowerCase();
            if (!key) return;
            if (!this.journal.seenMonsters[key]) {
                this.journal.seenMonsters[key] = { encounters: 0, spared: 0, slain: 0 };
            }
            this.journal.seenMonsters[key].encounters++;
        }

        /**
         * Trigger Guardian Ignis Boss Battle
         */
        triggerIgnisEncounter() {
            this.ignis.encountered = true;
            this.setDialogue([
                '* Ignis raises his lantern, bathing the chamber in crackling flames.',
                '* "Halt, human."',
                '* "Beyond this archway lies the barrier to the surface world."',
                '* "For centuries, I have guarded this hearth against those who would do harm."',
                '* "Show me the true nature of your soul!"'
            ], 'ignis', () => {
                this.triggerEncounter('ignis');
            });
        }

        /**
         * Called when a battle concludes to sync stats & state
         */
        resolveMonster(monsterKey, result) {
            const key = String(monsterKey || '').toLowerCase();

            // Journal: remember the outcome for this species
            this.recordMonsterSeen(key);
            if (result) {
                const entry = this.journal.seenMonsters[key] || { encounters: 0, spared: 0, slain: 0 };
                if ((result.kills || 0) > 0) entry.slain++;
                if ((result.spares || 0) > 0) entry.spared++;
                this.journal.seenMonsters[key] = entry;
            }

            // Sync Player Stats
            if (result) {
                if (result.hp !== undefined) this.player.hp = result.hp;
                if (result.inventory) this.player.inventory = [...result.inventory];
                if (result.kills) this.player.kills += result.kills;
                if (result.spares) this.player.spares += result.spares;
                if (result.gold) this.player.gold += result.gold;
                if (result.exp) this.player.exp += result.exp;
                // DP (determination points) is spent during battle and must
                // carry back, otherwise it silently resets between fights.
                if (result.dp !== undefined) this.player.dp = Number(result.dp);

                // Level up based on kills
                this.updatePlayerLevel();
            }

            // Update monster entity state
            if (key === 'hopkins') {
                const hop = this.monsters.hopkins;
                if (result.kills > 0) {
                    hop.alive = false;
                    hop.defeated = true;
                } else if (result.spares > 0) {
                    hop.spared = true;
                    hop.vx = 0;
                    hop.x = 170;
                    hop.y = 200;
                }
            } else if (key === 'phantasma') {
                const ghost = this.monsters.phantasma;
                if (result.kills > 0) {
                    ghost.alive = false;
                    ghost.defeated = true;
                } else if (result.spares > 0) {
                    ghost.spared = true;
                    ghost.vx = 0;
                    ghost.x = 440;
                    ghost.y = 200;
                }
            } else if (key === 'ignis') {
                if (result.kills > 0) {
                    this.ignis.defeated = true;
                    this.ignis.spared = false;
                } else if (result.spares > 0) {
                    this.ignis.spared = true;
                    this.ignis.defeated = false;
                    this.ignis.x = 220;
                    this.ignis.y = 170;
                }
            } else if (key === 'wisp') {
                if (result.kills > 0) {
                    this.wisp.alive = false;
                    this.wisp.defeated = true;
                } else if (result.spares > 0) {
                    this.wisp.spared = true;
                    this.wisp.vx = 0;
                    this.wisp.x = 420;
                    this.wisp.baseY = 220;
                }
            }

            // Post-battle grace: ignore touch encounters briefly and push the
            // player away from whatever they just fought. Without this, fleeing
            // a battle leaves the player standing on the monster and the next
            // frame re-triggers the fight (soft-lock loop).
            this.encounterCooldown = 1.5;
            this.postBattleMonsterKey = key;
            this.nudgePlayerFromMonster(key);

            // Autosave after every resolved battle so progress survives a
            // closed tab even if the player never touches a SAVE star.
            this.autosave();
        }

        /**
         * Move the player a safe distance away from a monster after a battle
         * so the encounter cannot immediately re-fire.
         */
        nudgePlayerFromMonster(monsterKey) {
            const key = String(monsterKey || '').toLowerCase();
            let target = null;

            if (key === 'hopkins') target = this.monsters.hopkins;
            else if (key === 'phantasma') target = this.monsters.phantasma;
            else if (key === 'ignis') target = this.ignis;
            else if (key === 'wisp') target = this.wisp;

            if (!target) return;

            const p = this.player;
            const dx = p.x - target.x;
            const dy = p.y - target.y;
            const dist = Math.hypot(dx, dy) || 1;

            // If already clear of the encounter radius, leave the player be.
            if (dist >= 48) return;

            const push = 52 - dist;
            const nx = (dx / dist) * push;
            const ny = (dy / dist) * push;

            // Clamp inside the playable floor area (40..600 x 100..420).
            p.x = Math.max(56, Math.min(584, p.x + nx));
            p.y = Math.max(116, Math.min(404, p.y + ny));
            p.isMoving = false;
        }

        /**
         * Claim a treasure: grants an item, EXP, and gold once.
         *
         * Supports the original vault chest (no argument → uses
         * `treasureClaimed` / `treasureReward`) and per-room custom rewards
         * declared on the inspectable (`item.reward`), tracked in
         * `claimedRewards` keyed by "roomId:id".
         *
         * @param {object} [item] Inspectable that declared `isTreasure: true`
         */
        claimTreasure(item) {
            // Classic vault chest (no explicit inspectable passed)
            if (!item) {
                if (this.treasureClaimed) {
                    this.setDialogue(['* The empty chest stands open. Its gift is already yours.'], 'narrator');
                    return;
                }
                this.treasureClaimed = true;
                this.grantReward(this.treasureReward, '* You open the weathered chest...');
                this.autosave();
                return;
            }

            const key = String(this.currentRoomId) + ':' + String(item.id || 'chest');
            if (this.claimedRewards[key]) {
                const already = typeof item.dialogue === 'function' ? item.dialogue() : (item.dialogue || []);
                this.setDialogue(already.length ? already : ['* (This stash is already empty.)'], 'narrator');
                return;
            }

            this.claimedRewards[key] = true;
            this.grantReward(item.reward, '* You find a hidden stash...');

            // Show the item's own dialogue if it supplied any, else a summary.
            const lines = typeof item.dialogue === 'function' ? item.dialogue() : (item.dialogue || []);
            if (!lines || lines.length === 0) {
                const r = item.reward || {};
                this.setDialogue([
                    '* You find a hidden stash!',
                    `* Inside: ${r.item || 'a small treasure'}!`
                ], 'narrator');
            }

            this.autosave();
        }

        /**
         * Apply a reward bundle (item / exp / gold) to the player with the
         * given flavour lead-in.
         *
         * @param {object} [reward]
         * @param {string} [lead]
         */
        grantReward(reward, lead) {
            const r = reward || {};
            playAudioChime('save');

            if (r.item && this.player.inventory.length < 8) {
                this.player.inventory.push(r.item);
            }
            if (r.exp) {
                this.player.exp = (this.player.exp || 0) + r.exp;
            }
            if (r.gold) {
                this.player.gold = (this.player.gold || 0) + r.gold;
            }

            this.setDialogue([
                lead || '* You found something!',
                `* Inside: ${r.item || 'a small treasure'}!`,
                `* You gained ${r.exp || 0} EXP and ${r.gold || 0} GOLD.`
            ], 'narrator');
        }

        /**
         * Use a healing spring: restores full HP once per room+id.
         *
         * @param {object} item Inspectable that declared `isSpring: true`
         */
        useSpring(item) {
            const key = String(this.currentRoomId) + ':' + String(item.id || 'spring');
            const lines = typeof item.dialogue === 'function' ? item.dialogue() : (item.dialogue || []);

            if (this.claimedSprings[key]) {
                this.setDialogue(['* The spring is calm now. (Already restored here.)'], 'narrator');
                return;
            }

            this.claimedSprings[key] = true;
            this.player.hp = this.player.maxHp;
            playAudioChime('heal');
            this.setDialogue(lines, 'narrator');
            this.autosave();
        }

        /**
         * Update Player LV and Max HP
         */
        updatePlayerLevel() {
            const kills = this.player.kills;
            if (kills === 0) {
                this.player.lv = 1;
            } else if (kills === 1) {
                this.player.lv = 2;
            } else if (kills === 2) {
                this.player.lv = 3;
            } else {
                this.player.lv = 4;
            }
            this.player.maxHp = 20 + (this.player.lv - 1) * 4;
            this.player.hp = Math.min(this.player.hp, this.player.maxHp);
        }

        /**
         * Trigger Ending Sequence when stepping through the Grand Gate
         */
        triggerEnding() {
            let route = 'neutral';
            if (this.player.kills === 0 && this.player.spares >= 1) {
                route = 'true_pacifist';
            } else if (this.player.kills >= 3) {
                route = 'genocide';
            }

            if (typeof this.onGameComplete === 'function') {
                this.onGameComplete({
                    route,
                    player: { ...this.player },
                    playtimeSeconds: this.playtimeSeconds
                });
            }
        }

        /**
         * Open the SAVE Star dialog
         */
        openSavePrompt() {
            playAudioChime('bell');
            const roomName = this.rooms[this.currentRoomId] ? this.rooms[this.currentRoomId].name : 'Ruins';

            this.state = OVERWORLD_STATES.SAVE_PROMPT;
            this.savePrompt.active = true;
            this.savePrompt.selectedIndex = 0;
            this.savePrompt.savedMessageTimer = 0;
            this.savePrompt.isSaved = false;
            this.savePrompt.roomName = roomName;

            // Full heal on touching the save star!
            this.player.hp = this.player.maxHp;
            playAudioChime('heal');
        }

        /**
         * Update SAVE Prompt
         */
        updateSavePrompt(input, dt) {
            const sp = this.savePrompt;

            if (sp.isSaved) {
                sp.savedMessageTimer += dt;
                if (input.confirm && !this.prevInput.confirm) {
                    this.closeSavePrompt();
                }
                return;
            }

            // Left / Right toggle between [SAVE] and [RETURN]
            if ((input.left && !this.prevInput.left) || (input.right && !this.prevInput.right)) {
                sp.selectedIndex = 1 - sp.selectedIndex;
                playAudioChime('graze');
            }

            // [Z / Enter] Confirm
            if (input.confirm && !this.prevInput.confirm) {
                if (sp.selectedIndex === 0) {
                    // SAVE chosen
                    this.performSave();
                } else {
                    // RETURN chosen
                    this.closeSavePrompt();
                }
            }

            // [X / Shift] Cancel
            if (input.cancel && !this.prevInput.cancel) {
                this.closeSavePrompt();
            }
        }

        /**
         * Build a complete, rich save payload.
         *
         * Flat fields drive the leaderboard/validation; the nested engine
         * snapshot (player, roomId, puzzle, monsters, ignis) lets CONTINUE
         * restore real progress — puzzle state and defeated creatures.
         *
         * @param {string} slotName Target slot ("FRISK" manual, "FRISK_auto" autosave)
         */
        buildSavePayload(slotName) {
            const snapshot = this.serializeState();
            return {
                // Target slot (autosave uses a distinct slot so it never
                // clobbers the player's manual save)
                slot: slotName || this.player.name,
                // Flat fields (leaderboard + server validation)
                player_name: this.player.name,
                lv: this.player.lv,
                hp: this.player.hp,
                room_id: this.currentRoomId,
                kills: this.player.kills,
                spares: this.player.spares,
                playtime_seconds: Math.floor(this.playtimeSeconds),
                inventory: [...this.player.inventory],
                gold: this.player.gold,
                exp: this.player.exp,
                puzzle_solved: this.puzzleSolved,
                treasure_claimed: this.treasureClaimed,
                claimed_rewards: { ...this.claimedRewards },
                claimed_springs: { ...this.claimedSprings },
                visited_rooms: { ...this.visitedRooms },
                journal: {
                    seenMonsters: { ...this.journal.seenMonsters },
                    readLore: { ...this.journal.readLore }
                },
                // Rich nested snapshot (full restore fidelity)
                player: snapshot.player,
                roomId: snapshot.roomId,
                puzzleSequence: snapshot.puzzleSequence,
                monsters: snapshot.monsters,
                ignis: snapshot.ignis,
                dp: this.player.dp || 0
            };
        }

        /**
         * Autosave slot key for a given player name.
         */
        autosaveSlotName(name) {
            return (name || this.player.name) + '_auto';
        }

        /**
         * Perform Save to Backend API and Local Storage (manual slot)
         */
        performSave() {
            playAudioChime('save');
            this.savePrompt.isSaved = true;

            const saveData = this.buildSavePayload(this.player.name);

            // LocalStorage sync (manual slot key)
            try {
                if (typeof localStorage !== 'undefined') {
                    localStorage.setItem('undertale_save_' + this.player.name, JSON.stringify(saveData));
                }
            } catch (_) {}

            // External callback for FlightPHP POST /api/game/save
            if (typeof this.onSave === 'function') {
                this.onSave(saveData);
            }
        }

        /**
         * Silent autosave at safe checkpoints (room transitions, battle end).
         *
         * Writes to a dedicated "<name>_auto" slot so an autosave never
         * overwrites the player's manual save. No chime / dialog.
         */
        autosave() {
            if (!this.player || !this.player.name) return;

            const autoSlot = this.autosaveSlotName(this.player.name);
            const saveData = this.buildSavePayload(autoSlot);
            saveData.autosave = true;

            try {
                if (typeof localStorage !== 'undefined') {
                    localStorage.setItem('undertale_autosave_' + this.player.name, JSON.stringify(saveData));
                }
            } catch (_) {}

            if (typeof this.onSave === 'function') {
                this.onSave(saveData);
            }
        }

        closeSavePrompt() {
            this.savePrompt.active = false;
            this.state = OVERWORLD_STATES.EXPLORING;
        }

        /**
         * Open In-Game Menu [C]
         */
        openMenu() {
            playAudioChime('graze');
            this.state = OVERWORLD_STATES.MENU;
            this.menu.active = true;
            this.menu.category = 'main';
            this.menu.selectedIndex = 0;
            this.menu.itemIndex = 0;
        }

        /**
         * Update In-Game Menu
         */
        updateMenu(input, dt) {
            const m = this.menu;

            if (m.category === 'main') {
                if (input.up && !this.prevInput.up) {
                    m.selectedIndex = (m.selectedIndex - 1 + 4) % 4;
                    playAudioChime('graze');
                }
                if (input.down && !this.prevInput.down) {
                    m.selectedIndex = (m.selectedIndex + 1) % 4;
                    playAudioChime('graze');
                }

                if (input.confirm && !this.prevInput.confirm) {
                    if (m.selectedIndex === 0) {
                        // ITEM
                        m.category = 'item';
                        m.itemIndex = 0;
                    } else if (m.selectedIndex === 1) {
                        // STAT
                        m.category = 'stat';
                    } else if (m.selectedIndex === 2) {
                        // JOURNAL
                        m.category = 'journal';
                        m.journalTab = 0;
                        m.journalScroll = 0;
                    } else if (m.selectedIndex === 3) {
                        // CLOSE
                        this.closeMenu();
                    }
                }

                if ((input.cancel && !this.prevInput.cancel) || (input.menu && !this.prevInput.menu)) {
                    this.closeMenu();
                }
            } else if (m.category === 'item') {
                const inv = this.player.inventory;
                if (inv.length === 0) {
                    if ((input.confirm && !this.prevInput.confirm) || (input.cancel && !this.prevInput.cancel)) {
                        m.category = 'main';
                    }
                    return;
                }

                if (input.up && !this.prevInput.up) {
                    m.itemIndex = (m.itemIndex - 1 + inv.length) % inv.length;
                    playAudioChime('graze');
                }
                if (input.down && !this.prevInput.down) {
                    m.itemIndex = (m.itemIndex + 1) % inv.length;
                    playAudioChime('graze');
                }

                if (input.confirm && !this.prevInput.confirm) {
                    // Use item
                    const item = inv[m.itemIndex];
                    let healAmt = 10;
                    if (item === 'Butterscotch Pie') healAmt = 20;

                    this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
                    playAudioChime('heal');
                    inv.splice(m.itemIndex, 1);
                    m.category = 'main';
                    this.setDialogue([`* You consumed the ${item}.`, `* Restored ${healAmt} HP!`], 'narrator');
                }

                if (input.cancel && !this.prevInput.cancel) {
                    m.category = 'main';
                }
            } else if (m.category === 'stat') {
                if ((input.confirm && !this.prevInput.confirm) || (input.cancel && !this.prevInput.cancel)) {
                    m.category = 'main';
                }
            } else if (m.category === 'journal') {
                this.updateJournal(input);
            }
        }

        /**
         * Journal navigation: [left/right] switch tabs, [up/down] scroll.
         */
        updateJournal(input) {
            const m = this.menu;

            if (input.cancel && !this.prevInput.cancel) {
                m.category = 'main';
                playAudioChime('graze');
                return;
            }

            // Left / Right cycle tabs (Rooms -> Monsters -> Lore)
            if ((input.left && !this.prevInput.left)) {
                m.journalTab = (m.journalTab - 1 + 3) % 3;
                m.journalScroll = 0;
                playAudioChime('graze');
            }
            if ((input.right && !this.prevInput.right)) {
                m.journalTab = (m.journalTab + 1) % 3;
                m.journalScroll = 0;
                playAudioChime('graze');
            }

            const rows = this.journalRowCount(m.journalTab);
            if (input.up && !this.prevInput.up) {
                m.journalScroll = Math.max(0, m.journalScroll - 1);
                playAudioChime('graze');
            }
            if (input.down && !this.prevInput.down) {
                m.journalScroll = Math.min(Math.max(0, rows - 1), m.journalScroll + 1);
                playAudioChime('graze');
            }
        }

        /**
         * Number of rows in a journal tab (for scroll clamping).
         */
        journalRowCount(tab) {
            const roomIds = Object.keys(this.visitedRooms).map(Number).sort((a, b) => a - b);
            const monsterKeys = Object.keys(this.journal.seenMonsters).sort();
            const loreKeys = Object.keys(this.journal.readLore).sort();
            if (tab === 0) return roomIds.length;
            if (tab === 1) return monsterKeys.length;
            return loreKeys.length;
        }

        closeMenu() {
            this.menu.active = false;
            this.state = OVERWORLD_STATES.EXPLORING;
        }

        /**
         * Set Dialogue text with typewriter synthesis
         */
        setDialogue(lines, speaker = 'narrator', onFinish = null) {
            this.dialogueQueue = Array.isArray(lines) ? [...lines] : [String(lines || '')];
            this.dialogueSpeaker = speaker;
            this.onDialogueFinish = onFinish;
            this.state = OVERWORLD_STATES.DIALOGUE;
            this.advanceDialogue();
        }

        advanceDialogue() {
            if (this.dialogueQueue.length === 0) {
                this.state = OVERWORLD_STATES.EXPLORING;
                if (typeof this.onDialogueFinish === 'function') {
                    const cb = this.onDialogueFinish;
                    this.onDialogueFinish = null;
                    cb();
                }
                return;
            }

            this.currentDialogueText = this.dialogueQueue.shift();
            this.dialogueDisplayed = '';
            this.dialogueCharIndex = 0;
            this.dialogueTimer = 0;
            this.isDialogueComplete = false;
        }

        updateDialogue(input, dt) {
            const text = this.currentDialogueText;

            if (!this.isDialogueComplete) {
                // Holding Cancel / Shift speeds up typewriter
                const speed = input.cancel ? this.dialogueCharSpeed * 0.25 : this.dialogueCharSpeed;
                this.dialogueTimer += dt;

                while (this.dialogueTimer >= speed && this.dialogueCharIndex < text.length) {
                    this.dialogueTimer -= speed;
                    this.dialogueCharIndex++;
                    this.dialogueDisplayed = text.substring(0, this.dialogueCharIndex);

                    // Vocal bleep per character
                    const char = text[this.dialogueCharIndex - 1];
                    if (char !== ' ' && char !== '\n' && (this.dialogueCharIndex % 2 === 0)) {
                        playAudioBleep(this.dialogueSpeaker);
                    }
                }

                if (this.dialogueCharIndex >= text.length) {
                    this.isDialogueComplete = true;
                }

                // Press confirm to instantly skip to end of sentence
                if (input.confirm && !this.prevInput.confirm) {
                    this.dialogueCharIndex = text.length;
                    this.dialogueDisplayed = text;
                    this.isDialogueComplete = true;
                    return;
                }
            } else {
                // Confirm advances to next line
                if (input.confirm && !this.prevInput.confirm) {
                    this.advanceDialogue();
                }
            }
        }

        /**
         * Update ambient particle systems
         */
        updateParticles(dt) {
            this.particles.forEach(pt => {
                pt.x += pt.vx * dt;
                pt.y += pt.vy * dt;
                pt.life += dt;

                if (pt.y < 0 || pt.life > pt.maxLife) {
                    pt.x = Math.random() * 640;
                    pt.y = 480 + 10;
                    pt.life = 0;
                }
            });
        }

        /**
         * Parse controller & keyboard inputs
         */
        parseInput(input) {
            if (!input) {
                return {
                    up: false, down: false, left: false, right: false,
                    confirm: false, cancel: false, menu: false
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
            const confirm = Boolean(
                input.confirm || input.KeyZ || input.z || input.Z || input.Enter ||
                keys.KeyZ || keys.z || keys.Z || keys.Enter
            );
            const cancel = Boolean(
                input.cancel || input.KeyX || input.x || input.X || input.Shift ||
                input.ShiftLeft || input.ShiftRight ||
                keys.KeyX || keys.x || keys.X || keys.ShiftLeft || keys.ShiftRight
            );
            const menu = Boolean(
                input.menu || input.KeyC || input.c || input.C || input.Control ||
                input.ControlLeft || input.ControlRight ||
                keys.KeyC || keys.c || keys.C || keys.ControlLeft || keys.ControlRight
            );

            return { up, down, left, right, confirm, cancel, menu };
        }

        // ==========================================
        // CANVAS 2D RENDERING PIPELINE (640x480)
        // ==========================================

        /**
         * Render Overworld Room, Entities, UI, and Dialogues
         */
        render(ctx) {
            if (!ctx) return;

            // Clear screen
            ctx.fillStyle = '#0a0512';
            ctx.fillRect(0, 0, 640, 480);

            // 1. Room Floor & Walls
            this.renderRoomBackground(ctx);

            // 2. Room Props & Puzzle Elements
            this.renderRoomProps(ctx);

            // 3. Save Stars
            this.renderSaveStars(ctx);

            // 4. Depth-Sorted Characters (Player & Monsters)
            this.renderCharacters(ctx);

            // 5. Ambient Particles
            this.renderParticles(ctx);

            // 6. Dialogue Box
            if (this.state === OVERWORLD_STATES.DIALOGUE) {
                this.renderDialogueBox(ctx);
            }

            // 7. SAVE Prompt Dialog
            if (this.state === OVERWORLD_STATES.SAVE_PROMPT) {
                this.renderSaveDialog(ctx);
            }

            // 8. In-Game Menu
            if (this.state === OVERWORLD_STATES.MENU) {
                this.renderMenu(ctx);
            }

            // 9. Room Transition Fade
            if (this.state === OVERWORLD_STATES.TRANSITION && this.transitionAlpha > 0) {
                ctx.fillStyle = `rgba(0, 0, 0, ${this.transitionAlpha})`;
                ctx.fillRect(0, 0, 640, 480);
            }

            // 10. Mini-map (exploration aid), hidden during menus/dialogue
            if (this.state === OVERWORLD_STATES.EXPLORING || this.state === OVERWORLD_STATES.TRANSITION) {
                this.renderMiniMap(ctx);
            }
        }

        /**
         * Mini-map of the Sunken Ruins, drawn top-right.
         *
         * Only visited rooms are revealed; the current room pulses. Layout is a
         * hand-tuned grid that mirrors the in-game compass directions.
         */
        renderMiniMap(ctx) {
            // Grid coordinates (col, row) for each room on the mini-map
            const layout = {
                1: { c: 0, r: 1, name: 'Petal Bed' },
                2: { c: 1, r: 1, name: 'Hall of Prism' },
                3: { c: 2, r: 1, name: 'Crossroad' },
                4: { c: 3, r: 1, name: 'Hearth' },
                5: { c: 2, r: 0, name: 'Vault' },
                6: { c: 2, r: 2, name: 'Cavern' },
                7: { c: 3, r: 2, name: 'Library' },
                8: { c: 1, r: 2, name: 'Grotto' },
                9: { c: 1, r: 3, name: 'Spring' },
                10: { c: 2, r: 3, name: 'Shrine' }
            };

            const cell = 24;
            const pad = 6;
            const cols = 4;
            const rows = 4;
            const panelW = cols * cell + pad * 2;
            const panelH = rows * cell + pad * 2 + 14;
            const px = 640 - panelW - 10;
            const py = 10;

            // Panel background
            ctx.fillStyle = 'rgba(6, 10, 16, 0.78)';
            ctx.fillRect(px, py, panelW, panelH);
            ctx.strokeStyle = 'rgba(76, 50, 110, 0.9)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px, py, panelW, panelH);

            // Title
            ctx.fillStyle = '#8b9bb4';
            ctx.font = '9px "Courier New", monospace';
            ctx.textAlign = 'left';
            ctx.fillText('MAP', px + pad, py + 10);

            const pulse = 0.5 + Math.sin(this.playtimeSeconds * 4) * 0.5;

            // Draw connection lines + room cells for visited rooms
            for (const idStr of Object.keys(layout)) {
                const id = Number(idStr);
                const L = layout[id];
                const cx = px + pad + L.c * cell + cell / 2;
                const cy = py + 14 + pad + L.r * cell + cell / 2;
                const visited = !!this.visitedRooms[id];
                const isCurrent = (id === this.currentRoomId);

                if (!visited && !isCurrent) {
                    // Unknown room: faint dotted square
                    ctx.strokeStyle = 'rgba(90, 100, 120, 0.25)';
                    ctx.strokeRect(cx - 8, cy - 6, 16, 12);
                    continue;
                }

                // Connections to adjacent visited rooms
                const room = this.rooms[id];
                if (room && room.doors) {
                    ctx.strokeStyle = 'rgba(140, 160, 190, 0.5)';
                    ctx.lineWidth = 1;
                    room.doors.forEach(d => {
                        const tL = layout[d.targetRoom];
                        if (!tL) return;
                        if (!this.visitedRooms[d.targetRoom] && d.targetRoom !== this.currentRoomId) return;
                        const tx = px + pad + tL.c * cell + cell / 2;
                        const ty = py + 14 + pad + tL.r * cell + cell / 2;
                        ctx.beginPath();
                        ctx.moveTo(cx, cy);
                        ctx.lineTo(tx, ty);
                        ctx.stroke();
                    });
                }

                // Room cell
                let fill = '#221a34';
                if (isCurrent) {
                    fill = `rgba(255, 235, 59, ${0.55 + pulse * 0.4})`;
                } else if (visited) {
                    fill = '#3a2d55';
                }
                ctx.fillStyle = fill;
                ctx.fillRect(cx - 8, cy - 6, 16, 12);
                ctx.strokeStyle = isCurrent ? '#ffeb3b' : '#6a5a90';
                ctx.lineWidth = 1;
                ctx.strokeRect(cx - 8, cy - 6, 16, 12);

                // Room number
                ctx.fillStyle = isCurrent ? '#1a1a1a' : '#c8b8e8';
                ctx.font = '8px "Courier New", monospace';
                ctx.textAlign = 'center';
                ctx.fillText(String(id), cx, cy + 3);
            }

            // Current room name label
            const cur = layout[this.currentRoomId];
            ctx.textAlign = 'center';
            ctx.fillStyle = '#e7ecf3';
            ctx.font = '8px "Courier New", monospace';
            ctx.fillText(cur ? cur.name : '', px + panelW / 2, py + panelH - 4);
        }

        /**
         * Render Room Background, Stone Pavers & Walls
         */
        renderRoomBackground(ctx) {
            const roomId = this.currentRoomId;

            // Floor Color
            ctx.fillStyle = '#211533';
            ctx.fillRect(40, 100, 560, 320);

            // Retro Stone Floor Grid Pavers (32x32)
            ctx.strokeStyle = '#2d1d44';
            ctx.lineWidth = 1;
            for (let x = 40; x < 600; x += 32) {
                ctx.beginPath();
                ctx.moveTo(x, 100);
                ctx.lineTo(x, 420);
                ctx.stroke();
            }
            for (let y = 100; y < 420; y += 32) {
                ctx.beginPath();
                ctx.moveTo(40, y);
                ctx.lineTo(600, y);
                ctx.stroke();
            }

            // Upper Stone Wall Bricks
            ctx.fillStyle = '#3a2555';
            ctx.fillRect(0, 0, 640, 100);

            // Wall Decorative Ledge & Shadow
            ctx.fillStyle = '#4c326e';
            ctx.fillRect(0, 96, 640, 6);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(40, 102, 560, 14);

            // Bottom Wall
            ctx.fillStyle = '#2b1a40';
            ctx.fillRect(0, 420, 640, 60);
            ctx.fillStyle = '#3d255a';
            ctx.fillRect(0, 420, 640, 4);

            // Left & Right Walls
            ctx.fillStyle = '#311e49';
            ctx.fillRect(0, 0, 40, 480);
            ctx.fillRect(600, 0, 40, 480);

            // Doorway Openings
            this.renderDoorways(ctx, roomId);
        }

        /**
         * Render Archway Doorways based on Room ID
         */
        renderDoorways(ctx, roomId) {
            // East Doorway Archway
            if (roomId === 1 || roomId === 2 || roomId === 3 || roomId === 6) {
                ctx.fillStyle = '#0e0817';
                ctx.fillRect(596, 210, 44, 100);
                ctx.strokeStyle = '#4c326e';
                ctx.strokeRect(596, 210, 44, 100);
            }

            // West Doorway Archway
            if (roomId === 2 || roomId === 3 || roomId === 4 || roomId === 7) {
                ctx.fillStyle = '#0e0817';
                ctx.fillRect(0, 210, 44, 100);
                ctx.strokeStyle = '#4c326e';
                ctx.strokeRect(0, 210, 44, 100);
            }

            // North Doorways: vault (3), cavern (6), grotto (8), spring (9)
            if (roomId === 3 || roomId === 6 || roomId === 8 || roomId === 9) {
                ctx.fillStyle = '#0e0817';
                ctx.fillRect(250, 0, 140, 104);
                ctx.strokeStyle = '#4c326e';
                ctx.strokeRect(250, 0, 140, 104);
                // Faint vault/grotto glow
                ctx.fillStyle = 'rgba(255, 215, 0, 0.06)';
                ctx.fillRect(260, 0, 120, 100);
            }

            // South Doorways: vault back to 3 (5), crossroad→cavern (3),
            // grotto→spring (8), spring/whispering back (9 & 6 opening handled below)
            if (roomId === 5 || roomId === 9) {
                ctx.fillStyle = '#0e0817';
                ctx.fillRect(270, 416, 100, 64);
                ctx.strokeStyle = '#4c326e';
                ctx.strokeRect(270, 416, 100, 64);
            }

            // Room 3 south door to Whispering Cavern (wider opening)
            if (roomId === 3) {
                ctx.fillStyle = '#0e0817';
                ctx.fillRect(240, 416, 160, 64);
                ctx.strokeStyle = '#4c326e';
                ctx.strokeRect(240, 416, 160, 64);
            }

            // Room 2 south door to Crystal Grotto
            if (roomId === 2) {
                ctx.fillStyle = '#0e0817';
                ctx.fillRect(220, 416, 200, 64);
                ctx.strokeStyle = '#4c326e';
                ctx.strokeRect(220, 416, 200, 64);
            }

            // Room 6 south gate to the Sunken Shrine (iron portcullis look)
            if (roomId === 6) {
                const hasKey = Array.isArray(this.player.inventory)
                    && this.player.inventory.indexOf('Rusty Key') !== -1;
                ctx.fillStyle = hasKey ? '#0e0817' : '#2a1010';
                ctx.fillRect(220, 416, 200, 64);
                ctx.strokeStyle = hasKey ? '#4c326e' : '#c0392b';
                ctx.lineWidth = 2;
                ctx.strokeRect(220, 416, 200, 64);
                if (!hasKey) {
                    // Portcullis bars
                    ctx.strokeStyle = '#7a2f28';
                    ctx.lineWidth = 3;
                    for (let bx = 240; bx <= 400; bx += 20) {
                        ctx.beginPath();
                        ctx.moveTo(bx, 420);
                        ctx.lineTo(bx, 478);
                        ctx.stroke();
                    }
                }
            }

            // Room 10 north gate back to the Cavern
            if (roomId === 10) {
                ctx.fillStyle = '#0e0817';
                ctx.fillRect(220, 0, 200, 100);
                ctx.strokeStyle = '#6a5a90';
                ctx.lineWidth = 2;
                ctx.strokeRect(220, 0, 200, 100);
            }

            // Room 4: North Grand Surface Gate
            if (roomId === 4) {
                const isOpen = (this.ignis.defeated || this.ignis.spared);
                ctx.fillStyle = isOpen ? '#fff9e6' : '#1a0d05';
                ctx.fillRect(260, 50, 120, 52);

                // Golden archway pillar trim
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 3;
                ctx.strokeRect(260, 50, 120, 52);

                if (isOpen) {
                    // Radiant sunlight rays pouring into the room
                    const grad = ctx.createLinearGradient(320, 100, 320, 240);
                    grad.addColorStop(0, 'rgba(255, 245, 200, 0.45)');
                    grad.addColorStop(1, 'rgba(255, 245, 200, 0)');
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.moveTo(250, 102);
                    ctx.lineTo(390, 102);
                    ctx.lineTo(440, 240);
                    ctx.lineTo(200, 240);
                    ctx.closePath();
                    ctx.fill();
                } else {
                    // Burning Barrier Flames
                    ctx.fillStyle = 'rgba(255, 80, 0, 0.8)';
                    for (let f = 0; f < 10; f++) {
                        const fx = 265 + f * 11;
                        const fh = 12 + Math.sin(this.playtimeSeconds * 8 + f) * 6;
                        ctx.fillRect(fx, 100 - fh, 8, fh);
                    }
                }
            }
        }

        /**
         * Render Room Props, Puzzle Plates, Pillars, and Tablets
         */
        renderRoomProps(ctx) {
            const roomId = this.currentRoomId;

            // === ROOM 1: Golden Petal Bed & Delta Rune Pillar ===
            if (roomId === 1) {
                // Golden Flowerbed
                ctx.fillStyle = '#e5b800';
                ctx.beginPath();
                ctx.ellipse(155, 275, 55, 38, 0, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#ffd700';
                for (let i = 0; i < 18; i++) {
                    const fx = 120 + (i % 6) * 16 + ((i * 7) % 11);
                    const fy = 250 + Math.floor(i / 6) * 16 + ((i * 5) % 9);
                    ctx.fillRect(fx, fy, 4, 4);
                    ctx.fillStyle = '#fff066';
                    ctx.fillRect(fx + 1, fy + 1, 2, 2);
                    ctx.fillStyle = '#ffd700';
                }

                // Delta Rune Stone Pillar
                ctx.fillStyle = '#5c437a';
                ctx.fillRect(300, 70, 44, 45);
                ctx.fillStyle = '#7a5a9e';
                ctx.fillRect(296, 64, 52, 8); // Pillar capital

                // Delta Rune Emblem (Winged orb above 3 triangles)
                ctx.fillStyle = '#ffffbb';
                ctx.beginPath();
                ctx.arc(322, 85, 4, 0, Math.PI * 2);
                ctx.fill();
                // 3 Triangles
                ctx.fillRect(315, 96, 4, 4);
                ctx.fillRect(325, 96, 4, 4);
                ctx.fillRect(320, 104, 4, 4);
            }

            // === ROOM 2: 3-Plate Color Puzzle & Iron Portcullis ===
            if (roomId === 2) {
                // Riddle Inscription Tablet
                ctx.fillStyle = '#4c3568';
                ctx.fillRect(295, 78, 50, 24);
                ctx.strokeStyle = '#d2b4de';
                ctx.lineWidth = 1;
                ctx.strokeRect(295, 78, 50, 24);
                ctx.fillStyle = '#e8d8f8';
                ctx.fillRect(302, 84, 36, 2);
                ctx.fillRect(302, 89, 28, 2);
                ctx.fillRect(302, 94, 32, 2);

                // 3 Pressure Plates
                const plates = this.rooms[2].plates;
                plates.forEach(p => {
                    const px = p.x - p.width / 2;
                    const py = p.y - p.height / 2;

                    ctx.fillStyle = p.pressed ? p.glow : p.color;
                    ctx.fillRect(px, py, p.width, p.height);

                    // Inner border / depression shadow
                    ctx.strokeStyle = p.pressed ? '#ffffff' : '#111111';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(px, py, p.width, p.height);

                    // Center rune symbol
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(p.x - 3, p.y - 3, 6, 6);

                    // Glow aura if active
                    if (p.pressed) {
                        ctx.strokeStyle = p.glow;
                        ctx.lineWidth = 4;
                        ctx.strokeRect(px - 2, py - 2, p.width + 4, p.height + 4);
                    }
                });

                // Iron Portcullis Gate
                const gateH = this.puzzleSolved ? 18 : 100;
                ctx.fillStyle = '#555566';
                ctx.fillRect(594, 210, 12, gateH);
                ctx.strokeStyle = '#222228';
                ctx.lineWidth = 2;
                for (let b = 215; b < 210 + gateH; b += 12) {
                    ctx.beginPath();
                    ctx.moveTo(594, b);
                    ctx.lineTo(606, b);
                    ctx.stroke();
                }
            }

            // === ROOM 3: Pillars & Ambient Echoes ===
            if (roomId === 3) {
                // Stone Pillars
                const pillars = [
                    { x: 170, y: 120 }, { x: 430, y: 120 },
                    { x: 170, y: 300 }, { x: 430, y: 300 }
                ];
                pillars.forEach(pil => {
                    ctx.fillStyle = '#4c3568';
                    ctx.fillRect(pil.x, pil.y, 40, 50);
                    ctx.fillStyle = '#6a4a90';
                    ctx.fillRect(pil.x - 4, pil.y - 6, 48, 8);
                    ctx.fillStyle = '#301f44';
                    ctx.fillRect(pil.x - 4, pil.y + 48, 48, 6);
                });
            }

            // === ROOM 4: Torches & Braziers ===
            if (roomId === 4) {
                const torches = [
                    { x: 215, y: 95 },
                    { x: 410, y: 95 }
                ];
                torches.forEach(t => {
                    // Brazier Stand
                    ctx.fillStyle = '#555566';
                    ctx.fillRect(t.x, t.y, 14, 18);

                    // Warm light aura
                    const glow = ctx.createRadialGradient(t.x + 7, t.y, 4, t.x + 7, t.y, 45);
                    glow.addColorStop(0, 'rgba(255, 140, 0, 0.45)');
                    glow.addColorStop(1, 'rgba(255, 140, 0, 0)');
                    ctx.fillStyle = glow;
                    ctx.beginPath();
                    ctx.arc(t.x + 7, t.y, 45, 0, Math.PI * 2);
                    ctx.fill();

                    // Flame
                    ctx.fillStyle = '#ff3300';
                    ctx.fillRect(t.x + 3, t.y - 8, 8, 10);
                    ctx.fillStyle = '#ffaa00';
                    ctx.fillRect(t.x + 5, t.y - 6, 4, 6);
                });

                // Ignis Mound of Ashes (if defeated)
                if (this.ignis.defeated) {
                    ctx.fillStyle = '#444444';
                    ctx.beginPath();
                    ctx.ellipse(320, 210, 16, 8, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#ff4400';
                    ctx.fillRect(318, 208, 3, 2);
                }
            }

            // === ROOM 5: The Hidden Vault — Plaque & Treasure Chest ===
            if (roomId === 5) {
                // Warm vault ambience glow
                const vaultGlow = ctx.createRadialGradient(320, 260, 20, 320, 260, 240);
                vaultGlow.addColorStop(0, 'rgba(255, 215, 0, 0.12)');
                vaultGlow.addColorStop(1, 'rgba(255, 215, 0, 0)');
                ctx.fillStyle = vaultGlow;
                ctx.fillRect(40, 100, 560, 320);

                // Tarnished plaque on the north wall
                ctx.fillStyle = '#6b5a2e';
                ctx.fillRect(250, 80, 140, 40);
                ctx.strokeStyle = '#caa53d';
                ctx.lineWidth = 2;
                ctx.strokeRect(250, 80, 140, 40);
                ctx.fillStyle = '#2a2410';
                for (let ly = 92; ly <= 106; ly += 7) {
                    ctx.fillRect(262, ly, 116, 2);
                }

                // Treasure Chest
                const chestX = 300;
                const chestY = 250;
                const isOpen = this.treasureClaimed;

                // Chest body
                ctx.fillStyle = isOpen ? '#4a3a1a' : '#7a5c24';
                ctx.fillRect(chestX, chestY, 44, 30);
                ctx.strokeStyle = '#caa53d';
                ctx.lineWidth = 2;
                ctx.strokeRect(chestX, chestY, 44, 30);

                if (isOpen) {
                    // Open lid tilted back
                    ctx.fillStyle = '#5a4520';
                    ctx.fillRect(chestX - 4, chestY - 12, 52, 12);
                    ctx.strokeRect(chestX - 4, chestY - 12, 52, 12);
                    // Empty interior shadow
                    ctx.fillStyle = '#1a1408';
                    ctx.fillRect(chestX + 4, chestY + 4, 36, 20);
                } else {
                    // Closed lid
                    ctx.fillStyle = '#8a6a2c';
                    ctx.fillRect(chestX, chestY - 12, 44, 14);
                    ctx.strokeRect(chestX, chestY - 12, 44, 14);
                    // Lock plate + sparkle
                    ctx.fillStyle = '#ffd700';
                    ctx.fillRect(chestX + 18, chestY - 4, 8, 10);
                    const sparkle = Math.sin(this.playtimeSeconds * 4) > 0 ? 1 : 0;
                    if (sparkle) {
                        ctx.fillStyle = '#fffde7';
                        ctx.fillRect(chestX + 40, chestY - 20, 4, 4);
                        ctx.fillRect(chestX + 2, chestY - 18, 3, 3);
                    }
                }
            }

            // === ROOM 6: Whispering Cavern — dark pool & rock echo ===
            if (roomId === 6) {
                // Gloomier floor tint
                ctx.fillStyle = 'rgba(10, 6, 20, 0.35)';
                ctx.fillRect(40, 100, 560, 320);

                // Rock formations
                ctx.fillStyle = '#1a1725';
                ctx.fillRect(120, 180, 60, 40);
                ctx.fillRect(460, 300, 70, 40);
                ctx.strokeStyle = '#2e2740';
                ctx.strokeRect(120, 180, 60, 40);
                ctx.strokeRect(460, 300, 70, 40);

                // Still black pool
                ctx.fillStyle = '#05030c';
                ctx.beginPath();
                ctx.ellipse(340, 255, 60, 34, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#3a2f55';
                ctx.lineWidth = 2;
                ctx.stroke();
                // Glimmer beneath surface
                const shimmer = 0.4 + Math.sin(this.playtimeSeconds * 3) * 0.3;
                ctx.fillStyle = `rgba(120, 200, 255, ${shimmer})`;
                ctx.fillRect(332, 248, 16, 3);
            }

            // === ROOM 7: The Forgotten Library — shelves & tomes ===
            if (roomId === 7) {
                // Warm lamp glow
                const lamp = ctx.createRadialGradient(320, 200, 20, 320, 200, 260);
                lamp.addColorStop(0, 'rgba(255, 200, 120, 0.10)');
                lamp.addColorStop(1, 'rgba(255, 200, 120, 0)');
                ctx.fillStyle = lamp;
                ctx.fillRect(40, 100, 560, 320);

                // Bookshelves
                ctx.fillStyle = '#4a3520';
                ctx.fillRect(120, 130, 140, 40);
                ctx.fillRect(380, 130, 140, 40);
                ctx.fillRect(120, 320, 140, 40);
                ctx.fillRect(380, 320, 140, 40);
                // Books (colored spines)
                const spines = ['#8a3b2e', '#2e5c8a', '#3b7a3b', '#8a7a2e', '#6a2e8a'];
                [120, 380].forEach(sx => {
                    [130, 320].forEach(sy => {
                        for (let b = 0; b < 8; b++) {
                            ctx.fillStyle = spines[(b + Math.floor(sy / 10)) % spines.length];
                            ctx.fillRect(sx + 6 + b * 16, sy + 6, 12, 28);
                        }
                    });
                });

                // Open tome display (center)
                ctx.fillStyle = '#d8cba8';
                ctx.fillRect(280, 120, 80, 45);
                ctx.strokeStyle = '#5a4a2e';
                ctx.lineWidth = 2;
                ctx.strokeRect(280, 120, 80, 45);
                ctx.strokeStyle = '#8a7a55';
                ctx.beginPath();
                ctx.moveTo(320, 120);
                ctx.lineTo(320, 165);
                ctx.stroke();

                // Hidden stash (drawn open if already claimed)
                const stashKey = '7:library_shelf';
                const claimed = !!this.claimedRewards[stashKey];
                ctx.fillStyle = claimed ? '#3a2a12' : '#6a5024';
                ctx.fillRect(470, 300, 80, 50);
                ctx.strokeStyle = '#caa53d';
                ctx.strokeRect(470, 300, 80, 50);
                if (!claimed) {
                    const gl = Math.sin(this.playtimeSeconds * 4) > 0;
                    if (gl) {
                        ctx.fillStyle = '#fffde7';
                        ctx.fillRect(505, 315, 6, 6);
                    }
                }
            }

            // === ROOM 8: Crystal Grotto — azure crystals ===
            if (roomId === 8) {
                const glow = ctx.createRadialGradient(320, 240, 20, 320, 240, 260);
                glow.addColorStop(0, 'rgba(80, 180, 255, 0.14)');
                glow.addColorStop(1, 'rgba(80, 180, 255, 0)');
                ctx.fillStyle = glow;
                ctx.fillRect(40, 100, 560, 320);

                // Crystal clusters
                const drawCrystal = (cx, cy, h, col) => {
                    ctx.fillStyle = col;
                    ctx.beginPath();
                    ctx.moveTo(cx, cy - h);
                    ctx.lineTo(cx + 14, cy);
                    ctx.lineTo(cx, cy + 6);
                    ctx.lineTo(cx - 14, cy);
                    ctx.closePath();
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                };
                drawCrystal(125, 175, 34, '#3d8bfd');
                drawCrystal(150, 185, 24, '#5aa0ff');
                drawCrystal(505, 175, 34, '#3d8bfd');
                drawCrystal(480, 185, 24, '#5aa0ff');

                // Central resonance crystal (heal indicator)
                const pulse = 0.5 + Math.sin(this.playtimeSeconds * 3) * 0.3;
                ctx.fillStyle = `rgba(140, 210, 255, ${0.35 + pulse * 0.3})`;
                ctx.beginPath();
                ctx.moveTo(320, 170);
                ctx.lineTo(360, 240);
                ctx.lineTo(320, 300);
                ctx.lineTo(280, 240);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#cfe8ff';
                ctx.lineWidth = 2;
                ctx.stroke();
            }

            // === ROOM 9: The Deep Spring — glowing spring & stele ===
            if (roomId === 9) {
                // Serene green-cyan glow
                const springGlow = ctx.createRadialGradient(320, 280, 20, 320, 280, 260);
                springGlow.addColorStop(0, 'rgba(90, 255, 200, 0.16)');
                springGlow.addColorStop(1, 'rgba(90, 255, 200, 0)');
                ctx.fillStyle = springGlow;
                ctx.fillRect(40, 100, 560, 320);

                // Mossy stele
                ctx.fillStyle = '#3f5a3f';
                ctx.fillRect(280, 100, 80, 45);
                ctx.strokeStyle = '#6a8a6a';
                ctx.lineWidth = 2;
                ctx.strokeRect(280, 100, 80, 45);
                ctx.fillStyle = '#9ab89a';
                for (let ly = 112; ly <= 132; ly += 8) {
                    ctx.fillRect(292, ly, 56, 2);
                }

                // Glowing spring pool
                const ripple = Math.sin(this.playtimeSeconds * 2) * 4;
                ctx.fillStyle = '#1a4a3a';
                ctx.beginPath();
                ctx.ellipse(320, 280, 50 + ripple, 30 + ripple * 0.5, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = 'rgba(120, 255, 210, 0.55)';
                ctx.beginPath();
                ctx.ellipse(320, 280, 34 + ripple * 0.6, 20 + ripple * 0.3, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#8affd8';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.ellipse(320, 280, 50 + ripple, 30 + ripple * 0.5, 0, 0, Math.PI * 2);
                ctx.stroke();
            }

            // === ROOM 10: The Sunken Shrine — idol, columns & altar ===
            if (roomId === 10) {
                // Solemn amber glow
                const shrineGlow = ctx.createRadialGradient(320, 240, 20, 320, 240, 260);
                shrineGlow.addColorStop(0, 'rgba(255, 184, 107, 0.16)');
                shrineGlow.addColorStop(1, 'rgba(255, 184, 107, 0)');
                ctx.fillStyle = shrineGlow;
                ctx.fillRect(40, 100, 560, 320);

                // Ancient columns
                ctx.fillStyle = '#5a4a2e';
                ctx.fillRect(140, 160, 30, 120);
                ctx.fillRect(470, 160, 30, 120);
                ctx.strokeStyle = '#8a7a4e';
                ctx.lineWidth = 2;
                ctx.strokeRect(140, 160, 30, 120);
                ctx.strokeRect(470, 160, 30, 120);

                // Altar
                const claimed = !!this.claimedRewards['10:shrine_altar'];
                ctx.fillStyle = claimed ? '#4a3a20' : '#7a6030';
                ctx.fillRect(290, 300, 60, 50);
                ctx.strokeStyle = '#e0b060';
                ctx.lineWidth = 2;
                ctx.strokeRect(290, 300, 60, 50);
                if (!claimed) {
                    const pulse = 0.5 + Math.sin(this.playtimeSeconds * 4) * 0.5;
                    ctx.fillStyle = `rgba(255, 220, 140, ${0.5 + pulse * 0.4})`;
                    ctx.beginPath();
                    ctx.arc(320, 290, 7 + pulse * 3, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        /**
         * Render Interactive Golden SAVE Stars
         */
        renderSaveStars(ctx) {
            const star = this.saveStars[this.currentRoomId];
            if (!star) return;

            // Radial Golden Glow
            const glow = ctx.createRadialGradient(star.x, star.y, 2, star.x, star.y, 22);
            glow.addColorStop(0, 'rgba(255, 235, 59, 0.55)');
            glow.addColorStop(1, 'rgba(255, 235, 59, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(star.x, star.y, 22, 0, Math.PI * 2);
            ctx.fill();

            // Star Sprite from AssetManager
            const starImg = getSpriteImage('save_star');
            if (starImg) {
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(
                    starImg,
                    star.animFrame * 16, 0, 16, 16,
                    star.x - 12, star.y - 12, 24, 24
                );
            } else {
                // Procedural Golden Star Fallback
                ctx.fillStyle = '#ffd700';
                ctx.beginPath();
                ctx.arc(star.x, star.y, 6, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(star.x - 2, star.y - 2, 4, 4);
            }
        }

        /**
         * Render Depth-Sorted Characters (Protagonist and Monsters)
         */
        renderCharacters(ctx) {
            const renderables = [];

            // 1. Player
            renderables.push({
                type: 'player',
                y: this.player.y,
                render: () => this.renderPlayer(ctx)
            });

            // 1b. NPCs in the current room
            const curRoom = this.rooms[this.currentRoomId];
            if (curRoom && curRoom.npcs) {
                curRoom.npcs.forEach(npc => {
                    renderables.push({
                        type: 'npc',
                        y: npc.y,
                        render: () => this.renderNpc(ctx, npc)
                    });
                });
            }

            // 2. Roaming Monsters (Room 3)
            if (this.currentRoomId === 3) {
                const hop = this.monsters.hopkins;
                if (!hop.defeated) {
                    renderables.push({
                        type: 'hopkins',
                        y: hop.y,
                        render: () => this.renderOverworldHopkins(ctx, hop)
                    });
                }

                const ghost = this.monsters.phantasma;
                if (!ghost.defeated) {
                    renderables.push({
                        type: 'phantasma',
                        y: ghost.y,
                        render: () => this.renderOverworldPhantasma(ctx, ghost)
                    });
                }
            }

            // 3. Guardian Ignis (Room 4)
            if (this.currentRoomId === 4 && !this.ignis.defeated) {
                renderables.push({
                    type: 'ignis',
                    y: this.ignis.y,
                    render: () => this.renderOverworldIgnis(ctx, this.ignis)
                });
            }

            // 3b. Lumen Wisp (Room 6)
            if (this.currentRoomId === 6 && !this.wisp.defeated) {
                renderables.push({
                    type: 'wisp',
                    y: this.wisp.y,
                    render: () => this.renderOverworldWisp(ctx, this.wisp)
                });
            }

            // Sort by Y position for standard 2.5D retro RPG depth sorting
            renderables.sort((a, b) => a.y - b.y);
            renderables.forEach(r => r.render());
        }

        /**
         * Render the roaming Lumen Wisp (Room 6) — a soft glowing orb.
         */
        renderOverworldWisp(ctx, wisp) {
            const pulse = 0.5 + Math.sin(this.playtimeSeconds * 5) * 0.5;

            // Outer glow
            const glow = ctx.createRadialGradient(wisp.x, wisp.y, 2, wisp.x, wisp.y, 22);
            glow.addColorStop(0, `rgba(180, 230, 255, ${0.5 + pulse * 0.3})`);
            glow.addColorStop(1, 'rgba(180, 230, 255, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(wisp.x, wisp.y, 22, 0, Math.PI * 2);
            ctx.fill();

            // Core
            ctx.fillStyle = wisp.spared ? '#fff2a8' : '#dff2ff';
            ctx.beginPath();
            ctx.arc(wisp.x, wisp.y, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(wisp.x - 2, wisp.y - 2, 3, 0, Math.PI * 2);
            ctx.fill();

            // Golden aura when spared
            if (wisp.spared) {
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(wisp.x, wisp.y, 16, 0, Math.PI * 2);
                ctx.stroke();
            }
        }

        /**
         * Render Player Protagonist Sprite
         */
        renderPlayer(ctx) {
            const p = this.player;
            const img = getSpriteImage('player');

            // Direction row mapping: 0: down, 1: left, 2: right, 3: up
            let row = 0;
            if (p.direction === 'left') row = 1;
            if (p.direction === 'right') row = 2;
            if (p.direction === 'up') row = 3;

            const col = p.isMoving ? p.animFrame : 0;

            // Player Drop Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.beginPath();
            ctx.ellipse(p.x, p.y + 4, 11, 5, 0, 0, Math.PI * 2);
            ctx.fill();

            if (img) {
                ctx.imageSmoothingEnabled = false;
                // Upscale 16x16 sprite to 32x32
                ctx.drawImage(
                    img,
                    col * 16, row * 16, 16, 16,
                    Math.round(p.x - 16), Math.round(p.y - 24), 32, 32
                );
            } else {
                // Procedural Player Fallback
                ctx.fillStyle = '#4169e1';
                ctx.fillRect(p.x - 8, p.y - 16, 16, 20);
                ctx.fillStyle = '#ffdbac';
                ctx.fillRect(p.x - 6, p.y - 24, 12, 10);
            }
        }

        /**
         * Render a talkable NPC (friendly creature) with a gentle bob and a
         * speech indicator when the player is close enough to interact.
         */
        renderNpc(ctx, npc) {
            const bob = Math.sin(this.playtimeSeconds * 2 + npc.x) * 2;
            const cx = npc.x;
            const cy = npc.y + bob;
            const w = npc.width;

            // Drop shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.beginPath();
            ctx.ellipse(cx, npc.y + w / 2, w * 0.5, w * 0.2, 0, 0, Math.PI * 2);
            ctx.fill();

            // Body
            ctx.fillStyle = npc.color || '#8affd8';
            ctx.beginPath();
            ctx.ellipse(cx, cy, w * 0.5, w * 0.55, 0, 0, Math.PI * 2);
            ctx.fill();

            // Eyes
            ctx.fillStyle = '#0a0f19';
            ctx.fillRect(cx - w * 0.22, cy - w * 0.16, 3, 4);
            ctx.fillRect(cx + w * 0.10, cy - w * 0.16, 3, 4);

            // Soft glow aura
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(cx, cy, w * 0.62, w * 0.66, 0, 0, Math.PI * 2);
            ctx.stroke();

            // Interaction hint when the player is nearby
            const p = this.player;
            if (distance(p.x, p.y, npc.x, npc.y) < 56) {
                ctx.fillStyle = '#ffeb3b';
                ctx.font = 'bold 12px "Courier New", monospace';
                ctx.textAlign = 'center';
                ctx.fillText('!', cx, cy - w * 0.8);
            }
        }

        /**
         * Render Overworld Hopkins Sprite
         */
        renderOverworldHopkins(ctx, hop) {
            const img = getSpriteImage('hopkins');

            // Drop Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.beginPath();
            ctx.ellipse(hop.x, hop.baseY + 12, 14, 6, 0, 0, Math.PI * 2);
            ctx.fill();

            if (img) {
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(
                    img,
                    0, 0, 32, 32,
                    Math.round(hop.x - 24), Math.round(hop.y - 20), 48, 48
                );
            } else {
                ctx.fillStyle = '#2ecc71';
                ctx.fillRect(hop.x - 12, hop.y - 12, 24, 24);
            }

            // Golden Aura if Spared
            if (hop.spared) {
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 2;
                ctx.strokeRect(hop.x - 18, hop.y - 14, 36, 36);
            }
        }

        /**
         * Render Overworld Phantasma Ghost Sprite
         */
        renderOverworldPhantasma(ctx, ghost) {
            const img = getSpriteImage('phantasma');

            // Floating Spectral Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
            ctx.beginPath();
            ctx.ellipse(ghost.x, ghost.baseY + 18, 12, 5, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.save();
            ctx.globalAlpha = 0.85;

            if (img) {
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(
                    img,
                    0, 0, 32, 32,
                    Math.round(ghost.x - 24), Math.round(ghost.y - 20), 48, 48
                );
            } else {
                ctx.fillStyle = '#ecf0f1';
                ctx.fillRect(ghost.x - 12, ghost.y - 12, 24, 24);
            }
            ctx.restore();

            // Dapper Hat if Spared
            if (ghost.spared) {
                ctx.fillStyle = '#111111';
                ctx.fillRect(ghost.x - 8, ghost.y - 26, 16, 8);
                ctx.fillRect(ghost.x - 12, ghost.y - 18, 24, 3);
            }
        }

        /**
         * Render Guardian Ignis Boss Overworld Sprite
         */
        renderOverworldIgnis(ctx, ignis) {
            const img = getSpriteImage('ignis');

            // Fiery Floor Glow
            const glow = ctx.createRadialGradient(ignis.x, ignis.y + 10, 6, ignis.x, ignis.y + 10, 50);
            glow.addColorStop(0, 'rgba(255, 80, 0, 0.4)');
            glow.addColorStop(1, 'rgba(255, 80, 0, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(ignis.x, ignis.y + 10, 50, 0, Math.PI * 2);
            ctx.fill();

            if (img) {
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(
                    img,
                    0, 0, 48, 48,
                    Math.round(ignis.x - 36), Math.round(ignis.y - 40), 72, 72
                );
            } else {
                ctx.fillStyle = '#e67e22';
                ctx.fillRect(ignis.x - 20, ignis.y - 30, 40, 50);
            }

            // Exclamation / Aura
            if (!this.ignis.encountered && !this.ignis.spared) {
                ctx.fillStyle = '#ffd700';
                ctx.font = 'bold 16px monospace';
                ctx.fillText('▼', ignis.x - 6, ignis.y - 48 + Math.sin(this.playtimeSeconds * 6) * 4);
            }
        }

        /**
         * Render Ambient Particles
         */
        renderParticles(ctx) {
            ctx.fillStyle = '#ffd700';
            this.particles.forEach(pt => {
                ctx.globalAlpha = pt.alpha;
                ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
            });
            ctx.globalAlpha = 1.0;
        }

        /**
         * Render Typewriter Dialogue Box
         */
        renderDialogueBox(ctx) {
            const bx = 40;
            const by = 320;
            const bw = 560;
            const bh = 130;

            // Box Background & Border
            ctx.fillStyle = '#000000';
            ctx.fillRect(bx, by, bw, bh);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 4;
            ctx.strokeRect(bx, by, bw, bh);

            // Dialogue Text
            ctx.fillStyle = '#ffffff';
            ctx.font = '18px monospace';
            ctx.textAlign = 'left';

            // Split displayed text into lines
            const lines = this.dialogueDisplayed.split('\n');
            lines.forEach((line, idx) => {
                ctx.fillText(line, bx + 24, by + 40 + idx * 26);
            });

            // Advance Arrow Indicator
            if (this.isDialogueComplete) {
                const bounce = Math.sin(this.playtimeSeconds * 8) * 3;
                ctx.fillStyle = '#ffd700';
                ctx.fillText('▼', bx + bw - 32, by + bh - 16 + bounce);
            }
        }

        /**
         * Render SAVE Star Dialog Prompt
         */
        renderSaveDialog(ctx) {
            const bx = 140;
            const by = 130;
            const bw = 360;
            const bh = 220;

            // Background & Double Border
            ctx.fillStyle = '#000000';
            ctx.fillRect(bx, by, bw, bh);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 4;
            ctx.strokeRect(bx, by, bw, bh);

            // Header determination quote
            ctx.fillStyle = '#ffff66';
            ctx.font = '15px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('* DETERMINATION *', 320, by + 32);

            // Stats info
            ctx.fillStyle = '#ffffff';
            ctx.font = '16px monospace';
            ctx.textAlign = 'left';
            ctx.fillText(`NAME: ${this.player.name}`, bx + 36, by + 70);
            ctx.fillText(`LV    ${this.player.lv}`, bx + 220, by + 70);
            ctx.fillText(`ROOM: ${this.savePrompt.roomName}`, bx + 36, by + 104);
            ctx.fillText(`TIME: ${formatTime(this.playtimeSeconds)}`, bx + 36, by + 138);

            if (this.savePrompt.isSaved) {
                // "File saved." notification
                ctx.fillStyle = '#2ecc71';
                ctx.font = 'bold 18px monospace';
                ctx.textAlign = 'center';
                ctx.fillText('* File saved. *', 320, by + 185);
            } else {
                // Choices: [ SAVE ] and [ RETURN ]
                const isSave = (this.savePrompt.selectedIndex === 0);
                const isReturn = (this.savePrompt.selectedIndex === 1);

                ctx.font = '18px monospace';
                ctx.textAlign = 'center';

                // SAVE Button
                ctx.fillStyle = isSave ? '#ffff00' : '#888888';
                ctx.fillText('[ SAVE ]', bx + 100, by + 185);

                // RETURN Button
                ctx.fillStyle = isReturn ? '#ffff00' : '#888888';
                ctx.fillText('[ RETURN ]', bx + 260, by + 185);

                // Soul Cursor
                const soulX = isSave ? bx + 44 : bx + 194;
                ctx.fillStyle = '#ff0000';
                ctx.beginPath();
                ctx.arc(soulX - 2, by + 179, 4, Math.PI, 0, false);
                ctx.arc(soulX + 2, by + 179, 4, Math.PI, 0, false);
                ctx.lineTo(soulX, by + 187);
                ctx.closePath();
                ctx.fill();
            }
        }

        /**
         * Render In-Game Menu [C]
         */
        renderMenu(ctx) {
            const m = this.menu;

            // Main Menu Box (Left)
            ctx.fillStyle = '#000000';
            ctx.fillRect(40, 70, 130, 150);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.strokeRect(40, 70, 130, 150);

            const options = ['ITEM', 'STAT', 'JOURNAL', 'CLOSE'];
            ctx.font = '16px monospace';
            ctx.textAlign = 'left';

            options.forEach((opt, idx) => {
                const isSelected = (m.selectedIndex === idx);
                ctx.fillStyle = isSelected ? '#ffff00' : '#ffffff';
                ctx.fillText(opt, 74, 110 + idx * 36);

                if (isSelected) {
                    ctx.fillStyle = '#ff0000';
                    ctx.fillRect(54, 102 + idx * 36, 8, 8);
                }
            });

            // Submenu: ITEM
            if (m.category === 'item') {
                ctx.fillStyle = '#000000';
                ctx.fillRect(190, 70, 260, 180);
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 3;
                ctx.strokeRect(190, 70, 260, 180);

                ctx.fillStyle = '#ffffff';
                ctx.fillText('INVENTORY', 210, 100);

                if (this.player.inventory.length === 0) {
                    ctx.fillStyle = '#888888';
                    ctx.fillText('(Empty)', 210, 136);
                } else {
                    this.player.inventory.forEach((item, idx) => {
                        const isSel = (m.itemIndex === idx);
                        ctx.fillStyle = isSel ? '#ffff00' : '#ffffff';
                        ctx.fillText(item, 230, 136 + idx * 32);
                        if (isSel) {
                            ctx.fillStyle = '#ff0000';
                            ctx.fillRect(212, 128 + idx * 32, 6, 6);
                        }
                    });
                }
            }

            // Submenu: STAT
            if (m.category === 'stat') {
                ctx.fillStyle = '#000000';
                ctx.fillRect(190, 70, 280, 260);
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 3;
                ctx.strokeRect(190, 70, 280, 260);

                ctx.fillStyle = '#ffff66';
                ctx.fillText(`"${this.player.name}"`, 210, 100);
                ctx.fillStyle = '#ffffff';
                ctx.fillText(`LV    ${this.player.lv}`, 210, 130);
                ctx.fillText(`HP    ${this.player.hp} / ${this.player.maxHp}`, 210, 156);
                ctx.fillText(`ATK   ${10 + (this.player.lv - 1) * 2} (${10})`, 210, 182);
                ctx.fillText(`DEF   ${10} (${10})`, 210, 208);
                ctx.fillText(`EXP   ${this.player.exp}`, 210, 234);
                ctx.fillText(`GOLD  ${this.player.gold}`, 210, 260);
                ctx.fillText(`KILLS: ${this.player.kills}  SPARES: ${this.player.spares}`, 210, 290);
            }

            // Submenu: JOURNAL (full-width log)
            if (m.category === 'journal') {
                this.renderJournal(ctx);
            }
        }

        /**
         * Render the journal overlay: Rooms / Monsters / Lore tabs.
         */
        renderJournal(ctx) {
            const m = this.menu;

            // Full-width panel
            ctx.fillStyle = '#0b0f16';
            ctx.fillRect(30, 60, 580, 360);
            ctx.strokeStyle = '#ffeb3b';
            ctx.lineWidth = 3;
            ctx.strokeRect(30, 60, 580, 360);
            ctx.strokeStyle = '#3a2d55';
            ctx.lineWidth = 1;
            ctx.strokeRect(36, 66, 568, 348);

            // Title
            ctx.textAlign = 'left';
            ctx.fillStyle = '#ffeb3b';
            ctx.font = 'bold 16px "Courier New", monospace';
            ctx.fillText('JOURNAL', 50, 86);

            // Tabs
            const tabs = ['ROOMS', 'MONSTERS', 'LORE'];
            const tabX = [230, 330, 450];
            ctx.font = '13px "Courier New", monospace';
            tabs.forEach((tab, idx) => {
                const active = (m.journalTab === idx);
                ctx.fillStyle = active ? '#ffff00' : '#7a8aa4';
                ctx.fillText(tab, tabX[idx], 86);
                if (active) {
                    ctx.fillRect(tabX[idx], 90, ctx.measureText(tab).width, 2);
                }
            });

            // Divider
            ctx.strokeStyle = '#3a2d55';
            ctx.beginPath();
            ctx.moveTo(44, 98);
            ctx.lineTo(596, 98);
            ctx.stroke();

            ctx.font = '13px "Courier New", monospace';
            const rowH = 26;
            const top = 120;

            if (m.journalTab === 0) {
                this.renderJournalRooms(ctx, top, rowH);
            } else if (m.journalTab === 1) {
                this.renderJournalMonsters(ctx, top, rowH);
            } else {
                this.renderJournalLore(ctx, top, rowH);
            }

            // Footer hint
            ctx.fillStyle = '#555f70';
            ctx.font = '12px "Courier New", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('[<] [>] tabs   [^] [v] scroll   [X] back', 320, 408);
        }

        renderJournalRooms(ctx, top, rowH) {
            const m = this.menu;
            const ids = Object.keys(this.visitedRooms).map(Number).sort((a, b) => a - b);
            const maxRows = 9;
            const start = Math.min(m.journalScroll, Math.max(0, ids.length - maxRows));

            if (ids.length === 0) {
                ctx.fillStyle = '#7a8aa4';
                ctx.fillText('(No rooms explored yet)', 60, top + 10);
                return;
            }

            for (let r = 0; r < maxRows && (start + r) < ids.length; r++) {
                const id = ids[start + r];
                const room = this.rooms[id];
                const y = top + r * rowH;
                const isCurrent = (id === this.currentRoomId);

                ctx.fillStyle = isCurrent ? '#ffff00' : '#d8d8d8';
                ctx.textAlign = 'left';
                ctx.fillText(`${String(id).padStart(2, ' ')}. ${room ? room.name : 'Unknown'}`, 60, y);

                // Completion markers: treasure / spring / NPC present
                const markers = [];
                if (room && room.inspectables) {
                    room.inspectables.forEach(it => {
                        if (it.isTreasure && this.claimedRewards[id + ':' + it.id]) markers.push('★');
                        if (it.isSpring && this.claimedSprings[id + ':' + it.id]) markers.push('♥');
                    });
                }
                if (room && room.npcs) markers.push('☻');
                if (markers.length) {
                    ctx.fillStyle = '#8affd8';
                    ctx.textAlign = 'right';
                    ctx.fillText(markers.join(' '), 590, y);
                    ctx.textAlign = 'left';
                }
            }
        }

        renderJournalMonsters(ctx, top, rowH) {
            const m = this.menu;
            const keys = Object.keys(this.journal.seenMonsters).sort();
            const names = {
                hopkins: 'Hopkins',
                phantasma: 'Phantasma',
                wisp: 'Lumen Wisp',
                ignis: 'Guardian Ignis'
            };
            const maxRows = 9;
            const start = Math.min(m.journalScroll, Math.max(0, keys.length - maxRows));

            if (keys.length === 0) {
                ctx.fillStyle = '#7a8aa4';
                ctx.fillText('(No monsters encountered yet)', 60, top + 10);
                return;
            }

            for (let r = 0; r < maxRows && (start + r) < keys.length; r++) {
                const key = keys[start + r];
                const e = this.journal.seenMonsters[key];
                const y = top + r * rowH;

                ctx.textAlign = 'left';
                ctx.fillStyle = (e.spared > 0 && e.slain === 0) ? '#8affd8' : '#d8d8d8';
                ctx.fillText(names[key] || key, 60, y);

                ctx.fillStyle = '#7a8aa4';
                ctx.textAlign = 'right';
                ctx.fillText(`seen ${e.encounters}  spared ${e.spared}  slain ${e.slain}`, 590, y);
                ctx.textAlign = 'left';
            }
        }

        renderJournalLore(ctx, top, rowH) {
            const m = this.menu;
            const keys = Object.keys(this.journal.readLore).sort();
            const maxRows = 9;
            const start = Math.min(m.journalScroll, Math.max(0, keys.length - maxRows));

            if (keys.length === 0) {
                ctx.fillStyle = '#7a8aa4';
                ctx.fillText('(No lore discovered yet — inspect objects & talk to NPCs)', 60, top + 10);
                return;
            }

            for (let r = 0; r < maxRows && (start + r) < keys.length; r++) {
                const key = keys[start + r];
                const label = key.startsWith('npc:')
                    ? 'Met ' + key.slice(4).replace(/_/g, ' ')
                    : 'Read a relic in Room ' + (key.split(':')[1] || '?');
                const y = top + r * rowH;

                ctx.textAlign = 'left';
                ctx.fillStyle = '#d8d8d8';
                ctx.fillText('• ' + label, 60, y);
            }
        }

        // ==========================================
        // STATE ACCESSORS & SERIALIZATION
        // ==========================================

        getState() { return this.state; }
        setState(st) { this.state = st; }
        getPlayerStats() { return { ...this.player }; }
        setPlayerStats(st) {
            if (!st) return;
            Object.assign(this.player, st);
            this.updatePlayerLevel();
        }
        getCurrentRoomId() { return this.currentRoomId; }
        setCurrentRoomId(id) {
            this.currentRoomId = Number(id) || 1;
        }

        /**
         * Serialize complete engine state for saving
         */
        serializeState() {
            return {
                player: { ...this.player },
                roomId: this.currentRoomId,
                playtimeSeconds: this.playtimeSeconds,
                puzzleSolved: this.puzzleSolved,
                puzzleSequence: [...this.puzzleSequence],
                treasureClaimed: this.treasureClaimed,
                claimedRewards: { ...this.claimedRewards },
                claimedSprings: { ...this.claimedSprings },
                visitedRooms: { ...this.visitedRooms },
                journal: {
                    seenMonsters: { ...this.journal.seenMonsters },
                    readLore: { ...this.journal.readLore }
                },
                monsters: {
                    hopkins: { ...this.monsters.hopkins },
                    phantasma: { ...this.monsters.phantasma }
                },
                ignis: { ...this.ignis },
                wisp: { ...this.wisp }
            };
        }

        /**
         * Deserialize state from backend or save slot
         */
        deserializeState(data) {
            if (!data) return;

            if (data.player) {
                Object.assign(this.player, data.player);
            } else {
                if (data.player_name) this.player.name = data.player_name;
                if (data.lv) this.player.lv = Number(data.lv);
                if (data.hp !== undefined) this.player.hp = Number(data.hp);
                if (data.kills !== undefined) this.player.kills = Number(data.kills);
                if (data.spares !== undefined) this.player.spares = Number(data.spares);
                if (data.inventory) this.player.inventory = [...data.inventory];
                if (data.gold !== undefined) this.player.gold = Number(data.gold);
                if (data.exp !== undefined) this.player.exp = Number(data.exp);
            }

            this.updatePlayerLevel();

            if (data.room_id !== undefined) this.currentRoomId = Number(data.room_id);
            if (data.roomId !== undefined) this.currentRoomId = Number(data.roomId);
            if (data.playtime_seconds !== undefined) this.playtimeSeconds = Number(data.playtime_seconds);
            if (data.playtimeSeconds !== undefined) this.playtimeSeconds = Number(data.playtimeSeconds);

            if (data.puzzleSolved !== undefined) this.puzzleSolved = Boolean(data.puzzleSolved);
            if (data.puzzle_solved !== undefined) this.puzzleSolved = Boolean(data.puzzle_solved);

            if (data.treasureClaimed !== undefined) this.treasureClaimed = Boolean(data.treasureClaimed);
            if (data.treasure_claimed !== undefined) this.treasureClaimed = Boolean(data.treasure_claimed);

            if (data.claimedRewards && typeof data.claimedRewards === 'object') {
                this.claimedRewards = { ...data.claimedRewards };
            }
            if (data.claimed_springs && typeof data.claimed_springs === 'object') {
                this.claimedSprings = { ...data.claimed_springs };
            }
            if (data.claimedSprings && typeof data.claimedSprings === 'object') {
                this.claimedSprings = { ...data.claimedSprings };
            }

            if (data.visitedRooms && typeof data.visitedRooms === 'object') {
                this.visitedRooms = { ...data.visitedRooms };
            }
            if (data.visited_rooms && typeof data.visited_rooms === 'object') {
                this.visitedRooms = { ...data.visited_rooms };
            }

            if (data.journal && typeof data.journal === 'object') {
                this.journal = {
                    seenMonsters: (data.journal.seenMonsters && typeof data.journal.seenMonsters === 'object')
                        ? { ...data.journal.seenMonsters } : {},
                    readLore: (data.journal.readLore && typeof data.journal.readLore === 'object')
                        ? { ...data.journal.readLore } : {}
                };
            }

            if (data.monsters) {
                if (data.monsters.hopkins) Object.assign(this.monsters.hopkins, data.monsters.hopkins);
                if (data.monsters.phantasma) Object.assign(this.monsters.phantasma, data.monsters.phantasma);
            }

            if (data.ignis) {
                Object.assign(this.ignis, data.ignis);
            }

            if (data.wisp) {
                Object.assign(this.wisp, data.wisp);
            }

            // Place the player at a safe spawn for the loaded room. Without
            // this, CONTINUE restores the room id but leaves the player at the
            // stale (x,y) from the previous session — often inside a wall.
            this.placePlayerInRoom(this.currentRoomId);
        }

        /**
         * Safe spawn point (centered in the lower floor area) for a room.
         * Falls back to the room-agnostic default when unknown.
         */
        placePlayerInRoom(roomId) {
            const spawns = {
                1: { x: 160, y: 280 },
                2: { x: 320, y: 340 },
                3: { x: 320, y: 340 },
                4: { x: 320, y: 340 },
                5: { x: 320, y: 340 },
                6: { x: 320, y: 150 },
                7: { x: 120, y: 260 },
                8: { x: 320, y: 150 },
                9: { x: 320, y: 150 },
                10: { x: 320, y: 150 }
            };

            const spawn = spawns[Number(roomId)] || { x: 160, y: 280 };
            this.player.x = spawn.x;
            this.player.y = spawn.y;
            this.player.direction = 'down';
            this.player.isMoving = false;
            this.player.isRunning = false;
            this.player.animFrame = 0;
            this.player.walkTimer = 0;

            // The room we are in counts as visited for the mini-map
            this.visitedRooms[Number(roomId)] = true;

            // Reset encounter grace so a freshly loaded save never starts on
            // top of a monster and instantly re-triggers a battle.
            this.encounterCooldown = 1.0;
        }
    }

    // Attach singleton instance and class to root
    const overworldInstance = new OverworldEngine();
    overworldInstance.OverworldEngine = OverworldEngine;
    root.OverworldEngine = overworldInstance;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { OverworldEngine, overworldEngine: overworldInstance, OVERWORLD_STATES };
    }
})(typeof window !== 'undefined' ? window : globalThis);
