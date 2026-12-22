<script setup lang="ts">
import { gsap } from 'gsap';
import { nextTick, ref } from 'vue';
import { prefersReducedMotion } from '@/lib/effects';

const count = ref(0);
const overlay = ref<HTMLElement>();

let timeline: gsap.core.Timeline | null = null;

/** Shows the big red X's over the whole screen. */
async function show(strikes: number) {
    timeline?.kill();
    count.value = Math.max(1, strikes);
    await nextTick();

    const marks = overlay.value?.querySelectorAll('[data-mark]') ?? [];
    const reduce = prefersReducedMotion();

    timeline = gsap
        .timeline({ onComplete: () => (count.value = 0) })
        .fromTo(
            marks,
            reduce ? { opacity: 1 } : { opacity: 0, scale: 0.3, rotate: -12 },
            {
                opacity: 1,
                scale: 1,
                rotate: 0,
                duration: reduce ? 0 : 0.35,
                ease: 'back.out(2)',
                stagger: reduce ? 0 : 0.08,
            },
        )
        .to(marks, { opacity: 0, duration: reduce ? 0 : 0.3, delay: 0.9 });
}

defineExpose({ show });
</script>

<template>
    <div
        v-if="count > 0"
        ref="overlay"
        class="pointer-events-none fixed inset-0 z-40 flex items-center justify-center gap-[3vw] bg-night/40"
        aria-hidden="true"
    >
        <span
            v-for="mark in count"
            :key="mark"
            data-mark
            class="grid size-[min(28vw,42vh)] place-items-center rounded-[3vw] border-[0.6vw] border-white/80 bg-strike font-display text-[min(24vw,36vh)] leading-none font-extrabold text-white shadow-[0_0_80px_rgba(229,72,77,0.7)]"
        >
            X
        </span>
    </div>
</template>
