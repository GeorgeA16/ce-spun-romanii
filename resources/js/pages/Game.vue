<script setup lang="ts">
import { Head, router, usePage } from '@inertiajs/vue3';
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import BaseModal from '@/components/BaseModal.vue';
import AnimatedNumber from '@/components/game/AnimatedNumber.vue';
import AnswerTile from '@/components/game/AnswerTile.vue';
import RoundIntro from '@/components/game/RoundIntro.vue';
import StrikeOverlay from '@/components/game/StrikeOverlay.vue';
import TeamPanel from '@/components/game/TeamPanel.vue';
import WinnerScreen from '@/components/game/WinnerScreen.vue';
import MuteButton from '@/components/MuteButton.vue';
import GameLayout from '@/layouts/GameLayout.vue';
import { save, saved, saveFailed } from '@/lib/api';
import { useDisplayHost } from '@/lib/display';
import type { DisplayModal, DisplayState } from '@/lib/display';
import { loadSounds, playSound } from '@/lib/effects';
import { matchGuess } from '@/lib/matching';
import { deriveRound, otherTeam, STRIKES_BEFORE_STEAL } from '@/lib/round';
import type { RoundEvent } from '@/lib/round';
import { finish, show as playerScreen } from '@/routes/games';
import { fastMoney as devFastMoney } from '@/routes/games/dev';
import { end, question } from '@/routes/games/rounds';
import { destroy, store } from '@/routes/games/rounds/events';

type Team = {
    id: number;
    name: string;
    score: number;
    players: { id: number; name: string }[];
};

type Answer = { id: number; text: string; points: number; synonyms: string[] };

const props = defineProps<{
    game: { uuid: string; status: string; totalRounds: number };
    teams: Team[];
    round: {
        number: number;
        multiplier: number;
        question: string;
        answers: Answer[];
        events: RoundEvent[];
    } | null;
    fastMoney: { total: number } | null;
}>();

const BOARD_SLOTS = 10;

const events = ref<RoundEvent[]>([]);
const introOpen = ref(false);
const questionShown = ref(false);
const guess = ref('');
const message = ref('');
const revealing = ref(false);
const ending = ref(false);

/** The presenter sees every answer greyed out; the players' screen never does. */
const peek = ref(false);

const devTools = computed(() => usePage().props.devTools);

/** Starts a round, or resumes it after a refresh. */
function loadRound() {
    events.value = [...(props.round?.events ?? [])];

    const started = events.value.length > 0;

    introOpen.value = props.round !== null && !started;
    questionShown.value = started;
    peek.value = false;
    guess.value = '';
    message.value = '';
}

loadRound();

const stealModal = ref(false);
const stealWarning = ref(false);
const endGameModal = ref(false);
const replaceModal = ref(false);
const replacing = ref(false);

const guessInput = ref<HTMLInputElement>();
const strikeOverlay = ref<InstanceType<typeof StrikeOverlay>>();

const teamIds = computed(
    () => [props.teams[0].id, props.teams[1].id] as [number, number],
);
const team = (id: number | null) => props.teams.find((t) => t.id === id);
const teamName = (id: number | null) => team(id)?.name ?? '';

const answers = computed(() => props.round?.answers ?? []);

const state = computed(() =>
    deriveRound({
        answers: answers.value,
        events: events.value,
        teamIds: teamIds.value,
        teamSizes: Object.fromEntries(
            props.teams.map((t) => [t.id, t.players.length]),
        ),
        roundNumber: props.round?.number ?? 1,
    }),
);

/** The player at the buzzer, or answering now, for a team. */
const playerOf = (id: number | null) =>
    id === null
        ? ''
        : (team(id)?.players[state.value.playerIndex[id]]?.name ?? '');

const onBoard = computed(
    () =>
        new Set(
            answers.value
                .map((answer, index) => ({ answer, index }))
                .filter(
                    ({ answer }) =>
                        state.value.guessed.has(answer.id) ||
                        state.value.revealedAtEnd.has(answer.id),
                )
                .map(({ index }) => index),
        ),
);

const slots = computed(() =>
    Array.from(
        { length: BOARD_SLOTS },
        (_, index) => answers.value[index] ?? null,
    ),
);

const roundPoints = computed(
    () => state.value.points * (props.round?.multiplier ?? 1),
);

const endRoundLabel = computed(() =>
    state.value.winnerId === null
        ? 'End round'
        : `End round: +${roundPoints.value} to ${teamName(state.value.winnerId)}`,
);

