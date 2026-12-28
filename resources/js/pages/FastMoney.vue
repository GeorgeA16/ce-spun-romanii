<script setup lang="ts">
import { Head, router } from '@inertiajs/vue3';
import { gsap } from 'gsap';
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import BaseModal from '@/components/BaseModal.vue';
import AnimatedNumber from '@/components/game/AnimatedNumber.vue';
import FastMoneyTimer from '@/components/game/FastMoneyTimer.vue';
import MuteButton from '@/components/MuteButton.vue';
import GameLayout from '@/layouts/GameLayout.vue';
import { save, saved, saveFailed } from '@/lib/api';
import { useDisplayHost } from '@/lib/display';
import type { FastMoneyCell, DisplayState } from '@/lib/display';
import { loadSounds, playSound, prefersReducedMotion } from '@/lib/effects';
import {
    boardIndex,
    currentTurn,
    scoreFastAnswer,
    TIMERS,
    totalPoints,
} from '@/lib/fastMoney';
import type { FastAnswer, FastEntry } from '@/lib/fastMoney';
import { finish, show as playerScreen } from '@/routes/games';
import { question as swapQuestion, update } from '@/routes/games/fast-money';

type Question = { id: number; text: string; answers: FastAnswer[] };

const props = defineProps<{
    game: { uuid: string };
    team: { name: string; score: number };
    players: { id: number; name: string }[];
    questions: Question[];
    entries: FastEntry[];
}>();

const entries = ref<FastEntry[]>(props.entries.map((e) => ({ ...e })));
const questionsShown = ref(entries.value.some((e) => e.answer !== null));

const guess = ref('');
const message = ref('');
const finishModal = ref(false);

/** Every question with its answers and points, for the presenter only. */
const answersModal = ref(false);
const finishing = ref(false);

/** The question about to be replaced, while the presenter confirms it. */
const replaceIndex = ref<number | null>(null);
const replaceModal = computed({
    get: () => replaceIndex.value !== null,
    set: () => (replaceIndex.value = null),
});
const replacing = ref(false);
const guessInput = ref<HTMLInputElement>();

const playerIds = computed(() => props.players.map((p) => p.id));
const questionIds = computed(() => props.questions.map((q) => q.id));

const turn = computed(() =>
    currentTurn(entries.value, playerIds.value, questionIds.value),
);
const total = computed(() => totalPoints(entries.value));

/** What can stay on screen while the first player's answers are hidden. */
const secondPoints = computed(() =>
    totalPoints(
        entries.value.filter((e) => e.playerId === props.players[1].id),
    ),
);
const done = computed(() => turn.value === null);

/** The player answering now, or the last one once everything is in. */
const activePlayer = computed(() => turn.value?.player ?? 1);

// After a refresh, keep the first player's answers away from the second one.
const hideFirst = ref(activePlayer.value === 1 && !done.value);

function entryOf(playerIndex: number, questionIndex: number): FastEntry {
    return entries.value.find(
        (e) =>
            e.playerId === playerIds.value[playerIndex] &&
            e.questionId === questionIds.value[questionIndex],
    )!;
}

function matchedText(playerIndex: number, questionIndex: number): string {
    const question = props.questions[questionIndex];
    const index = boardIndex(
        entryOf(playerIndex, questionIndex).answer,
        question.answers,
    );

    return index === null ? '' : question.answers[index].text;
}

const prompt = computed(() => {
    if (turn.value === null) {
        return '';
    }

    const player = props.players[turn.value.player].name;

    return `${player}: question ${turn.value.question + 1} of ${props.questions.length}`;
});

const timer = ref({ left: 0, running: false });

function cellFor(playerIndex: number, questionIndex: number): FastMoneyCell {
    const entry = entryOf(playerIndex, questionIndex);
    const active =
        turn.value?.player === playerIndex &&
        turn.value.question === questionIndex;

    if (entry.answer === null) {
        return { answer: null, points: null, active };
    }

    if (playerIndex === 0 && hideFirst.value) {
        return { answer: '• • • • •', points: null, active };
    }

    return {
        answer:
            matchedText(playerIndex, questionIndex) || entry.answer || 'Pass',
        points: entry.points,
        active,
    };
}

/** What the projector shows: the answers given, the points and the clock. */
const displayState = computed<DisplayState>(() => ({
    screen: 'fastMoney',
    team: props.team.name,
    players: props.players.map((p) => p.name),
    rows: props.questions.map((_, q) =>
        props.players.map((__, p) => cellFor(p, q)),
    ),
    totalLabel: hideFirst.value ? props.players[1].name : 'Total',
    total: hideFirst.value ? secondPoints.value : total.value,
    timer: timer.value,
    status: done.value
        ? `${props.team.name} scored ${total.value} points in fast money!`
        : questionsShown.value
          ? prompt.value
          : '',
}));

