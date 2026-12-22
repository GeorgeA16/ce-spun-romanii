/**
 * The rules of a round, derived from its list of events so that a refresh
 * or an undo always ends up in the same state.
 *
 * A round goes: face-off -> the winner plays or passes -> the playing team
 * answers until the board is full or it has 3 strikes -> the other team gets
 * one answer to steal the points.
 */

export type RoundEventType =
    | 'buzz'
    | 'answer'
    | 'strike'
    | 'control'
    | 'reveal';

export type RoundEvent = {
    type: RoundEventType;
    answerId: number | null;
    teamId: number | null;
};

export type RoundRules = {
    /** In board order: the first one is the top answer. */
    answers: { id: number; points: number }[];
    events: RoundEvent[];
    /** The two team ids, in board order. */
    teamIds: [number, number];
    /** Players per team; index 0 is the captain. */
    teamSizes: Record<number, number>;
    roundNumber: number;
};

export type Phase =
    /** Waiting for the host to say who hit the buzzer first. */
    | 'buzz'
    /** The two players at the buzzer answer. */
    | 'faceoff'
    /** The face-off winner chooses to play or pass. */
    | 'control'
    | 'play'
    | 'steal'
    | 'over';

export const STRIKES_BEFORE_STEAL = 3;

export type RoundState = {
    phase: Phase;
    /** Answers found by the teams, face-off included. */
    guessed: Set<number>;
    /** Answers shown by "Reveal all answers"; they score nothing. */
    revealedAtEnd: Set<number>;
    /** Points collected on the board this round, before the multiplier. */
    points: number;
    /** Strikes after the face-off; face-off misses do not count. */
    strikes: Record<number, number>;
    /** Who answers right now; null while waiting for the host. */
    guessingTeamId: number | null;
    /** Face-off: the first answer is on the board but not the top one. */
    faceoffToBeat: number | null;
    /** Face-off: the first player answered, now the other one does. */
    faceoffSecond: boolean;
    /**
     * Starts at 0; goes up each time both players at the buzzer miss. The next
     * two players then answer, the team that buzzed first going first.
     */
    faceoffAttempt: number;
    faceoffWinnerId: number | null;
    playingTeamId: number | null;
    /** For each team, the index of the player at the buzzer or answering now. */
    playerIndex: Record<number, number>;
    winnerId: number | null;
    stolen: boolean;
    allOnBoard: boolean;
};

export function otherTeam(teamIds: [number, number], teamId: number): number {
    return teamIds[0] === teamId ? teamIds[1] : teamIds[0];
}

const MISS = Number.POSITIVE_INFINITY;