const canUndo = computed(() => {
    const last = events.value.at(-1);

    return last !== undefined && last.type !== 'reveal' && !revealing.value;
});

const faceoff = computed(() =>
    ['buzz', 'faceoff', 'control'].includes(state.value.phase),
);

/** The face-off modals wait for the host, so they only close by choosing. */
const buzzOpen = computed({
    get: () =>
        questionShown.value && !introOpen.value && state.value.phase === 'buzz',
    set: () => {},
});
const controlOpen = computed({
    get: () => state.value.phase === 'control',
    set: () => {},
});

const faceoffWinner = computed(() => state.value.faceoffWinnerId ?? 0);

/** What the guessing team is doing, shown above the answer box. */
const prompt = computed(() => {
    const id = state.value.guessingTeamId;
    const who = `${playerOf(id)} (${teamName(id)})`;

    if (state.value.phase === 'faceoff') {
        if (!state.value.faceoffSecond) {
            return state.value.faceoffAttempt > 0
                ? `Nobody found it! Next players: ${who} first`
                : `Face-off: ${who} hit the buzzer first`;
        }

        return state.value.faceoffToBeat === null
            ? `Face-off: ${who}, your chance!`
            : `Face-off: ${who}, beat answer #${state.value.faceoffToBeat + 1}!`;
    }

    if (state.value.phase === 'steal') {
        return `${teamName(id)}: one answer to steal, the team decides`;
    }

    // Who answers in the playing team is up to them: nobody is named.
    return '';
});

function panel(id: number) {
    const { phase, guessingTeamId, playingTeamId } = state.value;
    const active = guessingTeamId === id;

    if (faceoff.value) {
        return {
            badge: active ? 'FACE-OFF' : null,
            active,
            playerLabel: 'Face-off',
            player: playerOf(id),
            timeoutLabel: active ? 'No answer' : null,
        };
    }

    let badge: string | null = null;

    if (active) {
        badge = phase === 'steal' ? 'STEALING' : 'PLAYING';
    } else if (playingTeamId === id) {
        badge = 'PLAYED';
    }

    return {
        badge,
        active,
        playerLabel: active && phase === 'steal' ? 'The team decides' : null,
        player: null,
        timeoutLabel: active ? 'Time out: give X' : null,
    };
}

const outcome = computed(() => {
    if (state.value.phase !== 'over') {
        return '';
    }

    const { winnerId, stolen, playingTeamId, strikes } = state.value;
    const winner = teamName(winnerId);

    if (winnerId === null) {
        return 'Nobody takes the points this round.';
    }

    if (stolen) {
        return `Stolen! ${winner} take the points.`;
    }

    if (
        playingTeamId !== null &&
        strikes[otherTeam(teamIds.value, playingTeamId)] > 0
    ) {
        return `Steal failed! ${winner} keep the points.`;
    }

    return `${winner} take the points!`;
});

/** The players' screen shows the question once a team plays the board. */
const QUESTION_PHASES = ['play', 'steal', 'over'];

const displayModal = computed<DisplayModal>(() => {
    const { playingTeamId, guessingTeamId } = state.value;

    if (stealWarning.value) {
        return {
            title: 'Two strikes!',
            text: `${teamName(otherTeam(teamIds.value, playingTeamId ?? 0))}, start putting your heads together: one more X and you get a chance to steal.`,
            danger: true,
        };
    }

    if (stealModal.value) {
        return {
            title: `Ghinion, ${teamName(playingTeamId)}!`,
            text: `${teamName(guessingTeamId)}, your chance to steal the points. One answer: if it is on the board, every point is yours.`,
            danger: true,
        };
    }

    if (buzzOpen.value) {
        return {
            title: 'Face-off!',
            text: `${props.teams.map((t) => playerOf(t.id)).join(' vs ')}: who hits the buzzer first?`,
            danger: false,
        };
    }

    if (controlOpen.value) {
        const winner = faceoffWinner.value;

        return {
            title: `${playerOf(winner)} wins the face-off!`,
            text: `${teamName(winner)}: play the board, or pass it to ${teamName(otherTeam(teamIds.value, winner))}?`,
            danger: false,
        };
    }

    return null;
});

