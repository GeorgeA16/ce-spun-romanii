<?php

namespace App\Http\Controllers;

use App\Enums\GameStatus;
use App\Models\FastMoneyEntry;
use App\Models\Game;
use App\Models\Player;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class FastMoneyController extends Controller
{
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

        if (! $game->startFastMoney($players)) {
            throw ValidationException::withMessages([
                'player_ids' => 'There are not enough questions left for the fast money round.',
            ]);
        }

        return redirect($game->hostUrl());
    }

    /** Swaps the question of this entry, for both players. */
    public function replaceQuestion(Game $game, FastMoneyEntry $fastMoneyEntry): RedirectResponse
    {
        abort_unless($game->status === GameStatus::FastMoney, 409);

        $game->replaceFastMoneyQuestion($fastMoneyEntry->question_id);

        return redirect($game->hostUrl());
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
