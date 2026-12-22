<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rounds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('game_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('number');
            $table->foreignId('question_id')->constrained();
            $table->unsignedTinyInteger('multiplier')->default(1);
            $table->foreignId('playing_team_id')->nullable()->constrained('teams')->nullOnDelete();
            $table->boolean('is_steal')->default(false);
            $table->foreignId('winning_team_id')->nullable()->constrained('teams')->nullOnDelete();
            $table->unsignedInteger('points')->default(0);
            $table->timestamps();

            $table->unique(['game_id', 'number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rounds');
    }
};
