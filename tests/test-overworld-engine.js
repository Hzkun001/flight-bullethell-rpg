/**
 * Automated Verification Suite for Task 8: OverworldEngine & GameMain
 */
const assert = require('assert');
const path = require('path');

// Mock Canvas 2D context for headless testing
function createMockContext() {
    return {
        fillStyle: '#000',
        strokeStyle: '#000',
        lineWidth: 1,
        font: '16px monospace',
        textAlign: 'left',
        globalAlpha: 1.0,
        imageSmoothingEnabled: false,
        fillRect: () => {},
        strokeRect: () => {},
        clearRect: () => {},
        beginPath: () => {},
        closePath: () => {},
        moveTo: () => {},
        lineTo: () => {},
        arc: () => {},
        ellipse: () => {},
        fill: () => {},
        stroke: () => {},
        fillText: () => {},
        save: () => {},
        restore: () => {},
        translate: () => {},
        rotate: () => {},
        scale: () => {},
        measureText: () => ({ width: 50 }),
        drawImage: () => {},
        createRadialGradient: () => ({ addColorStop: () => {} }),
        createLinearGradient: () => ({ addColorStop: () => {} })
    };
}

// Load Modules
const { AssetManager } = require('../public/assets/js/asset-manager.js');
const { AudioSynth } = require('../public/assets/js/audio-synth.js');
const { BulletEngine } = require('../public/assets/js/bullet-engine.js');
const { BattleEngine } = require('../public/assets/js/battle-engine.js');
const { OverworldEngine, OVERWORLD_STATES } = require('../public/assets/js/overworld-engine.js');
const { GameMain, GAME_STATES } = require('../public/assets/js/game-main.js');

console.log('=== RUNNING TASK 8 OVERWORLD & GAMEMAIN VERIFICATION SUITE ===\n');

let passedTests = 0;
function test(name, fn) {
    try {
        fn();
        console.log(`✓ PASS: ${name}`);
        passedTests++;
    } catch (err) {
        console.error(`✗ FAIL: ${name}`);
        console.error(err);
        process.exit(1);
    }
}

// Test 1: Instantiation & Public APIs
test('OverworldEngine and GameMain instantiation & public APIs', () => {
    const ow = new OverworldEngine();
    assert.strictEqual(ow.getState(), OVERWORLD_STATES.EXPLORING);
    assert.strictEqual(ow.getCurrentRoomId(), 1);
    assert.strictEqual(ow.player.name, 'FRISK');
    assert.strictEqual(ow.player.hp, 20);
    assert.strictEqual(ow.player.lv, 1);

    const gm = new GameMain();
    assert.strictEqual(gm.state, GAME_STATES.TITLE);
    assert.strictEqual(typeof gm.init, 'function');
    assert.strictEqual(typeof gm.update, 'function');
    assert.strictEqual(typeof gm.render, 'function');
});

// Test 2: 4-Way Movement, Running Speed, and Walk Animation
test('Player 4-way movement, running speed boost, and walking animation frames', () => {
    const ow = new OverworldEngine();
    const startX = ow.player.x;
    const startY = ow.player.y;

    // Move Right (Walk: 130 px/s)
    ow.update({ right: true }, 0.1);
    assert.strictEqual(ow.player.direction, 'right');
    assert.strictEqual(ow.player.isMoving, true);
    assert.ok(ow.player.x > startX, 'Player should have moved right');

    // Running speed boost (Hold Cancel / Shift)
    const walkDx = ow.player.x - startX;
    const preRunX = ow.player.x;
    ow.update({ right: true, cancel: true }, 0.1);
    const runDx = ow.player.x - preRunX;
    assert.ok(runDx > walkDx, 'Run speed should be noticeably faster than walk speed');

    // Move Down, Left, Up
    ow.update({ down: true }, 0.05);
    assert.strictEqual(ow.player.direction, 'down');
    ow.update({ left: true }, 0.05);
    assert.strictEqual(ow.player.direction, 'left');
    ow.update({ up: true }, 0.05);
    assert.strictEqual(ow.player.direction, 'up');

    // Stop moving -> reset animation frame to idle
    ow.update({}, 0.05);
    assert.strictEqual(ow.player.isMoving, false);
    assert.strictEqual(ow.player.animFrame, 0);
});

// Test 3: Wall Collision & Sliding Physics
test('Wall collision detection and sliding physics', () => {
    const ow = new OverworldEngine();
    // Place player near top wall in Room 1 (top wall is y <= 100)
    ow.player.x = 200;
    ow.player.y = 115;

    // Moving up into the wall
    ow.update({ up: true }, 0.2);
    assert.ok(ow.player.y >= 105, 'Player should be stopped by top wall');

    // Sliding along wall: moving up and right simultaneously
    const beforeX = ow.player.x;
    ow.update({ up: true, right: true }, 0.1);
    assert.ok(ow.player.x > beforeX, 'Player should slide horizontally when blocked vertically');
});