/** What the projector shows: the board, never an answer not yet guessed. */
const displayState = computed<DisplayState>(() => {
    const round = props.round;

    if (round === null) {
        return {
            screen: 'winner',
            teams: props.teams.map(({ id, name, score }) => ({
                id,
                name,
                score,
            })),
            fastMoney: props.fastMoney,
        };
    }

    return {
        screen: 'round',
        number: round.number,
        total: props.game.totalRounds,
        multiplier: round.multiplier,
        intro: introOpen.value
            ? props.teams.map((t) => ({ name: playerOf(t.id), team: t.name }))
            : null,
        question:
            questionShown.value && QUESTION_PHASES.includes(state.value.phase)
                ? round.question
                : null,
        tiles: slots.value.map((answer, index) => {
            if (answer === null) {
                return null;
            }

            const shown = onBoard.value.has(index);

            return {
                text: shown ? answer.text : '',
                points: shown ? answer.points : 0,
                shown,
                missed: state.value.revealedAtEnd.has(answer.id),
            };
        }),
        roundPoints: roundPoints.value,
        teams: props.teams.map((t) => {
            const { badge, active, playerLabel, player } = panel(t.id);

            return {
                id: t.id,
                name: t.name,
                score: t.score,
                strikes: state.value.strikes[t.id],
                badge,
                active,
                playerLabel,
                player,
            };
        }),
        status: outcome.value || prompt.value,
        modal: displayModal.value,
    };
});

const display = useDisplayHost(props.game.uuid, () => displayState.value);

function routeArgs() {
    return { game: props.game.uuid, round: props.round?.number ?? 0 };
}

function record(event: RoundEvent) {
    events.value.push(event);
    save(store(routeArgs()), {
        type: event.type,
        answer_id: event.answerId,
        team_id: event.teamId,
    });
}

async function focusGuess() {
    await nextTick();
    guessInput.value?.focus();
}

function revealQuestion() {
    questionShown.value = true;
}

function buzz(teamId: number) {
    record({ type: 'buzz', answerId: null, teamId });
    message.value = '';
    void focusGuess();
}

function choose(teamId: number) {
    record({ type: 'control', answerId: null, teamId });
    message.value = `${teamName(teamId)} play the board!`;
    void focusGuess();
}

function strike(teamId: number | null) {
    const counts = state.value.phase === 'play';

    record({ type: 'strike', answerId: null, teamId });
    playSound('buzzer');

    // Face-off and steal misses show a single X; they do not add up.
    const total = counts && teamId !== null ? state.value.strikes[teamId] : 1;
    strikeOverlay.value?.show(total);
    display.strike(total);

    if (counts && total === STRIKES_BEFORE_STEAL - 1) {
        warnSteal();
    }
}

/** After the second X: the other team can start talking it over. */
let warningTimer: ReturnType<typeof setTimeout> | undefined;

function warnSteal() {
    clearTimeout(warningTimer);

    // Wait for the big X to go, then show the warning for 3 seconds.
    warningTimer = setTimeout(() => {
        stealWarning.value = true;
        warningTimer = setTimeout(() => (stealWarning.value = false), 3000);
    }, 1300);
}

function checkGuess() {
    const teamId = state.value.guessingTeamId;

    if (teamId === null || guess.value.trim() === '') {
        return;
    }

    const result = matchGuess(guess.value, answers.value, onBoard.value);

    if (result.type === 'ambiguous') {
        message.value = 'Be more specific: that fits more than one answer.';

        return;
    }

    guess.value = '';

    // Repeating an answer already on the board is a strike, like on the show.
    if (result.type === 'already') {
        message.value = `${answers.value[result.index].text} is already on the board!`;
        strike(teamId);

        return;
    }

    if (result.type === 'wrong') {
        message.value = '';
        strike(teamId);

        return;
    }

    const answer = answers.value[result.index];
    record({ type: 'answer', answerId: answer.id, teamId });
    playSound('ding');
    message.value =
        result.index === 0 && faceoff.value
            ? `${answer.text}: the top answer!`
            : `${answer.text}: +${answer.points}`;
}

function undo() {
    if (!canUndo.value) {
        return;
    }

    events.value.pop();
    save(destroy(routeArgs()));
    clearTimeout(warningTimer);
    stealWarning.value = false;
    message.value = 'Undone.';
}

async function revealAll() {
    revealing.value = true;

    for (const answer of answers.value) {
        if (
            !state.value.guessed.has(answer.id) &&
            !state.value.revealedAtEnd.has(answer.id)
        ) {
            record({ type: 'reveal', answerId: answer.id, teamId: null });
            await new Promise((resolve) => setTimeout(resolve, 700));
        }
    }

    revealing.value = false;
}

