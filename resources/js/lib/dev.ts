// Testing shortcuts: sample players for filling the Prepare page quickly.
import { randomTeamName, shuffle } from './teams';
import type { TeamSetup } from './teams';

const PLAYER_NAMES = [
    'Ana',
    'Ion',
    'Maria',
    'Vlad',
    'Dana',
    'Mihai',
    'Ioana',
    'Andrei',
    'Elena',
    'Radu',
    'Cristina',
    'Bogdan',
    'Alexandra',
    'Florin',
    'Irina',
    'Sorin',
    'Larisa',
    'Cătălin',
    'Oana',
    'Tudor',
];

/** Distinct sample names, in random order. */
export function samplePlayers(count: number): string[] {
    return shuffle(PLAYER_NAMES).slice(0, count);
}

/** Two teams with random names and 2 to 5 players each. */
export function sampleTeams(): TeamSetup[] {
    const sizes = [0, 1].map(() => 2 + Math.floor(Math.random() * 4));
    const names = samplePlayers(sizes[0] + sizes[1]);
    const first = randomTeamName([]);

    return [
        { name: first, captain: names[0], members: names.slice(1, sizes[0]) },
        {
            name: randomTeamName([first]),
            captain: names[sizes[0]],
            members: names.slice(sizes[0] + 1),
        },
    ];
}
