import { describe, expect, it } from 'vitest';
import { sampleTeams, samplePlayers } from './dev';
import {
    MAX_PLAYER_NAME,
    MAX_TEAM_NAME,
    MIN_TEAM_PLAYERS,
    playerCount,
} from './teams';

describe('sample teams', () => {
    it('fills two valid teams with distinct players', () => {
        for (let i = 0; i < 50; i++) {
            const teams = sampleTeams();
            const players = teams.flatMap((t) => [t.captain, ...t.members]);

            expect(teams[0].name).not.toBe(teams[1].name);
            expect(new Set(players).size).toBe(players.length);

            for (const team of teams) {
                expect(team.name.length).toBeLessThanOrEqual(MAX_TEAM_NAME);
                expect(playerCount(team)).toBeGreaterThanOrEqual(
                    MIN_TEAM_PLAYERS,
                );
                expect(playerCount(team)).toBeLessThanOrEqual(5);
                players.forEach((p) =>
                    expect(p.length).toBeLessThanOrEqual(MAX_PLAYER_NAME),
                );
            }
        }
    });

    it('gives distinct sample players', () => {
        expect(new Set(samplePlayers(8)).size).toBe(8);
    });
});
