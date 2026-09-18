<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Controller\GameApiController;
use App\Service\GameIntegrityValidator;
use App\Service\SaveRepository;
use App\Utils\Config;
use flight\Engine;
use flight\Session;
use flight\net\Request;
use PHPUnit\Framework\TestCase;

class GameApiControllerTest extends TestCase
{
    public function testLoadSaveNotFoundReturns404(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json'])
            ->getMock();
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator();

        $repo->method('load')->with('unknown')->willReturn(null);

        $app->expects($this->once())
            ->method('json')
            ->with(['error' => 'Save slot not found'], 404);

        $session = $this->createMock(Session::class);
        $session->method("get")->willReturnCallback(function (string $k) {
            return $k === "owner_token" ? "test-token" : null;
        });
        $controller = new GameApiController($app, $repo, $validator, $session, new Config([]));
        $controller->loadSave('unknown');
    }

    public function testLoadSaveSuccessReturns200(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json'])
            ->getMock();
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator();

        $saveData = ['player_name' => 'FRISK', 'lv' => 1];
        $repo->method('load')->with('FRISK')->willReturn($saveData);

        $app->expects($this->once())
            ->method('json')
            ->with($this->callback(function (array $res) {
                return $res['success'] === true
                    && $res['is_owner'] === false
                    && $res['signature_valid'] === false
                    && $res['data'] === ['player_name' => 'FRISK', 'lv' => 1];
            }), 200);

        $session = $this->createMock(Session::class);
        $session->method("get")->willReturnCallback(function (string $k) {
            return $k === "owner_token" ? "test-token" : null;
        });
        $controller = new GameApiController($app, $repo, $validator, $session, new Config([]));
        $controller->loadSave('FRISK');
    }

    public function testLoadSaveOwnerAndSignatureFlags(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json'])
            ->getMock();
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator('test-secret');

        $saveData = [
            'player_name' => 'FRISK',
            'lv' => 1,
            'kills' => 0,
            'spares' => 0,
            'owner_token' => 'test-token',
        ];
        $saveData['signature'] = $validator->generateSignature($saveData);
        $repo->method('load')->with('FRISK')->willReturn($saveData);

        $app->expects($this->once())
            ->method('json')
            ->with($this->callback(function (array $res) {
                return $res['is_owner'] === true
                    && $res['signature_valid'] === true
                    && !isset($res['data']['owner_token']);
            }), 200);

        $session = $this->createMock(Session::class);
        $session->method("get")->willReturnCallback(function (string $k) {
            return $k === "owner_token" ? "test-token" : null;
        });
        $controller = new GameApiController($app, $repo, $validator, $session, new Config([]));
        $controller->loadSave('FRISK');
    }

    public function testSessionEndpointCreatesOwnerToken(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json'])
            ->getMock();
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator();

        $session = $this->createMock(Session::class);
        $session->method('get')->willReturn(null);
        $session->expects($this->once())
            ->method('set')
            ->with('owner_token', $this->callback(function ($token) {
                return is_string($token) && strlen($token) === 32;
            }));

        $app->expects($this->once())
            ->method('json')
            ->with($this->callback(function (array $res) {
                return $res['success'] === true
                    && isset($res['owner_token'])
                    && strlen($res['owner_token']) === 32;
            }), 200);

        $controller = new GameApiController($app, $repo, $validator, $session, new Config([]));
        $controller->session();
    }

    public function testStoreSaveValidPayload(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json', 'request'])
            ->getMock();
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

        $session = $this->createMock(Session::class);
        $session->method("get")->willReturnCallback(function (string $k) {
            return $k === "owner_token" ? "test-token" : null;
        });
        $controller = new GameApiController($app, $repo, $validator, $session, new Config([]));
        $controller->storeSave();
    }

    public function testStoreSaveInvalidPayloadReturns422(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json', 'request'])
            ->getMock();
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator();

        $request = $this->createMock(Request::class);
        // Invalid: lv 5 but kills 0 violates integrity rule
        $payload = [
            'player_name' => 'FRISK',
            'lv' => 5,
            'hp' => 20,
            'kills' => 0,
        ];
        $request->data = new \flight\util\Collection($payload);

        $app->method('request')->willReturn($request);

        $app->expects($this->once())
            ->method('json')
            ->with($this->callback(function (array $res) {
                return isset($res['error']) && $res['error'] === 'Invalid save state'
                    && isset($res['details']) && is_array($res['details']);
            }), 422);

        $session = $this->createMock(Session::class);
        $session->method("get")->willReturnCallback(function (string $k) {
            return $k === "owner_token" ? "test-token" : null;
        });
        $controller = new GameApiController($app, $repo, $validator, $session, new Config([]));
        $controller->storeSave();
    }

