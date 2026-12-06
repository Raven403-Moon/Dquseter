<script setup lang="ts">
// Dquseter mark: a "D" with a quest gem cut out of it. Same artwork as public/logo.svg and the app icon.
defineProps<{ size?: number }>();
</script>

<template>
    <svg :width="size ?? 24" :height="size ?? 24" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="#5865F2" />
        <path d="M17 14h14.5C43 14 51 21.6 51 32s-8 18-19.5 18H17V14Z" fill="#fff" />
        <path d="M33 21.5 41.5 32 33 42.5 24.5 32 33 21.5Z" fill="#5865F2" />
        <path d="M33 27.5 36.6 32 33 36.5 29.4 32 33 27.5Z" fill="#fff" />
    </svg>
</template>
