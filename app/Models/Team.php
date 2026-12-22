<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $game_id
 * @property string $name
 * @property int $score
 * @property bool $is_playing
 */
#[Fillable(['name', 'score', 'is_playing'])]
class Team extends Model
{
    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'is_playing' => 'boolean',
        ];
    }

    /** @return BelongsTo<Game, $this> */
    public function game(): BelongsTo
    {
        return $this->belongsTo(Game::class);
    }

    /** @return HasMany<Player, $this> */
    public function players(): HasMany
    {
        return $this->hasMany(Player::class)->orderByDesc('is_captain')->orderBy('id');
    }
}
