<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Controller\GameApiController;
use App\Service\GameIntegrityValidator;
use App\Service\SaveRepository;
use App\Utils\Config;
use flight\Engine;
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

        $controller = new GameApiController($app, $repo, $validator);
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
            ->with(['success' => true, 'data' => $saveData], 200);

        $controller = new GameApiController($app, $repo, $validator);
        $controller->loadSave('FRISK');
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

        $controller = new GameApiController($app, $repo, $validator);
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

        $controller = new GameApiController($app, $repo, $validator);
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

        $controller = new GameApiController($app, $repo, $validator);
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

        $controller = new GameApiController($app, $repo, $validator);
        $controller->storeSave();
    }

    public function testLeaderboardReturnsEntries(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->addMethods(['json'])
            ->getMock();
        $repo = $this->createMock(SaveRepository::class);
        $validator = new GameIntegrityValidator();

        $entries = [
            ['player_name' => 'FRISK', 'kills' => 0, 'playtime_seconds' => 50],
        ];
        $repo->expects($this->once())
            ->method('getLeaderboard')
            ->with(15)
            ->willReturn($entries);

        $app->expects($this->once())
            ->method('json')
            ->with(['success' => true, 'leaderboard' => $entries], 200);

        $controller = new GameApiController($app, $repo, $validator);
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

        $controller = new GameApiController($app, $repo, $validator);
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
}
