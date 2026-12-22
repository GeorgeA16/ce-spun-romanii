import { describe, expect, it } from 'vite-plus/test';
import { deriveRound } from './round';
import type { RoundEvent } from './round';

const A = 1;
const B = 2;
// In board order: 10 is the top answer.
const answers = [
    { id: 10, points: 40 },
    { id: 11, points: 30 },
    { id: 12, points: 20 },
    { id: 13, points: 10 },
];

function round(
    events: RoundEvent[],
    roundNumber = 1,
    sizes = { [A]: 4, [B]: 3 },
) {
    return deriveRound({
        answers,
        events,
        teamIds: [A, B],
        teamSizes: sizes,
        roundNumber,
    });
}

const buzz = (teamId: number): RoundEvent => ({
    type: 'buzz',
    answerId: null,
    teamId,
});
const answer = (answerId: number, teamId: number): RoundEvent => ({
    type: 'answer',
    answerId,
    teamId,
});
const miss = (teamId: number): RoundEvent => ({
    type: 'strike',
    answerId: null,
    teamId,
});
const control = (teamId: number): RoundEvent => ({
    type: 'control',
    answerId: null,
    teamId,
});
const reveal = (answerId: number): RoundEvent => ({
    type: 'reveal',
    answerId,
    teamId: null,
});

/** A face-off won by A with the top answer, then A plays. */
const aPlays = [buzz(A), answer(10, A), control(A)];

describe('face-off', () => {
    it('waits for the buzzer, then for the first player', () => {
        expect(round([]).phase).toBe('buzz');

        const state = round([buzz(B)]);

        expect(state.phase).toBe('faceoff');
        expect(state.guessingTeamId).toBe(B);
    });

    it('is won at once with the top answer', () => {
        const state = round([buzz(A), answer(10, A)]);

        expect(state.phase).toBe('control');
        expect(state.faceoffWinnerId).toBe(A);
        expect(state.points).toBe(40);
    });

    it('lets the other player try to beat a lower answer', () => {
        const state = round([buzz(A), answer(12, A)]);

        expect(state.phase).toBe('faceoff');
        expect(state.guessingTeamId).toBe(B);
        expect(state.faceoffToBeat).toBe(2);
    });

    it.each([
        ['a higher answer wins', [answer(12, A), answer(11, B)], B],
        ['a lower answer loses', [answer(11, A), answer(13, B)], A],
        ['a miss loses', [answer(12, A), miss(B)], A],
        ['the first player can miss too', [miss(A), answer(13, B)], B],
    ])('%s', (_, events, winner) => {
        const state = round([buzz(A), ...events]);

        expect(state.phase).toBe('control');
        expect(state.faceoffWinnerId).toBe(winner);
    });

    it('does not count face-off misses as strikes', () => {
        const state = round([buzz(A), miss(A), answer(11, B), control(B)]);

        expect(state.strikes).toEqual({ [A]: 0, [B]: 0 });
    });

    it('goes on with the next players when both miss, first buzzer first', () => {
        const state = round([buzz(B), miss(B), miss(A)]);

        expect(state.phase).toBe('faceoff');
        expect(state.faceoffAttempt).toBe(1);
        expect(state.faceoffSecond).toBe(false);
        expect(state.guessingTeamId).toBe(B);
        expect(state.playerIndex).toEqual({ [A]: 1, [B]: 1 });
    });

    it('keeps going down the line, never back to the captains first', () => {
        const bothMiss = [miss(A), miss(B)];
        const state = round([buzz(A), ...bothMiss, ...bothMiss], 2);

        expect(state.playerIndex).toEqual({ [A]: 3, [B]: 0 });
    });

    it('lets the player after the last face-off player start the play', () => {
        const events = [buzz(A), miss(A), miss(B), answer(10, A), control(A)];

        expect(round(events, 1).playerIndex[A]).toBe(2);
    });

    it('is decided as usual after a double miss', () => {
        const events = [buzz(B), miss(B), miss(A), answer(12, B)];

        expect(round(events).guessingTeamId).toBe(A);
        expect(round([...events, answer(11, A)]).faceoffWinnerId).toBe(A);
    });
});

describe('who answers', () => {
    it('starts each round with the next players, captains first', () => {
        expect(round([], 1).playerIndex).toEqual({ [A]: 0, [B]: 0 });
        expect(round([], 2).playerIndex).toEqual({ [A]: 1, [B]: 1 });
        expect(round([], 4).playerIndex).toEqual({ [A]: 3, [B]: 0 });
    });

    it('goes on with the player after the face-off player, then in order', () => {
        const events = [buzz(A), answer(10, A), control(A)];

        expect(round(events, 2).playerIndex[A]).toBe(2);
        expect(round([...events, miss(A)], 2).playerIndex[A]).toBe(3);
        expect(
            round([...events, miss(A), answer(11, A)], 2).playerIndex[A],
        ).toBe(0);
    });

    it('does the same for a team that was passed the board', () => {
        const events = [buzz(A), answer(10, A), control(B)];

        expect(round(events, 3).playerIndex[B]).toBe(0);
    });
});

describe('play', () => {
    it('lets the face-off winner pass', () => {
        const state = round([buzz(A), answer(10, A), control(B)]);

        expect(state.phase).toBe('play');
        expect(state.playingTeamId).toBe(B);
        expect(state.guessingTeamId).toBe(B);
        expect(state.points).toBe(40);
    });

    it('collects the points of the answers found, face-off included', () => {
        const state = round([...aPlays, answer(12, A), miss(A)]);

        expect(state.points).toBe(60);
        expect(state.strikes).toEqual({ [A]: 1, [B]: 0 });
    });

    it('ends when every answer is found', () => {
        const state = round([
            ...aPlays,
            answer(11, A),
            answer(12, A),
            answer(13, A),
        ]);

        expect(state.phase).toBe('over');
        expect(state.winnerId).toBe(A);
        expect(state.allOnBoard).toBe(true);
    });

    it('hands over to the other team after 3 strikes', () => {
        const state = round([...aPlays, miss(A), miss(A), miss(A)]);

        expect(state.phase).toBe('steal');
        expect(state.guessingTeamId).toBe(B);
    });

    it('gives all the points to the team that steals', () => {
        const state = round([
            ...aPlays,
            miss(A),
            miss(A),
            miss(A),
            answer(12, B),
        ]);

        expect(state.phase).toBe('over');
        expect(state.stolen).toBe(true);
        expect(state.winnerId).toBe(B);
        expect(state.points).toBe(60);
    });

    it('keeps the points with the playing team when the steal fails', () => {
        const state = round([...aPlays, miss(A), miss(A), miss(A), miss(B)]);

        expect(state.phase).toBe('over');
        expect(state.winnerId).toBe(A);
        expect(state.strikes).toEqual({ [A]: 3, [B]: 1 });
    });

    it('scores nothing for answers revealed at the end', () => {
        const events = [...aPlays, miss(A), miss(A), miss(A), miss(B)];
        const state = round([...events, reveal(11), reveal(12), reveal(13)]);

        expect(state.points).toBe(40);
        expect(state.allOnBoard).toBe(true);
    });

    it('goes back a step when the last event is undone', () => {
        const events = [...aPlays, miss(A), miss(A), miss(A), answer(12, B)];

        expect(round(events.slice(0, -1)).phase).toBe('steal');
        expect(round(aPlays.slice(0, -1)).phase).toBe('control');
    });
});
