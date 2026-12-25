<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    /** The secret in the presenter's link: the players' screen only has the uuid. */
    public function up(): void
    {
        Schema::table('games', function (Blueprint $table) {
            $table->string('host_key', 32)->nullable();
        });

        DB::table('games')->orderBy('id')->each(function (object $game) {
            DB::table('games')->where('id', $game->id)->update(['host_key' => Str::random(32)]);
        });
    }

    public function down(): void
    {
        Schema::table('games', function (Blueprint $table) {
            $table->dropColumn('host_key');
        });
    }
};
