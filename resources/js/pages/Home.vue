<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import GameTitle from '@/components/GameTitle.vue';
import GameLayout from '@/layouts/GameLayout.vue';
import { prepare } from '@/routes';
</script>

<template>
    <Head />

    <GameLayout>
        <main
            class="flex min-h-dvh flex-col items-center justify-center gap-10 bg-[radial-gradient(ellipse_60%_55%_at_50%_38%,var(--color-night-glow)_0%,var(--color-night)_70%)] px-6 py-24"
        >
            <div class="flex gap-2.5" aria-hidden="true">
                <span
                    v-for="dot in 8"
                    :key="dot"
                    class="size-3.5 rounded-full bg-gold opacity-85 shadow-[0_0_14px_var(--color-gold)]"
                />
            </div>

            <GameTitle />

            <p
                class="max-w-155 text-center text-lg leading-normal text-ink-soft sm:text-xl"
            >
                We asked 100 Romanians. Guess the top answers before the other
                team does.
            </p>

            <Link
                :href="prepare()"
                class="inline-flex items-center gap-3.5 rounded-full bg-gold px-16 py-5 font-display text-[34px] leading-tight font-extrabold text-night shadow-[0_8px_0_var(--color-gold-dark),0_20px_40px_rgba(245,184,46,0.3)] transition hover:bg-gold-light active:translate-y-1.5 active:shadow-[0_2px_0_var(--color-gold-dark)]"
            >
                <svg
                    class="size-7"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                >
                    <path d="M7 4.5v15l12-7.5z" />
                </svg>
                Play
            </Link>
        </main>
    </GameLayout>
</template>
