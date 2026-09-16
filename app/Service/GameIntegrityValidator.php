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
        unset($signable['signature'], $signable['slot_name'], $signable['updated_at']);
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
