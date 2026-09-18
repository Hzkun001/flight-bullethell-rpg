<?php

declare(strict_types=1);

namespace App\Service;

use App\Utils\Config;
use flight\database\SimplePdo;
use PDO;
use PDOStatement;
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
        $defaultPath = dirname(__DIR__, 2) . '/app/storage/saves';
        $this->storagePath = $storagePath ?? (string) $config->get('game.storage_path', $defaultPath);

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
        $safeSlot = substr($safeSlot, 0, 64);

        $data['slot_name'] = $safeSlot;
        $data['updated_at'] = time();

        $encoded = json_encode($data);
        if ($encoded === false) {
            return false;
        }

        // Database write if PDO is provided and operational
        $pdo = $this->pdo;
        if ($pdo !== null) {
            try {
                $driver = (string) $this->config->get('database.driver', '');
                try {
                    $pdoDriver = (string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
                    if ($pdoDriver !== '') {
                        $driver = $pdoDriver;
                    }
                } catch (Throwable $e) {
                    $this->logFallback('driver detection', $e);
                }

                if ($driver === 'sqlite') {
                    $sql = 'INSERT INTO game_saves (slot_name, player_name, lv, kills, spares, room_id, playtime_seconds, save_data, updated_at)
                            VALUES (:slot, :player, :lv, :kills, :spares, :room, :playtime, :data, :updated)
                            ON CONFLICT(slot_name) DO UPDATE SET
                            player_name = :player2, lv = :lv2, kills = :kills2, spares = :spares2, room_id = :room2, playtime_seconds = :playtime2, save_data = :data2, updated_at = :updated2';
                } else {
                    $sql = 'INSERT INTO game_saves (slot_name, player_name, lv, kills, spares, room_id, playtime_seconds, save_data, updated_at)
                            VALUES (:slot, :player, :lv, :kills, :spares, :room, :playtime, :data, :updated)
                            ON DUPLICATE KEY UPDATE
                            player_name = :player2, lv = :lv2, kills = :kills2, spares = :spares2, room_id = :room2, playtime_seconds = :playtime2, save_data = :data2, updated_at = :updated2';
                }

                $stmt = $pdo->prepare($sql);
                if ($stmt instanceof PDOStatement) {
                    $success = $stmt->execute([
                        ':slot' => $safeSlot,
                        ':player' => (string) ($data['player_name'] ?? 'HUMAN'),
                        ':lv' => (int) ($data['lv'] ?? 1),
                        ':kills' => (int) ($data['kills'] ?? 0),
                        ':spares' => (int) ($data['spares'] ?? 0),
                        ':room' => (int) ($data['room_id'] ?? 1),
                        ':playtime' => (int) ($data['playtime_seconds'] ?? 0),
                        ':data' => $encoded,
                        ':updated' => (int) $data['updated_at'],
                        ':player2' => (string) ($data['player_name'] ?? 'HUMAN'),
                        ':lv2' => (int) ($data['lv'] ?? 1),
                        ':kills2' => (int) ($data['kills'] ?? 0),
                        ':spares2' => (int) ($data['spares'] ?? 0),
                        ':room2' => (int) ($data['room_id'] ?? 1),
                        ':playtime2' => (int) ($data['playtime_seconds'] ?? 0),
                        ':data2' => $encoded,
                        ':updated2' => (int) $data['updated_at'],
                    ]);
                    if ($success) {
                        return true;
                    }
                }
            } catch (Throwable $e) {
                $this->logFallback('database write', $e);
            }
        }

        // Concurrency-safe atomic file persistence
        if (!is_dir($this->storagePath)) {
            @mkdir($this->storagePath, 0775, true);
        }

        $filePath = $this->storagePath . '/' . $safeSlot . '.json';
        $tempPath = $filePath . '.' . uniqid('tmp', true);
        $encodedPretty = json_encode($data, JSON_PRETTY_PRINT);
        if ($encodedPretty === false) {
            return false;
        }

        $fp = @fopen($tempPath, 'wb');
        if ($fp === false) {
            return false;
        }

        if (flock($fp, LOCK_EX)) {
            fwrite($fp, $encodedPretty);
            fflush($fp);
            flock($fp, LOCK_UN);
            fclose($fp);
            $renamed = rename($tempPath, $filePath);
            if (!$renamed) {
                @unlink($tempPath);
            }
            return $renamed;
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
        $safeSlot = substr($safeSlot, 0, 64);

        if ($this->pdo !== null) {
            try {
                $stmt = $this->pdo->prepare('SELECT save_data FROM game_saves WHERE slot_name = :slot LIMIT 1');
                if ($stmt instanceof PDOStatement && $stmt->execute([':slot' => $safeSlot])) {
                    /** @var array<string, mixed>|false $row */
                    $row = $stmt->fetch();
                    if ($row !== false && isset($row['save_data']) && is_string($row['save_data'])) {
                        /** @var mixed $decoded */
                        $decoded = json_decode($row['save_data'], true);
                        if (is_array($decoded)) {
                            /** @var array<string, mixed> $decoded */
                            return $decoded;
                        }
                    }
                }
            } catch (Throwable $e) {
                $this->logFallback('database read', $e);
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

        /** @var mixed $decoded */
        $decoded = json_decode($content, true);
        if (!is_array($decoded)) {
            return null;
        }

        /** @var array<string, mixed> $decoded */
        return $decoded;
    }

    /**
     * @param int         $limit Maximum entries to return
     * @param string|null $route Optional category filter: pacifist|neutral|genocide
     * @return list<array<string, mixed>>
     */
    public function getLeaderboard(int $limit = 10, ?string $route = null): array
    {
        /** @var list<array<string, mixed>> $entries */
        $entries = [];

        if ($this->pdo !== null) {
            try {
                $stmt = $this->pdo->prepare(
                    'SELECT save_data FROM game_saves ORDER BY kills ASC, playtime_seconds ASC LIMIT :limit'
                );
                if ($stmt instanceof PDOStatement) {
                    $stmt->bindValue(':limit', max(0, $limit), PDO::PARAM_INT);
                    if ($stmt->execute()) {
                        /** @var list<array<string, mixed>> $rows */
                        $rows = $stmt->fetchAll();
                        if (is_array($rows) && count($rows) > 0) {
                            foreach ($rows as $row) {
                                if (isset($row['save_data']) && is_string($row['save_data'])) {
                                    /** @var mixed $decoded */
                                    $decoded = json_decode($row['save_data'], true);
                                    if (is_array($decoded)) {
                                        /** @var array<string, mixed> $decoded */
                                        $entries[] = $decoded;
                                    }
                                }
                            }
                            if (count($entries) > 0) {
                                return array_values($entries);
                            }
                        }
                    }
                }
            } catch (Throwable $e) {
                $this->logFallback('leaderboard query', $e);
            }
        }

        $files = glob($this->storagePath . '/*.json');
        if (is_array($files)) {
            foreach ($files as $file) {
                $raw = @file_get_contents($file);
                if ($raw !== false) {
                    /** @var mixed $decoded */
                    $decoded = json_decode($raw, true);
                    if (is_array($decoded)) {
                        /** @var array<string, mixed> $decoded */
                        $entries[] = $decoded;
                    }
                }
            }
        }

        // Deduplicate: keep only the best entry per player name.
        $entries = $this->deduplicateByName($entries);

        // Optional category filter (pacifist|neutral|genocide).
        $normalizedRoute = $route !== null ? strtolower(trim($route)) : null;
        if ($normalizedRoute !== null && in_array($normalizedRoute, ['pacifist', 'neutral', 'genocide'], true)) {
            $entries = array_values(array_filter(
                $entries,
                function (array $entry) use ($normalizedRoute): bool {
                    return $this->classifyRoute($entry) === $normalizedRoute;
                }
            ));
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

        // Decorate with a rank and the derived route for the UI.
        $result = [];
        $rank = 1;
        foreach (array_slice($entries, 0, max(0, $limit)) as $entry) {
            $entry['rank'] = $rank++;
            $entry['route'] = $this->classifyRoute($entry);
            $result[] = $entry;
        }

        return $result;
    }

    /**
     * Classify an entry into a route category.
     *
     * Mirrors the frontend ending rules: no kills with at least one spare is
     * pacifist; three or more kills is genocide; anything else is neutral.
     *
     * @param array<string, mixed> $entry
     */
    private function classifyRoute(array $entry): string
    {
        // Prefer an explicit route if the client recorded one.
        if (isset($entry['route']) && is_string($entry['route']) && $entry['route'] !== '') {
            $explicit = strtolower($entry['route']);
            if (in_array($explicit, ['pacifist', 'neutral', 'genocide', 'true_pacifist'], true)) {
                return $explicit === 'true_pacifist' ? 'pacifist' : $explicit;
            }
        }

        $kills = (int) ($entry['kills'] ?? 0);
        $spares = (int) ($entry['spares'] ?? 0);

        if ($kills === 0 && $spares >= 1) {
            return 'pacifist';
        }
        if ($kills >= 3) {
            return 'genocide';
        }

        return 'neutral';
    }

    /**
     * Keep only the best-scoring entry per player name.
     *
     * Best = fewest kills, then fastest playtime. Entries without a usable
     * player name are kept as-is (they cannot be meaningfully grouped).
     *
     * @param list<array<string, mixed>> $entries
     * @return list<array<string, mixed>>
     */
    private function deduplicateByName(array $entries): array
    {
        /** @var array<string, array<string, mixed>> $best */
        $best = [];
        /** @var list<array<string, mixed>> $unnamed */
        $unnamed = [];

        foreach ($entries as $entry) {
            $name = isset($entry['player_name']) && is_string($entry['player_name'])
                ? strtolower(trim($entry['player_name']))
                : '';

            if ($name === '') {
                $unnamed[] = $entry;
                continue;
            }

            if (!isset($best[$name])) {
                $best[$name] = $entry;
                continue;
            }

            $current = $best[$name];
            $killsNew = (int) ($entry['kills'] ?? 0);
            $killsOld = (int) ($current['kills'] ?? 0);
            $timeNew = (int) ($entry['playtime_seconds'] ?? PHP_INT_MAX);
            $timeOld = (int) ($current['playtime_seconds'] ?? PHP_INT_MAX);

            if ($killsNew < $killsOld || ($killsNew === $killsOld && $timeNew < $timeOld)) {
                $best[$name] = $entry;
            }
        }

        return array_merge(array_values($best), $unnamed);
    }

    /**
     * Record a swallowed failure so silent fallbacks stay diagnosable.
     *
     * Uses error_log so it lands in the PHP/Tracy log without pulling a
     * logger dependency into this service.
     */
    private function logFallback(string $operation, Throwable $e): void
    {
        error_log(sprintf(
            'SaveRepository: %s failed, using fallback (%s: %s)',
            $operation,
            $e::class,
            $e->getMessage()
        ));
    }
}
