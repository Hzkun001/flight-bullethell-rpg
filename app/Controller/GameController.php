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
        
        $ownerToken = $this->session->get('owner_token');
        if (!$ownerToken) {
            $ownerToken = bin2hex(random_bytes(16));
            $this->session->set('owner_token', $ownerToken);
        }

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
        $entries = $this->repository->getLeaderboard(20);

        $this->app->render('game/leaderboard', [
            'title' => 'Hall of Determination - Leaderboard',
            'csp_nonce' => $nonce,
            'base_url' => $baseUrl,
            'entries' => $entries,
        ]);
    }
}
