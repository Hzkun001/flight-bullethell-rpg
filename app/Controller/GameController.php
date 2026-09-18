<?php

declare(strict_types=1);

namespace App\Controller;

use App\Service\SaveRepository;
use App\Utils\Config;
use flight\Engine;

use flight\Session;

class GameController
{
    private Engine $app;
    private Config $config;
    private SaveRepository $repository;
    private Session $session;

    public function __construct(Engine $app, Config $config, SaveRepository $repository, Session $session)
    {
        $this->app = $app;
        $this->config = $config;
        $this->repository = $repository;
        $this->session = $session;
    }

    public function index(): void
    {
        $nonce = (string) $this->app->get('csp_nonce');
        $baseUrl = (string) $this->config->get('app.base_url', '/');

        $ownerToken = $this->ensureOwnerToken();

        $this->app->render('game/index', [
            'title' => 'UNDERTALE: The Sunken Ruins',
            'csp_nonce' => $nonce,
            'base_url' => $baseUrl,
            'owner_token' => $ownerToken,
        ]);
    }

    public function leaderboard(): void
    {
        $nonce = (string) $this->app->get('csp_nonce');
        $baseUrl = (string) $this->config->get('app.base_url', '/');

        // Optional category filter: /leaderboard?route=pacifist|neutral|genocide
        $routeParam = $this->app->request()->query->route ?? null;
        $activeRoute = is_string($routeParam) ? strtolower(trim($routeParam)) : '';
        if (!in_array($activeRoute, ['pacifist', 'neutral', 'genocide'], true)) {
            $activeRoute = '';
        }

        $entries = $this->repository->getLeaderboard(20, $activeRoute !== '' ? $activeRoute : null);

        $this->app->render('game/leaderboard', [
            'title' => 'Hall of Determination - Leaderboard',
            'csp_nonce' => $nonce,
            'base_url' => $baseUrl,
            'entries' => $entries,
            'active_route' => $activeRoute,
        ]);
    }

    /**
     * Return the current session owner token, creating one on first use.
     *
     * Keeps ownership stable across page loads and API calls so saves can be
     * claimed even before the player ever opens a save dialog.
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
}
