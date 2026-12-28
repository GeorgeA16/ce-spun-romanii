<?php

use App\Enums\GameStatus;
use App\Models\FastMoneyEntry;
use App\Models\Game;
use App\Models\Question;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    createQuestions(12);

    $this->post(route('games.store'), ['teams' => [
        ['name' => 'Roșii', 'captain' => 'Ana', 'members' => ['Vlad', 'Dana']],
        ['name' => 'Albaștrii', 'captain' => 'Ion', 'members' => ['Maria']],
    ]]);

    $this->game = Game::sole();
    $this->red = $this->game->teams->first();
    $this->players = $this->red->players->pluck('id')->take(2)->all();
});

function finishGame(): void
{
    test()->post(route('games.finish', test()->game));
}

it('starts with two players and five questions not used in the game', function () {
    finishGame();

    $this->post(route('games.fast-money.store', $this->game), ['player_ids' => $this->players])
        ->assertRedirect($this->game->hostUrl());

    $roundQuestions = $this->game->rounds()->pluck('question_id');
    $entries = $this->game->fastMoneyEntries;

    expect($this->game->fresh()->status)->toBe(GameStatus::FastMoney)
        ->and($entries)->toHaveCount(10)
        ->and($entries->pluck('question_id')->unique())->toHaveCount(5)
        ->and($entries->pluck('question_id')->intersect($roundQuestions))->toBeEmpty()
        ->and(Question::whereIn('id', $entries->pluck('question_id'))->pluck('last_used_game')->unique()->all())
        ->toBe([$this->game->id]);
});

it('shows the fast money page with the players in the chosen order', function () {
    finishGame();
    $this->post(route('games.fast-money.store', $this->game), ['player_ids' => array_reverse($this->players)]);

    $this->get($this->game->hostUrl())->assertInertia(fn (Assert $page) => $page
        ->component('FastMoney')
        ->where('team.name', 'Roșii')
        ->where('players.0.id', $this->players[1])
        ->has('questions', 5)
        ->has('questions.0.answers', 3)
        ->has('entries', 10));
});

it('only starts once the rounds are over, and only once', function () {
    $this->post(route('games.fast-money.store', $this->game), ['player_ids' => $this->players])->assertConflict();

    finishGame();
    $this->post(route('games.fast-money.store', $this->game), ['player_ids' => $this->players]);
    $this->post(route('games.fast-money.store', $this->game), ['player_ids' => $this->players])->assertConflict();
});

it('needs two different players of this game', function (array $players) {
    finishGame();

    $this->post(route('games.fast-money.store', $this->game), ['player_ids' => $players])
        ->assertSessionHasErrors();

    expect(FastMoneyEntry::count())->toBe(0);
})->with([
    'one player' => fn () => [test()->players[0]],
    'the same player twice' => fn () => [test()->players[0], test()->players[0]],
    'a stranger' => fn () => [test()->players[0], 999],
]);

it('says when there are not enough questions left', function () {
    finishGame();
    Question::query()->update(['active' => false]);

    $this->post(route('games.fast-money.store', $this->game), ['player_ids' => $this->players])
        ->assertSessionHasErrors('player_ids');
});

it('records and clears answers', function () {
    finishGame();
    $this->post(route('games.fast-money.store', $this->game), ['player_ids' => $this->players]);
    $entry = $this->game->fastMoneyEntries()->first();
    $url = route('games.fast-money.update', ['game' => $this->game, 'fastMoneyEntry' => $entry]);

    $this->put($url, ['answer' => 'A1', 'points' => 50])->assertNoContent();
    expect($entry->fresh())->answer->toBe('A1')->points->toBe(50);

    $this->put($url, ['answer' => '', 'points' => 0])->assertNoContent();
    expect($entry->fresh()->answer)->toBe('');

    $this->put($url, ['answer' => null, 'points' => 0])->assertNoContent();
    expect($entry->fresh())->answer->toBeNull()->points->toBe(0);

    $this->put($url, ['answer' => 'A1', 'points' => 101])->assertSessionHasErrors('points');
});

it('replaces one question for both players and clears their answers', function () {
    finishGame();
    $this->post(route('games.fast-money.store', $this->game), ['player_ids' => $this->players]);
    $this->game->fastMoneyEntries()->update(['answer' => 'A1', 'points' => 50]);

    $before = $this->game->fastMoneyEntries()->orderBy('id')->get();
    $replaced = $before[1]->question_id;

    $this->post(route('games.fast-money.question', ['game' => $this->game, 'fastMoneyEntry' => $before[1]]))
        ->assertRedirect($this->game->hostUrl());

    $after = $this->game->fastMoneyEntries()->orderBy('id')->get();
    $new = $after[1]->question_id;

    expect($before->pluck('question_id'))->not->toContain($new)
        ->and($this->game->rounds()->pluck('question_id'))->not->toContain($new)
        ->and($after->pluck('question_id')->all())
        ->toBe($before->pluck('question_id')->map(fn ($id) => $id === $replaced ? $new : $id)->all())
        ->and($after->where('question_id', $new)->pluck('answer')->all())->toBe([null, null])
        ->and($after->where('question_id', $new)->sum('points'))->toBe(0)
        ->and($after->where('question_id', '!=', $new)->pluck('points')->unique()->all())->toBe([50])
        ->and(Question::find($new)->last_used_game)->toBe($this->game->id);
});

it('keeps answers of other games out', function () {
    finishGame();
    $this->post(route('games.fast-money.store', $this->game), ['player_ids' => $this->players]);
    $entry = $this->game->fastMoneyEntries()->first();

    $this->post(route('games.store'), ['teams' => [
        ['name' => 'A', 'captain' => 'B', 'members' => ['C']],
        ['name' => 'D', 'captain' => 'E', 'members' => ['F']],
    ]]);
    $other = Game::latest('id')->first();

    $this->put(route('games.fast-money.update', ['game' => $other, 'fastMoneyEntry' => $entry]), ['answer' => 'x', 'points' => 0])
        ->assertNotFound();
});

it('shows the fast money total once the game is finished', function () {
    finishGame();
    $this->post(route('games.fast-money.store', $this->game), ['player_ids' => $this->players]);
    $this->game->fastMoneyEntries()->limit(2)->update(['points' => 30]);
    finishGame();

    $this->get($this->game->hostUrl())->assertInertia(fn (Assert $page) => $page
        ->component('Game')
        ->where('round', null)
        ->where('fastMoney.total', 60));
});
