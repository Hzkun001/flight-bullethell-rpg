/**
 * Retro Asset Manager with Instant Procedural Fallback
 * Undertale-style zero-latency sprite loader with Canvas 2D procedural generation
 * ensuring the game never halts on slow networks or missing external files.
 */
(function(root) {
    'use strict';

    const SPRITE_METADATA = {
        player: {
            file: 'player.png',
            width: 64,
            height: 64,
            frameWidth: 16,
            frameHeight: 16,
            cols: 4,
            rows: 4
        },
        hopkins: {
            file: 'hopkins.png',
            width: 128,
            height: 32,
            frameWidth: 32,
            frameHeight: 32,
            cols: 4,
            rows: 1
        },
        phantasma: {
            file: 'phantasma.png',
            width: 128,
            height: 32,
            frameWidth: 32,
            frameHeight: 32,
            cols: 4,
            rows: 1
        },
        ignis: {
            file: 'ignis.png',
            width: 192,
            height: 48,
            frameWidth: 48,
            frameHeight: 48,
            cols: 4,
            rows: 1
        },
        save_star: {
            file: 'save_star.png',
            width: 64,
            height: 16,
            frameWidth: 16,
            frameHeight: 16,
            cols: 4,
            rows: 1
        },
        soul: {
            file: 'soul.png',
            width: 64,
            height: 16,
            frameWidth: 16,
            frameHeight: 16,
            cols: 4,
            rows: 1
        }
    };

    /**
     * Create an offscreen canvas element (or mock in headless environments)
     */
    function createOffscreenCanvas(width, height) {
        if (typeof document !== 'undefined' && document.createElement) {
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            return canvas;
        }
        // Headless / Node fallback stub
        return {
            width,
            height,
            getContext: () => ({
                fillStyle: '#000',
                fillRect: () => {},
                clearRect: () => {},
                beginPath: () => {},
                arc: () => {},
                fill: () => {},
                stroke: () => {}
            })
        };
    }

    /**
     * Procedurally paints sprites onto canvas as instant fallback
     */
    const ProceduralGenerators = {
        player(canvas, meta) {
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            ctx.clearRect(0, 0, meta.width, meta.height);

            // Palette
            const cSkin = '#ffdbac';
            const cHair = '#65371e';
            const cShirt = '#4169e1';
            const cStripe = '#e13ca1';
            const cPants = '#243985';
            const cShoes = '#4a2a14';
            const cEye = '#28190f';

            // 4 directions: 0: Down, 1: Left, 2: Right, 3: Up
            for (let row = 0; row < 4; row++) {
                for (let col = 0; col < 4; col++) {
                    const ox = col * 16;
                    const oy = row * 16;
                    const isStep = (col === 1 || col === 3);

                    // Head & Hair
                    ctx.fillStyle = cHair;
                    ctx.fillRect(ox + 4, oy + 1, 8, 3);
                    ctx.fillRect(ox + 3, oy + 3, 10, 4);

                    // Face
                    if (row !== 3) { // Not facing up/back
                        ctx.fillStyle = cSkin;
                        ctx.fillRect(ox + 4, oy + 4, 8, 4);

                        ctx.fillStyle = cEye;
                        if (row === 0) { // Down: two squint eyes
                            ctx.fillRect(ox + 5, oy + 5, 2, 1);
                            ctx.fillRect(ox + 9, oy + 5, 2, 1);
                        } else if (row === 1) { // Left: eye on left
                            ctx.fillRect(ox + 4, oy + 5, 2, 1);
                        } else if (row === 2) { // Right: eye on right
                            ctx.fillRect(ox + 10, oy + 5, 2, 1);
                        }
                    }

                    // Torso / Shirt
                    ctx.fillStyle = cShirt;
                    ctx.fillRect(ox + 3, oy + 8, 10, 4);
                    // Stripes
                    ctx.fillStyle = cStripe;
                    ctx.fillRect(ox + 4, oy + 9, 8, 1);
                    ctx.fillRect(ox + 4, oy + 11, 8, 1);

                    // Pants
                    ctx.fillStyle = cPants;
                    ctx.fillRect(ox + 4, oy + 12, 8, 2);

                    // Shoes / Walking animation feet
                    ctx.fillStyle = cShoes;
                    if (isStep && col === 1) {
                        ctx.fillRect(ox + 3, oy + 14, 4, 2); // Left foot forward
                        ctx.fillRect(ox + 9, oy + 14, 3, 2);
                    } else if (isStep && col === 3) {
                        ctx.fillRect(ox + 4, oy + 14, 3, 2);
                        ctx.fillRect(ox + 9, oy + 14, 4, 2); // Right foot forward
                    } else {
                        ctx.fillRect(ox + 4, oy + 14, 3, 2);
                        ctx.fillRect(ox + 9, oy + 14, 3, 2);
                    }
                }
            }
        },

        hopkins(canvas, meta) {
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            ctx.clearRect(0, 0, meta.width, meta.height);

            const cBody = '#4e9a06';
            const cHighlight = '#73d216';
            const cBelly = '#f5f5f0';
            const cEyeWhite = '#ffffff';
            const cEyePupil = '#141414';
            const cGold = '#ffd700';

            for (let f = 0; f < 4; f++) {
                const ox = f * 32;
                const bobY = (f === 1) ? 1 : (f === 2) ? -1 : 0;

                // Frog body
                ctx.fillStyle = cBody;
                ctx.fillRect(ox + 6, 8 + bobY, 20, 16);
                ctx.fillStyle = cHighlight;
                ctx.fillRect(ox + 9, 6 + bobY, 14, 3);

                // Frog eyes
                ctx.fillStyle = cEyeWhite;
                ctx.fillRect(ox + 7, 5 + bobY, 6, 6);
                ctx.fillRect(ox + 19, 5 + bobY, 6, 6);

                ctx.fillStyle = cEyePupil;
                if (f === 1) { // Blink
                    ctx.fillRect(ox + 8, 8 + bobY, 4, 2);
                    ctx.fillRect(ox + 20, 8 + bobY, 4, 2);
                } else {
                    ctx.fillRect(ox + 9, 7 + bobY, 3, 3);
                    ctx.fillRect(ox + 20, 7 + bobY, 3, 3);
                }

                // White belly
                ctx.fillStyle = cBelly;
                ctx.fillRect(ox + 10, 15 + bobY, 12, 8);

                // Gold speckles
                ctx.fillStyle = cGold;
                ctx.fillRect(ox + 8, 12 + bobY, 2, 2);
                ctx.fillRect(ox + 22, 12 + bobY, 2, 2);

                // Feet
                ctx.fillStyle = cBody;
                ctx.fillRect(ox + 4, 24, 7, 3);
                ctx.fillRect(ox + 21, 24, 7, 3);
            }
        },

        phantasma(canvas, meta) {
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            ctx.clearRect(0, 0, meta.width, meta.height);

            const cGhost = '#ffffff';
            const cShadow = '#e0f0ff';
            const cTear = '#5aaaff';
            const cEye = '#0a0f19';

            for (let f = 0; f < 4; f++) {
                const ox = f * 32;
                const hoverY = (f === 1 || f === 3) ? 1 : (f === 2) ? 2 : 0;

                // Ghost head and body
                ctx.fillStyle = cGhost;
                ctx.fillRect(ox + 8, 4 + hoverY, 16, 17);
                ctx.fillRect(ox + 6, 7 + hoverY, 20, 14);

                // Shadow bottom
                ctx.fillStyle = cShadow;
                ctx.fillRect(ox + 6, 18 + hoverY, 20, 3);

                // Teary sad eyes
                ctx.fillStyle = cEye;
                ctx.fillRect(ox + 10, 9 + hoverY, 3, 4);
                ctx.fillRect(ox + 19, 9 + hoverY, 3, 4);

                // Teardrops
                ctx.fillStyle = cTear;
                ctx.fillRect(ox + 11, 13 + hoverY, 2, 2 + f % 2);
                ctx.fillRect(ox + 20, 13 + hoverY, 2, 2 + f % 2);

                // Wispy wavy bottom trail
                ctx.fillStyle = cGhost;
                ctx.fillRect(ox + 7, 21 + hoverY, 4, 3);
                ctx.fillRect(ox + 14, 21 + hoverY, 4, 3);
                ctx.fillRect(ox + 21, 21 + hoverY, 4, 3);
            }
        },

        ignis(canvas, meta) {
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            ctx.clearRect(0, 0, meta.width, meta.height);

            const cRobe = '#8c1928';
            const cArmor = '#281423';
            const cGold = '#ebb432';
            const cHorns = '#f0f0f5';
            const cFlame = '#ff5a00';
            const cFlameCore = '#ffea32';

            for (let f = 0; f < 4; f++) {
                const ox = f * 48;

                // Horns
                ctx.fillStyle = cHorns;
                ctx.fillRect(ox + 14, 2, 5, 8);
                ctx.fillRect(ox + 29, 2, 5, 8);
                ctx.fillRect(ox + 18, 6, 12, 7);

                // Face / Ember eyes
                ctx.fillStyle = cFlameCore;
                ctx.fillRect(ox + 20, 9, 2, 2);
                ctx.fillRect(ox + 26, 9, 2, 2);

                // Ornate Gold Trim & Armor
                ctx.fillStyle = cGold;
                ctx.fillRect(ox + 17, 14, 14, 3);
                ctx.fillStyle = cArmor;
                ctx.fillRect(ox + 12, 17, 24, 10);

                // Crimson Robe
                ctx.fillStyle = cRobe;
                ctx.fillRect(ox + 14, 27, 20, 15);
                ctx.fillRect(ox + 16, 42, 16, 4);

                // Lantern (Held on right side)
                ctx.fillStyle = cGold;
                ctx.fillRect(ox + 36, 18, 8, 12);
                // Pulsing flame core
                ctx.fillStyle = cFlame;
                const flare = (f === 1 || f === 2) ? 2 : 0;
                ctx.fillRect(ox + 38, 14 - flare, 4, 7 + flare);
                ctx.fillStyle = cFlameCore;
                ctx.fillRect(ox + 39, 16 - flare, 2, 4 + flare);
            }
        },

        save_star(canvas, meta) {
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            ctx.clearRect(0, 0, meta.width, meta.height);

            const cGold = '#ffd700';
            const cLight = '#ffff66';
            const cCore = '#ffffff';

            for (let f = 0; f < 4; f++) {
                const ox = f * 16;
                if (f === 0 || f === 2) {
                    // Cardinal 4-point star
                    ctx.fillStyle = cGold;
                    ctx.fillRect(ox + 7, 1, 2, 14);
                    ctx.fillRect(ox + 1, 7, 14, 2);

                    ctx.fillStyle = cLight;
                    ctx.fillRect(ox + 5, 5, 6, 6);

                    ctx.fillStyle = cCore;
                    ctx.fillRect(ox + 7, 7, 2, 2);
                } else {
                    // Diagonal 4-point star
                    ctx.fillStyle = cGold;
                    ctx.fillRect(ox + 4, 4, 8, 8);
                    ctx.fillRect(ox + 6, 2, 4, 12);
                    ctx.fillRect(ox + 2, 6, 12, 4);

                    ctx.fillStyle = cLight;
                    ctx.fillRect(ox + 5, 5, 6, 6);

                    ctx.fillStyle = cCore;
                    ctx.fillRect(ox + 7, 7, 2, 2);
                }
            }
        },

        soul(canvas, meta) {
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            ctx.clearRect(0, 0, meta.width, meta.height);

            // Frame 0: Red Heart with 3px core
            const o0 = 0 * 16;
            ctx.fillStyle = '#ff0000';
            ctx.fillRect(o0 + 2, 3, 5, 5);
            ctx.fillRect(o0 + 9, 3, 5, 5);
            ctx.fillRect(o0 + 1, 5, 14, 4);
            ctx.fillRect(o0 + 3, 9, 10, 3);
            ctx.fillRect(o0 + 5, 12, 6, 2);
            ctx.fillRect(o0 + 7, 14, 2, 1);
            // 3px inner core highlight
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(o0 + 7, 6, 3, 3);

            // Frame 1: Blue Heart with cyan core
            const o1 = 1 * 16;
            ctx.fillStyle = '#0066ff';
            ctx.fillRect(o1 + 2, 3, 5, 5);
            ctx.fillRect(o1 + 9, 3, 5, 5);
            ctx.fillRect(o1 + 1, 5, 14, 4);
            ctx.fillRect(o1 + 3, 9, 10, 3);
            ctx.fillRect(o1 + 5, 12, 6, 2);
            ctx.fillRect(o1 + 7, 14, 2, 1);
            // Core
            ctx.fillStyle = '#88eeff';
            ctx.fillRect(o1 + 7, 6, 3, 3);

            // Frame 2: Graze Halo Ring
            const o2 = 2 * 16;
            ctx.strokeStyle = '#00ffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(o2 + 8, 8, 6, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(o2 + 7, 7, 2, 2);

            // Frame 3: Shattered Heart
            const o3 = 3 * 16;
            ctx.fillStyle = '#ff0000';
            ctx.fillRect(o3 + 2, 3, 4, 5);
            ctx.fillRect(o3 + 10, 3, 4, 5);
            ctx.fillRect(o3 + 2, 8, 3, 4);
            ctx.fillRect(o3 + 11, 8, 3, 4);
            ctx.fillRect(o3 + 4, 12, 2, 2);
            ctx.fillRect(o3 + 10, 12, 2, 2);
        }
    };

    class RetroAssetManager {
        constructor() {
            this.assets = {};
            this.metadata = SPRITE_METADATA;
            this.isPreloaded = false;
            this.loadPromise = null;

            // Generate procedural fallback canvases immediately
            this._generateFallbacks();

            this.loadAll = this.loadAll.bind(this);
            this.getImage = this.getImage.bind(this);
            this.getFrameInfo = this.getFrameInfo.bind(this);
            this.isLoaded = this.isLoaded.bind(this);
        }

        _generateFallbacks() {
            Object.keys(this.metadata).forEach(name => {
                const meta = this.metadata[name];
                const canvas = createOffscreenCanvas(meta.width, meta.height);
                if (ProceduralGenerators[name]) {
                    ProceduralGenerators[name](canvas, meta);
                }
                canvas._isFallback = true;
                this.assets[name] = canvas;
            });
        }

        /**
         * Returns an Image or Canvas element for the requested sprite.
         * Guarantees a valid drawable element is always returned.
         * @param {string} name
         * @returns {HTMLImageElement|HTMLCanvasElement|object}
         */
        getImage(name) {
            const key = String(name || '').toLowerCase();
            if (this.assets[key]) {
                return this.assets[key];
            }

            // Fallback for unregistered sprite names
            const fallback = createOffscreenCanvas(16, 16);
            const ctx = fallback.getContext ? fallback.getContext('2d') : null;
            if (ctx) {
                ctx.fillStyle = '#ff00ff'; // Magenta error square
                ctx.fillRect(0, 0, 16, 16);
            }
            this.assets[key] = fallback;
            return fallback;
        }

        /**
         * Returns sprite metadata (frame dimensions, columns, rows).
         * @param {string} name
         */
        getFrameInfo(name) {
            const key = String(name || '').toLowerCase();
            return this.metadata[key] || {
                frameWidth: 16,
                frameHeight: 16,
                cols: 1,
                rows: 1
            };
        }

        /**
         * Checks whether an external PNG has loaded or is using procedural fallback.
         * @param {string} name
         * @returns {boolean}
         */
        isLoaded(name) {
            const key = String(name || '').toLowerCase();
            const asset = this.assets[key];
            return Boolean(asset && !asset._isFallback);
        }

        /**
         * Preloads external PNG spritesheets with instant procedural canvas fallback.
         * @param {string} [basePath]
         * @returns {Promise<RetroAssetManager>}
         */
        loadAll(basePath) {
            if (this.loadPromise) {
                return this.loadPromise;
            }

            let base = basePath;
            if (base === undefined && typeof window !== 'undefined') {
                base = window.GAME_BASE_URL || '/';
            }
            base = String(base || '/');
            if (!base.endsWith('/')) {
                base += '/';
            }

            const names = Object.keys(this.metadata);

            // If running in an environment without Image (e.g. CLI / testing), resolve immediately
            if (typeof Image === 'undefined') {
                this.isPreloaded = true;
                this.loadPromise = Promise.resolve(this);
                return this.loadPromise;
            }

            const promises = names.map(name => {
                const meta = this.metadata[name];
                const url = base + 'assets/sprites/' + meta.file;

                return new Promise(resolve => {
                    const img = new Image();
                    img.onload = () => {
                        img._isFallback = false;
                        this.assets[name] = img;
                        resolve({ name, success: true });
                    };
                    img.onerror = () => {
                        // Keep procedural canvas fallback without breaking
                        console.warn(`AssetManager: sprite '${name}' failed to load from ${url}. Using procedural canvas fallback.`);
                        resolve({ name, success: false, fallback: true });
                    };
                    img.src = url;
                });
            });

            this.loadPromise = Promise.all(promises).then(() => {
                this.isPreloaded = true;
                return this;
            });

            return this.loadPromise;
        }
    }

    // Attach singleton to global root (window in browser)
    const managerInstance = new RetroAssetManager();
    root.AssetManager = managerInstance;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { RetroAssetManager, AssetManager: managerInstance, SPRITE_METADATA };
    }
})(typeof window !== 'undefined' ? window : globalThis);
