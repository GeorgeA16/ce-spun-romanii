<?php

namespace App\Console\Commands;

use App\Models\Question;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('questions:reset')]
#[Description('Forget which questions were used, so all of them can be picked again')]
class ResetQuestions extends Command
{
    public function handle(): int
    {
        $count = Question::query()->whereNotNull('last_used_game')->update(['last_used_game' => null]);

        $this->info("{$count} used question(s) are available again.");

        return self::SUCCESS;
    }
}
