<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { playSound } from '@/lib/effects';

const props = defineProps<{ seconds: number }>();

/** Every second, for the players' screen. */
const emit = defineEmits<{ change: [left: number, running: boolean] }>();

const left = ref(props.seconds);
const running = ref(false);
let timer: ReturnType<typeof setInterval> | undefined;

const done = computed(() => left.value === 0);

function stop() {
    clearInterval(timer);
    running.value = false;
}

function start() {
    stop();
    left.value = props.seconds;
    running.value = true;
    timer = setInterval(() => {
        left.value--;

        if (left.value === 0) {
            stop();
            playSound('buzzer');
        } else if (left.value <= 5) {
            playSound('tick');
        }
    }, 1000);
}

function reset() {
    stop();
    left.value = props.seconds;
}

// The second player gets a fresh clock.
watch(() => props.seconds, reset);

watch([left, running], () => emit('change', left.value, running.value), {
    immediate: true,
});

onUnmounted(stop);
</script>

<template>
    <div class="flex items-center gap-4">
        <div
            class="grid size-24 shrink-0 place-items-center rounded-full border-4 font-display text-5xl font-extrabold tabular-nums transition-colors"
            :class="
                done
                    ? 'border-strike bg-[#2a1426] text-danger'
                    : running && left <= 5
                      ? 'border-strike bg-panel text-white'
                      : 'border-gold bg-panel text-gold'
            "
            role="timer"
            :aria-label="`${left} seconds left`"
        >
            {{ left }}
        </div>
        <div class="flex flex-col gap-2">
            <button
                v-if="!running"
                type="button"
                class="btn-gold"
                @click="start"
            >
                {{ done ? 'Restart timer' : `Start timer (${seconds} s)` }}
            </button>
            <button v-else type="button" class="btn-outline" @click="stop">
                Stop timer
            </button>
            <p
                v-if="done"
                class="font-display text-xl font-extrabold text-danger"
            >
                Time's up!
            </p>
        </div>
    </div>
</template>
