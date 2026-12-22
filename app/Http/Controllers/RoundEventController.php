<?php

namespace App\Http\Controllers;

use App\Enums\RoundEventType;
use App\Models\Game;
use App\Models\Round;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Saves each buzz, answer, strike, choice and reveal as it happens on the board. */
class RoundEventController extends Controller
{
    public function store(Request $request, Game $game, Round $round): Response
    {
        abort_unless($game->isCurrent($round), 409);

        $type = RoundEventType::tryFrom((string) $request->input('type'));

        $event = $request->validate([
            'type' => ['required', Rule::enum(RoundEventType::class)],
            'answer_id' => [
                Rule::requiredIf($type?->needsAnswer() ?? false),
                Rule::prohibitedIf(! ($type?->needsAnswer() ?? true)),
                'nullable',
                Rule::exists('answers', 'id')->where('question_id', $round->question_id),
            ],
            'team_id' => [
                Rule::requiredIf($type?->needsTeam() ?? false),
                'nullable',
                Rule::in($game->teams()->pluck('id')),
            ],
        ]);

        DB::transaction(function () use ($game, $round, $event, $type) {
            $round->events()->create($event);

            if ($type === RoundEventType::Control) {
                $this->setPlayingTeam($game, $round, $event['team_id']);
            }
        });

        return response()->noContent();
    }

    /** Undo: removes the last event of the round. */
    public function destroyLast(Game $game, Round $round): Response
    {
        abort_unless($game->isCurrent($round), 409);

        DB::transaction(function () use ($game, $round) {
            $event = $round->events()->latest('id')->first();
            $event?->delete();

            if ($event?->type === RoundEventType::Control) {
                $this->setPlayingTeam($game, $round, null);
            }
        });

        return response()->noContent();
    }

    private function setPlayingTeam(Game $game, Round $round, ?int $teamId): void
    {
        $round->update(['playing_team_id' => $teamId]);
        $game->teams()->update(['is_playing' => false]);

        if ($teamId !== null) {
            $game->teams()->whereKey($teamId)->update(['is_playing' => true]);
        }
    }
}
