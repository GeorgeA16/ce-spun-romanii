<script setup lang="ts">
import RulesModal from '@/components/RulesModal.vue';
</script>

<template>
    <div class="min-h-dvh">
        <slot />
        <RulesModal />
    </div>
</template>