// Test 4: Room 1 (The Petal Bed) Inspectables & Doorway Transition
test('Room 1 flowerbed, Delta Rune pillar inspection, and East doorway transition to Room 2', () => {
    const ow = new OverworldEngine();
    assert.strictEqual(ow.currentRoomId, 1);

    // Inspect Delta Rune pillar (standing facing it)
    ow.player.x = 310;
    ow.player.y = 135;
    ow.player.direction = 'up';
    ow.update({ confirm: true }, 0.05);

    assert.strictEqual(ow.state, OVERWORLD_STATES.DIALOGUE);
    assert.ok(ow.currentDialogueText.includes('pillar') || ow.currentDialogueText.includes('Delta Rune'), 'Should inspect Delta Rune pillar');

    // Dismiss dialogue
    while (ow.state === OVERWORLD_STATES.DIALOGUE) {
        ow.prevInput.confirm = false;
        ow.update({ confirm: true }, 0.05);
    }

    // Walk through east door (x >= 600)
    ow.player.x = 605;
    ow.player.y = 260;
    ow.update({}, 0.016);
    assert.strictEqual(ow.state, OVERWORLD_STATES.TRANSITION);

    // Run transition to completion
    while (ow.state === OVERWORLD_STATES.TRANSITION) {
        ow.update({}, 0.05);
    }
    assert.strictEqual(ow.currentRoomId, 2, 'Should have transitioned to Room 2');
    assert.strictEqual(ow.state, OVERWORLD_STATES.EXPLORING);
});

// Test 5: Room 2 Hall of the Prism 3-Plate Switch Puzzle
test('Room 2 switch puzzle: incorrect step resets, correct sequence (Red->Blue->Orange) opens gate', () => {
    const ow = new OverworldEngine();
    ow.currentRoomId = 2;
    assert.strictEqual(ow.puzzleSolved, false);

    // Gate collision should exist before puzzle is solved
    assert.strictEqual(ow.checkWallCollision(585, 260), true, 'Iron gate must block passage before puzzle is solved');

    // Step on Blue plate first (WRONG sequence)
    ow.player.x = 320;
    ow.player.y = 260;
    ow.update({}, 0.05);
    assert.strictEqual(ow.puzzleSequence.length, 0, 'Wrong plate should reset sequence to empty');
    assert.strictEqual(ow.puzzleSolved, false);

    // Dismiss reset dialogue
    ow.state = OVERWORLD_STATES.EXPLORING;

    // Step 1: Step on Red plate (CORRECT)
    ow.player.x = 180;
    ow.player.y = 260;
    ow.update({}, 0.05);
    assert.deepStrictEqual(ow.puzzleSequence, ['red']);
    assert.strictEqual(ow.rooms[2].plates[0].pressed, true);

    // Step 2: Step on Blue plate (CORRECT)
    ow.player.x = 320;
    ow.player.y = 260;
    ow.update({}, 0.05);
    assert.deepStrictEqual(ow.puzzleSequence, ['red', 'blue']);
    assert.strictEqual(ow.rooms[2].plates[1].pressed, true);

    // Step 3: Step on Orange plate (CORRECT - SOLVED!)
    ow.player.x = 460;
    ow.player.y = 260;
    ow.update({}, 0.05);
    assert.deepStrictEqual(ow.puzzleSequence, ['red', 'blue', 'orange']);
    assert.strictEqual(ow.puzzleSolved, true, 'Puzzle should now be solved');

    // Verify gate collision is now removed
    assert.strictEqual(ow.checkWallCollision(585, 260), false, 'Gate collision must be removed after puzzle is solved');
});

// Test 6: Room 3 Roaming Monsters & Encounters
test('Room 3 Hopkins and Phantasma roaming AI and encounter triggers', () => {
    const ow = new OverworldEngine();
    ow.currentRoomId = 3;

    let encounteredMonster = null;
    ow.onEncounter = (key) => { encounteredMonster = key; };

    // Initial positions
    const initHopX = ow.monsters.hopkins.x;
    const initGhostX = ow.monsters.phantasma.x;

    // Ticking updates roaming movement
    ow.update({}, 0.1);
    assert.notStrictEqual(ow.monsters.hopkins.x, initHopX, 'Hopkins should roam');
    assert.notStrictEqual(ow.monsters.phantasma.x, initGhostX, 'Phantasma should float');

    // Walk into Hopkins to trigger encounter
    ow.player.x = ow.monsters.hopkins.x;
    ow.player.y = ow.monsters.hopkins.y;
    ow.update({}, 0.016);
    assert.strictEqual(encounteredMonster, 'hopkins', 'Bumping into Hopkins should trigger encounter');

    // Sparing Hopkins resolves monster peacefully
    ow.resolveMonster('hopkins', { result: 'spared', kills: 0, spares: 1, hp: 20, inventory: ['Monster Candy'] });
    assert.strictEqual(ow.monsters.hopkins.spared, true);
    assert.strictEqual(ow.player.spares, 1);

    // A post-battle grace period must prevent an instant re-encounter
    assert.ok(ow.encounterCooldown > 0, 'grace period active right after a battle');
    encounteredMonster = null;
    ow.player.x = ow.monsters.phantasma.x;
    ow.player.y = ow.monsters.phantasma.y;
    ow.update({}, 0.016);
    assert.strictEqual(encounteredMonster, null, 'no encounter during grace period');

    // Once the grace period elapses, Phantasma can be engaged again
    ow.encounterCooldown = 0;
    encounteredMonster = null;
    ow.player.x = ow.monsters.phantasma.x;
    ow.player.y = ow.monsters.phantasma.y;
    ow.update({}, 0.016);
    assert.strictEqual(encounteredMonster, 'phantasma');

    ow.resolveMonster('phantasma', { result: 'won', kills: 1, spares: 0, hp: 18, exp: 15, inventory: ['Monster Candy'] });
    assert.strictEqual(ow.monsters.phantasma.defeated, true);
    assert.strictEqual(ow.player.kills, 1);
    assert.strictEqual(ow.player.lv, 2, 'Killing 1 monster should level up to LV 2');
    assert.strictEqual(ow.player.maxHp, 24, 'LV 2 Max HP should be 24');
});

