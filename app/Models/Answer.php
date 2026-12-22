<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $question_id
 * @property string $text
 * @property int $points
 * @property int $position
 * @property list<string> $synonyms
 */
#[Fillable(['text', 'points', 'position', 'synonyms'])]
class Answer extends Model
{
    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'synonyms' => 'json:unicode',
        ];
    }

    /** @return BelongsTo<Question, $this> */
    public function question(): BelongsTo
    {
        return $this->belongsTo(Question::class);
    }
}
