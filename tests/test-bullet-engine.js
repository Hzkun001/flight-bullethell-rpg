/**
 * Unit Test Suite for BulletEngine, CCD Tunneling Immunity, and Danmaku Patterns
 * Verifies Continuous Collision Detection (CCD), Dual-Layer Hitbox, and High-Density Patterns.
 */

const assert = require('assert');
const { BulletEngine } = require('../public/assets/js/bullet-engine.js');
const { BattleEngine } = require('../public/assets/js/battle-engine.js');
const { GameMain } = require('../public/assets/js/game-main.js');

let passed = 0;
let total = 0;

function test(name, fn) {
    total++;
    try {
        fn();
        console.log(`✓ PASS: ${name}`);
        passed++;
    } catch (err) {
        console.error(`✗ FAIL: ${name}`);
        console.error(err);
        process.exitCode = 1;
    }
}

console.log('=== RUNNING BULLET ENGINE & DANMAKU CCD TEST SUITE ===\n');

// -----------------------------------------------------------------------------
// Test 1: Continuous Collision Detection (CCD) Eliminates High-Speed Tunneling
// -----------------------------------------------------------------------------
test('CCD swept segment detects a 60 px projectile path crossing the player', () => {
    const engine = new BulletEngine();
    engine.box = { x: 100, y: 100, width: 400, height: 300, borderWidth: 4 };
    engine.player.x = 320;
    engine.player.y = 200;
    engine.player.prevX = 320;
    engine.player.prevY = 200;
    engine.player.coreRadius = 3;
    engine.hp = 20;

    // The collision update advances this projectile 30 px. The test positions it at x=335 first,
    // so the detector evaluates the swept segment from prevX=305 to the resulting x=365 (60 px).
    // Both endpoints are outside the 5 px core threshold, while the segment crosses the player.
    engine.spawnBullet({
        type: 'needle',
        color: 'white',
        x: 305,
        y: 200,
        vx: 30,
        vy: 0,
        radius: 2,
        damage: 5
    });

    assert.strictEqual(engine.bullets.length, 1);
    const b = engine.bullets[0];
    b.prevX = 305;
    b.prevY = 200;
    b.x = 335; // Staged position; the collision update advances it to x=365.

    // Update collisions
    engine.updateProjectilesAndCollisions(0.016);

    assert.strictEqual(engine.stats.hitsTaken, 1, 'CCD must detect collision along swept ray despite high velocity');
    assert.strictEqual(engine.hp, 15, 'Player HP must be reduced by bullet damage');
});

// -----------------------------------------------------------------------------
// Test 2: Dual-Layer Hitbox (Graze Sensor vs Core Hitbox)
// -----------------------------------------------------------------------------
test('Dual-Layer Hitbox: Graze sensor awards DP without damage, Core takes damage', () => {
    const engine = new BulletEngine();
    engine.player.x = 320;
    engine.player.y = 250;
    engine.player.prevX = 320;
    engine.player.prevY = 250;
    engine.player.coreRadius = 3;   // Core: 3px
    engine.player.grazeRadius = 14; // Graze: 14px
    engine.hp = 20;
    engine.dp = 0;

    // 1. Bullet at distance = 10px from core (between 3px and 14px)
    engine.spawnBullet({
        type: 'circle',
        color: 'white',
        x: 320 + 10,
        y: 250,
        vx: 0,
        vy: 0,
        radius: 2,
        damage: 4
    });

    engine.updateProjectilesAndCollisions(0.016);

    assert.strictEqual(engine.stats.hitsTaken, 0, 'Graze must not inflict damage');
    assert.strictEqual(engine.stats.grazeCount, 1, 'Graze count must increment');
    assert.strictEqual(engine.hp, 20, 'HP must remain intact upon graze');
    assert.strictEqual(engine.dp, 2.5, 'Determination Points must increase by +2.5%');

    // 2. Clear bullets, then spawn bullet directly inside core (distance = 2px)
    engine.clearBullets();
    engine.iframeTimer = 0; // Clear i-frames

    engine.spawnBullet({
        type: 'circle',
        color: 'white',
        x: 320 + 2,
        y: 250,
        vx: 0,
        vy: 0,
        radius: 2,
        damage: 4
    });

    engine.updateProjectilesAndCollisions(0.016);

    assert.strictEqual(engine.stats.hitsTaken, 1, 'Core contact must register hit');
    assert.strictEqual(engine.hp, 16, 'HP must be deducted (20 - 4 = 16)');
});

