<script setup lang="ts">
import { ref } from 'vue';
import BaseModal from '@/components/BaseModal.vue';

const open = ref(false);

const rules = [
    {
        title: 'Teams',
        text: 'Two teams, at least 2 players each. One host runs the game and controls the mouse.',
    },
    {
        title: 'Rounds',
        text: 'There are 5 rounds and the players take turns at the buzzer. Round 4 is worth double points, round 5 triple.',
    },
    {
        title: 'Face-off',
        text: 'One player from each team at the buzzer. The first to buzz answers: the top answer wins at once, otherwise the other player tries to beat it. If both miss, the next two players answer, without buzzing again: the team that buzzed first still goes first. The winner plays the board or passes it.',
    },
    {
        title: 'Guessing',
        text: 'The playing team answers in turn, starting with the player after its last face-off player, until every answer is on the board. At two strikes, the other team can start talking it over. The more popular the answer, the more points it adds to the round.',
    },
    {
        title: 'Strikes',
        text: 'A wrong answer, an answer already on the board, or running out of time is a strike. After 3 strikes the other team gets one answer: if it is on the board, they steal all the points.',
    },
    {
        title: 'Fast money',
        text: 'After the last round, two players of the winning team answer the same 5 questions. The first has 20 seconds; their answers are then hidden. The second has 25 seconds and cannot repeat an answer. Every answer on the board adds its points.',
    },
];
</script>

<template>
    <button
        type="button"
        aria-label="Game rules"
        aria-haspopup="dialog"
        class="fixed right-5 bottom-5 z-10 grid size-14 place-items-center rounded-full border-2 border-gold bg-panel font-display text-[28px] font-extrabold text-gold transition-colors hover:bg-panel-active sm:right-8 sm:bottom-8"
        @click="open = true"
    >
        ?
    </button>

    <BaseModal v-model="open" title="How to play">
        <dl class="flex flex-col gap-4">
            <div v-for="rule in rules" :key="rule.title">
                <dt class="font-semibold text-white">
                    {{ rule.title }}
                </dt>
                <dd class="leading-relaxed text-ink-soft">
                    {{ rule.text }}
                </dd>
            </div>
        </dl>

        <template #actions>
            <button type="button" class="btn-gold" @click="open = false">
                Got it
            </button>
        </template>
    </BaseModal>
</template>
