<?php

namespace App\Models;

use App\Enums\GameStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $uuid
 * @property GameStatus $status
 * @property int $current_round
 */
#[Fillable(['status', 'current_round'])]
class Game extends Model
{
    use HasUuids;

    /** One entry per round: the last two rounds are worth double and triple points. */
    public const array MULTIPLIERS = [1, 1, 1, 2, 3];

    /** @return list<int> */
    public static function multipliers(): array
    {
        return self::MULTIPLIERS;
    }

    public function isCurrent(Round $round): bool
    {
        return $this->status === GameStatus::Playing && $round->number === $this->current_round;
    }

    /** @return list<string> */
    public function uniqueIds(): array
    {
        return ['uuid'];
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'status' => GameStatus::class,
        ];
    }

    /** @return HasMany<Team, $this> */
    public function teams(): HasMany
    {
        return $this->hasMany(Team::class);
    }

    /** @return HasMany<Round, $this> */
    public function rounds(): HasMany
    {
        return $this->hasMany(Round::class)->orderBy('number');
    }

    /** @return HasMany<FastMoneyEntry, $this> */
    public function fastMoneyEntries(): HasMany
    {
        return $this->hasMany(FastMoneyEntry::class);
    }
}