useDisplayHost(props.game.uuid, () => displayState.value);

async function focusGuess() {
    await nextTick();
    guessInput.value?.focus();
}

function revealQuestions() {
    questionsShown.value = true;
    void focusGuess();
}

function record(entry: FastEntry, answer: string | null, points: number) {
    entry.answer = answer;
    entry.points = points;
    save(update({ game: props.game.uuid, fastMoneyEntry: entry.id }), {
        answer,
        points,
    });
}

function shakeInput() {
    if (prefersReducedMotion() || !guessInput.value) {
        return;
    }

    gsap.fromTo(
        guessInput.value,
        { x: -10 },
        { x: 0, duration: 0.4, ease: 'elastic.out(1.2, 0.3)' },
    );
}

function checkGuess() {
    const current = turn.value;

    if (current === null || replacing.value || guess.value.trim() === '') {
        return;
    }

    const question = props.questions[current.question];
    const first =
        current.player === 1 ? entryOf(0, current.question).answer : null;
    const result = scoreFastAnswer(guess.value, question.answers, first);

    if (result.type === 'ambiguous') {
        message.value = 'Be more specific: that fits more than one answer.';

        return;
    }

    if (result.type === 'repeat') {
        playSound('repeat');
        shakeInput();
        message.value = `${props.players[0].name} already said that! Ask for another answer.`;

        return;
    }

    const entry = entryOf(current.player, current.question);
    record(entry, guess.value.trim(), result.points);
    playSound(result.index === null ? 'buzzer' : 'ding');
    message.value =
        result.index === null
            ? `${guess.value.trim()}: not on the board`
            : `${question.answers[result.index].text}: +${result.points}`;
    guess.value = '';
}

function pass() {
    const current = turn.value;

    if (current === null || replacing.value) {
        return;
    }

    record(entryOf(current.player, current.question), '', 0);
    message.value = 'Passed.';
    guess.value = '';
    void focusGuess();
}

function clear(playerIndex: number, questionIndex: number) {
    record(entryOf(playerIndex, questionIndex), null, 0);
    message.value = 'Answer cleared.';
    void focusGuess();
}

/** Asks first only when answers would be lost. */
function askReplace(questionIndex: number) {
    const answered = props.players.some(
        (_, p) => entryOf(p, questionIndex).answer !== null,
    );

    if (answered) {
        replaceIndex.value = questionIndex;
    } else {
        void replaceQuestion(questionIndex);
    }
}

async function replaceQuestion(questionIndex: number) {
    const entry = entryOf(0, questionIndex);

    replacing.value = true;
    await saved();

    router.post(
        swapQuestion({ game: props.game.uuid, fastMoneyEntry: entry.id }).url,
        {},
        {
            preserveState: true,
            preserveScroll: true,
            onSuccess: () => {
                message.value = `Question ${questionIndex + 1} replaced.`;
                guess.value = '';
            },
            onFinish: () => {
                replacing.value = false;
                replaceIndex.value = null;
                void focusGuess();
            },
        },
    );
}

// Hiding also clears the last message, which may name an answer.
function toggleFirst() {
    hideFirst.value = !hideFirst.value;

    if (hideFirst.value) {
        message.value = '';
    }
}

async function finishGame() {
    finishing.value = true;
    await saved();
    router.post(
        finish(props.game.uuid).url,
        {},
        { onFinish: () => (finishing.value = false) },
    );
}

// "Replace" brings a new question, with its answers cleared. In sync, so the
// entries never point to a question that is already gone.
watch(
    () => props.entries,
    () => (entries.value = props.entries.map((e) => ({ ...e }))),
    { flush: 'sync' },
);

// Every answer is shown once both players are done.
watch(done, (isDone) => {
    if (isDone) {
        hideFirst.value = false;
    }
});

// The second player must not see the first player's answers.
watch(activePlayer, (player, before) => {
    if (player === 1 && before === 0) {
        message.value = `${message.value} · ${props.players[0].name} is done: hide the answers before ${props.players[1].name} comes in.`;
    }
});

onMounted(() => {
    loadSounds();

    if (questionsShown.value) {
        void focusGuess();
    }
});
</script>

