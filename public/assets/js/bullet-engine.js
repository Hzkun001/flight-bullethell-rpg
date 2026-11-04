/**
 * Canvas Bullet Engine, Graze Mechanics & Soul Physics
 * Undertale/Deltarune-style battle dodging engine running on a fixed 60 FPS timestep
 * with dual-layer hitboxes, 4-color collision matrix, Red/Blue soul physics, and tactile juice.
 */
(function(root) {
    'use strict';

    /**
     * Fixed physics timestep constant (60 Hz)
     */
    const FIXED_DT = 1 / 60; // ~0.0166667 seconds

    /**
     * Safe audio playback helper that interfaces with AudioSynth if available.
     * @param {string} chimeName
     */
    function playAudio(chimeName) {
        try {
            const synth = (typeof window !== 'undefined' && window.AudioSynth) ||
                          (typeof root !== 'undefined' && root.AudioSynth);
            if (synth && typeof synth.playChime === 'function') {
                synth.playChime(chimeName);
            }
        } catch (_) {
            // Silently handle audio unavailability in non-browser/test environments
        }
    }

    /**
     * Calculate minimum distance from point (px, py) to line segment (x0, y0)-(x1, y1)
     * Employed for Continuous Collision Detection (CCD) to eliminate projectile tunneling.
     * @param {number} px
     * @param {number} py
     * @param {number} x0
     * @param {number} y0
     * @param {number} x1
     * @param {number} y1
     * @returns {number} Minimum Euclidean distance
     */
    function distancePointToSegment(px, py, x0, y0, x1, y1) {
        const dx = x1 - x0;
        const dy = y1 - y0;
        const lenSq = dx * dx + dy * dy;

        if (lenSq === 0) {
            const rx = px - x0;
            const ry = py - y0;
            return Math.sqrt(rx * rx + ry * ry);
        }

        let t = ((px - x0) * dx + (py - y0) * dy) / lenSq;
        t = Math.max(0, Math.min(1, t));

        const closestX = x0 + t * dx;
        const closestY = y0 + t * dy;
        const rx = px - closestX;
        const ry = py - closestY;
        return Math.sqrt(rx * rx + ry * ry);
    }

    /**
     * Minimum distance from point (px, py) to Axis-Aligned Bounding Box (AABB)
     * @param {number} px
     * @param {number} py
     * @param {number} rx Rectangle X
     * @param {number} ry Rectangle Y
     * @param {number} rw Rectangle Width
     * @param {number} rh Rectangle Height
     * @returns {number}
     */
    function distancePointToAABB(px, py, rx, ry, rw, rh) {
        const dx = Math.max(0, rx - px, px - (rx + rw));
        const dy = Math.max(0, ry - py, py - (ry + rh));
        return Math.sqrt(dx * dx + dy * dy);
    }

    /**
     * Parse raw input objects, keyboard mappings, or touch events into normalized controls.
     * @param {object} input
     * @returns {{ up: boolean, down: boolean, left: boolean, right: boolean, focus: boolean, jump: boolean, confirm: boolean }}
     */
    function parseInput(input) {
        if (!input) {
            return { up: false, down: false, left: false, right: false, focus: false, jump: false, confirm: false };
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

        const focus = Boolean(
            input.focus || input.shift || input.Shift || input.ShiftLeft || input.ShiftRight ||
            input.KeyX || input.x || input.X ||
            keys.Shift || keys.ShiftLeft || keys.ShiftRight || keys.KeyX || keys.x || keys.X
        );

        const jump = up || Boolean(
            input.jump || input.Space || input[' '] || keys.Space || keys[' ']
        );

        const confirm = Boolean(
            input.confirm || input.KeyZ || input.z || input.Z || input.Enter ||
            keys.KeyZ || keys.z || keys.Z || keys.Enter
        );

        return { up, down, left, right, focus, jump, confirm };
    }

    class BulletEngine {
        /**
         * @param {object} [options]
         */
        constructor(options = {}) {
            this.FIXED_DT = FIXED_DT;
            this.accumulator = 0;
            this.alpha = 0; // State interpolation factor [0, 1]

            // Soul / Player physics parameters
            this.soulMode = 'red'; // 'red' | 'blue'
            this.player = {
                x: 320,
                y: 320,
                prevX: 320,
                prevY: 320,
                vx: 0,
                vy: 0,
                speed: 3.2,       // Normal red speed: 3.2 px/f
                focusSpeed: 1.6,  // Focus mode speed: 1.6 px/f
                isFocused: false,
                isGrounded: false,
                isJumping: false,
                coreRadius: 3,    // Inner 3px core hitbox
                grazeRadius: 14,  // Outer 14px graze sensor
                width: 16,
                height: 16
            };

            // Player Stats & Status
            this.hp = options.hp !== undefined ? options.hp : 20;
            this.maxHp = options.maxHp !== undefined ? options.maxHp : 20;
            this.dp = options.dp !== undefined ? options.dp : 0; // Determination Points: 0 to 100%
            this.defending = false; // DEFEND cuts incoming damage by 50%
            this.damageMultiplier = 1;
            this.stats = {
                grazeCount: 0,
                hitsTaken: 0,
                damageTaken: 0,
                hpHealed: 0
            };

            // Battle Box (Bounding Arena) with dynamic cubic morphing
            this.box = {
                x: 200,
                y: 250,
                width: 240,
                height: 140,
                borderWidth: 4,
                // Cubic morphing state
                startX: 200,
                startY: 250,
                startWidth: 240,
                startHeight: 140,
                targetX: 200,
                targetY: 250,
                targetWidth: 240,
                targetHeight: 140,
                morphTimer: 0,
                morphDuration: 0,
                isMorphing: false
            };

            // Projectiles & Active Particles
            this.bullets = [];
            this.particles = [];
            this.nextBulletId = 1;

            // Attack Pattern Timelines
            this.currentPattern = null;
            this.patternTimer = 0;
            this.patternDuration = 0;
            this.patternDifficulty = 1;
            this.patternTick = 0;
            this.patternCustomState = {};
            this.customPatterns = {};

            // Game Feel Juice
            this.hitStopFrames = 0; // 3 frames on damage, 4 on critical
            this.iframeTimer = 0;   // 72 frames (1.2s at 60fps)
            this.screenShake = {
                amplitude: 0,
                decay: 6.0,
                angle: 0,
                timer: 0
            };
            this.flashAlpha = 0;

            // Blue Soul Gravity Physics Constants
            this.GRAVITY = 0.42;        // 0.42 px/f^2
            this.JUMP_IMPULSE = -7.2;   // vy = -7.2 on jump press
            this.JUMP_CUTOFF = -2.0;    // vy = max(vy, -2.0) on early release
            this.MAX_FALL_SPEED = 9.0;
            this.wasJumpPressed = false;

            // Event Callbacks
            this.onDamage = null;
            this.onGraze = null;
            this.onHeal = null;
            this.onPatternComplete = null;

            // Align player to center of battle box
            this.centerPlayerInBox();
        }

        /**
         * Sets the current Soul Mode.
         * @param {'red' | 'blue'} mode
         */
        setSoulMode(mode) {
            const target = String(mode || 'red').toLowerCase();
            this.soulMode = (target === 'blue') ? 'blue' : 'red';
            if (this.soulMode === 'blue') {
                this.player.vy = 0;
                this.player.isJumping = false;
                // Check if already touching floor
                const halfH = this.player.height / 2;
                const maxY = this.box.y + this.box.height - this.box.borderWidth - halfH;
                this.player.isGrounded = (this.player.y >= maxY - 0.5);
            }
        }

        /**
         * Gets current soul mode.
         * @returns {'red' | 'blue'}
         */
        getSoulMode() {
            return this.soulMode;
        }

        /**
         * Center player within the current battle arena box.
         */
        centerPlayerInBox() {
            const cx = this.box.x + this.box.width / 2;
            const cy = this.box.y + this.box.height / 2;
            this.player.x = cx;
            this.player.y = cy;
            this.player.prevX = cx;
            this.player.prevY = cy;
            this.player.vx = 0;
            this.player.vy = 0;
            this.player.isGrounded = false;
            this.player.isJumping = false;
        }

        /**
         * Instantaneously sets the bounding arena box dimensions.
         * @param {number} x
         * @param {number} y
         * @param {number} width
         * @param {number} height
         */
        setBox(x, y, width, height) {
            this.box.x = x;
            this.box.y = y;
            this.box.width = width;
            this.box.height = height;
            this.box.startX = x;
            this.box.startY = y;
            this.box.startWidth = width;
            this.box.startHeight = height;
            this.box.targetX = x;
            this.box.targetY = y;
            this.box.targetWidth = width;
            this.box.targetHeight = height;
            this.box.isMorphing = false;
            this.box.morphTimer = 0;
            this.clampPlayerInBox();
        }

        /**
         * Smoothly morph the arena box using cubic easing: f(t) = 3t^2 - 2t^3.
         * @param {number} x
         * @param {number} y
         * @param {number} width
         * @param {number} height
         * @param {number} [durationSeconds=0.35]
         */
        morphBox(x, y, width, height, durationSeconds = 0.35) {
            this.box.startX = this.box.x;
            this.box.startY = this.box.y;
            this.box.startWidth = this.box.width;
            this.box.startHeight = this.box.height;
            this.box.targetX = x;
            this.box.targetY = y;
            this.box.targetWidth = width;
            this.box.targetHeight = height;
            this.box.morphDuration = Math.max(0.01, durationSeconds);
            this.box.morphTimer = 0;
            this.box.isMorphing = true;
        }

        /**
         * Clamps the player heart so it remains strictly inside the arena walls.
         */
        clampPlayerInBox() {
            const halfW = this.player.width / 2;
            const halfH = this.player.height / 2;
            const minX = this.box.x + this.box.borderWidth + halfW;
            const maxX = this.box.x + this.box.width - this.box.borderWidth - halfW;
            const minY = this.box.y + this.box.borderWidth + halfH;
            const maxY = this.box.y + this.box.height - this.box.borderWidth - halfH;

            if (this.player.x < minX) this.player.x = minX;
            if (this.player.x > maxX) this.player.x = maxX;
            if (this.player.y < minY) this.player.y = minY;

            if (this.player.y >= maxY) {
                this.player.y = maxY;
                if (this.soulMode === 'blue') {
                    this.player.vy = 0;
                    this.player.isGrounded = true;
                    this.player.isJumping = false;
                }
            }
        }

        /**
         * Triggers directional decaying screen shake: S(t) = A0 * e^(-lambda * t) * [cos(theta), sin(theta)]^T
         * @param {number} [amplitude=8] Initial displacement magnitude A0 (px)
         * @param {number} [decay=6.0] Exponential decay constant lambda (1/s)
         * @param {number} [angle=0] Direction angle theta (radians)
         */
        triggerScreenShake(amplitude = 8, decay = 6.0, angle = 0) {
            this.screenShake.amplitude = amplitude;
            this.screenShake.decay = decay;
            this.screenShake.angle = angle;
            this.screenShake.timer = 0;
        }

        /**
         * Calculates current screen shake displacement vector.
         * @returns {{ x: number, y: number }}
         */
        getShakeOffset() {
            if (this.screenShake.amplitude <= 0) {
                return { x: 0, y: 0 };
            }
            const t = this.screenShake.timer;
            const amp = this.screenShake.amplitude * Math.exp(-this.screenShake.decay * t);
            if (amp < 0.08) {
                this.screenShake.amplitude = 0;
                return { x: 0, y: 0 };
            }
            // High-frequency directional vibration along angle theta
            const osc = Math.sin(t * 60);
            return {
                x: amp * Math.cos(this.screenShake.angle) * osc,
                y: amp * Math.sin(this.screenShake.angle) * osc
            };
        }

        /**
         * Fixed-timestep update loop with accumulator and interpolation state saving.
         * @param {object} rawInput User/key input state
         * @param {number} [dt] Delta time in seconds since previous frame
         */
        update(rawInput, dt) {
            const input = parseInput(rawInput);
            const delta = (dt !== undefined && dt > 0) ? dt : this.FIXED_DT;
            // Clamp delta time to 0.1s to prevent spiral of death when tab is throttled
            const cappedDt = Math.min(delta, 0.1);

            // Handle Hit-Stop freeze frames (tactile impact pause)
            if (this.hitStopFrames > 0) {
                this.hitStopFrames--;
                this.updateJuice(this.FIXED_DT);
                return;
            }

            this.accumulator += cappedDt;

            while (this.accumulator >= this.FIXED_DT) {
                this.stepPhysics(input, this.FIXED_DT);
                this.accumulator -= this.FIXED_DT;
            }

            // Calculate interpolation factor alpha = accumulator / FIXED_DT
            this.alpha = Math.max(0, Math.min(1, this.accumulator / this.FIXED_DT));
        }

        /**
         * Updates juice elements (screen shake, screen flash) independently.
         * @param {number} dt
         */
        updateJuice(dt) {
            if (this.screenShake.amplitude > 0) {
                this.screenShake.timer += dt;
            }
            if (this.flashAlpha > 0) {
                this.flashAlpha = Math.max(0, this.flashAlpha - dt * 3.0);
            }
        }

        /**
         * Advances physics simulation by exactly one fixed timestep (1/60s).
         * @param {object} input
         * @param {number} dt
         */
        stepPhysics(input, dt) {
            // 1. Record previous positions for rendering interpolation
            this.player.prevX = this.player.x;
            this.player.prevY = this.player.y;

            for (let i = 0; i < this.bullets.length; i++) {
                const b = this.bullets[i];
                b.prevX = b.x;
                b.prevY = b.y;
            }

            // 2. Update Bounding Box morphing with cubic easing: f(t) = 3t^2 - 2t^3
            if (this.box.isMorphing) {
                this.box.morphTimer += dt;
                const progress = Math.min(1, this.box.morphTimer / this.box.morphDuration);
                const t = progress;
                const ease = 3 * t * t - 2 * t * t * t;

                this.box.x = this.box.startX + (this.box.targetX - this.box.startX) * ease;
                this.box.y = this.box.startY + (this.box.targetY - this.box.startY) * ease;
                this.box.width = this.box.startWidth + (this.box.targetWidth - this.box.startWidth) * ease;
                this.box.height = this.box.startHeight + (this.box.targetHeight - this.box.startHeight) * ease;

                if (progress >= 1) {
                    this.box.isMorphing = false;
                    this.box.x = this.box.targetX;
                    this.box.y = this.box.targetY;
                    this.box.width = this.box.targetWidth;
                    this.box.height = this.box.targetHeight;
                }
            }

            // 3. Update Soul Physics (Red Mode vs Blue Gravity Mode)
            if (this.soulMode === 'blue') {
                this.updateBlueSoul(input);
            } else {
                this.updateRedSoul(input);
            }

            // 4. Update Invulnerability frames and screen juice
            if (this.iframeTimer > 0) {
                this.iframeTimer--;
            }
            this.updateJuice(dt);

            // 5. Update Attack Pattern Timeline
            this.updatePattern(dt);

            // 6. Update Projectile Motions and perform Continuous Collision Detection (CCD)
            this.updateProjectilesAndCollisions(dt);

            // 7. Update Particles
            this.updateParticles();
        }

        /**
         * Red Soul: 8-directional normalized vector motion at 3.2 px/f (Focus: 1.6 px/f).
         * @param {object} input
         */
        updateRedSoul(input) {
            const focusHeld = Boolean(input.focus);
            this.player.isFocused = focusHeld;
            const currentSpeed = focusHeld ? this.player.focusSpeed : this.player.speed;

            let dx = 0;
            let dy = 0;
            if (input.left) dx -= 1;
            if (input.right) dx += 1;
            if (input.up) dy -= 1;
            if (input.down) dy += 1;

            if (dx !== 0 && dy !== 0) {
                const invSqrt2 = 0.7071067811865475; // 1 / sqrt(2)
                this.player.vx = dx * currentSpeed * invSqrt2;
                this.player.vy = dy * currentSpeed * invSqrt2;
            } else {
                this.player.vx = dx * currentSpeed;
                this.player.vy = dy * currentSpeed;
            }

            this.player.x += this.player.vx;
            this.player.y += this.player.vy;

            this.clampPlayerInBox();
        }

        /**
         * Blue Soul: Gravity 0.42 px/f^2, jump impulse -7.2, early release cutoff to -2.0.
         * @param {object} input
         */
        updateBlueSoul(input) {
            const focusHeld = Boolean(input.focus);
            this.player.isFocused = focusHeld;
            const currentSpeed = focusHeld ? this.player.focusSpeed : this.player.speed;

            // Horizontal steering
            let dx = 0;
            if (input.left) dx -= 1;
            if (input.right) dx += 1;
            this.player.vx = dx * currentSpeed;
            this.player.x += this.player.vx;

            const jumpPressed = Boolean(input.jump || input.up);

            if (this.player.isGrounded) {
                if (jumpPressed && !this.wasJumpPressed) {
                    // Upward jump impulse
                    this.player.vy = this.JUMP_IMPULSE; // -7.2 px/f
                    this.player.isGrounded = false;
                    this.player.isJumping = true;
                }
            } else {
                // In air: Variable jump height truncation on early key release
                if (this.player.isJumping && !jumpPressed) {
                    if (this.player.vy < this.JUMP_CUTOFF) {
                        this.player.vy = this.JUMP_CUTOFF; // Truncate to -2.0 px/f
                    }
                    this.player.isJumping = false;
                }

                // Apply vertical gravity: g = 0.42 px/f^2
                this.player.vy += this.GRAVITY;
                if (this.player.vy > this.MAX_FALL_SPEED) {
                    this.player.vy = this.MAX_FALL_SPEED;
                }
            }

            this.player.y += this.player.vy;
            this.wasJumpPressed = jumpPressed;

            // Ceiling collision check
            const halfH = this.player.height / 2;
            const minY = this.box.y + this.box.borderWidth + halfH;
            if (this.player.y <= minY) {
                this.player.y = minY;
                if (this.player.vy < 0) this.player.vy = 0;
            }

            this.clampPlayerInBox();
        }

        /**
         * Spawn an arbitrary projectile into the arena.
         * @param {object} config
         * @returns {object} Bullet instance
         */
        spawnBullet(config) {
            const id = config.id || (this.nextBulletId++);
            const bullet = {
                id: id,
                type: config.type || 'circle', // 'circle' | 'beam' | 'obstacle' | 'tear' | 'fly'
                color: config.color || 'white', // 'white' | 'cyan' | 'orange' | 'green'
                x: config.x !== undefined ? config.x : 320,
                y: config.y !== undefined ? config.y : 200,
                prevX: config.x !== undefined ? config.x : 320,
                prevY: config.y !== undefined ? config.y : 200,
                vx: config.vx !== undefined ? config.vx : 0,
                vy: config.vy !== undefined ? config.vy : 0,
                radius: config.radius !== undefined ? config.radius : 4,
                width: config.width !== undefined ? config.width : 8,
                height: config.height !== undefined ? config.height : 8,
                damage: config.damage !== undefined ? config.damage : 3,
                healAmount: config.healAmount !== undefined ? config.healAmount : 3,
                grazed: false,
                dead: false,
                persistent: Boolean(config.persistent), // Beams and rolling hurdles don't despawn on contact
                updateFn: config.updateFn || null,
                data: config.data || {}
            };
            this.bullets.push(bullet);
            return bullet;
        }

        /**
         * Updates projectile positions and handles Dual Hitbox & 4-Color Collision Matrix.
         * @param {number} dt
         */
        updateProjectilesAndCollisions(dt) {
            const px = this.player.x;
            const py = this.player.y;
            const coreR = this.player.coreRadius;   // 3px
            const grazeR = this.player.grazeRadius; // 14px

            // Speed magnitude ||v|| for Cyan/Orange color rules
            const speedMag = Math.sqrt(this.player.vx * this.player.vx + this.player.vy * this.player.vy);
            const isMoving = speedMag >= 0.1;

            for (let i = 0; i < this.bullets.length; i++) {
                const b = this.bullets[i];
                if (b.dead) continue;

                // 1. Advance bullet position
                if (typeof b.updateFn === 'function') {
                    b.updateFn(b, dt, this);
                } else {
                    b.x += b.vx;
                    b.y += b.vy;
                }

                // 2. Collision & Graze Detection using Swept-Ray CCD
                let distToCore = Infinity;
                let effectiveRadius = b.radius;

                if (b.type === 'beam' || b.type === 'obstacle') {
                    // Rectangular / AABB obstacle
                    distToCore = distancePointToAABB(px, py, b.x, b.y, b.width, b.height);
                    effectiveRadius = 0; // Geometry already accounts for dimensions
                } else {
                    // Subtract each player's endpoint to sweep both objects over the same interval.
                    distToCore = distancePointToSegment(0, 0,
                        b.prevX - this.player.prevX, b.prevY - this.player.prevY,
                        b.x - px, b.y - py);
                }

                const coreHitThreshold = coreR + effectiveRadius;
                const grazeHitThreshold = grazeR + effectiveRadius;

                // Check Inner Core Hitbox (Damage or Heal)
                if (distToCore <= coreHitThreshold) {
                    const color = String(b.color || 'white').toLowerCase();

                    if (color === 'green') {
                        // Green: heals +3 HP on core contact
                        this.handleHeal(b);
                    } else if (color === 'cyan' || color === 'blue') {
                        // Cyan: damages only if soul is moving (||v|| >= 0.1); harmless if stationary
                        if (isMoving) {
                            this.handleDamage(b);
                        } else if (!b.grazed) {
                            // Safe passage triggers graze bonus!
                            this.handleGraze(b, px, py);
                        }
                    } else if (color === 'orange') {
                        // Orange: damages only if soul is stationary (||v|| < 0.1); harmless if moving
                        if (!isMoving) {
                            this.handleDamage(b);
                        } else if (!b.grazed) {
                            // Moving passage triggers graze bonus!
                            this.handleGraze(b, px, py);
                        }
                    } else {
                        // White / Default: harmful on contact
                        this.handleDamage(b);
                    }
                }
                // Check Outer Graze Sensor (Debounced by unique bullet ID)
                else if (distToCore <= grazeHitThreshold && !b.grazed) {
                    this.handleGraze(b, px, py);
                }
            }

            // Clean up expired or out-of-bounds projectiles
            const margin = 120;
            this.bullets = this.bullets.filter(b => {
                if (b.dead) return false;
                // Cull bullets that drifted far off screen
                if (b.x < this.box.x - margin || b.x > this.box.x + this.box.width + margin ||
                    b.y < this.box.y - margin || b.y > this.box.y + this.box.height + margin) {
                    return false;
                }
                return true;
            });
        }

        /**
         * Graze Handler: awards +2.5% DP (capped at 100%), emits white spark particles, plays chime.
         * @param {object} bullet
         * @param {number} px
         * @param {number} py
         */
        handleGraze(bullet, px, py) {
            bullet.grazed = true;
            this.stats.grazeCount++;

            // +2.5% Determination Points (DP)
            this.dp = Math.min(100, Math.round((this.dp + 2.5) * 10) / 10);

            // Synthesized high-frequency upward chime (880Hz -> 1760Hz)
            playAudio('graze');

            // Emit burst of white spark particles
            this.emitGrazeParticles(px, py, bullet);

            if (typeof this.onGraze === 'function') {
                this.onGraze(bullet, this.dp);
            }
        }

        /**
         * Emits 8 white spark particles around graze contact point.
         * @param {number} px
         * @param {number} py
         * @param {object} bullet
         */
        emitGrazeParticles(px, py, bullet) {
            const count = 8;
            const midX = (px + bullet.x) / 2;
            const midY = (py + bullet.y) / 2;

            for (let i = 0; i < count; i++) {
                const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
                const speed = 1.6 + Math.random() * 2.2;
                this.particles.push({
                    type: 'spark',
                    x: midX,
                    y: midY,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    color: '#ffffff',
                    life: 14,
                    maxLife: 14,
                    size: 2.5
                });
            }

            // Spawn floating "+GRAZE" or combo milestone badge
            const countSoFar = this.stats.grazeCount;
            const isMilestone = (countSoFar % 5 === 0);
            this.particles.push({
                type: 'text',
                text: isMilestone ? `GRAZE x${countSoFar}!` : '+GRAZE',
                font: isMilestone ? 'bold 11px monospace' : '9px monospace',
                color: isMilestone ? '#ffff00' : '#00ffff',
                x: midX,
                y: midY - 6,
                vx: (Math.random() - 0.5) * 0.6,
                vy: -1.2,
                life: isMilestone ? 28 : 18,
                maxLife: isMilestone ? 28 : 18
            });
        }

        /**
         * Damage Handler: applies DEFEND reduction, triggers hit-stop, screen shake, and i-frames.
         * @param {object} bullet
         */
        handleDamage(bullet) {
            if (this.iframeTimer > 0) {
                return; // Invulnerable during blinking frames
            }

            const baseDamage = bullet.damage !== undefined ? bullet.damage : 3;
            const assistedDamage = Math.ceil(baseDamage * this.damageMultiplier);
            // DEFEND cuts incoming damage by 50%
            const dmg = this.defending ? Math.max(1, Math.ceil(assistedDamage * 0.5)) : assistedDamage;

            this.hp = Math.max(0, this.hp - dmg);
            this.stats.hitsTaken++;
            this.stats.damageTaken += dmg;

            // Invulnerability frames: 1.2s = 72 frames at 60fps
            this.iframeTimer = 72;

            // Hit-Stop: 4 frames on critical, 3 frames on normal damage
            const isCritical = (this.hp <= 5 || dmg >= 8);
            this.hitStopFrames = isCritical ? 4 : 3;

            // Directional screen shake away from bullet impact
            const angle = Math.atan2(this.player.y - bullet.y, this.player.x - bullet.x);
            const shakeAmp = isCritical ? 12 : 8;
            this.triggerScreenShake(shakeAmp, 6.0, angle);

            // Screen flash
            this.flashAlpha = 0.35;

            // Play impact hit sound
            playAudio('hit');

            // Emit red hurt sparks
            for (let i = 0; i < 6; i++) {
                const pAngle = Math.random() * Math.PI * 2;
                const pSpeed = 2.0 + Math.random() * 2.5;
                this.particles.push({
                    type: 'spark',
                    x: this.player.x,
                    y: this.player.y,
                    vx: Math.cos(pAngle) * pSpeed,
                    vy: Math.sin(pAngle) * pSpeed,
                    color: '#ff3333',
                    life: 16,
                    maxLife: 16,
                    size: 3
                });
            }

            bullet.grazed = true;
            if (!bullet.persistent) {
                bullet.dead = true;
            }

            if (typeof this.onDamage === 'function') {
                this.onDamage(dmg, this.hp, isCritical, bullet);
            }
        }

        /**
         * Heal Handler: restores +3 HP on green projectile contact.
         * @param {object} bullet
         */
        handleHeal(bullet) {
            const healAmount = bullet.healAmount !== undefined ? bullet.healAmount : 3;
            const prevHp = this.hp;
            this.hp = Math.min(this.maxHp, this.hp + healAmount);
            const gained = this.hp - prevHp;
            this.stats.hpHealed += gained;

            // Harmonious ascending arpeggio chime
            playAudio('heal');

            // Emit 8 green sparkling aura particles
            for (let i = 0; i < 8; i++) {
                const pAngle = Math.random() * Math.PI * 2;
                const pSpeed = 1.2 + Math.random() * 2.0;
                this.particles.push({
                    type: 'spark',
                    x: this.player.x,
                    y: this.player.y,
                    vx: Math.cos(pAngle) * pSpeed,
                    vy: Math.sin(pAngle) * pSpeed - 1.0, // Gentle upward rise
                    color: '#00ff66',
                    life: 18,
                    maxLife: 18,
                    size: 3
                });
            }

            bullet.grazed = true;
            bullet.dead = true;

            if (typeof this.onHeal === 'function') {
                this.onHeal(gained, this.hp, bullet);
            }
        }

        /**
         * Update particle positions and fade lifetimes.
         */
        updateParticles() {
            for (let i = 0; i < this.particles.length; i++) {
                const p = this.particles[i];
                p.x += p.vx;
                p.y += p.vy;
                p.life--;
            }
            this.particles = this.particles.filter(p => p.life > 0);
        }

        /**
         * Register a custom attack pattern.
         * @param {string} name
         * @param {Function} handler
         */
        registerPattern(name, handler) {
            this.customPatterns[String(name).toLowerCase()] = handler;
        }

        /**
         * Spawns an attack pattern by name.
         * Supported: 'pattern_hopkins', 'pattern_phantasma', 'pattern_ignis_flame', 'pattern_ignis_gravity'.
         * @param {string} patternName
         * @param {number} [difficulty=1]
         */
        spawnPattern(patternName, difficulty = 1) {
            const key = String(patternName || '').toLowerCase();
            this.clearBullets();
            this.clearParticles();

            this.currentPattern = key;
            this.patternDifficulty = Math.max(0.5, difficulty);
            this.patternTimer = 0;
            this.patternTick = 0;
            this.patternCustomState = {};

            // Setup per-pattern defaults
            if (key.includes('ignis_overdrive') || key.includes('overdrive') || key.includes('danmaku_trial')) {
                this.setSoulMode('red');
                this.patternDuration = 8.0;
                this.morphBox(150, 205, 340, 185, 0.4);
                this.patternCustomState = { spiralAngle1: 0, spiralAngle2: Math.PI, novaAngle: 0 };
            } else if (key.includes('danmaku_spiral') || (key.includes('spiral') && !key.includes('ignis_flame'))) {
                this.setSoulMode('red');
                this.patternDuration = 6.0;
                this.morphBox(160, 205, 320, 185, 0.35);
                this.patternCustomState = { spiralAngle: 0 };
            } else if (key.includes('danmaku_nova') || key.includes('nova')) {
                this.setSoulMode('red');
                this.patternDuration = 6.0;
                this.morphBox(160, 205, 320, 185, 0.35);
                this.patternCustomState = { gapAngle: 0 };
            } else if (key.includes('danmaku_needles') || key.includes('needles')) {
                this.setSoulMode('red');
                this.patternDuration = 5.5;
                this.morphBox(170, 210, 300, 180, 0.35);
                this.patternCustomState = {};
            } else if (key.includes('hopkins')) {
                this.setSoulMode('red');
                this.patternDuration = 5.5;
                this.morphBox(210, 250, 220, 140, 0.3);
            } else if (key.includes('phantasma')) {
                this.setSoulMode('red');
                this.patternDuration = 5.5;
                this.morphBox(200, 240, 240, 150, 0.3);
            } else if (key.includes('ignis_gravity') || key.includes('gravity')) {
                this.setSoulMode('blue');
                this.patternDuration = 5.5;
                this.morphBox(190, 260, 260, 130, 0.3);
                // Drop blue soul to bottom of arena
                this.player.x = 240;
                this.player.y = 260 + 130 - 4 - 8;
                this.player.prevX = this.player.x;
                this.player.prevY = this.player.y;
                this.player.isGrounded = true;
                this.patternCustomState = {
                    nextSpawnTick: 26 + Math.floor(Math.random() * 10),
                    queue: [],
                    lastType: null,
                    healSpawned: false,
                    nextCinderTick: 38 + Math.floor(Math.random() * 25)
                };
            } else if (key.includes('ignis_flame') || key.includes('flame') || key.includes('ignis')) {
                this.setSoulMode('red');
                this.patternDuration = 5.0;
                this.morphBox(200, 240, 240, 160, 0.3);
                this.patternCustomState.spiralAngle = 0;
            } else if (this.customPatterns[key]) {
                this.patternDuration = 5.0;
            } else {
                // Fallback default pattern
                this.setSoulMode('red');
                this.patternDuration = 5.0;
            }
        }

        /**
         * Update current attack pattern timeline and spawn projectile waves.
         * @param {number} dt
         */
        updatePattern(dt) {
            if (!this.currentPattern) return;

            this.patternTimer += dt;
            this.patternTick++;

            const key = this.currentPattern;
            const diff = this.patternDifficulty;
            const tick = this.patternTick;

            if (key.includes('ignis_overdrive') || key.includes('overdrive') || key.includes('danmaku_trial')) {
                this.updatePatternIgnisOverdrive(tick, diff);
            } else if (key.includes('danmaku_spiral') || (key.includes('spiral') && !key.includes('ignis_flame'))) {
                this.updatePatternDanmakuSpiral(tick, diff);
            } else if (key.includes('danmaku_nova') || key.includes('nova')) {
                this.updatePatternDanmakuNova(tick, diff);
            } else if (key.includes('danmaku_needles') || key.includes('needles')) {
                this.updatePatternDanmakuNeedles(tick, diff);
            } else if (key.includes('hopkins')) {
                this.updatePatternHopkins(tick, diff);
            } else if (key.includes('phantasma')) {
                this.updatePatternPhantasma(tick, diff);
            } else if (key.includes('ignis_gravity') || key.includes('gravity')) {
                this.updatePatternIgnisGravity(tick, diff);
            } else if (key.includes('ignis_flame') || key.includes('flame') || key.includes('ignis')) {
                this.updatePatternIgnisFlame(tick, diff);
            } else if (this.customPatterns[key]) {
                this.customPatterns[key](this, tick, diff, dt);
            }

            // Check if pattern has run its full course
            if (this.patternTimer >= this.patternDuration) {
                const finished = this.currentPattern;
                this.currentPattern = null;
                if (typeof this.onPatternComplete === 'function') {
                    this.onPatternComplete(finished);
                }
            }
        }

        /**
         * Pattern Hopkins: Bouncing flies & jumping orbs.
         * @param {number} tick
         * @param {number} diff
         */
        updatePatternHopkins(tick, diff) {
            const box = this.box;

            // 1. Spawning bouncing flies (erratic flutter)
            if (tick === 20 || tick === 90 || tick === 160 || tick === 230) {
                const spawnLeft = (tick % 40 === 20);
                this.spawnBullet({
                    type: 'fly',
                    color: 'white',
                    x: spawnLeft ? (box.x + 10) : (box.x + box.width - 10),
                    y: box.y + 25 + Math.random() * (box.height - 50),
                    vx: (spawnLeft ? 2.2 : -2.2) * diff,
                    vy: 0,
                    radius: 3.5,
                    damage: 3,
                    data: { phase: Math.random() * Math.PI, baseY: box.y + 40 },
                    updateFn: (b) => {
                        b.x += b.vx;
                        b.data.phase += 0.12;
                        b.y += Math.sin(b.data.phase) * 1.8;
                        // Bounce off left/right walls
                        if (b.x <= box.x + 8 || b.x >= box.x + box.width - 8) {
                            b.vx = -b.vx;
                        }
                    }
                });
            }

            // 2. Jumping orbs (bounce off floor with gravity)
            if (tick === 40 || tick === 110 || tick === 180 || tick === 250) {
                const spawnX = box.x + 30 + Math.random() * (box.width - 60);
                this.spawnBullet({
                    type: 'circle',
                    color: 'white',
                    x: spawnX,
                    y: box.y + 15,
                    vx: ((Math.random() - 0.5) * 2.8) * diff,
                    vy: 1.0,
                    radius: 5,
                    damage: 3,
                    updateFn: (b) => {
                        b.vy += 0.24; // Gravity
                        b.x += b.vx;
                        b.y += b.vy;
                        // Bounce off box floor
                        const floor = box.y + box.height - box.borderWidth - b.radius;
                        if (b.y >= floor) {
                            b.y = floor;
                            b.vy = -(4.2 + Math.random() * 1.5) * diff;
                        }
                        // Bounce off walls
                        if (b.x <= box.x + box.borderWidth + b.radius ||
                            b.x >= box.x + box.width - box.borderWidth - b.radius) {
                            b.vx = -b.vx;
                        }
                    }
                });
            }

            // 3. One green healing orb at midpoint
            if (tick === 140) {
                this.spawnBullet({
                    type: 'circle',
                    color: 'green',
                    x: box.x + box.width / 2,
                    y: box.y + 10,
                    vx: 0,
                    vy: 1.0,
                    radius: 5,
                    healAmount: 3
                });
            }
        }

        /**
         * Pattern Phantasma: Weeping rain tears undulating with sine waves.
         * @param {number} tick
         * @param {number} diff
         */
        updatePatternPhantasma(tick, diff) {
            const box = this.box;
            const spawnInterval = Math.max(7, Math.floor(13 / diff));

            if (tick % spawnInterval === 0 && tick < 300) {
                const spawnX = box.x + 16 + Math.random() * (box.width - 32);
                // 25% chance for cyan tear (safe if standing still!)
                const isCyan = (Math.random() < 0.25);

                this.spawnBullet({
                    type: 'tear',
                    color: isCyan ? 'cyan' : 'white',
                    x: spawnX,
                    y: box.y + 5,
                    vx: 0,
                    vy: (2.2 + Math.random() * 0.8) * diff,
                    radius: 4,
                    damage: 3,
                    data: {
                        baseX: spawnX,
                        phase: Math.random() * Math.PI * 2,
                        amp: 14 + Math.random() * 12
                    },
                    updateFn: (b) => {
                        b.y += b.vy;
                        b.data.phase += 0.08;
                        b.x = b.data.baseX + Math.sin(b.data.phase) * b.data.amp;
                    }
                });
            }

            // Gentle green healing tear at tick 150
            if (tick === 150) {
                this.spawnBullet({
                    type: 'tear',
                    color: 'green',
                    x: box.x + box.width / 2,
                    y: box.y + 6,
                    vx: 0,
                    vy: 1.2,
                    radius: 4.5,
                    healAmount: 3
                });
            }
        }

        /**
         * Pattern Ignis Flame: Fierce 4-arm volcanic vortex + cascading meteor rain + sweeping beams.
         * @param {number} tick
         * @param {number} diff
         */
        updatePatternIgnisFlame(tick, diff) {
            const box = this.box;
            const cx = box.x + box.width / 2;
            const cy = box.y + 35;

            // 1. Blazing 4-Arm Spiral vortex every 7 ticks with speed surging
            if (tick % 7 === 0 && tick < 330) {
                const angleStep = 0.22 + Math.sin(tick * 0.05) * 0.06;
                this.patternCustomState.spiralAngle = (this.patternCustomState.spiralAngle || 0) + angleStep;
                const arms = 4;
                for (let k = 0; k < arms; k++) {
                    const angle = this.patternCustomState.spiralAngle + (Math.PI * 2 * k) / arms;
                    const speed = (2.2 + 0.3 * Math.sin(tick * 0.1)) * diff;
                    const isOrange = (k % 2 === 0);
                    this.spawnBullet({
                        type: 'circle',
                        color: isOrange ? 'orange' : 'white',
                        x: cx,
                        y: cy,
                        vx: Math.cos(angle) * speed,
                        vy: Math.sin(angle) * speed,
                        radius: 3.8,
                        damage: 2
                    });
                }
            }

            // 2. Cascading Volcanic Meteor Rain from the ceiling (every 16 ticks)
            if (tick >= 20 && tick < 310 && tick % 16 === 0) {
                const dropX = box.x + 18 + ((tick * 43) % (box.width - 36));
                this.spawnBullet({
                    type: 'circle',
                    color: (tick % 32 === 0) ? 'orange' : 'white',
                    x: dropX,
                    y: box.y + 6,
                    vx: Math.sin(tick * 0.4) * 0.9,
                    vy: (2.3 + Math.random() * 0.7) * diff,
                    radius: 3.5,
                    damage: 2
                });
            }

            // 3. Sweeping Cyan Beam (ticks 90 - 180): Stand still to survive!
            if (tick === 80) {
                // Pre-firing telegraph warning shake
                this.triggerScreenShake(2.5, 4.0, 0);
            }
            if (tick === 90) {
                this.triggerScreenShake(4.0, 5.0, 0);
                this.spawnBullet({
                    type: 'beam',
                    color: 'cyan',
                    x: box.x + 4,
                    y: box.y + 4,
                    width: 24,
                    height: box.height - 8,
                    vx: 2.3 * diff,
                    vy: 0,
                    damage: 3,
                    persistent: true,
                    updateFn: (b) => {
                        b.x += b.vx;
                        if (b.x > box.x + box.width - b.width - 4) {
                            b.dead = true;
                        }
                    }
                });
            }

            // 4. Sweeping Orange Beam (ticks 210 - 300): Keep moving to survive!
            if (tick === 200) {
                // Pre-firing telegraph warning shake
                this.triggerScreenShake(2.5, 4.0, Math.PI);
            }
            if (tick === 210) {
                this.triggerScreenShake(4.0, 5.0, Math.PI);
                this.spawnBullet({
                    type: 'beam',
                    color: 'orange',
                    x: box.x + box.width - 28,
                    y: box.y + 4,
                    width: 24,
                    height: box.height - 8,
                    vx: -2.3 * diff,
                    vy: 0,
                    damage: 3,
                    persistent: true,
                    updateFn: (b) => {
                        b.x += b.vx;
                        if (b.x < box.x + 4) {
                            b.dead = true;
                        }
                    }
                });
            }

            // 5. Climax Volcanic Flame Burst at tick 290
            if (tick === 290) {
                this.triggerScreenShake(3.0, 5.0, 0);
                const burstArms = 10;
                for (let b = 0; b < burstArms; b++) {
                    const bAngle = (Math.PI * 2 * b) / burstArms;
                    this.spawnBullet({
                        type: 'circle',
                        color: (b % 2 === 0) ? 'orange' : 'white',
                        x: cx,
                        y: cy,
                        vx: Math.cos(bAngle) * 2.2 * diff,
                        vy: Math.sin(bAngle) * 2.2 * diff,
                        radius: 3.5,
                        damage: 2
                    });
                }
            }

            // 6. Mid-turn healing green ember at tick 145
            if (tick === 145) {
                this.spawnBullet({
                    type: 'circle',
                    color: 'green',
                    x: cx,
                    y: box.y + 8,
                    vx: 0,
                    vy: 1.4,
                    radius: 4.5,
                    healAmount: 3
                });
            }
        }

        /**
         * Pattern Ignis Gravity: Blue Soul mode with procedural, randomized volcanic floor hurdles,
         * overhead embers, dynamic flame pillars, and jumping hurdles.
         * Generates randomized obstacle timings, heights, and speeds instead of fixed scripted patterns.
         * @param {number} tick
         * @param {number} diff
         */
        updatePatternIgnisGravity(tick, diff) {
            const box = this.box;
            const floorY = box.y + box.height - box.borderWidth;

            if (!this.patternCustomState) {
                this.patternCustomState = {};
            }
            const state = this.patternCustomState;

            // Ensure procedural parameters are initialized
            if (state.nextSpawnTick === undefined) {
                state.nextSpawnTick = 26 + Math.floor(Math.random() * 10);
                state.queue = [];
                state.lastType = null;
                state.healSpawned = false;
                state.nextCinderTick = 38 + Math.floor(Math.random() * 25);
            }

            // 1. Process queued sub-spawns (e.g. second hurdle in double hop, trailing cinder)
            if (state.queue && state.queue.length > 0) {
                for (let i = state.queue.length - 1; i >= 0; i--) {
                    const item = state.queue[i];
                    if (tick >= item.tick) {
                        item.spawn(this, box, floorY, diff);
                        state.queue.splice(i, 1);
                    }
                }
            }

            const maxPatternTicks = Math.floor(this.patternDuration * 60);

            // 2. Ambient falling embers from ceiling (randomized horizontal positioning & timing)
            if (tick >= state.nextCinderTick && tick < maxPatternTicks - 35) {
                const dropX = box.x + 18 + Math.random() * (box.width - 36);
                this.spawnBullet({
                    type: 'circle',
                    color: (Math.random() < 0.35) ? 'orange' : 'white',
                    x: dropX,
                    y: box.y + 6,
                    vx: (Math.random() - 0.5) * 0.8,
                    vy: (1.8 + Math.random() * 0.8) * diff,
                    radius: 3.5,
                    damage: 2
                });
                state.nextCinderTick = tick + 42 + Math.floor(Math.random() * 38);
            }

            // 3. Mid-turn green healing ember opportunity (randomized window between tick 115 and 150)
            if (!state.healSpawned && tick >= 115 + Math.floor(Math.random() * 30) && tick < maxPatternTicks - 60) {
                state.healSpawned = true;
                this.spawnBullet({
                    type: 'circle',
                    color: 'green',
                    x: box.x + 30 + Math.random() * (box.width - 60),
                    y: box.y + 8,
                    vx: 0,
                    vy: 1.4,
                    radius: 4.5,
                    healAmount: 3
                });
            }

            // 4. Procedural Primary Obstacle Spawning (stop scheduling new waves 65 ticks before pattern ends)
            if (tick >= state.nextSpawnTick && tick < maxPatternTicks - 65) {
                const archetypes = ['hurdle', 'high_pillar', 'double_hop', 'cinder_hurdle', 'cyan_hurdle_overhead']
                    .filter(t => t !== state.lastType);
                const chosen = archetypes[Math.floor(Math.random() * archetypes.length)];
                state.lastType = chosen;

                let intervalTicks = 50;

                switch (chosen) {
                    case 'hurdle': {
                        // Standard floor hurdle with randomized dimensions and rolling velocity
                        const h = 18 + Math.floor(Math.random() * 12); // 18 - 29px
                        const w = 13 + Math.floor(Math.random() * 5);  // 13 - 17px
                        const speed = (3.0 + Math.random() * 0.5) * diff;
                        this.spawnBullet({
                            type: 'obstacle',
                            color: 'white',
                            x: box.x + box.width + 10,
                            y: floorY - h,
                            width: w,
                            height: h,
                            vx: -speed,
                            vy: 0,
                            damage: 2,
                            persistent: true
                        });
                        intervalTicks = 45 + Math.floor(Math.random() * 15);
                        break;
                    }

                    case 'high_pillar': {
                        // Monumental volcanic pillar requiring full high jump + warning shake
                        this.triggerScreenShake(2.0, 3.5, Math.PI);
                        const h = 38 + Math.floor(Math.random() * 6); // 38 - 43px (jump impulse -7.2 reaches ~61px)
                        const w = 16 + Math.floor(Math.random() * 5); // 16 - 20px
                        const speed = (2.9 + Math.random() * 0.4) * diff;
                        this.spawnBullet({
                            type: 'obstacle',
                            color: 'white',
                            x: box.x + box.width + 10,
                            y: floorY - h,
                            width: w,
                            height: h,
                            vx: -speed,
                            vy: 0,
                            damage: 3,
                            persistent: true
                        });
                        intervalTicks = 62 + Math.floor(Math.random() * 16); // Generous recovery time after high jump
                        break;
                    }

                    case 'double_hop': {
                        // Rhythm double hurdle (two low hurdles spaced closely)
                        const h1 = 16 + Math.floor(Math.random() * 4); // 16 - 19px
                        const h2 = 16 + Math.floor(Math.random() * 4);
                        const w = 13 + Math.floor(Math.random() * 4);
                        const speed = (3.2 + Math.random() * 0.3) * diff;
                        const gapTicks = 22 + Math.floor(Math.random() * 5); // 22 - 26 ticks

                        // Spawn first hurdle
                        this.spawnBullet({
                            type: 'obstacle',
                            color: 'white',
                            x: box.x + box.width + 10,
                            y: floorY - h1,
                            width: w,
                            height: h1,
                            vx: -speed,
                            vy: 0,
                            damage: 2,
                            persistent: true
                        });

                        // Queue second hurdle
                        state.queue.push({
                            tick: tick + gapTicks,
                            spawn: (eng, b, fY, d) => {
                                eng.spawnBullet({
                                    type: 'obstacle',
                                    color: 'white',
                                    x: b.x + b.width + 10,
                                    y: fY - h2,
                                    width: w,
                                    height: h2,
                                    vx: -speed,
                                    vy: 0,
                                    damage: 2,
                                    persistent: true
                                });
                            }
                        });

                        intervalTicks = 66 + Math.floor(Math.random() * 16);
                        break;
                    }

                    case 'cinder_hurdle': {
                        // Floor hurdle accompanied by an overhead falling ember
                        const h = 18 + Math.floor(Math.random() * 6); // 18 - 23px
                        const speed = (3.0 + Math.random() * 0.4) * diff;
                        this.spawnBullet({
                            type: 'obstacle',
                            color: 'white',
                            x: box.x + box.width + 10,
                            y: floorY - h,
                            width: 15,
                            height: h,
                            vx: -speed,
                            vy: 0,
                            damage: 2,
                            persistent: true
                        });

                        // Queue falling cinder right over the hurdle approach corridor
                        const cinderDelay = 12 + Math.floor(Math.random() * 8);
                        state.queue.push({
                            tick: tick + cinderDelay,
                            spawn: (eng, b, fY, d) => {
                                const dropX = b.x + b.width * (0.38 + Math.random() * 0.28);
                                eng.spawnBullet({
                                    type: 'circle',
                                    color: 'orange',
                                    x: dropX,
                                    y: b.y + 8,
                                    vx: 0,
                                    vy: (1.9 + Math.random() * 0.4) * d,
                                    radius: 4,
                                    damage: 2
                                });
                            }
                        });

                        intervalTicks = 52 + Math.floor(Math.random() * 14);
                        break;
                    }

                    case 'cyan_hurdle_overhead': {
                        // Cyan floor obstacle (safe standing still) + overhead orange fireball (safe moving / stay low)
                        const h = 18 + Math.floor(Math.random() * 4); // 18 - 21px
                        const speed = (2.9 + Math.random() * 0.3) * diff;
                        this.spawnBullet({
                            type: 'obstacle',
                            color: 'cyan',
                            x: box.x + box.width + 10,
                            y: floorY - h,
                            width: 17,
                            height: h,
                            vx: -speed,
                            vy: 0,
                            damage: 3,
                            persistent: true
                        });

                        // Overhead fireball
                        const fireballOffset = 36 + Math.floor(Math.random() * 20);
                        this.spawnBullet({
                            type: 'circle',
                            color: 'orange',
                            x: box.x + box.width + fireballOffset,
                            y: floorY - 54,
                            vx: -speed,
                            vy: 0,
                            radius: 5.5,
                            damage: 3
                        });

                        intervalTicks = 56 + Math.floor(Math.random() * 14);
                        break;
                    }
                }

                // Scale interval by difficulty (higher diff = slightly faster succession)
                const clampedDiff = Math.max(0.8, Math.min(1.3, diff));
                state.nextSpawnTick = tick + Math.floor(intervalTicks / clampedDiff);
            }
        }

        /**
         * Pattern Danmaku Spiral: 6-arm rotating vortex with high-density projectile emission.
         * Spawns 6 bullets every 6 ticks (~60 bullets/sec), creating a dense rotating storm.
         * @param {number} tick
         * @param {number} diff
         */
        updatePatternDanmakuSpiral(tick, diff) {
            const box = this.box;
            const cx = box.x + box.width / 2;
            const cy = box.y + box.height / 2 - 30;

            if (tick % 6 === 0 && tick < 340) {
                const arms = 6;
                this.patternCustomState.spiralAngle = (this.patternCustomState.spiralAngle || 0) + 0.14;
                const baseAngle = this.patternCustomState.spiralAngle;

                for (let k = 0; k < arms; k++) {
                    const angle = baseAngle + (Math.PI * 2 * k) / arms;
                    const speed = (2.2 + 0.3 * Math.sin(tick * 0.05)) * diff;
                    const isCyan = (k % 2 === 0);

                    this.spawnBullet({
                        type: 'circle',
                        color: isCyan ? 'cyan' : 'white',
                        x: cx + Math.cos(angle) * 12,
                        y: cy + Math.sin(angle) * 12,
                        vx: Math.cos(angle) * speed,
                        vy: Math.sin(angle) * speed,
                        radius: 3.5,
                        damage: 2
                    });
                }
            }
        }

        /**
         * Pattern Danmaku Nova: Expanding floral concentric rings with a rotating escape gap.
         * Each ring contains 20 positions with a 3-bullet gap opening that rotates each wave,
         * testing player positioning and threading the needle through dense patterns.
         * @param {number} tick
         * @param {number} diff
         */
        updatePatternDanmakuNova(tick, diff) {
            const box = this.box;
            const cx = box.x + box.width / 2;
            const cy = box.y + 40;
            const interval = Math.max(20, Math.floor(26 / diff));

            if (tick % interval === 0 && tick < 320) {
                const totalBullets = 20;
                this.patternCustomState.gapAngle = (this.patternCustomState.gapAngle || 0) + 0.42;
                const gapCenter = this.patternCustomState.gapAngle;
                const gapWidth = (Math.PI * 2 / totalBullets) * 2.2; // ~2-3 bullet wide gap

                const ringIndex = Math.floor(tick / interval);
                const ringColor = (ringIndex % 3 === 0) ? 'cyan' : ((ringIndex % 3 === 1) ? 'orange' : 'white');

                for (let i = 0; i < totalBullets; i++) {
                    const angle = (Math.PI * 2 * i) / totalBullets;
                    // Calculate angular difference to gapCenter
                    let diffAngle = Math.abs(angle - (gapCenter % (Math.PI * 2)));
                    if (diffAngle > Math.PI) diffAngle = Math.PI * 2 - diffAngle;

                    // Omit bullets in the gap
                    if (diffAngle < gapWidth) continue;

                    const speed = 2.0 * diff;
                    this.spawnBullet({
                        type: 'circle',
                        color: ringColor,
                        x: cx + Math.cos(angle) * 14,
                        y: cy + Math.sin(angle) * 14,
                        vx: Math.cos(angle) * speed,
                        vy: Math.sin(angle) * speed,
                        radius: 3.5,
                        damage: 2
                    });
                }
            }
        }

        /**
         * Pattern Danmaku Needles: High-speed micro-needles (6.8 - 8.8 px/frame) aimed at Soul.
         * Demonstrates and empirically proves Continuous Collision Detection (CCD):
         * without swept-ray CCD, projectiles moving at ~7-9 px/frame skip clean over a 3px core hitbox.
         * With CCD, distancePointToSegment reliably intercepts fast needles mid-flight.
         * @param {number} tick
         * @param {number} diff
         */
        updatePatternDanmakuNeedles(tick, diff) {
            const box = this.box;
            const px = this.player.x;
            const py = this.player.y;
            const cx = box.x + box.width / 2;
            const cy = box.y + 30;

            // Spurt of 3-5 high-speed needles every 18 ticks aimed at player
            if (tick % 18 === 0 && tick < 310) {
                const aimAngle = Math.atan2(py - cy, px - cx);
                const count = 5;
                const spread = 0.22; // Fan spread in radians

                for (let i = 0; i < count; i++) {
                    const offsetAngle = aimAngle + (i - (count - 1) / 2) * spread;
                    const speed = (6.8 + Math.random() * 2.0) * diff; // 6.8 to 8.8 px/frame (tuned for fair reaction)

                    this.spawnBullet({
                        type: 'needle',
                        color: (i % 2 === 0) ? 'white' : 'cyan',
                        x: cx,
                        y: cy,
                        vx: Math.cos(offsetAngle) * speed,
                        vy: Math.sin(offsetAngle) * speed,
                        radius: 2.5,
                        length: 12,
                        damage: 3
                    });
                }
            }

            // Supporting slow floating orbs to force precision navigation under high-speed fire
            if (tick % 40 === 0 && tick < 300) {
                const orbX = box.x + 20 + Math.random() * (box.width - 40);
                this.spawnBullet({
                    type: 'circle',
                    color: 'orange',
                    x: orbX,
                    y: box.y + 10,
                    vx: (Math.random() - 0.5) * 0.8,
                    vy: 1.2 * diff,
                    radius: 5,
                    damage: 2
                });
            }
        }

        /**
         * Pattern Ignis Overdrive: Ultimate Danmaku Spellcard.
         * Orchestrates dual opposing spirals (clockwise flame + counter-clockwise cyan),
         * periodic nova burst rings, and aimed high-speed needle fans.
         * Generates and maintains 100 to 180+ simultaneous active projectiles at 60 FPS.
         * @param {number} tick
         * @param {number} diff
         */
        updatePatternIgnisOverdrive(tick, diff) {
            const box = this.box;
            const leftOrbX = box.x + box.width * 0.28;
            const rightOrbX = box.x + box.width * 0.72;
            const orbY = box.y + 35;
            const state = this.patternCustomState;

            // 1. Dual counter-rotating 4-arm spirals every 7 ticks
            if (tick % 7 === 0 && tick < 460) {
                state.spiralAngle1 = (state.spiralAngle1 || 0) + 0.18;
                state.spiralAngle2 = (state.spiralAngle2 || 0) - 0.18;
                const arms = 4;

                // Left Orb: Clockwise Flame (Orange / White)
                for (let k = 0; k < arms; k++) {
                    const angle = state.spiralAngle1 + (Math.PI * 2 * k) / arms;
                    const speed = 2.4 * diff;
                    this.spawnBullet({
                        type: 'circle',
                        color: (k % 2 === 0) ? 'orange' : 'white',
                        x: leftOrbX,
                        y: orbY,
                        vx: Math.cos(angle) * speed,
                        vy: Math.sin(angle) * speed,
                        radius: 3.2,
                        damage: 2
                    });
                }

                // Right Orb: Counter-Clockwise Soul Fire (Cyan / White)
                for (let k = 0; k < arms; k++) {
                    const angle = state.spiralAngle2 + (Math.PI * 2 * k) / arms;
                    const speed = 2.4 * diff;
                    this.spawnBullet({
                        type: 'circle',
                        color: (k % 2 === 0) ? 'cyan' : 'white',
                        x: rightOrbX,
                        y: orbY,
                        vx: Math.cos(angle) * speed,
                        vy: Math.sin(angle) * speed,
                        radius: 3.2,
                        damage: 2
                    });
                }
            }

            // 2. Center Nova Burst every 36 ticks
            if (tick % 36 === 0 && tick < 440) {
                const centerCx = box.x + box.width / 2;
                const novaCount = 16;
                state.novaAngle = (state.novaAngle || 0) + 0.35;

                for (let i = 0; i < novaCount; i++) {
                    const angle = state.novaAngle + (Math.PI * 2 * i) / novaCount;
                    const speed = 2.0 * diff;
                    this.spawnBullet({
                        type: 'circle',
                        color: 'white',
                        x: centerCx,
                        y: orbY + 10,
                        vx: Math.cos(angle) * speed,
                        vy: Math.sin(angle) * speed,
                        radius: 3.0,
                        damage: 2
                    });
                }
            }

            // 3. High-Speed Aimed Needles every 28 ticks (proves CCD in the thick of danmaku)
            if (tick % 28 === 0 && tick < 420) {
                const px = this.player.x;
                const py = this.player.y;
                const centerCx = box.x + box.width / 2;
                const aimAngle = Math.atan2(py - orbY, px - centerCx);

                // 3-needle aimed spread
                for (let j = -1; j <= 1; j++) {
                    const needleAngle = aimAngle + j * 0.18;
                    const needleSpeed = (7.0 + Math.random() * 1.8) * diff; // 7.0 - 8.8 px/frame (tuned for fair reaction)
                    this.spawnBullet({
                        type: 'needle',
                        color: 'white',
                        x: centerCx,
                        y: orbY,
                        vx: Math.cos(needleAngle) * needleSpeed,
                        vy: Math.sin(needleAngle) * needleSpeed,
                        radius: 2.2,
                        length: 11,
                        damage: 3
                    });
                }
            }

            // 4. Occasional healing green bullet at tick 120 and tick 260
            if (tick === 120 || tick === 260) {
                this.spawnBullet({
                    type: 'circle',
                    color: 'green',
                    x: box.x + box.width / 2,
                    y: box.y + 10,
                    vx: 0,
                    vy: 1.2,
                    radius: 4.5,
                    healAmount: 4
                });
            }
        }

        /**
         * Render the battle arena, interpolated projectiles, particles, and Soul.
         * @param {CanvasRenderingContext2D} ctx
         */
        render(ctx) {
            if (!ctx) return;

            ctx.save();

            // Apply directional decaying screen shake displacement
            const shake = this.getShakeOffset();
            if (shake.x !== 0 || shake.y !== 0) {
                ctx.translate(Math.round(shake.x), Math.round(shake.y));
            }

            const bx = this.box.x;
            const by = this.box.y;
            const bw = this.box.width;
            const bh = this.box.height;
            const bwBorder = this.box.borderWidth || 4;

            // 1. Draw Battle Box Interior Base (Deep obsidian radial gradient)
            if (ctx.createRadialGradient) {
                const bgGrad = ctx.createRadialGradient(
                    bx + bw / 2, by + bh / 2, 10,
                    bx + bw / 2, by + bh / 2, Math.max(bw, bh) * 0.75
                );
                bgGrad.addColorStop(0, '#100a18');
                bgGrad.addColorStop(1, '#05020a');
                ctx.fillStyle = bgGrad;
            } else {
                ctx.fillStyle = '#05020a';
            }
            ctx.fillRect(bx, by, bw, bh);

            // Subtle interior celestial grid
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
            ctx.lineWidth = 1;
            for (let gx = bx + 24; gx < bx + bw; gx += 24) {
                ctx.beginPath();
                ctx.moveTo(gx, by);
                ctx.lineTo(gx, by + bh);
                ctx.stroke();
            }
            for (let gy = by + 24; gy < by + bh; gy += 24) {
                ctx.beginPath();
                ctx.moveTo(bx, gy);
                ctx.lineTo(bx + bw, gy);
                ctx.stroke();
            }

            // 2. STRICT ARENA CLIPPING: Bullets, Beams, Obstacles, Emitters, and Particles
            // NEVER leak outside the arena box!
            ctx.save();
            ctx.beginPath();
            ctx.rect(
                bx + bwBorder / 2,
                by + bwBorder / 2,
                bw - bwBorder,
                bh - bwBorder
            );
            ctx.clip();

            // Draw In-Box Emitter Sigil(s) based on active pattern so player sees the true origin!
            const key = this.currentPattern || '';
            if (key.includes('ignis_overdrive') || key.includes('overdrive')) {
                const leftOrbX = bx + bw * 0.28;
                const rightOrbX = bx + bw * 0.72;
                const orbY = by + 35;
                this.renderEmitterSigil(ctx, leftOrbX, orbY, 'orange', 13);
                this.renderEmitterSigil(ctx, rightOrbX, orbY, 'cyan', 13);
                this.renderEmitterSigil(ctx, bx + bw / 2, orbY + 10, 'flame', 15);
            } else if (key.includes('danmaku_spiral')) {
                this.renderEmitterSigil(ctx, bx + bw / 2, by + bh / 2 - 30, 'cyan', 15);
            } else if (key.includes('danmaku_nova')) {
                this.renderEmitterSigil(ctx, bx + bw / 2, by + 40, 'flame', 15);
            } else if (key.includes('danmaku_needles')) {
                this.renderEmitterSigil(ctx, bx + bw / 2, by + 30, 'cyan', 13);
            } else if (key.includes('ignis_flame') || key.includes('flame')) {
                this.renderEmitterSigil(ctx, bx + bw / 2, by + 35, 'flame', 15);
            }

            // Draw Bullets with position interpolation
            const alpha = this.alpha;
            for (let i = 0; i < this.bullets.length; i++) {
                const b = this.bullets[i];
                if (b.dead) continue;

                // State interpolation: P_render = P_prev * (1 - alpha) + P_curr * alpha
                const rx = b.prevX * (1 - alpha) + b.x * alpha;
                const ry = b.prevY * (1 - alpha) + b.y * alpha;

                this.renderBullet(ctx, b, rx, ry);
            }

            // Draw Spark, Aura, and Floating Text Particles
            for (let i = 0; i < this.particles.length; i++) {
                const p = this.particles[i];
                const lifeRatio = p.life / p.maxLife;
                ctx.fillStyle = p.color;
                ctx.globalAlpha = Math.max(0, Math.min(1, lifeRatio));
                if (p.type === 'text') {
                    ctx.font = p.font || '9px monospace';
                    ctx.textAlign = 'center';
                    ctx.fillText(p.text, Math.round(p.x), Math.round(p.y));
                } else {
                    ctx.fillRect(
                        Math.round(p.x - p.size / 2),
                        Math.round(p.y - p.size / 2),
                        p.size,
                        p.size
                    );
                }
            }
            ctx.globalAlpha = 1.0;

            // Draw Player Soul with position interpolation and i-frame blinking
            const px = this.player.prevX * (1 - alpha) + this.player.x * alpha;
            const py = this.player.prevY * (1 - alpha) + this.player.y * alpha;
            this.renderSoul(ctx, px, py);

            // Restore from arena clipping
            ctx.restore();

            // 3. Ornate Beveled Arena Frame & Ruby Corner Mounts (Drawn above clipped content)
            // Outer golden ambient glow
            ctx.strokeStyle = 'rgba(255, 215, 0, 0.22)';
            ctx.lineWidth = bwBorder + 4;
            ctx.strokeRect(bx - 2, by - 2, bw + 4, bh + 4);

            // Sturdy white metallic beveled border
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = bwBorder;
            ctx.strokeRect(
                bx + bwBorder / 2,
                by + bwBorder / 2,
                bw - bwBorder,
                bh - bwBorder
            );

            // Inner gilded accent line
            ctx.strokeStyle = 'rgba(255, 215, 0, 0.45)';
            ctx.lineWidth = 1;
            ctx.strokeRect(
                bx + bwBorder + 1,
                by + bwBorder + 1,
                bw - (bwBorder + 1) * 2,
                bh - (bwBorder + 1) * 2
            );

            // Four Ornate Ruby Corner Brackets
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

            // 4. Draw Screen Flash on Damage
            if (this.flashAlpha > 0) {
                ctx.fillStyle = `rgba(255, 50, 50, ${this.flashAlpha})`;
                ctx.fillRect(0, 0, 640, 480);
            }

            // 5. Draw Refined HUD Telemetry Capsules above the arena
            this.renderTelemetryHUD(ctx, bx, by, bw);

            ctx.restore();
        }

        /**
         * Render In-Box Sacred Magical Flame Emitter Sigil
         * @param {CanvasRenderingContext2D} ctx
         * @param {number} x
         * @param {number} y
         * @param {string} type 'flame' | 'cyan' | 'orange'
         * @param {number} radius
         */
        renderEmitterSigil(ctx, x, y, type = 'flame', radius = 14) {
            ctx.save();
            const pulse = 0.82 + Math.sin(this.patternTick * 0.14) * 0.18;
            const rot = this.patternTick * 0.04;

            // 1. Soft radial heat aura
            if (ctx.createRadialGradient) {
                const aura = ctx.createRadialGradient(x, y, 2, x, y, radius * 2.2);
                if (type === 'cyan') {
                    aura.addColorStop(0, 'rgba(0, 229, 255, 0.6)');
                    aura.addColorStop(0.6, 'rgba(0, 150, 255, 0.2)');
                    aura.addColorStop(1, 'rgba(0, 229, 255, 0)');
                } else if (type === 'orange') {
                    aura.addColorStop(0, 'rgba(255, 140, 0, 0.6)');
                    aura.addColorStop(0.6, 'rgba(255, 80, 0, 0.2)');
                    aura.addColorStop(1, 'rgba(255, 100, 0, 0)');
                } else {
                    aura.addColorStop(0, 'rgba(255, 215, 0, 0.65)');
                    aura.addColorStop(0.5, 'rgba(255, 80, 20, 0.25)');
                    aura.addColorStop(1, 'rgba(255, 50, 0, 0)');
                }
                ctx.fillStyle = aura;
                ctx.beginPath();
                ctx.arc(x, y, radius * 2.2, 0, Math.PI * 2);
                ctx.fill();
            }

            // 2. Rotating Runic Wheel
            ctx.translate(x, y);
            ctx.rotate(rot);

            ctx.strokeStyle = type === 'cyan' ? 'rgba(0, 229, 255, 0.7)' : (type === 'orange' ? 'rgba(255, 160, 20, 0.7)' : 'rgba(255, 220, 100, 0.75)');
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(0, 0, radius * pulse, 0, Math.PI * 2);
            ctx.stroke();

            // 4 Cardinal rune spokes
            const spokes = 4;
            for (let i = 0; i < spokes; i++) {
                const a = (Math.PI * 2 * i) / spokes;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * (radius * 0.4), Math.sin(a) * (radius * 0.4));
                ctx.lineTo(Math.cos(a) * (radius * pulse + 3), Math.sin(a) * (radius * pulse + 3));
                ctx.stroke();
            }

            // 3. Inner Core Ember
            ctx.rotate(-rot * 2);
            ctx.fillStyle = '#ffffff';
            const coreSize = 4 * pulse;
            ctx.beginPath();
            ctx.moveTo(0, -coreSize);
            ctx.lineTo(coreSize, 0);
            ctx.lineTo(0, coreSize);
            ctx.lineTo(-coreSize, 0);
            ctx.closePath();
            ctx.fill();

            ctx.restore();
        }

        /**
         * Render Refined HUD Telemetry Status Capsules above the Arena.
         * @param {CanvasRenderingContext2D} ctx
         * @param {number} bx
         * @param {number} by
         * @param {number} bw
         */
        renderTelemetryHUD(ctx, bx, by, bw) {
            ctx.save();
            const hudY = Math.max(12, by - 14);

            // Left Pill: Graze Counter with sparkling star
            const grazeText = `✦ GRAZE ${this.stats.grazeCount}`;
            ctx.font = 'bold 10px monospace';
            const grazeW = 82;
            const pillH = 16;
            const pillY = hudY - 10;

            // Glass background
            ctx.fillStyle = 'rgba(15, 10, 25, 0.85)';
            ctx.fillRect(bx, pillY, grazeW, pillH);
            ctx.strokeStyle = 'rgba(255, 215, 0, 0.55)';
            ctx.lineWidth = 1;
            ctx.strokeRect(bx, pillY, grazeW, pillH);

            ctx.fillStyle = '#ffeaa7';
            ctx.textAlign = 'center';
            ctx.fillText(grazeText, bx + grazeW / 2, pillY + 11.5);

            // Center Pill: Focus Indicator
            const focusActive = this.player.isFocused;
            const focusText = focusActive ? '✦ FOCUS ON (1.6px)' : 'FOCUS [SHIFT]';
            const focusW = focusActive ? 124 : 100;
            const focusX = bx + bw / 2 - focusW / 2;

            ctx.fillStyle = focusActive ? 'rgba(0, 229, 255, 0.22)' : 'rgba(15, 10, 25, 0.75)';
            ctx.fillRect(focusX, pillY, focusW, pillH);
            ctx.strokeStyle = focusActive ? '#00e5ff' : 'rgba(150, 150, 180, 0.35)';
            ctx.lineWidth = 1;
            ctx.strokeRect(focusX, pillY, focusW, pillH);

            ctx.fillStyle = focusActive ? '#00ffff' : '#8b9bb4';
            ctx.fillText(focusText, focusX + focusW / 2, pillY + 11.5);

            // Right Pill: Bullet Count & CCD Active
            const bulletText = `BULLETS ${this.bullets.length} • CCD`;
            const bulletW = 116;
            const bulletX = bx + bw - bulletW;

            ctx.fillStyle = 'rgba(15, 10, 25, 0.85)';
            ctx.fillRect(bulletX, pillY, bulletW, pillH);
            ctx.strokeStyle = 'rgba(160, 140, 210, 0.45)';
            ctx.lineWidth = 1;
            ctx.strokeRect(bulletX, pillY, bulletW, pillH);

            ctx.fillStyle = '#dcdde1';
            ctx.fillText(bulletText, bulletX + bulletW / 2, pillY + 11.5);

            ctx.restore();
        }

        /**
         * Render individual projectile according to type and 4-color rules.
         * @param {CanvasRenderingContext2D} ctx
         * @param {object} b
         * @param {number} rx
         * @param {number} ry
         */
        renderBullet(ctx, b, rx, ry) {
            const color = String(b.color || 'white').toLowerCase();
            let fill = '#ffffff';
            let glow = 'rgba(255, 255, 255, 0.4)';

            if (color === 'cyan' || color === 'blue') {
                fill = '#00ffff';
                glow = 'rgba(0, 255, 255, 0.5)';
            } else if (color === 'orange') {
                fill = '#ff8800';
                glow = 'rgba(255, 136, 0, 0.5)';
            } else if (color === 'green') {
                fill = '#00ff66';
                glow = 'rgba(0, 255, 102, 0.6)';
            }

            ctx.fillStyle = fill;

            if (b.type === 'beam') {
                // Sweeping laser beam
                ctx.fillStyle = glow;
                ctx.fillRect(rx, ry, b.width, b.height);
                ctx.fillStyle = fill;
                ctx.fillRect(rx + 4, ry, b.width - 8, b.height);
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1;
                ctx.strokeRect(rx, ry, b.width, b.height);
            } else if (b.type === 'obstacle') {
                // Solid obstacle / floor hurdle
                ctx.fillRect(rx, ry, b.width, b.height);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(rx + 2, ry + 2, b.width - 4, 3);
            } else if (b.type === 'needle') {
                // High-speed needle projectile with oriented directional rendering
                const angle = Math.atan2(b.vy || 0, b.vx || 1);
                const len = b.length || 12;
                const halfW = (b.radius || 2.5);
                ctx.save();
                ctx.translate(rx, ry);
                ctx.rotate(angle);
                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.moveTo(-len / 2, -halfW);
                ctx.lineTo(len / 2, 0);
                ctx.lineTo(-len / 2, halfW);
                ctx.closePath();
                ctx.fill();
                // Bright white core spine
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(-len / 2, 0);
                ctx.lineTo(len / 2, 0);
                ctx.stroke();
                ctx.restore();
            } else if (b.type === 'tear') {
                // Teardrop shape
                ctx.beginPath();
                ctx.arc(rx, ry, b.radius, 0, Math.PI * 2);
                ctx.fill();
                // Pointy tear top
                ctx.beginPath();
                ctx.moveTo(rx - b.radius * 0.7, ry);
                ctx.lineTo(rx, ry - b.radius * 1.6);
                ctx.lineTo(rx + b.radius * 0.7, ry);
                ctx.closePath();
                ctx.fill();
            } else if (b.type === 'fly') {
                // Hopkins fly with tiny flutter wings
                ctx.beginPath();
                ctx.arc(rx, ry, b.radius, 0, Math.PI * 2);
                ctx.fill();
                // Flapping wings
                const wingSpread = (Math.sin(Date.now() / 30) > 0) ? 4 : 2;
                ctx.strokeStyle = '#88eeff';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(rx, ry - 1);
                ctx.lineTo(rx - wingSpread, ry - 3);
                ctx.moveTo(rx, ry - 1);
                ctx.lineTo(rx + wingSpread, ry - 3);
                ctx.stroke();
            } else {
                // Standard circle bullet
                ctx.beginPath();
                ctx.arc(rx, ry, b.radius, 0, Math.PI * 2);
                ctx.fill();

                // Inner bright center dot
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(rx, ry, Math.max(1, b.radius * 0.4), 0, Math.PI * 2);
                ctx.fill();
            }
        }

        /**
         * Render Player Soul Heart with Focus Mode highlight and i-frame blinking.
         * @param {CanvasRenderingContext2D} ctx
         * @param {number} px
         * @param {number} py
         */
        renderSoul(ctx, px, py) {
            // Invulnerability blinking: 50% duty cycle every 4 frames
            if (this.iframeTimer > 0 && Math.floor(this.iframeTimer / 4) % 2 === 0) {
                ctx.globalAlpha = 0.35;
            }

            const isBlue = (this.soulMode === 'blue');
            const heartColor = isBlue ? '#0066ff' : '#ff0000';
            const coreColor = isBlue ? '#88eeff' : '#ffffff';

            // Check if AssetManager sprite is available
            let renderedWithAsset = false;
            try {
                const manager = (typeof window !== 'undefined' && window.AssetManager) ||
                                (typeof root !== 'undefined' && root.AssetManager);
                if (manager && typeof manager.getImage === 'function') {
                    const soulImg = manager.getImage('soul');
                    if (soulImg) {
                        const frameCol = isBlue ? 1 : 0;
                        ctx.drawImage(
                            soulImg,
                            frameCol * 16, 0, 16, 16,
                            Math.round(px - 8), Math.round(py - 8), 16, 16
                        );
                        renderedWithAsset = true;
                    }
                }
            } catch (_) {}

            // Crisp procedural fallback heart
            if (!renderedWithAsset) {
                const ox = Math.round(px - 8);
                const oy = Math.round(py - 8);

                ctx.fillStyle = heartColor;
                ctx.fillRect(ox + 2, oy + 3, 5, 5);
                ctx.fillRect(ox + 9, oy + 3, 5, 5);
                ctx.fillRect(ox + 1, oy + 5, 14, 4);
                ctx.fillRect(ox + 3, oy + 9, 10, 3);
                ctx.fillRect(ox + 5, oy + 12, 6, 2);
                ctx.fillRect(ox + 7, oy + 14, 2, 1);

                // Default 3px core center
                ctx.fillStyle = coreColor;
                ctx.fillRect(ox + 7, oy + 6, 3, 3);
            }

            // Focus Mode (Shift / X): Illuminates the 3px inner core hitbox with pulsing halo
            if (this.player.isFocused) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(Math.round(px - 1.5), Math.round(py - 1.5), 3, 3);

                ctx.strokeStyle = 'rgba(0, 255, 255, 0.8)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                const pulse = 4.5 + Math.sin(Date.now() / 80) * 1.5;
                ctx.arc(px, py, pulse, 0, Math.PI * 2);
                ctx.stroke();
            }

            ctx.globalAlpha = 1.0;
        }

        /**
         * Clears all active projectiles.
         */
        clearBullets() {
            this.bullets = [];
        }

        /**
         * Clears all active particles.
         */
        clearParticles() {
            this.particles = [];
        }

        /**
         * Checks if an attack pattern is currently active.
         * @returns {boolean}
         */
        isPatternActive() {
            return Boolean(this.currentPattern);
        }

        /**
         * Stops the current attack pattern and clears bullets.
         */
        stopPattern() {
            this.currentPattern = null;
            this.clearBullets();
        }

        /**
         * Resets the engine state.
         * @param {boolean} [fullReset=false]
         */
        reset(fullReset = false) {
            this.clearBullets();
            this.clearParticles();
            this.currentPattern = null;
            this.hitStopFrames = 0;
            this.iframeTimer = 0;
            this.screenShake.amplitude = 0;
            this.centerPlayerInBox();

            if (fullReset) {
                this.hp = this.maxHp;
                this.dp = 0;
                this.defending = false;
                this.soulMode = 'red';
                this.stats = {
                    grazeCount: 0,
                    hitsTaken: 0,
                    damageTaken: 0,
                    hpHealed: 0
                };
            }
        }

        // Getters and Setters for BattleEngine integration
        getHp() { return this.hp; }
        setHp(hp) { this.hp = Math.max(0, Math.min(this.maxHp, hp)); }
        getMaxHp() { return this.maxHp; }
        setMaxHp(max) { this.maxHp = max; }
        getDp() { return this.dp; }
        setDp(dp) { this.dp = Math.max(0, Math.min(100, dp)); }
        setDefending(isDefending) { this.defending = Boolean(isDefending); }
        getPlayerPosition() { return { x: this.player.x, y: this.player.y }; }
        setPlayerPosition(x, y) {
            this.player.x = x;
            this.player.y = y;
            this.player.prevX = x;
            this.player.prevY = y;
        }
        getBox() {
            return {
                x: this.box.x,
                y: this.box.y,
                width: this.box.width,
                height: this.box.height,
                borderWidth: this.box.borderWidth
            };
        }
    }

    // Attach singleton instance and class constructor to global root
    const engineInstance = new BulletEngine();
    engineInstance.BulletEngine = BulletEngine;
    root.BulletEngine = engineInstance;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { BulletEngine, bulletEngine: engineInstance };
    }
})(typeof window !== 'undefined' ? window : globalThis);
