<?php

namespace App\Http\Controllers;

use App\Enums\GameStatus;
use App\Models\Game;
use App\Models\Question;
use App\Models\Round;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class RoundController extends Controller
{
    /** Swaps the question at any point of the round, which then starts from the beginning. */
    public function replaceQuestion(Game $game, Round $round): RedirectResponse
    {
        abort_unless($game->isCurrent($round), 409);

        $used = $game->rounds()->pluck('question_id');

        // The same tone, so the game keeps its spicy questions and the ones from the show.
        $question = Question::available()->whereNotIn('id', $used)->where('tone', $round->question->tone)->first()
            ?? Question::available()->whereNotIn('id', $used)->first();

        if ($question !== null) {
            DB::transaction(function () use ($game, $round, $question) {
                $round->events()->delete();
                $round->update(['question_id' => $question->id, 'playing_team_id' => null]);
                $game->teams()->update(['is_playing' => false]);
                $question->update(['last_used_game' => $game->id]);
            });
        }

        return redirect($game->hostUrl());
    }

    /** Records the result worked out by the board and moves on to the next round. */
    public function end(Request $request, Game $game, Round $round): RedirectResponse
    {
        abort_unless($game->isCurrent($round), 409);

        $result = $request->validate([
            'winning_team_id' => ['nullable', Rule::in($game->teams()->pluck('id'))],
            'points' => ['required', 'integer', 'min:0', 'max:'.(100 * $round->multiplier)],
            'is_steal' => ['required', 'boolean'],
        ]);

        DB::transaction(function () use ($game, $round, $result) {
            $round->update($result);

            if (isset($result['winning_team_id'])) {
                $game->teams()->whereKey($result['winning_team_id'])->increment('score', $result['points']);
            }

            $game->teams()->update(['is_playing' => false]);

            $isLast = $round->number === $game->rounds()->max('number');

            $game->update($isLast
                ? ['status' => GameStatus::Finished]
                : ['current_round' => $round->number + 1]);
        });

        return redirect($game->hostUrl());
    }
}
