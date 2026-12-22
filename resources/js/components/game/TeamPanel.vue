<script setup lang="ts">
import AnimatedNumber from '@/components/game/AnimatedNumber.vue';
import { STRIKES_BEFORE_STEAL } from '@/lib/round';

defineProps<{
    name: string;
    score: number;
    strikes: number;
    /** FACE-OFF, PLAYING, STEALING or PLAYED. */
    badge: string | null;
    /** Answering right now: gold border and glow. */
    active: boolean;
    /** "Face-off: Mara", "Answering: Ioana"… */
    playerLabel: string | null;
    player: string | null;
    /** Label of the time-out button, shown while this team answers. */
    timeoutLabel: string | null;
}>();

defineEmits<{ timeout: [] }>();
</script>

<template>
    <section
        class="flex flex-col gap-2.5 rounded-[22px] border-3 p-5 transition-shadow"
        :class="
            active
                ? 'border-gold bg-panel-active shadow-[0_0_30px_rgba(245,184,46,0.3)]'
                : 'border-panel-line bg-panel'
        "
        :aria-label="name"
    >
        <span
            v-if="badge"
            class="self-start rounded-full px-3 py-1 text-xs font-extrabold tracking-wider"
            :class="active ? 'bg-gold text-night' : 'bg-night text-ink-soft'"
        >
            {{ badge }}
        </span>

        <h2
            class="font-display text-2xl leading-tight font-extrabold wrap-break-word text-white"
        >
            {{ name }}
        </h2>
        <p v-if="playerLabel" class="text-sm text-ink-soft">
            {{ playerLabel
            }}<template v-if="player"
                >: <strong class="text-white">{{ player }}</strong></template
            >
        </p>

        <div class="mt-1.5 rounded-2xl bg-night py-3.5 text-center">
            <div class="text-xs font-bold tracking-wider text-ink-muted">
                TOTAL
            </div>
            <div
                class="font-display text-[52px] leading-tight font-extrabold text-gold"
            >
                <AnimatedNumber :value="score" />
            </div>
        </div>

        <div
            class="flex justify-center gap-2"
            role="img"
            :aria-label="`${strikes} of ${STRIKES_BEFORE_STEAL} strikes`"
        >
            <span
                v-for="slot in STRIKES_BEFORE_STEAL"
                :key="slot"
                class="grid size-11 place-items-center rounded-[10px] font-display text-[26px] font-extrabold"
                :class="
                    slot <= strikes
                        ? 'bg-strike text-white'
                        : 'border-2 border-[#3b5299] bg-night text-[#5b6fa8]'
                "
                aria-hidden="true"
            >
                X
            </span>
        </div>

        <button
            v-if="timeoutLabel"
            type="button"
            class="mt-auto h-12 rounded-xl border border-[#7a2a35] bg-[#1a1730] text-sm font-bold text-[#ff9a8b] transition-colors hover:border-strike"
            @click="$emit('timeout')"
        >
            {{ timeoutLabel }}
        </button>
    </section>
</template>