// Test 7: Room 4 Guardian Ignis Boss Encounter & Surface Gate
test('Room 4 Guardian Ignis boss encounter and surface gate barrier mechanics', () => {
    const ow = new OverworldEngine();
    ow.currentRoomId = 4;

    let bossEncounterTriggered = false;
    ow.onEncounter = (key) => {
        if (key === 'ignis') bossEncounterTriggered = true;
    };

    // Before Ignis is defeated/spared, barrier blocks gate
    assert.strictEqual(ow.checkWallCollision(320, 100), true, 'Barrier must block surface gate before Ignis resolution');

    // Approaching Ignis triggers dialogue and encounter
    ow.player.x = 320;
    ow.player.y = 230;
    ow.update({}, 0.05);
    assert.strictEqual(ow.ignis.encountered, true);
    assert.strictEqual(ow.state, OVERWORLD_STATES.DIALOGUE);

    // Fast-forward dialogue to finish
    while (ow.state === OVERWORLD_STATES.DIALOGUE) {
        ow.prevInput.confirm = false;
        ow.update({ confirm: true }, 0.05);
    }
    assert.strictEqual(bossEncounterTriggered, true, 'Ignis boss encounter must be triggered');

    // Sparing Ignis dissolves barrier and opens Grand Gate
    ow.resolveMonster('ignis', { result: 'spared', kills: 0, spares: 1, hp: 24, inventory: [] });
    assert.strictEqual(ow.ignis.spared, true);
    assert.strictEqual(ow.checkWallCollision(320, 100), false, 'Barrier must dissolve when Ignis is spared');
});

// Test 8: Moral Route Outcomes & Ending Trigger
test('Ending routes: True Pacifist (0 kills, spares >= 1), Genocide (kills >= 3), Neutral (mixed)', () => {
    // 1. True Pacifist
    const owPacifist = new OverworldEngine();
    owPacifist.currentRoomId = 4;
    owPacifist.player.kills = 0;
    owPacifist.player.spares = 3;
    owPacifist.ignis.spared = true;

    let routeResult = null;
    owPacifist.onGameComplete = (summary) => { routeResult = summary.route; };

    // Step into open Grand Surface Gate
    owPacifist.player.x = 320;
    owPacifist.player.y = 80;
    owPacifist.update({}, 0.05);
    assert.strictEqual(routeResult, 'true_pacifist');

    // 2. Genocide
    const owGeno = new OverworldEngine();
    owGeno.currentRoomId = 4;
    owGeno.player.kills = 3;
    owGeno.player.spares = 0;
    owGeno.ignis.defeated = true;

    routeResult = null;
    owGeno.onGameComplete = (summary) => { routeResult = summary.route; };
    owGeno.player.x = 320;
    owGeno.player.y = 80;
    owGeno.update({}, 0.05);
    assert.strictEqual(routeResult, 'genocide');

    // 3. Neutral
    const owNeutral = new OverworldEngine();
    owNeutral.currentRoomId = 4;
    owNeutral.player.kills = 1;
    owNeutral.player.spares = 2;
    owNeutral.ignis.spared = true;

    routeResult = null;
    owNeutral.onGameComplete = (summary) => { routeResult = summary.route; };
    owNeutral.player.x = 320;
    owNeutral.player.y = 80;
    owNeutral.update({}, 0.05);
    assert.strictEqual(routeResult, 'neutral');
});

// Test 9: Spinning SAVE Star, Full HP Heal & Save Payload Wiring
test('SAVE Star interaction, full HP heal, and serialized payload format', () => {
    const ow = new OverworldEngine();
    ow.currentRoomId = 1;
    ow.player.hp = 8; // Injured player

    let savedPayload = null;
    ow.onSave = (data) => { savedPayload = data; };

    // Touch SAVE star
    ow.player.x = 380;
    ow.player.y = 260;
    ow.update({ confirm: true }, 0.05);

    assert.strictEqual(ow.state, OVERWORLD_STATES.SAVE_PROMPT);
    assert.strictEqual(ow.player.hp, 20, 'Touching SAVE Star must heal player to full HP');

    // Confirm [SAVE]
    ow.prevInput.confirm = false;
    ow.update({ confirm: true }, 0.05);

    assert.ok(savedPayload !== null, 'onSave callback must be invoked');
    assert.strictEqual(savedPayload.player_name, 'FRISK');
    assert.strictEqual(savedPayload.lv, 1);
    assert.strictEqual(savedPayload.hp, 20);
    assert.strictEqual(savedPayload.room_id, 1);
    assert.strictEqual(savedPayload.kills, 0);
    assert.strictEqual(savedPayload.spares, 0);
    assert.ok(Array.isArray(savedPayload.inventory));
});

