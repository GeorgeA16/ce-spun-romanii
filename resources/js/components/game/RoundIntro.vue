<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import BaseModal from '@/components/BaseModal.vue';

const props = defineProps<{
    number: number;
    total: number;
    multiplier: number;
    players: { name: string; team: string }[];
    /** On the players' screen: no countdown, no Skip, the presenter closes it. */
    passive?: boolean;
}>();

const emit = defineEmits<{ done: [] }>();

const SECONDS = 10;
const open = ref(true);
const left = ref(SECONDS);
let timer: ReturnType<typeof setInterval> | undefined;

const kind =
    props.multiplier === 1
        ? 'Normal round'
        : props.multiplier === 2
          ? 'Double points ×2'
          : `Triple points ×${props.multiplier}`;

function close() {
    clearInterval(timer);
    open.value = false;
    emit('done');
}

onMounted(() => {
    if (props.passive) {
        return;
    }

    timer = setInterval(() => {
        left.value--;

        if (left.value <= 0) {
            close();
        }
    }, 1000);
});

onBeforeUnmount(() => clearInterval(timer));
</script>

<template>
    <BaseModal
        v-model="open"
        :title="`Round ${number} of ${total}`"
        :dismissible="false"
    >
        <div class="flex flex-col items-center gap-5 text-center">
            <span
                class="rounded-full px-4 py-1.5 text-sm font-bold"
                :class="
                    multiplier > 1
                        ? 'bg-gold text-night'
                        : 'bg-night text-ink-soft'
                "
            >
                {{ kind }}
            </span>

            <div
                class="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-4"
            >
                <template v-for="(player, index) in players" :key="index">
                    <span
                        v-if="index === 1"
                        class="font-display text-2xl font-extrabold text-gold"
                    >
                        vs
                    </span>
                    <div class="flex min-w-0 flex-col">
                        <span
                            class="font-display text-3xl leading-tight font-extrabold wrap-break-word text-white"
                        >
                            {{ player.name }}
                        </span>
                        <span class="text-sm wrap-break-word text-ink-soft">
                            {{ player.team }}
                        </span>
                    </div>
                </template>
            </div>

            <p v-if="!passive" class="text-ink-muted" aria-live="off">
                Starting in
                <span class="font-semibold text-white tabular-nums">{{
                    left
                }}</span>
                s
            </p>
        </div>

        <template v-if="!passive" #actions>
            <button type="button" class="btn-gold" @click="close">Skip</button>
        </template>
    </BaseModal>
</template>
