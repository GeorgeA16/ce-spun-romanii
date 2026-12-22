<?php

namespace App\Models;

use App\Enums\RoundEventType;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property RoundEventType $type
 * @property int|null $answer_id
 * @property int|null $team_id
 */
#[Fillable(['type', 'answer_id', 'team_id'])]
class RoundEvent extends Model
{
    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'type' => RoundEventType::class,
        ];
    }

    /** @return BelongsTo<Round, $this> */
    public function round(): BelongsTo
    {
        return $this->belongsTo(Round::class);
    }

    /** @return BelongsTo<Answer, $this> */
    public function answer(): BelongsTo
    {
        return $this->belongsTo(Answer::class);
    }

    /** @return BelongsTo<Team, $this> */
    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class);
    }
}