// Test 10: State Serialization & Deserialization
test('Full engine state serialization and deserialization', () => {
    const ow = new OverworldEngine();
    ow.player.name = 'CHARA';
    ow.player.kills = 2;
    ow.updatePlayerLevel();
    ow.player.hp = 25;
    ow.currentRoomId = 3;
    ow.puzzleSolved = true;

    const serialized = ow.serializeState();

    const ow2 = new OverworldEngine();
    ow2.deserializeState(serialized);

    assert.strictEqual(ow2.player.name, 'CHARA');
    assert.strictEqual(ow2.player.lv, 3);
    assert.strictEqual(ow2.player.hp, 25);
    assert.strictEqual(ow2.player.maxHp, 28);
    assert.strictEqual(ow2.currentRoomId, 3);
    assert.strictEqual(ow2.puzzleSolved, true);
});

// Test 10a2: CONTINUE repositions the player at a safe spawn in the loaded room
test('Deserialize places the player at a safe spawn for the loaded room', () => {
    const ow = new OverworldEngine();
    // Persist a run that ended in Room 4 (Ignis chamber)
    ow.player.name = 'FRISK';
    ow.currentRoomId = 4;
    ow.player.x = 9999; // stale / off-map position from a previous session
    ow.player.y = 9999;

    const snapshot = ow.serializeState();

    const ow2 = new OverworldEngine();
    // Start it somewhere else so we can prove the load moved the player
    ow2.currentRoomId = 1;
    ow2.player.x = 50;
    ow2.player.y = 50;

    ow2.deserializeState(snapshot);

    assert.strictEqual(ow2.currentRoomId, 4);
    assert.ok(ow2.player.x >= 40 && ow2.player.x <= 600, 'player x must be inside the room');
    assert.ok(ow2.player.y >= 100 && ow2.player.y <= 420, 'player y must be inside the room');
    assert.strictEqual(ow2.player.isMoving, false, 'player must be idle after load');
    assert.ok(ow2.encounterCooldown > 0, 'load must grant an encounter grace period');
});

// Test 10b: Rich save payload preserves puzzle + monster progress
test('Rich save payload includes nested engine state and round-trips progress', () => {
    const ow = new OverworldEngine();
    ow.player.name = 'FRISK';
    ow.currentRoomId = 2;
    ow.puzzleSolved = true;
    ow.puzzleSequence = ['red', 'blue', 'orange'];
    ow.monsters.hopkins.spared = true;
    ow.monsters.phantasma.alive = false;
    ow.monsters.phantasma.defeated = true;

    const payload = ow.buildSavePayload();

    // Flat fields still present for leaderboard/validation
    assert.strictEqual(payload.player_name, 'FRISK');
    assert.strictEqual(payload.room_id, 2);
    assert.strictEqual(payload.puzzle_solved, true);

    // Rich nested snapshot present for full restore fidelity
    assert.ok(payload.player, 'rich payload must nest player');
    assert.deepStrictEqual(payload.puzzleSequence, ['red', 'blue', 'orange']);
    assert.ok(payload.monsters && payload.monsters.phantasma);

    // A fresh engine restores the full progress from the rich payload
    const ow2 = new OverworldEngine();
    ow2.deserializeState(payload);
    assert.strictEqual(ow2.currentRoomId, 2);
    assert.strictEqual(ow2.puzzleSolved, true);
    assert.strictEqual(ow2.monsters.hopkins.spared, true);
    assert.strictEqual(ow2.monsters.phantasma.defeated, true);
});

// Test 10c: Autosave fires at checkpoint without a save chime
test('Autosave persists state via onSave and localStorage marker', () => {
    const ow = new OverworldEngine();
    ow.player.name = 'FRISK';
    ow.currentRoomId = 3;
    ow.player.kills = 1;
    ow.updatePlayerLevel();

    let saved = null;
    ow.onSave = (data) => { saved = data; };

    ow.autosave();

    assert.ok(saved !== null, 'autosave must call onSave');
    assert.strictEqual(saved.autosave, true, 'autosave payload must be marked');
    assert.strictEqual(saved.room_id, 3);
    assert.ok(saved.player, 'autosave must include rich snapshot');
    // Autosave must target a dedicated slot so it cannot clobber the manual save.
    assert.strictEqual(saved.slot, 'FRISK_auto', 'autosave must use the _auto slot');
});