async function endRound() {
    ending.value = true;
    await saved();

    router.post(
        end(routeArgs()).url,
        {
            winning_team_id: state.value.winnerId,
            points: state.value.winnerId === null ? 0 : roundPoints.value,
            is_steal: state.value.stolen,
        },
        { onFinish: () => (ending.value = false) },
    );
}

/** The round starts again with another question; the scores stay. */
async function replaceQuestion() {
    replacing.value = true;
    await saved();

    router.post(
        question(routeArgs()).url,
        {},
        {
            preserveState: true,
            preserveScroll: true,
            onFinish: () => {
                replacing.value = false;
                replaceModal.value = false;
            },
        },
    );
}

/** Testing shortcut: a random team wins every answer of the round. */
async function skipRound() {
    if (!props.round) {
        return;
    }

    ending.value = true;
    await saved();

    const winner = props.teams[Math.floor(Math.random() * props.teams.length)];
    const points = props.round.answers.reduce((sum, a) => sum + a.points, 0);

    router.post(
        end(routeArgs()).url,
        {
            winning_team_id: winner.id,
            points: points * props.round.multiplier,
            is_steal: false,
        },
        { onFinish: () => (ending.value = false) },
    );
}

/** Testing shortcut: ends the rounds left and starts fast money. */
async function skipToFastMoney() {
    await saved();
    router.post(devFastMoney(props.game.uuid).url);
}

async function endGame() {
    await saved();
    router.post(finish(props.game.uuid).url);
}

// A new question from "Replace question" starts the round again.
watch([() => props.round?.number, () => props.round?.question], () => {
    clearTimeout(warningTimer);
    stealWarning.value = false;
    loadRound();
});

watch(
    () => state.value.phase,
    (phase) => {
        stealModal.value = phase === 'steal';
    },
);

onMounted(loadSounds);
</script>

