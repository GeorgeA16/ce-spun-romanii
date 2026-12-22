<?php

namespace App\Enums;

enum QuestionSource: string
{
    case Estimate = 'estimare';
    case ProtoQa = 'protoqa';
    case ProtoQaAdapted = 'protoqa-adaptat';
}
