<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { computed, ref } from 'vue';
import BaseModal from '@/components/BaseModal.vue';
import GameTitle from '@/components/GameTitle.vue';
import AnimatedNumber from '@/components/game/AnimatedNumber.vue';
import AnswerTile from '@/components/game/AnswerTile.vue';
import RoundIntro from '@/components/game/RoundIntro.vue';
import StrikeOverlay from '@/components/game/StrikeOverlay.vue';
import TeamPanel from '@/components/game/TeamPanel.vue';
import WinnerScreen from '@/components/game/WinnerScreen.vue';
import GameLayout from '@/layouts/GameLayout.vue';
import { useDisplayScreen } from '@/lib/display';
import type { DisplayState } from '@/lib/display';

/**
 * The players' screen, on the projector. Nothing here can be clicked: the
 * presenter's window, in the same browser, sends everything it shows.
 */
const props = defineProps<{ game: { uuid: string } }>();

const view = ref<DisplayState | null>(null);
const strikeOverlay = ref<InstanceType<typeof StrikeOverlay>>();

useDisplayScreen(props.game.uuid, {
    state: (state) => (view.value = state),
    strike: (count) => strikeOverlay.value?.show(count),
});

const round = computed(() =>
    view.value?.screen === 'round' ? view.value : null,
);
const fastMoney = computed(() =>
    view.value?.screen === 'fastMoney' ? view.value : null,
);
const winner = computed(() =>
    view.value?.screen === 'winner' ? view.value : null,
);

// The modals follow the presenter's window: nobody closes them here.
const modalOpen = computed({
    get: () => round.value?.modal != null,
    set: () => {},
});

const title = computed(() => {
    if (round.value) {
        return `Round ${round.value.number}`;
    }

    return fastMoney.value ? 'Fast money' : 'Ce spun românii?';
});
</script>

