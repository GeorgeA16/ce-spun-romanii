<script setup lang="ts">
import { Head, useForm, usePage } from '@inertiajs/vue3';
import { computed, ref, watch } from 'vue';
import GameTitle from '@/components/GameTitle.vue';
import PlayerList from '@/components/PlayerList.vue';
import TeamCard from '@/components/TeamCard.vue';
import GameLayout from '@/layouts/GameLayout.vue';
import { samplePlayers, sampleTeams } from '@/lib/dev';
import {
    emptyTeam,
    MIN_PLAYERS,
    randomTeamName,
    splitPlayers,
} from '@/lib/teams';
import type { TeamSetup } from '@/lib/teams';
import { store } from '@/routes/games';

type Mode = 'randomize' | 'default';

const modes: { value: Mode; label: string }[] = [
    { value: 'randomize', label: 'Randomize teams' },
    { value: 'default', label: 'Default teams' },
];

const mode = ref<Mode>('default');
const players = ref<string[]>(Array<string>(MIN_PLAYERS).fill(''));
const hasSplit = ref(false);

// Each mode keeps its own teams, so switching between them loses nothing.
const teams = ref<Record<Mode, TeamSetup[]>>({
    default: [emptyTeam(), emptyTeam()],
    randomize: [emptyTeam(), emptyTeam()],
});

const form = useForm<{ teams: TeamSetup[] }>({ teams: [] });

const enteringPlayers = computed(
    () => mode.value === 'randomize' && !hasSplit.value,
);

// Errors describe what was submitted, so they go away once anything changes.
watch([teams, mode], () => form.clearErrors(), { deep: true });

function setMode(value: Mode) {
    form.cancel();
    mode.value = value;
}

function randomizeTeams() {
    splitPlayers(players.value).forEach((split, index) => {
        Object.assign(teams.value.randomize[index], split);
    });
    hasSplit.value = true;
}

function changePlayers() {
    form.cancel();
    hasSplit.value = false;
}

function randomizeName(team: TeamSetup) {
    team.name = randomTeamName(
        teams.value[mode.value].map((other) => other.name),
    );
}

const devTools = computed(() => usePage().props.devTools);

/** Testing shortcut: fills the current mode with sample players. */
function fillTeams() {
    form.cancel();

    if (mode.value === 'default') {
        teams.value.default = sampleTeams();

        return;
    }

    players.value = samplePlayers(8);
    randomizeTeams();
    teams.value.randomize.forEach((team) => randomizeName(team));
}

function submit() {
    if (enteringPlayers.value) {
        randomizeTeams();

        return;
    }

    form.transform(() => ({ teams: teams.value[mode.value] })).submit(store());
}
</script>

<template>
    <Head title="Prepare game" />

    <GameLayout>
        <main
            class="mx-auto flex min-h-dvh max-w-320 flex-col items-center gap-5 px-4 pt-7 pb-28 sm:px-8 lg:px-24"
        >
            <GameTitle small />

            <div
                class="flex gap-1.5 rounded-full bg-panel p-1.5"
                role="group"
                aria-label="Team setup mode"
            >
                <button
                    v-for="option in modes"
                    :key="option.value"
                    type="button"
                    :aria-pressed="mode === option.value"
                    class="min-h-11 rounded-full px-4 font-semibold transition-colors sm:px-7"
                    :class="
                        mode === option.value
                            ? 'bg-gold text-night'
                            : 'text-ink-soft hover:text-white'
                    "
                    @click="setMode(option.value)"
                >
                    {{ option.label }}
                </button>
            </div>

            <form
                class="flex w-full flex-col items-center gap-7"
                @submit.prevent="submit"
            >
                <PlayerList v-if="enteringPlayers" v-model="players" />

                <div
                    v-else
                    :key="mode"
                    class="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-2 lg:gap-10"
                >
                    <TeamCard
                        v-for="(team, index) in teams[mode]"
                        :key="index"
                        v-model="teams[mode][index]"
                        :index="index"
                        :locked="mode === 'randomize'"
                        :errors="form.errors"
                        @randomize-name="randomizeName(team)"
                    />
                </div>

                <div
                    class="flex flex-wrap items-center justify-center gap-x-6 gap-y-5"
                >
                    <button
                        v-if="devTools"
                        type="button"
                        class="btn-dev"
                        @click="fillTeams"
                    >
                        Fill teams
                    </button>
                    <button
                        v-if="mode === 'randomize' && hasSplit"
                        type="button"
                        class="min-h-12 rounded-full border-2 border-gold px-8 font-semibold text-gold transition-colors hover:bg-panel"
                        @click="changePlayers"
                    >
                        Change players
                    </button>
                    <button
                        type="submit"
                        :disabled="form.processing"
                        class="rounded-full bg-gold px-14 py-3.5 font-display text-[26px] leading-tight font-extrabold text-night shadow-[0_6px_0_var(--color-gold-dark)] transition hover:bg-gold-light active:translate-y-1 active:shadow-[0_2px_0_var(--color-gold-dark)] disabled:opacity-60"
                    >
                        {{ enteringPlayers ? 'Randomize' : 'Start game' }}
                    </button>
                </div>
            </form>
        </main>
    </GameLayout>
</template>
