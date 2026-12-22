<script setup lang="ts">
import { ref } from 'vue';
import RemoveButton from '@/components/RemoveButton.vue';
import { MAX_PLAYER_NAME, MAX_PLAYERS, MIN_PLAYERS } from '@/lib/teams';

const players = defineModel<string[]>({ required: true });

const focusNewPlayer = ref(false);

function addPlayer() {
    focusNewPlayer.value = true;
    players.value.push('');
}
</script>

<template>
    <section
        class="flex w-full max-w-3xl flex-col gap-4 rounded-3xl border-2 border-panel-line bg-panel p-5 sm:p-6"
        aria-labelledby="players-title"
    >
        <div class="flex items-center justify-between">
            <h2
                id="players-title"
                class="font-display text-[22px] font-extrabold text-gold"
            >
                Players
            </h2>
            <span class="text-sm text-ink-muted">
                {{ players.length }} / {{ MAX_PLAYERS }} players
            </span>
        </div>

        <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-x-6">
            <div
                v-for="(_, player) in players"
                :key="player"
                class="flex gap-2"
            >
                <input
                    v-model="players[player]"
                    v-focus="focusNewPlayer"
                    required
                    pattern=".*\S.*"
                    autocomplete="off"
                    placeholder="Player name"
                    :aria-label="`Player ${player + 1} name`"
                    :maxlength="MAX_PLAYER_NAME"
                    class="h-11 min-w-0 flex-1 rounded-xl border border-tile-line bg-field px-4 font-medium text-ink placeholder:text-ink-muted"
                />
                <RemoveButton
                    v-if="players.length > MIN_PLAYERS"
                    :aria-label="`Remove player ${player + 1}`"
                    @click="players.splice(player, 1)"
                />
            </div>
        </div>

        <button
            v-if="players.length < MAX_PLAYERS"
            type="button"
            class="h-11 rounded-xl border-2 border-dashed border-captain/60 text-[15px] font-semibold text-ink-soft transition-colors hover:border-captain hover:text-white"
            @click="addPlayer"
        >
            + Add player
        </button>
    </section>
</template>