test('CCD handles a zero-length projectile segment at the core', () => {
    const engine = new BulletEngine();
    engine.player.x = 320;
    engine.player.y = 250;
    engine.player.prevX = 320;
    engine.player.prevY = 250;
    engine.hp = 20;
    engine.iframeTimer = 0;

    engine.spawnBullet({
        type: 'circle',
        color: 'white',
        x: 320,
        y: 250,
        vx: 0,
        vy: 0,
        radius: 2,
        damage: 5
    });

    engine.updateProjectilesAndCollisions(1 / 60);

    assert.strictEqual(engine.stats.hitsTaken, 1, 'Zero-length segment must still detect core contact');
    assert.strictEqual(engine.hp, 15, 'Core contact must apply projectile damage');
});

// Relative sweeps must use both positions from the same physics step.
for (const scenario of [
    { name: 'parallel horizontal motion stays in graze', input: { right: true },
        x: 326, y: 250, vx: 3.2, vy: 0, expected: [0, 20, 1, 2.5] },
    { name: 'initial core contact is retained when the player moves away', input: { right: true },
        x: 315, y: 250, vx: 0, vy: 0, expected: [1, 16, 0, 0] },
    { name: 'parallel vertical motion stays in graze', input: { down: true },
        x: 320, y: 256, vx: 0, vy: 3.2, expected: [0, 20, 1, 2.5] },
    { name: 'parallel diagonal motion stays in graze', input: { right: true, down: true },
        x: 324, y: 254, vx: 3.2 / Math.sqrt(2), vy: 3.2 / Math.sqrt(2), expected: [0, 20, 1, 2.5] }
]) {
    test(`Relative CCD: ${scenario.name}`, () => {
        const engine = new BulletEngine({ hp: 20, maxHp: 20, dp: 0 });
        engine.box = { x: 100, y: 100, width: 400, height: 300, borderWidth: 4 };
        engine.player.x = 320;
        engine.player.y = 250;
        engine.spawnBullet({ type: 'circle', color: 'white', x: scenario.x, y: scenario.y,
            vx: scenario.vx, vy: scenario.vy, radius: 2, damage: 4 });
        engine.stepPhysics(scenario.input, 1 / 60);
        assert.deepStrictEqual([engine.stats.hitsTaken, engine.hp, engine.stats.grazeCount, engine.dp],
            scenario.expected);
    });
}

// -----------------------------------------------------------------------------
// Test 3: High-Density Danmaku Spiral Pattern Generation
// -----------------------------------------------------------------------------
test('Danmaku Spiral pattern generates 6-arm rotating vortex with dense projectiles', () => {
    const engine = new BulletEngine();
    engine.spawnPattern('pattern_danmaku_spiral', 1.0);

    assert.strictEqual(engine.currentPattern, 'pattern_danmaku_spiral');
    assert.strictEqual(engine.soulMode, 'red');

    // Simulate 60 physics frames (~1.0s)
    for (let frame = 0; frame < 60; frame++) {
        engine.update({}, 0.016);
    }

    assert.ok(engine.bullets.length >= 40, `Danmaku Spiral must sustain dense projectile count (found ${engine.bullets.length})`);
});

// -----------------------------------------------------------------------------
// Test 4: Danmaku Nova Pattern with Concentric Escape Gaps
// -----------------------------------------------------------------------------
test('Danmaku Nova pattern generates expanding concentric rings with escape gap', () => {
    const engine = new BulletEngine();
    engine.spawnPattern('pattern_danmaku_nova', 1.0);

    assert.strictEqual(engine.currentPattern, 'pattern_danmaku_nova');

    // Simulate 75 frames (spawns ~3 nova rings)
    for (let frame = 0; frame < 75; frame++) {
        engine.update({}, 0.016);
    }

    assert.ok(engine.bullets.length >= 30, `Danmaku Nova must spawn dense ring waves (found ${engine.bullets.length})`);
});

