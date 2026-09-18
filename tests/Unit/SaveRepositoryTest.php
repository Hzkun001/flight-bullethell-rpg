<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Service\SaveRepository;
use App\Utils\Config;
use flight\database\SimplePdo;
use PDO;
use PDOException;
use PDOStatement;
use PHPUnit\Framework\TestCase;

class SaveRepositoryTest extends TestCase
{
    private string $storageDir;
    private SaveRepository $repository;
    private Config $config;

    protected function setUp(): void
    {
        $this->storageDir = sys_get_temp_dir() . '/flight_game_test_' . uniqid();
        mkdir($this->storageDir, 0777, true);

        $this->config = new Config(['database' => ['driver' => 'none']]);
        $this->repository = new SaveRepository($this->config, null, $this->storageDir);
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
        $this->assertSame('chara_slot', $loaded['slot_name']);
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
        $this->repository->save('player3', [
            'player_name' => 'GENOCIDE_DAN',
            'kills' => 10,
            'playtime_seconds' => 50, // Fast but high kills
            'updated_at' => time(),
        ]);

        $board = $this->repository->getLeaderboard(5);
        $this->assertCount(3, $board);
        // Pacifist (kills = 0) with lowest playtime first
        $this->assertSame('BOB', $board[0]['player_name']);
        $this->assertSame('ALICE', $board[1]['player_name']);
        $this->assertSame('GENOCIDE_DAN', $board[2]['player_name']);
    }

    public function testSaveRejectsInvalidSlotName(): void
    {
        $payload = ['player_name' => 'TEST', 'lv' => 1];
        $this->assertFalse($this->repository->save('!!!@@@###', $payload));
        $this->assertFalse($this->repository->save('', $payload));
        $this->assertNull($this->repository->load('!!!@@@###'));
    }

    public function testLeaderboardRespectsLimitAndIgnoresCorruptedFiles(): void
    {
        // Write corrupted json file
        file_put_contents($this->storageDir . '/corrupt.json', '{invalid json');
        // Write a non-array json file
        file_put_contents($this->storageDir . '/scalar.json', '"not an array"');

        for ($i = 1; $i <= 5; $i++) {
            $this->repository->save("slot_{$i}", [
                'player_name' => "PLAYER_{$i}",
                'kills' => 0,
                'playtime_seconds' => $i * 10,
            ]);
        }

        $limited = $this->repository->getLeaderboard(3);
        $this->assertCount(3, $limited);
        $this->assertSame('PLAYER_1', $limited[0]['player_name']);
        $this->assertSame('PLAYER_2', $limited[1]['player_name']);
        $this->assertSame('PLAYER_3', $limited[2]['player_name']);
    }

    public function testLeaderboardDeduplicatesByPlayerName(): void
    {
        // Same player, two slots — only the best (fastest pacifist) survives.
        $this->repository->save('alice_slow', [
            'player_name' => 'ALICE',
            'kills' => 0,
            'spares' => 2,
            'playtime_seconds' => 300,
        ]);
        $this->repository->save('alice_fast', [
            'player_name' => 'ALICE',
            'kills' => 0,
            'spares' => 2,
            'playtime_seconds' => 100,
        ]);
        $this->repository->save('bob_slot', [
            'player_name' => 'BOB',
            'kills' => 0,
            'spares' => 1,
            'playtime_seconds' => 150,
        ]);

        $board = $this->repository->getLeaderboard(10);
        $names = array_column($board, 'player_name');
        $this->assertCount(2, $board, 'Duplicate player names must collapse');
        $this->assertSame(['ALICE', 'BOB'], $names);
        $this->assertSame(100, $board[0]['playtime_seconds'], 'Best ALICE run wins');
    }

    public function testLeaderboardFiltersByRouteCategory(): void
    {
        $this->repository->save('paci', [
            'player_name' => 'PACI',
            'kills' => 0,
            'spares' => 3,
            'playtime_seconds' => 100,
        ]);
        $this->repository->save('neut', [
            'player_name' => 'NEUT',
            'kills' => 1,
            'spares' => 1,
            'playtime_seconds' => 100,
        ]);
        $this->repository->save('geno', [
            'player_name' => 'GENO',
            'kills' => 5,
            'spares' => 0,
            'playtime_seconds' => 100,
        ]);

        $pacifist = $this->repository->getLeaderboard(10, 'pacifist');
        $this->assertCount(1, $pacifist);
        $this->assertSame('PACI', $pacifist[0]['player_name']);
        $this->assertSame('pacifist', $pacifist[0]['route']);

        $genocide = $this->repository->getLeaderboard(10, 'genocide');
        $this->assertCount(1, $genocide);
        $this->assertSame('GENO', $genocide[0]['player_name']);

        $neutral = $this->repository->getLeaderboard(10, 'neutral');
        $this->assertCount(1, $neutral);
        $this->assertSame('NEUT', $neutral[0]['player_name']);

        // Unknown category is ignored (returns all)
        $all = $this->repository->getLeaderboard(10, 'bogus');
        $this->assertCount(3, $all);
    }

    public function testLeaderboardEntriesCarryRankAndRoute(): void
    {
        $this->repository->save('r1', ['player_name' => 'A', 'kills' => 0, 'spares' => 1, 'playtime_seconds' => 10]);
        $this->repository->save('r2', ['player_name' => 'B', 'kills' => 0, 'spares' => 1, 'playtime_seconds' => 20]);

        $board = $this->repository->getLeaderboard(10);
        $this->assertSame(1, $board[0]['rank']);
        $this->assertSame(2, $board[1]['rank']);
        $this->assertSame('pacifist', $board[0]['route']);
    }

