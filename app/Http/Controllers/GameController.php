<?php

namespace App\Http\Controllers;

use App\Enums\GameStatus;
use App\Enums\QuestionTone;
use App\Http\Requests\StoreGameRequest;
use App\Models\Answer;
use App\Models\FastMoneyEntry;
use App\Models\Game;
use App\Models\Player;
use App\Models\Question;
use App\Models\RoundEvent;
use App\Models\Team;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class GameController extends Controller
{
    public function store(StoreGameRequest $request): RedirectResponse
    {
        /** @var list<array{name: string, captain: string, members: list<string>}> $teams */
        $teams = $request->validated('teams');
        $multipliers = Game::multipliers();

        // At least two questions from the show and two spicy ones, the rest from the whole bank, shuffled.
        $chosen = Question::available()->where('tone', QuestionTone::Show)->limit(Game::SHOW_QUESTIONS)->pluck('id')
            ->merge(Question::available()->where('tone', QuestionTone::Spicy)->limit(Game::SPICY_QUESTIONS)->pluck('id'));
        $questions = $chosen
            ->merge(Question::available()->whereNotIn('id', $chosen)->limit(count($multipliers) - $chosen->count())->pluck('id'))
            ->shuffle()
            ->values();

        if ($questions->count() < count($multipliers)) {
            throw ValidationException::withMessages([
                'teams' => 'There are not enough questions. Run php artisan questions:import first.',
            ]);
        }

        $game = DB::transaction(function () use ($teams, $multipliers, $questions) {
            $game = Game::create(['status' => GameStatus::Playing, 'current_round' => 1]);

            foreach ($teams as $data) {
                $team = $game->teams()->create(['name' => $data['name']]);

                $team->players()->create(['name' => $data['captain'], 'is_captain' => true]);
                $team->players()->createMany(
                    array_map(fn (string $name) => ['name' => $name], $data['members']),
                );
            }

            foreach ($multipliers as $index => $multiplier) {
                $game->rounds()->create([
                    'number' => $index + 1,
                    'question_id' => $questions[$index],
                    'multiplier' => $multiplier,
                ]);
            }

            Question::whereIn('id', $questions)->update(['last_used_game' => $game->id]);

            return $game;
        });

        $game->allowHost($request);

        return redirect($game->hostUrl());
    }

    /** The players' screen, on the projector: no controls, no answers. */
    public function show(Game $game): Response
    {
        return Inertia::render('Display', ['game' => ['uuid' => $game->uuid]]);
    }

    /** The presenter's page, opened with the secret link. */
    public function host(Request $request, Game $game, string $key): Response
    {
        abort_unless(hash_equals((string) $game->host_key, $key), 404);

        $game->allowHost($request);

        if ($game->status === GameStatus::FastMoney) {
            return $this->showFastMoney($game);
        }

        $round = $game->status === GameStatus::Playing
            ? $game->rounds()->where('number', $game->current_round)->with('question.answers', 'events')->first()
            : null;

        return Inertia::render('Game', [
            'game' => [
                'uuid' => $game->uuid,
                'status' => $game->status,
                'totalRounds' => count(Game::multipliers()),
            ],
            'teams' => $game->teams()->with('players')->get()->map(fn (Team $team) => [
                'id' => $team->id,
                'name' => $team->name,
                'score' => $team->score,
                'players' => $team->players->map(fn (Player $player) => [
                    'id' => $player->id,
                    'name' => $player->name,
                ]),
            ]),
            'round' => $round === null ? null : [
                'number' => $round->number,
                'multiplier' => $round->multiplier,
                'question' => $round->question->text,
                'answers' => $round->question->answers->map(fn (Answer $answer) => [
                    'id' => $answer->id,
                    'text' => $answer->text,
                    'points' => $answer->points,
                    'synonyms' => $answer->synonyms,
                ]),
                'events' => $round->events->map(fn (RoundEvent $event) => [
                    'type' => $event->type,
                    'answerId' => $event->answer_id,
                    'teamId' => $event->team_id,
                ]),
            ],
            'fastMoney' => $game->fastMoneyEntries()->exists()
                ? ['total' => (int) $game->fastMoneyEntries()->sum('points')]
                : null,
        ]);
    }

    private function showFastMoney(Game $game): Response
    {
        $entries = $game->fastMoneyEntries()->with('player.team', 'question.answers')->orderBy('id')->get();
        $first = $entries->firstOrFail();

        return Inertia::render('FastMoney', [
            'game' => ['uuid' => $game->uuid],
            'team' => ['name' => $first->player->team->name, 'score' => $first->player->team->score],
            'players' => $entries->pluck('player')->unique('id')->values()->map(fn (Player $player) => [
                'id' => $player->id,
                'name' => $player->name,
            ]),
            'questions' => $entries->pluck('question')->unique('id')->values()->map(fn (Question $question) => [
                'id' => $question->id,
                'text' => $question->text,
                'answers' => $question->answers->map(fn (Answer $answer) => [
                    'text' => $answer->text,
                    'points' => $answer->points,
                    'synonyms' => $answer->synonyms,
                ]),
            ]),
            'entries' => $entries->map(fn (FastMoneyEntry $entry) => [
                'id' => $entry->id,
                'playerId' => $entry->player_id,
                'questionId' => $entry->question_id,
                'answer' => $entry->answer,
                'points' => $entry->points,
            ]),
        ]);
    }

    public function finish(Game $game): RedirectResponse
    {
        $game->update(['status' => GameStatus::Finished]);
        $game->teams()->update(['is_playing' => false]);

        return redirect($game->hostUrl());
    }
}