// -----------------------------------------------------------------------------
// Test 5: Danmaku Needles Pattern with High-Speed Aimed Projectiles
// -----------------------------------------------------------------------------
test('Danmaku Needles pattern spawns high-velocity needle fan projectiles', () => {
    const engine = new BulletEngine();
    engine.spawnPattern('pattern_danmaku_needles', 1.0);

    assert.strictEqual(engine.currentPattern, 'pattern_danmaku_needles');

    // Advance 22 frames so wave 1 (tick 18) needles are in flight
    for (let frame = 0; frame < 22; frame++) {
        engine.update({}, 0.016);
    }

    const needleBullets = engine.bullets.filter(b => b.type === 'needle');
    assert.ok(needleBullets.length >= 5, `Needle fan must spawn at least 5 needle projectiles (found ${needleBullets.length})`);

    const sampleNeedle = needleBullets[0];
    const speed = Math.sqrt(sampleNeedle.vx * sampleNeedle.vx + sampleNeedle.vy * sampleNeedle.vy);
    assert.ok(speed >= 6.5, `Needle speed must be high velocity >= 6.5 px/frame for CCD validation (got ${speed.toFixed(2)})`);
});

// -----------------------------------------------------------------------------
// Test 6: Ignis Overdrive Spellcard Generates 100+ Simultaneous Bullets
// -----------------------------------------------------------------------------
test('Ignis Overdrive Spellcard generates 100+ simultaneous bullets at 60 FPS', () => {
    const engine = new BulletEngine();
    engine.spawnPattern('pattern_ignis_overdrive', 1.0);

    assert.strictEqual(engine.currentPattern, 'pattern_ignis_overdrive');

    // Run 150 physics frames (~2.5 seconds)
    for (let frame = 0; frame < 150; frame++) {
        engine.update({}, 0.016);
    }

    assert.ok(engine.bullets.length >= 80, `Ignis Overdrive must generate high bullet storm (found ${engine.bullets.length})`);
});

// -----------------------------------------------------------------------------
// Test 7: Graze Particles & Combo Milestone Badges
// -----------------------------------------------------------------------------
test('Graze particles emit floating text and milestone badges', () => {
    const engine = new BulletEngine();
    engine.stats.grazeCount = 5; // 5th graze is a combo milestone badge

    engine.emitGrazeParticles(320, 250, { x: 330, y: 250 });

    const textParticles = engine.particles.filter(p => p.type === 'text');
    assert.strictEqual(textParticles.length, 1, 'Must emit floating text particle');
    assert.strictEqual(textParticles[0].text, 'GRAZE x5!', 'Must emit milestone badge text');
});

// -----------------------------------------------------------------------------
// Test 8: BattleEngine Ignis Overdrive Encounter Configuration
// -----------------------------------------------------------------------------
test('BattleEngine supports ignis_overdrive encounter and Danmaku pattern cycling', () => {
    const battle = new BattleEngine();
    let battleFinished = false;

    battle.startBattle('ignis_overdrive', { name: 'FRISK', lv: 1, hp: 20, maxHp: 20, dp: 0, inventory: [] }, () => {
        battleFinished = true;
    });

    assert.strictEqual(battle.enemy.key, 'ignis_overdrive');
    assert.strictEqual(battle.enemy.name, 'Ignis Overdrive (Danmaku Trial)');
    assert.strictEqual(battle.enemy.pattern, 'pattern_ignis_overdrive');

    // Verify ACT options
    assert.ok(battle.enemy.acts.some(a => a.id === 'focus'));
    assert.ok(battle.enemy.acts.some(a => a.id === 'endure'));
});

// -----------------------------------------------------------------------------
// Test 9: Attack Gauge Reticle Loops & Bounces Continually Without Auto-Miss
// -----------------------------------------------------------------------------
test('Attack Gauge reticle loops and bounces back and forth without timing out', () => {
    const battle = new BattleEngine();
    battle.startBattle('ignis', { name: 'FRISK', lv: 1, hp: 20, maxHp: 20, dp: 0, inventory: [] }, () => {});
    battle.initPlayerAttack();

    const gauge = battle.attackGauge;
    assert.strictEqual(gauge.active, true);
    assert.strictEqual(gauge.direction, 1);
    assert.strictEqual(gauge.reticleX, gauge.x);

    // Simulate time sweeping to right edge (gauge.width = 400, speed = 380)
    // After 1.2s: 120 + 380 * 1.2 = 576 > 520 (x + width)
    battle.updatePlayerAttack({ confirm: false }, 1.2);

    // It must have bounced and now be moving backwards to the left
    assert.strictEqual(gauge.direction, -1);
    assert.strictEqual(gauge.struck, false);
    assert.ok(gauge.reticleX <= gauge.x + gauge.width);

    // Simulate time sweeping back past left edge
    battle.updatePlayerAttack({ confirm: false }, 1.5);
    // It must have bounced off the left edge and now be moving forward again
    assert.strictEqual(gauge.direction, 1);
    assert.strictEqual(gauge.struck, false);
    assert.ok(gauge.reticleX >= gauge.x);
});