    public function testSaveAndLoadWithPdoSuccess(): void
    {
        $mockPdo = $this->createMock(SimplePdo::class);
        $insertStmt = $this->createMock(PDOStatement::class);
        $selectStmt = $this->createMock(PDOStatement::class);

        $payload = [
            'player_name' => 'FRISK',
            'lv' => 1,
            'hp' => 20,
            'room_id' => 1,
            'kills' => 0,
            'spares' => 0,
            'playtime_seconds' => 30,
        ];

        $insertStmt->expects($this->once())
            ->method('execute')
            ->willReturn(true);

        $rowPayload = $payload;
        $rowPayload['slot_name'] = 'frisk_slot';
        $rowPayload['updated_at'] = time();

        $selectStmt->expects($this->once())
            ->method('execute')
            ->willReturn(true);
        $selectStmt->expects($this->once())
            ->method('fetch')
            ->willReturn(['save_data' => (string) json_encode($rowPayload)]);

        $mockPdo->expects($this->exactly(2))
            ->method('prepare')
            ->willReturnCallback(function (string $sql) use ($insertStmt, $selectStmt) {
                if (str_contains($sql, 'INSERT INTO game_saves')) {
                    return $insertStmt;
                }
                if (str_contains($sql, 'SELECT save_data FROM game_saves')) {
                    return $selectStmt;
                }
                return null;
            });

        $repo = new SaveRepository($this->config, $mockPdo, $this->storageDir);

        $saved = $repo->save('frisk_slot', $payload);
        $this->assertTrue($saved);

        $loaded = $repo->load('frisk_slot');
        $this->assertNotNull($loaded);
        $this->assertSame('FRISK', $loaded['player_name']);
    }

    public function testPdoExceptionFallsBackToFileStorage(): void
    {
        $mockPdo = $this->createMock(SimplePdo::class);

        $mockPdo->expects($this->atLeastOnce())
            ->method('prepare')
            ->willThrowException(new PDOException('Database unavailable'));

        $repo = new SaveRepository($this->config, $mockPdo, $this->storageDir);

        $payload = [
            'player_name' => 'FALLBACK_HERO',
            'lv' => 1,
            'hp' => 20,
            'room_id' => 3,
            'kills' => 0,
            'spares' => 5,
            'playtime_seconds' => 77,
        ];

        $saved = $repo->save('fallback_slot', $payload);
        $this->assertTrue($saved, 'Saving should succeed by falling back to JSON file');

        // Verify file actually exists on disk
        $this->assertFileExists($this->storageDir . '/fallback_slot.json');

        // Load will also encounter PDO exception and fall back to file
        $loaded = $repo->load('fallback_slot');
        $this->assertNotNull($loaded);
        $this->assertSame('FALLBACK_HERO', $loaded['player_name']);
        $this->assertSame(3, $loaded['room_id']);
    }

    public function testLeaderboardWithPdoSuccess(): void
    {
        $mockPdo = $this->createMock(SimplePdo::class);
        $stmt = $this->createMock(PDOStatement::class);

        $row1 = ['save_data' => (string) json_encode(['player_name' => 'SPEED_RUNNER', 'kills' => 0, 'playtime_seconds' => 45])];
        $row2 = ['save_data' => (string) json_encode(['player_name' => 'CASUAL', 'kills' => 0, 'playtime_seconds' => 150])];

        $stmt->expects($this->once())
            ->method('bindValue')
            ->with(':limit', 10, PDO::PARAM_INT);
        $stmt->expects($this->once())
            ->method('execute')
            ->willReturn(true);
        $stmt->expects($this->once())
            ->method('fetchAll')
            ->willReturn([$row1, $row2]);

        $mockPdo->expects($this->once())
            ->method('prepare')
            ->willReturn($stmt);

        $repo = new SaveRepository($this->config, $mockPdo, $this->storageDir);
        $board = $repo->getLeaderboard(10);

        $this->assertCount(2, $board);
        $this->assertSame('SPEED_RUNNER', $board[0]['player_name']);
        $this->assertSame('CASUAL', $board[1]['player_name']);
    }

    public function testSaveRejectsSerializationFailure(): void
    {
        // Non-UTF8 byte sequence causes json_encode() to return false
        $payload = [
            'player_name' => "\xB1\x31",
            'lv' => 1,
        ];

        $this->assertFalse($this->repository->save('bad_json_slot', $payload));
        $this->assertNull($this->repository->load('bad_json_slot'));
    }

    public function testOversizedSlotNameCappedTo64Chars(): void
    {
        $oversizedSlot = str_repeat('a', 100);
        $expectedSlot = str_repeat('a', 64);

        $payload = [
            'player_name' => 'FLOWEY',
            'lv' => 1,
            'hp' => 20,
        ];

        $saved = $this->repository->save($oversizedSlot, $payload);
        $this->assertTrue($saved);

        // File name on disk must be capped to 64 chars
        $this->assertFileExists($this->storageDir . '/' . $expectedSlot . '.json');
        $this->assertFileDoesNotExist($this->storageDir . '/' . $oversizedSlot . '.json');

        // Loading with the oversized slot name or the 64-char slot name should both work
        $loaded = $this->repository->load($oversizedSlot);
        $this->assertNotNull($loaded);
        $this->assertSame($expectedSlot, $loaded['slot_name']);

        $loadedShort = $this->repository->load($expectedSlot);
        $this->assertNotNull($loadedShort);
        $this->assertSame('FLOWEY', $loadedShort['player_name']);
    }
}

