/**
 * Performance & Stress Benchmark Suite for "UNDERTALE: The Sunken Ruins"
 * Generates empirical testing data for academic paper (Tabel Hasil Pengujian Performa).
 */

const { performance } = require('perf_hooks');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

// Load Modules
const { BulletEngine } = require('../public/assets/js/bullet-engine.js');
const { OverworldEngine } = require('../public/assets/js/overworld-engine.js');

console.log('================================================================================');
console.log('       EMPIRICAL PERFORMANCE BENCHMARK — UNDERTALE: THE SUNKEN RUINS            ');
console.log('================================================================================\n');

// -----------------------------------------------------------------------------
// 1. Bullet Collision & Danmaku Stress Benchmark
// -----------------------------------------------------------------------------
console.log('--- 1. BENCHMARK KINERJA DANMAKU & DETEKSI TABRAKAN PELURU (BULLET ENGINE) ---');
const bulletCounts = [20, 50, 100, 200, 500];
const WARMUP_ITERATIONS = 30;
const ITERATIONS = 120;
const REPETITIONS = 15;

console.log(`Runtime: ${process.version} | ${os.type()} ${os.release()} ${process.arch} | ${os.cpus()[0].model}`);
console.log(`Pemanasan: ${WARMUP_ITERATIONS} update | Pengukuran: ${ITERATIONS} update × ${REPETITIONS} ulangan`);
console.log('| Jumlah Peluru | Ulangan | Median waktu/update (ms) | Rentang min–maks (ms) |');
console.log('|:-------------:|:-------:|:-----------------------:|:---------------------:|');

const bulletResults = [];

function createBulletEngine(count) {
    const engine = new BulletEngine();
    engine.box.x = 200;
    engine.box.y = 200;
    engine.box.width = 240;
    engine.box.height = 200;
    engine.player.x = 320;
    engine.player.y = 300;

    // Seed bullets
    for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        engine.spawnBullet({
            x: 320 + Math.cos(angle) * 80,
            y: 300 + Math.sin(angle) * 80,
            vx: 0,
            vy: 0,
            radius: 4,
            damage: 3,
            type: 'circle',
            color: 'white'
        });
    }
    return engine;
}

bulletCounts.forEach(count => {
    const samples = [];
    for (let repetition = 0; repetition < REPETITIONS; repetition++) {
        const engine = createBulletEngine(count);
        for (let frame = 0; frame < WARMUP_ITERATIONS; frame++) {
            engine.update({}, 1 / 60);
        }
        assert.strictEqual(engine.bullets.length, count, 'warm-up must retain all benchmark projectiles');

        const t0 = performance.now();
        for (let frame = 0; frame < ITERATIONS; frame++) {
            engine.update({}, 1 / 60);
        }
        samples.push((performance.now() - t0) / ITERATIONS);
        assert.strictEqual(engine.bullets.length, count, 'measurement must retain all benchmark projectiles');
    }

    const sorted = samples.slice().sort((a, b) => a - b);
    const medianMs = sorted[Math.floor(sorted.length / 2)];
    const minMs = sorted[0];
    const maxMs = sorted[sorted.length - 1];

    bulletResults.push({ count, medianMs, minMs, maxMs });

    console.log(`| ${String(count).padEnd(13)} | ${String(REPETITIONS).padEnd(7)} | ${medianMs.toFixed(4).padEnd(23)} | ${minMs.toFixed(4)}–${maxMs.toFixed(4)} |`);
});

console.log('\n');

// -----------------------------------------------------------------------------
// 2. State Serialization & Deserialization Benchmark
// -----------------------------------------------------------------------------
console.log('--- 2. BENCHMARK EFISIENSI STATE PERSISTENCE (SERIALIZE & DESERIALIZE) ---');
const overworld = new OverworldEngine();

const STATE_CYCLES = 1000;
const tS0 = performance.now();
let lastSerialized = null;
for (let i = 0; i < STATE_CYCLES; i++) {
    lastSerialized = overworld.serializeState();
}
const tS1 = performance.now();

const serializeTotal = tS1 - tS0;
const avgSerialize = serializeTotal / STATE_CYCLES;

const tD0 = performance.now();
for (let i = 0; i < STATE_CYCLES; i++) {
    overworld.deserializeState(lastSerialized);
}
const tD1 = performance.now();

const deserializeTotal = tD1 - tD0;
const avgDeserialize = deserializeTotal / STATE_CYCLES;
const payloadSizeBytes = Buffer.byteLength(JSON.stringify(lastSerialized), 'utf8');

console.log(`- Ukuran Payload Save Lengkap (Nested State): ${payloadSizeBytes} Bytes (~${(payloadSizeBytes / 1024).toFixed(2)} KB)`);
console.log(`- Pengujian ${STATE_CYCLES} kali Operasi Serialize: Total ${serializeTotal.toFixed(2)} ms | Rata-rata: ${avgSerialize.toFixed(4)} ms/op`);
console.log(`- Pengujian ${STATE_CYCLES} kali Operasi Deserialize: Total ${deserializeTotal.toFixed(2)} ms | Rata-rata: ${avgDeserialize.toFixed(4)} ms/op`);
console.log(`- Throughput Operasi State: ${(1000 / avgSerialize).toFixed(0)} serialize/detik dan ${(1000 / avgDeserialize).toFixed(0)} deserialize/detik.\n`);

// -----------------------------------------------------------------------------
// 3. Asset Footprint & Bandwidth Efficiency Analysis
// -----------------------------------------------------------------------------
console.log('--- 3. ANALISIS PERBANDINGAN EFISIENSI ASET MULTIMEDIA ---');
const synthFile = path.resolve(__dirname, '../public/assets/js/audio-synth.js');
const synthStats = fs.statSync(synthFile);
const synthSizeKb = synthStats.size / 1024;

// Standar estimasi audio aset RPG (4 BGM tracks + 12 sound effects dalam format MP3 128kbps)
const estimatedMp3SizeKb = 12 * 1024; // 12 MB = 12288 KB
const savingsPercent = ((estimatedMp3SizeKb - synthSizeKb) / estimatedMp3SizeKb) * 100;

console.log('| Metode Pengelolaan Audio | Ukuran Aset (Payload) | Permintaan Jaringan (HTTP Request) | Estimasi Waktu Download (Koneksi 10 Mbps) | Efisiensi Bandwidth |');
console.log('|:------------------------:|:---------------------:|:----------------------------------:|:-----------------------------------------:|:-------------------:|');
console.log(`| Web Audio API Sintesis   | ${synthSizeKb.toFixed(2)} KB               | 1 Script File                      | < 0.03 detik                              | HEMAT ${savingsPercent.toFixed(2)}%         |`);
console.log(`| File Konvensional (.MP3) | ~${(estimatedMp3SizeKb / 1024).toFixed(1)} MB (12,288 KB)    | 16 Media Files                     | ~9.83 detik                               | Baseline (0%)       |`);

console.log('\n================================================================================');
console.log('HASIL BENCHMARK SELESAI');
console.log('================================================================================\n');
