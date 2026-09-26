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
                y: 260,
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
            this.doorCooldown = 0;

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

            // Advanced Trial Puzzle State (Room 11: Chamber of Seven Runes)
            this.trialSequence = [];
            this.trialExpected = ['red', 'green', 'purple', 'gold', 'cyan', 'blue'];
            this.trialSolved = false;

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
                    vy: 0,
                    wanderAngle: 0,
                    state: 'wander',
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
                    vy: 0,
                    wanderAngle: Math.PI,
                    state: 'wander',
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
                vy: 0,
                wanderAngle: Math.PI * 0.75,
                state: 'wander',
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
                            x: 85, y: 190, width: 140, height: 140,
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
                        { x: 0, y: 0, width: 250, height: 100 }, // Top wall left
                        { x: 390, y: 0, width: 250, height: 100 }, // Top wall right (gap = north trial chamber door)
                        { x: 0, y: 420, width: 220, height: 60 }, // Bottom wall left
                        { x: 420, y: 420, width: 220, height: 60 }, // Bottom wall right (gap = grotto door)
                        { x: 0, y: 0, width: 40, height: 210 },  // Left wall top
                        { x: 0, y: 310, width: 40, height: 170 }, // Left wall bottom
                        { x: 600, y: 0, width: 40, height: 210 }, // Right wall top
                        { x: 600, y: 310, width: 40, height: 170 }, // Right wall bottom
                        { x: 140, y: 80, width: 50, height: 35 } // Riddle Tablet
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
                        },
                        {
                            x: 250, y: 0, width: 140, height: 100,
                            targetRoom: 11, targetX: 320, targetY: 390
                        }
                    ],
                    inspectables: [
                        {
                            id: 'tablet',
                            x: 130, y: 70, width: 70, height: 50,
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
                        // Bottom wall split to leave an open passage at x: 270..370 for the south exit door
                        { x: 0, y: 420, width: 270, height: 60 }, // Bottom wall left
                        { x: 370, y: 420, width: 270, height: 60 }, // Bottom wall right
                        { x: 0, y: 0, width: 40, height: 210 },  // Left wall top
                        { x: 0, y: 310, width: 40, height: 170 }, // Left wall bottom
                        { x: 600, y: 0, width: 40, height: 480 } // Right wall (solid)
                    ],
                    doors: [
                        {
                            // Door starts at y=407 so the player (h=14, box extends 7px each side)
                            // can intersect it at y≈413 without being blocked by the bottom wall.
                            x: 270, y: 407, width: 100, height: 73,
                            targetRoom: 3, targetX: 320, targetY: 140
                        }
                    ],
                    inspectables: [
                        {
                            id: 'vault_plaque',
                            x: 235, y: 108, width: 170, height: 46,
                            dialogue: [
                                '* A tarnished plaque is bolted above the treasure:',
                                '* "To the kind soul who spares rather than slays —',
                                '*  the Ruins return your mercy, tenfold."'
                            ]
                        },
                        {
                            id: 'vault_chest',
                            x: 293, y: 137, width: 62, height: 56,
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
                },
                11: {
                    id: 11,
                    name: 'The Celestial Trial Chamber',
                    width: 640,
                    height: 480,
                    walls: [
                        { x: 0, y: 0, width: 640, height: 100 }, // Top wall
                        // Bottom wall split to leave passage at x: 270..370 for South exit to Room 2
                        { x: 0, y: 420, width: 270, height: 60 }, // Bottom wall left
                        { x: 370, y: 420, width: 270, height: 60 }, // Bottom wall right
                        { x: 0, y: 0, width: 40, height: 480 },  // Left wall (solid)
                        { x: 600, y: 0, width: 40, height: 480 }, // Right wall (solid)
                        { x: 270, y: 70, width: 100, height: 45 } // Celestial Stele
                    ],
                    doors: [
                        {
                            x: 270, y: 407, width: 100, height: 73,
                            targetRoom: 2, targetX: 320, targetY: 150
                        }
                    ],
                    inspectables: [
                        {
                            id: 'trial_stele',
                            x: 270, y: 70, width: 100, height: 45,
                            dialogue: [
                                '* A grand celestial stele is carved with seven glowing constellations:',
                                '* "Heed the Trial of the Seven Runes:"',
                                '* "1. Begin at the Ember of Origin (Ruby - Red)."',
                                '* "2. Leap to the Living Canopy (Emerald - Green)."',
                                '* "3. Ascend to the Shadowed Crown (Amethyst - Purple)."',
                                '* "4. Kindle the Golden Dawn (Topaz - Gold)."',
                                '* "5. Plunge through the Glacial Mirror (Cyan)."',
                                '* "6. Settle within the Abyssal Tide (Sapphire - Blue)."',
                                '* "Walk the true path without a single misstep to claim the celestial boon."'
                            ]
                        },
                        {
                            id: 'trial_altar',
                            x: 290, y: 112, width: 60, height: 40,
                            isTreasure: true,
                            canClaim: () => this.trialSolved,
                            reward: { item: 'Prism Ribbon', exp: 60, gold: 150 },
                            dialogue: () => {
                                if (this.claimedRewards['11:trial_altar']) {
                                    return ['* The Celestial Altar stands peaceful. Its blessing rests with you.'];
                                }
                                if (this.trialSolved) {
                                    return [
                                        '* The Celestial Altar opens in a radiant burst of starlight!',
                                        '* You gained the Prism Ribbon, 60 EXP, and 150 GOLD!',
                                        '* (You conquered the Trial of the Seven Runes!)'
                                    ];
                                }
                                return [
                                    '* A sacred altar is enveloped in a shimmering crystalline barrier.',
                                    '* Six unlit constellation sigils hum above the stone.',
                                    '* "Conquer the Nine Stones to shatter the seal."'
                                ];
                            }
                        }
                    ],
                    plates: [
                        // Row 1 (top)
                        { id: 'red', name: 'Ruby', color: '#e74c3c', glow: '#ff7675', x: 200, y: 190, width: 38, height: 38, pressed: false },
                        { id: 'gold', name: 'Topaz', color: '#f1c40f', glow: '#ffeaa7', x: 320, y: 190, width: 38, height: 38, pressed: false },
                        { id: 'green', name: 'Emerald', color: '#2ecc71', glow: '#55efc4', x: 440, y: 190, width: 38, height: 38, pressed: false },
                        // Row 2 (mid)
                        { id: 'blue', name: 'Sapphire', color: '#3498db', glow: '#74b9ff', x: 200, y: 270, width: 38, height: 38, pressed: false },
                        { id: 'purple', name: 'Amethyst', color: '#9b59b6', glow: '#a29bfe', x: 320, y: 270, width: 38, height: 38, pressed: false },
                        { id: 'orange', name: 'Amber', color: '#e67e22', glow: '#fab1a0', x: 440, y: 270, width: 38, height: 38, pressed: false },
                        // Row 3 (bottom)
                        { id: 'cyan', name: 'Cyan', color: '#1abc9c', glow: '#81ecec', x: 200, y: 350, width: 38, height: 38, pressed: false },
                        { id: 'rose', name: 'Rose', color: '#fd79a8', glow: '#ffb8b8', x: 320, y: 350, width: 38, height: 38, pressed: false },
                        { id: 'navy', name: 'Lapis', color: '#3c40c6', glow: '#575fcf', x: 440, y: 350, width: 38, height: 38, pressed: false }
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
            this.trialSequence = [];
            this.trialSolved = false;
            this.gateOffset = 0;
            this.treasureClaimed = false;
            this.claimedRewards = {};
            this.claimedSprings = {};
            this.visitedRooms = { 1: true };
            this.journal = { seenMonsters: {}, readLore: {} };
            this.encounterCooldown = 0;
            this.doorCooldown = 0;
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
                    this.monsters.hopkins.vx = 40;
                    this.monsters.hopkins.vy = 0;
                    this.monsters.hopkins.wanderAngle = 0;
                    this.monsters.hopkins.state = 'wander';
                }
                if (this.monsters.phantasma) {
                    this.monsters.phantasma.alive = true;
                    this.monsters.phantasma.defeated = false;
                    this.monsters.phantasma.spared = false;
                    this.monsters.phantasma.talkCount = 0;
                    this.monsters.phantasma.x = 430;
                    this.monsters.phantasma.y = 260;
                    this.monsters.phantasma.baseY = 260;
                    this.monsters.phantasma.vx = -30;
                    this.monsters.phantasma.vy = 0;
                    this.monsters.phantasma.wanderAngle = Math.PI;
                    this.monsters.phantasma.state = 'wander';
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
                this.wisp.vy = 0;
                this.wisp.wanderAngle = Math.PI * 0.75;
                this.wisp.state = 'wander';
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

            // Decay the doorway transition cooldown
            if (this.doorCooldown > 0) {
                this.doorCooldown = Math.max(0, this.doorCooldown - timeDelta);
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

                // Micro-interaction: footstep dust motes & flowerbed petal scatter
                this.stepParticleTimer = (this.stepParticleTimer || 0) + dt;
                const spawnInterval = p.isRunning ? 0.08 : 0.14;
                if (this.stepParticleTimer >= spawnInterval) {
                    this.stepParticleTimer = 0;
                    this.spawnStepParticle();
                }
            } else {
                p.walkTimer = 0;
                p.animFrame = 0; // Reset to idle frame
            }

            // Move with axis-separated collision detection for smooth wall sliding & doorway funneling
            const newX = p.x + dx * currentSpeed * dt;
            const newY = p.y + dy * currentSpeed * dt;

            // Check X collision with doorway corner-assist
            if (!this.checkWallCollision(newX, p.y)) {
                p.x = newX;
            } else if (dx !== 0 && dy === 0) {
                const assistY = this.getDoorwayCornerAssist(newX, p.y, dx, 0);
                if (assistY !== 0) {
                    const nudgedY = p.y + assistY * currentSpeed * dt;
                    if (!this.checkWallCollision(p.x, nudgedY)) {
                        p.y = nudgedY;
                        if (!this.checkWallCollision(newX, nudgedY)) {
                            p.x = newX;
                        }
                    }
                }
            }

            // Check Y collision with doorway corner-assist
            if (!this.checkWallCollision(p.x, newY)) {
                p.y = newY;
            } else if (dy !== 0 && dx === 0) {
                const assistX = this.getDoorwayCornerAssist(p.x, newY, 0, dy);
                if (assistX !== 0) {
                    const nudgedX = p.x + assistX * currentSpeed * dt;
                    if (!this.checkWallCollision(nudgedX, p.y)) {
                        p.x = nudgedX;
                        if (!this.checkWallCollision(nudgedX, newY)) {
                            p.y = newY;
                        }
                    }
                }
            }

            // Room-specific triggers and roaming entities
            this.updateRoomEntities(input, dt);

            // Doorway transition checks
            this.checkDoorways();

            // Interaction button [Z opens dialogue — Enter does NOT open dialogue!]
            if (input.interact && !this.prevInput.interact) {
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
         * Doorway Corner-Slide & Funneling Assistance
         * Guides the player smoothly into doorway openings without catching on 1-20px wall corners.
         */
        getDoorwayCornerAssist(testPx, testPy, dirX, dirY) {
            const room = this.rooms[this.currentRoomId];
            if (!room || !room.doors) return 0;

            const halfW = this.player.width / 2; // 11
            const halfH = this.player.height / 2; // 7

            for (let i = 0; i < room.doors.length; i++) {
                const door = room.doors[i];
                if (door.isLocked && door.isLocked()) continue;

                // Horizontal movement into East/West doorways
                if (dirX !== 0) {
                    const isEastDoor = (door.x >= 580 && dirX > 0);
                    const isWestDoor = (door.x <= 40 && dirX < 0);
                    if (isEastDoor || isWestDoor) {
                        const doorTop = door.y;
                        const doorBottom = door.y + door.height;
                        if (testPy < doorTop + halfH && testPy >= doorTop - 20) {
                            return 1; // Nudge downward towards doorway center
                        }
                        if (testPy > doorBottom - halfH && testPy <= doorBottom + 20) {
                            return -1; // Nudge upward towards doorway center
                        }
                    }
                }

                // Vertical movement into North/South doorways
                if (dirY !== 0) {
                    const isNorthDoor = (door.y <= 100 && dirY < 0);
                    const isSouthDoor = (door.y >= 400 && dirY > 0);
                    if (isNorthDoor || isSouthDoor) {
                        const doorLeft = door.x;
                        const doorRight = door.x + door.width;
                        if (testPx < doorLeft + halfW && testPx >= doorLeft - 20) {
                            return 1; // Nudge rightward towards doorway center
                        }
                        if (testPx > doorRight - halfW && testPx <= doorRight + 20) {
                            return -1; // Nudge leftward towards doorway center
                        }
                    }
                }
            }

            return 0;
        }

        /**
         * Autonomous Roaming Monster AI (Reynolds Steering Wander + Soft Repulsion + FSM)
         *
         * Implements a continuous 2D autonomous steering behavior:
         * 1. Stochastic Wander: Updates wander angle smoothly via bounded angular perturbation
         * 2. Obstacle & Boundary Repulsion: Inverse-distance repulsive forces away from boundaries and stone pillars
         * 3. Entity Behavioral FSM:
         *    - 'flee' (Hopkins): Reactive escape vector when player approaches within detection radius
         *    - 'curious' (Phantasma & Lumen Wisp): Soft orbital glide towards player
         */
        updateMonsterAutonomousAI(entity, dt, options = {}) {
            if (!entity || !entity.alive || entity.defeated || entity.spared) return;

            const p = this.player;
            const bounds = options.bounds || { minX: 80, maxX: 560, minY: 150, maxY: 380 };
            const obstacles = options.obstacles || [];
            const baseSpeed = options.speed || 32;
            const turnSpeed = options.turnSpeed || 3.0;
            const detectRadius = options.detectRadius || 80;
            const behavior = options.behavior || 'wander';

            if (entity.wanderAngle === undefined) {
                entity.wanderAngle = Math.atan2(entity.vy || 0, entity.vx || 1);
            }
            if (entity.vx === undefined) entity.vx = 30;
            if (entity.vy === undefined) entity.vy = 0;
            if (entity.baseY === undefined) entity.baseY = entity.y;

            // 1. Stochastic Wander Angle perturbation
            entity.wanderAngle += (Math.random() - 0.5) * turnSpeed * dt * 2.0;

            let targetVx = Math.cos(entity.wanderAngle) * baseSpeed;
            let targetVy = Math.sin(entity.wanderAngle) * baseSpeed;

            // 2. FSM Player Awareness (Flee vs Curious Seek)
            const distToPlayer = distance(p.x, p.y, entity.x, entity.baseY);
            let state = 'wander';

            if (distToPlayer < detectRadius) {
                if (behavior === 'flee') {
                    // Nervous Frog: panics and leaps away from the human
                    state = 'flee';
                    const fleeAngle = Math.atan2(entity.baseY - p.y, entity.x - p.x);
                    targetVx = Math.cos(fleeAngle) * (baseSpeed * 1.6);
                    targetVy = Math.sin(fleeAngle) * (baseSpeed * 1.6);
                    entity.wanderAngle = fleeAngle;
                } else if (behavior === 'curious') {
                    // Melancholic Ghost / Wisp: slowly glides towards / orbits human
                    state = 'curious';
                    const approachAngle = Math.atan2(p.y - entity.baseY, p.x - entity.x);
                    const orbitAngle = approachAngle + 0.4;
                    targetVx = Math.cos(orbitAngle) * (baseSpeed * 0.7);
                    targetVy = Math.sin(orbitAngle) * (baseSpeed * 0.7);
                    entity.wanderAngle = approachAngle;
                }
            }
            entity.state = state;

            // 3. Boundary Repulsion (Soft Wall Avoidance)
            const margin = 35;
            const repelStrength = 120;

            if (entity.x < bounds.minX + margin) {
                const f = (bounds.minX + margin - entity.x) / margin;
                targetVx += repelStrength * f;
            } else if (entity.x > bounds.maxX - margin) {
                const f = (entity.x - (bounds.maxX - margin)) / margin;
                targetVx -= repelStrength * f;
            }

            if (entity.baseY < bounds.minY + margin) {
                const f = (bounds.minY + margin - entity.baseY) / margin;
                targetVy += repelStrength * f;
            } else if (entity.baseY > bounds.maxY - margin) {
                const f = (entity.baseY - (bounds.maxY - margin)) / margin;
                targetVy -= repelStrength * f;
            }

            // 4. Solid Obstacle Repulsion (e.g. Stone Pillars)
            for (let i = 0; i < obstacles.length; i++) {
                const obs = obstacles[i];
                const obsCenterX = obs.x + obs.width / 2;
                const obsCenterY = obs.y + obs.height / 2;
                const distObs = distance(entity.x, entity.baseY, obsCenterX, obsCenterY);
                const safeRadius = (Math.max(obs.width, obs.height) / 2) + 26;

                if (distObs < safeRadius && distObs > 0.001) {
                    const awayX = (entity.x - obsCenterX) / distObs;
                    const awayY = (entity.baseY - obsCenterY) / distObs;
                    const force = ((safeRadius - distObs) / safeRadius) * repelStrength * 1.4;
                    targetVx += awayX * force;
                    targetVy += awayY * force;
                }
            }

            // Smooth steering interpolation (prevents jitter)
            const steerWeight = Math.min(1.0, dt * 4.0);
            entity.vx += (targetVx - entity.vx) * steerWeight;
            entity.vy += (targetVy - entity.vy) * steerWeight;

            // Apply displacement
            entity.x += entity.vx * dt;
            entity.baseY += entity.vy * dt;

            // Hard clamp within physical room limits
            entity.x = Math.max(bounds.minX, Math.min(bounds.maxX, entity.x));
            entity.baseY = Math.max(bounds.minY, Math.min(bounds.maxY, entity.baseY));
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

                    if (isSteppingOn) {
                        if (!plate._contact) {
                            plate._contact = true;

                            if (!plate.pressed) {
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
                        }
                    } else {
                        // Reset contact state once player steps off this plate
                        plate._contact = false;
                    }
                });
            }

            // === ROOM 11: 9-Plate Celestial Matrix Trial ===
            if (this.currentRoomId === 11 && !this.trialSolved) {
                const room = this.rooms[11];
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

                    if (isSteppingOn) {
                        if (!plate._contact) {
                            plate._contact = true;

                            if (!plate.pressed) {
                                const nextExpected = this.trialExpected[this.trialSequence.length];

                                if (plate.id === nextExpected) {
                                    // Correct step!
                                    plate.pressed = true;
                                    this.trialSequence.push(plate.id);
                                    playAudioChime('graze');

                                    // Check if all 6 steps are completed!
                                    if (this.trialSequence.length === this.trialExpected.length) {
                                        this.trialSolved = true;
                                        playAudioChime('heal');
                                        this.setDialogue([
                                            '* A glorious celestial chord resonates throughout the chamber!',
                                            '* All six constellation runes blaze with brilliant starlight!',
                                            '* The prismatic barrier shatters — the Celestial Altar is unlocked!'
                                        ], 'narrator');
                                    }
                                } else {
                                    // Incorrect step! Reset all plates
                                    playAudioChime('hit');
                                    room.plates.forEach(pl => { pl.pressed = false; });
                                    this.trialSequence = [];
                                    this.setDialogue([
                                        '* A resonant buzz echoes beneath the stones. The sequence resets.'
                                    ], 'narrator');
                                }
                            }
                        }
                    } else {
                        plate._contact = false;
                    }
                });
            }

            // === ROOM 3: Roaming Monsters ===
            if (this.currentRoomId === 3) {
                const r3Pillars = [
                    { x: 170, y: 130, width: 40, height: 60 },
                    { x: 430, y: 130, width: 40, height: 60 },
                    { x: 170, y: 310, width: 40, height: 60 },
                    { x: 430, y: 310, width: 40, height: 60 }
                ];

                // 1. Hopkins (nervous frog)
                const hop = this.monsters.hopkins;
                if (hop.alive && !hop.defeated && !hop.spared) {
                    this.updateMonsterAutonomousAI(hop, dt, {
                        bounds: { minX: 80, maxX: 340, minY: 150, maxY: 380 },
                        obstacles: r3Pillars,
                        speed: (hop.state === 'flee') ? 50 : 32,
                        turnSpeed: 3.5,
                        detectRadius: 85,
                        behavior: 'flee'
                    });

                    // Little periodic hops (accelerates in flee state)
                    hop.hopTimer += dt;
                    const hopInterval = (hop.state === 'flee') ? 0.9 : 1.8;
                    if (hop.hopTimer > hopInterval) {
                        hop.hopTimer = 0;
                        hop.isHopping = true;
                        hop.hopVy = (hop.state === 'flee') ? -80 : -60;
                    }
                    if (hop.isHopping) {
                        hop.hopVy += 170 * dt;
                        hop.y += hop.hopVy * dt;
                        if (hop.y >= hop.baseY) {
                            hop.y = hop.baseY;
                            hop.isHopping = false;
                            hop.hopVy = 0;
                        }
                    } else {
                        hop.y = hop.baseY;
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
                    ghost.floatTimer += dt * 2.2;
                    this.updateMonsterAutonomousAI(ghost, dt, {
                        bounds: { minX: 340, maxX: 560, minY: 150, maxY: 380 },
                        obstacles: r3Pillars,
                        speed: 26,
                        turnSpeed: 2.2,
                        detectRadius: 80,
                        behavior: 'curious'
                    });

                    ghost.y = ghost.baseY + Math.sin(ghost.floatTimer) * 14;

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
                    wisp.floatTimer += dt * 1.6;
                    this.updateMonsterAutonomousAI(wisp, dt, {
                        bounds: { minX: 140, maxX: 540, minY: 150, maxY: 380 },
                        obstacles: [],
                        speed: 24,
                        turnSpeed: 2.5,
                        detectRadius: 70,
                        behavior: 'curious'
                    });

                    wisp.y = wisp.baseY + Math.sin(wisp.floatTimer) * 18;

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
            if (this.doorCooldown > 0) {
                return;
            }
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
                    this.doorCooldown = 0.35;
                    playAudioChime('graze');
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
                    this.doorCooldown = 0.35;

                    // Set natural entrance facing direction into the new chamber
                    if (tr.spawnX <= 120) {
                        this.player.direction = 'right';
                    } else if (tr.spawnX >= 520) {
                        this.player.direction = 'left';
                    } else if (tr.spawnY <= 180) {
                        this.player.direction = 'down';
                    } else if (tr.spawnY >= 340) {
                        this.player.direction = 'up';
                    }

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

            if (typeof item.canClaim === 'function' && !item.canClaim()) {
                const sealed = typeof item.dialogue === 'function' ? item.dialogue() : (item.dialogue || []);
                this.setDialogue(sealed.length ? sealed : ['* (It is firmly sealed.)'], 'narrator');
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
         * Word-wraps text so no line exceeds maxChars, preserving manual \n.
         * @param {string} text
         * @param {number} maxChars
         * @returns {string}
         */
        wrapText(text, maxChars = 44) {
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
         * Set Dialogue text with typewriter synthesis
         */
        setDialogue(lines, speaker = 'narrator', onFinish = null) {
            const rawList = Array.isArray(lines) ? [...lines] : [String(lines || '')];
            const processedQueue = [];

            // Wrap each entry and break into 3-line dialogue pages if long
            rawList.forEach(entry => {
                const wrapped = this.wrapText(entry, 44);
                const wrappedLines = wrapped.split('\n');

                // If more than 3 lines, break into pages of 3 lines max
                for (let i = 0; i < wrappedLines.length; i += 3) {
                    const chunk = wrappedLines.slice(i, i + 3).join('\n');
                    processedQueue.push(chunk);
                }
            });

            this.dialogueQueue = processedQueue.length > 0 ? processedQueue : [''];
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

                // Press Enter or Confirm to instantly skip to end of sentence
                const advancePressed = (input.enter && !this.prevInput.enter) ||
                                       (input.confirm && !this.prevInput.confirm);
                if (advancePressed) {
                    this.dialogueCharIndex = text.length;
                    this.dialogueDisplayed = text;
                    this.isDialogueComplete = true;
                    return;
                }
            } else {
                // Press Enter or Confirm to advance to next line or close dialogue
                const advancePressed = (input.enter && !this.prevInput.enter) ||
                                       (input.confirm && !this.prevInput.confirm);
                if (advancePressed) {
                    this.advanceDialogue();
                }
            }
        }

        /**
         * Spawn micro-interaction footstep dust or scattered golden flower petals
         */
        spawnStepParticle() {
            const p = this.player;
            // Room 1 Golden Flowerbed area: x: 100..210, y: 240..310
            const onFlowerbed = (this.currentRoomId === 1 && distance(p.x, p.y, 155, 275) < 55);

            if (onFlowerbed) {
                // Scatter golden petal that flutters up and fades
                this.particles.push({
                    x: p.x + (Math.random() - 0.5) * 12,
                    y: p.y + 4,
                    vx: (Math.random() - 0.5) * 24,
                    vy: -14 - Math.random() * 20,
                    size: 2.8,
                    color: Math.random() > 0.4 ? '#ffd700' : '#ffea3b',
                    alpha: 0.95,
                    life: 0,
                    maxLife: 0.45,
                    isPetal: true
                });
            } else {
                // Subtle dust puff behind the player's boots
                this.particles.push({
                    x: p.x + (Math.random() - 0.5) * 8,
                    y: p.y + 5,
                    vx: (Math.random() - 0.5) * 10,
                    vy: -4 - Math.random() * 6,
                    size: 2.0,
                    color: '#4c336b',
                    alpha: 0.55,
                    life: 0,
                    maxLife: 0.32,
                    isDust: true
                });
            }
        }

        /**
         * Update ambient particle systems (ambient motes, dust puffs, and golden petals)
         */
        updateParticles(dt) {
            for (let i = this.particles.length - 1; i >= 0; i--) {
                const pt = this.particles[i];
                pt.x += pt.vx * dt;
                pt.y += pt.vy * dt;
                pt.life += dt;

                // Temporary step particles (petals & dust) fade out then get removed
                if (pt.isPetal || pt.isDust) {
                    pt.alpha = Math.max(0, 1.0 - (pt.life / pt.maxLife));
                    if (pt.life >= pt.maxLife) {
                        this.particles.splice(i, 1);
                    }
                } else {
                    // Ambient floating motes loop smoothly inside room bounds
                    const isRoom4Hostile = (this.currentRoomId === 4 && !this.ignis.defeated && !this.ignis.spared);
                    if (isRoom4Hostile) {
                        // Room 4 volcanic turbulence: fast upward convection of cinders
                        if (!pt.isCinder) {
                            pt.isCinder = true;
                            pt.color = Math.random() > 0.5 ? '#ff4500' : (Math.random() > 0.5 ? '#ffa500' : '#ffd700');
                            pt.vy = -35 - Math.random() * 45;
                            pt.vx = (Math.random() - 0.5) * 24;
                            pt.size = 1.5 + Math.random() * 2.5;
                        }
                        pt.vx += Math.sin(this.playtimeSeconds * 8 + pt.y * 0.05) * 12 * dt;
                    } else if (pt.isCinder) {
                        pt.isCinder = false;
                        pt.color = '#ffd700';
                        pt.vy = -10 - Math.random() * 15;
                        pt.size = 1 + Math.random() * 2.5;
                    }

                    if (pt.y < 95 || pt.life > pt.maxLife) {
                        pt.x = 45 + Math.random() * 550;
                        pt.y = 415;
                        pt.life = 0;
                        if (isRoom4Hostile) {
                            pt.color = Math.random() > 0.5 ? '#ff4500' : (Math.random() > 0.5 ? '#ffa500' : '#ffd700');
                            pt.vy = -35 - Math.random() * 45;
                        } else {
                            pt.color = '#ffd700';
                            pt.vy = -10 - Math.random() * 15;
                        }
                    }
                }
            }
        }

        /**
         * Parse controller & keyboard inputs
         */
        parseInput(input) {
            if (!input) {
                return {
                    up: false, down: false, left: false, right: false,
                    confirm: false, cancel: false, menu: false,
                    interact: false, enter: false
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
                input.Space || keys.Space
            );

            // Interaction button strictly requires KeyZ (or test confirm when Enter is not pressed)
            const interact = Boolean(
                isKeyZ || (input.confirm && !isEnter)
            );
            const enter = Boolean(isEnter);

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

            return { up, down, left, right, confirm, cancel, menu, interact, enter };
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

            // 5b. Interactive Proximity Prompts (Micro-Interactions)
            if (this.state === OVERWORLD_STATES.EXPLORING) {
                this.renderProximityPrompts(ctx);
            }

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
        /**
         * Mini-map of the Sunken Ruins, drawn top-right.
         * Micro-Design: Translucent gothic radar card, CRT frame, illuminated corridors,
         * pulsing red soul heart for player position, and glowing room badge.
         */
        renderMiniMap(ctx) {
            // Grid coordinates (col, row) for each room on the mini-map
            const layout = {
                1: { c: 0, r: 1, name: 'Petal Bed', icon: 'flower' },
                2: { c: 1, r: 1, name: 'Hall of Prism' },
                3: { c: 2, r: 1, name: 'Crossroad' },
                4: { c: 3, r: 1, name: 'Hearth', icon: 'boss' },
                5: { c: 2, r: 0, name: 'Vault', icon: 'chest' },
                6: { c: 2, r: 2, name: 'Cavern' },
                7: { c: 3, r: 2, name: 'Library', icon: 'book' },
                8: { c: 1, r: 2, name: 'Grotto', icon: 'crystal' },
                9: { c: 1, r: 3, name: 'Spring', icon: 'spring' },
                10: { c: 2, r: 3, name: 'Shrine', icon: 'shrine' },
                11: { c: 1, r: 0, name: 'Trial', icon: 'puzzle' }
            };

            const cell = 24;
            const pad = 7;
            const cols = 4;
            const rows = 4;
            const panelW = cols * cell + pad * 2;
            const panelH = rows * cell + pad * 2 + 18;
            const px = 640 - panelW - 12;
            const py = 12;

            ctx.save();

            // 1. Dark Glass Card Background with subtle radial depth
            ctx.fillStyle = 'rgba(8, 6, 16, 0.88)';
            ctx.fillRect(px, py, panelW, panelH);

            // 2. Beveled Gothic Frame with Corner Brackets
            ctx.strokeStyle = 'rgba(120, 90, 170, 0.6)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px, py, panelW, panelH);

            // Brass/Gilded corner notches
            ctx.fillStyle = '#b388ff';
            ctx.fillRect(px, py, 3, 3);
            ctx.fillRect(px + panelW - 3, py, 3, 3);
            ctx.fillRect(px, py + panelH - 3, 3, 3);
            ctx.fillRect(px + panelW - 3, py + panelH - 3, 3, 3);

            // 3. Header Bar with Glowing Gem
            ctx.fillStyle = 'rgba(30, 20, 50, 0.7)';
            ctx.fillRect(px + 1, py + 1, panelW - 2, 13);
            ctx.fillStyle = '#00e5ff';
            ctx.fillRect(px + pad, py + 5, 4, 4);

            ctx.fillStyle = '#d1c4e9';
            ctx.font = 'bold 8px monospace';
            ctx.textAlign = 'left';
            ctx.fillText('RUINS COMPASS', px + pad + 8, py + 9);

            const pulse = 0.5 + Math.sin(this.playtimeSeconds * 4) * 0.5;

            // 4. Draw connection corridors & room cells
            for (const idStr of Object.keys(layout)) {
                const id = Number(idStr);
                const L = layout[id];
                const cx = px + pad + L.c * cell + cell / 2;
                const cy = py + 14 + pad + L.r * cell + cell / 2;
                const visited = !!this.visitedRooms[id];
                const isCurrent = (id === this.currentRoomId);

                if (!visited && !isCurrent) {
                    // Discreet unexplored grid point (clean micro-dot instead of clunky box)
                    ctx.fillStyle = 'rgba(140, 120, 180, 0.18)';
                    ctx.fillRect(cx - 1, cy - 1, 2, 2);
                    continue;
                }

                // Corridors connecting to visited rooms
                const room = this.rooms[id];
                if (room && room.doors) {
                    room.doors.forEach(d => {
                        const tL = layout[d.targetRoom];
                        if (!tL) return;
                        if (!this.visitedRooms[d.targetRoom] && d.targetRoom !== this.currentRoomId) return;
                        const tx = px + pad + tL.c * cell + cell / 2;
                        const ty = py + 14 + pad + tL.r * cell + cell / 2;

                        // Hallway path
                        ctx.strokeStyle = 'rgba(179, 136, 255, 0.4)';
                        ctx.lineWidth = 3;
                        ctx.beginPath();
                        ctx.moveTo(cx, cy);
                        ctx.lineTo(tx, ty);
                        ctx.stroke();

                        ctx.strokeStyle = 'rgba(237, 231, 246, 0.7)';
                        ctx.lineWidth = 1;
                        ctx.beginPath();
                        ctx.moveTo(cx, cy);
                        ctx.lineTo(tx, ty);
                        ctx.stroke();
                    });
                }

                // Room Cell Background
                const rw = 16;
                const rh = 13;
                const rx = cx - rw / 2;
                const ry = cy - rh / 2;

                if (isCurrent) {
                    // Current Room: Glowing golden halo
                    ctx.fillStyle = `rgba(255, 235, 59, ${0.25 + pulse * 0.25})`;
                    ctx.fillRect(rx - 2, ry - 2, rw + 4, rh + 4);

                    ctx.fillStyle = '#2d184a';
                    ctx.fillRect(rx, ry, rw, rh);
                    ctx.strokeStyle = '#ffeb3b';
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(rx, ry, rw, rh);

                    // Pulsing Red Soul Heart in center of current room
                    const heartScale = 0.8 + pulse * 0.25;
                    ctx.fillStyle = '#ff2244';
                    ctx.beginPath();
                    ctx.moveTo(cx, cy + 2 * heartScale);
                    ctx.lineTo(cx - 3 * heartScale, cy - 1 * heartScale);
                    ctx.arc(cx - 1.5 * heartScale, cy - 2.5 * heartScale, 1.5 * heartScale, Math.PI, 0);
                    ctx.arc(cx + 1.5 * heartScale, cy - 2.5 * heartScale, 1.5 * heartScale, Math.PI, 0);
                    ctx.lineTo(cx + 3 * heartScale, cy - 1 * heartScale);
                    ctx.closePath();
                    ctx.fill();
                } else {
                    // Visited Room
                    ctx.fillStyle = '#201633';
                    ctx.fillRect(rx, ry, rw, rh);
                    ctx.strokeStyle = 'rgba(167, 139, 250, 0.6)';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(rx, ry, rw, rh);

                    // Room ID number
                    ctx.fillStyle = '#c4b5fd';
                    ctx.font = 'bold 8px monospace';
                    ctx.textAlign = 'center';
                    ctx.fillText(String(id), cx, cy + 3);
                }
            }

            // 5. Current Room Name Footer Pill
            const cur = layout[this.currentRoomId];
            if (cur) {
                const footY = py + panelH - 12;
                ctx.fillStyle = 'rgba(20, 12, 34, 0.9)';
                ctx.fillRect(px + 4, footY - 4, panelW - 8, 12);
                ctx.strokeStyle = 'rgba(167, 139, 250, 0.4)';
                ctx.lineWidth = 1;
                ctx.strokeRect(px + 4, footY - 4, panelW - 8, 12);

                ctx.textAlign = 'center';
                ctx.fillStyle = '#ffd700';
                ctx.font = 'bold 7.5px monospace';
                ctx.fillText(`RM ${this.currentRoomId}: ${cur.name.toUpperCase()}`, px + panelW / 2, footY + 4.5);
            }

            ctx.restore();
        }

        /**
         * Render Room Background, Stone Pavers & Walls
         * Micro-design: Authentic retro gothic stone masonry, staggered flagstone floor pavers,
         * ambient lighting shadows, hanging moss vines, wall torches, and skylight shafts.
         */
        renderRoomBackground(ctx) {
            const roomId = this.currentRoomId;

            // 1. Deep Ruins Base Floor
            ctx.fillStyle = '#1c122c';
            ctx.fillRect(40, 100, 560, 320);

            // 2. Staggered Stone Flagstone Pavers (Authentic Undertale Ruins masonry)
            const tileW = 40;
            const tileH = 26;
            ctx.lineWidth = 1;

            for (let y = 100; y < 420; y += tileH) {
                const rowIdx = Math.floor((y - 100) / tileH);
                const rowOffset = (rowIdx % 2 === 1) ? 20 : 0;

                for (let x = 40 - rowOffset; x < 600; x += tileW) {
                    const drawX = Math.max(40, x);
                    const drawW = Math.min(x + tileW, 600) - drawX;
                    const drawH = Math.min(y + tileH, 420) - y;
                    if (drawW <= 0 || drawH <= 0) continue;

                    // Deterministic pseudo-random variation per tile (zero allocations)
                    const hash = Math.abs((rowIdx * 37 + Math.floor(x / tileW) * 73) % 7);
                    const tileColors = ['#231737', '#27193d', '#2c1c44', '#211534', '#291a41', '#25173a', '#1f1331'];
                    ctx.fillStyle = tileColors[hash];
                    ctx.fillRect(drawX, y, drawW, drawH);

                    // Flagstone top/left bevel highlight
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
                    ctx.fillRect(drawX, y, drawW, 1);
                    ctx.fillRect(drawX, y, 1, drawH);

                    // Flagstone mortar seam shadow
                    ctx.fillStyle = '#140c20';
                    ctx.fillRect(drawX, y + drawH - 1, drawW, 1);
                    ctx.fillRect(drawX + drawW - 1, y, 1, drawH);

                    // Occasional weathered crack on ancient stone
                    if (hash === 3 && drawW >= 24) {
                        ctx.fillStyle = 'rgba(10, 6, 18, 0.6)';
                        ctx.fillRect(drawX + 8, y + 6, 8, 1);
                        ctx.fillRect(drawX + 14, y + 7, 6, 1);
                    }
                }
            }

            // 2b. Paved Walkways & Roads ("Jalan")
            this.renderWalkways(ctx, roomId);

            // 3. Ambient Occlusion Shadow along Top and Side Walls
            if (ctx.createLinearGradient) {
                const topShadow = ctx.createLinearGradient(0, 100, 0, 134);
                topShadow.addColorStop(0, 'rgba(10, 6, 18, 0.75)');
                topShadow.addColorStop(1, 'rgba(10, 6, 18, 0)');
                ctx.fillStyle = topShadow;
                ctx.fillRect(40, 100, 560, 34);

                const leftShadow = ctx.createLinearGradient(40, 0, 64, 0);
                leftShadow.addColorStop(0, 'rgba(10, 6, 18, 0.55)');
                leftShadow.addColorStop(1, 'rgba(10, 6, 18, 0)');
                ctx.fillStyle = leftShadow;
                ctx.fillRect(40, 100, 24, 320);

                const rightShadow = ctx.createLinearGradient(600, 0, 576, 0);
                rightShadow.addColorStop(0, 'rgba(10, 6, 18, 0.55)');
                rightShadow.addColorStop(1, 'rgba(10, 6, 18, 0)');
                ctx.fillStyle = rightShadow;
                ctx.fillRect(576, 100, 24, 320);
            }

            // 4. Upper Stone Brick Wall (y = 0..100)
            const brickH = 20;
            const brickW = 48;
            for (let by = 0; by < 96; by += brickH) {
                const bRow = Math.floor(by / brickH);
                const bOffset = (bRow % 2 === 1) ? 24 : 0;
                for (let bx = -bOffset; bx < 640; bx += brickW) {
                    const bHash = Math.abs((bRow * 19 + Math.floor(bx / brickW) * 31) % 5);
                    const wallColors = ['#382452', '#34214e', '#3e295a', '#301d48', '#3b2656'];
                    ctx.fillStyle = wallColors[bHash];
                    ctx.fillRect(Math.max(0, bx), by, Math.min(brickW, 640 - bx), brickH);

                    // Mortar lines
                    ctx.fillStyle = '#1c112a';
                    ctx.fillRect(Math.max(0, bx), by + brickH - 1, Math.min(brickW, 640 - bx), 1);
                    ctx.fillRect(Math.max(0, bx + brickW - 1), by, 1, brickH);

                    // Top brick highlight
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
                    ctx.fillRect(Math.max(0, bx), by, Math.min(brickW, 640 - bx), 1);
                }
            }

            // Wall Carved Cornice / Base Ledge (y = 94..102)
            ctx.fillStyle = '#4c336b';
            ctx.fillRect(0, 94, 640, 4);
            ctx.fillStyle = '#5a3d7d';
            ctx.fillRect(0, 98, 640, 3);
            ctx.fillStyle = '#26173a';
            ctx.fillRect(0, 101, 640, 2);

            // Hanging Lush Vines / Ivy on the Walls
            const vineClusters = [
                { x: 80, y: 30, len: 45 },
                { x: 210, y: 40, len: 35 },
                { x: 440, y: 25, len: 50 },
                { x: 550, y: 35, len: 40 }
            ];
            vineClusters.forEach(v => {
                ctx.fillStyle = '#23522c';
                ctx.fillRect(v.x, v.y, 8, v.len);
                ctx.fillStyle = '#398347';
                ctx.fillRect(v.x + 2, v.y + 4, 5, v.len - 6);
                ctx.fillStyle = '#56ba69';
                for (let vy = v.y + 6; vy < v.y + v.len; vy += 8) {
                    ctx.fillRect(v.x - 3, vy, 4, 3);
                    ctx.fillRect(v.x + 7, vy + 4, 4, 3);
                }
            });

            // Animated Torch Sconces on Walls
            this.renderWallTorch(ctx, 120, 60);
            this.renderWallTorch(ctx, 520, 60);

            // Bottom Wall Baseboard (y = 420..480)
            ctx.fillStyle = '#27173a';
            ctx.fillRect(0, 420, 640, 60);
            ctx.fillStyle = '#3e265c';
            ctx.fillRect(0, 420, 640, 4);
            ctx.fillStyle = '#1a0e28';
            ctx.fillRect(0, 424, 640, 2);

            // Left & Right Solid Border Columns
            ctx.fillStyle = '#2f1c46';
            ctx.fillRect(0, 0, 40, 480);
            ctx.fillRect(600, 0, 40, 480);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(38, 0, 2, 480);
            ctx.fillRect(600, 0, 2, 480);

            // Doorway Openings
            this.renderDoorways(ctx, roomId);

            // Room 1 Sunbeam / Skylight Shaft (Frisk's fall from Mount Ebott!)
            if (roomId === 1) {
                this.renderSkylightShaft(ctx);
            }
        }

        /**
         * Render Animated Wall Torch with Warm Ambient Glow
         */
        renderWallTorch(ctx, tx, ty) {
            // Wrought-iron fixture bracket
            ctx.fillStyle = '#161616';
            ctx.fillRect(tx - 3, ty + 6, 6, 12);
            ctx.fillRect(tx - 6, ty + 12, 12, 3);

            // Torch wooden handle
            ctx.fillStyle = '#5c3a1e';
            ctx.fillRect(tx - 2, ty, 4, 10);
            ctx.fillStyle = '#7a4e29';
            ctx.fillRect(tx - 1, ty + 2, 2, 8);

            // Torch metal head rim
            ctx.fillStyle = '#2d2d2d';
            ctx.fillRect(tx - 4, ty - 2, 8, 3);

            // Warm radial ambient light glow
            if (ctx.createRadialGradient) {
                const glow = ctx.createRadialGradient(tx, ty - 6, 2, tx, ty - 6, 42);
                glow.addColorStop(0, 'rgba(255, 180, 50, 0.28)');
                glow.addColorStop(0.5, 'rgba(255, 120, 20, 0.12)');
                glow.addColorStop(1, 'rgba(255, 100, 10, 0)');
                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(tx, ty - 6, 42, 0, Math.PI * 2);
                ctx.fill();
            }

            // Animated flickering fire flame (3 frames)
            const flameFrame = Math.floor(this.playtimeSeconds * 9 + tx) % 3;
            const flickerH = flameFrame === 1 ? 8 : (flameFrame === 2 ? 11 : 9);
            const flickerW = flameFrame === 1 ? 7 : 5;

            // Outer flame (warm orange)
            ctx.fillStyle = '#ff6b00';
            ctx.beginPath();
            ctx.arc(tx, ty - 4, flickerW, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillRect(tx - flickerW / 2, ty - 4 - flickerH, flickerW, flickerH);

            // Mid flame (amber yellow)
            ctx.fillStyle = '#ffd700';
            ctx.beginPath();
            ctx.arc(tx, ty - 4, flickerW * 0.7, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillRect(tx - 1.5, ty - 4 - flickerH * 0.75, 3, flickerH * 0.75);

            // Inner core (bright white)
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(tx - 1, ty - 4, 2, 3);
        }

        /**
         * Render Heavenly Sunlight Shaft over Room 1 Golden Flowerbed
         */
        renderSkylightShaft(ctx) {
            ctx.save();
            if (ctx.createLinearGradient) {
                const sunGrad = ctx.createLinearGradient(155, 0, 155, 320);
                sunGrad.addColorStop(0, 'rgba(255, 245, 170, 0.22)');
                sunGrad.addColorStop(0.6, 'rgba(255, 235, 130, 0.12)');
                sunGrad.addColorStop(1, 'rgba(255, 220, 80, 0)');
                ctx.fillStyle = sunGrad;

                // Angled skylight beam trapezoid
                ctx.beginPath();
                ctx.moveTo(130, 0);
                ctx.lineTo(195, 0);
                ctx.lineTo(235, 320);
                ctx.lineTo(75, 320);
                ctx.closePath();
                ctx.fill();
            }

            // Floating illuminated dust motes in the beam
            ctx.fillStyle = 'rgba(255, 250, 200, 0.85)';
            for (let i = 0; i < 14; i++) {
                const mx = 95 + ((i * 37 + this.playtimeSeconds * 6) % 125);
                const my = 40 + ((i * 47 + this.playtimeSeconds * 14) % 270);
                const sz = (i % 3 === 0) ? 2 : 1.2;
                ctx.fillRect(mx, my, sz, sz);
            }
            ctx.restore();
        }

        /**
         * Render Paved Walkways & Roads ("Jalan")
         * Micro-Design: Clear cobblestone paths, paved promenades, royal runner carpets,
         * and decorative stone borders guiding the player between entrances and points of interest.
         */
        renderWalkways(ctx, roomId) {
            ctx.save();

            // Helper to draw a stone road segment with distinct borders and cobblestones
            const drawStoneRoad = (rx, ry, rw, rh, isVertical = false) => {
                // Road base fill (rich ancient paving tone)
                ctx.fillStyle = '#2f2042';
                ctx.fillRect(rx, ry, rw, rh);

                // Side curb borders
                ctx.fillStyle = '#4e346b';
                if (!isVertical) {
                    // Horizontal road: borders top & bottom
                    ctx.fillRect(rx, ry, rw, 3);
                    ctx.fillRect(rx, ry + rh - 3, rw, 3);
                    // Lighter curb bevel
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
                    ctx.fillRect(rx, ry, rw, 1);
                    ctx.fillRect(rx, ry + rh - 3, rw, 1);
                } else {
                    // Vertical road: borders left & right
                    ctx.fillRect(rx, ry, 3, rh);
                    ctx.fillRect(rx + rw - 3, ry, 3, rh);
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
                    ctx.fillRect(rx, ry, 1, rh);
                    ctx.fillRect(rx + rw - 3, ry, 1, rh);
                }

                // Cobblestone paver grid texture along the road
                const step = 20;
                ctx.fillStyle = '#231634';
                if (!isVertical) {
                    for (let x = rx + 4; x < rx + rw - 4; x += step) {
                        ctx.fillRect(x, ry + 4, 1, rh - 8);
                    }
                } else {
                    for (let y = ry + 4; y < ry + rh - 4; y += step) {
                        ctx.fillRect(rx + 4, y, rw - 8, 1);
                    }
                }
            };

            // === ROOM 1: The Petal Bed Walkway ===
            if (roomId === 1) {
                // Main stone road from Golden Flowerbed edge across room to East Archway
                // Road centered at y = 260, height 48 (y: 236..284).
                // Starts flush at x = 205 where the flowerbed's right moss edge meets the floor,
                // ensuring top & bottom curb rails emerge with exact symmetry and zero exposed gaps.
                drawStoneRoad(205, 236, 395, 48, false);

                // Circular paved stone plaza encircling the SAVE Star at (380, 260)
                ctx.fillStyle = '#2f2042';
                ctx.beginPath();
                ctx.arc(380, 260, 36, 0, Math.PI * 2);
                ctx.fill();

                // Plaza ring border
                ctx.strokeStyle = '#523770';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(380, 260, 36, 0, Math.PI * 2);
                ctx.stroke();

                ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(380, 260, 37, 0, Math.PI * 2);
                ctx.stroke();

                // Radial stone paving segments centered on (380, 260)
                ctx.strokeStyle = '#231634';
                ctx.lineWidth = 1;
                for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
                    ctx.beginPath();
                    ctx.moveTo(380 + Math.cos(a) * 16, 260 + Math.sin(a) * 16);
                    ctx.lineTo(380 + Math.cos(a) * 34, 260 + Math.sin(a) * 34);
                    ctx.stroke();
                }

                // Scatter golden petals along the paved walkway
                ctx.fillStyle = '#ffd700';
                const petals = [
                    [225, 252], [255, 268], [290, 248], [330, 265],
                    [425, 250], [465, 268], [510, 245], [545, 262]
                ];
                petals.forEach(([px, py]) => {
                    ctx.fillRect(px, py, 2.5, 2);
                });
            }

            // === ROOM 2: Hall of the Prism Walkway ===
            if (roomId === 2) {
                // East-West main promenade
                drawStoneRoad(40, 236, 560, 48, false);

                // South branch leading down to Crystal Grotto
                drawStoneRoad(296, 284, 48, 136, true);

                // Colored stone mosaic rings under the 3 pressure plates
                const plateRings = [
                    { x: 180, y: 260, col: 'rgba(231, 76, 60, 0.45)' },
                    { x: 320, y: 260, col: 'rgba(52, 152, 219, 0.45)' },
                    { x: 460, y: 260, col: 'rgba(230, 126, 34, 0.45)' }
                ];
                plateRings.forEach(r => {
                    ctx.strokeStyle = r.col;
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.arc(r.x, r.y, 28, 0, Math.PI * 2);
                    ctx.stroke();
                });
            }

            // === ROOM 3: The Ancient Crossroads ===
            if (roomId === 3) {
                // Horizontal Avenue (West to East)
                drawStoneRoad(40, 236, 560, 48, false);

                // Vertical Avenue (North Vault to South Cavern)
                drawStoneRoad(296, 100, 48, 320, true);

                // Grand Central Compass Plaza at (320, 260)
                const cx = 320;
                const cy = 260;
                ctx.fillStyle = '#2f2042';
                ctx.beginPath();
                ctx.arc(cx, cy, 46, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = '#5a3d7d';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(cx, cy, 46, 0, Math.PI * 2);
                ctx.stroke();

                // Inner medallion ring
                ctx.strokeStyle = '#caa53d';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(cx, cy, 28, 0, Math.PI * 2);
                ctx.stroke();

                // 4-Point Compass Rose Star
                ctx.fillStyle = '#ffd700';
                // North Point
                ctx.beginPath();
                ctx.moveTo(cx, cy - 24);
                ctx.lineTo(cx - 5, cy - 5);
                ctx.lineTo(cx + 5, cy - 5);
                ctx.closePath();
                ctx.fill();
                // South Point
                ctx.beginPath();
                ctx.moveTo(cx, cy + 24);
                ctx.lineTo(cx - 5, cy + 5);
                ctx.lineTo(cx + 5, cy + 5);
                ctx.closePath();
                ctx.fill();
                // East Point
                ctx.beginPath();
                ctx.moveTo(cx + 24, cy);
                ctx.lineTo(cx + 5, cy - 5);
                ctx.lineTo(cx + 5, cy + 5);
                ctx.closePath();
                ctx.fill();
                // West Point
                ctx.beginPath();
                ctx.moveTo(cx - 24, cy);
                ctx.lineTo(cx - 5, cy - 5);
                ctx.lineTo(cx - 5, cy + 5);
                ctx.closePath();
                ctx.fill();

                // Center silver jewel
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(cx, cy, 4, 0, Math.PI * 2);
                ctx.fill();
            }

            // === ROOM 4: Hearth of the Guardian (Royal Carpet Runner & Volcanic Arena) ===
            if (roomId === 4) {
                const isIgnisHostile = !this.ignis.defeated && !this.ignis.spared;

                // 1. Blistering Volcanic Heat Ambience (when Ignis is guarding)
                if (isIgnisHostile && ctx.createRadialGradient) {
                    const heatGlow = ctx.createRadialGradient(320, 240, 20, 320, 240, 290);
                    const heatPulse = 0.14 + Math.sin(this.playtimeSeconds * 3.5) * 0.05;
                    heatGlow.addColorStop(0, `rgba(255, 60, 0, ${heatPulse * 1.6})`);
                    heatGlow.addColorStop(0.55, `rgba(255, 30, 0, ${heatPulse})`);
                    heatGlow.addColorStop(1, 'rgba(255, 10, 0, 0)');
                    ctx.fillStyle = heatGlow;
                    ctx.fillRect(40, 100, 560, 320);
                }

                // 2. Molten Magma Fissures / Fiery Veins through the stone pavers
                if (isIgnisHostile) {
                    const fissurePulse = 0.65 + Math.sin(this.playtimeSeconds * 4.5) * 0.35;
                    const fissureBranches = [
                        // North-East fissure towards north wall
                        [ [320, 204], [355, 180], [405, 168], [465, 145], [515, 138] ],
                        // South-East fissure towards south wall
                        [ [320, 316], [365, 342], [415, 368], [475, 376], [535, 388] ],
                        // South-West fissure towards entrance path
                        [ [264, 260], [220, 292], [178, 336], [135, 372] ],
                        // North-West fissure towards high corner
                        [ [275, 214], [228, 188], [182, 158], [138, 148] ],
                        // Branching veins
                        [ [405, 168], [435, 202], [485, 218] ],
                        [ [365, 342], [345, 386], [332, 416] ]
                    ];

                    fissureBranches.forEach(branch => {
                        // Outer heat radiation
                        ctx.strokeStyle = `rgba(255, 50, 0, ${fissurePulse * 0.4})`;
                        ctx.lineWidth = 5;
                        ctx.beginPath();
                        ctx.moveTo(branch[0][0], branch[0][1]);
                        for (let i = 1; i < branch.length; i++) ctx.lineTo(branch[i][0], branch[i][1]);
                        ctx.stroke();

                        // Molten lava vein
                        ctx.strokeStyle = '#ff4500';
                        ctx.lineWidth = 2.5;
                        ctx.beginPath();
                        ctx.moveTo(branch[0][0], branch[0][1]);
                        for (let i = 1; i < branch.length; i++) ctx.lineTo(branch[i][0], branch[i][1]);
                        ctx.stroke();

                        // Yellow-hot magma core
                        ctx.strokeStyle = '#ffdd33';
                        ctx.lineWidth = 1;
                        ctx.beginPath();
                        ctx.moveTo(branch[0][0], branch[0][1]);
                        for (let i = 1; i < branch.length; i++) ctx.lineTo(branch[i][0], branch[i][1]);
                        ctx.stroke();
                    });
                }

                // Velvet crimson runner from West entrance to center arena
                ctx.fillStyle = '#7a1932';
                ctx.fillRect(40, 238, 280, 44);

                // Gold braided trim borders
                ctx.fillStyle = '#caa53d';
                ctx.fillRect(40, 238, 280, 3);
                ctx.fillRect(40, 279, 280, 3);

                // Golden royal dais under SAVE Star at (120, 260)
                ctx.fillStyle = '#5c1024';
                ctx.beginPath();
                ctx.arc(120, 260, 28, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = '#caa53d';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(120, 260, 28, 0, Math.PI * 2);
                ctx.stroke();

                ctx.strokeStyle = 'rgba(255, 235, 120, 0.4)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(120, 260, 24, 0, Math.PI * 2);
                ctx.stroke();

                // North carpet avenue leading to the Great Surface Gate
                ctx.fillStyle = '#7a1932';
                ctx.fillRect(296, 102, 48, 140);
                ctx.fillStyle = '#caa53d';
                ctx.fillRect(296, 102, 3, 140);
                ctx.fillRect(341, 102, 3, 140);

                // Grand circular boss arena dais at (320, 260)
                ctx.fillStyle = '#7a1932';
                ctx.beginPath();
                ctx.arc(320, 260, 56, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = '#caa53d';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(320, 260, 56, 0, Math.PI * 2);
                ctx.stroke();

                // Burning arena outer perimeter ring when Ignis is hostile
                if (isIgnisHostile) {
                    const rimPulse = 0.5 + Math.sin(this.playtimeSeconds * 6) * 0.4;
                    ctx.strokeStyle = `rgba(255, 80, 0, ${rimPulse})`;
                    ctx.lineWidth = 3.5;
                    ctx.beginPath();
                    ctx.arc(320, 260, 59, 0, Math.PI * 2);
                    ctx.stroke();
                }

                // Gold sunburst pattern
                ctx.strokeStyle = 'rgba(255, 215, 0, 0.4)';
                ctx.lineWidth = 1.5;
                for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
                    ctx.beginPath();
                    ctx.moveTo(320 + Math.cos(a) * 20, 260 + Math.sin(a) * 20);
                    ctx.lineTo(320 + Math.cos(a) * 50, 260 + Math.sin(a) * 50);
                    ctx.stroke();
                }
            }

            // === ROOM 5: The Hidden Vault ===
            if (roomId === 5) {
                // Central gilded stone aisle from south entrance (y=407) all the way to the plaque (y=110)
                drawStoneRoad(296, 108, 48, 312, true);

                // Grand entrance foyer plaza at floor center (320, 260) — octagonal stone mosaic
                ctx.fillStyle = '#1e1530';
                ctx.beginPath();
                ctx.arc(320, 260, 78, 0, Math.PI * 2);
                ctx.fill();

                // Octagonal mosaic border ring
                ctx.strokeStyle = '#8c6c10';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(320, 260, 78, 0, Math.PI * 2);
                ctx.stroke();

                ctx.strokeStyle = '#caa53d';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(320, 260, 74, 0, Math.PI * 2);
                ctx.stroke();

                // 8 golden radial paving spokes from center
                ctx.strokeStyle = '#8c6c10';
                ctx.lineWidth = 1;
                for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
                    ctx.beginPath();
                    ctx.moveTo(320 + Math.cos(a) * 20, 260 + Math.sin(a) * 20);
                    ctx.lineTo(320 + Math.cos(a) * 72, 260 + Math.sin(a) * 72);
                    ctx.stroke();
                }

                // Inner concentric medallion
                ctx.strokeStyle = '#caa53d';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(320, 260, 24, 0, Math.PI * 2);
                ctx.stroke();

                // Central golden coin sunburst
                ctx.fillStyle = '#7a5c10';
                ctx.beginPath();
                ctx.arc(320, 260, 12, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#caa53d';
                ctx.beginPath();
                ctx.arc(320, 260, 8, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ffe082';
                ctx.beginPath();
                ctx.arc(320, 260, 4, 0, Math.PI * 2);
                ctx.fill();

                // Gold diamond inlay markers along the aisle path
                ctx.fillStyle = '#caa53d';
                for (let y = 132; y < 400; y += 32) {
                    if (y > 230 && y < 295) continue; // Skip through plaza
                    ctx.beginPath();
                    ctx.moveTo(320, y);
                    ctx.lineTo(326, y + 7);
                    ctx.lineTo(320, y + 14);
                    ctx.lineTo(314, y + 7);
                    ctx.closePath();
                    ctx.fill();
                }

                // 4 decorative gem alcove niches on left wall (x ≈ 55, y at quarter heights)
                const alcovesL = [140, 210, 310, 380];
                alcovesL.forEach((ay, i) => {
                    // Alcove niche recess
                    ctx.fillStyle = '#130e1e';
                    ctx.fillRect(44, ay, 32, 28);
                    ctx.strokeStyle = '#8c6c10';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(44, ay, 32, 28);

                    // Glowing gem inside (color cycles: ruby, emerald, sapphire, amethyst)
                    const gemColors = ['#e53935', '#43a047', '#1e88e5', '#8e24aa'];
                    const gemGlows = ['rgba(229,57,53,0.3)', 'rgba(67,160,71,0.3)', 'rgba(30,136,229,0.3)', 'rgba(142,36,170,0.3)'];
                    const gemPulse = 0.6 + Math.sin(this.playtimeSeconds * 3 + i * 1.2) * 0.3;

                    ctx.fillStyle = gemGlows[i];
                    ctx.fillRect(44, ay, 32, 28);

                    ctx.fillStyle = gemColors[i];
                    ctx.beginPath();
                    ctx.arc(60, ay + 14, 7, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.fillStyle = `rgba(255, 255, 255, ${gemPulse * 0.5})`;
                    ctx.fillRect(57, ay + 11, 3, 2);
                });

                // 4 decorative gem alcove niches on right wall
                const alcovesR = [140, 210, 310, 380];
                alcovesR.forEach((ay, i) => {
                    ctx.fillStyle = '#130e1e';
                    ctx.fillRect(564, ay, 32, 28);
                    ctx.strokeStyle = '#8c6c10';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(564, ay, 32, 28);

                    const gemColors = ['#e53935', '#43a047', '#1e88e5', '#8e24aa'];
                    const gemGlows = ['rgba(229,57,53,0.3)', 'rgba(67,160,71,0.3)', 'rgba(30,136,229,0.3)', 'rgba(142,36,170,0.3)'];
                    const gemPulse = 0.6 + Math.sin(this.playtimeSeconds * 3 + i * 1.2 + Math.PI) * 0.3;

                    ctx.fillStyle = gemGlows[i];
                    ctx.fillRect(564, ay, 32, 28);

                    ctx.fillStyle = gemColors[i];
                    ctx.beginPath();
                    ctx.arc(580, ay + 14, 7, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.fillStyle = `rgba(255, 255, 255, ${gemPulse * 0.5})`;
                    ctx.fillRect(577, ay + 11, 3, 2);
                });

                // Scattered gold coin sparkles across the floor
                const coinSparkle = Math.sin(this.playtimeSeconds * 5) > 0;
                const coinPositions = [
                    [115, 155], [520, 170], [100, 300], [530, 290],
                    [145, 370], [490, 360], [200, 180], [450, 380]
                ];
                coinPositions.forEach(([cx, cy], ci) => {
                    const on = Math.sin(this.playtimeSeconds * 4 + ci * 0.9) > 0;
                    ctx.fillStyle = on ? '#ffe082' : '#caa53d';
                    ctx.fillRect(cx, cy, 3, 2);
                });
            }

            // === ROOM 6: Whispering Cavern ===
            if (roomId === 6) {
                // Winding cavern path curving around the pool
                drawStoneRoad(296, 100, 48, 80, true);
                // Curve East towards Library
                drawStoneRoad(296, 170, 304, 44, false);
                drawStoneRoad(560, 210, 40, 54, true);
                // Branch South towards Sunken Shrine
                drawStoneRoad(296, 340, 48, 80, true);
            }

            // === ROOM 7: The Forgotten Library ===
            if (roomId === 7) {
                // Rich wooden parquet aisle from West entrance
                ctx.fillStyle = '#3a2414';
                ctx.fillRect(40, 238, 560, 44);
                ctx.fillStyle = '#5c3d24';
                ctx.fillRect(40, 238, 560, 2);
                ctx.fillRect(40, 280, 560, 2);
                // Parquet plank seams
                ctx.fillStyle = '#22140a';
                for (let x = 44; x < 600; x += 18) {
                    ctx.fillRect(x, 240, 1, 40);
                }
            }

            // === ROOM 8: Crystal Grotto ===
            if (roomId === 8) {
                // Azure crystalline path
                drawStoneRoad(296, 100, 48, 320, true);
                // Crystalline flecks along the path
                ctx.fillStyle = '#4cc9f0';
                for (let y = 120; y < 400; y += 22) {
                    ctx.fillRect(312 + ((y * 13) % 16), y, 2.5, 2.5);
                }
            }

            // === ROOM 9: The Deep Spring ===
            if (roomId === 9) {
                // Gentle mossy stone path to spring
                drawStoneRoad(296, 100, 48, 140, true);
            }

            // === ROOM 10: The Sunken Shrine ===
            if (roomId === 10) {
                // Sacred temple path
                drawStoneRoad(296, 100, 48, 220, true);
                // Carved hieroglyph lines
                ctx.fillStyle = '#ffd700';
                for (let y = 120; y < 300; y += 32) {
                    ctx.fillRect(314, y, 12, 2);
                    ctx.fillRect(318, y - 4, 4, 10);
                }
            }

            // === ROOM 11: The Celestial Trial Chamber ===
            if (roomId === 11) {
                // Central paved trial arena with cosmic constellation floor circle
                ctx.fillStyle = '#181228';
                ctx.beginPath();
                ctx.arc(320, 270, 160, 0, Math.PI * 2);
                ctx.fill();

                // Concentric celestial rings
                ctx.strokeStyle = '#3d2d60';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(320, 270, 160, 0, Math.PI * 2);
                ctx.stroke();

                ctx.strokeStyle = '#5a3d8c';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(320, 270, 150, 0, Math.PI * 2);
                ctx.stroke();

                // Connecting stone paths
                drawStoneRoad(296, 370, 48, 50, true); // South aisle from entrance to grid
                drawStoneRoad(296, 120, 48, 60, true); // North aisle to altar

                // Connecting grid lines between plates
                ctx.strokeStyle = '#372355';
                ctx.lineWidth = 3;
                [190, 270, 350].forEach(gy => {
                    ctx.beginPath();
                    ctx.moveTo(200, gy);
                    ctx.lineTo(440, gy);
                    ctx.stroke();
                });
                [200, 320, 440].forEach(gx => {
                    ctx.beginPath();
                    ctx.moveTo(gx, 190);
                    ctx.lineTo(gx, 350);
                    ctx.stroke();
                });
            }

            ctx.restore();
        }

        /**
         * Render Archway Doorways based on Room ID
         * Featuring 3D perspective stone staircases/hallways, flanking columns, lit torch sconces,
         * animated glowing floor chevrons, and inner corridor depth.
         */
        renderDoorways(ctx, roomId) {
            // East Doorways (Rooms 1, 2, 3, 6)
            if (roomId === 1 || roomId === 2 || roomId === 3 || roomId === 6) {
                this.renderEastPortal(ctx, 594, 210, 46, 100);
            }

            // West Doorways (Rooms 2, 3, 4, 7)
            if (roomId === 2 || roomId === 3 || roomId === 4 || roomId === 7) {
                this.renderWestPortal(ctx, 0, 210, 46, 100);
            }

            // North Doorways: vault (3), cavern (6), grotto (8), spring (9), shrine (10), trial (2)
            if (roomId === 2) {
                this.renderNorthPortal(ctx, 250, 0, 140, 102, { isCrystal: true });
            } else if (roomId === 3) {
                this.renderNorthPortal(ctx, 250, 0, 140, 102, { isGold: true });
            } else if (roomId === 9) {
                this.renderNorthPortal(ctx, 220, 0, 200, 102, { isCrystal: true });
            } else if (roomId === 6 || roomId === 8 || roomId === 10) {
                this.renderNorthPortal(ctx, 220, 0, 200, 102);
            }

            // South Doorways: vault back to 3 (5), trial back to 2 (11), crossroad→cavern (3),
            // hall→grotto (2), grotto→spring (8), cavern→shrine (6)
            if (roomId === 5) {
                this.renderSouthPortal(ctx, 270, 412, 100, 68, { isGold: true });
            } else if (roomId === 11) {
                this.renderSouthPortal(ctx, 270, 412, 100, 68, { isCrystal: true });
            } else if (roomId === 3) {
                this.renderSouthPortal(ctx, 240, 412, 160, 68);
            } else if (roomId === 2) {
                this.renderSouthPortal(ctx, 220, 412, 200, 68, { isCrystal: true });
            } else if (roomId === 8) {
                this.renderSouthPortal(ctx, 270, 412, 100, 68, { isCrystal: true });
            } else if (roomId === 6) {
                const hasKey = Array.isArray(this.player.inventory)
                    && this.player.inventory.indexOf('Rusty Key') !== -1;
                this.renderSouthPortal(ctx, 220, 412, 200, 68, { isPortcullis: true, hasKey });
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
                    if (ctx.createLinearGradient) {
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
                    }
                } else {
                    // Blazing Inferno Barrier (Guardian Ignis's Eternal Flame)
                    if (ctx.createLinearGradient) {
                        const barrierGlow = ctx.createLinearGradient(320, 50, 320, 106);
                        barrierGlow.addColorStop(0, 'rgba(255, 30, 0, 0.65)');
                        barrierGlow.addColorStop(0.65, 'rgba(255, 100, 0, 0.85)');
                        barrierGlow.addColorStop(1, 'rgba(255, 210, 0, 0.95)');
                        ctx.fillStyle = barrierGlow;
                        ctx.fillRect(260, 50, 120, 52);
                    } else {
                        ctx.fillStyle = 'rgba(255, 60, 0, 0.85)';
                        ctx.fillRect(260, 50, 120, 52);
                    }

                    // 20 Multi-layered dancing flame tongues
                    const flameCount = 20;
                    for (let f = 0; f < flameCount; f++) {
                        const fx = 262 + f * 6;
                        const t = this.playtimeSeconds * 10 + f * 0.85;
                        const fh = 18 + Math.sin(t) * 8 + Math.cos(t * 1.7) * 6;
                        const fw = 7;

                        // Deep crimson outer lick
                        ctx.fillStyle = '#cc1800';
                        ctx.beginPath();
                        ctx.moveTo(fx - fw / 2, 102);
                        if (typeof ctx.quadraticCurveTo === 'function') {
                            ctx.quadraticCurveTo(fx + Math.sin(t * 1.5) * 4, 102 - fh * 0.6, fx, 102 - fh);
                            ctx.quadraticCurveTo(fx - Math.sin(t * 1.5) * 3, 102 - fh * 0.6, fx + fw / 2, 102);
                        } else {
                            ctx.lineTo(fx, 102 - fh);
                            ctx.lineTo(fx + fw / 2, 102);
                        }
                        ctx.closePath();
                        ctx.fill();

                        // Blazing orange body
                        ctx.fillStyle = '#ff6600';
                        ctx.beginPath();
                        ctx.moveTo(fx - fw * 0.35, 102);
                        if (typeof ctx.quadraticCurveTo === 'function') {
                            ctx.quadraticCurveTo(fx, 102 - fh * 0.5, fx, 102 - fh * 0.8);
                            ctx.quadraticCurveTo(fx, 102 - fh * 0.5, fx + fw * 0.35, 102);
                        } else {
                            ctx.lineTo(fx, 102 - fh * 0.8);
                            ctx.lineTo(fx + fw * 0.35, 102);
                        }
                        ctx.closePath();
                        ctx.fill();

                        // Yellow-hot core
                        ctx.fillStyle = '#ffee22';
                        ctx.fillRect(fx - 1.5, 102 - fh * 0.45, 3, fh * 0.45);

                        // White-hot flame base
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(fx - 1, 100, 2, 2);
                    }

                    // Leaping ember sparks rising into the ceiling
                    for (let s = 0; s < 8; s++) {
                        const sparkT = (this.playtimeSeconds * 36 + s * 17) % 55;
                        const sx = 266 + ((s * 29 + Math.floor(this.playtimeSeconds * 12)) % 108);
                        const sy = 100 - sparkT;
                        if (sy > 45) {
                            ctx.fillStyle = (s % 2 === 0) ? '#ffd700' : '#ff4500';
                            ctx.fillRect(sx, sy, 2, 2);
                        }
                    }

                    // Pulsing Demonic Barrier Sigil
                    const sealPulse = 0.7 + Math.sin(this.playtimeSeconds * 6) * 0.3;
                    ctx.strokeStyle = `rgba(255, 220, 50, ${sealPulse})`;
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(288, 62, 64, 22);
                    ctx.fillStyle = 'rgba(20, 6, 2, 0.75)';
                    ctx.fillRect(289, 63, 62, 20);
                    ctx.fillStyle = `rgba(255, 230, 80, ${sealPulse})`;
                    ctx.font = 'bold 9px monospace';
                    ctx.textAlign = 'center';
                    ctx.fillText('🔥 SEALED 🔥', 320, 77);
                }
            }
        }

        /**
         * Render an Ornate Descending South Portal / Archway
         * Featuring 3D perspective stone steps, flanking archway pillars with lit torch sconces,
         * animated glowing floor chevrons, and inner corridor depth.
         */
        renderSouthPortal(ctx, x, y, width, height, theme = {}) {
            const chvPulse = 0.5 + Math.sin(this.playtimeSeconds * 4) * 0.4;
            const isGold = theme.isGold || false;
            const isCrystal = theme.isCrystal || false;
            const isPortcullis = theme.isPortcullis || false;
            const hasKey = theme.hasKey || false;

            const cx = x + width / 2;
            const pillarW = 14;

            // 1. Flanking Stone Pillars (Left & Right)
            const drawPillar = (px) => {
                // Base block
                ctx.fillStyle = isGold ? '#5c4515' : '#27173a';
                ctx.fillRect(px, y, pillarW, height);
                // Pillar shaft body
                ctx.fillStyle = isGold ? '#7a5c1e' : '#452b61';
                ctx.fillRect(px + 2, y, pillarW - 4, height);
                // Vertical highlight bevel
                ctx.fillStyle = isGold ? 'rgba(255, 220, 120, 0.35)' : 'rgba(255, 255, 255, 0.12)';
                ctx.fillRect(px + 2, y, 2, height);
                // Capital cornice trim at top
                ctx.fillStyle = isGold ? '#caa53d' : '#6f489c';
                ctx.fillRect(px - 2, y - 2, pillarW + 4, 4);
                ctx.fillStyle = isGold ? '#ffe082' : '#8e62c2';
                ctx.fillRect(px - 1, y - 2, pillarW + 2, 1);
            };

            // Left and right pillars
            drawPillar(x - pillarW + 2);
            drawPillar(x + width - 2);

            // 2. Ornate Gothic Arch Keystone / Lintel Header (y = y - 3 .. y + 4)
            ctx.fillStyle = isGold ? '#5c4515' : '#27173a';
            ctx.fillRect(x, y - 3, width, 7);
            ctx.fillStyle = isGold ? '#7a5c1e' : '#4c336b';
            ctx.fillRect(x, y - 2, width, 5);
            ctx.fillStyle = isGold ? '#caa53d' : '#6f489c';
            ctx.fillRect(x, y - 2, width, 1.5);
            // Central carved keystone
            ctx.fillStyle = isGold ? '#caa53d' : '#5f3c82';
            ctx.fillRect(cx - 10, y - 5, 20, 9);
            ctx.fillStyle = isGold ? '#ffd700' : '#8254b0';
            ctx.fillRect(cx - 8, y - 5, 16, 2);
            ctx.fillStyle = isGold ? '#ffe082' : '#27173a';
            ctx.fillRect(cx - 3, y - 1, 6, 4);

            // 3. Descending Perspective Stone Steps (5 Stepped Treads)
            const stepCount = 5;
            const stepH = Math.floor((height - 4) / stepCount);

            for (let s = 0; s < stepCount; s++) {
                const stepY = y + 4 + s * stepH;
                const inset = s * 4;
                const stepX = x + inset;
                const stepW = width - inset * 2;
                if (stepW <= 0) continue;

                // Step Tread Fill (Recedes into darkness with distance)
                if (isGold) {
                    const goldTreads = ['#4a3612', '#3d2c0e', '#30220a', '#241907', '#181004'];
                    ctx.fillStyle = goldTreads[s] || '#120d04';
                } else if (isCrystal) {
                    const crystalTreads = ['#203055', '#192544', '#131c33', '#0e1424', '#080c16'];
                    ctx.fillStyle = crystalTreads[s] || '#080c16';
                } else {
                    const ruinsTreads = ['#3d2757', '#321f47', '#271838', '#1d112b', '#120a1c'];
                    ctx.fillStyle = ruinsTreads[s] || '#0a0512';
                }
                ctx.fillRect(stepX, stepY, stepW, stepH);

                // Step Top Lip Bevel Highlight
                if (isGold) {
                    ctx.fillStyle = s === 0 ? '#caa53d' : 'rgba(202, 165, 61, 0.4)';
                } else if (isCrystal) {
                    ctx.fillStyle = s === 0 ? '#4cc9f0' : 'rgba(76, 201, 240, 0.35)';
                } else {
                    ctx.fillStyle = s === 0 ? '#7a52a3' : 'rgba(122, 82, 163, 0.35)';
                }
                ctx.fillRect(stepX, stepY, stepW, 1.5);

                // Step Riser Drop Shadow
                ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
                ctx.fillRect(stepX, stepY + stepH - 1.5, stepW, 1.5);

                // Flagstone vertical mortar seams on steps (perspective depth lines)
                ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
                const seamSpacing = 36;
                for (let sx = stepX + seamSpacing; sx < stepX + stepW - 8; sx += seamSpacing) {
                    ctx.fillRect(sx, stepY, 1, stepH);
                }
            }

            // 4. Perspective Corridor Side Walls (Angled Jamb Insets)
            ctx.fillStyle = isGold ? '#2a1a08' : '#140c20';
            ctx.beginPath();
            ctx.moveTo(x, y + 4);
            ctx.lineTo(x + (stepCount - 1) * 4, y + height);
            ctx.lineTo(x, y + height);
            ctx.closePath();
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(x + width, y + 4);
            ctx.lineTo(x + width - (stepCount - 1) * 4, y + height);
            ctx.lineTo(x + width, y + height);
            ctx.closePath();
            ctx.fill();

            // 5. Corridor Depth Darkness Gradient at the bottom
            if (ctx.createLinearGradient) {
                const depthGrad = ctx.createLinearGradient(0, y + 4, 0, y + height);
                depthGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
                depthGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0.15)');
                depthGrad.addColorStop(1, 'rgba(0, 0, 0, 0.85)');
                ctx.fillStyle = depthGrad;
                ctx.fillRect(x, y + 4, width, height - 4);
            }

            // 6. Flanking Torches / Crystals on the Pillars with Radial Glow
            const torchY = y + 16;
            const torchL = x - pillarW / 2 + 1;
            const torchR = x + width + pillarW / 2 - 3;

            if (isCrystal) {
                // Glowing cyan crystal cluster sconces
                const drawCrystalSconce = (tx) => {
                    ctx.fillStyle = '#4cc9f0';
                    ctx.beginPath(); ctx.arc(tx, torchY, 4, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(tx - 1, torchY - 1, 2, 2);
                    if (ctx.createRadialGradient) {
                        const cg = ctx.createRadialGradient(tx, torchY, 1, tx, torchY, 28);
                        cg.addColorStop(0, 'rgba(76, 201, 240, 0.35)');
                        cg.addColorStop(1, 'rgba(76, 201, 240, 0)');
                        ctx.fillStyle = cg;
                        ctx.beginPath(); ctx.arc(tx, torchY, 28, 0, Math.PI * 2); ctx.fill();
                    }
                };
                drawCrystalSconce(torchL);
                drawCrystalSconce(torchR);
            } else if (isGold) {
                this.renderWallTorch(ctx, torchL, torchY);
                this.renderWallTorch(ctx, torchR, torchY);
                if (ctx.createRadialGradient) {
                    const goldPool = ctx.createRadialGradient(cx, y + 18, 5, cx, y + 18, 60);
                    goldPool.addColorStop(0, 'rgba(255, 215, 0, 0.16)');
                    goldPool.addColorStop(1, 'rgba(255, 215, 0, 0)');
                    ctx.fillStyle = goldPool;
                    ctx.fillRect(x, y, width, height);
                }
            } else {
                this.renderWallTorch(ctx, torchL, torchY);
                this.renderWallTorch(ctx, torchR, torchY);
            }

            // 7. Portcullis Bars if Gated / Locked (Room 6)
            if (isPortcullis && !hasKey) {
                ctx.fillStyle = 'rgba(40, 10, 10, 0.65)';
                ctx.fillRect(x + 4, y + 4, width - 8, height - 4);
                ctx.strokeStyle = '#c0392b';
                ctx.lineWidth = 2;
                ctx.strokeRect(x + 4, y + 4, width - 8, height - 4);

                // Vertical iron portcullis bars
                ctx.strokeStyle = '#7a2f28';
                ctx.lineWidth = 3;
                for (let bx = x + 18; bx < x + width - 12; bx += 18) {
                    ctx.beginPath();
                    ctx.moveTo(bx, y + 4);
                    ctx.lineTo(bx, y + height);
                    ctx.stroke();
                    // Bar spike / cross bolt
                    ctx.fillStyle = '#b71c1c';
                    ctx.fillRect(bx - 3, y + 24, 6, 3);
                }

                // Iron Padlock in center
                ctx.fillStyle = '#3a1010';
                ctx.fillRect(cx - 14, y + 16, 28, 22);
                ctx.strokeStyle = '#e74c3c';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(cx - 14, y + 16, 28, 22);
                // Keyhole
                ctx.fillStyle = '#ffd700';
                ctx.beginPath(); ctx.arc(cx, y + 23, 3, 0, Math.PI * 2); ctx.fill();
                ctx.fillRect(cx - 1.5, y + 23, 3, 6);
                return;
            }

            // 8. Animated Guiding Floor Chevron Navigation Markers (Pulsing ▼ ▼)
            const chvColor = isGold ? `rgba(255, 215, 0, ${chvPulse})` :
                             isCrystal ? `rgba(100, 240, 255, ${chvPulse})` :
                             `rgba(255, 235, 59, ${chvPulse})`;

            ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
            ctx.font = 'bold 13px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('▼', cx - 8, y + 15);
            ctx.fillText('▼', cx + 8, y + 15);

            ctx.fillStyle = chvColor;
            ctx.fillText('▼', cx - 8, y + 14);
            ctx.fillText('▼', cx + 8, y + 14);

            ctx.fillStyle = isGold ? `rgba(255, 215, 0, ${chvPulse * 0.5})` : `rgba(255, 235, 59, ${chvPulse * 0.5})`;
            ctx.font = 'bold 10px monospace';
            ctx.fillText('▼', cx, y + 32);
        }

        /**
         * Render an Ornate Ascending North Portal / Archway
         * Featuring ascending stone steps into the upper corridor, flanking stone pillars,
         * torches, pulsing upward navigational chevrons, and ambient threshold lighting.
         */
        renderNorthPortal(ctx, x, y, width, height, theme = {}) {
            const chvPulse = 0.5 + Math.sin(this.playtimeSeconds * 4) * 0.4;
            const isGold = theme.isGold || false;
            const isCrystal = theme.isCrystal || false;
            const cx = x + width / 2;
            const pillarW = 14;

            // 1. Flanking Stone Pillars (Left & Right)
            const drawPillar = (px) => {
                ctx.fillStyle = isGold ? '#5c4515' : '#27173a';
                ctx.fillRect(px, y, pillarW, height);
                ctx.fillStyle = isGold ? '#7a5c1e' : '#452b61';
                ctx.fillRect(px + 2, y, pillarW - 4, height);
                ctx.fillStyle = isGold ? 'rgba(255, 220, 120, 0.35)' : 'rgba(255, 255, 255, 0.12)';
                ctx.fillRect(px + 2, y, 2, height);
                ctx.fillStyle = isGold ? '#caa53d' : '#6f489c';
                ctx.fillRect(px - 2, y + height - 2, pillarW + 4, 4);
            };

            drawPillar(x - pillarW + 2);
            drawPillar(x + width - 2);

            // 2. Ascending Stone Steps (receding upwards into hallway)
            const stepCount = 5;
            const stepH = Math.floor((height - 4) / stepCount);

            for (let s = 0; s < stepCount; s++) {
                const stepY = y + height - (s + 1) * stepH;
                const inset = s * 4;
                const stepX = x + inset;
                const stepW = width - inset * 2;
                if (stepW <= 0) continue;

                if (isGold) {
                    const goldTreads = ['#4a3612', '#3d2c0e', '#30220a', '#241907', '#181004'];
                    ctx.fillStyle = goldTreads[s] || '#120d04';
                } else if (isCrystal) {
                    const crystalTreads = ['#203055', '#192544', '#131c33', '#0e1424', '#080c16'];
                    ctx.fillStyle = crystalTreads[s] || '#080c16';
                } else {
                    const ruinsTreads = ['#3d2757', '#321f47', '#271838', '#1d112b', '#120a1c'];
                    ctx.fillStyle = ruinsTreads[s] || '#0a0512';
                }
                ctx.fillRect(stepX, stepY, stepW, stepH);

                // Step lip highlight
                if (isGold) {
                    ctx.fillStyle = s === 0 ? '#caa53d' : 'rgba(202, 165, 61, 0.4)';
                } else if (isCrystal) {
                    ctx.fillStyle = s === 0 ? '#4cc9f0' : 'rgba(76, 201, 240, 0.35)';
                } else {
                    ctx.fillStyle = s === 0 ? '#7a52a3' : 'rgba(122, 82, 163, 0.35)';
                }
                ctx.fillRect(stepX, stepY + stepH - 1.5, stepW, 1.5);

                // Seams
                ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
                for (let sx = stepX + 36; sx < stepX + stepW - 8; sx += 36) {
                    ctx.fillRect(sx, stepY, 1, stepH);
                }
            }

            // 3. Hallway Depth Gradient (darkness towards top)
            if (ctx.createLinearGradient) {
                const depthGrad = ctx.createLinearGradient(0, y + height, 0, y);
                depthGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
                depthGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.3)');
                depthGrad.addColorStop(1, 'rgba(0, 0, 0, 0.9)');
                ctx.fillStyle = depthGrad;
                ctx.fillRect(x, y, width, height);
            }

            // 4. Threshold Arch Trim
            ctx.fillStyle = isGold ? '#caa53d' : '#6f489c';
            ctx.fillRect(x, y + height - 2, width, 3);
            ctx.fillStyle = isGold ? '#ffe082' : '#8e62c2';
            ctx.fillRect(x, y + height - 2, width, 1);

            // 5. Flanking Sconce Torches
            const torchY = y + height - 24;
            this.renderWallTorch(ctx, x - pillarW / 2 + 1, torchY);
            this.renderWallTorch(ctx, x + width + pillarW / 2 - 3, torchY);

            // 6. Upward Navigational Chevrons (▲ ▲)
            const chvColor = isGold ? `rgba(255, 215, 0, ${chvPulse})` :
                             isCrystal ? `rgba(100, 240, 255, ${chvPulse})` :
                             `rgba(255, 235, 59, ${chvPulse})`;
            ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
            ctx.font = 'bold 13px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('▲', cx - 8, y + height - 8);
            ctx.fillText('▲', cx + 8, y + height - 8);

            ctx.fillStyle = chvColor;
            ctx.fillText('▲', cx - 8, y + height - 9);
            ctx.fillText('▲', cx + 8, y + height - 9);
        }

        /**
         * Render an Ornate East Portal / Archway
         */
        renderEastPortal(ctx, x, y, width, height) {
            const chvPulse = 0.5 + Math.sin(this.playtimeSeconds * 4) * 0.4;
            const cy = y + height / 2;

            // Receding hallway floor planks with depth
            const stepCount = 5;
            const stepW = Math.floor(width / stepCount);
            for (let s = 0; s < stepCount; s++) {
                const sx = x + s * stepW;
                const inset = s * 3;
                const sy = y + inset;
                const sh = height - inset * 2;
                const shades = ['#3d2757', '#321f47', '#271838', '#1d112b', '#100818'];
                ctx.fillStyle = shades[s] || '#0a0512';
                ctx.fillRect(sx, sy, stepW, sh);
                // Plank edge highlight
                ctx.fillStyle = 'rgba(122, 82, 163, 0.35)';
                ctx.fillRect(sx, sy, 1.5, sh);
            }

            // Corridor depth shadow
            if (ctx.createLinearGradient) {
                const hallDepth = ctx.createLinearGradient(x, 0, x + width, 0);
                hallDepth.addColorStop(0, 'rgba(0, 0, 0, 0)');
                hallDepth.addColorStop(1, 'rgba(0, 0, 0, 0.85)');
                ctx.fillStyle = hallDepth;
                ctx.fillRect(x, y, width, height);
            }

            // Arch keystone frame
            ctx.fillStyle = '#4c336b';
            ctx.fillRect(x - 4, y - 6, 8, height + 12);
            ctx.fillStyle = '#6f489c';
            ctx.fillRect(x - 4, y - 6, 2, height + 12);

            // Flanking torch on top arch
            this.renderWallTorch(ctx, x - 10, y + 16);
            this.renderWallTorch(ctx, x - 10, y + height - 16);

            // Glowing chevrons ▶ ▶
            ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
            ctx.font = 'bold 13px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('▶', x - 6, cy + 5);
            ctx.fillText('▶', x + 6, cy + 5);

            ctx.fillStyle = `rgba(255, 235, 59, ${chvPulse})`;
            ctx.fillText('▶', x - 6, cy + 4);
            ctx.fillText('▶', x + 6, cy + 4);
        }

        /**
         * Render an Ornate West Portal / Archway
         */
        renderWestPortal(ctx, x, y, width, height) {
            const chvPulse = 0.5 + Math.sin(this.playtimeSeconds * 4) * 0.4;
            const cy = y + height / 2;

            // Receding hallway floor planks with depth
            const stepCount = 5;
            const stepW = Math.floor(width / stepCount);
            for (let s = 0; s < stepCount; s++) {
                const sx = x + width - (s + 1) * stepW;
                const inset = s * 3;
                const sy = y + inset;
                const sh = height - inset * 2;
                const shades = ['#3d2757', '#321f47', '#271838', '#1d112b', '#100818'];
                ctx.fillStyle = shades[s] || '#0a0512';
                ctx.fillRect(sx, sy, stepW, sh);
                // Plank edge highlight
                ctx.fillStyle = 'rgba(122, 82, 163, 0.35)';
                ctx.fillRect(sx + stepW - 1.5, sy, 1.5, sh);
            }

            // Corridor depth shadow
            if (ctx.createLinearGradient) {
                const hallDepth = ctx.createLinearGradient(x + width, 0, x, 0);
                hallDepth.addColorStop(0, 'rgba(0, 0, 0, 0)');
                hallDepth.addColorStop(1, 'rgba(0, 0, 0, 0.85)');
                ctx.fillStyle = hallDepth;
                ctx.fillRect(x, y, width, height);
            }

            // Arch keystone frame
            ctx.fillStyle = '#4c336b';
            ctx.fillRect(x + width - 4, y - 6, 8, height + 12);
            ctx.fillStyle = '#6f489c';
            ctx.fillRect(x + width - 2, y - 6, 2, height + 12);

            // Flanking torch on top arch
            this.renderWallTorch(ctx, x + width + 10, y + 16);
            this.renderWallTorch(ctx, x + width + 10, y + height - 16);

            // Glowing chevrons ◀ ◀
            ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
            ctx.font = 'bold 13px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('◀', x + width + 6, cy + 5);
            ctx.fillText('◀', x + width - 6, cy + 5);

            ctx.fillStyle = `rgba(255, 235, 59, ${chvPulse})`;
            ctx.fillText('◀', x + width + 6, cy + 4);
            ctx.fillText('◀', x + width - 6, cy + 4);
        }

        /**
         * Render Room Props, Puzzle Plates, Pillars, and Tablets
         */
        renderRoomProps(ctx) {
            const roomId = this.currentRoomId;

            // === ROOM 1: Golden Petal Bed & Delta Rune Pillar ===
            if (roomId === 1) {
                // 1. Lush Organic Golden Flowerbed (Undertale Buttercups)
                const fcx = 155;
                const fcy = 260;

                // Earthy shadow & rich mossy bed
                ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
                ctx.beginPath();
                ctx.ellipse(fcx, fcy + 8, 64, 42, 0, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#1c3d1e';
                ctx.beginPath();
                ctx.ellipse(fcx, fcy + 2, 60, 38, 0, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#2d5e2a';
                ctx.beginPath();
                ctx.ellipse(fcx, fcy - 2, 54, 34, 0, 0, Math.PI * 2);
                ctx.fill();

                // Scatter 42 individual golden buttercup blooms with wind shimmer
                const flowerOffsets = [
                    [-38, -12], [-22, -18], [-6, -22], [12, -20], [28, -14], [38, -6],
                    [-46, 2], [-32, 0], [-16, -4], [0, -6], [16, -2], [32, 4], [44, 10],
                    [-42, 14], [-26, 12], [-10, 8], [6, 10], [22, 14], [36, 18],
                    [-32, 22], [-18, 20], [-2, 18], [14, 22], [28, 24],
                    [-20, 28], [-4, 26], [12, 28],
                    [-28, -10], [-12, -12], [4, -14], [20, -10],
                    [-36, 6], [-20, 4], [-4, 2], [12, 4], [28, 8],
                    [-24, 16], [-8, 14], [8, 16], [22, 18],
                    [-14, -20], [8, -18]
                ];

                const sway = Math.sin(this.playtimeSeconds * 2.8) * 0.8;

                flowerOffsets.forEach(([ox, oy], idx) => {
                    const fx = fcx + ox + (idx % 2 === 0 ? sway : -sway);
                    const fy = fcy + oy;
                    const fSize = 4 + (idx % 3);

                    // Green stem / leaf sepals
                    ctx.fillStyle = '#397835';
                    ctx.fillRect(fx - 1, fy + 2, 3, 3);

                    // Golden Petals (4-petal blossom)
                    const petalColor = (idx % 4 === 0) ? '#f39c12' : ((idx % 3 === 0) ? '#ffd700' : '#ffea3b');
                    ctx.fillStyle = petalColor;

                    // North, South, East, West petals
                    ctx.beginPath();
                    ctx.arc(fx - 2, fy, fSize * 0.45, 0, Math.PI * 2);
                    ctx.arc(fx + 2, fy, fSize * 0.45, 0, Math.PI * 2);
                    ctx.arc(fx, fy - 2, fSize * 0.45, 0, Math.PI * 2);
                    ctx.arc(fx, fy + 2, fSize * 0.45, 0, Math.PI * 2);
                    ctx.fill();

                    // Bright golden petal center
                    ctx.fillStyle = '#fff475';
                    ctx.fillRect(fx - 1, fy - 1, 2, 2);

                    // Dark amber pollen center
                    ctx.fillStyle = '#8f4f00';
                    ctx.fillRect(fx - 0.5, fy - 0.5, 1, 1);
                });

                // Scattered loose golden petals on surrounding stone floor
                const loosePetals = [
                    [fcx - 68, fcy - 10], [fcx - 58, fcy + 28], [fcx + 55, fcy - 22],
                    [fcx + 62, fcy + 18], [fcx + 20, fcy + 38], [fcx - 14, fcy + 40],
                    [fcx + 48, fcy - 8]
                ];
                loosePetals.forEach(([lx, ly], lIdx) => {
                    ctx.fillStyle = (lIdx % 2 === 0) ? '#ffd700' : '#ffea3b';
                    ctx.fillRect(lx, ly, 3, 2);
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
                    ctx.fillRect(lx, ly, 1, 1);
                });

                // 2. Ancient Delta Rune Stone Monument (Carved Granite Pillar)
                const px = 300;
                const py = 70;
                const pw = 44;
                const ph = 46;

                // Monument Ground Shadow
                ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
                ctx.fillRect(px - 6, py + ph, pw + 12, 8);

                // Stepped Stone Pedestal Base
                ctx.fillStyle = '#3a2550';
                ctx.fillRect(px - 4, py + ph - 8, pw + 8, 8);
                ctx.fillStyle = '#523770';
                ctx.fillRect(px - 4, py + ph - 8, pw + 8, 2); // Base highlight
                ctx.fillStyle = '#442c60';
                ctx.fillRect(px - 1, py + ph - 14, pw + 2, 6);

                // Main Monument Column Body
                ctx.fillStyle = '#523872';
                ctx.fillRect(px, py, pw, ph - 14);
                // Pillar side depth shading
                ctx.fillStyle = '#3c2755';
                ctx.fillRect(px, py, 4, ph - 14);
                ctx.fillRect(px + pw - 4, py, 4, ph - 14);
                // Pillar front highlight
                ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
                ctx.fillRect(px + 4, py, pw - 8, 2);

                // Ornate Pillar Capital Lintel
                ctx.fillStyle = '#7a5a9e';
                ctx.fillRect(px - 4, py - 6, pw + 8, 7);
                ctx.fillStyle = '#9b74c4';
                ctx.fillRect(px - 4, py - 6, pw + 8, 2);
                ctx.fillStyle = '#2a1640';
                ctx.fillRect(px - 4, py, pw + 8, 2);

                // Carved Delta Rune Winged Emblem
                const cx = px + pw / 2; // 322
                const cy = py + 12;

                // Golden Winged Orb
                ctx.fillStyle = '#ffd700';
                ctx.beginPath();
                ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
                ctx.fill();

                // Stylized Wings
                ctx.beginPath();
                ctx.moveTo(cx - 5, cy);
                ctx.lineTo(cx - 12, cy - 3);
                ctx.lineTo(cx - 14, cy + 1);
                ctx.lineTo(cx - 5, cy + 2);
                ctx.closePath();
                ctx.fill();

                ctx.beginPath();
                ctx.moveTo(cx + 5, cy);
                ctx.lineTo(cx + 12, cy - 3);
                ctx.lineTo(cx + 14, cy + 1);
                ctx.lineTo(cx + 5, cy + 2);
                ctx.closePath();
                ctx.fill();

                // 3 Ancient Triangles
                ctx.fillStyle = '#ffd700';
                // Left Triangle
                ctx.beginPath();
                ctx.moveTo(cx - 7, cy + 8);
                ctx.lineTo(cx - 3, cy + 8);
                ctx.lineTo(cx - 5, cy + 12);
                ctx.closePath();
                ctx.fill();
                // Right Triangle
                ctx.beginPath();
                ctx.moveTo(cx + 3, cy + 8);
                ctx.lineTo(cx + 7, cy + 8);
                ctx.lineTo(cx + 5, cy + 12);
                ctx.closePath();
                ctx.fill();
                // Bottom Triangle
                ctx.beginPath();
                ctx.moveTo(cx - 2, cy + 14);
                ctx.lineTo(cx + 2, cy + 14);
                ctx.lineTo(cx, cy + 18);
                ctx.closePath();
                ctx.fill();

                // Pulsing Mystical Runes on Pillar Shaft
                const runeAlpha = 0.55 + Math.sin(this.playtimeSeconds * 3.5) * 0.35;
                ctx.fillStyle = `rgba(130, 240, 255, ${runeAlpha})`;
                ctx.fillRect(cx - 11, py + 22, 5, 2);
                ctx.fillRect(cx + 6, py + 22, 5, 2);
                ctx.fillRect(cx - 8, py + 26, 16, 1);
            }

            // === ROOM 2: 3-Plate Color Puzzle & Iron Portcullis ===
            if (roomId === 2) {
                // Riddle Inscription Tablet (shifted left to x=140 to accommodate North portal)
                ctx.fillStyle = '#4c3568';
                ctx.fillRect(140, 78, 50, 24);
                ctx.strokeStyle = '#d2b4de';
                ctx.lineWidth = 1;
                ctx.strokeRect(140, 78, 50, 24);
                ctx.fillStyle = '#e8d8f8';
                ctx.fillRect(147, 84, 36, 2);
                ctx.fillRect(147, 89, 28, 2);
                ctx.fillRect(147, 94, 32, 2);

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

            // === ROOM 4: Monumental Gothic Pyres & Archway Braziers ===
            if (roomId === 4) {
                const isIgnisHostile = !this.ignis.defeated && !this.ignis.spared;
                const braziers = [
                    // North Archway Flanking Braziers
                    { x: 215, y: 95, isPyre: false },
                    { x: 410, y: 95, isPyre: false },
                    // 4 Monumental Arena Corner Pyres
                    { x: 170, y: 140, isPyre: true },
                    { x: 470, y: 140, isPyre: true },
                    { x: 170, y: 350, isPyre: true },
                    { x: 470, y: 350, isPyre: true }
                ];

                braziers.forEach((b, idx) => {
                    const bw = b.isPyre ? 20 : 14;
                    const bh = b.isPyre ? 24 : 18;
                    const bx = b.x;
                    const by = b.y;

                    // 1. Heavy Gothic Stone & Iron Pedestal
                    ctx.fillStyle = '#1c1322';
                    ctx.fillRect(bx - 3, by + bh - 4, bw + 6, 4); // Stepped stone footing
                    ctx.fillStyle = '#2c1e36';
                    ctx.fillRect(bx, by, bw, bh); // Pillar shaft
                    ctx.fillStyle = '#442d54';
                    ctx.fillRect(bx - 2, by - 3, bw + 4, 4); // Flared bowl rim
                    ctx.fillStyle = '#ffd700';
                    ctx.fillRect(bx + 1, by + 4, bw - 2, 1.5); // Gilded rivet ring

                    // 2. Warm Radial Light Aura
                    const glowRadius = b.isPyre ? 65 : 45;
                    const glow = ctx.createRadialGradient(bx + bw / 2, by, 4, bx + bw / 2, by, glowRadius);
                    const auraIntensity = isIgnisHostile ? 0.55 : 0.35;
                    glow.addColorStop(0, `rgba(255, 120, 0, ${auraIntensity})`);
                    glow.addColorStop(0.6, `rgba(255, 60, 0, ${auraIntensity * 0.4})`);
                    glow.addColorStop(1, 'rgba(255, 30, 0, 0)');
                    ctx.fillStyle = glow;
                    ctx.beginPath();
                    ctx.arc(bx + bw / 2, by, glowRadius, 0, Math.PI * 2);
                    ctx.fill();

                    // 3. Dynamic Roaring Flame Tongues (Crimson, Orange, Yellow, White)
                    const flameHeight = b.isPyre ? 18 : 12;
                    const t = this.playtimeSeconds * 12 + idx * 1.6;
                    const tongueCount = b.isPyre ? 3 : 2;

                    for (let tg = 0; tg < tongueCount; tg++) {
                        const tgOffset = (tg - (tongueCount - 1) / 2) * (bw * 0.3);
                        const cx = bx + bw / 2 + tgOffset;
                        const fh = flameHeight + Math.sin(t + tg * 2) * (b.isPyre ? 6 : 4);

                        // Crimson outer tongue
                        ctx.fillStyle = '#d32f2f';
                        ctx.beginPath();
                        ctx.moveTo(cx - 5, by - 2);
                        ctx.quadraticCurveTo(cx + Math.sin(t * 1.4) * 3, by - fh * 0.6, cx, by - fh);
                        ctx.quadraticCurveTo(cx - Math.sin(t * 1.4) * 2, by - fh * 0.6, cx + 5, by - 2);
                        ctx.closePath();
                        ctx.fill();

                        // Blazing orange body
                        ctx.fillStyle = '#ff6f00';
                        ctx.beginPath();
                        ctx.moveTo(cx - 3, by - 2);
                        ctx.quadraticCurveTo(cx, by - fh * 0.5, cx, by - fh * 0.75);
                        ctx.quadraticCurveTo(cx, by - fh * 0.5, cx + 3, by - 2);
                        ctx.closePath();
                        ctx.fill();

                        // Yellow core
                        ctx.fillStyle = '#ffee58';
                        ctx.fillRect(cx - 1.5, by - fh * 0.45, 3, fh * 0.45);

                        // White-hot center
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(cx - 0.75, by - 3, 1.5, 2);
                    }

                    // 4. Rising Ember Sparks
                    if (isIgnisHostile) {
                        for (let spk = 0; spk < 2; spk++) {
                            const sparkProgress = ((this.playtimeSeconds * 40 + idx * 25 + spk * 30) % 45);
                            const sparkX = bx + bw / 2 + Math.sin(this.playtimeSeconds * 10 + spk + idx) * 8;
                            const sparkY = by - 8 - sparkProgress;
                            ctx.fillStyle = (spk === 0) ? '#ffd700' : '#ff5722';
                            ctx.fillRect(sparkX, sparkY, 1.5, 1.5);
                        }
                    }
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

            // === ROOM 5: The Hidden Vault — Hidden Gem Treasure Chamber ===
            if (roomId === 5) {
                // 1. Intense golden radial ambience glow from chest position
                const vaultGlow = ctx.createRadialGradient(320, 178, 10, 320, 178, 280);
                vaultGlow.addColorStop(0, 'rgba(255, 215, 0, 0.28)');
                vaultGlow.addColorStop(0.5, 'rgba(255, 170, 0, 0.10)');
                vaultGlow.addColorStop(1, 'rgba(255, 215, 0, 0)');
                ctx.fillStyle = vaultGlow;
                ctx.fillRect(40, 100, 560, 320);

                // 2. Ancient rune border — thin glowing gold rune strip on the walls
                ctx.strokeStyle = 'rgba(202, 165, 61, 0.45)';
                ctx.lineWidth = 1;
                // Left wall rune strip
                ctx.strokeRect(41, 102, 3, 316);
                // Right wall rune strip
                ctx.strokeRect(596, 102, 3, 316);
                // Top wall rune strip
                ctx.strokeRect(41, 102, 558, 3);
                // Rune glyphs along left wall
                ctx.fillStyle = 'rgba(202, 165, 61, 0.55)';
                ctx.font = '9px monospace';
                ctx.textAlign = 'center';
                const runeGlyphs = ['ᚠ','ᚢ','ᚦ','ᚨ','ᚱ','ᚲ','ᚷ','ᚹ'];
                runeGlyphs.forEach((r, i) => {
                    ctx.fillText(r, 50, 130 + i * 30);
                    ctx.fillText(r, 590, 130 + i * 30);
                });

                // 3. Corner coin pile heaps (four corners of the vault floor)
                const drawCoinPile = (px, py) => {
                    // Gold base shadow
                    ctx.fillStyle = '#5a4010';
                    ctx.beginPath(); ctx.ellipse(px, py + 10, 24, 10, 0, 0, Math.PI * 2); ctx.fill();
                    // Stacked coins
                    [[0, 8, 20], [-8, 4, 16], [8, 3, 14], [-4, 0, 18], [4, -2, 12]].forEach(([ox, oy, r]) => {
                        ctx.fillStyle = '#8c6c10';
                        ctx.beginPath(); ctx.ellipse(px + ox, py + oy + 10, r / 2, r / 5, 0, 0, Math.PI * 2); ctx.fill();
                        ctx.fillStyle = '#caa53d';
                        ctx.beginPath(); ctx.ellipse(px + ox, py + oy + 9, r / 2 - 1, r / 5 - 1, 0, 0, Math.PI * 2); ctx.fill();
                        ctx.fillStyle = '#ffe082';
                        ctx.beginPath(); ctx.ellipse(px + ox - 1, py + oy + 8, 2, 1, 0, 0, Math.PI * 2); ctx.fill();
                    });
                };
                drawCoinPile(110, 145);
                drawCoinPile(530, 145);
                drawCoinPile(110, 365);
                drawCoinPile(530, 365);

                // 4. Tarnished plaque on the north wall (widened, more ornate)
                ctx.fillStyle = '#3d2e10';
                ctx.fillRect(235, 108, 170, 46);
                ctx.fillStyle = '#6b5a2e';
                ctx.fillRect(238, 110, 164, 42);
                ctx.strokeStyle = '#caa53d';
                ctx.lineWidth = 2;
                ctx.strokeRect(238, 110, 164, 42);
                // Plaque corner flourishes
                ctx.fillStyle = '#caa53d';
                [[238,110],[400,110],[238,150],[400,150]].forEach(([px,py]) => {
                    ctx.fillRect(px - 2, py - 2, 6, 6);
                });
                // Plaque text lines
                ctx.fillStyle = '#2a2410';
                for (let ly = 122; ly <= 138; ly += 8) {
                    ctx.fillRect(250, ly, 140, 2);
                }

                // 5. Treasure Chest — larger, more ornate, centered at (298, 155)
                const chestX = 298;
                const chestY = 155;
                const isOpen = this.treasureClaimed || !!this.claimedRewards['5:vault_chest'];

                // Chest shadow
                ctx.fillStyle = 'rgba(0,0,0,0.4)';
                ctx.beginPath();
                ctx.ellipse(chestX + 26, chestY + 42, 36, 10, 0, 0, Math.PI * 2);
                ctx.fill();

                // Chest body (wider: 52px wide, 38px tall)
                ctx.fillStyle = isOpen ? '#3a2c0e' : '#7a5c24';
                ctx.fillRect(chestX, chestY, 52, 38);
                // Body metal banding (horizontal reinforcement straps)
                ctx.fillStyle = isOpen ? '#4a3a18' : '#5a4018';
                ctx.fillRect(chestX, chestY + 14, 52, 5);
                ctx.fillStyle = isOpen ? '#6a5a28' : '#8c6c34';
                ctx.fillRect(chestX, chestY + 14, 52, 2);

                // Gold border
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 2;
                ctx.strokeRect(chestX, chestY, 52, 38);

                if (isOpen) {
                    // Open lid at angle — leaned back
                    ctx.fillStyle = '#4a3a18';
                    ctx.fillRect(chestX - 5, chestY - 18, 62, 18);
                    ctx.strokeStyle = '#ffd700';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(chestX - 5, chestY - 18, 62, 18);
                    // Deep empty interior shadow
                    ctx.fillStyle = '#0e0904';
                    ctx.fillRect(chestX + 4, chestY + 6, 44, 26);
                    // Interior glimmer (memory of the treasure)
                    ctx.fillStyle = 'rgba(255, 215, 0, 0.12)';
                    ctx.fillRect(chestX + 4, chestY + 6, 44, 26);
                    ctx.fillStyle = 'rgba(255, 230, 100, 0.3)';
                    ctx.fillRect(chestX + 12, chestY + 8, 8, 3);
                } else {
                    // Closed lid (same width + slight overhang)
                    ctx.fillStyle = '#8a6a2c';
                    ctx.fillRect(chestX - 2, chestY - 18, 56, 20);
                    // Lid reinforcement band
                    ctx.fillStyle = '#caa53d';
                    ctx.fillRect(chestX - 2, chestY - 6, 56, 4);
                    ctx.strokeStyle = '#ffd700';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(chestX - 2, chestY - 18, 56, 20);
                    // Lock plate
                    ctx.fillStyle = '#5a4010';
                    ctx.fillRect(chestX + 21, chestY - 6, 10, 14);
                    ctx.fillStyle = '#ffd700';
                    ctx.fillRect(chestX + 23, chestY - 5, 6, 12);
                    // Lock keyhole
                    ctx.fillStyle = '#1a1008';
                    ctx.beginPath();
                    ctx.arc(chestX + 26, chestY, 2, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillRect(chestX + 25, chestY, 2, 4);

                    // Animated glowing aura around closed chest
                    const aura = 0.15 + Math.sin(this.playtimeSeconds * 3.5) * 0.10;
                    const chestAura = ctx.createRadialGradient(chestX + 26, chestY + 10, 5, chestX + 26, chestY + 10, 50);
                    chestAura.addColorStop(0, `rgba(255, 215, 0, ${aura})`);
                    chestAura.addColorStop(1, 'rgba(255, 215, 0, 0)');
                    ctx.fillStyle = chestAura;
                    ctx.fillRect(chestX - 30, chestY - 40, 112, 100);

                    // Sparkle star bursts
                    const starPhase = this.playtimeSeconds * 5;
                    const sparkDots = [
                        [chestX + 48, chestY - 22],
                        [chestX - 8, chestY - 26],
                        [chestX + 55, chestY + 5],
                        [chestX + 20, chestY - 34]
                    ];
                    sparkDots.forEach(([sx, sy], si) => {
                        const on = Math.sin(starPhase + si * 1.4) > 0.3;
                        if (on) {
                            ctx.fillStyle = '#fffde7';
                            ctx.fillRect(sx, sy, 3, 3);
                            ctx.fillRect(sx + 1, sy - 2, 1, 7);
                            ctx.fillRect(sx - 2, sy + 1, 7, 1);
                        }
                    });
                }

                // 6. Gem cluster deposits flanking the chest (like hidden vein outcroppings)
                const drawGemCluster = (gx, gy, colors) => {
                    colors.forEach(([col, ox, oy, r]) => {
                        ctx.fillStyle = col;
                        ctx.beginPath();
                        ctx.arc(gx + ox, gy + oy, r, 0, Math.PI * 2);
                        ctx.fill();
                        // Highlight facet
                        ctx.fillStyle = 'rgba(255,255,255,0.4)';
                        ctx.fillRect(gx + ox - 1, gy + oy - r + 1, 2, 2);
                    });
                };
                // Left cluster (emerald + sapphire)
                drawGemCluster(200, 168, [
                    ['#1a6b2a', -8, 0, 7], ['#1a6b2a', 0, -4, 5], ['#1a6b2a', 6, 3, 6],
                    ['#1e88e5', -2, 8, 5]
                ]);
                // Right cluster (ruby + amethyst)
                drawGemCluster(440, 168, [
                    ['#b71c1c', 8, 0, 7], ['#b71c1c', 0, -4, 5], ['#b71c1c', -6, 3, 6],
                    ['#6a1fa8', 2, 8, 5]
                ]);
                // Bottom left cluster (diamond-clear + gold)
                drawGemCluster(170, 360, [
                    ['#b3e5fc', -6, 0, 6], ['#b3e5fc', 2, -5, 4],
                    ['#caa53d', 4, 4, 5]
                ]);
                // Bottom right cluster
                drawGemCluster(470, 360, [
                    ['#e1bee7', 6, 0, 6], ['#e1bee7', -2, -5, 4],
                    ['#caa53d', -4, 4, 5]
                ]);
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

            // === ROOM 11: The Celestial Trial Chamber — 9-Plate Riddle & Sealed Altar ===
            if (roomId === 11) {
                // 1. Cosmic Stardust Ambient Glow
                if (ctx.createRadialGradient) {
                    const cosmicGlow = ctx.createRadialGradient(320, 240, 20, 320, 240, 260);
                    cosmicGlow.addColorStop(0, 'rgba(110, 80, 200, 0.22)');
                    cosmicGlow.addColorStop(0.6, 'rgba(40, 20, 90, 0.12)');
                    cosmicGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
                    ctx.fillStyle = cosmicGlow;
                    ctx.fillRect(40, 100, 560, 320);
                }

                // 2. Ancient Celestial Stele (Riddle Tablet at x: 120, y: 110)
                const sx = 120;
                const sy = 110;
                // Stele Ground Shadow
                ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
                ctx.beginPath();
                ctx.ellipse(sx + 22, sy + 44, 26, 8, 0, 0, Math.PI * 2);
                ctx.fill();

                // Stele Base
                ctx.fillStyle = '#2d1b4e';
                ctx.fillRect(sx - 4, sy + 36, 52, 8);
                ctx.strokeStyle = '#9c88ff';
                ctx.lineWidth = 1;
                ctx.strokeRect(sx - 4, sy + 36, 52, 8);

                // Stele Body
                ctx.fillStyle = '#402a6b';
                ctx.fillRect(sx, sy, 44, 36);
                ctx.strokeStyle = '#c5b3ff';
                ctx.strokeRect(sx, sy, 44, 36);

                // Pulsing Celestial Sigils on Stele
                const stelePulse = 0.6 + Math.sin(this.playtimeSeconds * 3) * 0.4;
                ctx.fillStyle = `rgba(180, 220, 255, ${stelePulse})`;
                ctx.fillRect(sx + 8, sy + 8, 28, 3);
                ctx.fillRect(sx + 8, sy + 15, 20, 3);
                ctx.fillRect(sx + 8, sy + 22, 24, 3);
                // Glowing floating rune gem on top of stele
                ctx.fillStyle = `rgba(0, 229, 255, ${stelePulse})`;
                ctx.beginPath();
                ctx.arc(sx + 22, sy - 4, 4, 0, Math.PI * 2);
                ctx.fill();

                // 3. The Celestial Altar (x: 290, y: 112, width: 60, height: 40)
                const ax = 290;
                const ay = 112;
                const aw = 60;
                const ah = 40;
                const altarClaimed = !!this.claimedRewards['11:trial_altar'];

                // Altar Shadow
                ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
                ctx.beginPath();
                ctx.ellipse(ax + aw / 2, ay + ah + 2, aw * 0.55, 10, 0, 0, Math.PI * 2);
                ctx.fill();

                // Ornate Altar Pedestal
                ctx.fillStyle = '#22143b';
                ctx.fillRect(ax - 6, ay + ah - 10, aw + 12, 10);
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(ax - 6, ay + ah - 10, aw + 12, 10);

                ctx.fillStyle = '#38225c';
                ctx.fillRect(ax, ay + 8, aw, ah - 18);
                ctx.fillStyle = '#543685';
                ctx.fillRect(ax - 4, ay, aw + 8, 8);
                ctx.strokeStyle = '#f1c40f';
                ctx.strokeRect(ax - 4, ay, aw + 8, 8);

                // 4. Altar State: Sealed Barrier vs Radiant Solved / Claimed
                if (!this.trialSolved) {
                    // Shimmering Prismatic Crystal Barrier
                    const barrierPulse = 0.5 + Math.sin(this.playtimeSeconds * 4) * 0.3;
                    ctx.save();
                    ctx.fillStyle = `rgba(180, 240, 255, ${0.25 + barrierPulse * 0.2})`;
                    ctx.strokeStyle = `rgba(220, 255, 255, ${0.6 + barrierPulse * 0.4})`;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    // Crystal dome over altar
                    ctx.moveTo(ax - 8, ay + ah);
                    ctx.lineTo(ax - 8, ay + 10);
                    ctx.lineTo(ax + aw / 2, ay - 20 + Math.sin(this.playtimeSeconds * 2) * 3);
                    ctx.lineTo(ax + aw + 8, ay + 10);
                    ctx.lineTo(ax + aw + 8, ay + ah);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();

                    // Prismatic crystal facets
                    ctx.strokeStyle = `rgba(255, 215, 0, ${0.4 + barrierPulse * 0.3})`;
                    ctx.beginPath();
                    ctx.moveTo(ax + aw / 2, ay - 20 + Math.sin(this.playtimeSeconds * 2) * 3);
                    ctx.lineTo(ax + aw / 2, ay + ah);
                    ctx.stroke();
                    ctx.restore();
                } else if (!altarClaimed) {
                    // Radiant Burst & Floating Prism Ribbon Relic!
                    const relicFloat = Math.sin(this.playtimeSeconds * 3.5) * 5;
                    // Radiant Golden-Prismatic Aura
                    if (ctx.createRadialGradient) {
                        const relicGlow = ctx.createRadialGradient(ax + aw / 2, ay - 6 + relicFloat, 2, ax + aw / 2, ay - 6 + relicFloat, 36);
                        relicGlow.addColorStop(0, 'rgba(255, 235, 59, 0.7)');
                        relicGlow.addColorStop(0.5, 'rgba(0, 229, 255, 0.35)');
                        relicGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
                        ctx.fillStyle = relicGlow;
                        ctx.beginPath();
                        ctx.arc(ax + aw / 2, ay - 6 + relicFloat, 36, 0, Math.PI * 2);
                        ctx.fill();
                    }

                    // Prism Ribbon Icon floating
                    ctx.fillStyle = '#ff7675';
                    ctx.fillRect(ax + aw / 2 - 8, ay - 10 + relicFloat, 16, 6);
                    ctx.fillStyle = '#74b9ff';
                    ctx.fillRect(ax + aw / 2 - 6, ay - 4 + relicFloat, 12, 6);
                    ctx.fillStyle = '#ffeaa7';
                    ctx.fillRect(ax + aw / 2 - 4, ay + 2 + relicFloat, 8, 4);
                }

                // 5. Six Constellation Rune Gems (Progress Indicator above Altar)
                // trialExpected = ['red', 'green', 'purple', 'gold', 'cyan', 'blue']
                const gemColors = ['#e74c3c', '#2ecc71', '#9b59b6', '#f1c40f', '#1abc9c', '#3498db'];
                const gemStartX = ax - 15;
                const gemSpacing = 18;
                for (let i = 0; i < 6; i++) {
                    const gx = gemStartX + i * gemSpacing;
                    const gy = ay - 32;
                    const isLit = this.trialSolved || (i < this.trialSequence.length);

                    if (isLit) {
                        // Lit Gem with glowing starlight aura
                        ctx.fillStyle = gemColors[i];
                        ctx.shadowColor = gemColors[i];
                        ctx.shadowBlur = 8;
                        ctx.beginPath();
                        ctx.moveTo(gx, gy - 6);
                        ctx.lineTo(gx + 5, gy);
                        ctx.lineTo(gx, gy + 6);
                        ctx.lineTo(gx - 5, gy);
                        ctx.closePath();
                        ctx.fill();
                        ctx.shadowBlur = 0;

                        // Diamond highlight
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(gx - 1, gy - 1, 2, 2);
                    } else {
                        // Unlit dormant socket
                        ctx.fillStyle = 'rgba(40, 30, 60, 0.8)';
                        ctx.strokeStyle = 'rgba(160, 150, 190, 0.4)';
                        ctx.lineWidth = 1;
                        ctx.beginPath();
                        ctx.moveTo(gx, gy - 5);
                        ctx.lineTo(gx + 4, gy);
                        ctx.lineTo(gx, gy + 5);
                        ctx.lineTo(gx - 4, gy);
                        ctx.closePath();
                        ctx.fill();
                        ctx.stroke();
                    }
                }

                // 6. The 9 Matrix Plates (3x3 grid)
                const matrixPlates = this.rooms[11].plates;
                matrixPlates.forEach(p => {
                    const px = p.x - p.width / 2;
                    const py = p.y - p.height / 2;

                    // Floor pedestal socket / shadow
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
                    ctx.fillRect(px - 3, py + p.height - 2, p.width + 6, 6);

                    // Stone Bezel Frame
                    ctx.fillStyle = p.pressed ? '#1a1428' : '#2b1f42';
                    ctx.fillRect(px - 2, py - 2, p.width + 4, p.height + 4);
                    ctx.strokeStyle = p.pressed ? p.glow : 'rgba(160, 130, 200, 0.4)';
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(px - 2, py - 2, p.width + 4, p.height + 4);

                    // Gem Plate Body
                    ctx.fillStyle = p.pressed ? p.glow : p.color;
                    ctx.fillRect(px, py, p.width, p.height);

                    // Beveled inner edge highlight
                    ctx.strokeStyle = p.pressed ? '#ffffff' : 'rgba(255, 255, 255, 0.25)';
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(px + 2, py + 2, p.width - 4, p.height - 4);

                    // Inlaid Runestone Gem Glyph
                    ctx.fillStyle = p.pressed ? '#ffffff' : 'rgba(255, 255, 255, 0.85)';
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
                    ctx.fill();

                    // Glow aura if active
                    if (p.pressed) {
                        ctx.shadowColor = p.glow;
                        ctx.shadowBlur = 12;
                        ctx.strokeStyle = '#ffffff';
                        ctx.lineWidth = 2;
                        ctx.strokeRect(px - 3, py - 3, p.width + 6, p.height + 6);
                        ctx.shadowBlur = 0;
                    }
                });
            }
        }

        /**
         * Render Interactive Golden SAVE Stars
         */
        renderSaveStars(ctx) {
            const star = this.saveStars[this.currentRoomId];
            if (!star) return;

            const pulse = 0.65 + Math.sin(this.playtimeSeconds * 4) * 0.35;

            // Radial Golden Determination Glow
            if (ctx.createRadialGradient) {
                const glow = ctx.createRadialGradient(star.x, star.y, 2, star.x, star.y, 26);
                glow.addColorStop(0, `rgba(255, 235, 59, ${0.45 + pulse * 0.25})`);
                glow.addColorStop(0.5, `rgba(255, 200, 30, ${0.20 + pulse * 0.15})`);
                glow.addColorStop(1, 'rgba(255, 235, 59, 0)');
                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(star.x, star.y, 26, 0, Math.PI * 2);
                ctx.fill();
            }

            // Cross sparkle rays rotating smoothly
            const rayAngle = this.playtimeSeconds * 1.5;
            ctx.strokeStyle = `rgba(255, 255, 200, ${0.35 + pulse * 0.4})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(star.x + Math.cos(rayAngle) * 14, star.y + Math.sin(rayAngle) * 14);
            ctx.lineTo(star.x - Math.cos(rayAngle) * 14, star.y - Math.sin(rayAngle) * 14);
            ctx.moveTo(star.x + Math.cos(rayAngle + Math.PI / 2) * 14, star.y + Math.sin(rayAngle + Math.PI / 2) * 14);
            ctx.lineTo(star.x - Math.cos(rayAngle + Math.PI / 2) * 14, star.y - Math.sin(rayAngle + Math.PI / 2) * 14);
            ctx.stroke();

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
                // High-polish Procedural Player Fallback (Undertale Human Child)
                const px = Math.round(p.x - 10);
                const py = Math.round(p.y - 24);
                const walkBob = p.isMoving ? (col % 2 === 1 ? -1 : 1) : 0;

                // Hair
                ctx.fillStyle = '#65371e';
                ctx.fillRect(px + 2, py + walkBob, 16, 6);
                ctx.fillRect(px, py + 4 + walkBob, 20, 6);

                // Face
                if (p.direction !== 'up') {
                    ctx.fillStyle = '#ffdbac';
                    ctx.fillRect(px + 3, py + 7 + walkBob, 14, 7);

                    // Squint eyes
                    ctx.fillStyle = '#28190f';
                    if (p.direction === 'down') {
                        ctx.fillRect(px + 5, py + 9 + walkBob, 3, 1.5);
                        ctx.fillRect(px + 12, py + 9 + walkBob, 3, 1.5);
                    } else if (p.direction === 'left') {
                        ctx.fillRect(px + 3, py + 9 + walkBob, 3, 1.5);
                    } else if (p.direction === 'right') {
                        ctx.fillRect(px + 14, py + 9 + walkBob, 3, 1.5);
                    }
                }

                // Striped Blue Shirt
                ctx.fillStyle = '#4169e1';
                ctx.fillRect(px + 2, py + 14 + walkBob, 16, 8);
                ctx.fillStyle = '#e13ca1';
                ctx.fillRect(px + 2, py + 16 + walkBob, 16, 2);
                ctx.fillRect(px + 2, py + 19 + walkBob, 16, 2);

                // Blue Pants
                ctx.fillStyle = '#243985';
                ctx.fillRect(px + 3, py + 22, 14, 4);

                // Brown Shoes / Walk animation
                ctx.fillStyle = '#4a2a14';
                if (p.isMoving && col % 2 === 1) {
                    ctx.fillRect(px + 2, py + 25, 6, 3);
                    ctx.fillRect(px + 12, py + 24, 6, 3);
                } else {
                    ctx.fillRect(px + 2, py + 25, 6, 3);
                    ctx.fillRect(px + 12, py + 25, 6, 3);
                }
            }
        }

        /**
         * Render a talkable NPC (friendly creature) with a gentle bob and a
         * speech indicator when the player is close enough to interact.
         */
        renderNpc(ctx, npc) {
            const bob = Math.sin(this.playtimeSeconds * 2.5 + npc.x) * 1.5;
            const cx = npc.x;
            const cy = npc.y + bob;
            const w = npc.width || 26;

            // Froggit Elder (Room 1: The Petal Bed)
            if (npc.id === 'froggit_elder') {
                // Ground drop shadow
                ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
                ctx.beginPath();
                ctx.ellipse(cx, npc.y + 11, 14, 5, 0, 0, Math.PI * 2);
                ctx.fill();

                // Breathing animation
                const breath = Math.sin(this.playtimeSeconds * 3) * 1.2;

                // Back body / shoulder arch (olive green)
                ctx.fillStyle = '#3a7220';
                ctx.beginPath();
                ctx.ellipse(cx, cy + 2, 13, 10 + breath * 0.5, 0, 0, Math.PI * 2);
                ctx.fill();

                // Mottled amphibian spots
                ctx.fillStyle = '#265414';
                ctx.fillRect(cx - 8, cy - 2, 3, 3);
                ctx.fillRect(cx + 5, cy - 1, 3, 3);
                ctx.fillRect(cx - 2, cy - 5, 4, 3);

                // Top highlight
                ctx.fillStyle = '#68c622';
                ctx.fillRect(cx - 7, cy - 6, 14, 2);

                // Cream belly
                ctx.fillStyle = '#f5f5ea';
                ctx.beginPath();
                ctx.ellipse(cx, cy + 5, 8, 6, 0, 0, Math.PI * 2);
                ctx.fill();

                // Webbed frog feet
                ctx.fillStyle = '#3a7220';
                ctx.fillRect(cx - 15, cy + 8, 7, 4);
                ctx.fillRect(cx + 8, cy + 8, 7, 4);
                ctx.fillStyle = '#529b30';
                ctx.fillRect(cx - 14, cy + 8, 5, 2);
                ctx.fillRect(cx + 9, cy + 8, 5, 2);

                // Bulbous frog eyes
                ctx.fillStyle = '#3a7220';
                ctx.beginPath();
                ctx.arc(cx - 6, cy - 7, 5, 0, Math.PI * 2);
                ctx.arc(cx + 6, cy - 7, 5, 0, Math.PI * 2);
                ctx.fill();

                // Eye sclera (white)
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(cx - 6, cy - 7, 3.5, 0, Math.PI * 2);
                ctx.arc(cx + 6, cy - 7, 3.5, 0, Math.PI * 2);
                ctx.fill();

                // Blinking pupil logic (blinks every ~3.2s for 0.15s)
                const blinkCycle = this.playtimeSeconds % 3.2;
                const isBlinking = (blinkCycle > 3.0);

                ctx.fillStyle = '#111111';
                if (isBlinking) {
                    ctx.fillRect(cx - 8, cy - 8, 4, 1.5);
                    ctx.fillRect(cx + 4, cy - 8, 4, 1.5);
                } else {
                    ctx.fillRect(cx - 7, cy - 8, 2.5, 3);
                    ctx.fillRect(cx + 5, cy - 8, 2.5, 3);
                }

                // Elder spectacles / wise gold brow
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(cx - 6, cy - 7, 4, Math.PI, Math.PI * 2);
                ctx.arc(cx + 6, cy - 7, 4, Math.PI, Math.PI * 2);
                ctx.stroke();

                // Elder white beard whiskers
                ctx.fillStyle = '#e8ecf2';
                ctx.fillRect(cx - 3, cy + 10, 2, 4);
                ctx.fillRect(cx + 1, cy + 10, 2, 4);
                ctx.fillRect(cx - 1, cy + 11, 2, 5);

                return;
            }

            // The Scribe (Room 7: The Forgotten Library)
            if (npc.id === 'scribe') {
                ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
                ctx.beginPath();
                ctx.ellipse(cx, npc.y + 11, 14, 5, 0, 0, Math.PI * 2);
                ctx.fill();

                const wispBob = Math.sin(this.playtimeSeconds * 3.5) * 2;
                const scy = cy + wispBob;

                // Ghostly Robe
                ctx.fillStyle = 'rgba(180, 160, 230, 0.85)';
                ctx.beginPath();
                ctx.moveTo(cx - 10, scy + 10);
                ctx.lineTo(cx - 8, scy - 4);
                ctx.lineTo(cx + 8, scy - 4);
                ctx.lineTo(cx + 10, scy + 10);
                ctx.lineTo(cx + 4, scy + 8);
                ctx.lineTo(cx, scy + 11);
                ctx.lineTo(cx - 4, scy + 8);
                ctx.closePath();
                ctx.fill();

                // Gold sash
                ctx.fillStyle = '#ffd700';
                ctx.fillRect(cx - 7, scy + 3, 14, 2);

                // Cowl / Hood
                ctx.fillStyle = '#674a94';
                ctx.beginPath();
                ctx.arc(cx, scy - 5, 8, 0, Math.PI * 2);
                ctx.fill();

                // Glowing scholar eyes
                ctx.fillStyle = '#00ffff';
                ctx.fillRect(cx - 4, scy - 6, 2.5, 2.5);
                ctx.fillRect(cx + 1.5, scy - 6, 2.5, 2.5);

                // Floating ink quill & parchment
                ctx.fillStyle = '#f5e8c7';
                ctx.fillRect(cx + 11, scy - 2, 7, 9);
                ctx.fillStyle = '#ffd700';
                ctx.fillRect(cx + 14, scy - 7, 2, 6);
                return;
            }

            // Spring Spirit (Room 9: The Deep Spring)
            if (npc.id === 'spring_spirit') {
                const waterBob = Math.sin(this.playtimeSeconds * 4) * 2.5;
                const wcy = cy + waterBob;

                ctx.strokeStyle = 'rgba(120, 255, 220, 0.5)';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.ellipse(cx, npc.y + 10, 12, 4, 0, 0, Math.PI * 2);
                ctx.stroke();

                // Teardrop wisp body
                ctx.fillStyle = 'rgba(90, 240, 220, 0.9)';
                ctx.beginPath();
                ctx.arc(cx, wcy, 9, 0, Math.PI * 2);
                ctx.fill();

                // Inner highlight
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(cx - 3, wcy - 3, 3, 0, Math.PI * 2);
                ctx.fill();

                // Smiling closed eyes
                ctx.strokeStyle = '#005f54';
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.arc(cx - 4, wcy + 1, 2.5, 0, Math.PI);
                ctx.arc(cx + 4, wcy + 1, 2.5, 0, Math.PI);
                ctx.stroke();

                // Floating bubble motes
                ctx.fillStyle = 'rgba(200, 255, 250, 0.7)';
                const b1y = wcy - 12 + Math.sin(this.playtimeSeconds * 5) * 3;
                ctx.fillRect(cx + 8, b1y, 2.5, 2.5);
                const b2y = wcy - 8 + Math.cos(this.playtimeSeconds * 4.5) * 3;
                ctx.fillRect(cx - 9, b2y, 2, 2);
                return;
            }

            // Forgotten Idol (Room 10: The Sunken Shrine)
            if (npc.id === 'shrine_guardian') {
                ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
                ctx.fillRect(cx - 14, npc.y + 10, 28, 6);

                // Carved totem body
                ctx.fillStyle = '#6b5a3e';
                ctx.fillRect(cx - 10, cy - 8, 20, 18);
                ctx.strokeStyle = '#8d7853';
                ctx.lineWidth = 1;
                ctx.strokeRect(cx - 10, cy - 8, 20, 18);

                // Carved grooves
                ctx.fillStyle = '#3f3422';
                ctx.fillRect(cx - 8, cy - 2, 16, 2);
                ctx.fillRect(cx - 8, cy + 4, 16, 2);

                // Ceremonial golden crown
                ctx.fillStyle = '#ffd700';
                ctx.fillRect(cx - 12, cy - 14, 24, 6);
                ctx.fillRect(cx - 4, cy - 18, 8, 4);

                // Glowing amber eyes
                const eyePulse = 0.6 + Math.sin(this.playtimeSeconds * 3) * 0.4;
                ctx.fillStyle = `rgba(255, 170, 40, ${eyePulse})`;
                ctx.fillRect(cx - 6, cy - 6, 4, 3);
                ctx.fillRect(cx + 2, cy - 6, 4, 3);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(cx - 5, cy - 5, 1.5, 1.5);
                ctx.fillRect(cx + 3, cy - 5, 1.5, 1.5);
                return;
            }

            // Other NPCs fallback (Lumen Wisp / roaming creatures)
            // Drop shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.beginPath();
            ctx.ellipse(cx, npc.y + w / 2, w * 0.5, w * 0.2, 0, 0, Math.PI * 2);
            ctx.fill();

            // Stylized creature body
            ctx.fillStyle = npc.color || '#8affd8';
            ctx.beginPath();
            ctx.ellipse(cx, cy, w * 0.5, w * 0.55, 0, 0, Math.PI * 2);
            ctx.fill();

            // Eyes
            ctx.fillStyle = '#0a0f19';
            ctx.fillRect(cx - w * 0.22, cy - w * 0.16, 3, 4);
            ctx.fillRect(cx + w * 0.10, cy - w * 0.16, 3, 4);

            // Soft glow aura
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.ellipse(cx, cy, w * 0.62, w * 0.66, 0, 0, Math.PI * 2);
            ctx.stroke();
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
         * Render Guardian Ignis Boss Overworld Sprite (Blazing Boss Presence)
         */
        renderOverworldIgnis(ctx, ignis) {
            const img = getSpriteImage('ignis');
            const isHostile = !this.ignis.spared && !this.ignis.defeated;

            if (isHostile) {
                // 1. Concentric Molten Floor Crater beneath Ignis
                ctx.fillStyle = 'rgba(255, 50, 0, 0.45)';
                ctx.beginPath();
                ctx.ellipse(ignis.x, ignis.y + 12, 32, 14, 0, 0, Math.PI * 2);
                ctx.fill();

                const ringPulse = 0.5 + Math.sin(this.playtimeSeconds * 6) * 0.4;
                ctx.strokeStyle = `rgba(255, 140, 0, ${ringPulse})`;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.ellipse(ignis.x, ignis.y + 12, 28, 12, 0, 0, Math.PI * 2);
                ctx.stroke();

                // 2. Multi-Layered Pulsing Demonic Fire Aura
                const outerAuraRad = 48 + Math.sin(this.playtimeSeconds * 5) * 12;
                const glow = ctx.createRadialGradient(ignis.x, ignis.y, 10, ignis.x, ignis.y, outerAuraRad);
                glow.addColorStop(0, 'rgba(255, 120, 0, 0.65)');
                glow.addColorStop(0.5, 'rgba(255, 40, 0, 0.35)');
                glow.addColorStop(1, 'rgba(255, 20, 0, 0)');
                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(ignis.x, ignis.y, outerAuraRad, 0, Math.PI * 2);
                ctx.fill();

                // 3. Four Orbiting Magma Wisps (Fast elliptical orbit)
                for (let i = 0; i < 4; i++) {
                    const wispAngle = this.playtimeSeconds * 4.2 + (i * Math.PI / 2);
                    const wispDist = 38 + Math.sin(this.playtimeSeconds * 5 + i) * 5;
                    const wx = ignis.x + Math.cos(wispAngle) * wispDist;
                    const wy = (ignis.y - 6) + Math.sin(wispAngle) * (wispDist * 0.52);

                    // Glowing wisp trail
                    ctx.fillStyle = 'rgba(255, 70, 0, 0.45)';
                    ctx.beginPath();
                    ctx.arc(wx, wy, 6, 0, Math.PI * 2);
                    ctx.fill();

                    // Wisp core
                    ctx.fillStyle = (i % 2 === 0) ? '#ffcc00' : '#ff4500';
                    ctx.beginPath();
                    ctx.arc(wx, wy, 3.5, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(wx - 1, wy - 1, 2, 2);
                }

                // 4. Flickering Flame Horns / Crest dancing above Ignis's head
                for (let h = -1; h <= 1; h += 2) {
                    const hornX = ignis.x + h * 12;
                    const hornH = 14 + Math.sin(this.playtimeSeconds * 12 + h * 3) * 5;
                    ctx.fillStyle = '#ff3300';
                    ctx.beginPath();
                    ctx.moveTo(hornX - 4, ignis.y - 28);
                    ctx.lineTo(hornX + h * 2, ignis.y - 28 - hornH);
                    ctx.lineTo(hornX + 4, ignis.y - 28);
                    ctx.closePath();
                    ctx.fill();

                    ctx.fillStyle = '#ffea00';
                    ctx.fillRect(hornX - 1.5, ignis.y - 28 - hornH * 0.5, 3, hornH * 0.5);
                }
            } else {
                // Peaceful Golden Aura when Spared
                const calmGlow = ctx.createRadialGradient(ignis.x, ignis.y + 8, 4, ignis.x, ignis.y + 8, 40);
                calmGlow.addColorStop(0, 'rgba(255, 235, 100, 0.4)');
                calmGlow.addColorStop(1, 'rgba(255, 235, 100, 0)');
                ctx.fillStyle = calmGlow;
                ctx.beginPath();
                ctx.arc(ignis.x, ignis.y + 8, 40, 0, Math.PI * 2);
                ctx.fill();
            }

            // Draw Boss Sprite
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

            // Menacing Boss Danger Crest (when unencountered)
            if (!this.ignis.encountered && !this.ignis.spared) {
                const bounce = Math.sin(this.playtimeSeconds * 6) * 4;
                const by = ignis.y - 50 + bounce;

                ctx.fillStyle = 'rgba(20, 4, 2, 0.85)';
                ctx.fillRect(ignis.x - 32, by - 12, 64, 16);
                ctx.strokeStyle = '#ff4500';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(ignis.x - 32, by - 12, 64, 16);

                ctx.fillStyle = '#ffdd33';
                ctx.font = 'bold 9px monospace';
                ctx.textAlign = 'center';
                ctx.fillText('🔥 BOSS 🔥', ignis.x, by - 1);
            }
        }

        /**
         * Render Ambient Particles
         */
        /**
         * Render Ambient Particles (with color and fading lifetime support)
         */
        renderParticles(ctx) {
            this.particles.forEach(pt => {
                ctx.fillStyle = pt.color || '#ffd700';
                ctx.globalAlpha = pt.alpha !== undefined ? pt.alpha : 0.6;
                ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
            });
            ctx.globalAlpha = 1.0;
        }

        /**
         * Render Interactive Proximity Prompts (Micro-Interactions)
         * Floating badges that guide the player seamlessly when near interactive targets.
         */
        renderProximityPrompts(ctx) {
            const p = this.player;
            const roomId = this.currentRoomId;
            const room = this.rooms[roomId];
            if (!room) return;

            // 1. SAVE Star prompt (Rooms 1 & 4)
            const star = this.saveStars[roomId];
            if (star && distance(p.x, p.y, star.x, star.y) < 42) {
                this.renderInteractionPrompt(ctx, star.x, star.y - 20, 'SAVE', 'Z', '#ffeb3b');
                return;
            }

            // 2. NPCs (Froggit Elder, Scribe, Spring Spirit, etc.)
            if (room.npcs) {
                for (let i = 0; i < room.npcs.length; i++) {
                    const npc = room.npcs[i];
                    if (distance(p.x, p.y, npc.x, npc.y) < 52) {
                        this.renderInteractionPrompt(ctx, npc.x, npc.y - (npc.height || 26) / 2 - 16, 'TALK', 'Z', '#73d216');
                        return;
                    }
                }
            }

            // 3. Inspectable Props & Monuments
            if (room.inspectables) {
                for (let i = 0; i < room.inspectables.length; i++) {
                    const item = room.inspectables[i];
                    const cx = item.x + item.width / 2;
                    const cy = item.y + item.height / 2;
                    const triggerDist = Math.max(item.width, item.height) * 0.65 + 28;
                    if (distance(p.x, p.y, cx, cy) < triggerDist) {
                        let actionLabel = 'CHECK';
                        let pillColor = '#3d8bfd';
                        if (item.id === 'flowerbed') {
                            actionLabel = 'EXAMINE';
                            pillColor = '#ffd700';
                        } else if (item.id === 'pillar') {
                            actionLabel = 'EXAMINE';
                            pillColor = '#64f0ff';
                        } else if (item.isTreasure) {
                            actionLabel = 'OPEN';
                            pillColor = '#ffb300';
                        } else if (item.isSpring) {
                            actionLabel = 'DRINK';
                            pillColor = '#00e5ff';
                        }
                        this.renderInteractionPrompt(ctx, cx, item.y - 12, actionLabel, 'Z', pillColor);
                        return;
                    }
                }
            }

            // 4. Doorway Archways
            if (room.doors) {
                for (let i = 0; i < room.doors.length; i++) {
                    const door = room.doors[i];
                    const dcx = door.x + door.width / 2;
                    const dcy = door.y + door.height / 2;
                    if (distance(p.x, p.y, dcx, dcy) < 48) {
                        const targetRoom = this.rooms[door.targetRoom];
                        const targetName = targetRoom ? targetRoom.name : 'HALL';
                        this.renderInteractionPrompt(ctx, dcx, dcy - 20, targetName.toUpperCase(), '▶', '#c084fc');
                        return;
                    }
                }
            }
        }

        /**
         * Render a Floating Interactive Action Pill (Micro-Design)
         */
        renderInteractionPrompt(ctx, x, y, label, key = 'Z', color = '#ffd700') {
            const bob = Math.sin(this.playtimeSeconds * 5) * 2;
            const py = y + bob;

            ctx.save();
            ctx.font = 'bold 10px "Courier New", Courier, monospace';
            const textW = (ctx.measureText ? ctx.measureText(label).width : label.length * 6.5);
            const pillW = Math.max(54, textW + 30);
            const pillH = 20;
            const px = x - pillW / 2;

            // Semi-translucent dark glass pill
            ctx.fillStyle = 'rgba(10, 14, 24, 0.92)';
            ctx.fillRect(px, py - pillH / 2, pillW, pillH);

            // Border
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(px, py - pillH / 2, pillW, pillH);

            // Key cap badge
            ctx.fillStyle = color;
            ctx.fillRect(px + 3, py - pillH / 2 + 3, 14, pillH - 6);
            ctx.fillStyle = '#000000';
            ctx.font = 'bold 9px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(key, px + 10, py + 3.5);

            // Action label
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 10px monospace';
            ctx.textAlign = 'left';
            ctx.fillText(label, px + 21, py + 3.5);

            // Downward pointer arrow
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(x - 4, py + pillH / 2);
            ctx.lineTo(x + 4, py + pillH / 2);
            ctx.lineTo(x, py + pillH / 2 + 4);
            ctx.closePath();
            ctx.fill();

            ctx.restore();
        }

        /**
         * Render Typewriter Dialogue Box with Speaker Portraits and Name Tag
         */
        renderDialogueBox(ctx) {
            const bx = 40;
            const by = 320;
            const bw = 560;
            const bh = 130;

            // Box Background & Double Border
            ctx.fillStyle = '#000000';
            ctx.fillRect(bx, by, bw, bh);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 4;
            ctx.strokeRect(bx, by, bw, bh);

            const hasPortrait = (
                this.dialogueSpeaker === 'froggit_elder' ||
                this.dialogueSpeaker === 'pillar' ||
                this.dialogueSpeaker === 'scribe' ||
                this.dialogueSpeaker === 'spring_spirit' ||
                this.dialogueSpeaker === 'shrine_guardian' ||
                this.dialogueSpeaker === 'ignis'
            );
            const textStartX = hasPortrait ? bx + 96 : bx + 24;

            // Render Speaker Name Pill Header above Box
            if (this.dialogueSpeaker && this.dialogueSpeaker !== 'narrator') {
                const speakerNames = {
                    froggit_elder: 'FROGGIT ELDER',
                    pillar: 'ANCIENT MONUMENT',
                    scribe: 'THE SCRIBE',
                    spring_spirit: 'SPRING SPIRIT',
                    shrine_guardian: 'FORGOTTEN IDOL',
                    ignis: 'GUARDIAN IGNIS'
                };
                const speakerName = speakerNames[this.dialogueSpeaker] || this.dialogueSpeaker.toUpperCase();
                ctx.save();
                ctx.fillStyle = '#111824';
                ctx.fillRect(bx + 18, by - 14, speakerName.length * 8.5 + 20, 20);
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 2;
                ctx.strokeRect(bx + 18, by - 14, speakerName.length * 8.5 + 20, 20);
                ctx.fillStyle = '#ffd700';
                ctx.font = 'bold 11px monospace';
                ctx.textAlign = 'left';
                ctx.fillText(`* ${speakerName}`, bx + 26, by);
                ctx.restore();
            }

            // Render Character Pixel Portrait Frame on left
            if (hasPortrait) {
                const px = bx + 16;
                const py = by + 20;
                ctx.fillStyle = '#0f081c';
                ctx.fillRect(px, py, 64, 64);
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 2;
                ctx.strokeRect(px, py, 64, 64);

                const cx = px + 32;
                const cy = py + 32;

                if (this.dialogueSpeaker === 'froggit_elder') {
                    // Mini Froggit portrait
                    ctx.fillStyle = '#3a7220';
                    ctx.beginPath();
                    ctx.ellipse(cx, cy + 2, 18, 14, 0, 0, Math.PI * 2);
                    ctx.fill();
                    // Belly
                    ctx.fillStyle = '#f5f5ea';
                    ctx.beginPath();
                    ctx.ellipse(cx, cy + 7, 11, 7, 0, 0, Math.PI * 2);
                    ctx.fill();
                    // Eyes
                    ctx.fillStyle = '#3a7220';
                    ctx.beginPath();
                    ctx.arc(cx - 8, cy - 8, 6, 0, Math.PI * 2);
                    ctx.arc(cx + 8, cy - 8, 6, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.arc(cx - 8, cy - 8, 4.5, 0, Math.PI * 2);
                    ctx.arc(cx + 8, cy - 8, 4.5, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#111111';
                    ctx.fillRect(cx - 9, cy - 9, 3, 4);
                    ctx.fillRect(cx + 7, cy - 9, 3, 4);
                    // Gold spectacles
                    ctx.strokeStyle = '#ffd700';
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    ctx.arc(cx - 8, cy - 8, 5, Math.PI, Math.PI * 2);
                    ctx.arc(cx + 8, cy - 8, 5, Math.PI, Math.PI * 2);
                    ctx.stroke();
                    // Beard
                    ctx.fillStyle = '#e8ecf2';
                    ctx.fillRect(cx - 3, cy + 14, 6, 5);
                } else if (this.dialogueSpeaker === 'pillar') {
                    // Delta Rune Emblem Portrait
                    ctx.fillStyle = '#ffd700';
                    ctx.beginPath();
                    ctx.arc(cx, cy - 8, 6, 0, Math.PI * 2);
                    ctx.fill();
                    // Wings
                    ctx.fillRect(cx - 16, cy - 11, 8, 3);
                    ctx.fillRect(cx + 8, cy - 11, 8, 3);
                    // 3 Triangles
                    ctx.fillRect(cx - 8, cy + 4, 4, 4);
                    ctx.fillRect(cx + 4, cy + 4, 4, 4);
                    ctx.fillRect(cx - 2, cy + 12, 4, 4);
                } else if (this.dialogueSpeaker === 'scribe') {
                    // The Scribe Portrait
                    ctx.fillStyle = '#674a94';
                    ctx.beginPath();
                    ctx.arc(cx, cy - 6, 14, 0, Math.PI * 2);
                    ctx.fill();
                    // Hood inner shadow
                    ctx.fillStyle = '#2d1844';
                    ctx.beginPath();
                    ctx.arc(cx, cy - 4, 10, 0, Math.PI * 2);
                    ctx.fill();
                    // Robe shoulders
                    ctx.fillStyle = '#b4a0e6';
                    ctx.fillRect(cx - 18, cy + 8, 36, 18);
                    ctx.fillStyle = '#ffd700';
                    ctx.fillRect(cx - 18, cy + 8, 36, 3);
                    // Glowing cyan eyes
                    ctx.fillStyle = '#00ffff';
                    ctx.fillRect(cx - 6, cy - 6, 4, 3);
                    ctx.fillRect(cx + 2, cy - 6, 4, 3);
                    // Quill
                    ctx.fillStyle = '#ffd700';
                    ctx.fillRect(cx + 12, cy - 16, 3, 12);
                } else if (this.dialogueSpeaker === 'spring_spirit') {
                    // Spring Spirit Portrait
                    ctx.fillStyle = '#5ae0c8';
                    ctx.beginPath();
                    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
                    ctx.fill();
                    // Inner highlight
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.arc(cx - 5, cy - 5, 5, 0, Math.PI * 2);
                    ctx.fill();
                    // Smiling eyes
                    ctx.strokeStyle = '#005f54';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(cx - 6, cy + 2, 4, 0, Math.PI);
                    ctx.arc(cx + 6, cy + 2, 4, 0, Math.PI);
                    ctx.stroke();
                    // Crown droplets
                    ctx.fillStyle = '#ffd700';
                    ctx.fillRect(cx - 3, cy - 20, 6, 4);
                } else if (this.dialogueSpeaker === 'shrine_guardian') {
                    // Forgotten Idol Portrait
                    ctx.fillStyle = '#6b5a3e';
                    ctx.fillRect(cx - 14, cy - 10, 28, 28);
                    ctx.strokeStyle = '#8d7853';
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(cx - 14, cy - 10, 28, 28);
                    // Crown
                    ctx.fillStyle = '#ffd700';
                    ctx.fillRect(cx - 16, cy - 18, 32, 8);
                    // Amber eyes
                    ctx.fillStyle = '#ffaa28';
                    ctx.fillRect(cx - 9, cy - 4, 6, 4);
                    ctx.fillRect(cx + 3, cy - 4, 6, 4);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(cx - 7, cy - 3, 2, 2);
                    ctx.fillRect(cx + 5, cy - 3, 2, 2);
                } else if (this.dialogueSpeaker === 'ignis') {
                    // Guardian Ignis Portrait
                    ctx.fillStyle = '#ff3300';
                    ctx.beginPath();
                    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
                    ctx.fill();
                    // Flame crest
                    ctx.fillStyle = '#ffaa00';
                    ctx.beginPath();
                    ctx.moveTo(cx, cy - 24);
                    ctx.lineTo(cx - 12, cy - 10);
                    ctx.lineTo(cx + 12, cy - 10);
                    ctx.closePath();
                    ctx.fill();
                    // Horns
                    ctx.fillStyle = '#3a1100';
                    ctx.fillRect(cx - 20, cy - 14, 6, 12);
                    ctx.fillRect(cx + 14, cy - 14, 6, 12);
                    // Fierce glowing eyes
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(cx - 8, cy - 4, 5, 4);
                    ctx.fillRect(cx + 3, cy - 4, 5, 4);
                    ctx.fillStyle = '#ffff00';
                    ctx.fillRect(cx - 7, cy - 3, 3, 2);
                    ctx.fillRect(cx + 4, cy - 3, 3, 2);
                }
            }

            ctx.save();
            // Interior clipping: guarantees text never spills outside the border
            if (typeof ctx.rect === 'function' && typeof ctx.clip === 'function') {
                ctx.beginPath();
                ctx.rect(bx + 4, by + 4, bw - 8, bh - 8);
                ctx.clip();
            }

            // Dialogue Text
            ctx.fillStyle = '#ffffff';
            ctx.font = '18px monospace';
            ctx.textAlign = 'left';

            // Split displayed text into lines
            const lines = this.dialogueDisplayed.split('\n');
            lines.forEach((line, idx) => {
                ctx.fillText(line, textStartX, by + 36 + idx * 26);
            });

            ctx.restore();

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
                trialSolved: this.trialSolved,
                trialSequence: [...this.trialSequence],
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

            if (data.trialSolved !== undefined) this.trialSolved = Boolean(data.trialSolved);
            if (data.trial_solved !== undefined) this.trialSolved = Boolean(data.trial_solved);
            if (Array.isArray(data.trialSequence)) this.trialSequence = [...data.trialSequence];
            if (Array.isArray(data.trial_sequence)) this.trialSequence = [...data.trial_sequence];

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
                10: { x: 320, y: 150 },
                11: { x: 320, y: 390 }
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
