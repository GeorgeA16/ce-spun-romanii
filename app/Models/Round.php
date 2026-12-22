<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $game_id
 * @property int $number
 * @property int $question_id
 * @property int $multiplier
 * @property int|null $playing_team_id
 * @property bool $is_steal
 * @property int|null $winning_team_id
 * @property int $points
 */
#[Fillable(['number', 'question_id', 'multiplier', 'playing_team_id', 'is_steal', 'winning_team_id', 'points'])]
class Round extends Model
{
    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'is_steal' => 'boolean',
        ];
    }

    /** @return BelongsTo<Game, $this> */
    public function game(): BelongsTo
    {
        return $this->belongsTo(Game::class);
    }

    /** @return BelongsTo<Question, $this> */
    public function question(): BelongsTo
    {
        return $this->belongsTo(Question::class);
    }

    /** @return BelongsTo<Team, $this> */
    public function playingTeam(): BelongsTo
    {
        return $this->belongsTo(Team::class, 'playing_team_id');
    }

    /** @return BelongsTo<Team, $this> */
    public function winningTeam(): BelongsTo
    {
        return $this->belongsTo(Team::class, 'winning_team_id');
    }

    /** @return HasMany<RoundEvent, $this> */
    public function events(): HasMany
    {
        return $this->hasMany(RoundEvent::class);
    }
}
