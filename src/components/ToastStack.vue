<script setup lang="ts">
import { useSessions } from '@/composables/sessions';
import DqIcon from './DqIcon.vue';

const { toasts, dismissToast } = useSessions();

const style = {
    success: { icon: 'check', cls: 'bg-dq-green' },
    error: { icon: 'x', cls: 'bg-dq-red' },
    info: { icon: 'info', cls: 'bg-dq-blurple' },
} as const;
</script>

<template>
    <div class="pointer-events-none fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
        <TransitionGroup enter-active-class="transition duration-200 ease-out" enter-from-class="translate-y-2 opacity-0"
            leave-active-class="transition duration-150 ease-in" leave-to-class="translate-x-4 opacity-0">
            <div v-for="t in toasts" :key="t.id"
                class="pointer-events-auto flex gap-3 rounded-lg border border-dq-border/60 bg-dq-bg p-3 shadow-2xl shadow-black/30">
                <span class="grid h-7 w-7 shrink-0 place-items-center rounded-full text-white" :class="style[t.kind].cls">
                    <DqIcon :name="style[t.kind].icon" :size="15" />
                </span>
                <div class="min-w-0 flex-1">
                    <div class="text-sm font-semibold text-dq-strong">{{ t.title }}</div>
                    <div v-if="t.body" class="mt-0.5 text-[13px] text-dq-muted">{{ t.body }}</div>
                </div>
                <button class="self-start text-dq-faint hover:text-dq-strong" @click="dismissToast(t.id)">
                    <DqIcon name="x" :size="14" />
                </button>
            </div>
        </TransitionGroup>
    </div>
</template>
