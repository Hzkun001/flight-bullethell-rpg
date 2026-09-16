<?php

declare(strict_types=1);

namespace App\Controller;

use App\Service\GameIntegrityValidator;
use App\Service\SaveRepository;
use flight\Engine;

use flight\Session;

class GameApiController
{
    private Engine $app;
    private SaveRepository $repository;
    private GameIntegrityValidator $validator;
    private Session $session;

    public function __construct(
        Engine $app,
        SaveRepository $repository,
        GameIntegrityValidator $validator,
        Session $session
    ) {
        $this->app = $app;
        $this->repository = $repository;
        $this->validator = $validator;
        $this->session = $session;
    }

    public function loadSave(string $name): void
    {
        $save = $this->repository->load($name);
        if ($save === null) {
            $this->app->json(['error' => 'Save slot not found'], 404);
            return;
        }

        // Do not leak internal session owner token to client
        unset($save['owner_token']);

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
        
        $ownerToken = $this->session->get('owner_token');
        if (!$ownerToken) {
            $this->app->json(['error' => 'Missing session owner token'], 403);
            return;
        }

        $existingSave = $this->repository->load($slotName);
        if ($existingSave !== null) {
            // Allow claiming legacy saves that had no owner_token set
            if (isset($existingSave['owner_token']) && $existingSave['owner_token'] !== $ownerToken) {
                $this->app->json(['error' => 'Not authorized to overwrite this save slot'], 403);
                return;
            }

            // Enforce monotonic continuity even if field omitted in payload
            $oldPlaytime = (int) ($existingSave['playtime_seconds'] ?? 0);
            $newPlaytime = (int) ($payload['playtime_seconds'] ?? 0);
            if ($newPlaytime < $oldPlaytime) {
                $this->app->json(['error' => 'Invalid save state: playtime cannot decrease'], 422);
                return;
            }

            $oldKills = (int) ($existingSave['kills'] ?? 0);
            $newKills = (int) ($payload['kills'] ?? 0);
            if ($newKills < $oldKills) {
                $this->app->json(['error' => 'Invalid save state: kills cannot decrease'], 422);
                return;
            }

            $oldSpares = (int) ($existingSave['spares'] ?? 0);
            $newSpares = (int) ($payload['spares'] ?? 0);
            if ($newSpares < $oldSpares) {
                $this->app->json(['error' => 'Invalid save state: spares cannot decrease'], 422);
                return;
            }

            if (isset($payload['previous_signature'])) {
                if (!$this->validator->verifySignature($existingSave) || $payload['previous_signature'] !== ($existingSave['signature'] ?? '')) {
                    $this->app->json(['error' => 'Invalid previous signature'], 422);
                    return;
                }
            }
        }
        
        $payload['owner_token'] = $ownerToken;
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
