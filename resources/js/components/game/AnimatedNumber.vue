<script setup lang="ts">
import { gsap } from 'gsap';
import { onBeforeUnmount, ref, watch } from 'vue';
import { prefersReducedMotion } from '@/lib/effects';

const props = defineProps<{ value: number }>();

const shown = ref(props.value);
const tween = { value: props.value };

watch(
    () => props.value,
    (value) => {
        gsap.killTweensOf(tween);

        if (prefersReducedMotion()) {
            tween.value = value;
            shown.value = value;

            return;
        }

        gsap.to(tween, {
            value,
            duration: 0.9,
            ease: 'power2.out',
            onUpdate: () => {
                shown.value = Math.round(tween.value);
            },
        });
    },
);

onBeforeUnmount(() => gsap.killTweensOf(tween));
</script>

<template>
    <span class="tabular-nums">{{ shown }}</span>
</template>
