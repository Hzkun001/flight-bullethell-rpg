# Pixel Game Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete, production-ready Undertale-style 2D Pixel RPG with a 60 FPS HTML5 Canvas engine, deep bullet-hell dodging, moral choice mechanics, and FlightPHP 3.x dual-persistence backend.

**Architecture:** The frontend is a modular, zero-framework Canvas game engine with fixed-timestep physics, dual hitboxes (3px core, 14px graze), 4 harmonic bullet color rules (White, Cyan, Orange, Green), two Soul modes (Red 8-way and Blue Gravity jump), and authentic game-feel juice (hit-stop, directional screen shake, dynamic box morphing). The backend is constructed strictly to FlightPHP skeleton rules: Dice DI, Twig templates with CSP nonces, REST API for save/load/leaderboard, and a concurrency-safe `SaveRepository` with automatic database or atomic JSON file fallback.

**Tech Stack:** PHP 8.2+, FlightPHP 3.x, Twig, Dice DI, HTML5 Canvas, Web Audio API, PHPUnit, PHPStan level 8.

**Spec:** `docs/superpowers/specs/2026-09-15-pixel-game-design.md`

## Global Constraints
- No `Flight::` facade in application code (controllers, services, middleware) — inject `flight\Engine` and services via Dice.
- No `$_ENV` outside bootstrap — use `App\Utils\Config` and `$app->request()`.
- PSR-4 namespaces: `App\Controller`, `App\Service`, `App\Utils`.
- Strict CSP compliance: all inline scripts must use `nonce="{{ csp_nonce }}"`.
- Dual persistence: when PDO SQLite or MySQL drivers are unavailable on the CLI environment, smoothly fall back to atomic JSON file storage under `app/storage/saves/` with `flock` file locking.
- Maintain PHPStan level 8 compliance and green PHPUnit suite throughout.

---

### Task 1: Save Integrity & Mathematical Validation (`GameIntegrityValidator`)

**Files:**
- Create: `app/Service/GameIntegrityValidator.php`
- Test: `tests/Unit/GameIntegrityValidatorTest.php`

**Interfaces:**
- Produces:
  - `GameIntegrityValidator::calculateMaxHp(int $lv): int`
  - `GameIntegrityValidator::validateSaveState(array $data): array{valid: bool, errors: list<string>}`
  - `GameIntegrityValidator::generateSignature(array $data, string $secret): string`
  - `GameIntegrityValidator::verifySignature(array $data, string $secret): bool`

- [ ] **Step 1: Write the failing test**

```php
<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Service\GameIntegrityValidator;
use PHPUnit\Framework\TestCase;

class GameIntegrityValidatorTest extends TestCase
{
    private GameIntegrityValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new GameIntegrityValidator('secret-test-key');
    }

    public function testMaxHpCalculation(): void
    {
        $this->assertSame(20, $this->validator->calculateMaxHp(1));
        $this->assertSame(24, $this->validator->calculateMaxHp(2));
        $this->assertSame(28, $this->validator->calculateMaxHp(3));
    }

    public function testValidPacifistSaveState(): void
    {
        $data = [
            'player_name' => 'FRISK',
            'lv' => 1,
            'exp' => 0,
            'hp' => 20,
            'max_hp' => 20,
            'room_id' => 1,
            'kills' => 0,
            'spares' => 0,
            'playtime_seconds' => 45,
            'inventory' => ['Monster Candy'],
        ];

        $result = $this->validator->validateSaveState($data);
        $this->assertTrue($result['valid']);
        $this->assertEmpty($result['errors']);
    }

    public function testRejectsInconsistentPacifistStats(): void
    {
        $data = [
            'player_name' => 'FRISK',
            'lv' => 5, // Invalid: LV > 1 when kills == 0
            'exp' => 0,
            'hp' => 20,
            'max_hp' => 20,
            'room_id' => 1,
            'kills' => 0,
            'spares' => 0,
            'playtime_seconds' => 45,
            'inventory' => [],
        ];

        $result = $this->validator->validateSaveState($data);
        $this->assertFalse($result['valid']);
        $this->assertContains('LV must be 1 when kills is 0', $result['errors']);
    }

    public function testSignatureGenerationAndVerification(): void
    {
        $data = [
            'player_name' => 'FRISK',
            'lv' => 1,
            'exp' => 0,
            'hp' => 20,
            'room_id' => 1,
        ];

        $sig = $this->validator->generateSignature($data, 'secret-test-key');
        $this->assertNotEmpty($sig);

        $data['signature'] = $sig;
        $this->assertTrue($this->validator->verifySignature($data, 'secret-test-key'));

        $data['hp'] = 999; // Tampered
        $this->assertFalse($this->validator->verifySignature($data, 'secret-test-key'));
    }
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `vendor/bin/phpunit tests/Unit/GameIntegrityValidatorTest.php`  
Expected: Class `App\Service\GameIntegrityValidator` not found.

- [ ] **Step 3: Write minimal implementation**

```php
<?php

