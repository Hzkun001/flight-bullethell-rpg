<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Controller\GameController;
use App\Service\SaveRepository;
use App\Utils\Config;
use flight\Engine;
use PHPUnit\Framework\TestCase;

use flight\Session;

class GameControllerTest extends TestCase
{
    public function testIndexRendersTwigViewWithNonce(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->onlyMethods(['get'])
            ->addMethods(['render'])
            ->getMock();
        $config = new Config(['app' => ['base_url' => '/']]);
        $repo = $this->createMock(SaveRepository::class);
        $session = $this->createMock(Session::class);

        $app->method('get')->willReturnCallback(function (string $key) {
            return $key === 'csp_nonce' ? 'test-nonce-123' : null;
        });
        
        $session->method('get')->with('owner_token')->willReturn('test-token');

        $app->expects($this->once())
            ->method('render')
            ->with(
                'game/index',
                $this->callback(function (array $params) {
                    return isset($params['csp_nonce']) && $params['csp_nonce'] === 'test-nonce-123'
                        && isset($params['title'])
                        && isset($params['base_url']) && $params['base_url'] === '/'
                        && isset($params['owner_token']) && $params['owner_token'] === 'test-token';
                })
            );

        $controller = new GameController($app, $config, $repo, $session);
        $controller->index();
    }

    public function testLeaderboardRendersTwigViewWithEntries(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->onlyMethods(['get'])
            ->addMethods(['render', 'request'])
            ->getMock();
        $config = new Config(['app' => ['base_url' => '/']]);
        $repo = $this->createMock(SaveRepository::class);
        $session = $this->createMock(Session::class);

        $app->method('get')->willReturnCallback(function (string $key) {
            return $key === 'csp_nonce' ? 'test-nonce-456' : null;
        });

        $request = $this->createMock(\flight\net\Request::class);
        $request->query = new \flight\util\Collection([]);
        $app->method('request')->willReturn($request);

        $entries = [
            ['player_name' => 'FRISK', 'kills' => 0, 'playtime_seconds' => 120],
        ];
        $repo->expects($this->once())
            ->method('getLeaderboard')
            ->with(20, null)
            ->willReturn($entries);

        $app->expects($this->once())
            ->method('render')
            ->with(
                'game/leaderboard',
                $this->callback(function (array $params) use ($entries) {
                    return isset($params['csp_nonce']) && $params['csp_nonce'] === 'test-nonce-456'
                        && isset($params['title'])
                        && isset($params['entries']) && $params['entries'] === $entries;
                })
            );

        $controller = new GameController($app, $config, $repo, $session);
        $controller->leaderboard();
    }

    public function testLeaderboardPassesRouteFilter(): void
    {
        $app = $this->getMockBuilder(Engine::class)
            ->disableOriginalConstructor()
            ->onlyMethods(['get'])
            ->addMethods(['render', 'request'])
            ->getMock();
        $config = new Config(['app' => ['base_url' => '/']]);
        $repo = $this->createMock(SaveRepository::class);
        $session = $this->createMock(Session::class);

        $app->method('get')->willReturn('nonce');
        $request = $this->createMock(\flight\net\Request::class);
        $request->query = new \flight\util\Collection(['route' => 'pacifist']);
        $app->method('request')->willReturn($request);

        $repo->expects($this->once())
            ->method('getLeaderboard')
            ->with(20, 'pacifist')
            ->willReturn([]);

        $app->expects($this->once())
            ->method('render')
            ->with('game/leaderboard', $this->callback(function (array $params) {
                return $params['active_route'] === 'pacifist';
            }));

        $controller = new GameController($app, $config, $repo, $session);
        $controller->leaderboard();
    }
}