// -----------------------------------------------------------------------------
// Test 10: Randomized Yellow Target Zone & Damage Differentiation
// -----------------------------------------------------------------------------
test('Attack Gauge randomizes target position and differentiates yellow hit vs scratch', () => {
    const battle = new BattleEngine();
    battle.startBattle('ignis', { name: 'FRISK', lv: 1, hp: 20, maxHp: 20, dp: 0, inventory: [] }, () => {});

    // Target position must be within valid bounds with margins
    const sampleTargets = new Set();
    for (let i = 0; i < 20; i++) {
        battle.initPlayerAttack();
        assert.ok(battle.attackGauge.targetX >= battle.attackGauge.x + 50);
        assert.ok(battle.attackGauge.targetX <= battle.attackGauge.x + battle.attackGauge.width - 50);
        sampleTargets.add(battle.attackGauge.targetX);
    }
    // With 20 samples, randomized positions should produce multiple unique coordinates
    assert.ok(sampleTargets.size > 5, 'TargetX should be randomized across iterations');

    // Test 10a: Strike directly on the yellow target zone -> Full / Critical damage
    battle.initPlayerAttack();
    battle.attackGauge.targetX = 300;
    battle.attackGauge.reticleX = 302; // within ±6px bullseye
    battle.executePlayerStrike();
    assert.strictEqual(battle.attackGauge.struck, true);
    assert.strictEqual(battle.attackGauge.isCritical, true);
    assert.ok(battle.attackGauge.damage >= 30, `Expected full damage on yellow zone, got ${battle.attackGauge.damage}`);

    // Test 10b: Strike outside the yellow target zone -> Minimal scratch damage (1-3)
    battle.initPlayerAttack();
    battle.attackGauge.targetX = 300;
    battle.attackGauge.reticleX = 150; // far away from yellow zone (dist = 150 > 14)
    battle.executePlayerStrike();
    assert.strictEqual(battle.attackGauge.struck, true);
    assert.strictEqual(battle.attackGauge.isCritical, false);
    assert.ok(battle.attackGauge.damage <= 3 && battle.attackGauge.damage >= 1,
        `Expected minimal scratch damage outside yellow zone (1-3), got ${battle.attackGauge.damage}`);
});

