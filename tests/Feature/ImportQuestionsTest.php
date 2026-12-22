<?php

use App\Enums\QuestionTone;
use App\Models\Answer;
use App\Models\Question;
use Illuminate\Support\Facades\File;

beforeEach(function () {
    $this->file = tempnam(sys_get_temp_dir(), 'questions');
});

afterEach(function () {
    File::delete($this->file);
});

function question(array $overrides = []): array
{
    return [
        'id' => 1,
        'intrebare' => 'Ce iei cu tine la mare?',
        'sursa' => 'estimare',
        'raspunsuri' => [
            ['text' => 'Prosop', 'puncte' => 31, 'sinonime' => ['cearșaf de plajă']],
            ['text' => 'Costum de baie', 'puncte' => 24, 'sinonime' => ['slip', 'șort']],
            ['text' => 'Umbrelă', 'puncte' => 9, 'sinonime' => []],
        ],
        ...$overrides,
    ];
}

function importQuestions(array $questions)
{
    File::put(test()->file, json_encode($questions));

    return test()->artisan('questions:import', ['file' => test()->file]);
}

it('imports the real question bank', function () {
    $this->artisan('questions:import')->assertSuccessful();

    $expected = count(File::json(database_path('data/intrebari.json')));

    expect(Question::where('active', true)->count())->toBe($expected);
});

it('stores questions with ordered answers and synonyms', function () {
    importQuestions([question(['ton' => 'picant'])])->assertSuccessful();

    $question = Question::sole();

    expect($question->tone)->toBe(QuestionTone::Spicy)
        ->and($question->answers->pluck('text')->all())->toBe(['Prosop', 'Costum de baie', 'Umbrelă'])
        ->and($question->answers[1]->synonyms)->toBe(['slip', 'șort']);
});

it('updates on re-import without duplicates and keeps usage history', function () {
    importQuestions([question()])->assertSuccessful();
    Question::sole()->update(['last_used_game' => 7]);
    $towelId = Answer::where('text', 'Prosop')->value('id');

    importQuestions([question(['raspunsuri' => [
        ['text' => 'Bani', 'puncte' => 40, 'sinonime' => []],
        ['text' => 'Prosop', 'puncte' => 30, 'sinonime' => []],
        ['text' => 'Umbrelă', 'puncte' => 9, 'sinonime' => []],
    ]])])->assertSuccessful();

    $question = Question::sole();

    expect($question->last_used_game)->toBe(7)
        ->and($question->answers->pluck('text')->all())->toBe(['Bani', 'Prosop', 'Umbrelă'])
        ->and($question->answers[1]->id)->toBe($towelId)
        ->and($question->answers[1]->points)->toBe(30);
});

it('deactivates questions removed from the file', function () {
    importQuestions([question(), question(['id' => 2])])->assertSuccessful();
    importQuestions([question()])->assertSuccessful();

    expect(Question::find(1)->active)->toBeTrue()
        ->and(Question::find(2)->active)->toBeFalse();
});

it('reports what is wrong and imports nothing', function (array $overrides, string $message) {
    importQuestions([question(), question(['id' => 2, ...$overrides])])
        ->expectsOutputToContain($message)
        ->assertFailed();

    expect(Question::count())->toBe(0);
})->with([
    'too many points' => [
        ['raspunsuri' => [
            ['text' => 'A', 'puncte' => 60, 'sinonime' => []],
            ['text' => 'B', 'puncte' => 40, 'sinonime' => []],
            ['text' => 'C', 'puncte' => 1, 'sinonime' => []],
        ]],
        'Question #2: the points add up to 101',
    ],
    'too few answers' => [
        ['raspunsuri' => [['text' => 'A', 'puncte' => 60, 'sinonime' => []]]],
        'Question #2: The raspunsuri field must',
    ],
    'synonym shared by two answers' => [
        ['raspunsuri' => [
            ['text' => 'Mașină', 'puncte' => 30, 'sinonime' => []],
            ['text' => 'Tren', 'puncte' => 20, 'sinonime' => ['cu MASINA']],
            ['text' => 'Avion', 'puncte' => 10, 'sinonime' => []],
        ]],
        'Question #2: "cu MASINA" matches both "Mașină" and "Tren"',
    ],
    'unknown source' => [['sursa' => 'altceva'], 'Question #2: The selected sursa is invalid'],
    'duplicate id' => [['id' => 1], 'Question #1: the id is used more than once'],
]);

it('fails when the file is missing', function () {
    $this->artisan('questions:import', ['file' => '/missing.json'])->assertFailed();
});
