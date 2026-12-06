<script setup lang="ts">
defineProps<{ active?: boolean; count?: number }>();
</script>

<template>
    <button class="flex h-7 shrink-0 items-center gap-1.5 rounded px-2 text-[15px] font-medium transition-colors"
        :class="active ? 'bg-dq-hover text-dq-strong' : 'text-dq-muted hover:bg-dq-hover/50 hover:text-dq-text'">
        <slot />
        <span v-if="count" class="text-xs tabular-nums text-dq-faint">{{ count }}</span>
    </button>
</template>
