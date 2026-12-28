<?php

namespace App\Models;

use App\Enums\GameStatus;
use App\Enums\QuestionTone;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * @property int $id
 * @property string $uuid
 * @property GameStatus $status
 * @property int $current_round
 * @property string|null $host_key
 */
#[Fillable(['status', 'current_round'])]
class Game extends Model
{
    use HasUuids;

    /** One entry per round: the last two rounds are worth double and triple points. */
    public const array MULTIPLIERS = [1, 1, 1, 2, 3];

    /** Every game has at least this many spicy questions among its rounds. */
    public const int SPICY_QUESTIONS = 2;

    /** And at least this many questions from the TV show. */
    public const int SHOW_QUESTIONS = 2;

    public const int FAST_MONEY_QUESTIONS = 5;

    /** @return list<int> */
    public static function multipliers(): array
    {
        return self::MULTIPLIERS;
    }

    protected static function booted(): void
    {
        static::creating(function (Game $game) {
            $game->host_key ??= Str::random(32);
        });
    }

    /** The presenter's page: the only one that can change the game. */
    public function hostUrl(): string
    {
        return route('games.host', ['game' => $this, 'key' => (string) $this->host_key]);
    }

    /** Lets this browser run the game, after it opened the presenter's link. */
    public function allowHost(Request $request): void
    {
        $request->session()->put("hosting.{$this->uuid}", true);
    }

    public function isHostedBy(Request $request): bool
    {
        return $request->session()->get("hosting.{$this->uuid}") === true;
    }

    public function isCurrent(Round $round): bool
    {
        return $this->status === GameStatus::Playing && $round->number === $this->current_round;
    }

    /**
     * Starts fast money for two players with five normal questions not used in the game: the spicy ones
     * and the ones from the show are kept for the rounds. Returns false when there are no five left.
     *
     * @param  array<int, int>  $players
     */
    public function startFastMoney(array $players): bool
    {
        $questions = $this->unusedFastMoneyQuestions()->limit(self::FAST_MONEY_QUESTIONS)->pluck('id');

        if ($questions->count() < self::FAST_MONEY_QUESTIONS) {
            return false;
        }

        DB::transaction(function () use ($players, $questions) {
            foreach ($players as $playerId) {
                foreach ($questions as $questionId) {
                    $this->fastMoneyEntries()->create([
                        'player_id' => $playerId,
                        'question_id' => $questionId,
                    ]);
                }
            }

            Question::whereIn('id', $questions)->update(['last_used_game' => $this->id]);
            $this->update(['status' => GameStatus::FastMoney]);
        });

        return true;
    }

    /** Swaps a fast money question for both players, clearing their answers to it. */
    public function replaceFastMoneyQuestion(int $questionId): void
    {
        $question = $this->unusedFastMoneyQuestions()->first();

        if ($question === null) {
            return;
        }

        DB::transaction(function () use ($questionId, $question) {
            $this->fastMoneyEntries()->where('question_id', $questionId)
                ->update(['question_id' => $question->id, 'answer' => null, 'points' => 0]);
            $question->update(['last_used_game' => $this->id]);
        });
    }

    /** @return Builder<Question> */
    private function unusedFastMoneyQuestions(): Builder
    {
        return Question::available()
            ->where('tone', QuestionTone::Normal)
            ->whereNotIn('id', $this->rounds()->select('question_id'))
            ->whereNotIn('id', $this->fastMoneyEntries()->select('question_id'));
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