    public function testStoreSaveRepositoryFailureReturns500(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json', 'request'])
            ->getMock();
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator();

        $request = $this->createMock(Request::class);
        $payload = [
            'player_name' => 'FRISK',
            'lv' => 1,
            'hp' => 20,
            'kills' => 0,
        ];
        $request->data = new \flight\util\Collection($payload);

        $app->method('request')->willReturn($request);
        $repo->method('save')->willReturn(false);

        $app->expects($this->once())
            ->method('json')
            ->with(['error' => 'Failed to persist save state'], 500);

        $session = $this->createMock(Session::class);
        $session->method("get")->willReturnCallback(function (string $k) {
            return $k === "owner_token" ? "test-token" : null;
        });
        $controller = new GameApiController($app, $repo, $validator, $session, new Config([]));
        $controller->storeSave();
    }

    public function testStoreSaveDecodesRawJsonBody(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json', 'request'])
            ->getMock();
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator();

        $request = $this->createMock(Request::class);
        $request->data = new \flight\util\Collection([]);
        $payload = [
            'player_name' => 'CHARA',
            'lv' => 1,
            'hp' => 20,
            'kills' => 0,
        ];
        $request->method('getBody')->willReturn((string) json_encode($payload));

        $app->method('request')->willReturn($request);
        $repo->method('save')->willReturn(true);

        $app->expects($this->once())
            ->method('json')
            ->with(['success' => true, 'slot' => 'CHARA'], 200);

        $session = $this->createMock(Session::class);
        $session->method("get")->willReturnCallback(function (string $k) {
            return $k === "owner_token" ? "test-token" : null;
        });
        $controller = new GameApiController($app, $repo, $validator, $session, new Config([]));
        $controller->storeSave();
    }

    public function testLeaderboardReturnsEntries(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json', 'request'])
            ->getMock();
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator();

        $request = $this->createMock(Request::class);
        $request->query = new \flight\util\Collection([]);
        $app->method('request')->willReturn($request);

        $entries = [
            ['player_name' => 'FRISK', 'kills' => 0, 'playtime_seconds' => 50],
        ];
        $repo->expects($this->once())
            ->method('getLeaderboard')
            ->with(15, null)
            ->willReturn($entries);

        $app->expects($this->once())
            ->method('json')
            ->with(['success' => true, 'leaderboard' => $entries], 200);

        $session = $this->createMock(Session::class);
        $session->method("get")->willReturnCallback(function (string $k) {
            return $k === "owner_token" ? "test-token" : null;
        });
        $controller = new GameApiController($app, $repo, $validator, $session, new Config([]));
        $controller->leaderboard();
    }

    public function testStoreSaveAndLoadPreservesSignatureVerification(): void
    {
        $tempDir = sys_get_temp_dir() . '/flight_game_test_' . uniqid();
        @mkdir($tempDir, 0775, true);

        $config = new Config(['game' => ['storage_path' => $tempDir]]);
        $repo = new SaveRepository($config, null, $tempDir);
        $validator = new GameIntegrityValidator('custom-test-secret');

        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json', 'request'])
            ->getMock();

        $payload = [
            'player_name' => 'FRISK',
            'lv' => 1,
            'hp' => 20,
            'room_id' => 1,
            'kills' => 0,
            'spares' => 0,
            'playtime_seconds' => 10,
        ];

        $request = $this->createMock(Request::class);
        $request->data = new \flight\util\Collection($payload);

        $app->method('request')->willReturn($request);
        $app->expects($this->once())
            ->method('json')
            ->with(['success' => true, 'slot' => 'FRISK'], 200);

        $session = $this->createMock(Session::class);
        $session->method("get")->willReturnCallback(function (string $k) {
            return $k === "owner_token" ? "test-token" : null;
        });
        $controller = new GameApiController($app, $repo, $validator, $session, new Config([]));
        $controller->storeSave();

        $loaded = $repo->load('FRISK');
        $this->assertNotNull($loaded);
        $this->assertSame('FRISK', $loaded['slot_name']);
        $this->assertArrayHasKey('updated_at', $loaded);
        $this->assertArrayHasKey('signature', $loaded);
        $this->assertTrue($validator->verifySignature($loaded));

        // Cleanup
        @unlink($tempDir . '/FRISK.json');
        @rmdir($tempDir);
    }