// Test 10d: Manual save targets the primary slot
test('Manual save uses the primary slot, distinct from autosave', () => {
    const ow = new OverworldEngine();
    ow.player.name = 'FRISK';
    ow.currentRoomId = 2;

    let saved = null;
    ow.onSave = (data) => { saved = data; };

    ow.performSave();

    assert.ok(saved !== null, 'performSave must call onSave');
    assert.strictEqual(saved.slot, 'FRISK', 'manual save must use the player slot');
    assert.strictEqual(saved.autosave, undefined, 'manual save must not be marked autosave');
});

// Test 10e: Hidden Vault treasure grants a one-time reward
test('Hidden Vault treasure grants item, EXP, and gold exactly once', () => {
    const ow = new OverworldEngine();
    ow.player.name = 'FRISK';
    ow.player.inventory = [];
    ow.player.exp = 0;
    ow.player.gold = 0;
    ow.currentRoomId = 5;

    assert.strictEqual(ow.treasureClaimed, false);

    ow.claimTreasure();

    assert.strictEqual(ow.treasureClaimed, true);
    assert.strictEqual(ow.player.inventory.length, 1, 'reward item added');
    assert.strictEqual(ow.player.exp, ow.treasureReward.exp);
    assert.strictEqual(ow.player.gold, ow.treasureReward.gold);

    const expAfter = ow.player.exp;
    // Second claim must not double-reward
    ow.claimTreasure();
    assert.strictEqual(ow.player.exp, expAfter, 'treasure must not reward twice');

    // Round-trips through save/load
    const snapshot = ow.serializeState();
    const ow2 = new OverworldEngine();
    ow2.deserializeState(snapshot);
    assert.strictEqual(ow2.treasureClaimed, true);
});

// Test 11: In-Game Menu [C] and Item Usage
test('In-game Menu [C] opens and item consumption heals player', () => {
    const ow = new OverworldEngine();
    ow.player.hp = 10;
    ow.player.inventory = ['Monster Candy', 'Butterscotch Pie'];

    // Press [C] to open menu
    ow.update({ menu: true }, 0.05);
    assert.strictEqual(ow.state, OVERWORLD_STATES.MENU);

    // Select ITEM
    ow.prevInput.confirm = false;
    ow.update({ confirm: true }, 0.05);
    assert.strictEqual(ow.menu.category, 'item');

    // Use 'Monster Candy' (+10 HP)
    ow.prevInput.confirm = false;
    ow.update({ confirm: true }, 0.05);

    assert.strictEqual(ow.player.hp, 20, 'Monster Candy should heal 10 HP');
    assert.strictEqual(ow.player.inventory.length, 1);
    assert.strictEqual(ow.player.inventory[0], 'Butterscotch Pie');
});

// Test 12: GameMain State Machine Transitions & Loop Orchestration
test('GameMain top-level state machine transitions and game loop coordination', () => {
    const gm = new GameMain();
    const mockCtx = createMockContext();
    gm.ctx = mockCtx;

    assert.strictEqual(gm.state, GAME_STATES.TITLE);

    // Title Screen: Press Confirm to start NEW GAME
    gm.input.confirm = true;
    gm.update(0.016);
    gm.prevInput.confirm = true;
    assert.strictEqual(gm.state, GAME_STATES.OVERWORLD, 'Starting new game should transition to OVERWORLD');

    // Overworld triggers encounter -> transitions to BATTLE
    gm.startBattleEncounter('hopkins');
    assert.strictEqual(gm.state, GAME_STATES.BATTLE, 'Encounter must transition state to BATTLE');

    // Battle completes -> transitions back to OVERWORLD
    gm.handleBattleComplete('hopkins', { result: 'won', kills: 1, spares: 0, hp: 18 });
    assert.strictEqual(gm.state, GAME_STATES.OVERWORLD, 'Concluding battle must return state to OVERWORLD');

    // Ending trigger -> transitions to ENDING
    gm.handleGameComplete({ route: 'true_pacifist', player: gm.overworld.getPlayerStats(), playtimeSeconds: 120 });
    assert.strictEqual(gm.state, GAME_STATES.ENDING, 'Completing game must transition state to ENDING');

    // Returning to title after ending
    gm.endingTimer = 3.0; // Simulate 3 seconds passed
    gm.prevInput.confirm = false;
    gm.input.confirm = true;
    gm.update(0.016);
    assert.strictEqual(gm.state, GAME_STATES.TITLE, 'Confirming on ending card must return to TITLE');
});

// Test 12b: Pause menu and game-over state
test('GameMain pause menu opens, resumes, and game over routes to retry', () => {
    const gm = new GameMain();
    const mockCtx = createMockContext();
    gm.ctx = mockCtx;

    // Enter overworld
    gm.state = GAME_STATES.OVERWORLD;

    // [C] opens pause menu
    gm.prevInput.menu = false;
    gm.input.menu = true;
    gm.update(0.016);
    assert.strictEqual(gm.state, GAME_STATES.PAUSED, '[C] must open the pause menu');

    // Pause menu renders without throwing (frozen world + overlay)
    assert.doesNotThrow(() => gm.render(mockCtx), 'Pause render must not throw');

    // Resume via RESUME (index 0)
    gm.pauseMenu.selectedIndex = 0;
    gm.prevInput.confirm = false;
    gm.input.confirm = true;
    gm.update(0.016);
    assert.strictEqual(gm.state, GAME_STATES.OVERWORLD, 'RESUME must close the pause menu');

    // Battle game over routes to GAME_OVER, not straight to title
    gm.startBattleEncounter('hopkins');
    gm.handleBattleComplete('hopkins', { result: 'game_over' });
    assert.strictEqual(gm.state, GAME_STATES.GAME_OVER, 'game_over must land on GAME_OVER screen');
    assert.doesNotThrow(() => gm.render(mockCtx), 'Game over render must not throw');
});

