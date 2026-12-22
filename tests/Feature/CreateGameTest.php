<?php

use App\Enums\GameStatus;
use App\Models\Game;
use App\Models\Question;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(fn () => createQuestions(7));

function team(string $name, array $overrides = []): array
{
    return ['name' => $name, 'captain' => 'Ana', 'members' => ['Vlad'], ...$overrides];
}

it('creates a game with two teams and their players', function () {
    $response = $this->post(route('games.store'), ['teams' => [
        team('Sarmalele Turbate', ['captain' => 'Andrei', 'members' => ['Ioana', 'Mihai']]),
        team('Mămăliga Furioasă'),
    ]]);

    $game = Game::sole();
    $response->assertRedirect(route('games.show', $game));

    expect($game->teams->pluck('name')->all())->toBe(['Sarmalele Turbate', 'Mămăliga Furioasă'])
        ->and($game->teams[0]->players->pluck('is_captain', 'name')->all())
        ->toBe(['Andrei' => true, 'Ioana' => false, 'Mihai' => false]);

    $this->get(route('games.show', $game))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Game')
            ->has('teams', 2)
            ->where('round.number', 1)
            ->has('round.answers', 3));
});

it('plays five rounds with fresh questions and bigger last rounds', function () {
    Question::whereKey([1, 2])->update(['last_used_game' => 99]);

    $this->post(route('games.store'), ['teams' => [team('A'), team('B')]]);

    $game = Game::sole();
    $rounds = $game->rounds;

    expect($game->status)->toBe(GameStatus::Playing)
        ->and($game->current_round)->toBe(1)
        ->and($rounds->pluck('multiplier')->all())->toBe([1, 1, 1, 2, 3])
        ->and($rounds->pluck('question_id')->sort()->values()->all())->toBe([3, 4, 5, 6, 7])
        ->and(Question::where('last_used_game', $game->id)->count())->toBe(5);
});

it('needs enough questions to start', function () {
    Question::query()->delete();

    $this->post(route('games.store'), ['teams' => [team('A'), team('B')]])
        ->assertSessionHasErrors('teams');
});

it('rejects an invalid setup', function (array $teams, string $field) {
    $this->post(route('games.store'), ['teams' => $teams])->assertSessionHasErrors($field);

    expect(Game::count())->toBe(0);
})->with([
    'one team' => [[team('A')], 'teams'],
    'same team name' => [[team('A'), team('a')], 'teams.1.name'],
    'long team name' => [[team('A'), team(str_repeat('b', 31))], 'teams.1.name'],
    'blank captain' => [[team('A', ['captain' => '  ']), team('B')], 'teams.0.captain'],
    'long member name' => [[team('A'), team('B', ['members' => [str_repeat('x', 16)]])], 'teams.1.members.0'],
    'captain alone' => [[team('A', ['members' => []]), team('B')], 'teams.0.members'],
    '9 players' => [[team('A', ['members' => array_fill(0, 8, 'X')]), team('B')], 'teams.0.members'],
]);

it('returns 404 for an unknown game', function () {
    $this->get('/game/'.Str::uuid())->assertNotFound();
});
