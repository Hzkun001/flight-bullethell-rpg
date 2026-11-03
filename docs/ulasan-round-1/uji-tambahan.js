// Jalankan dari root: node docs/ulasan-round-1/uji-tambahan.js
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { BulletEngine } = require('../../public/assets/js/bullet-engine.js');
const cases = [];
function add(id, name, a, b, expected, options = {}) {
    cases.push({ id, name, a, b, expected, ...options });
}
// Expected metrics: [hitsTaken, HP, grazeCount, DP]. Radius inti=3, graze=14, proyektil=2.
const hit = [1, 16, 0, 0], graze = [0, 20, 1, 2.5], miss = [0, 20, 0, 0];
add('F01', 'Sapuan horizontal 60 px', [305, 250], [365, 250], hit);
add('F02', 'Graze d=10', [330, 250], [330, 250], graze);
add('F03', 'Inti d=2', [322, 250], [322, 250], hit);
add('F04', 'Segmen nol di pusat', [320, 250], [320, 250], hit);
for (const [id, d, expected] of [
    ['F05', 4.99, hit], ['F06', 5, hit], ['F07', 5.01, graze],
    ['F08', 15.99, graze], ['F09', 16, graze], ['F10', 16.01, miss]
]) add(id, `Sapuan batas d=${d}`, [290, 250 + d], [350, 250 + d], expected);
add('F11', 'Diagonal melintasi pusat', [290, 220], [350, 280], hit);
// y=x-60: jarak pusat ke garis = 10/sqrt(2), di antara 5 dan 16.
add('F12', 'Diagonal pada zona graze', [290, 230], [350, 290], graze);
add('F13', 'Lintasan meleset d=30', [290, 280], [350, 280], miss);
add('F14', 'Pemain bergerak masuk inti', [328, 250], [328, 250], hit, { moving: true });
// Gerak sejajar menjaga jarak relatif 6 px; pemeriksaan posisi akhir menghasilkan kontak semu.
add('F15', 'Pemain dan proyektil bergerak sejajar', [326, 250], [329.2, 250], graze,
    { moving: true, knownActual: hit });
// Pada t=0 sudah kontak inti (d=5); pemain menjauh, kontak awal terlewat.
add('F16', 'Pemain meninggalkan kontak awal', [315, 250], [315, 250], hit,
    { moving: true, knownActual: graze });
add('F17', 'Graze tidak berulang untuk proyektil sama', [330, 250], [330, 250], graze,
    { repeat: true });
const results = cases.map(c => {
    const e = new BulletEngine({ hp: 20, maxHp: 20, dp: 0 });
    e.box = { x: 100, y: 100, width: 400, height: 300, borderWidth: 4 };
    Object.assign(e.player, { x: 320, y: 250, prevX: 320, prevY: 250, coreRadius: 3, grazeRadius: 14 });
    e.spawnBullet({ type: 'circle', color: 'white', x: c.a[0], y: c.a[1],
        vx: c.b[0] - c.a[0], vy: c.b[1] - c.a[1], radius: 2, damage: 4 });
    if (c.moving) {
        e.stepPhysics({ right: true }, 1 / 60);
        assert.ok(Math.abs(e.player.x - 323.2) < 1e-9);
        assert.equal(e.player.prevX, 320);
    } else {
        e.updateProjectilesAndCollisions(1 / 60);
    }
    if (c.repeat) e.updateProjectilesAndCollisions(1 / 60);
    const actual = [e.stats.hitsTaken, e.hp, e.stats.grazeCount, e.dp];
    // Batasan yang diketahui tetap diperiksa agar perubahan perilaku tidak disamarkan.
    assert.deepEqual(actual, c.knownActual || c.expected, c.id);
    return { ...c, actual, status: c.knownActual ? 'BATASAN' : 'LULUS' };
});
console.log(JSON.stringify({
    executedAt: new Date().toISOString(),
    revision: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: __dirname, encoding: 'utf8' }).trim(),
    node: process.version, platform: process.platform, arch: process.arch,
    metrics: ['hitsTaken', 'HP (awal 20)', 'grazeCount', 'DP (awal 0)'],
    note: 'Expected memakai kontak geometris selama interval, termasuk kontak pada t=0. BATASAN berarti tidak memenuhi kriteria CCD dua objek bergerak; bukan hasil lulus.',
    passed: results.filter(r => r.status === 'LULUS').length,
    limitations: results.filter(r => r.status === 'BATASAN').length,
    results
}, null, 2));
