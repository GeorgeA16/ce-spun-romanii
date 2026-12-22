<script setup lang="ts">
defineProps<{ small?: boolean }>();
</script>

<template>
    <div
        class="rounded-full border-gold bg-panel text-center"
        :class="
            small
                ? 'border-3 px-8 pt-2 pb-3'
                : 'border-4 px-[clamp(1.5rem,5vw,4rem)] pt-[clamp(1rem,2.2vw,1.75rem)] pb-[clamp(1.25rem,2.8vw,2.25rem)] shadow-[0_0_0_10px_#0b1530,0_0_0_14px_#2a3e7a,0_30px_80px_rgba(0,0,0,0.5)]'
        "
    >
        <h1
            class="font-display leading-none font-extrabold tracking-[-0.01em] whitespace-nowrap text-gold"
            :class="
                small
                    ? 'text-3xl sm:text-[44px]'
                    : 'text-[clamp(2rem,8.125vw,6.5rem)]'
            "
        >
            Ce spun românii?
        </h1>
    </div>
</template>
