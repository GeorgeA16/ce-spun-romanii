<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $team_id
 * @property string $name
 * @property bool $is_captain
 */
#[Fillable(['name', 'is_captain', 'rounds_played'])]
class Player extends Model
{
    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'is_captain' => 'boolean',
        ];
    }

    /** @return BelongsTo<Team, $this> */
    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class);
    }
}
