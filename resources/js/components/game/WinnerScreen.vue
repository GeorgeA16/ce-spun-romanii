<script setup lang="ts">
import { Link, useForm } from '@inertiajs/vue3';
import confetti from 'canvas-confetti';
import { computed, onMounted, ref } from 'vue';
import BaseModal from '@/components/BaseModal.vue';
import GameTitle from '@/components/GameTitle.vue';
import { home, prepare } from '@/routes';
import { store as startFastMoney } from '@/routes/games/fast-money';

const props = defineProps<{
    gameUuid: string;
    teams: {
        id: number;
        name: string;
        score: number;
        players: { id: number; name: string }[];
    }[];
    /** Null until the fast money round is played. */
    fastMoney: { total: number } | null;
    /** The presenter's buttons; the players' screen only shows the result. */
    controls: boolean;
}>();

const ranked = computed(() =>
    [...props.teams].sort((a, b) => b.score - a.score),
);
const tie = computed(() => ranked.value[0].score === ranked.value[1].score);

const CHEERS = [
    (team: string) => `100 Romanians agree: ${team} are the champions!`,
    (team: string) =>
        `${team} win! Somebody call their mother, she will want to know.`,
    (team: string) => `${team} take it! The neighbours heard everything.`,
    (team: string) => `${team} win! Drinks are on the losing team.`,
];

const winner = computed(() => (tie.value ? null : ranked.value[0]));

// The winning team picks two of its players for fast money.
const fastMoneyModal = ref(false);
const form = useForm({
    player_ids: (winner.value?.players ?? []).slice(0, 2).map((p) => p.id),
});

function playFastMoney() {
    form.post(startFastMoney(props.gameUuid).url);
}

const cheer = computed(() => {
    if (tie.value) {
        return 'It is a tie! Everybody wins, or nobody does. Rematch?';
    }

    const pick = CHEERS[ranked.value[0].score % CHEERS.length];

    return pick(ranked.value[0].name);
});

onMounted(() => {
    if (tie.value) {
        return;
    }

    const colors = ['#F5B82E', '#FFD36B', '#5B7BD8', '#E8ECF8'];

    void confetti({
        particleCount: 160,
        spread: 90,
        origin: { y: 0.6 },
        colors,
        disableForReducedMotion: true,
    });
    setTimeout(() => {
        void confetti({
            particleCount: 90,
            angle: 60,
            spread: 70,
            origin: { x: 0 },
            colors,
            disableForReducedMotion: true,
        });
        void confetti({
            particleCount: 90,
            angle: 120,
            spread: 70,
            origin: { x: 1 },
            colors,
            disableForReducedMotion: true,
        });
    }, 400);
});
</script>

<template>
    <main
        class="flex min-h-dvh flex-col items-center justify-center gap-10 bg-[radial-gradient(ellipse_60%_55%_at_50%_38%,var(--color-night-glow)_0%,var(--color-night)_70%)] px-6 py-24 text-center"
    >
        <GameTitle small />

        <h2
            class="max-w-3xl font-display text-[clamp(2rem,5vw,3.5rem)] leading-tight font-extrabold text-white"
        >
            {{ cheer }}
        </h2>

        <ol class="grid w-full max-w-2xl gap-4 sm:grid-cols-2">
            <li
                v-for="(team, index) in ranked"
                :key="team.id"
                class="rounded-3xl border-3 p-6"
                :class="
                    index === 0 && !tie
                        ? 'border-gold bg-panel-active shadow-[0_0_30px_rgba(245,184,46,0.3)]'
                        : 'border-panel-line bg-panel'
                "
            >
                <div
                    class="font-display text-2xl font-extrabold wrap-break-word text-white"
                >
                    {{ team.name }}
                </div>
                <div class="font-display text-6xl font-extrabold text-gold">
                    {{ team.score }}
                </div>
            </li>
        </ol>

        <p
            v-if="fastMoney"
            class="rounded-2xl border-2 border-gold bg-panel px-6 py-3 font-display text-2xl font-extrabold text-white"
        >
            Fast money:
            <span class="text-gold">{{ fastMoney.total }} points</span>
        </p>

        <div v-if="controls" class="flex flex-wrap justify-center gap-4">
            <button
                v-if="winner && !fastMoney && winner.players.length >= 2"
                type="button"
                class="btn-gold"
                @click="fastMoneyModal = true"
            >
                Play fast money
            </button>
            <Link
                :href="prepare()"
                :class="winner && !fastMoney ? 'btn-outline' : 'btn-gold'"
            >
                New game
            </Link>
            <Link :href="home()" class="btn-outline">Home</Link>
        </div>

        <BaseModal v-if="winner" v-model="fastMoneyModal" title="Fast money">
            <p class="text-lg text-ink-soft">
                Two players from
                <strong class="text-white">{{ winner.name }}</strong> answer
                five quick questions. The first one gets 20 seconds, the second
                one 25.
            </p>
            <div class="grid gap-4 sm:grid-cols-2">
                <label
                    v-for="(label, index) in ['First player', 'Second player']"
                    :key="label"
                    class="flex flex-col gap-1.5 text-left font-semibold text-ink-soft"
                >
                    {{ label }}
                    <select
                        v-model="form.player_ids[index]"
                        class="h-12 rounded-xl border-2 border-captain bg-field px-3 font-medium text-white"
                    >
                        <option
                            v-for="player in winner.players"
                            :key="player.id"
                            :value="player.id"
                        >
                            {{ player.name }}
                        </option>
                    </select>
                </label>
            </div>
            <p
                v-if="form.player_ids[0] === form.player_ids[1]"
                class="text-danger"
            >
                Pick two different players.
            </p>
            <p
                v-else-if="form.errors.player_ids"
                class="text-danger"
                role="alert"
            >
                {{ form.errors.player_ids }}
            </p>
            <template #actions>
                <button
                    type="button"
                    class="btn-outline"
                    @click="fastMoneyModal = false"
                >
                    Cancel
                </button>
                <button
                    type="button"
                    class="btn-gold"
                    :disabled="
                        form.processing ||
                        form.player_ids[0] === form.player_ids[1]
                    "
                    @click="playFastMoney"
                >
                    Start fast money
                </button>
            </template>
        </BaseModal>
    </main>
</template>