export function deriveRound({
    answers,
    events,
    teamIds,
    teamSizes,
    roundNumber,
}: RoundRules): RoundState {
    const rank = new Map(answers.map((answer, index) => [answer.id, index]));
    const pointsById = new Map(answers.map((a) => [a.id, a.points]));
    const zero = () => ({ [teamIds[0]]: 0, [teamIds[1]]: 0 });

    const guessed = new Set<number>();
    const revealedAtEnd = new Set<number>();
    const strikes: Record<number, number> = zero();
    /** Answers given by each team after the face-off, to know whose turn it is. */
    const turns: Record<number, number> = zero();
    let points = 0;

    let attempt = 0;
    let buzzTeamId: number | null = null;
    let firstAnswer: { teamId: number; rank: number } | null = null;
    let faceoffWinnerId: number | null = null;
    let playingTeamId: number | null = null;
    let stealStarted = false;
    let steal: 'won' | 'failed' | null = null;

    for (const event of events) {
        if (event.type === 'reveal' && event.answerId !== null) {
            revealedAtEnd.add(event.answerId);
            continue;
        }

        if (event.type === 'answer' && event.answerId !== null) {
            guessed.add(event.answerId);
            points += pointsById.get(event.answerId) ?? 0;
        }

        if (event.teamId === null) {
            continue;
        }

        const isGuess = event.type === 'answer' || event.type === 'strike';

        if (playingTeamId === null) {
            if (event.type === 'buzz') {
                buzzTeamId = event.teamId;
                firstAnswer = null;
            }

            if (event.type === 'control') {
                playingTeamId = event.teamId;
            }

            if (isGuess && faceoffWinnerId === null) {
                const answerRank =
                    event.type === 'answer'
                        ? (rank.get(event.answerId ?? 0) ?? MISS)
                        : MISS;

                if (firstAnswer === null) {
                    if (answerRank === 0) {
                        faceoffWinnerId = event.teamId;
                    } else {
                        firstAnswer = {
                            teamId: event.teamId,
                            rank: answerRank,
                        };
                    }
                } else if (answerRank < firstAnswer.rank) {
                    faceoffWinnerId = event.teamId;
                } else if (firstAnswer.rank !== MISS) {
                    faceoffWinnerId = firstAnswer.teamId;
                } else {
                    // Both missed: the next two players answer, without a new
                    // buzz; the team that hit the buzzer first goes first.
                    attempt++;
                    firstAnswer = null;
                }
            }

            continue;
        }

        if (!isGuess) {
            continue;
        }

        const thief = otherTeam(teamIds, playingTeamId);

        if (stealStarted && event.teamId === thief) {
            steal = event.type === 'answer' ? 'won' : 'failed';

            if (event.type === 'strike') {
                strikes[thief]++;
            }

            continue;
        }

        turns[event.teamId]++;

        if (event.type === 'strike') {
            strikes[event.teamId]++;
        }

        stealStarted = strikes[playingTeamId] >= STRIKES_BEFORE_STEAL;
    }

    const allGuessed = guessed.size === answers.length;
    const over = steal !== null || allGuessed || revealedAtEnd.size > 0;
    const thief =
        playingTeamId === null ? null : otherTeam(teamIds, playingTeamId);

    let phase: Phase;

    if (over) {
        phase = 'over';
    } else if (playingTeamId !== null) {
        phase = stealStarted ? 'steal' : 'play';
    } else if (faceoffWinnerId !== null) {
        phase = 'control';
    } else {
        phase = buzzTeamId === null ? 'buzz' : 'faceoff';
    }

    let guessingTeamId: number | null = null;

    if (phase === 'faceoff' && buzzTeamId !== null) {
        guessingTeamId =
            firstAnswer === null ? buzzTeamId : otherTeam(teamIds, buzzTeamId);
    } else if (phase === 'play') {
        guessingTeamId = playingTeamId;
    } else if (phase === 'steal') {
        guessingTeamId = thief;
    }

    // The face-off players take turns from round to round (round 1: the
    // captains); after a double miss the next ones answer. Once a team plays,
    // the player after its last face-off player answers first, then the rest
    // of the team in order.
    const playerIndex: Record<number, number> = {};

    for (const teamId of teamIds) {
        const start =
            roundNumber -
            1 +
            attempt +
            (teamId === playingTeamId ? 1 + turns[teamId] : 0);

        playerIndex[teamId] = start % teamSizes[teamId];
    }

    let winnerId = playingTeamId;

    if (steal === 'won') {
        winnerId = thief;
    } else if (playingTeamId === null) {
        winnerId = faceoffWinnerId;
    }

    return {
        phase,
        guessed,
        revealedAtEnd,
        points,
        strikes,
        guessingTeamId,
        faceoffToBeat:
            phase === 'faceoff' &&
            firstAnswer !== null &&
            firstAnswer.rank !== MISS
                ? firstAnswer.rank
                : null,
        faceoffSecond: phase === 'faceoff' && firstAnswer !== null,
        faceoffAttempt: attempt,
        faceoffWinnerId,
        playingTeamId,
        playerIndex,
        winnerId,
        stolen: steal === 'won',
        allOnBoard: guessed.size + revealedAtEnd.size === answers.length,
    };
}