    public function testStoreSaveAutoCreatesOwnerTokenWhenMissing(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json', 'request'])
            ->getMock();
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator();
        $request = $this->createMock(Request::class);
        $request->data = new \flight\util\Collection([
            'player_name' => 'FRISK',
            'lv' => 1,
            'hp' => 20,
            'kills' => 0,
        ]);
        $app->method('request')->willReturn($request);

        // No save exists yet; the repository accepts the new slot.
        $repo->method('load')->willReturn(null);
        $repo->expects($this->once())->method('save')->willReturn(true);

        // Token is minted on demand instead of returning 403.
        $session = $this->createMock(Session::class);
        $session->method('get')->willReturn(null);
        $session->expects($this->atLeastOnce())
            ->method('set')
            ->with($this->callback(function (string $key) {
                return in_array($key, ['owner_token', 'save_rate_log'], true);
            }), $this->anything());

        $app->expects($this->once())
            ->method('json')
            ->with(['success' => true, 'slot' => 'FRISK'], 200);

        $controller = new GameApiController($app, $repo, $validator, $session, new Config([]));
        $controller->storeSave();
    }

    public function testStoreSavePersistsRichNestedSnapshot(): void
    {
        $tempDir = sys_get_temp_dir() . '/flight_game_rich_' . uniqid();
        @mkdir($tempDir, 0775, true);

        $config = new Config(['game' => ['storage_path' => $tempDir]]);
        $repo = new SaveRepository($config, null, $tempDir);
        $validator = new GameIntegrityValidator();

        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json', 'request'])
            ->getMock();

        $payload = [
            'player_name' => 'FRISK',
            'lv' => 1,
            'hp' => 20,
            'room_id' => 2,
            'kills' => 0,
            'spares' => 1,
            'playtime_seconds' => 30,
            'puzzle_solved' => true,
            'puzzleSequence' => ['red', 'blue', 'orange'],
            'player' => ['name' => 'FRISK', 'lv' => 1, 'hp' => 20, 'kills' => 0],
            'monsters' => ['hopkins' => ['spared' => true]],
            'ignis' => ['spared' => false, 'defeated' => false],
        ];

        $request = $this->createMock(Request::class);
        $request->data = new \flight\util\Collection($payload);
        $app->method('request')->willReturn($request);

        $session = $this->createMock(Session::class);
        $session->method('get')->willReturnCallback(function (string $k) {
            return $k === 'owner_token' ? 'owner-1' : null;
        });
        $session->method('set');

        $app->expects($this->once())
            ->method('json')
            ->with(['success' => true, 'slot' => 'FRISK'], 200);

        $controller = new GameApiController($app, $repo, $validator, $session, $config);
        $controller->storeSave();

        $loaded = $repo->load('FRISK');
        $this->assertNotNull($loaded);
        $this->assertTrue($loaded['puzzle_solved']);
        $this->assertSame(['red', 'blue', 'orange'], $loaded['puzzleSequence']);
        $this->assertSame(true, $loaded['monsters']['hopkins']['spared']);

        @unlink($tempDir . '/FRISK.json');
        @rmdir($tempDir);
    }

    public function testStoreSaveRejectsOversizedBody(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json', 'request'])
            ->getMock();
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator();

        $request = $this->createMock(Request::class);
        $request->method('getBody')->willReturn(str_repeat('x', 70000));
        $app->method('request')->willReturn($request);

        $app->expects($this->once())
            ->method('json')
            ->with(['error' => 'Save payload too large'], 413);

        $session = $this->createMock(Session::class);
        $config = new Config(['game' => ['max_save_bytes' => 65536]]);

        $controller = new GameApiController($app, $repo, $validator, $session, $config);
        $controller->storeSave();
    }