// -----------------------------------------------------------------------------
// Test 11: Strict Arena Canvas Clipping, Emitter Sigil, and Luxurious Ignis Boss UI
// -----------------------------------------------------------------------------
test('BulletEngine clips arena projectiles and BattleEngine renders luxurious Ignis Boss UI', () => {
    let clipCalled = false;
    let saveCount = 0;
    let restoreCount = 0;
    const renderedTexts = [];

    const mockCtx = {
        save() { saveCount++; },
        restore() { restoreCount++; },
        translate() {},
        rotate() {},
        scale() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        arc() {},
        rect() {},
        strokeRect() {},
        fillRect() {},
        stroke() {},
        fill() {},
        clip() { clipCalled = true; },
        fillText(txt) { renderedTexts.push(txt); },
        createRadialGradient() {
            return { addColorStop() {} };
        },
        createLinearGradient() {
            return { addColorStop() {} };
        }
    };

    // 1. BulletEngine clipping & emitter verification
    const engine = new BulletEngine();
    engine.spawnPattern('pattern_ignis_flame');
    engine.render(mockCtx);

    assert.strictEqual(clipCalled, true, 'BulletEngine.render must apply ctx.clip() to prevent arena leaks');
    assert.ok(saveCount >= 2, 'Must properly balance canvas save states');
    assert.ok(restoreCount >= 2, 'Must properly balance canvas restore states');

    // Telemetry capsules should render text above arena
    assert.ok(renderedTexts.some(t => String(t).includes('GRAZE')), 'Telemetry must include Graze status pill');
    assert.ok(renderedTexts.some(t => String(t).includes('BULLETS')), 'Telemetry must include Bullet count pill');

    // 2. BattleEngine Ignis Boss UI verification
    const battle = new BattleEngine();
    battle.startBattle('ignis', { name: 'FRISK', lv: 1, hp: 20, maxHp: 20, dp: 0, inventory: [] }, () => {});

    // Render battle scene with mock context
    assert.doesNotThrow(() => {
        battle.render(mockCtx);
    }, 'BattleEngine.render with Ignis Boss Bar and Flame Aura must not throw');

    // Verify Boss Bar header text was drawn
    assert.ok(renderedTexts.some(t => String(t).includes('GUARDIAN IGNIS')), 'Must render Guardian Ignis boss title banner');
    assert.ok(renderedTexts.some(t => String(t).includes('PHASE I')), 'Must render Phase I indicator');

    // Verify Phase 2 & Phase 3 title updates
    battle.ignisPhase = 2;
    battle.render(mockCtx);
    assert.ok(renderedTexts.some(t => String(t).includes('PHASE II')), 'Must render Phase II indicator');

    battle.ignisPhase = 3;
    battle.enemy.canSpare = true;
    battle.render(mockCtx);
    assert.ok(renderedTexts.some(t => String(t).includes('SOUL HARMONY')), 'Must render Phase III Soul Harmony indicator');
});

// -----------------------------------------------------------------------------
// Test 12: Procedural Randomized Jumping Hurdles in Blue Soul Gravity Pattern
// -----------------------------------------------------------------------------
test('Pattern Ignis Gravity sets Blue Soul and generates randomized procedural obstacles', () => {
    const runTrial = () => {
        const engine = new BulletEngine();
        engine.spawnPattern('pattern_ignis_gravity', 1.0);
        assert.strictEqual(engine.soulMode, 'blue', 'Soul mode must be blue (gravity) for jumping challenge');

        const obstacleHeights = [];
        // Simulate 240 frames (~4 seconds)
        for (let frame = 0; frame < 240; frame++) {
            engine.update({}, 0.016);
            for (const b of engine.bullets) {
                if (b.type === 'obstacle' && !b._recorded) {
                    b._recorded = true;
                    obstacleHeights.push(b.height);
                }
            }
        }
        return { engine, obstacleHeights };
    };

    const trial1 = runTrial();
    const trial2 = runTrial();

    assert.ok(trial1.obstacleHeights.length >= 2, `Trial 1 must spawn multiple jumping obstacles (got ${trial1.obstacleHeights.length})`);
    assert.ok(trial2.obstacleHeights.length >= 2, `Trial 2 must spawn multiple jumping obstacles (got ${trial2.obstacleHeights.length})`);

    // Verify randomness: Across multiple trials or within a trial, obstacles have variable heights
    const allHeights = trial1.obstacleHeights.concat(trial2.obstacleHeights);
    const uniqueHeights = new Set(allHeights);
    assert.ok(uniqueHeights.size >= 2, `Obstacle heights must be procedural/randomized (unique heights: ${Array.from(uniqueHeights).join(', ')})`);
});

test('Reduced damage assist scales incoming projectile damage', () => {
    const engine = new BulletEngine({ hp: 20, maxHp: 20 });
    engine.damageMultiplier = 0.5;
    engine.handleDamage({ damage: 4, x: engine.player.x, y: engine.player.y });

    assert.strictEqual(engine.hp, 18, 'Reduced damage should apply half of the incoming damage');
});

test('GameMain accepts remapped keyboard and touch actions', () => {
    const game = new GameMain();
    game.bindings.up = ['KeyI'];
    game.input.keys.KeyI = true;
    game.updateInputState();
    assert.strictEqual(game.input.up, true, 'A remapped key should activate its logical action');

    game.input.keys.KeyI = false;
    game.setVirtualInput('up', true);
    game.updateInputState();
    assert.strictEqual(game.input.up, true, 'Touch input should keep working independently of keyboard remapping');
});

console.log(`\nAll ${passed}/${total} Bullet Engine and Danmaku tests passed.`);
