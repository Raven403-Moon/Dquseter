<script setup lang="ts">
import DqIcon, { ICONS } from './DqIcon.vue';

// Discord-style 48px top bar: icon + title, a divider, then tabs / actions.
defineProps<{ icon: keyof typeof ICONS; title: string }>();
</script>

<template>
    <header
        class="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-3 bg-dq-bg px-4 shadow-[0_1px_0_rgba(0,0,0,0.16),0_1.5px_0_rgba(0,0,0,0.04)]">
        <div class="flex items-center gap-2 text-dq-muted">
            <DqIcon :name="icon" :size="22" />
            <h1 class="text-base font-semibold text-dq-strong">{{ title }}</h1>
        </div>
        <template v-if="$slots.default">
            <div class="h-6 w-px bg-dq-border" />
            <div class="flex min-w-0 items-center gap-1">
                <slot />
            </div>
        </template>
        <div class="ml-auto flex items-center gap-2">
            <slot name="right" />
        </div>
    </header>
</template>