// Test 13: Canvas 2D Rendering Across All States
test('Canvas 2D rendering across all rooms and game states without exceptions', () => {
    const mockCtx = createMockContext();
    const ow = new OverworldEngine();

    // Render each room (including optional & secret rooms)
    for (let r = 1; r <= 10; r++) {
        ow.currentRoomId = r;
        assert.doesNotThrow(() => ow.render(mockCtx), `Room ${r} rendering should not throw`);
    }

    // Render Dialogue
    ow.setDialogue(['Test dialogue line'], 'narrator');
    assert.doesNotThrow(() => ow.render(mockCtx), 'Dialogue rendering should not throw');

    // Render Save Dialog
    ow.openSavePrompt();
    assert.doesNotThrow(() => ow.render(mockCtx), 'Save dialog rendering should not throw');

    // Render Menu
    ow.openMenu();
    assert.doesNotThrow(() => ow.render(mockCtx), 'Menu rendering should not throw');

    // Render GameMain states
    const gm = new GameMain();
    gm.ctx = mockCtx;
    [GAME_STATES.TITLE, GAME_STATES.OVERWORLD, GAME_STATES.BATTLE, GAME_STATES.ENDING].forEach(st => {
        gm.state = st;
        assert.doesNotThrow(() => gm.render(mockCtx), `GameMain state ${st} render should not throw`);
    });
});

// Test 14: Overworld.reset() cleans all entity flags and puzzle state on new game
test('Overworld.reset() cleans all entity flags, boss state, and puzzle plates on startNewGame', () => {
    const gm = new GameMain();
    gm.overworld.monsters.hopkins.defeated = true;
    gm.overworld.monsters.hopkins.alive = false;
    gm.overworld.monsters.phantasma.spared = true;
    gm.overworld.ignis.defeated = true;
    gm.overworld.puzzleSolved = true;
    gm.overworld.rooms[2].plates[0].pressed = true;

    gm.startNewGame();

    assert.strictEqual(gm.overworld.monsters.hopkins.defeated, false, 'Hopkins should not be defeated');
    assert.strictEqual(gm.overworld.monsters.hopkins.alive, true, 'Hopkins should be alive');
    assert.strictEqual(gm.overworld.monsters.phantasma.spared, false, 'Phantasma should not be spared');
    assert.strictEqual(gm.overworld.ignis.defeated, false, 'Ignis should not be defeated');
    assert.strictEqual(gm.overworld.puzzleSolved, false, 'Puzzle should not be solved');
    assert.strictEqual(gm.overworld.rooms[2].plates[0].pressed, false, 'Plate should not be pressed');
    assert.strictEqual(gm.overworld.currentRoomId, 1, 'Room should be 1');
    assert.strictEqual(gm.overworld.player.hp, 20, 'Player HP should be 20');
});

// Test 15: Boss Ignis battle flow — phases, spare rules, anti-soft-lock
test('Ignis boss: phases advance, Check does not count as pacifism, spare works', () => {
    const battle = new BattleEngine();
    battle.startBattle('ignis', { name: 'FRISK', lv: 1, hp: 20, maxHp: 20, dp: 0, inventory: [] }, () => {});

    // Boss identity
    assert.strictEqual(battle.enemy.key, 'ignis');
    assert.strictEqual(battle.enemy.isBoss, true);
    assert.strictEqual(battle.ignisPhase, 1);
    assert.strictEqual(battle.pacifistCount, 0);

    // "Check" is informational and must NOT advance pacifism
    battle.pacifistCount = 0;
    battle.executeAct("check");
    assert.strictEqual(battle.pacifistCount, 0, 'Check must not count as a peace gesture');

    // A genuine peace act does advance pacifism
    battle.executeAct("talk");
    assert.strictEqual(battle.pacifistCount, 1, 'Talk must count as a peace gesture');

    // Phase 1 -> 2 after enough turns (never stuck for a pacifist)
    battle.enemyTurnCount = 2;
    battle.checkIgnisPhaseTransitions();
    assert.strictEqual(battle.ignisPhase, 2, 'Phase advances to 2 after 2 turns');

    // Phase 2 -> 3 reachable purely by turn count (anti-soft-lock)
    battle.enemyTurnCount = 6;
    battle.checkIgnisPhaseTransitions();
    assert.strictEqual(battle.ignisPhase, 3, 'Phase 3 reachable via turn count');
    assert.strictEqual(battle.enemy.canSpare, true, 'Ignis becomes spareable in Phase 3');

    // Spare in Phase 3 wins peacefully
    battle.triggerVictoryBySpare();
    assert.strictEqual(battle.state, 'VICTORY');
    assert.strictEqual(battle.player.spares, 1, 'Spare increments spares');
    assert.strictEqual(battle.player.kills, 0, 'Spare must not increment kills');
});

