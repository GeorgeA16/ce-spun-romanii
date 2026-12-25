<?php

use App\Enums\GameStatus;
use App\Models\Game;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    createQuestions(12);

    $this->post(route('games.store'), ['teams' => [
        ['name' => 'Roșii', 'captain' => 'Ana', 'members' => ['Vlad', 'Dana']],
        ['name' => 'Albaștrii', 'captain' => 'Ion', 'members' => ['Maria']],
    ]]);

    $this->game = Game::sole();
});

it('shares whether the testing shortcuts are on', function () {
    $this->get(route('prepare'))
        ->assertInertia(fn (Assert $page) => $page->where('devTools', true));

    app()->detectEnvironment(fn () => 'production');

    $this->get(route('prepare'))
        ->assertInertia(fn (Assert $page) => $page->where('devTools', false));
});

it('skips to fast money with the leading team', function () {
    $blue = $this->game->teams->last();
    $blue->update(['score' => 5]);

    $this->post(route('games.dev.fast-money', $this->game))
        ->assertRedirect($this->game->hostUrl());

    $game = $this->game->fresh();
    $entries = $game->fastMoneyEntries;

    expect($game->status)->toBe(GameStatus::FastMoney)
        ->and($game->rounds->pluck('winning_team_id')->unique()->all())->toBe([$blue->id])
        ->and($blue->fresh()->score)->toBe(5 + 10 * array_sum(Game::MULTIPLIERS))
        ->and($entries)->toHaveCount(10)
        ->and($entries->pluck('player_id')->unique()->values()->all())
        ->toBe($blue->players()->orderBy('id')->limit(2)->pluck('id')->all());
});

it('starts fast money from a finished game', function () {
    $this->post(route('games.finish', $this->game));

    $this->post(route('games.dev.fast-money', $this->game))->assertRedirect();

    expect($this->game->fresh()->status)->toBe(GameStatus::FastMoney);

    $this->post(route('games.dev.fast-money', $this->game))->assertConflict();
});

it('is not available outside the local environment', function () {
    app()->detectEnvironment(fn () => 'production');
    $this->withoutMiddleware(PreventRequestForgery::class);

    $this->post(route('games.dev.fast-money', $this->game))->assertNotFound();

    expect($this->game->fresh()->status)->toBe(GameStatus::Playing);
});

it('needs the presenter', function () {
    $this->flushSession();

    $this->post(route('games.dev.fast-money', $this->game))->assertForbidden();
});
