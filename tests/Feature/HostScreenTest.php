<?php

use App\Models\Game;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    createQuestions(7);

    $this->post(route('games.store'), ['teams' => [
        ['name' => 'Roșii', 'captain' => 'Ana', 'members' => ['Vlad']],
        ['name' => 'Albaștrii', 'captain' => 'Ion', 'members' => ['Maria']],
    ]]);

    $this->game = Game::sole();
});

it('gives every game its own secret presenter link', function () {
    expect($this->game->host_key)->toHaveLength(32)
        ->and($this->game->hostUrl())->toEndWith("/game/{$this->game->uuid}/host/{$this->game->host_key}");
});

it('shows the players screen with nothing but the game id', function () {
    $this->get(route('games.show', $this->game))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Display')
            ->where('game', ['uuid' => $this->game->uuid])
            ->missing('round')
            ->missing('teams'));
});

it('opens the presenter page only with the right key', function () {
    $this->get(route('games.host', ['game' => $this->game, 'key' => 'wrong']))->assertNotFound();

    $this->get($this->game->hostUrl())
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Game')->has('round.answers', 3));
});

it('lets only the presenter change the game', function () {
    $round = ['game' => $this->game, 'round' => 1];
    $team = $this->game->teams->first();

    // A browser that only knows the players' screen.
    $this->flushSession();

    $this->post(route('games.rounds.events.store', $round), ['type' => 'buzz', 'answer_id' => null, 'team_id' => $team->id])
        ->assertForbidden();
    $this->post(route('games.finish', $this->game))->assertForbidden();
    $this->post(route('games.fast-money.store', $this->game), ['player_ids' => []])->assertForbidden();

    // Opening the presenter's link gives it the controls.
    $this->get($this->game->hostUrl());

    $this->post(route('games.rounds.events.store', $round), ['type' => 'buzz', 'answer_id' => null, 'team_id' => $team->id])
        ->assertNoContent();
});

it('keeps the presenter of one game out of another', function () {
    $other = Game::create(['status' => 'playing', 'current_round' => 1]);

    $this->post(route('games.finish', $other))->assertForbidden();
});
