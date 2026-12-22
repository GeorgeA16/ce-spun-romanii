<?php

namespace App\Enums;

enum GameStatus: string
{
    case Setup = 'setup';
    case Playing = 'playing';
    case FastMoney = 'fast_money';
    case Finished = 'finished';
}
