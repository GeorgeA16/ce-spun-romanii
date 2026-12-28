<?php

use App\Models\Question;

it('makes the used questions available again', function () {
    createQuestions(3);
    Question::query()->limit(2)->update(['last_used_game' => 7]);

    $this->artisan('questions:reset')
        ->expectsOutput('2 used question(s) are available again.')
        ->assertSuccessful();

    expect(Question::whereNotNull('last_used_game')->count())->toBe(0)
        ->and(Question::count())->toBe(3);
});
