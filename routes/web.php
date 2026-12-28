<?php

use App\Http\Controllers\DevController;
use App\Http\Controllers\FastMoneyController;
use App\Http\Controllers\GameController;
use App\Http\Controllers\RoundController;
use App\Http\Controllers\RoundEventController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'Home')->name('home');
Route::inertia('/prepare', 'PrepareGame')->name('prepare');

Route::post('/game', [GameController::class, 'store'])->middleware('throttle:20,1')->name('games.store');

Route::prefix('/game/{game}')->name('games.')->scopeBindings()->group(function () {
    // The players' screen: it only shows what the presenter's window sends.
    Route::get('/', [GameController::class, 'show'])->name('show');
    Route::get('/host/{key}', [GameController::class, 'host'])->name('host');
});

Route::prefix('/game/{game}')->name('games.')->scopeBindings()->middleware('host')->group(function () {
    Route::post('/finish', [GameController::class, 'finish'])->name('finish');

    Route::post('/fast-money', [FastMoneyController::class, 'store'])->name('fast-money.store');
    Route::put('/fast-money/{fastMoneyEntry}', [FastMoneyController::class, 'update'])->name('fast-money.update');
    Route::post('/fast-money/{fastMoneyEntry}/question', [FastMoneyController::class, 'replaceQuestion'])->name('fast-money.question');

    Route::prefix('/rounds/{round:number}')->name('rounds.')->group(function () {
        Route::post('/question', [RoundController::class, 'replaceQuestion'])->name('question');
        Route::post('/end', [RoundController::class, 'end'])->name('end');
        Route::post('/events', [RoundEventController::class, 'store'])->name('events.store');
        Route::delete('/events/last', [RoundEventController::class, 'destroyLast'])->name('events.destroy');
    });

    // Testing shortcuts: they answer 404 outside the local environment.
    Route::post('/dev/fast-money', [DevController::class, 'fastMoney'])->name('dev.fast-money');
});
