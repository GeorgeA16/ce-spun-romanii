<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('fast_money_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('game_id')->constrained()->cascadeOnDelete();
            $table->foreignId('player_id')->constrained()->cascadeOnDelete();
            $table->foreignId('question_id')->constrained();
            $table->string('answer')->nullable();
            $table->unsignedTinyInteger('points')->default(0);
            $table->timestamps();

            $table->unique(['game_id', 'player_id', 'question_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fast_money_entries');
    }
};
