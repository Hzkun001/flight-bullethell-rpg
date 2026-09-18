<?php

declare(strict_types=1);

namespace App\Controller;

use App\Service\GameIntegrityValidator;
use App\Service\SaveRepository;
use App\Utils\Config;
use flight\Engine;

use flight\Session;

class GameApiController
{
    /** Hard ceiling regardless of config, to bound worst-case memory use. */
    private const MAX_SAVE_BYTES_HARD_CAP = 1048576;

    private Engine $app;
    private SaveRepository $repository;
    private GameIntegrityValidator $validator;
    private Session $session;
    private Config $config;

    public function __construct(
        Engine $app,
        SaveRepository $repository,
        GameIntegrityValidator $validator,
        Session $session,
        Config $config
    ) {
        $this->app = $app;
        $this->repository = $repository;
        $this->validator = $validator;
        $this->session = $session;
        $this->config = $config;
    }

    public function loadSave(string $name): void
    {
        $save = $this->repository->load($name);
        if ($save === null) {
            $this->app->json(['error' => 'Save slot not found'], 404);
            return;
        }

        $currentToken = $this->ensureOwnerToken();

        // Never leak the internal session owner token to the client.
        $isOwner = isset($save['owner_token'])
            && is_string($save['owner_token'])
            && $save['owner_token'] !== ''
            && hash_equals($save['owner_token'], $currentToken);

        unset($save['owner_token']);

        /** @var array<string, mixed> $save */
        $signatureValid = $this->validator->verifySignature($save);

        $this->app->json([
            'success' => true,
            'is_owner' => $isOwner,
            'signature_valid' => $signatureValid,
            'data' => $save,
        ], 200);
    }

    /**
     * Return the stable session owner token, creating one when absent.
     *
     * Called by the frontend on boot so a player can save even if they never
     * opened the /game view first (which is the only other place the token is
     * minted).
     */
    public function session(): void
    {
        $this->app->json([
            'success' => true,
            'owner_token' => $this->ensureOwnerToken(),
        ], 200);
    }

    public function storeSave(): void
    {
        $req = $this->app->request();
        $rawBody = (string) $req->getBody();

        $maxBytes = (int) $this->config->get('game.max_save_bytes', 65536);
        if ($maxBytes <= 0) {
            $maxBytes = 65536;
        }
        $maxBytes = min($maxBytes, self::MAX_SAVE_BYTES_HARD_CAP);

        if (strlen($rawBody) > $maxBytes) {
            $this->app->json(['error' => 'Save payload too large'], 413);
            return;
        }

        // Session-scoped rate limit to stop save spam / runaway autosave loops.
        if ($this->isRateLimited()) {
            $this->app->json(['error' => 'Too many save requests, please slow down'], 429);
            return;
        }

        /** @var mixed $payload */
        $payload = $req->data->getData();

        if (!is_array($payload) || empty($payload)) {
            /** @var mixed $decoded */
            $decoded = json_decode($rawBody, true);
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

        // Manual saves default to the player name; autosaves pass an explicit
        // slot (e.g. "FRISK_auto") so they never clobber the manual save.
        $slotName = isset($payload['player_name']) ? (string) $payload['player_name'] : 'FRISK';
        if (isset($payload['slot']) && is_string($payload['slot']) && trim($payload['slot']) !== '') {
            $slotName = trim($payload['slot']);
        }

        $ownerToken = $this->ensureOwnerToken();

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
        $route = $this->app->request()->query->route ?? null;
        $routeFilter = is_string($route) ? $route : null;

        $entries = $this->repository->getLeaderboard(15, $routeFilter);
        $this->app->json(['success' => true, 'leaderboard' => $entries], 200);
    }

    /**
     * Return the current session owner token, creating one on first use.
     *
     * This makes POST /save work even when the client never opened /game,
     * instead of failing with 403 "Missing session owner token".
     */
    private function ensureOwnerToken(): string
    {
        $ownerToken = $this->session->get('owner_token');
        if (!is_string($ownerToken) || $ownerToken === '') {
            $ownerToken = bin2hex(random_bytes(16));
            $this->session->set('owner_token', $ownerToken);
        }

        return $ownerToken;
    }

    /**
     * Sliding-window rate limit for save writes, tracked in the session.
     *
     * Allows $maxPerWindow writes within $windowSeconds. Returns true when
     * the caller should be rejected with 429.
     */
    private function isRateLimited(): bool
    {
        $maxPerWindow = (int) $this->config->get('game.save_rate_limit', 20);
        $windowSeconds = (int) $this->config->get('game.save_rate_window', 10);
        if ($maxPerWindow <= 0) {
            return false; // disabled
        }

        $now = time();
        $recent = $this->session->get('save_rate_log');
        if (!is_array($recent)) {
            $recent = [];
        }

        // Drop timestamps outside the window.
        $recent = array_values(array_filter(
            $recent,
            static function ($ts) use ($now, $windowSeconds): bool {
                return is_int($ts) && ($now - $ts) < $windowSeconds;
            }
        ));

        if (count($recent) >= $maxPerWindow) {
            // Do not extend the window on rejection.
            $this->session->set('save_rate_log', $recent);
            return true;
        }

        $recent[] = $now;
        $this->session->set('save_rate_log', $recent);
        return false;
    }
}
