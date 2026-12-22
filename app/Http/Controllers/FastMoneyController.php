<?php

namespace App\Http\Controllers;

use App\Enums\GameStatus;
use App\Models\FastMoneyEntry;
use App\Models\Game;
use App\Models\Player;
use App\Models\Question;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class FastMoneyController extends Controller
{
    public const int QUESTIONS = 5;

    /** Picks the two players of the winning team and five fresh questions. */
    public function store(Request $request, Game $game): RedirectResponse
    {
        abort_unless($game->status === GameStatus::Finished, 409);
        abort_if($game->fastMoneyEntries()->exists(), 409);

        $playerIds = Player::whereIn('team_id', $game->teams()->select('id'))->pluck('id');

        /** @var list<int> $players */
        $players = $request->validate([
            'player_ids' => ['required', 'array', 'size:2'],
            'player_ids.*' => ['integer', 'distinct', Rule::in($playerIds)],
        ])['player_ids'];

        $questions = Question::available()
            ->whereNotIn('id', $game->rounds()->select('question_id'))
            ->limit(self::QUESTIONS)
            ->pluck('id');

        if ($questions->count() < self::QUESTIONS) {
            throw ValidationException::withMessages([
                'player_ids' => 'There are not enough questions left for the fast money round.',
            ]);
        }

        DB::transaction(function () use ($game, $players, $questions) {
            foreach ($players as $playerId) {
                foreach ($questions as $questionId) {
                    $game->fastMoneyEntries()->create([
                        'player_id' => $playerId,
                        'question_id' => $questionId,
                    ]);
                }
            }

            Question::whereIn('id', $questions)->update(['last_used_game' => $game->id]);
            $game->update(['status' => GameStatus::FastMoney]);
        });

        return to_route('games.show', $game);
    }

    /** Records an answer worked out in the browser; a null answer clears it. */
    public function update(Request $request, Game $game, FastMoneyEntry $fastMoneyEntry): Response
    {
        abort_unless($game->status === GameStatus::FastMoney, 409);

        $fastMoneyEntry->update($request->validate([
            'answer' => ['present', 'nullable', 'string', 'max:100'],
            'points' => ['required', 'integer', 'min:0', 'max:100'],
        ]));

        return response()->noContent();
    }
}
