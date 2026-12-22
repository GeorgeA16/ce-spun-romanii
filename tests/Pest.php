<?php

use App\Models\Question;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->in('Feature');

/** Creates questions with three answers each (50, 30 and 20 points). */
function createQuestions(int $count): void
{
    for ($i = 1; $i <= $count; $i++) {
        Question::create(['text' => "Întrebarea {$i}?", 'source' => 'estimare'])
            ->answers()
            ->createMany([
                ['text' => "A{$i}", 'points' => 50, 'position' => 1, 'synonyms' => []],
                ['text' => "B{$i}", 'points' => 30, 'position' => 2, 'synonyms' => []],
                ['text' => "C{$i}", 'points' => 20, 'position' => 3, 'synonyms' => []],
            ]);
    }
}
