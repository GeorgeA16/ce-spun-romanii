<script setup lang="ts">
import { gsap } from 'gsap';
import { ref, watch } from 'vue';
import { prefersReducedMotion } from '@/lib/effects';

const props = defineProps<{
    number: number;
    answer: { text: string; points: number } | null;
    shown: boolean;
    /** Revealed at the end: shown, but it scored nothing. */
    missed: boolean;
    /** The presenter sees the answer greyed out before it is guessed. */
    peek?: boolean;
}>();

const tile = ref<HTMLElement>();

watch(
    () => props.shown,
    (shown) => {
        if (shown && tile.value && !prefersReducedMotion()) {
            gsap.fromTo(
                tile.value,
                { rotateX: -90 },
                { rotateX: 0, duration: 0.55, ease: 'back.out(1.7)' },
            );
        }
    },
);
</script>

<template>
    <div class="perspective-[600px]">
        <div
            ref="tile"
            class="flex h-14 items-center overflow-hidden rounded-xl border-2"
            :class="
                answer === null
                    ? 'border-dashed border-[#1e2e5c] bg-[#101c40]'
                    : !shown
                      ? 'border-tile-line bg-tile'
                      : missed
                        ? 'border-gold/60 bg-[#c9a24a]'
                        : 'border-gold-light bg-gold shadow-[0_0_18px_rgba(245,184,46,0.35)]'
            "
        >
            <template v-if="answer && shown">
                <span
                    class="flex-1 truncate pl-4 text-[17px] font-bold text-night uppercase"
                    :title="answer.text"
                >
                    {{ answer.text }}
                </span>
                <span
                    class="grid w-15 place-items-center self-stretch bg-night font-display text-2xl font-extrabold text-gold"
                >
                    {{ answer.points }}
                </span>
            </template>
            <template v-else-if="answer && peek">
                <span
                    class="ml-3 grid size-8 shrink-0 place-items-center rounded-full border-2 border-captain bg-night font-display text-base font-extrabold text-ink"
                >
                    {{ number }}
                </span>
                <span
                    class="flex-1 truncate pl-3 text-[15px] font-semibold text-ink-soft uppercase"
                    :title="answer.text"
                >
                    {{ answer.text }}
                </span>
                <span
                    class="grid w-15 place-items-center self-stretch font-display text-xl font-bold text-ink-soft"
                >
                    {{ answer.points }}
                </span>
            </template>
            <span
                v-else-if="answer"
                class="m-auto grid size-9 place-items-center rounded-full border-2 border-captain bg-night font-display text-xl font-extrabold text-ink"
            >
                {{ number }}
            </span>
        </div>
    </div>
</template>