declare(strict_types=1);

namespace App\Service;

class GameIntegrityValidator
{
    private string $secretKey;

    public function __construct(string $secretKey = 'undertale-flight-secret')
    {
        $this->secretKey = $secretKey;
    }

    public function calculateMaxHp(int $lv): int
    {
        $clampedLv = max(1, $lv);
        return 20 + ($clampedLv - 1) * 4;
    }

    /**
     * @param array<string, mixed> $data
     * @return array{valid: bool, errors: list<string>}
     */
    public function validateSaveState(array $data): array
    {
        $errors = [];

        $playerName = isset($data['player_name']) ? (string) $data['player_name'] : '';
        if (trim($playerName) === '' || strlen($playerName) > 20) {
            $errors[] = 'Player name must be between 1 and 20 characters';
        }

        $lv = isset($data['lv']) ? (int) $data['lv'] : 1;
        $kills = isset($data['kills']) ? (int) $data['kills'] : 0;
        $hp = isset($data['hp']) ? (int) $data['hp'] : 20;
        $expectedMaxHp = $this->calculateMaxHp($lv);

        if ($kills === 0 && $lv !== 1) {
            $errors[] = 'LV must be 1 when kills is 0';
        }

        if ($hp > $expectedMaxHp) {
            $errors[] = "HP cannot exceed maximum allowed HP ({$expectedMaxHp})";
        }

        if ($hp < 0) {
            $errors[] = 'HP cannot be negative';
        }

        $playtime = isset($data['playtime_seconds']) ? (int) $data['playtime_seconds'] : 0;
        if ($playtime < 0) {
            $errors[] = 'Playtime cannot be negative';
        }

        return [
            'valid' => count($errors) === 0,
            'errors' => $errors,
        ];
    }

    /**
     * @param array<string, mixed> $data
     */
    public function generateSignature(array $data, ?string $secret = null): string
    {
        $key = $secret ?? $this->secretKey;
        $signable = $data;
        unset($signable['signature']);
        ksort($signable);
        $serialized = (string) json_encode($signable);

        return hash_hmac('sha256', $serialized, $key);
    }

