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

    // Defeating Phantasma removes ghost from overworld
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

// Test 13: Canvas 2D Rendering Across All States
test('Canvas 2D rendering across all rooms and game states without exceptions', () => {
    const mockCtx = createMockContext();
    const ow = new OverworldEngine();

    // Render each room
    for (let r = 1; r <= 4; r++) {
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

console.log(`\nAll ${passedTests} tests passed successfully!`);

