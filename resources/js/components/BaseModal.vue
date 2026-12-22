<script setup lang="ts">
import { useId } from 'vue';

const open = defineModel<boolean>({ required: true });

const props = withDefaults(
    defineProps<{
        title: string;
        /** Escape and a click outside close it. */
        dismissible?: boolean;
        danger?: boolean;
    }>(),
    { dismissible: true, danger: false },
);

const id = useId();

// Native <dialog> gives us the focus trap and Escape handling.
function showDialog(element: Element) {
    (element as HTMLDialogElement).showModal();
}

function dismiss() {
    if (props.dismissible) {
        open.value = false;
    }
}
</script>

<template>
    <Transition name="modal" appear @enter="showDialog">
        <dialog
            v-if="open"
            :aria-labelledby="id"
            class="m-auto max-h-[calc(100dvh-2rem)] w-[min(36rem,calc(100vw-2rem))] overflow-y-auto rounded-3xl border-2 bg-panel p-0 text-ink backdrop:bg-black/70"
            :class="danger ? 'border-strike' : 'border-gold'"
            @cancel.prevent="dismiss"
            @click.self="dismiss"
        >
            <div class="flex flex-col gap-6 p-6 sm:p-8">
                <h2
                    :id="id"
                    class="font-display text-4xl leading-tight font-extrabold"
                    :class="danger ? 'text-danger' : 'text-gold'"
                >
                    {{ title }}
                </h2>

                <slot />

                <div class="flex flex-wrap justify-end gap-3">
                    <slot name="actions" />
                </div>
            </div>
        </dialog>
    </Transition>
</template>

<style scoped>
.modal-enter-active,
.modal-leave-active {
    transition:
        opacity 0.2s ease,
        transform 0.2s ease;
}

.modal-enter-from,
.modal-leave-to {
    opacity: 0;
    transform: translateY(12px) scale(0.97);
}
</style>
