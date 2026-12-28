<?php

namespace App\Enums;

enum QuestionTone: string
{
    case Normal = 'normal';
    case Spicy = 'picant';
    /** Taken from the TV show. */
    case Show = 'emisiune';
}
