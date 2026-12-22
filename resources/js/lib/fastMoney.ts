/**
 * The rules of the fast money round: two players answer the same five
 * questions, the second one cannot repeat an answer of the first one.
 */
import { matchGuess, normalize } from './matching';
import type { MatchableAnswer } from './matching';

/** Seconds on the clock: the first player gets 20, the second 25. */
export const TIMERS = [20, 25] as const;

export type FastAnswer = MatchableAnswer & { points: number };

export type FastEntry = {
    id: number;
    playerId: number;
    questionId: number;
    /** Null while unanswered; an empty string when the player passed. */
    answer: string | null;
    points: number;
};

export type FastResult =
    /** On the board (index) or not (null, no points). */
    | { type: 'scored'; index: number | null; points: number }
    | { type: 'ambiguous' }
    /** The second player gave the first player's answer again. */
    | { type: 'repeat' };

/** The board answer a typed answer stands for, if any. */
export function boardIndex(
    answer: string | null,
    answers: FastAnswer[],
): number | null {
    if (answer === null || answer.trim() === '') {
        return null;
    }

    const result = matchGuess(answer, answers, new Set());

    return result.type === 'correct' ? result.index : null;
}

export function scoreFastAnswer(
    guess: string,
    answers: FastAnswer[],
    firstPlayerAnswer: string | null = null,
): FastResult {
    const result = matchGuess(guess, answers, new Set());

    if (result.type === 'ambiguous') {
        return { type: 'ambiguous' };
    }

    const index = result.type === 'correct' ? result.index : null;
    const first = firstPlayerAnswer ?? '';

    const sameAnswer =
        first.trim() !== '' &&
        (normalize(first) === normalize(guess) ||
            (index !== null && boardIndex(first, answers) === index));

    if (sameAnswer) {
        return { type: 'repeat' };
    }

    return {
        type: 'scored',
        index,
        points: index === null ? 0 : answers[index].points,
    };
}

/** Who answers which question now: players in turn, questions in order. */
export function currentTurn(
    entries: FastEntry[],
    playerIds: number[],
    questionIds: number[],
): { player: number; question: number } | null {
    for (const [player, playerId] of playerIds.entries()) {
        for (const [question, questionId] of questionIds.entries()) {
            const entry = entries.find(
                (e) => e.playerId === playerId && e.questionId === questionId,
            );

            if (entry?.answer === null) {
                return { player, question };
            }
        }
    }

    return null;
}

export function totalPoints(entries: FastEntry[]): number {
    return entries.reduce((sum, entry) => sum + entry.points, 0);
}
