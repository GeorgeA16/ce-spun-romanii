<script setup lang="ts">
import RulesModal from '@/components/RulesModal.vue';

withDefaults(
    defineProps<{
        /** The "?" button: not on the players' screen, where nobody clicks. */
        rules?: boolean;
    }>(),
    { rules: true },
);
</script>

<template>
    <div class="min-h-dvh">
        <slot />
        <RulesModal v-if="rules" />
    </div>
</template>
