import { describe, expect, it } from 'vite-plus/test';
import {
    boardIndex,
    currentTurn,
    scoreFastAnswer,
    totalPoints,
} from './fastMoney';
import type { FastEntry } from './fastMoney';

const answers = [
    { text: 'Prosop', points: 31, synonyms: ['cearșaf de plajă'] },
    { text: 'Costum de baie', points: 25, synonyms: [] },
    { text: 'Salată de vinete', points: 10, synonyms: [] },
    { text: 'Salată de boeuf', points: 8, synonyms: [] },
];

describe('scoreFastAnswer', () => {
    it('gives the points of the answer on the board', () => {
        expect(scoreFastAnswer('prosopul', answers)).toEqual({
            type: 'scored',
            index: 0,
            points: 31,
        });
    });

    it('gives nothing for an answer not on the board', () => {
        expect(scoreFastAnswer('umbrela', answers)).toEqual({
            type: 'scored',
            index: null,
            points: 0,
        });
    });

    it('asks for more when the answer fits several', () => {
        expect(scoreFastAnswer('salata', answers)).toEqual({
            type: 'ambiguous',
        });
    });

    it.each([
        ['the same board answer', 'cearsaf de plaja', 'Prosop'],
        ['the same words', 'Umbrelă', 'umbrela'],
    ])('stops the second player repeating %s', (_, guess, first) => {
        expect(scoreFastAnswer(guess, answers, first)).toEqual({
            type: 'repeat',
        });
    });

    it('lets the second player give a different answer', () => {
        expect(scoreFastAnswer('costum de baie', answers, 'prosop')).toEqual({
            type: 'scored',
            index: 1,
            points: 25,
        });
        expect(scoreFastAnswer('prosop', answers, '')).toMatchObject({
            points: 31,
        });
    });
});

describe('boardIndex', () => {
    it('finds the board answer of a typed one', () => {
        expect(boardIndex('costum', answers)).toBe(1);
        expect(boardIndex('umbrela', answers)).toBeNull();
        expect(boardIndex('', answers)).toBeNull();
        expect(boardIndex(null, answers)).toBeNull();
    });
});

describe('turns', () => {
    const entry = (
        playerId: number,
        questionId: number,
        answer: string | null,
        points = 0,
    ): FastEntry => ({ id: 0, playerId, questionId, answer, points });

    it('goes through the questions of the first player, then the second', () => {
        const entries = [
            entry(1, 10, 'a', 20),
            entry(1, 11, ''),
            entry(2, 10, null),
            entry(2, 11, null),
        ];

        expect(currentTurn(entries, [1, 2], [10, 11])).toEqual({
            player: 1,
            question: 0,
        });
        expect(
            currentTurn(
                [entry(1, 10, null), ...entries.slice(1)],
                [1, 2],
                [10, 11],
            ),
        ).toEqual({ player: 0, question: 0 });
    });

    it('is over when every answer is in, and adds up the points', () => {
        const entries = [entry(1, 10, 'a', 20), entry(2, 10, 'b', 35)];

        expect(currentTurn(entries, [1, 2], [10])).toBeNull();
        expect(totalPoints(entries)).toBe(55);
    });
});
