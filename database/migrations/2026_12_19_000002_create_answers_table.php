<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('answers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('question_id')->constrained()->cascadeOnDelete();
            $table->string('text');
            $table->unsignedTinyInteger('points');
            $table->unsignedTinyInteger('position');
            $table->json('synonyms');
            $table->timestamps();

            $table->unique(['question_id', 'text']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('answers');
    }
};