    /**
     * @param array<string, mixed> $data
     */
    public function verifySignature(array $data, ?string $secret = null): bool
    {
        if (!isset($data['signature']) || !is_string($data['signature'])) {
            return false;
        }

        $expected = $this->generateSignature($data, $secret);
        return hash_equals($expected, $data['signature']);
    }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `vendor/bin/phpunit tests/Unit/GameIntegrityValidatorTest.php`  
Expected: PASS (4 tests, 9 assertions).

- [ ] **Step 5: Commit**

```bash
git add app/Service/GameIntegrityValidator.php tests/Unit/GameIntegrityValidatorTest.php
git commit -m "feat: add GameIntegrityValidator service and unit tests"
```

---

### Task 2: Dual-Persistence Save Engine (`SaveRepository`)

**Files:**
- Create: `app/Service/SaveRepository.php`
- Test: `tests/Unit/SaveRepositoryTest.php`

**Interfaces:**
- Consumes: `App\Utils\Config`, `flight\database\SimplePdo` (optional)
- Produces:
  - `SaveRepository::save(string $slotName, array $data): bool`
  - `SaveRepository::load(string $slotName): ?array`
  - `SaveRepository::getLeaderboard(int $limit = 10): array`

- [ ] **Step 1: Write the failing test**

```php
<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Service\SaveRepository;
use App\Utils\Config;
use PHPUnit\Framework\TestCase;

class SaveRepositoryTest extends TestCase
{
    private string $storageDir;
    private SaveRepository $repository;

    protected function setUp(): void
    {
        $this->storageDir = sys_get_temp_dir() . '/flight_game_test_' . uniqid();
        mkdir($this->storageDir, 0777, true);

        $config = new Config(['database' => ['driver' => 'none']]);
        $this->repository = new SaveRepository($config, null, $this->storageDir);
    }

    protected function tearDown(): void
    {
        $files = glob($this->storageDir . '/*');
        if (is_array($files)) {
            foreach ($files as $file) {
                if (is_file($file)) {
                    unlink($file);
                }
            }
        }
        if (is_dir($this->storageDir)) {
            rmdir($this->storageDir);
        }
    }

    public function testSaveAndLoadFileFallback(): void
    {
        $payload = [
            'player_name' => 'CHARA',
            'lv' => 1,
            'hp' => 20,
            'room_id' => 2,
            'kills' => 0,
            'spares' => 1,
            'playtime_seconds' => 120,
            'updated_at' => time(),
        ];

        $saved = $this->repository->save('chara_slot', $payload);
        $this->assertTrue($saved);

        $loaded = $this->repository->load('chara_slot');
        $this->assertNotNull($loaded);
        $this->assertSame('CHARA', $loaded['player_name']);
        $this->assertSame(2, $loaded['room_id']);
    }

    public function testLoadNonExistentReturnsNull(): void
    {
        $this->assertNull($this->repository->load('ghost_slot'));
    }

    public function testLeaderboardSorting(): void
    {
        $this->repository->save('player1', [
            'player_name' => 'ALICE',
            'kills' => 0,
            'playtime_seconds' => 200,
            'updated_at' => time(),
        ]);
        $this->repository->save('player2', [
            'player_name' => 'BOB',
            'kills' => 0,
            'playtime_seconds' => 100, // Faster run
            'updated_at' => time(),
        ]);

        $board = $this->repository->getLeaderboard(5);
        $this->assertCount(2, $board);
        $this->assertSame('BOB', $board[0]['player_name']);
    }
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `vendor/bin/phpunit tests/Unit/SaveRepositoryTest.php`  
Expected: Class `App\Service\SaveRepository` not found.

- [ ] **Step 3: Write minimal implementation**

```php
<?php

declare(strict_types=1);

namespace App\Service;

use App\Utils\Config;
use flight\database\SimplePdo;
use Throwable;

class SaveRepository
{
    private Config $config;
    private ?SimplePdo $pdo;
    private string $storagePath;

    public function __construct(Config $config, ?SimplePdo $pdo = null, ?string $storagePath = null)
    {
        $this->config = $config;
        $this->pdo = $pdo;
        $this->storagePath = $storagePath ?? dirname(__DIR__, 2) . '/app/storage/saves';

        if (!is_dir($this->storagePath)) {
            @mkdir($this->storagePath, 0775, true);
        }
    }

    /**
     * @param array<string, mixed> $data
     */
    public function save(string $slotName, array $data): bool
    {
        $safeSlot = preg_replace('/[^a-zA-Z0-9_-]/', '', $slotName);
        if ($safeSlot === null || $safeSlot === '') {
            return false;
        }

        $data['slot_name'] = $safeSlot;
        $data['updated_at'] = time();

        // Database write if PDO available and operational
        if ($this->pdo !== null) {
            try {
                $stmt = $this->pdo->prepare(
                    'INSERT INTO game_saves (slot_name, player_name, lv, kills, spares, room_id, playtime_seconds, save_data, updated_at)
                     VALUES (:slot, :player, :lv, :kills, :spares, :room, :playtime, :data, :updated)
                     ON DUPLICATE KEY UPDATE
                     player_name = :player2, lv = :lv2, kills = :kills2, spares = :spares2, room_id = :room2, playtime_seconds = :playtime2, save_data = :data2, updated_at = :updated2'
                );
                $encoded = (string) json_encode($data);
                $stmt->execute([
                    ':slot' => $safeSlot,
                    ':player' => (string) ($data['player_name'] ?? 'HUMAN'),
                    ':lv' => (int) ($data['lv'] ?? 1),
                    ':kills' => (int) ($data['kills'] ?? 0),
                    ':spares' => (int) ($data['spares'] ?? 0),
                    ':room' => (int) ($data['room_id'] ?? 1),
                    ':playtime' => (int) ($data['playtime_seconds'] ?? 0),
                    ':data' => $encoded,
                    ':updated' => time(),
                    ':player2' => (string) ($data['player_name'] ?? 'HUMAN'),
                    ':lv2' => (int) ($data['lv'] ?? 1),
                    ':kills2' => (int) ($data['kills'] ?? 0),
                    ':spares2' => (int) ($data['spares'] ?? 0),
                    ':room2' => (int) ($data['room_id'] ?? 1),
                    ':playtime2' => (int) ($data['playtime_seconds'] ?? 0),
                    ':data2' => $encoded,
                    ':updated2' => time(),
                ]);
                return true;
            } catch (Throwable $e) {
                // Fall through to JSON file storage
            }
        }

        // Concurrency-safe atomic file persistence
        $filePath = $this->storagePath . '/' . $safeSlot . '.json';
        $tempPath = $filePath . '.' . uniqid('tmp', true);
        $encoded = (string) json_encode($data, JSON_PRETTY_PRINT);

        $fp = @fopen($tempPath, 'wb');
        if ($fp === false) {
            return false;
        }

        if (flock($fp, LOCK_EX)) {
            fwrite($fp, $encoded);
            fflush($fp);
            flock($fp, LOCK_UN);
            fclose($fp);
            return rename($tempPath, $filePath);
        }

        fclose($fp);
        @unlink($tempPath);
        return false;
    }

