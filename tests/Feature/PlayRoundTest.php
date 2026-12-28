<?php

use App\Enums\GameStatus;
use App\Enums\RoundEventType;
use App\Models\Game;
use App\Models\Question;
use App\Models\Round;
use App\Models\Team;

beforeEach(function () {
    createQuestions(7);

    $this->post(route('games.store'), ['teams' => [
        ['name' => 'Roșii', 'captain' => 'Ana', 'members' => ['Vlad']],
        ['name' => 'Albaștrii', 'captain' => 'Ion', 'members' => ['Maria']],
    ]]);

    $this->game = Game::sole();
    [$this->red, $this->blue] = $this->game->teams->all();
});

function currentGameRound(int $number = 1): Round
{
    return test()->game->rounds()->where('number', $number)->sole();
}

function roundUrl(string $name, int $number = 1): string
{
    return route("games.rounds.{$name}", ['game' => test()->game, 'round' => $number]);
}

it('sets the team that plays when the face-off winner chooses, and undoes it', function () {
    $this->post(roundUrl('events.store'), ['type' => 'buzz', 'answer_id' => null, 'team_id' => $this->red->id])->assertNoContent();
    $this->post(roundUrl('events.store'), ['type' => 'control', 'answer_id' => null, 'team_id' => $this->blue->id])->assertNoContent();

    expect(currentGameRound()->playing_team_id)->toBe($this->blue->id)
        ->and($this->blue->fresh()->is_playing)->toBeTrue()
        ->and($this->red->fresh()->is_playing)->toBeFalse();

    $this->delete(roundUrl('events.destroy'))->assertNoContent();

    expect(currentGameRound()->playing_team_id)->toBeNull()
        ->and($this->blue->fresh()->is_playing)->toBeFalse();
});

it('needs a team for a buzz and a choice', function (string $type) {
    $this->postJson(roundUrl('events.store'), ['type' => $type, 'team_id' => null])
        ->assertJsonValidationErrors('team_id');
})->with(['buzz', 'control', 'strike']);

it('records answers and strikes, and undoes the last one', function () {
    $answer = currentGameRound()->question->answers->first();

    $this->post(roundUrl('events.store'), ['type' => 'answer', 'answer_id' => $answer->id, 'team_id' => $this->red->id])->assertNoContent();
    // The board sends every key, with null for the ones that do not apply.
    $this->post(roundUrl('events.store'), ['type' => 'strike', 'answer_id' => null, 'team_id' => $this->red->id])->assertNoContent();

    expect(currentGameRound()->events->pluck('type')->all())->toBe([RoundEventType::Answer, RoundEventType::Strike]);

    $this->delete(roundUrl('events.destroy'))->assertNoContent();

    expect(currentGameRound()->events->pluck('type')->all())->toBe([RoundEventType::Answer]);
});

it('only accepts answers of the round question', function () {
    $otherAnswer = currentGameRound(2)->question->answers->first();

    $this->postJson(roundUrl('events.store'), ['type' => 'answer', 'answer_id' => $otherAnswer->id])
        ->assertJsonValidationErrors('answer_id');
    $this->postJson(roundUrl('events.store'), ['type' => 'strike', 'team_id' => 999])
        ->assertJsonValidationErrors('team_id');
});

it('gives the round points to the winner and moves on', function () {
    $this->post(roundUrl('end'), ['winning_team_id' => $this->blue->id, 'points' => 80, 'is_steal' => true])
        ->assertRedirect($this->game->hostUrl());

    expect($this->blue->fresh()->score)->toBe(80)
        ->and($this->red->fresh()->score)->toBe(0)
        ->and(currentGameRound()->is_steal)->toBeTrue()
        ->and($this->game->fresh()->current_round)->toBe(2);
});

it('allows a round to end without a winner', function () {
    $this->post(roundUrl('end'), ['winning_team_id' => null, 'points' => 0, 'is_steal' => false]);

    expect(Team::sum('score'))->toBe(0)
        ->and($this->game->fresh()->current_round)->toBe(2);
});

it('finishes the game after the last round', function () {
    $this->game->update(['current_round' => 5]);

    $this->post(roundUrl('end', 5), ['winning_team_id' => $this->red->id, 'points' => 300, 'is_steal' => false]);

    expect($this->game->fresh()->status)->toBe(GameStatus::Finished)
        ->and($this->red->fresh()->score)->toBe(300);
});

it('rejects more points than the round can give', function () {
    $this->post(roundUrl('end'), ['winning_team_id' => $this->red->id, 'points' => 101, 'is_steal' => false])
        ->assertSessionHasErrors('points');
});

it('only changes the current round', function () {
    $this->post(roundUrl('end', 2), ['winning_team_id' => null, 'points' => 0, 'is_steal' => false])->assertConflict();
    $this->post(roundUrl('events.store', 3), ['type' => 'strike', 'team_id' => $this->red->id])->assertConflict();
});

it('replaces the question with one not used in this game', function () {
    $used = $this->game->rounds()->pluck('question_id');

    $this->post(roundUrl('question'))->assertRedirect();

    $question = currentGameRound()->question;

    expect($used)->not->toContain($question->id)
        ->and($question->last_used_game)->toBe($this->game->id);
});

it('starts the round again when the question is replaced halfway', function () {
    $this->red->update(['score' => 40]);
    $before = currentGameRound()->question_id;

    $this->post(roundUrl('events.store'), ['type' => 'buzz', 'team_id' => $this->red->id]);
    $this->post(roundUrl('events.store'), ['type' => 'control', 'team_id' => $this->red->id]);
    $this->post(roundUrl('events.store'), ['type' => 'strike', 'team_id' => $this->red->id]);

    $this->post(roundUrl('question'))->assertRedirect($this->game->hostUrl());

    $round = currentGameRound();

    expect($round->question_id)->not->toBe($before)
        ->and($round->events()->count())->toBe(0)
        ->and($round->playing_team_id)->toBeNull()
        ->and($this->red->fresh())->is_playing->toBeFalsy()->score->toBe(40)
        ->and($this->game->fresh()->current_round)->toBe(1);
});

it('only replaces the question of the current round', function () {
    $this->post(roundUrl('question', 2))->assertConflict();
});

it('ends the game early', function () {
    $this->post(route('games.finish', $this->game))->assertRedirect();

    expect($this->game->fresh()->status)->toBe(GameStatus::Finished);

    $this->get($this->game->hostUrl())
        ->assertInertia(fn ($page) => $page->where('game.status', 'finished')->where('round', null));
});

it('shows the events so a refresh resumes the round', function () {
    $this->post(roundUrl('events.store'), ['type' => 'strike', 'team_id' => $this->red->id]);

    $this->get($this->game->hostUrl())
        ->assertInertia(fn ($page) => $page->where('round.events.0', [
            'type' => 'strike', 'answerId' => null, 'teamId' => $this->red->id,
        ]));
});

it('does not hand out questions missing from the bank', function () {
    Question::query()->update(['active' => false]);

    $this->post(roundUrl('question'));

    expect(currentGameRound()->question_id)->toBe($this->game->rounds()->where('number', 1)->value('question_id'));
});
