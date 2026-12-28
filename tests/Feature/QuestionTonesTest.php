<?php

use App\Enums\QuestionTone;
use App\Models\Game;
use App\Models\Question;

function toneQuestion(QuestionTone $tone, int $number): Question
{
    $question = Question::create(['text' => "{$tone->value} {$number}?", 'source' => 'estimare', 'tone' => $tone]);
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

function toneRounds(Game $game, QuestionTone $tone): int
{
    return $game->rounds()->with('question')->get()
        ->filter(fn ($round) => $round->question->tone === $tone)
        ->count();
}

it('puts at least two questions from the show and two spicy ones in every game', function () {
    createQuestions(40);

    foreach (range(1, 3) as $number) {
        toneQuestion(QuestionTone::Spicy, $number);
        toneQuestion(QuestionTone::Show, $number);
    }

    $game = startGame();

    expect($game->rounds()->pluck('question_id')->unique())->toHaveCount(5)
        ->and(toneRounds($game, QuestionTone::Show))->toBeGreaterThanOrEqual(Game::SHOW_QUESTIONS)
        ->and(toneRounds($game, QuestionTone::Spicy))->toBeGreaterThanOrEqual(Game::SPICY_QUESTIONS);
});

it('still starts a game when the bank has fewer spicy questions', function () {
    createQuestions(10);
    toneQuestion(QuestionTone::Spicy, 1);

    expect(toneRounds(startGame(), QuestionTone::Spicy))->toBe(1);
});

it('replaces a question with another one of the same tone', function (QuestionTone $tone) {
    createQuestions(40);

    foreach (range(1, 6) as $number) {
        toneQuestion($tone, $number);
    }

    $game = startGame();
    $round = $game->rounds()->with('question')->get()
        ->first(fn ($round) => $round->question->tone === $tone);

    // The round must be the current one to be replaced.
    $game->update(['current_round' => $round->number]);

    // At most five of the six are in the game already, so one is always left.
    $this->post(route('games.rounds.question', ['game' => $game, 'round' => $round->number]))->assertRedirect();

    expect($round->fresh()->question->tone)->toBe($tone)
        ->and($round->fresh()->question_id)->not->toBe($round->question_id);
})->with([QuestionTone::Spicy, QuestionTone::Show]);

it('keeps spicy questions and the ones from the show out of fast money', function () {
    createQuestions(10);

    foreach (range(1, 20) as $number) {
        toneQuestion(QuestionTone::Spicy, $number);
        toneQuestion(QuestionTone::Show, $number);
    }

    $game = startGame();

    expect($game->startFastMoney($game->teams->first()->players->pluck('id')->all()))->toBeTrue();

    $tones = Question::whereIn('id', $game->fastMoneyEntries()->pluck('question_id'))->get()->pluck('tone');

    expect($tones)->toHaveCount(5)
        ->and($tones->unique()->all())->toBe([QuestionTone::Normal]);
});
