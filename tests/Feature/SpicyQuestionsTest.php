<?php

use App\Enums\QuestionTone;
use App\Models\Game;
use App\Models\Question;

function spicyQuestion(int $number): Question
{
    $question = Question::create(['text' => "Picantă {$number}?", 'source' => 'estimare', 'tone' => QuestionTone::Spicy]);
    $question->answers()->createMany([
        ['text' => "P{$number}", 'points' => 60, 'position' => 1, 'synonyms' => []],
        ['text' => "Q{$number}", 'points' => 30, 'position' => 2, 'synonyms' => []],
        ['text' => "R{$number}", 'points' => 10, 'position' => 3, 'synonyms' => []],
    ]);

    return $question;
}

function startGame(): Game
{
    test()->post(route('games.store'), ['teams' => [
        ['name' => 'Roșii', 'captain' => 'Ana', 'members' => ['Vlad']],
        ['name' => 'Albaștrii', 'captain' => 'Ion', 'members' => ['Maria']],
    ]]);

    return Game::sole();
}

function spicyRounds(Game $game): int
{
    return $game->rounds()->with('question')->get()
        ->filter(fn ($round) => $round->question->tone === QuestionTone::Spicy)
        ->count();
}

it('puts at least two spicy questions in every game', function () {
    createQuestions(40);
    spicyQuestion(1);
    spicyQuestion(2);
    spicyQuestion(3);

    expect(spicyRounds(startGame()))->toBeGreaterThanOrEqual(Game::SPICY_QUESTIONS);
});

it('still starts a game when the bank has fewer spicy questions', function () {
    createQuestions(10);
    spicyQuestion(1);

    expect(spicyRounds(startGame()))->toBe(1);
});

it('replaces a spicy question with another spicy one', function () {
    createQuestions(40);
    spicyQuestion(1);
    spicyQuestion(2);
    spicyQuestion(3);

    $game = startGame();
    $round = $game->rounds()->with('question')->get()
        ->first(fn ($round) => $round->question->tone === QuestionTone::Spicy);

    // The round must be the current one to be replaced.
    $game->update(['current_round' => $round->number]);

    $this->post(route('games.rounds.question', ['game' => $game, 'round' => $round->number]))->assertRedirect();

    expect($round->fresh()->question->tone)->toBe(QuestionTone::Spicy)
        ->and($round->fresh()->question_id)->not->toBe($round->question_id);
});
