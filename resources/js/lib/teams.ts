export const MAX_TEAM_NAME = 30;
export const MAX_PLAYER_NAME = 15;
export const MIN_TEAM_PLAYERS = 2;
export const MAX_TEAM_PLAYERS = 8;
export const MIN_PLAYERS = MIN_TEAM_PLAYERS * 2;
export const MAX_PLAYERS = MAX_TEAM_PLAYERS * 2;

export type TeamSetup = {
    name: string;
    captain: string;
    members: string[];
};

const TEAM_NAMES = [
    'Sarmalele Turbate',
    'Mămăliga Furioasă',
    'Micii Rebeli',
    'Dragonii din Balcon',
    'Papanașii Zburători',
    'Ciorba de Campioni',
    'Zacusca Mecanică',
    'Gogoșarii Murați',
    'Covrigii Calzi',
    'Urșii din Carpați',
    'Șoferii de Dacie',
    'Nunta Fără Dar',
    'Cozonacii Pufoși',
    'Vecinii de la Trei',
    'Haiducii Digitali',
    'Salata de Vinete',
    'Pensionarii Rapizi',
    'Grătarul Sacru',
    'Bormașina de Duminică',
    'Coada la Moaște',
];

export function emptyTeam(): TeamSetup {
    return { name: '', captain: '', members: [''] };
}

export function playerCount(team: TeamSetup): number {
    return team.members.length + 1;
}

export function canAddMember(team: TeamSetup): boolean {
    return playerCount(team) < MAX_TEAM_PLAYERS;
}

export function canRemoveMember(team: TeamSetup): boolean {
    return playerCount(team) > MIN_TEAM_PLAYERS;
}

/** Picks a random name that is not already used. */
export function randomTeamName(taken: string[]): string {
    const available = TEAM_NAMES.filter((name) => !taken.includes(name));

    return available[Math.floor(Math.random() * available.length)];
}

export function shuffle<T>(items: T[]): T[] {
    const result = [...items];

    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }

    return result;
}

/** Splits the players into two random teams; sizes differ by at most one. */
export function splitPlayers(
    players: string[],
): Pick<TeamSetup, 'captain' | 'members'>[] {
    const shuffled = shuffle(players);
    const middle = Math.ceil(shuffled.length / 2);

    return [shuffled.slice(0, middle), shuffled.slice(middle)].map(
        ([captain, ...members]) => ({ captain, members }),
    );
}
