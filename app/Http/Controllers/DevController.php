<?php

namespace App\Http\Controllers;

use App\Enums\GameStatus;
use App\Models\Game;
use App\Models\Player;
use App\Models\Team;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Shortcuts for testing the game quickly; they only work locally. */
class DevController extends Controller
{
    public static function enabled(): bool
    {
        return app()->environment('local', 'testing');
    }

    /** Ends the rounds left, giving their points to the leading team, and starts fast money. */
    public function fastMoney(Game $game): RedirectResponse
    {
        abort_unless(self::enabled(), 404);
        abort_if($game->status === GameStatus::FastMoney || $game->fastMoneyEntries()->exists(), 409);

        DB::transaction(function () use ($game) {
            if ($game->status !== GameStatus::Playing) {
                return;
            }

            foreach ($game->rounds()->where('number', '>=', $game->current_round)->get() as $round) {
                $leader = $this->leader($game);
                $points = 10 * $round->multiplier;

                $round->update(['winning_team_id' => $leader->id, 'points' => $points, 'is_steal' => false]);
                $leader->increment('score', $points);
            }

            $game->teams()->update(['is_playing' => false]);
            $game->update(['status' => GameStatus::Finished]);
        });

        $players = $this->leader($game)->players()->orderBy('id')->limit(2)->get()
            ->map(fn (Player $player) => $player->id)->all();

        if (! $game->startFastMoney($players)) {
            throw ValidationException::withMessages([
                'game' => 'There are not enough questions left for the fast money round.',
            ]);
        }

        return redirect($game->hostUrl());
    }

    private function leader(Game $game): Team
    {
        return $game->teams()->orderByDesc('score')->orderBy('id')->firstOrFail();
    }
}
