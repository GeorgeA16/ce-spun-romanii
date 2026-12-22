<?php

namespace App\Models;

use App\Enums\QuestionSource;
use App\Enums\QuestionTone;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $text
 * @property QuestionSource $source
 * @property QuestionTone $tone
 * @property bool $active
 * @property int|null $last_used_game
 */
#[Fillable(['id', 'text', 'source', 'tone', 'active', 'last_used_game'])]
class Question extends Model
{
    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'source' => QuestionSource::class,
            'tone' => QuestionTone::class,
            'active' => 'boolean',
        ];
    }

    /**
     * Never used questions first, then the ones used longest ago, shuffled.
     *
     * @param  Builder<self>  $query
     */
    #[Scope]
    protected function available(Builder $query): void
    {
        $query->where('active', true)
            ->orderByRaw('last_used_game is not null')
            ->orderBy('last_used_game')
            ->inRandomOrder();
    }

    /** @return HasMany<Answer, $this> */
    public function answers(): HasMany
    {
        return $this->hasMany(Answer::class)->orderBy('position');
    }
}
