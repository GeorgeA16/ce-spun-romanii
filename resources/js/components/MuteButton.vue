<script setup lang="ts">
import { muted, setMuted } from '@/lib/effects';
</script>

<template>
    <button
        type="button"
        class="btn-quiet w-11 px-0"
        :aria-label="muted ? 'Unmute sounds' : 'Mute sounds'"
        :aria-pressed="muted"
        @click="setMuted(!muted)"
    >
        <svg
            class="size-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <path d="M11 5 6 9H2v6h4l5 4z" />
            <path v-if="muted" d="m22 9-6 6M16 9l6 6" />
            <path v-else d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
        </svg>
    </button>
</template>
