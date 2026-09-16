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
        $this->assertSame(92, $this->validator->calculateMaxHp(19));
        $this->assertSame(99, $this->validator->calculateMaxHp(20));
        $this->assertSame(99, $this->validator->calculateMaxHp(21));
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

    public function testSignatureVerificationIgnoresStorageMetadataKeys(): void
    {
        $data = [
            'player_name' => 'FRISK',
            'lv' => 1,
            'exp' => 0,
            'hp' => 20,
            'room_id' => 1,
        ];

        $sig = $this->validator->generateSignature($data, 'secret-test-key');
        $data['signature'] = $sig;

        // Injected by SaveRepository on persist
        $data['slot_name'] = 'FRISK';
        $data['updated_at'] = 1726480000;

        $this->assertTrue($this->validator->verifySignature($data, 'secret-test-key'));
    }

    public function testHandlesInvalidTypesAndLevelGracefully(): void
    {
        $data = [
            'player_name' => ['invalid', 'array'],
            'lv' => 0,
            'exp' => 0,
            'hp' => 20,
            'room_id' => 1,
            'kills' => 0,
            'spares' => 0,
            'playtime_seconds' => 45,
            'inventory' => [],
        ];

        $result = $this->validator->validateSaveState($data);
        $this->assertFalse($result['valid']);
        $this->assertContains('Player name must be between 1 and 20 characters', $result['errors']);
        $this->assertContains('LV must be at least 1', $result['errors']);
    }

    public function testRejectsLvOver20(): void
    {
        $data = [
            'player_name' => 'FRISK',
            'lv' => 21,
            'hp' => 99,
            'kills' => 100,
        ];
        $result = $this->validator->validateSaveState($data);
        $this->assertFalse($result['valid']);
        $this->assertContains('LV cannot exceed 20', $result['errors']);
    }

    public function testRejectsNonAlphanumericName(): void
    {
        $data = [
            'player_name' => '!!!@@@',
            'lv' => 1,
            'hp' => 20,
        ];
        $result = $this->validator->validateSaveState($data);
        $this->assertFalse($result['valid']);
        $this->assertContains('Player name must contain at least one alphanumeric character', $result['errors']);
    }
}
