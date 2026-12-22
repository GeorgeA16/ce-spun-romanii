<script setup lang="ts">
import { ref, useId } from 'vue';
import RemoveButton from '@/components/RemoveButton.vue';
import {
    canAddMember,
    canRemoveMember,
    MAX_PLAYER_NAME,
    MAX_TEAM_NAME,
    MAX_TEAM_PLAYERS,
    playerCount,
} from '@/lib/teams';
import type { TeamSetup } from '@/lib/teams';

const props = defineProps<{
    index: number;
    /** Players come from the random split and can no longer be edited. */
    locked: boolean;
    errors: Partial<Record<string, string>>;
}>();

const team = defineModel<TeamSetup>({ required: true });

defineEmits<{ randomizeName: [] }>();

const id = useId();
const focusNewMember = ref(false);

function error(field: string) {
    return props.errors[`teams.${props.index}.${field}`];
}

function addMember() {
    focusNewMember.value = true;
    team.value.members.push('');
}
</script>

<template>
    <section
        class="flex flex-col gap-3.5 rounded-3xl border-2 border-panel-line bg-panel p-5 sm:p-6"
        :aria-labelledby="`${id}-title`"
    >
        <div class="flex items-center justify-between">
            <h2
                :id="`${id}-title`"
                class="font-display text-[22px] font-extrabold text-gold"
            >
                Team {{ index + 1 }}
            </h2>
            <span class="text-sm text-ink-muted">
                {{ playerCount(team) }} / {{ MAX_TEAM_PLAYERS }} players
            </span>
        </div>

        <div class="flex flex-col gap-1.5">
            <label
                :for="`${id}-name`"
                class="text-sm font-semibold text-ink-soft"
            >
                Team name
            </label>
            <div
                class="flex gap-2"
                :class="{ 'lg:flex-row-reverse': index === 1 }"
            >
                <input
                    :id="`${id}-name`"
                    v-model="team.name"
                    required
                    pattern=".*\S.*"
                    autocomplete="off"
                    :maxlength="MAX_TEAM_NAME"
                    class="h-12 min-w-0 flex-1 rounded-xl border-2 border-gold bg-night px-4 text-[17px] font-semibold text-white"
                />
                <button
                    type="button"
                    aria-label="Randomize team name"
                    class="grid size-12 shrink-0 place-items-center rounded-xl bg-gold text-night transition-colors hover:bg-gold-light"
                    @click="$emit('randomizeName')"
                >
                    <svg
                        class="size-5.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M16 3h5v5" />
                        <path d="M4 20 21 3" />
                        <path d="M21 16v5h-5" />
                        <path d="M15 15l6 6" />
                        <path d="M4 4l5 5" />
                    </svg>
                </button>
            </div>
            <p v-if="error('name')" class="text-sm text-danger" role="alert">
                {{ error('name') }}
            </p>
        </div>

        <div class="flex flex-col gap-1.5">
            <label
                :for="`${id}-captain`"
                class="text-sm font-semibold text-ink-soft"
            >
                Captain
            </label>
            <input
                :id="`${id}-captain`"
                v-model="team.captain"
                required
                pattern=".*\S.*"
                autocomplete="off"
                :readonly="locked"
                :maxlength="MAX_PLAYER_NAME"
                class="h-12 rounded-xl border-2 border-captain bg-night px-4 text-[17px] font-semibold text-white read-only:bg-transparent"
            />
            <p v-if="error('captain')" class="text-sm text-danger" role="alert">
                {{ error('captain') }}
            </p>
        </div>

        <div
            v-for="(_, member) in team.members"
            :key="member"
            class="flex flex-col gap-1.5"
        >
            <div
                class="flex gap-2"
                :class="{ 'lg:flex-row-reverse': index === 1 }"
            >
                <input
                    v-model="team.members[member]"
                    v-focus="focusNewMember"
                    required
                    pattern=".*\S.*"
                    autocomplete="off"
                    placeholder="Member name"
                    :aria-label="`Member ${member + 1} name`"
                    :readonly="locked"
                    :maxlength="MAX_PLAYER_NAME"
                    class="h-11 min-w-0 flex-1 rounded-xl border border-tile-line bg-field px-4 font-medium text-ink placeholder:text-ink-muted read-only:bg-transparent"
                />
                <RemoveButton
                    v-if="!locked && canRemoveMember(team)"
                    :aria-label="`Remove member ${member + 1}`"
                    @click="team.members.splice(member, 1)"
                />
            </div>
            <p
                v-if="error(`members.${member}`)"
                class="text-sm text-danger"
                role="alert"
            >
                {{ error(`members.${member}`) }}
            </p>
        </div>

        <button
            v-if="!locked && canAddMember(team)"
            type="button"
            class="h-11 rounded-xl border-2 border-dashed border-captain/60 text-[15px] font-semibold text-ink-soft transition-colors hover:border-captain hover:text-white"
            @click="addMember"
        >
            + Add member
        </button>
    </section>
</template>