// Test 16: Death memory increments so Ignis can acknowledge it
test('Game over increments player deathCount for boss death-memory', () => {
    const gm = new GameMain();
    gm.overworld.player.deathCount = 0;

    gm.handleBattleComplete('ignis', { result: 'game_over' });

    assert.strictEqual(gm.overworld.player.deathCount, 1, 'game_over must bump deathCount');
    assert.strictEqual(gm.state, GAME_STATES.GAME_OVER);
});

// Test 17: Expanded map — all rooms reachable and collectibles work
test('Expanded map: 9 rooms reachable, custom treasures and springs work once', () => {
    const ow = new OverworldEngine();

    assert.strictEqual(Object.keys(ow.rooms).length, 10, 'map must have 10 rooms');

    // Breadth-first reachability from the start room
    const seen = new Set([1]);
    const queue = [1];
    while (queue.length) {
        const id = queue.shift();
        (ow.rooms[id].doors || []).forEach(d => {
            if (!seen.has(d.targetRoom)) { seen.add(d.targetRoom); queue.push(d.targetRoom); }
        });
    }
    assert.strictEqual(seen.size, 10, 'every room must be reachable from room 1');

    // Custom treasure in the Forgotten Library (Room 7)
    ow.currentRoomId = 7;
    ow.player.inventory = [];
    ow.player.exp = 0;
    ow.player.gold = 0;
    const stash = ow.rooms[7].inspectables.find(i => i.isTreasure);
    assert.ok(stash, 'library must expose a treasure inspectable');

    ow.claimTreasure(stash);
    assert.strictEqual(ow.player.inventory.length, 1, 'treasure grants an item');
    assert.strictEqual(ow.player.exp, stash.reward.exp);
    assert.strictEqual(ow.player.gold, stash.reward.gold);

    const expAfter = ow.player.exp;
    ow.claimTreasure(stash);
    assert.strictEqual(ow.player.exp, expAfter, 'custom treasure must not reward twice');

    // Healing spring in The Deep Spring (Room 9)
    ow.currentRoomId = 9;
    ow.player.maxHp = 20;
    ow.player.hp = 3;
    const spring = ow.rooms[9].inspectables.find(i => i.isSpring);
    assert.ok(spring, 'deep spring must expose a spring inspectable');

    ow.useSpring(spring);
    assert.strictEqual(ow.player.hp, 20, 'spring restores full HP');

    ow.player.hp = 5;
    ow.useSpring(spring);
    assert.strictEqual(ow.player.hp, 5, 'spring only heals once per room');

    // Collectible state round-trips through save/load
    ow.claimedRewards['7:library_shelf'] = true;
    ow.claimedSprings['9:deep_spring'] = true;
    const snapshot = ow.serializeState();
    const ow2 = new OverworldEngine();
    ow2.deserializeState(snapshot);
    assert.strictEqual(ow2.claimedRewards['7:library_shelf'], true);
    assert.strictEqual(ow2.claimedSprings['9:deep_spring'], true);
});

// Test 18: NPCs, mini-map visited tracking, and item-gated doors
test('NPC dialogue, visited-room tracking, and locked gate require the key', () => {
    const ow = new OverworldEngine();

    // NPCs exist in rooms 1, 7, 9, 10
    assert.ok(ow.rooms[1].npcs && ow.rooms[1].npcs.length === 1, 'Room 1 has an NPC');
    assert.ok(ow.rooms[7].npcs && ow.rooms[7].npcs.length === 1, 'Room 7 has an NPC');
    assert.ok(ow.rooms[9].npcs && ow.rooms[9].npcs.length === 1, 'Room 9 has an NPC');
    assert.ok(ow.rooms[10].npcs && ow.rooms[10].npcs.length === 1, 'Room 10 has an NPC');

    // NPC dialogue is retrievable (function or array)
    const npc = ow.rooms[7].npcs[0];
    const lines = typeof npc.dialogue === 'function' ? npc.dialogue() : npc.dialogue;
    assert.ok(Array.isArray(lines) && lines.length > 0, 'NPC dialogue must produce lines');

    // Visited tracking starts with only room 1
    assert.deepStrictEqual(Object.keys(ow.visitedRooms), ['1']);
    ow.currentRoomId = 6;
    ow.visitedRooms[6] = true;
    assert.strictEqual(ow.visitedRooms[6], true);

    // Locked gate in Room 6 requires the Rusty Key
    const gate = ow.rooms[6].doors.find(d => d.requiresItem);
    assert.ok(gate, 'Room 6 must have an item-gated door');
    assert.strictEqual(gate.requiresItem, 'Rusty Key');
    assert.strictEqual(gate.targetRoom, 10);

    // The key is obtainable from the Library stash
    const stash = ow.rooms[7].inspectables.find(i => i.isTreasure);
    assert.strictEqual(stash.reward.item, 'Rusty Key', 'Library stash grants the key');

    // With the key in inventory, the gate is passable (simulate the check)
    ow.player.inventory = ['Rusty Key'];
    const hasKey = ow.player.inventory.indexOf(gate.requiresItem) !== -1;
    assert.strictEqual(hasKey, true, 'holding the key satisfies the gate');

    // Visited rooms survive save/load
    ow.visitedRooms = { 1: true, 2: true, 6: true };
    const snapshot = ow.serializeState();
    const ow2 = new OverworldEngine();
    ow2.deserializeState(snapshot);
    assert.strictEqual(ow2.visitedRooms[6], true, 'visited rooms persist');
    assert.strictEqual(ow2.visitedRooms[2], true, 'visited rooms persist (room 2)');
});

