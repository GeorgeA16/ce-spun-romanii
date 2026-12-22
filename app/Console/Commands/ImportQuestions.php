<?php

namespace App\Console\Commands;

use App\Enums\QuestionSource;
use App\Enums\QuestionTone;
use App\Models\Question;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

#[Signature('questions:import {file? : Path to the JSON file, defaults to database/data/intrebari.json}')]
#[Description('Validate the question bank and import it into the database')]
class ImportQuestions extends Command
{
    /** Words that do not change the meaning of an answer ("salată de/cu conopidă"). */
    private const array LINKING_WORDS = [
        'a', 'al', 'ale', 'cu', 'de', 'din', 'in', 'la', 'niste', 'o', 'pe', 'pentru', 'prin', 'si', 'sau', 'un',
        'unei', 'unui',
    ];

    /** Ignored too, unless the answer is made of nothing else (same as lexicon.ts). */
    private const array FILLER_WORDS = [
        'ce', 'mai', 'foarte', 'asa', 'prea', 'tot', 'toata', 'toate', 'toti', 'cam', 'chiar', 'doar', 'iar', 'ca',
        'pai', 'deci', 'adica', 'cred', 'probabil', 'cumva', 'gen', 'e', 'este', 'sunt', 'esti', 'suntem', 'sunteti',
        'era', 'eram', 'erau', 'fi', 'fie', 'am', 'ai', 'are', 'au', 'avem', 'aveti', 'as', 'ar', 'eu', 'tu', 'el',
        'ea', 'noi', 'voi', 'mi', 'imi', 'ma', 'ti', 'iti', 'te', 'isi', 'se', 'il', 'ii', 'le', 'li', 'ne', 'ni', 'va',
        'vi', 'sa', 'meu', 'mea', 'mei', 'mele',
    ];

    public function handle(): int
    {
        $path = $this->argument('file') ?? database_path('data/intrebari.json');

        if (! File::isFile($path)) {
            $this->error("File not found: {$path}");

            return self::FAILURE;
        }

        $questions = json_decode(File::get($path), true);

        if (! is_array($questions) || ! array_is_list($questions) || $questions === []) {
            $this->error('The file must contain a JSON list of questions. '.json_last_error_msg());

            return self::FAILURE;
        }

        $errors = $this->validateQuestions($questions);

        if ($errors !== []) {
            foreach ($errors as $error) {
                $this->line("<fg=red>✗</> {$error}");
            }

            $this->error(count($errors).' problem(s) found. Nothing was imported.');

            return self::FAILURE;
        }

        $deactivated = DB::transaction(function () use ($questions) {
            foreach ($questions as $question) {
                $this->importQuestion($question);
            }

            // Past rounds may reference removed questions, so they are kept but never picked again.
            return Question::query()
                ->where('active', true)
                ->whereNotIn('id', array_column($questions, 'id'))
                ->update(['active' => false]);
        });

        $this->info(count($questions).' questions imported.');

        if ($deactivated > 0) {
            $this->warn("{$deactivated} question(s) missing from the file were deactivated.");
        }

        return self::SUCCESS;
    }

    /**
     * @param  list<mixed>  $questions
     * @return list<string>
     */
    private function validateQuestions(array $questions): array
    {
        $errors = [];
        $seenIds = [];

        foreach ($questions as $index => $question) {
            $id = is_array($question) && is_int($question['id'] ?? null) ? $question['id'] : null;
            $label = $id === null ? 'Entry '.($index + 1) : "Question #{$id}";

            if ($id !== null && isset($seenIds[$id])) {
                $errors[] = "{$label}: the id is used more than once.";
            }

            $seenIds[$id] = true;

            foreach ($this->questionErrors($question) as $error) {
                $errors[] = "{$label}: {$error}";
            }
        }

        return $errors;
    }

    /** @return list<string> */
    private function questionErrors(mixed $question): array
    {
        if (! is_array($question)) {
            return ['must be an object.'];
        }

        $validator = Validator::make($question, [
            'id' => ['required', 'integer:strict', 'min:1'],
            'intrebare' => ['required', 'string', 'max:255'],
            'sursa' => ['required', Rule::enum(QuestionSource::class)],
            'ton' => ['sometimes', Rule::enum(QuestionTone::class)],
            'raspunsuri' => ['required', 'list', 'between:3,8'],
            'raspunsuri.*.text' => ['required', 'string', 'max:255'],
            'raspunsuri.*.puncte' => ['required', 'integer:strict', 'between:1,100'],
            'raspunsuri.*.sinonime' => ['present', 'list'],
            'raspunsuri.*.sinonime.*' => ['required', 'string'],
        ]);

        if ($validator->fails()) {
            return array_values($validator->errors()->all());
        }

        $errors = [];
        $total = array_sum(array_column($question['raspunsuri'], 'puncte'));

        if ($total > 100) {
            $errors[] = "the points add up to {$total}, the maximum is 100.";
        }

        return [...$errors, ...$this->ambiguousAnswers($question['raspunsuri'])];
    }

    /**
     * A guess must never match two different answers of the same question.
     *
     * @param  list<array{text: string, puncte: int, sinonime: list<string>}>  $answers
     * @return list<string>
     */
    private function ambiguousAnswers(array $answers): array
    {
        $errors = [];
        $owners = [];

        foreach ($answers as $index => $answer) {
            foreach ([$answer['text'], ...$answer['sinonime']] as $term) {
                $owner = $owners[$this->normalize($term)] ??= $index;

                if ($owner !== $index) {
                    $errors[] = "\"{$term}\" matches both \"{$answers[$owner]['text']}\" and \"{$answer['text']}\".";
                }
            }
        }

        return $errors;
    }

    /** Same rules as the guess matching in resources/js/lib/matching.ts. */
    private function normalize(string $text): string
    {
        $words = Str::of($text)->ascii()->lower()->replaceMatches('/[^a-z0-9]+/', ' ')->squish()->explode(' ');

        $words = $words->diff(self::LINKING_WORDS);
        $meaningful = $words->diff(self::FILLER_WORDS);

        return ($meaningful->isEmpty() ? $words : $meaningful)->implode(' ');
    }

    /** @param  array{id: int, intrebare: string, sursa: string, ton?: string, raspunsuri: list<array{text: string, puncte: int, sinonime: list<string>}>}  $data */
    private function importQuestion(array $data): void
    {
        $question = Question::updateOrCreate(['id' => $data['id']], [
            'text' => $data['intrebare'],
            'source' => $data['sursa'],
            'tone' => $data['ton'] ?? QuestionTone::Normal,
            'active' => true,
        ]);

        // Matched by text, so answers keep their id (used by round events) when reordered.
        foreach ($data['raspunsuri'] as $index => $answer) {
            $question->answers()->updateOrCreate(['text' => $answer['text']], [
                'points' => $answer['puncte'],
                'position' => $index + 1,
                'synonyms' => $answer['sinonime'],
            ]);
        }

        $question->answers()
            ->whereNotIn('text', array_column($data['raspunsuri'], 'text'))
            ->delete();
    }
}
