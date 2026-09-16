/**
 * Retro Web Audio Synthesizer Engine (8-bit NES/Chiptune Emulation)
 * Undertale-style zero-dependency sound chip with pulse waves, triangle bass,
 * noise bursts, vocal bleeps, and procedural arpeggiated BGM.
 */
(function(root) {
    'use strict';

    const AudioContextClass = root.AudioContext || root.webkitAudioContext;

    // Pitch mapping for character vocal dialogue bleeps (Hz)
    const BLEEP_PITCHES = {
        hopkins: 480,
        frog: 480,
        phantasma: 360,
        ghost: 360,
        ignis: 120,
        boss: 120,
        narrator: 220,
        default: 260
    };

    // Standard musical pitch frequencies (Hz)
    const NOTE = {
        C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, Fs2: 92.50, G2: 98.00, A2: 110.00, Bb2: 116.54, B2: 123.47,
        C3: 130.81, Cs3: 138.59, D3: 146.83, Ds3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, Gs3: 207.65, A3: 220.00, Bb3: 233.08, B3: 246.94,
        C4: 261.63, Cs4: 277.18, D4: 293.66, Ds4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Gs4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
        C5: 523.25, Cs5: 554.37, D5: 587.33, Ds5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Gs5: 830.61, A5: 880.00, Bb5: 932.33, B5: 987.77,
        C6: 1046.50, D6: 1174.66, E6: 1318.51, G6: 1567.98, A6: 1760.00,
        _: 0 // Rest
    };

    const BGM_THEMES = {
        overworld: {
            tempo: 114,
            leadWave: 'square',
            leadFilterFreq: 1800,
            leadVolume: 0.16,
            bassWave: 'triangle',
            bassVolume: 0.22,
            hasDrums: false,
            // 32-step sequence (each step = 16th note)
            lead: [
                NOTE.E4, NOTE._, NOTE.G4, NOTE._, NOTE.C5, NOTE._, NOTE.B4, NOTE._,
                NOTE.A4, NOTE.G4, NOTE.E4, NOTE._, NOTE.D4, NOTE._, NOTE.E4, NOTE._,
                NOTE.F4, NOTE._, NOTE.G4, NOTE._, NOTE.E4, NOTE._, NOTE.D4, NOTE._,
                NOTE.C4, NOTE.D4, NOTE.E4, NOTE.D4, NOTE.C4, NOTE._, NOTE._, NOTE._
            ],
            bass: [
                NOTE.C3, NOTE._, NOTE.G3, NOTE._, NOTE.C4, NOTE._, NOTE.G3, NOTE._,
                NOTE.A2, NOTE._, NOTE.E3, NOTE._, NOTE.A3, NOTE._, NOTE.E3, NOTE._,
                NOTE.F2, NOTE._, NOTE.C3, NOTE._, NOTE.F3, NOTE._, NOTE.C3, NOTE._,
                NOTE.G2, NOTE._, NOTE.D3, NOTE._, NOTE.G3, NOTE._, NOTE.D3, NOTE._
            ]
        },
        battle: {
            tempo: 140,
            leadWave: 'square',
            leadFilterFreq: 2400,
            leadVolume: 0.18,
            bassWave: 'sawtooth',
            bassVolume: 0.15,
            hasDrums: true,
            lead: [
                NOTE.D4, NOTE.F4, NOTE.A4, NOTE.D5, NOTE.C5, NOTE.A4, NOTE.F4, NOTE.G4,
                NOTE.A4, NOTE.D5, NOTE.C5, NOTE.A4, NOTE.F4, NOTE.E4, NOTE.D4, NOTE.E4,
                NOTE.F4, NOTE.A4, NOTE.D5, NOTE.F5, NOTE.E5, NOTE.C5, NOTE.A4, NOTE.Bb4,
                NOTE.A4, NOTE.G4, NOTE.F4, NOTE.E4, NOTE.D4, NOTE.F4, NOTE.A4, NOTE.Cs5
            ],
            bass: [
                NOTE.D2, NOTE.D3, NOTE.D2, NOTE.D3, NOTE.F2, NOTE.F3, NOTE.G2, NOTE.G3,
                NOTE.A2, NOTE.A3, NOTE.A2, NOTE.A3, NOTE.Bb2, NOTE.Bb3, NOTE.C3, NOTE.Cs3,
                NOTE.D2, NOTE.D3, NOTE.D2, NOTE.D3, NOTE.F2, NOTE.F3, NOTE.G2, NOTE.G3,
                NOTE.A2, NOTE.A3, NOTE.G2, NOTE.G3, NOTE.F2, NOTE.F3, NOTE.E2, NOTE.A2
            ],
            drums: [
                1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 1, 0, 2, 0, 0, 0,
                1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 1, 0, 2, 0, 1, 1
            ]
        },
        boss: {
            tempo: 154,
            leadWave: 'square',
            leadFilterFreq: 2800,
            leadVolume: 0.20,
            bassWave: 'triangle',
            bassVolume: 0.28,
            hasDrums: true,
            lead: [
                NOTE.D4, NOTE.D4, NOTE.A4, NOTE.D5, NOTE.Cs5, NOTE.A4, NOTE.F4, NOTE.G4,
                NOTE.A4, NOTE.D5, NOTE.F5, NOTE.E5, NOTE.D5, NOTE.Cs5, NOTE.D5, NOTE.E5,
                NOTE.F5, NOTE.E5, NOTE.D5, NOTE.A4, NOTE.Bb4, NOTE.A4, NOTE.G4, NOTE.F4,
                NOTE.E4, NOTE.F4, NOTE.G4, NOTE.A4, NOTE.Bb4, NOTE.A4, NOTE.Cs5, NOTE.E5
            ],
            bass: [
                NOTE.D2, NOTE.D2, NOTE.D3, NOTE.D2, NOTE.A2, NOTE.A2, NOTE.A3, NOTE.A2,
                NOTE.Bb2, NOTE.Bb2, NOTE.Bb3, NOTE.Bb2, NOTE.G2, NOTE.G2, NOTE.A2, NOTE.A2,
                NOTE.D2, NOTE.D2, NOTE.D3, NOTE.D2, NOTE.F2, NOTE.F2, NOTE.F3, NOTE.F2,
                NOTE.G2, NOTE.G2, NOTE.A2, NOTE.A2, NOTE.Bb2, NOTE.A2, NOTE.G2, NOTE.A2
            ],
            drums: [
                1, 0, 2, 0, 1, 1, 2, 0, 1, 0, 2, 1, 1, 1, 2, 2,
                1, 0, 2, 0, 1, 1, 2, 0, 1, 0, 2, 1, 2, 2, 2, 2
            ]
        }
    };

    class RetroAudioSynth {
        constructor() {
            this.ctx = null;
            this.masterGain = null;
            this.sfxGain = null;
            this.bgmGain = null;
            this.noiseBuffer = null;

            this.masterVolume = 0.8;
            this.sfxVolume = 0.8;
            this.bgmVolume = 0.6;

            this.currentThemeName = null;
            this.currentTheme = null;
            this.bgmStep = 0;
            this.bgmTimer = null;
            this.bgmNextNoteTime = 0;
            this.activeBgmNodes = [];

            this.lastBleepTime = 0;
            this.isInitialized = false;

            // Bind methods for safe external invocation
            this.init = this.init.bind(this);
            this.playBleep = this.playBleep.bind(this);
            this.playChime = this.playChime.bind(this);
            this.startBgm = this.startBgm.bind(this);
            this.stopBgm = this.stopBgm.bind(this);
            this.setVolume = this.setVolume.bind(this);
        }

        /**
         * Initialize the AudioContext on first user interaction or explicitly.
         */
        init() {
            if (this.ctx && this.ctx.state !== 'closed') {
                if (this.ctx.state === 'suspended') {
                    this.ctx.resume().catch(() => {});
                }
                return this.ctx;
            }

            if (!AudioContextClass) {
                return null;
            }

            try {
                this.ctx = new AudioContextClass();

                // Master gain
                this.masterGain = this.ctx.createGain();
                this.masterGain.gain.setValueAtTime(this.masterVolume, this.ctx.currentTime);
                this.masterGain.connect(this.ctx.destination);

                // SFX bus
                this.sfxGain = this.ctx.createGain();
                this.sfxGain.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);
                this.sfxGain.connect(this.masterGain);

                // BGM bus
                this.bgmGain = this.ctx.createGain();
                this.bgmGain.gain.setValueAtTime(this.bgmVolume, this.ctx.currentTime);
                this.bgmGain.connect(this.masterGain);

                // Generate 1-second white noise buffer for retro noise channels
                this._initNoiseBuffer();

                this.isInitialized = true;

                // Auto resume on user gesture if suspended
                const unlock = () => {
                    if (this.ctx && this.ctx.state === 'suspended') {
                        this.ctx.resume().catch(() => {});
                    }
                };
                if (typeof window !== 'undefined') {
                    window.addEventListener('keydown', unlock, { once: true, passive: true });
                    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
                    window.addEventListener('click', unlock, { once: true, passive: true });
                }
            } catch (err) {
                console.warn('AudioSynth: AudioContext initialization failed', err);
            }

            return this.ctx;
        }

        _initNoiseBuffer() {
            if (!this.ctx) return;
            const bufferSize = this.ctx.sampleRate; // 1 second
            this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const output = this.noiseBuffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                output[i] = Math.random() * 2 - 1;
            }
        }

        _ensureReady() {
            if (!this.ctx) {
                this.init();
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            return Boolean(this.ctx && this.ctx.state !== 'closed');
        }

        /**
         * Set master volume (0.0 to 1.0)
         */
        setVolume(v) {
            this.masterVolume = Math.max(0, Math.min(1, Number(v) || 0));
            if (this.masterGain && this.ctx) {
                this.masterGain.gain.setValueAtTime(this.masterVolume, this.ctx.currentTime);
            }
        }

        getVolume() {
            return this.masterVolume;
        }

        setBgmVolume(v) {
            this.bgmVolume = Math.max(0, Math.min(1, Number(v) || 0));
            if (this.bgmGain && this.ctx) {
                this.bgmGain.gain.setValueAtTime(this.bgmVolume, this.ctx.currentTime);
            }
        }

        setSfxVolume(v) {
            this.sfxVolume = Math.max(0, Math.min(1, Number(v) || 0));
            if (this.sfxGain && this.ctx) {
                this.sfxGain.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);
            }
        }

        /**
         * Plays retro dialogue bleeps with character-specific pitches.
         * Hopkins: 480Hz, Phantasma: 360Hz, Ignis: 120Hz, Narrator: 220Hz.
         * @param {string} character
         */
        playBleep(character) {
            if (!this._ensureReady()) return;

            const now = this.ctx.currentTime;
            // Debounce rapid typewriter calls to prevent clipping distortion
            if (now - this.lastBleepTime < 0.038) {
                return;
            }
            this.lastBleepTime = now;

            const charKey = String(character || 'default').toLowerCase();
            const basePitch = BLEEP_PITCHES[charKey] || BLEEP_PITCHES.default;
            // Authentic micro-variation (±4%) like Undertale typewriter bleeps
            const pitch = basePitch * (0.96 + Math.random() * 0.08);

            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = charKey === 'phantasma' ? 'sine' : 'square';
            osc.frequency.setValueAtTime(pitch, now);

            // Staccato envelope: fast attack, exponential decay (0.045s)
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.18, now + 0.004);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);

            osc.connect(gain);
            gain.connect(this.sfxGain);

            osc.start(now);
            osc.stop(now + 0.05);
        }

        /**
         * Plays synthesized retro SFX chimes.
         * Types: 'graze', 'hit', 'slash', 'heal', 'save', 'bell'.
         * @param {string} type
         */
        playChime(type) {
            if (!this._ensureReady()) return;

            const now = this.ctx.currentTime;
            const effect = String(type || '').toLowerCase();

            switch (effect) {
                case 'graze': {
                    // Graze chime: 880Hz to 1760Hz high-frequency upward sweep (0.08s)
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();

                    osc.type = 'square';
                    osc.frequency.setValueAtTime(880, now);
                    osc.frequency.exponentialRampToValueAtTime(1760, now + 0.075);

                    gain.gain.setValueAtTime(0.001, now);
                    gain.gain.linearRampToValueAtTime(0.24, now + 0.008);
                    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

                    osc.connect(gain);
                    gain.connect(this.sfxGain);

                    osc.start(now);
                    osc.stop(now + 0.085);
                    break;
                }

                case 'hit': {
                    // Hit sound: white noise burst + low downward pitch drop (0.16s)
                    if (this.noiseBuffer) {
                        const noise = this.ctx.createBufferSource();
                        noise.buffer = this.noiseBuffer;
                        const filter = this.ctx.createBiquadFilter();
                        filter.type = 'lowpass';
                        filter.frequency.setValueAtTime(900, now);
                        filter.frequency.exponentialRampToValueAtTime(80, now + 0.14);

                        const nGain = this.ctx.createGain();
                        nGain.gain.setValueAtTime(0.32, now);
                        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

                        noise.connect(filter);
                        filter.connect(nGain);
                        nGain.connect(this.sfxGain);

                        noise.start(now);
                        noise.stop(now + 0.15);
                    }

                    // Low-frequency impact punch
                    const sub = this.ctx.createOscillator();
                    const sGain = this.ctx.createGain();
                    sub.type = 'triangle';
                    sub.frequency.setValueAtTime(150, now);
                    sub.frequency.exponentialRampToValueAtTime(40, now + 0.15);

                    sGain.gain.setValueAtTime(0.35, now);
                    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

                    sub.connect(sGain);
                    sGain.connect(this.sfxGain);

                    sub.start(now);
                    sub.stop(now + 0.17);
                    break;
                }

                case 'slash': {
                    // Slash sound: bandpass noise sweep with high attack (0.12s)
                    if (this.noiseBuffer) {
                        const noise = this.ctx.createBufferSource();
                        noise.buffer = this.noiseBuffer;

                        const filter = this.ctx.createBiquadFilter();
                        filter.type = 'bandpass';
                        filter.Q.value = 3.0;
                        filter.frequency.setValueAtTime(3200, now);
                        filter.frequency.exponentialRampToValueAtTime(300, now + 0.12);

                        const gain = this.ctx.createGain();
                        gain.gain.setValueAtTime(0.35, now);
                        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

                        noise.connect(filter);
                        filter.connect(gain);
                        gain.connect(this.sfxGain);

                        noise.start(now);
                        noise.stop(now + 0.13);
                    }
                    break;
                }

                case 'heal': {
                    // Heal sound: ascending pleasant 4-note arpeggio (C5 - E5 - G5 - C6)
                    const notes = [523.25, 659.25, 783.99, 1046.50];
                    notes.forEach((freq, idx) => {
                        const t = now + idx * 0.055;
                        const osc = this.ctx.createOscillator();
                        const gain = this.ctx.createGain();

                        osc.type = 'sine';
                        osc.frequency.setValueAtTime(freq, t);

                        gain.gain.setValueAtTime(0.001, t);
                        gain.gain.linearRampToValueAtTime(0.22, t + 0.008);
                        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

                        osc.connect(gain);
                        gain.connect(this.sfxGain);

                        osc.start(t);
                        osc.stop(t + 0.2);
                    });
                    break;
                }

                case 'save': {
                    // Save jingle: major chord jingle (F4, A4, C5, F5 crisp bells)
                    const chord = [349.23, 440.00, 523.25, 698.46];
                    chord.forEach((freq, idx) => {
                        const t = now + idx * 0.07;
                        const osc = this.ctx.createOscillator();
                        const gain = this.ctx.createGain();

                        osc.type = 'square';
                        osc.frequency.setValueAtTime(freq, t);

                        gain.gain.setValueAtTime(0.001, t);
                        gain.gain.linearRampToValueAtTime(0.18, t + 0.008);
                        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);

                        osc.connect(gain);
                        gain.connect(this.sfxGain);

                        osc.start(t);
                        osc.stop(t + 0.35);
                    });
                    break;
                }

                case 'bell': {
                    // Resonant bell chime: 440Hz triangle/sine with harmonic overtone
                    const osc1 = this.ctx.createOscillator();
                    const osc2 = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();

                    osc1.type = 'sine';
                    osc1.frequency.setValueAtTime(440, now);
                    osc2.type = 'triangle';
                    osc2.frequency.setValueAtTime(880, now);

                    gain.gain.setValueAtTime(0.001, now);
                    gain.gain.linearRampToValueAtTime(0.26, now + 0.01);
                    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);

                    osc1.connect(gain);
                    osc2.connect(gain);
                    gain.connect(this.sfxGain);

                    osc1.start(now);
                    osc2.start(now);
                    osc1.stop(now + 0.8);
                    osc2.stop(now + 0.8);
                    break;
                }

                default:
                    // Generic retro blip
                    this.playBleep('default');
                    break;
            }
        }

        /**
         * Starts a procedural 8-bit pulse-wave + triangle bass BGM loop.
         * Themes: 'overworld', 'battle', 'boss'.
         * @param {string} themeName
         */
        startBgm(themeName) {
            const key = String(themeName || 'overworld').toLowerCase();
            const theme = BGM_THEMES[key] || BGM_THEMES.overworld;

            if (this.currentThemeName === key && this.bgmTimer) {
                return; // Already playing this theme
            }

            this.stopBgm();

            if (!this._ensureReady()) {
                return;
            }

            this.currentThemeName = key;
            this.currentTheme = theme;
            this.bgmStep = 0;
            this.bgmNextNoteTime = this.ctx.currentTime + 0.05;

            // 16th note duration = (60 / tempo) / 4 seconds
            const stepDuration = (60 / theme.tempo) / 4;

            // Web Audio scheduler pattern: lookahead 100ms every 25ms
            const lookahead = 0.10;
            const schedulerInterval = 25;

            const scheduleStep = (step, time) => {
                const totalSteps = theme.lead.length;
                const leadPitch = theme.lead[step % totalSteps];
                const bassPitch = theme.bass[step % totalSteps];

                // Play lead note if not a rest
                if (leadPitch && leadPitch > 0) {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    const filter = this.ctx.createBiquadFilter();

                    osc.type = theme.leadWave || 'square';
                    osc.frequency.setValueAtTime(leadPitch, time);

                    filter.type = 'lowpass';
                    filter.frequency.setValueAtTime(theme.leadFilterFreq || 2000, time);

                    gain.gain.setValueAtTime(0.001, time);
                    gain.gain.linearRampToValueAtTime(theme.leadVolume || 0.16, time + 0.006);
                    gain.gain.exponentialRampToValueAtTime(0.0001, time + stepDuration * 0.9);

                    osc.connect(filter);
                    filter.connect(gain);
                    gain.connect(this.bgmGain);

                    const stopTime = time + stepDuration;
                    osc._stopTime = stopTime;
                    osc.start(time);
                    osc.stop(stopTime);
                    this.activeBgmNodes.push(osc);
                }

                // Play bass note if not a rest
                if (bassPitch && bassPitch > 0) {
                    const bOsc = this.ctx.createOscillator();
                    const bGain = this.ctx.createGain();

                    bOsc.type = theme.bassWave || 'triangle';
                    bOsc.frequency.setValueAtTime(bassPitch, time);

                    bGain.gain.setValueAtTime(0.001, time);
                    bGain.gain.linearRampToValueAtTime(theme.bassVolume || 0.22, time + 0.008);
                    bGain.gain.exponentialRampToValueAtTime(0.0001, time + stepDuration * 0.95);

                    bOsc.connect(bGain);
                    bGain.connect(this.bgmGain);

                    const bStopTime = time + stepDuration;
                    bOsc._stopTime = bStopTime;
                    bOsc.start(time);
                    bOsc.stop(bStopTime);
                    this.activeBgmNodes.push(bOsc);
                }

                // Play drum / noise trigger if active
                if (theme.hasDrums && theme.drums && this.noiseBuffer) {
                    const drumType = theme.drums[step % totalSteps];
                    if (drumType === 1) { // Bass kick pulse
                        const kOsc = this.ctx.createOscillator();
                        const kGain = this.ctx.createGain();
                        kOsc.type = 'triangle';
                        kOsc.frequency.setValueAtTime(120, time);
                        kOsc.frequency.exponentialRampToValueAtTime(30, time + 0.08);

                        kGain.gain.setValueAtTime(0.22, time);
                        kGain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);

                        kOsc.connect(kGain);
                        kGain.connect(this.bgmGain);

                        const kStopTime = time + 0.09;
                        kOsc._stopTime = kStopTime;
                        kOsc.start(time);
                        kOsc.stop(kStopTime);
                        this.activeBgmNodes.push(kOsc);
                    } else if (drumType === 2) { // Snare / noise crack
                        const nSrc = this.ctx.createBufferSource();
                        nSrc.buffer = this.noiseBuffer;
                        const nFilter = this.ctx.createBiquadFilter();
                        nFilter.type = 'highpass';
                        nFilter.frequency.setValueAtTime(1000, time);

                        const nGain = this.ctx.createGain();
                        nGain.gain.setValueAtTime(0.14, time);
                        nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);

                        nSrc.connect(nFilter);
                        nFilter.connect(nGain);
                        nGain.connect(this.bgmGain);

                        const nStopTime = time + 0.08;
                        nSrc._stopTime = nStopTime;
                        nSrc.start(time);
                        nSrc.stop(nStopTime);
                        this.activeBgmNodes.push(nSrc);
                    }
                }
            };

            const tick = () => {
                if (!this.ctx || this.ctx.state === 'closed') {
                    this.stopBgm();
                    return;
                }

                // Background tab resync check: prevent scheduling all missed notes at once when tab refocused
                if (this.bgmNextNoteTime < this.ctx.currentTime) {
                    const missed = Math.ceil((this.ctx.currentTime - this.bgmNextNoteTime) / stepDuration);
                    this.bgmStep += missed;
                    this.bgmNextNoteTime += missed * stepDuration;
                }

                while (this.bgmNextNoteTime < this.ctx.currentTime + lookahead) {
                    scheduleStep(this.bgmStep, this.bgmNextNoteTime);
                    this.bgmNextNoteTime += stepDuration;
                    this.bgmStep++;
                }

                // Prune dead nodes from tracking list based on stop time
                if (this.activeBgmNodes.length > 20) {
                    const now = this.ctx.currentTime;
                    this.activeBgmNodes = this.activeBgmNodes.filter(node => (node._stopTime || 0) > now);
                }
            };

            this.bgmTimer = setInterval(tick, schedulerInterval);
        }

        /**
         * Stop the currently running procedural BGM loop.
         */
        stopBgm() {
            if (this.bgmTimer) {
                clearInterval(this.bgmTimer);
                this.bgmTimer = null;
            }

            this.activeBgmNodes.forEach(node => {
                try {
                    node.stop();
                    node.disconnect();
                } catch {}
            });
            this.activeBgmNodes = [];
            this.currentThemeName = null;
            this.currentTheme = null;
            this.bgmStep = 0;
        }
    }

    // Attach singleton to global root (window in browser)
    const synthInstance = new RetroAudioSynth();
    root.AudioSynth = synthInstance;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { RetroAudioSynth, AudioSynth: synthInstance };
    }
})(typeof window !== 'undefined' ? window : globalThis);