<template>
    <Head title="Fast money" />

    <GameLayout>
        <div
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
                        class="rounded-full bg-gold px-3.5 py-1.5 text-sm font-bold text-night"
                    >
                        Fast money
                    </span>
                    <span
                        class="rounded-full bg-panel px-3.5 py-1.5 text-sm font-semibold text-ink-soft"
                    >
                        {{ team.name }}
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
                        @click="answersModal = true"
                    >
                        All answers
                    </button>
                    <MuteButton />
                    <button
                        type="button"
                        class="btn-quiet border-[#7a2a35] bg-transparent text-[#ff9a8b] hover:border-strike"
                        @click="done ? finishGame() : (finishModal = true)"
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
                The last answer could not be saved. Check that the server is
                running; the round goes on in this browser.
            </p>

            <main class="mx-auto flex w-full max-w-6xl flex-col gap-5">
                <div class="flex flex-wrap items-center justify-between gap-5">
                    <FastMoneyTimer
                        :seconds="TIMERS[activePlayer]"
                        @change="(left, running) => (timer = { left, running })"
                    />

                    <div
                        class="flex items-baseline gap-2.5 rounded-xl bg-gold px-5 py-1 text-night"
                    >
                        <span
                            class="text-sm font-bold tracking-wider uppercase"
                        >
                            {{ hideFirst ? players[1].name : 'Total' }}
                        </span>
                        <span class="font-display text-4xl font-extrabold">
                            <!-- A new key jumps straight to the other number. -->
                            <AnimatedNumber
                                :key="String(hideFirst)"
                                :value="hideFirst ? secondPoints : total"
                            />
                        </span>
                    </div>

                    <button
                        type="button"
                        class="btn-outline"
                        :aria-pressed="hideFirst"
                        @click="toggleFirst"
                    >
                        {{
                            hideFirst
                                ? `Show ${players[0].name}'s answers`
                                : `Hide ${players[0].name}'s answers`
                        }}
                    </button>
                </div>

                <button
                    v-if="!questionsShown"
                    type="button"
                    class="min-h-24 rounded-[20px] bg-gold font-display text-4xl font-extrabold text-night shadow-[0_6px_0_var(--color-gold-dark)] transition hover:bg-gold-light active:translate-y-1 active:shadow-[0_2px_0_var(--color-gold-dark)]"
                    @click="revealQuestions"
                >
                    Reveal questions
                </button>

                <div v-else class="overflow-x-auto">
                    <table
                        class="w-full min-w-[720px] border-separate border-spacing-y-2.5"
                    >
                        <caption class="sr-only">
                            Fast money answers
                        </caption>
                        <thead>
                            <tr
                                class="text-left text-sm tracking-wider text-ink-soft"
                            >
                                <th scope="col" class="px-3 font-semibold">
                                    QUESTION
                                </th>
                                <th
                                    v-for="player in players"
                                    :key="player.id"
                                    scope="col"
                                    colspan="2"
                                    class="px-3 font-semibold uppercase"
                                >
                                    {{ player.name }}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr
                                v-for="(question, q) in questions"
                                :key="question.id"
                            >
                                <th
                                    scope="row"
                                    class="w-[38%] rounded-l-2xl border-y-2 border-l-2 border-panel-line bg-panel px-4 py-3 text-left font-display text-lg leading-snug font-bold text-white"
                                >
                                    <div class="flex items-center gap-3">
                                        <span class="min-w-0 flex-1">{{
                                            question.text
                                        }}</span>
                                        <button
                                            type="button"
                                            class="btn-quiet shrink-0 font-sans"
                                            :aria-label="`Replace question ${q + 1}`"
                                            :disabled="replacing || finishing"
                                            @click="askReplace(q)"
                                        >
                                            Replace
                                        </button>
                                    </div>
                                </th>
                                <template
                                    v-for="(player, p) in players"
                                    :key="player.id"
                                >
                                    <td
                                        class="border-y-2 px-4 py-3"
                                        :class="[
                                            turn?.player === p &&
                                            turn.question === q
                                                ? 'border-gold bg-panel-active'
                                                : 'border-panel-line bg-panel',
                                            p === 0 ? 'border-l-2' : '',
                                        ]"
                                    >
                                        <template
                                            v-if="entryOf(p, q).answer === null"
                                        >
                                            <span class="text-ink-muted"
                                                >…</span
                                            >
                                        </template>
                                        <span
                                            v-else-if="p === 0 && hideFirst"
                                            class="tracking-widest text-ink-muted"
                                            >• • • • •</span
                                        >
                                        <div
                                            v-else
                                            class="flex items-center gap-2"
                                        >
                                            <div class="min-w-0 flex-1">
                                                <div
                                                    class="truncate font-bold text-white uppercase"
                                                >
                                                    {{
                                                        entryOf(p, q).answer ||
                                                        'Pass'
                                                    }}
                                                </div>
                                                <div
                                                    v-if="matchedText(p, q)"
                                                    class="truncate text-xs text-ink-soft"
                                                >
                                                    = {{ matchedText(p, q) }}
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                class="grid size-11 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-night hover:text-white"
                                                :disabled="replacing"
                                                :aria-label="`Clear ${player.name}'s answer to question ${q + 1}`"
                                                @click="clear(p, q)"
                                            >
                                                ×
                                            </button>
                                        </div>
                                    </td>
                                    <td
                                        class="w-16 border-y-2 px-1 py-1 text-center"
                                        :class="[
                                            turn?.player === p &&
                                            turn.question === q
                                                ? 'border-gold bg-panel-active'
                                                : 'border-panel-line bg-panel',
                                            p === players.length - 1
                                                ? 'rounded-r-2xl border-r-2'
                                                : '',
                                        ]"
                                    >
                                        <span
                                            class="grid h-11 place-items-center rounded-lg bg-night font-display text-2xl font-extrabold"
                                            :class="
                                                entryOf(p, q).points > 0
                                                    ? 'text-gold'
                                                    : 'text-ink-muted'
                                            "
                                        >
                                            {{
                                                entryOf(p, q).answer === null ||
                                                (p === 0 && hideFirst)
                                                    ? ''
                                                    : entryOf(p, q).points
                                            }}
                                        </span>
                                    </td>
                                </template>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <p
                    class="min-h-6 text-center font-semibold text-ink-soft"
                    role="status"
                >
                    {{ message }}
                </p>

                <template v-if="questionsShown && !done">
                    <p
                        class="self-center rounded-full bg-panel-active px-4 py-1.5 text-center font-semibold text-white"
                    >
                        {{ prompt }}
                    </p>

                    <form class="flex gap-2.5" @submit.prevent="checkGuess">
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
                        <button
                            type="button"
                            class="btn-quiet h-13"
                            @click="pass"
                        >
                            Pass
                        </button>
                    </form>
                </template>

                <div v-if="done" class="flex flex-col items-center gap-4">
                    <p class="font-display text-3xl font-extrabold text-gold">
                        {{ team.name }} scored {{ total }} points in fast money!
                    </p>
                    <button
                        type="button"
                        class="btn-gold"
                        :disabled="finishing"
                        @click="finishGame"
                    >
                        Finish the game
                    </button>
                </div>
            </main>
        </div>

        <BaseModal v-model="answersModal" title="All answers">
            <ol class="flex flex-col gap-5">
                <li
                    v-for="(question, q) in questions"
                    :key="question.id"
                    class="flex flex-col gap-2"
                >
                    <h3
                        class="font-display text-xl leading-snug font-bold text-white"
                    >
                        {{ q + 1 }}. {{ question.text }}
                    </h3>
                    <ol class="flex flex-col gap-1.5">
                        <li
                            v-for="(answer, a) in question.answers"
                            :key="a"
                            class="flex items-center gap-3 rounded-xl bg-night px-3 py-2"
                        >
                            <span class="w-5 text-sm font-bold text-ink-muted">
                                {{ a + 1 }}
                            </span>
                            <span
                                class="flex-1 font-semibold text-ink uppercase"
                            >
                                {{ answer.text }}
                            </span>
                            <span
                                class="font-display text-xl font-extrabold text-gold"
                            >
                                {{ answer.points }}
                            </span>
                        </li>
                    </ol>
                </li>
            </ol>
            <template #actions>
                <button
                    type="button"
                    class="btn-gold"
                    @click="answersModal = false"
                >
                    Close
                </button>
            </template>
        </BaseModal>

        <BaseModal
            v-model="replaceModal"
            title="Replace the question?"
            :dismissible="!replacing"
            danger
        >
            <p class="text-lg text-ink-soft">
                Both players' answers to question {{ (replaceIndex ?? 0) + 1 }}
                are cleared, and each of them has to answer the new one.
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
                    @click="replaceQuestion(replaceIndex ?? 0)"
                >
                    Replace
                </button>
            </template>
        </BaseModal>

        <BaseModal v-model="finishModal" title="End the game now?" danger>
            <p class="text-lg text-ink-soft">
                Some fast money answers are still missing. The points so far are
                kept.
            </p>
            <template #actions>
                <button
                    type="button"
                    class="btn-outline"
                    @click="finishModal = false"
                >
                    Keep playing
                </button>
                <button
                    type="button"
                    class="btn-gold"
                    :disabled="finishing"
                    @click="finishGame"
                >
                    End game
                </button>
            </template>
        </BaseModal>
    </GameLayout>
</template>
