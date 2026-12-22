import { describe, expect, it } from 'vite-plus/test';
import {
    canAddMember,
    canRemoveMember,
    emptyTeam,
    MAX_TEAM_NAME,
    randomTeamName,
    splitPlayers,
} from './teams';

function teamOf(players: number) {
    return { ...emptyTeam(), members: Array<string>(players - 1).fill('x') };
}

describe('team size', () => {
    it('never drops below 2 players', () => {
        expect(canRemoveMember(teamOf(2))).toBe(false);
        expect(canRemoveMember(teamOf(3))).toBe(true);
    });

    it('never exceeds 8 players', () => {
        expect(canAddMember(teamOf(7))).toBe(true);
        expect(canAddMember(teamOf(8))).toBe(false);
    });
});

describe('splitPlayers', () => {
    it.each([4, 5, 9, 16])('splits %i players evenly', (count) => {
        const players = Array.from({ length: count }, (_, i) => `P${i}`);
        const teams = splitPlayers(players).map((team) => [
            team.captain,
            ...team.members,
        ]);

        expect(teams.flat().sort()).toEqual([...players].sort());
        expect(teams[0].length - teams[1].length).toBe(count % 2);
    });
});

describe('randomTeamName', () => {
    it('gives every name once, all within the length limit', () => {
        const taken: string[] = [];

        for (let i = 0; i < 20; i++) {
            taken.push(randomTeamName(taken));
        }

        expect(new Set(taken).size).toBe(20);
        expect(taken.every((name) => name.length <= MAX_TEAM_NAME)).toBe(true);
    });
});