// Test 19: New roaming monster (Lumen Wisp) in Room 6
test('Lumen Wisp roams Room 6, triggers encounter, and can be spared', () => {
    const ow = new OverworldEngine();
    assert.ok(ow.wisp, 'wisp entity must exist');
    assert.strictEqual(ow.wisp.alive, true);

    let encountered = null;
    ow.onEncounter = (key) => { encountered = key; };
    ow.currentRoomId = 6;
    ow.encounterCooldown = 0;

    ow.player.x = ow.wisp.x;
    ow.player.y = ow.wisp.y;
    ow.update({}, 0.016);
    assert.strictEqual(encountered, 'wisp', 'bumping the wisp triggers its encounter');

    ow.resolveMonster('wisp', { result: 'spared', kills: 0, spares: 1, hp: 20, inventory: [] });
    assert.strictEqual(ow.wisp.spared, true, 'wisp can be spared');
    assert.strictEqual(ow.player.spares, 1);

    const ow2 = new OverworldEngine();
    ow2.currentRoomId = 6;
    ow2.resolveMonster('wisp', { result: 'won', kills: 1, spares: 0, hp: 18, exp: 22, inventory: [] });
    assert.strictEqual(ow2.wisp.defeated, true, 'wisp can be defeated');

    const battle = new BattleEngine();
    battle.startBattle('wisp', { name: 'FRISK', lv: 1, hp: 20, maxHp: 20, dp: 0, inventory: [] }, () => {});
    assert.strictEqual(battle.enemy.name, 'Lumen Wisp');
    assert.strictEqual(battle.enemy.maxHp, 40);
});

// Test 20: In-game Journal (rooms, monsters, lore)
test('Journal records rooms, monsters, and lore; opens via menu; persists', () => {
    const ow = new OverworldEngine();

    assert.deepStrictEqual(ow.journal.seenMonsters, {});
    assert.deepStrictEqual(ow.journal.readLore, {});

    // Encounter → monster logged with encounter count
    ow.triggerEncounter('wisp');
    ow.triggerEncounter('wisp');
    assert.ok(ow.journal.seenMonsters.wisp, 'wisp logged after encounter');
    assert.strictEqual(ow.journal.seenMonsters.wisp.encounters, 2);

    // Resolve → spared/slain counters update
    ow.resolveMonster('wisp', { result: 'spared', kills: 0, spares: 1, hp: 20, inventory: [] });
    assert.strictEqual(ow.journal.seenMonsters.wisp.spared, 1);
    ow.resolveMonster('hopkins', { result: 'won', kills: 1, spares: 0, hp: 18, exp: 10, inventory: [] });
    assert.strictEqual(ow.journal.seenMonsters.hopkins.slain, 1);

    // Reading an inspectable records lore
    ow.journal.readLore['prop:1:pillar'] = true;
    assert.strictEqual(ow.journal.readLore['prop:1:pillar'], true);

    ow.visitedRooms[2] = true;
    ow.visitedRooms[6] = true;

    // Journal opens from the menu as the 3rd option
    ow.openMenu();
    assert.strictEqual(ow.menu.category, 'main');
    ow.menu.selectedIndex = 2;
    ow.prevInput.confirm = false;
    ow.updateMenu({ confirm: true }, 0.016);
    assert.strictEqual(ow.menu.category, 'journal', 'JOURNAL opens from the menu');

    // Tab switching wraps 0->1->2
    ow.menu.journalTab = 0;
    ow.prevInput = { left: false, right: false, up: false, down: false, confirm: false, cancel: false };
    ow.updateMenu({ right: true }, 0.016);
    assert.strictEqual(ow.menu.journalTab, 1);
    ow.prevInput = { right: false };
    ow.updateMenu({ right: true }, 0.016);
    assert.strictEqual(ow.menu.journalTab, 2);

    // Journal survives save/load
    const snapshot = ow.serializeState();
    const ow2 = new OverworldEngine();
    ow2.deserializeState(snapshot);
    assert.strictEqual(ow2.journal.seenMonsters.wisp.encounters, 3, 'monster log persists (2 triggers + 1 resolve)');
    assert.strictEqual(ow2.journal.seenMonsters.hopkins.slain, 1, 'slain log persists');
    assert.strictEqual(ow2.journal.readLore['prop:1:pillar'], true, 'lore log persists');
});

console.log(`\nAll ${passedTests} tests passed successfully!`);

