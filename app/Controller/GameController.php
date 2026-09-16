<?php

declare(strict_types=1);

namespace App\Controller;

use App\Service\SaveRepository;
use App\Utils\Config;
use flight\Engine;

class GameController
{
    private Engine $app;
    private Config $config;
    private SaveRepository $repository;

    public function __construct(Engine $app, Config $config, SaveRepository $repository)
    {
        $this->app = $app;
        $this->config = $config;
        $this->repository = $repository;
    }

    public function index(): void
    {
        $nonce = (string) $this->app->get('csp_nonce');
        $baseUrl = (string) $this->config->get('app.base_url', '/');

        $this->app->render('game/index', [
            'title' => 'UNDERTALE: The Sunken Ruins',
            'csp_nonce' => $nonce,
            'base_url' => $baseUrl,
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
