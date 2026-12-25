<?php

namespace App\Http\Middleware;

use App\Models\Game;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Only the browser that opened the presenter's link can change a game:
 * the players' screen has the game's address, not its key.
 */
class EnsureGameHost
{
    public function handle(Request $request, Closure $next): Response
    {
        $game = $request->route('game');

        abort_unless($game instanceof Game && $game->isHostedBy($request), 403);

        return $next($request);
    }
}
