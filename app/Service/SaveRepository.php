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
        if ($this->pdo !== null) {
            try {
                $driver = (string) $this->config->get('database.driver', '');
                try {
                    $pdoDriver = (string) $this->pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
                    if ($pdoDriver !== '') {
                        $driver = $pdoDriver;
                    }
                } catch (Throwable $e) {
                    // Fall back to configured driver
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

                $stmt = $this->pdo->prepare($sql);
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
                // Fall through to atomic file storage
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
                // Fall through to file fallback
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
     * @return list<array<string, mixed>>
     */
    public function getLeaderboard(int $limit = 10): array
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
                // Fall through to JSON file storage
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

        return array_values(array_slice($entries, 0, max(0, $limit)));
    }
}
