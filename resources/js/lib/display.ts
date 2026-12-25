import { onBeforeUnmount, watch } from 'vue';

/**
 * The players' screen (on the projector) mirrors the presenter's window.
 * Both run in the same browser on the same laptop, so they talk through a
 * BroadcastChannel: instant, no server in between. The presenter's window
 * sends only what the players may see: never an answer not yet guessed.
 */

export type DisplayTeam = {
    id: number;
    name: string;
    score: number;
    strikes: number;
    badge: string | null;
    active: boolean;
    playerLabel: string | null;
    player: string | null;
};

/** A board slot: null when the question has fewer answers. */
export type DisplayTile = {
    /** Empty until the answer is on the board. */
    text: string;
    points: number;
    shown: boolean;
    missed: boolean;
} | null;

export type DisplayModal = {
    title: string;
    text: string;
    danger: boolean;
} | null;

export type RoundView = {
    screen: 'round';
    number: number;
    total: number;
    multiplier: number;
    /** Who comes forward, while the round intro is open. */
    intro: { name: string; team: string }[] | null;
    /** Shown only once a team plays the board. */
    question: string | null;
    tiles: DisplayTile[];
    roundPoints: number;
    teams: DisplayTeam[];
    status: string;
    modal: DisplayModal;
};

export type WinnerView = {
    screen: 'winner';
    teams: { id: number; name: string; score: number }[];
    fastMoney: { total: number } | null;
};

export type FastMoneyCell = {
    /** Null until answered; dots while the first player's answers are hidden. */
    answer: string | null;
    points: number | null;
    active: boolean;
};

export type FastMoneyView = {
    screen: 'fastMoney';
    team: string;
    players: string[];
    rows: FastMoneyCell[][];
    totalLabel: string;
    total: number;
    timer: { left: number; running: boolean };
    status: string;
};

export type DisplayState = RoundView | WinnerView | FastMoneyView;

export type DisplayMessage =
    | { type: 'hello' }
    | { type: 'state'; state: DisplayState }
    | { type: 'strike'; count: number };

function channelFor(gameUuid: string): BroadcastChannel {
    return new BroadcastChannel(`ce-spun-romanii:${gameUuid}`);
}

/**
 * The presenter's side: sends the state whenever it changes, and again
 * when a players' screen opens or reloads.
 */
export function useDisplayHost(
    gameUuid: string,
    state: () => DisplayState,
): { strike: (count: number) => void } {
    const channel = channelFor(gameUuid);

    // Vue proxies cannot cross the channel: send a plain copy.
    const send = (message: DisplayMessage) =>
        channel.postMessage(JSON.parse(JSON.stringify(message)));
    const publish = () => send({ type: 'state', state: state() });

    channel.onmessage = (event: MessageEvent<DisplayMessage>) => {
        if (event.data.type === 'hello') {
            publish();
        }
    };

    watch(state, publish, { deep: true, immediate: true });
    onBeforeUnmount(() => channel.close());

    return { strike: (count) => send({ type: 'strike', count }) };
}

/** The players' side: asks for the state, then follows every change. */
export function useDisplayScreen(
    gameUuid: string,
    handlers: {
        state: (state: DisplayState) => void;
        strike: (count: number) => void;
    },
): void {
    const channel = channelFor(gameUuid);

    channel.onmessage = (event: MessageEvent<DisplayMessage>) => {
        if (event.data.type === 'state') {
            handlers.state(event.data.state);
        } else if (event.data.type === 'strike') {
            handlers.strike(event.data.count);
        }
    };

    channel.postMessage({ type: 'hello' } satisfies DisplayMessage);
    onBeforeUnmount(() => channel.close());
}