<template>
    <Head :title="round ? `Round ${round.number}` : 'Game over'" />

    <GameLayout>
        <WinnerScreen
            v-if="!round"
            :game-uuid="game.uuid"
            :teams="teams"
            :fast-money="fastMoney"
            controls
        />

        <div
            v-else
            class="flex min-h-dvh flex-col gap-4 px-4 pt-5 pb-24 sm:px-8 lg:px-10"
        >
            <header class="flex flex-wrap items-center justify-between gap-3">
                <div class="flex flex-wrap items-center gap-3">
                    <span
                        class="font-display text-[26px] font-extrabold text-gold"
                    >
                        Ce spun românii?
                    </span>
                    <span
                        class="rounded-full bg-panel px-3.5 py-1.5 text-sm font-semibold text-ink-soft"
                    >
                        Round {{ round.number }} / {{ game.totalRounds }}
                    </span>
                    <span
                        v-if="round.multiplier > 1"
                        class="rounded-full bg-gold px-3.5 py-1.5 text-sm font-bold text-night"
                    >
                        {{ round.multiplier === 2 ? 'Double' : 'Triple' }}
                        points ×{{ round.multiplier }}
                    </span>
                </div>

                <div class="flex flex-wrap gap-2.5">
                    <a
                        :href="playerScreen(game.uuid).url"
                        target="ce-spun-romanii-players"
                        class="btn-quiet"
                    >
                        Player screen
                    </a>
                    <button
                        type="button"
                        class="btn-quiet"
                        :aria-pressed="peek"
                        :disabled="!questionShown"
                        @click="peek = !peek"
                    >
                        {{ peek ? 'Hide answers' : 'Show answers' }}
                    </button>
                    <button
                        v-if="canUndo"
                        type="button"
                        class="btn-quiet"
                        @click="undo"
                    >
                        <svg
                            class="size-4"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                        >
                            <path d="M9 14 4 9l5-5" />
                            <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
                        </svg>
                        Undo
                    </button>
                    <button
                        type="button"
                        class="btn-quiet"
                        :disabled="revealing || ending"
                        @click="replaceModal = true"
                    >
                        Replace question
                    </button>
                    <template v-if="devTools">
                        <button
                            type="button"
                            class="btn-dev"
                            :disabled="ending"
                            @click="skipRound"
                        >
                            Skip round
                        </button>
                        <button
                            type="button"
                            class="btn-dev"
                            @click="skipToFastMoney"
                        >
                            Skip to fast money
                        </button>
                    </template>
                    <MuteButton />
                    <button
                        type="button"
                        class="btn-quiet border-[#7a2a35] bg-transparent text-[#ff9a8b] hover:border-strike"
                        @click="endGameModal = true"
                    >
                        End game
                    </button>
                </div>
            </header>

            <p
                v-if="saveFailed"
                role="alert"
                class="rounded-xl border border-strike bg-[#2a1426] px-4 py-2 text-sm text-danger"
            >
                The last action could not be saved. Check that the server is
                running; the game goes on in this browser.
            </p>

            <div
                class="grid flex-1 grid-cols-2 items-start gap-4 lg:grid-cols-[220px_minmax(0,1fr)_220px] lg:items-stretch lg:gap-7"
            >
                <TeamPanel
                    v-for="(t, index) in teams"
                    :key="t.id"
                    :class="index === 0 ? 'lg:order-1' : 'lg:order-3'"
                    :name="t.name"
                    :score="t.score"
                    :strikes="state.strikes[t.id]"
                    v-bind="panel(t.id)"
                    @timeout="strike(t.id)"
                />

                <main
                    class="col-span-2 flex min-w-0 flex-col gap-3.5 lg:order-2 lg:col-span-1"
                >
                    <div
                        v-if="questionShown"
                        class="rounded-[20px] border-2 border-tile-line bg-panel px-6 py-4 text-center"
                    >
                        <h1
                            class="font-display text-[26px] leading-snug font-bold text-white"
                        >
                            {{ round.question }}
                        </h1>
                    </div>
                    <button
                        v-else
                        type="button"
                        class="min-h-24 rounded-[20px] bg-gold font-display text-4xl font-extrabold text-night shadow-[0_6px_0_var(--color-gold-dark)] transition hover:bg-gold-light active:translate-y-1 active:shadow-[0_2px_0_var(--color-gold-dark)]"
                        @click="revealQuestion"
                    >
                        Reveal question
                    </button>

                    <div
                        class="flex items-baseline gap-2.5 self-center rounded-xl bg-gold px-5 py-1 text-night"
                    >
                        <span class="text-sm font-bold tracking-wider"
                            >ROUND POINTS</span
                        >
                        <span class="font-display text-3xl font-extrabold">
                            <AnimatedNumber :value="roundPoints" />
                        </span>
                    </div>

                    <div
                        class="grid grid-flow-col grid-cols-2 grid-rows-5 gap-x-3.5 gap-y-2.5"
                    >
                        <AnswerTile
                            v-for="(answer, index) in slots"
                            :key="answer?.id ?? `empty-${index}`"
                            :number="index + 1"
                            :answer="answer"
                            :shown="answer !== null && onBoard.has(index)"
                            :missed="
                                answer !== null &&
                                state.revealedAtEnd.has(answer.id)
                            "
                            :peek="peek"
                        />
                    </div>

                    <p
                        class="min-h-6 text-center font-semibold"
                        :class="outcome ? 'text-lg text-gold' : 'text-ink-soft'"
                        role="status"
                    >
                        {{ outcome || message }}
                    </p>

                    <p
                        v-if="prompt"
                        class="self-center rounded-full bg-panel-active px-4 py-1.5 text-center font-semibold text-white"
                    >
                        {{ prompt }}
                    </p>

                    <form
                        v-if="state.guessingTeamId !== null"
                        class="flex gap-2.5"
                        @submit.prevent="checkGuess"
                    >
                        <label for="guess" class="sr-only"
                            >Type the answer</label
                        >
                        <input
                            id="guess"
                            ref="guessInput"
                            v-model="guess"
                            autocomplete="off"
                            placeholder="Type the answer and press Enter…"
                            class="h-13 min-w-0 flex-1 rounded-[14px] border-2 border-captain bg-field px-4.5 text-[17px] font-medium text-white placeholder:text-ink-muted"
                        />
                        <button
                            type="submit"
                            class="h-13 rounded-[14px] bg-captain px-6.5 font-bold text-white transition-colors hover:bg-[#6f8ce0]"
                        >
                            Check
                        </button>
                    </form>

                    <div
                        v-if="state.phase === 'over'"
                        class="flex justify-center"
                    >
                        <button
                            v-if="state.allOnBoard"
                            type="button"
                            class="btn-gold"
                            :disabled="ending"
                            @click="endRound"
                        >
                            {{ endRoundLabel }}
                        </button>
                        <button
                            v-else
                            type="button"
                            class="btn-outline"
                            :disabled="revealing"
                            @click="revealAll"
                        >
                            Reveal all answers
                        </button>
                    </div>
                </main>
            </div>
        </div>

        <RoundIntro
            v-if="round && introOpen"
            :number="round.number"
            :total="game.totalRounds"
            :multiplier="round.multiplier"
            :players="
                teams.map((t) => ({ name: playerOf(t.id), team: t.name }))
            "
            @done="introOpen = false"
        />

        <BaseModal v-model="buzzOpen" title="Face-off!" :dismissible="false">
            <p class="text-lg text-white">{{ round?.question }}</p>
            <p class="text-ink-soft">Who hit the buzzer first?</p>
            <div class="grid gap-3 sm:grid-cols-2">
                <button
                    v-for="t in teams"
                    :key="t.id"
                    type="button"
                    class="flex min-h-20 flex-col items-center justify-center rounded-2xl border-2 border-captain bg-night px-4 py-3 transition-colors hover:border-gold hover:bg-panel-active"
                    @click="buzz(t.id)"
                >
                    <span
                        class="font-display text-2xl font-extrabold text-white"
                    >
                        {{ playerOf(t.id) }}
                    </span>
                    <span class="text-sm text-ink-soft">{{ t.name }}</span>
                </button>
            </div>
            <template #actions>
                <button
                    v-if="canUndo"
                    type="button"
                    class="btn-quiet"
                    @click="undo"
                >
                    Undo
                </button>
                <button
                    type="button"
                    class="btn-quiet"
                    @click="replaceModal = true"
                >
                    Replace question
                </button>
            </template>
        </BaseModal>

        <BaseModal
            v-model="controlOpen"
            :title="`${playerOf(faceoffWinner)} wins the face-off!`"
            :dismissible="false"
        >
            <p class="text-lg text-ink-soft">
                <strong class="text-white">{{ teamName(faceoffWinner) }}</strong
                >, the board is yours. Play it, or pass it to
                {{ teamName(otherTeam(teamIds, faceoffWinner)) }} and hope they
                fail?
            </p>
            <template #actions>
                <button type="button" class="btn-quiet" @click="undo">
                    Undo
                </button>
                <button
                    type="button"
                    class="btn-quiet"
                    @click="replaceModal = true"
                >
                    Replace question
                </button>
                <button
                    type="button"
                    class="btn-outline"
                    @click="choose(otherTeam(teamIds, faceoffWinner))"
                >
                    Pass to {{ teamName(otherTeam(teamIds, faceoffWinner)) }}
                </button>
                <button
                    type="button"
                    class="btn-gold"
                    @click="choose(faceoffWinner)"
                >
                    Play
                </button>
            </template>
        </BaseModal>

        <BaseModal
            v-model="stealModal"
            :title="`Ghinion, ${teamName(state.playingTeamId)}!`"
            danger
        >
            <p class="text-lg text-ink-soft">
                <strong class="text-white">{{
                    teamName(state.guessingTeamId)
                }}</strong
                >, your chance to steal the points. One answer: if it is on the
                board, every point is yours.
            </p>
            <template #actions>
                <button
                    type="button"
                    class="btn-gold"
                    @click="stealModal = false"
                >
                    Let's steal
                </button>
            </template>
        </BaseModal>

        <BaseModal v-model="stealWarning" title="Two strikes!" danger>
            <p class="text-lg text-ink-soft">
                <strong class="text-white">{{
                    teamName(otherTeam(teamIds, state.playingTeamId ?? 0))
                }}</strong
                >, start putting your heads together: one more X and you get a
                chance to steal.
            </p>
        </BaseModal>

        <BaseModal
            v-model="replaceModal"
            title="Replace the question?"
            :dismissible="!replacing"
            danger
        >
            <p class="text-lg text-ink-soft">
                Round {{ round?.number }} starts again from the face-off, with a
                new question. The answers, points and X's of this round are
                lost; the team scores stay.
            </p>
            <template #actions>
                <button
                    type="button"
                    class="btn-outline"
                    :disabled="replacing"
                    @click="replaceModal = false"
                >
                    Keep this question
                </button>
                <button
                    type="button"
                    class="btn-gold"
                    :disabled="replacing"
                    @click="replaceQuestion"
                >
                    Replace
                </button>
            </template>
        </BaseModal>

        <BaseModal v-model="endGameModal" title="End the game now?" danger>
            <p class="text-lg text-ink-soft">
                The team with more points wins. The rounds left will not be
                played.
            </p>
            <template #actions>
                <button
                    type="button"
                    class="btn-outline"
                    @click="endGameModal = false"
                >
                    Keep playing
                </button>
                <button type="button" class="btn-gold" @click="endGame">
                    End game
                </button>
            </template>
        </BaseModal>

        <StrikeOverlay ref="strikeOverlay" />
    </GameLayout>
</template>
