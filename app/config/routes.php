<?php

/**
 * Application routes.
 *
 * @var \flight\net\Router $router
 * @var \flight\Engine $app
 * @var \App\Utils\Config $config
 */

use App\Controller\GameApiController;
use App\Controller\GameController;
use App\Controller\HomeController;
use App\Controller\PostController;
use App\Middleware\SecurityHeadersMiddleware;
use App\Utils\DatabaseFactory;
use flight\net\Router;

$router->group('', function (Router $router) use ($config) {
    // Direct root to Game view
    $router->get('/', [GameController::class, 'index']);
    $router->get('/game', [GameController::class, 'index']);
    $router->get('/leaderboard', [GameController::class, 'leaderboard']);

    // Game API endpoints
    $router->group('/api/game', function (Router $router) {
        $router->get('/session', [GameApiController::class, 'session']);
        $router->get('/save/@name', [GameApiController::class, 'loadSave']);
        $router->post('/save', [GameApiController::class, 'storeSave']);
        $router->get('/leaderboard', [GameApiController::class, 'leaderboard']);
    });

    // Posts demo requires SimplePdo (PostController). Skip when DB is disabled.
    if (DatabaseFactory::isEnabled($config)) {
        $router->get('/posts', [PostController::class, 'index']);
        $router->get('/posts/@id:[0-9]+', [PostController::class, 'show']);

        $router->group('/api', function (Router $router) {
            $router->get('/posts', [PostController::class, 'apiIndex']);
            $router->get('/posts/@id:[0-9]+', [PostController::class, 'apiShow']);
        });
    }
}, [SecurityHeadersMiddleware::class]);
