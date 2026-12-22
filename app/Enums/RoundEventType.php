<?php

namespace App\Enums;

enum RoundEventType: string
{
    /** Face-off: the team whose player hit the buzzer first. */
    case Buzz = 'buzz';
    case Answer = 'answer';
    case Strike = 'strike';
    /** The face-off winner chose who plays the round. */
    case Control = 'control';
    case Reveal = 'reveal';

    public function needsAnswer(): bool
    {
        return in_array($this, [self::Answer, self::Reveal], true);
    }

    public function needsTeam(): bool
    {
        return $this !== self::Reveal;
    }
}
