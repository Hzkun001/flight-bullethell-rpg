<?php

declare(strict_types=1);

namespace App\Service;

class GameIntegrityValidator
{
    /**
     * Fallback secret used only when no config/env value is supplied.
     *
     * Production must set `game.signature_secret` (env GAME_SIGNATURE_SECRET);
     * otherwise signatures are trivially forgeable by anyone reading the source.
     */
    public const DEFAULT_SECRET = 'undertale-flight-secret';

    private string $secretKey;

    public function __construct(string $secretKey = self::DEFAULT_SECRET)
    {
        $this->secretKey = $secretKey !== '' ? $secretKey : self::DEFAULT_SECRET;
    }

    public function calculateMaxHp(int $lv): int
    {
        $clampedLv = max(1, $lv);
        if ($clampedLv >= 20) {
            return 99;
        }
        return 20 + ($clampedLv - 1) * 4;
    }

    /**
     * @param array<string, mixed> $data
     * @return array{valid: bool, errors: list<string>}
     */
    public function validateSaveState(array $data): array
    {
        $errors = [];

        $playerName = is_string($data['player_name'] ?? null) ? (string) $data['player_name'] : '';
        if (trim($playerName) === '' || strlen($playerName) > 20) {
            $errors[] = 'Player name must be between 1 and 20 characters';
        } else {
            $sanitizedName = preg_replace('/[^a-zA-Z0-9_-]/', '', $playerName);
            if ($sanitizedName === null || strlen($sanitizedName) === 0) {
                $errors[] = 'Player name must contain at least one alphanumeric character';
            }
        }

        $lv = isset($data['lv']) ? (int) $data['lv'] : 1;
        if (isset($data['lv']) && (int) $data['lv'] < 1) {
            $errors[] = 'LV must be at least 1';
        } elseif ($lv > 20) {
            $errors[] = 'LV cannot exceed 20';
        }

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

        $spares = isset($data['spares']) ? (int) $data['spares'] : 0;
        if ($spares < 0) {
            $errors[] = 'Spares cannot be negative';
        }

        // Non-negative progression counters. A save that reports negatives is
        // either corrupt or hand-edited; reject rather than persist.
        foreach (['gold', 'exp', 'dp'] as $counter) {
            if (isset($data[$counter]) && (int) $data[$counter] < 0) {
                $errors[] = ucfirst($counter) . ' cannot be negative';
            }
        }

        // room_id must fall inside the known room range (1..4).
        if (isset($data['room_id'])) {
            $roomId = (int) $data['room_id'];
            if ($roomId < 1 || $roomId > 4) {
                $errors[] = 'Room id must be between 1 and 4';
            }
        }

        // Inventory must be a bounded list of strings.
        if (isset($data['inventory'])) {
            if (!is_array($data['inventory'])) {
                $errors[] = 'Inventory must be an array';
            } elseif (count($data['inventory']) > 8) {
                $errors[] = 'Inventory cannot hold more than 8 items';
            } else {
                foreach ($data['inventory'] as $item) {
                    if (!is_string($item) || strlen($item) > 40) {
                        $errors[] = 'Inventory items must be strings of at most 40 characters';
                        break;
                    }
                }
            }
        }

        // Rich save payload nests the live engine state under "player".
        if (isset($data['player'])) {
            if (!is_array($data['player'])) {
                $errors[] = 'Player state must be an object';
            } else {
                $errors = array_merge($errors, $this->validateNestedPlayer($data['player']));
            }
        }

        // Puzzle state (rich save) — list of plate colors.
        if (isset($data['puzzleSequence'])) {
            if (!is_array($data['puzzleSequence'])) {
                $errors[] = 'Puzzle sequence must be an array';
            } elseif (count($data['puzzleSequence']) > 8) {
                $errors[] = 'Puzzle sequence is too long';
            } else {
                $allowedPlates = ['red', 'blue', 'orange', 'green'];
                foreach ($data['puzzleSequence'] as $plate) {
                    if (!is_string($plate) || !in_array($plate, $allowedPlates, true)) {
                        $errors[] = 'Puzzle sequence contains an unknown plate';
                        break;
                    }
                }
            }
        }

        return [
            'valid' => count($errors) === 0,
            'errors' => $errors,
        ];
    }

    /**
     * Validate the nested engine player object used by rich saves.
     *
     * @param array<string, mixed> $player
     * @return list<string>
     */
    private function validateNestedPlayer(array $player): array
    {
        $errors = [];

        if (isset($player['lv'])) {
            $lv = (int) $player['lv'];
            if ($lv < 1 || $lv > 20) {
                $errors[] = 'Player LV must be between 1 and 20';
            }
        }

        if (isset($player['hp'])) {
            $hp = (int) $player['hp'];
            if ($hp < 0) {
                $errors[] = 'Player HP cannot be negative';
            }
            $lv = isset($player['lv']) ? max(1, (int) $player['lv']) : 1;
            if ($hp > $this->calculateMaxHp($lv)) {
                $errors[] = 'Player HP cannot exceed maximum allowed HP';
            }
        }

        foreach (['kills', 'spares', 'gold', 'exp', 'dp'] as $counter) {
            if (isset($player[$counter]) && (int) $player[$counter] < 0) {
                $errors[] = 'Player ' . $counter . ' cannot be negative';
            }
        }

        if (isset($player['lv'], $player['kills']) && (int) $player['kills'] === 0 && (int) $player['lv'] !== 1) {
            $errors[] = 'Player LV must be 1 when kills is 0';
        }

        return $errors;
    }

    /**
     * @param array<string, mixed> $data
     */
    public function generateSignature(array $data, ?string $secret = null): string
    {
        $key = $secret ?? $this->secretKey;
        $signable = $data;
        // Storage-managed / session-managed keys are not part of the player's
        // signed state: owner_token is stripped before the client sees it, so
        // it must not be signed either or verification would always fail.
        unset($signable['signature'], $signable['slot_name'], $signable['updated_at'], $signable['owner_token']);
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