    /**
     * @return array<string, mixed>|null
     */
    public function load(string $slotName): ?array
    {
        $safeSlot = preg_replace('/[^a-zA-Z0-9_-]/', '', $slotName);
        if ($safeSlot === null || $safeSlot === '') {
            return null;
        }

        if ($this->pdo !== null) {
            try {
                $stmt = $this->pdo->prepare('SELECT save_data FROM game_saves WHERE slot_name = :slot LIMIT 1');
                $stmt->execute([':slot' => $safeSlot]);
                $row = $stmt->fetch();
                if ($row && isset($row['save_data']) && is_string($row['save_data'])) {
                    $decoded = json_decode($row['save_data'], true);
                    if (is_array($decoded)) {
                        return $decoded;
                    }
                }
            } catch (Throwable $e) {
                // Fall through
            }
        }

        $filePath = $this->storagePath . '/' . $safeSlot . '.json';
        if (!file_exists($filePath)) {
            return null;
        }

        $content = @file_get_contents($filePath);
        if ($content === false) {
            return null;
        }

        $decoded = json_decode($content, true);
        return is_array($decoded) ? $decoded : null;
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function getLeaderboard(int $limit = 10): array
    {
        $entries = [];

        $files = glob($this->storagePath . '/*.json');
        if (is_array($files)) {
            foreach ($files as $file) {
                $raw = @file_get_contents($file);
                if ($raw !== false) {
                    $decoded = json_decode($raw, true);
                    if (is_array($decoded)) {
                        $entries[] = $decoded;
                    }
                }
            }
        }

        usort($entries, function (array $a, array $b): int {
            // Sort by kills asc (Pacifist first), then playtime asc
            $killsA = (int) ($a['kills'] ?? 0);
            $killsB = (int) ($b['kills'] ?? 0);
            if ($killsA !== $killsB) {
                return $killsA <=> $killsB;
            }

            $timeA = (int) ($a['playtime_seconds'] ?? PHP_INT_MAX);
            $timeB = (int) ($b['playtime_seconds'] ?? PHP_INT_MAX);
            return $timeA <=> $timeB;
        });

        return array_slice($entries, 0, $limit);
    }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `vendor/bin/phpunit tests/Unit/SaveRepositoryTest.php`  
Expected: PASS (3 tests, 5 assertions).

- [ ] **Step 5: Commit**

```bash
git add app/Service/SaveRepository.php tests/Unit/SaveRepositoryTest.php
git commit -m "feat: add SaveRepository dual persistence and unit tests"
```

---

### Task 3: Backend REST API & Web Controllers (`GameController` & `GameApiController`)

**Files:**
- Create: `app/Controller/GameController.php`
- Create: `app/Controller/GameApiController.php`
- Modify: `app/config/routes.php`
- Modify: `app/config/services.php`
- Test: `tests/Unit/GameControllerTest.php`
- Test: `tests/Unit/GameApiControllerTest.php`

**Interfaces:**
- Consumes: `flight\Engine`, `App\Service\SaveRepository`, `App\Service\GameIntegrityValidator`, `App\Utils\Config`
- Produces:
  - `GameController::index(): void`
  - `GameController::leaderboard(): void`
  - `GameApiController::loadSave(string $name): void`
  - `GameApiController::storeSave(): void`
  - `GameApiController::leaderboard(): void`

- [ ] **Step 1: Write the failing tests**

Create `tests/Unit/GameControllerTest.php`:
```php
<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Controller\GameController;
use App\Service\SaveRepository;
use App\Utils\Config;
use flight\Engine;
use PHPUnit\Framework\TestCase;

class GameControllerTest extends TestCase
{
    public function testIndexRendersTwigViewWithNonce(): void
    {
        $app = $this->createMock(Engine::class);
        $config = new Config(['app' => ['base_url' => '/']]);
        $repo = $this->createMock(SaveRepository::class);

        $app->method('get')->willReturnCallback(function (string $key) {
            return $key === 'csp_nonce' ? 'test-nonce-123' : null;
        });

        $app->expects($this->once())
            ->method('render')
            ->with(
                'game/index',
                $this->callback(function (array $params) {
                    return isset($params['csp_nonce']) && $params['csp_nonce'] === 'test-nonce-123'
                        && isset($params['title']);
                })
            );

        $controller = new GameController($app, $config, $repo);
        $controller->index();
    }
}
```

Create `tests/Unit/GameApiControllerTest.php`:
```php
<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Controller\GameApiController;
use App\Service\GameIntegrityValidator;
use App\Service\SaveRepository;
use flight\Engine;
use flight\net\Request;
use flight\net\Response;
use PHPUnit\Framework\TestCase;

class GameApiControllerTest extends TestCase
{
    public function testLoadSaveNotFoundReturns404(): void
    {
        $app = $this->createMock(Engine::class);
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator();

        $repo->method('load')->with('unknown')->willReturn(null);

        $app->expects($this->once())
            ->method('json')
            ->with(['error' => 'Save slot not found'], 404);

        $controller = new GameApiController($app, $repo, $validator);
        $controller->loadSave('unknown');
    }

    public function testStoreSaveValidPayload(): void
    {
        $app = $this->createMock(Engine::class);
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator();

        $request = $this->createMock(Request::class);
        $payload = [
            'player_name' => 'FRISK',
            'lv' => 1,
            'hp' => 20,
            'room_id' => 1,
            'kills' => 0,
            'spares' => 0,
            'playtime_seconds' => 10,
        ];
        $payload['signature'] = $validator->generateSignature($payload);
        $request->data = new \flight\util\Collection($payload);

        $app->method('request')->willReturn($request);
        $repo->method('save')->willReturn(true);

        $app->expects($this->once())
            ->method('json')
            ->with($this->callback(function (array $res) {
                return isset($res['success']) && $res['success'] === true;
            }), 200);

        $controller = new GameApiController($app, $repo, $validator);
        $controller->storeSave();
    }
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `vendor/bin/phpunit tests/Unit/GameControllerTest.php tests/Unit/GameApiControllerTest.php`  
Expected: Classes `GameController` and `GameApiController` not found.

- [ ] **Step 3: Write minimal implementation**

Create `app/Controller/GameController.php`:
```php
<?php

declare(strict_types=1);

namespace App\Controller;

use App\Service\SaveRepository;
use App\Utils\Config;
use flight\Engine;

class GameController
{
    private Engine $app;
    private Config $config;
    private SaveRepository $repository;

    public function __construct(Engine $app, Config $config, SaveRepository $repository)
    {
        $this->app = $app;
        $this->config = $config;
        $this->repository = $repository;
    }

    public function index(): void
    {
        $nonce = (string) $this->app->get('csp_nonce');
        $baseUrl = (string) $this->config->get('app.base_url', '/');

        $this->app->render('game/index', [
            'title' => 'UNDERTALE: The Sunken Ruins',
            'csp_nonce' => $nonce,
            'base_url' => $baseUrl,
        ]);
    }

    public function leaderboard(): void
    {
        $nonce = (string) $this->app->get('csp_nonce');
        $baseUrl = (string) $this->config->get('app.base_url', '/');
        $entries = $this->repository->getLeaderboard(20);

        $this->app->render('game/leaderboard', [
            'title' => 'Hall of Determination - Leaderboard',
            'csp_nonce' => $nonce,
            'base_url' => $baseUrl,
            'entries' => $entries,
        ]);
    }
}
```

Create `app/Controller/GameApiController.php`:
```php
<?php

declare(strict_types=1);

namespace App\Controller;

use App\Service\GameIntegrityValidator;
use App\Service\SaveRepository;
use flight\Engine;

class GameApiController
{
    private Engine $app;
    private SaveRepository $repository;
    private GameIntegrityValidator $validator;

    public function __construct(
        Engine $app,
        SaveRepository $repository,
        GameIntegrityValidator $validator
    ) {
        $this->app = $app;
        $this->repository = $repository;
        $this->validator = $validator;
    }

    public function loadSave(string $name): void
    {
        $save = $this->repository->load($name);
        if ($save === null) {
            $this->app->json(['error' => 'Save slot not found'], 404);
            return;
        }

        $this->app->json(['success' => true, 'data' => $save], 200);
    }

    public function storeSave(): void
    {
        $req = $this->app->request();
        $payload = $req->data->getData();

        if (!is_array($payload) || empty($payload)) {
            $raw = (string) $req->getBody();
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                $payload = $decoded;
            }
        }

        $validation = $this->validator->validateSaveState($payload);
        if (!$validation['valid']) {
            $this->app->json(['error' => 'Invalid save state', 'details' => $validation['errors']], 422);
            return;
        }

        $slotName = isset($payload['player_name']) ? (string) $payload['player_name'] : 'FRISK';
        $payload['signature'] = $this->validator->generateSignature($payload);

        $ok = $this->repository->save($slotName, $payload);
        if (!$ok) {
            $this->app->json(['error' => 'Failed to persist save state'], 500);
            return;
        }

        $this->app->json(['success' => true, 'slot' => $slotName], 200);
    }

    public function leaderboard(): void
    {
        $entries = $this->repository->getLeaderboard(15);
        $this->app->json(['success' => true, 'leaderboard' => $entries], 200);
    }
}
```

Update `app/config/services.php` to register `GameIntegrityValidator` and `SaveRepository` with Dice substitutions.
Update `app/config/routes.php` to register `/game`, `/leaderboard`, `/api/game/save/@name`, `/api/game/save`, and `/api/game/leaderboard`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `vendor/bin/phpunit tests/Unit/GameControllerTest.php tests/Unit/GameApiControllerTest.php`  
Expected: PASS (3 tests, 7 assertions).

- [ ] **Step 5: Commit**

```bash
git add app/Controller/GameController.php app/Controller/GameApiController.php app/config/routes.php app/config/services.php tests/Unit/GameControllerTest.php tests/Unit/GameApiControllerTest.php
git commit -m "feat: add GameController, GameApiController, routes, and services wiring"
```

---

### Task 4: Twig View Shell & Retro CRT Canvas Layout

**Files:**
- Create: `app/views/game/index.twig`
- Create: `app/views/game/leaderboard.twig`
- Modify: `app/views/layout.twig` (add link to Game in navbar)

**Interfaces:**
- Consumes: `csp_nonce`, `base_url`, `title` from `GameController`
- Produces: Responsive HTML5 canvas mount `#game-canvas`, CRT scanline styling, touch controls `#touch-controls` for mobile devices.

- [ ] **Step 1: Write `app/views/game/index.twig`**
Create `app/views/game/index.twig` with:
- Dedicated viewport container `640x480` (upscaled integer 2x from `320x240` retro canvas).
- Retro CRT vignette and scanline overlays with CSS.
- On-screen touch controller pad (D-Pad: Up, Down, Left, Right; Action buttons: [Z] Confirm, [X] Focus/Cancel, [C] Menu) styled with pixel borders.
- Script loading with `nonce="{{ csp_nonce }}"`.

- [ ] **Step 2: Write `app/views/game/leaderboard.twig`**
Create `app/views/game/leaderboard.twig` displaying Pacifist runs, speedrun times, LV, and ending achievements.

- [ ] **Step 3: Update `app/views/layout.twig`**
Add `<a href="{{ base_url }}game">Game</a>` and `<a href="{{ base_url }}leaderboard">Leaderboard</a>` to header nav.

- [ ] **Step 4: Verify rendering via PHPUnit**
Run: `composer test`  
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add app/views/game/index.twig app/views/game/leaderboard.twig app/views/layout.twig
git commit -m "feat: add Twig views for game canvas and leaderboard"
```

---

### Task 5: External Asset Pack & Retro Web Audio Synthesizer

**Files:**
- Create: `public/assets/sprites/` (PNG pixel art spritesheets)
- Create: `public/assets/js/audio-synth.js`
- Create: `public/assets/js/asset-manager.js`

**Interfaces:**
- Produces:
  - `AudioSynth.playBleep(characterType)`: Plays voice pitch ($120\text{Hz}$ to $480\text{Hz}$).
  - `AudioSynth.playChime(type)`: Graze chime ($880\text{Hz} \to 1760\text{Hz}$), Save jingle, Hit sound, Slash sound.
  - `AudioSynth.startBgm(theme)`: Procedural 8-bit pulse-wave arpeggio for Overworld, Battle tension, and Boss battle.
  - `AssetManager.loadAll()`: Preloads sprites and handles procedural canvas fallback if external images fail.

- [ ] **Step 1: Generate crisp retro pixel art spritesheets**
Create procedural / PNG spritesheets:
- `player.png`: 16x16 4-frame walk cycle in 4 directions.
- `hopkins.png`: 32x32 frog sprite with bobbing animation.
- `phantasma.png`: 32x32 ghost sprite with floating trail.
- `ignis.png`: 48x48 Guardian Boss with glowing lantern.
- `save_star.png`: 16x16 golden 4-point rotating star.
- `soul.png`: Red Heart, Blue Heart, and Graze halo.

- [ ] **Step 2: Implement `public/assets/js/audio-synth.js`**
Build the pure Web Audio API synthesizer for zero-dependency retro 8-bit sound chip emulation (Pulse waves, Triangle bass, Noise bursts, and Arpeggiated BGM).

- [ ] **Step 3: Implement `public/assets/js/asset-manager.js`**
Build image preloader with instant procedural canvas fallback ensuring the game never halts on slow networks.

- [ ] **Step 4: Verify in browser**
Open `/game`, verify audio initializes on user interaction (Z / Click) and assets resolve.

- [ ] **Step 5: Commit**
```bash
git add public/assets/
git commit -m "feat: add external spritesheets, AssetManager, and AudioSynth engine"
```

---

### Task 6: Canvas Bullet Engine, Graze Mechanics & Soul Physics

**Files:**
- Create: `public/assets/js/bullet-engine.js`

**Interfaces:**
- Consumes: `AudioSynth`
- Produces:
  - `BulletEngine.update(input, dt)`
  - `BulletEngine.render(ctx)`
  - `BulletEngine.spawnPattern(patternName, difficulty)`
  - `BulletEngine.setSoulMode('red' | 'blue')`

- [ ] **Step 1: Implement Fixed-Timestep Accumulator & Math**
Implement $\Delta t = 1/60$ fixed-step update loop with state interpolation and continuous swept-ray collision checks.

- [ ] **Step 2: Implement Dual Hitbox & Graze Sensor**
Implement 3px inner core and 14px outer graze ring. Calculate DP gain ($+2.5\%$) on new bullet grazes, fire white spark particles, and debounce by bullet ID.

- [ ] **Step 3: Implement 4-Color Bullet Rules**
Implement collision matrix:
- White: harmful.
- Cyan: harmless if stationary ($\|\mathbf{v}\| < 0.1$), harmful if moving.
- Orange: harmless if moving ($\|\mathbf{v}\| \ge 0.1$), harmful if stationary.
- Green: restores $+3$ HP.

- [ ] **Step 4: Implement Soul Physics: Red (Focus Mode) & Blue (Gravity & Variable Jump)**
- Red Soul: 8-way motion at 3.2px/frame; Focus key (Shift/X) reduces speed to 1.6px/frame and highlights core.
- Blue Soul: Gravity $0.42\text{ px/f}^2$ with variable jump height ($v_y = -7.2$ on press, truncated to $-2.0$ on early release).

- [ ] **Step 5: Implement Game Feel Juice**
- 4-frame hit-stop freeze on critical hits; 3-frame freeze on damage.
- Directional decaying screen shake: $\mathbf{S}(t) = A_0 e^{-\lambda t} [\cos\theta, \sin\theta]^T$.
- Dynamic box morphing with cubic easing: $f(t) = 3t^2 - 2t^3$.

- [ ] **Step 6: Commit**
```bash
git add public/assets/js/bullet-engine.js
git commit -m "feat: add BulletEngine with Graze, 4-color bullets, and dual soul modes"
```

---

### Task 7: Battle State Machine & Dialog System

**Files:**
- Create: `public/assets/js/battle-engine.js`

**Interfaces:**
- Consumes: `BulletEngine`, `AudioSynth`, `AssetManager`
- Produces:
  - `BattleEngine.startEncounter(enemyType, onComplete)`
  - `BattleEngine.update(input, dt)`
  - `BattleEngine.render(ctx)`

- [ ] **Step 1: Implement Turn State Machine**
Implement states: `ENCOUNTER_INTRO`, `MENU_SELECT`, `PLAYER_ATTACK` (timing bar minigame), `ACT_SELECT`, `ITEM_SELECT`, `MERCY_SELECT`, `ENEMY_TURN`, `VICTORY`, `GAME_OVER`.

- [ ] **Step 2: Implement Timing Reticle Strike Minigame (`[FIGHT]`)**
Horizontal timing gauge with sweeping reticle. Center hit triggers CRITICAL HIT with slash animation and damage popup.

- [ ] **Step 3: Implement ACT System & Yellow Name Spare Condition**
- Hopkins: `[Check]`, `[Ribbit Back]`, `[Compliment]`. Complimenting twice turns Hopkins's name glowing Yellow.
- Phantasma: `[Check]`, `[Tell Joke]`, `[Cheer]`. Cheering transforms tears into a Dapper Hat.
- Guardian Ignis: `[Talk]`, `[Plead]`, `[Reason]`, `[Refuse to Fight]`.

- [ ] **Step 4: Implement Tension/DP Spells & DEFEND**
- `[DEFEND]` cuts damage by $50\%$ and awards $+10$ DP.
- Spells: `Heal Prayer` (16 DP), `Pacify / Soothe` (32 DP, instant spare on pacified enemies), `Soul Cleave` (24 DP).

- [ ] **Step 5: Implement Guardian Ignis 3-Phase Boss Fight & Death Memory**
- Phase 1: Spiral fire & Cyan/Orange walls.
- Phase 2: Blue Soul gravity jump over rolling flame pillars.
- Phase 3: Hesitant fire avoiding player when HP < 5.
- Reloading from death triggers meta-dialogue ("You look like someone who has fallen before...").

- [ ] **Step 6: Commit**
```bash
git add public/assets/js/battle-engine.js
git commit -m "feat: add BattleEngine with timing attack, ACT system, DP spells, and boss phases"
```

---

### Task 8: Overworld Exploration Engine & Puzzle System

**Files:**
- Create: `public/assets/js/overworld-engine.js`
- Create: `public/assets/js/game-main.js`

**Interfaces:**
- Consumes: `BattleEngine`, `AudioSynth`, `AssetManager`
- Produces: Full game loop orchestrator initializing canvas, state transitions, saving to `/api/game/save`.

- [ ] **Step 1: Implement Overworld Grid Movement & Collision**
4-direction movement with walking animation, obstacle collision on stone walls, and room transition triggers.

- [ ] **Step 2: Build 4 Exploration Rooms**
- Room 1: The Petal Bed (starting flowerbed, golden SAVE star).
- Room 2: Hall of the Prism (3-plate switch puzzle: Red, Blue, Orange).
- Room 3: The Echoing Crossroad (roaming Hopkins & Phantasma sprites).
- Room 4: The Hearth Chamber (Guardian Ignis encounter).

- [ ] **Step 3: Connect SAVE Star to Backend FlightPHP API**
Spinning golden star opens SAVE prompt ("Filled with DETERMINATION"), sending serialized payload to `POST /api/game/save` and restoring HP to full.

- [ ] **Step 4: Implement Moral Route Tracker & Multiple Endings**
- True Pacifist: 0 kills, all spared.
- Neutral: mixed choices.
- Genocide/Fighter: all slain.
Displays custom ending cards and updates leaderboard.

- [ ] **Step 5: Commit**
```bash
git add public/assets/js/overworld-engine.js public/assets/js/game-main.js
git commit -m "feat: add OverworldEngine with 4 rooms, switch puzzle, and backend save wiring"
```

---

### Task 9: End-to-End Verification & Static Analysis (`composer check`)

**Files:**
- Verify: `tests/`
- Verify: `app/`
- Verify: `public/`

- [ ] **Step 1: Run PHPUnit test suite**
Run: `composer test`  
Expected: All tests pass.

- [ ] **Step 2: Run PHPStan static analysis**
Run: `composer analyse`  
Expected: Level 8 passed with 0 errors.

- [ ] **Step 3: Run full verification script**
Run: `composer check`  
Expected: 100% green tests and static analysis.

- [ ] **Step 4: Final commit and tag**
```bash
git add .
git commit -m "chore: complete Undertale-style pixel RPG game engine and backend verification"
```