<template>
    <Head :title="title" />

    <GameLayout :rules="false">
        <main
            v-if="view === null"
            class="flex min-h-dvh flex-col items-center justify-center gap-8 bg-[radial-gradient(ellipse_60%_55%_at_50%_38%,var(--color-night-glow)_0%,var(--color-night)_70%)] px-6 text-center"
        >
            <GameTitle />
            <p class="max-w-xl text-lg text-ink-soft" role="status">
                Waiting for the presenter. Keep the presenter's page open in
                this browser, on this computer, and the game shows up here.
            </p>
        </main>

        <WinnerScreen
            v-else-if="winner"
            game-uuid=""
            :teams="winner.teams.map((t) => ({ ...t, players: [] }))"
            :fast-money="winner.fastMoney"
            :controls="false"
        />

        <div
            v-else-if="round"
            class="flex min-h-dvh flex-col gap-5 px-4 py-6 sm:px-8 lg:px-12"
        >
            <header class="flex flex-wrap items-center justify-between gap-3">
                <span class="font-display text-3xl font-extrabold text-gold">
                    Ce spun românii?
                </span>
                <div class="flex flex-wrap items-center gap-3">
                    <span
                        class="rounded-full bg-panel px-4 py-1.5 font-semibold text-ink-soft"
                    >
                        Round {{ round.number }} / {{ round.total }}
                    </span>
                    <span
                        v-if="round.multiplier > 1"
                        class="rounded-full bg-gold px-4 py-1.5 font-bold text-night"
                    >
                        {{ round.multiplier === 2 ? 'Double' : 'Triple' }}
                        points ×{{ round.multiplier }}
                    </span>
                </div>
            </header>

            <div
                class="grid flex-1 grid-cols-2 items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)_240px] lg:items-stretch lg:gap-8"
            >
                <TeamPanel
                    v-for="(t, index) in round.teams"
                    :key="t.id"
                    :class="index === 0 ? 'lg:order-1' : 'lg:order-3'"
                    :name="t.name"
                    :score="t.score"
                    :strikes="t.strikes"
                    :badge="t.badge"
                    :active="t.active"
                    :player-label="t.playerLabel"
                    :player="t.player"
                    :timeout-label="null"
                />

                <main
                    class="col-span-2 flex min-w-0 flex-col gap-4 lg:order-2 lg:col-span-1"
                >
                    <div
                        class="grid min-h-24 place-items-center rounded-[20px] border-2 border-tile-line bg-panel px-6 py-4 text-center"
                    >
                        <h1
                            v-if="round.question"
                            class="font-display text-[32px] leading-snug font-bold text-white"
                        >
                            {{ round.question }}
                        </h1>
                        <p
                            v-else
                            class="font-display text-3xl font-extrabold text-gold"
                        >
                            Face-off!
                        </p>
                    </div>

                    <div
                        class="flex items-baseline gap-2.5 self-center rounded-xl bg-gold px-6 py-1 text-night"
                    >
                        <span class="font-bold tracking-wider"
                            >ROUND POINTS</span
                        >
                        <span class="font-display text-4xl font-extrabold">
                            <AnimatedNumber :value="round.roundPoints" />
                        </span>
                    </div>

                    <div
                        class="grid grid-flow-col grid-cols-2 grid-rows-5 gap-x-4 gap-y-3"
                    >
                        <AnswerTile
                            v-for="(tile, index) in round.tiles"
                            :key="index"
                            :number="index + 1"
                            :answer="tile"
                            :shown="tile !== null && tile.shown"
                            :missed="tile !== null && tile.missed"
                        />
                    </div>

                    <p
                        class="min-h-8 text-center text-xl font-semibold text-gold"
                        role="status"
                    >
                        {{ round.status }}
                    </p>
                </main>
            </div>
        </div>

        <div
            v-else-if="fastMoney"
            class="flex min-h-dvh flex-col gap-6 px-4 py-6 sm:px-8 lg:px-12"
        >
            <header class="flex flex-wrap items-center justify-between gap-3">
                <span class="font-display text-3xl font-extrabold text-gold">
                    Ce spun românii?
                </span>
                <div class="flex flex-wrap items-center gap-3">
                    <span
                        class="rounded-full bg-gold px-4 py-1.5 font-bold text-night"
                    >
                        Fast money
                    </span>
                    <span
                        class="rounded-full bg-panel px-4 py-1.5 font-semibold text-ink-soft"
                    >
                        {{ fastMoney.team }}
                    </span>
                </div>
            </header>

            <main class="mx-auto flex w-full max-w-5xl flex-col gap-6">
                <div class="flex flex-wrap items-center justify-between gap-5">
                    <div
                        class="grid size-28 place-items-center rounded-full border-4 font-display text-6xl font-extrabold tabular-nums transition-colors"
                        :class="
                            fastMoney.timer.left === 0
                                ? 'border-strike bg-[#2a1426] text-danger'
                                : fastMoney.timer.running &&
                                    fastMoney.timer.left <= 5
                                  ? 'border-strike bg-panel text-white'
                                  : 'border-gold bg-panel text-gold'
                        "
                        role="timer"
                        :aria-label="`${fastMoney.timer.left} seconds left`"
                    >
                        {{ fastMoney.timer.left }}
                    </div>

                    <div
                        class="flex items-baseline gap-3 rounded-xl bg-gold px-6 py-1 text-night"
                    >
                        <span class="font-bold tracking-wider uppercase">
                            {{ fastMoney.totalLabel }}
                        </span>
                        <span class="font-display text-5xl font-extrabold">
                            <AnimatedNumber
                                :key="fastMoney.totalLabel"
                                :value="fastMoney.total"
                            />
                        </span>
                    </div>
                </div>

                <table class="w-full border-separate border-spacing-y-3">
                    <caption class="sr-only">
                        Fast money answers
                    </caption>
                    <thead>
                        <tr
                            class="text-left text-sm tracking-wider text-ink-soft"
                        >
                            <th scope="col" class="w-12">
                                <span class="sr-only">Question</span>
                            </th>
                            <template
                                v-for="(player, p) in fastMoney.players"
                                :key="player"
                            >
                                <td v-if="p > 0" aria-hidden="true"></td>
                                <th
                                    scope="col"
                                    colspan="2"
                                    class="px-3 font-semibold uppercase"
                                >
                                    {{ player }}
                                </th>
                            </template>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="(row, q) in fastMoney.rows" :key="q">
                            <th
                                scope="row"
                                class="font-display text-2xl font-extrabold text-ink-soft"
                            >
                                {{ q + 1 }}
                            </th>
                            <template v-for="(cell, p) in row" :key="p">
                                <!-- Keeps the two players' answers apart. -->
                                <td
                                    v-if="p > 0"
                                    class="w-5"
                                    aria-hidden="true"
                                ></td>
                                <td
                                    class="h-16 w-[40%] rounded-l-2xl border-y-2 border-l-2 px-5 text-xl font-bold text-white uppercase"
                                    :class="
                                        cell.active
                                            ? 'border-gold bg-panel-active'
                                            : 'border-panel-line bg-panel'
                                    "
                                >
                                    <span
                                        v-if="cell.answer !== null"
                                        :class="
                                            cell.points === null
                                                ? 'tracking-widest text-ink-muted'
                                                : ''
                                        "
                                    >
                                        {{ cell.answer }}
                                    </span>
                                </td>
                                <td
                                    class="w-20 rounded-r-2xl border-y-2 border-r-2 px-1.5 text-center"
                                    :class="
                                        cell.active
                                            ? 'border-gold bg-panel-active'
                                            : 'border-panel-line bg-panel'
                                    "
                                >
                                    <span
                                        class="grid h-12 place-items-center rounded-lg bg-night font-display text-3xl font-extrabold"
                                        :class="
                                            cell.points
                                                ? 'text-gold'
                                                : 'text-ink-muted'
                                        "
                                    >
                                        {{ cell.points ?? '' }}
                                    </span>
                                </td>
                            </template>
                        </tr>
                    </tbody>
                </table>

                <p
                    class="min-h-8 text-center font-display text-2xl font-extrabold text-gold"
                    role="status"
                >
                    {{ fastMoney.status }}
                </p>
            </main>
        </div>

        <RoundIntro
            v-if="round?.intro"
            :key="`intro-${round.number}`"
            :number="round.number"
            :total="round.total"
            :multiplier="round.multiplier"
            :players="round.intro"
            passive
        />

        <BaseModal
            v-model="modalOpen"
            :title="round?.modal?.title ?? ''"
            :danger="round?.modal?.danger ?? false"
            :dismissible="false"
        >
            <p class="text-xl text-ink-soft">{{ round?.modal?.text }}</p>
        </BaseModal>

        <StrikeOverlay ref="strikeOverlay" />
    </GameLayout>
</template>