    public function testStoreSaveRateLimitReturns429(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json', 'request'])
            ->getMock();
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator();
        $request = $this->createMock(Request::class);
        $request->method('getBody')->willReturn('');
        $request->data = new \flight\util\Collection(['player_name' => 'FRISK']);
        $app->method('request')->willReturn($request);

        // Simulate an already-saturated window for this session.
        $now = time();
        $session = $this->createMock(Session::class);
        $session->method('get')->willReturnCallback(function (string $k) use ($now) {
            if ($k === 'owner_token') {
                return 'test-token';
            }
            if ($k === 'save_rate_log') {
                return [$now, $now, $now];
            }
            return null;
        });

        $app->expects($this->once())
            ->method('json')
            ->with(['error' => 'Too many save requests, please slow down'], 429);

        $config = new Config(['game' => ['save_rate_limit' => 3, 'save_rate_window' => 10]]);
        $controller = new GameApiController($app, $repo, $validator, $session, $config);
        $controller->storeSave();
    }

    public function testStoreSaveRateLimitDisabledWhenZero(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json', 'request'])
            ->getMock();
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator();
        $request = $this->createMock(Request::class);
        $request->method('getBody')->willReturn('');
        $request->data = new \flight\util\Collection([
            'player_name' => 'FRISK',
            'lv' => 1,
            'hp' => 20,
            'kills' => 0,
        ]);
        $app->method('request')->willReturn($request);
        $repo->method('load')->willReturn(null);
        $repo->method('save')->willReturn(true);

        $session = $this->createMock(Session::class);
        $session->method('get')->willReturnCallback(function (string $k) {
            return $k === 'owner_token' ? 'test-token' : null;
        });

        $app->expects($this->once())
            ->method('json')
            ->with(['success' => true, 'slot' => 'FRISK'], 200);

        $config = new Config(['game' => ['save_rate_limit' => 0]]);
        $controller = new GameApiController($app, $repo, $validator, $session, $config);
        $controller->storeSave();
    }

    public function testStoreSaveHonorsExplicitSlot(): void
    {
        $tempDir = sys_get_temp_dir() . '/flight_game_slot_' . uniqid();
        @mkdir($tempDir, 0775, true);

        $config = new Config(['game' => ['storage_path' => $tempDir]]);
        $repo = new SaveRepository($config, null, $tempDir);
        $validator = new GameIntegrityValidator();

        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json', 'request'])
            ->getMock();

        $payload = [
            'slot' => 'FRISK_auto',
            'player_name' => 'FRISK',
            'lv' => 1,
            'hp' => 20,
            'room_id' => 1,
            'kills' => 0,
            'spares' => 0,
            'playtime_seconds' => 5,
        ];
        $request = $this->createMock(Request::class);
        $request->data = new \flight\util\Collection($payload);
        $app->method('request')->willReturn($request);

        $session = $this->createMock(Session::class);
        $session->method('get')->willReturnCallback(function (string $k) {
            return $k === 'owner_token' ? 'owner-1' : null;
        });

        $app->expects($this->once())
            ->method('json')
            ->with(['success' => true, 'slot' => 'FRISK_auto'], 200);

        $controller = new GameApiController($app, $repo, $validator, $session, $config);
        $controller->storeSave();

        // Saved under the explicit autosave slot, not the player name
        $this->assertNotNull($repo->load('FRISK_auto'));
        $this->assertNull($repo->load('FRISK'));

        @unlink($tempDir . '/FRISK_auto.json');
        @rmdir($tempDir);
    }

    public function testStoreSaveRejectsInvalidContinuity(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json', 'request'])
            ->getMock();
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator();
        
        $existingSave = [
            'player_name' => 'FRISK',
            'owner_token' => 'test-token',
            'playtime_seconds' => 100,
            'kills' => 5,
        ];
        $repo->method('load')->with('FRISK')->willReturn($existingSave);
        
        $payload = [
            'player_name' => 'FRISK',
            'playtime_seconds' => 50, // Decreased
            'kills' => 5,
            'hp' => 20,
            'lv' => 1,
        ];
        
        $request = $this->createMock(Request::class);
        $request->data = new \flight\util\Collection($payload);
        $app->method('request')->willReturn($request);
        
        $app->expects($this->once())
            ->method('json')
            ->with(['error' => 'Invalid save state: playtime cannot decrease'], 422);
            
        $session = $this->createMock(Session::class);
        $session->method("get")->willReturnCallback(function (string $k) {
            return $k === "owner_token" ? "test-token" : null;
        });
        $controller = new GameApiController($app, $repo, $validator, $session, new Config([]));
        $controller->storeSave();
    }
}
