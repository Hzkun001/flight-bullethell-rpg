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
        /** @var mixed $payload */
        $payload = $req->data->getData();

        if (!is_array($payload) || empty($payload)) {
            $raw = (string) $req->getBody();
            /** @var mixed $decoded */
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                $payload = $decoded;
            } else {
                $payload = [];
            }
        }

        /** @var array<string, mixed> $payload */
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
