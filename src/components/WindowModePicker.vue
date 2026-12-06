<script setup lang="ts">
import type { RunnerWindowMode } from '@/composables/store';
import { t, type MessageKey } from '@/i18n';

const model = defineModel<RunnerWindowMode>({ required: true });

const options: { id: RunnerWindowMode; title: MessageKey; desc: MessageKey }[] = [
    { id: 'hidden', title: 'window.hidden', desc: 'window.hiddenDesc' },
    { id: 'minimized', title: 'window.minimized', desc: 'window.minimizedDesc' },
    { id: 'visible', title: 'window.visible', desc: 'window.visibleDesc' },
];
</script>

<template>
    <div class="grid gap-2 sm:grid-cols-3" role="radiogroup">
        <button v-for="o in options" :key="o.id" type="button" role="radio" :aria-checked="model === o.id"
            class="flex flex-col gap-2 rounded-lg border-2 p-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-dq-link"
            :class="model === o.id ? 'border-dq-blurple bg-dq-blurple/10' : 'border-transparent bg-dq-bg-3 hover:border-dq-border'"
            @click="model = o.id">
            <!-- tiny preview of what appears on screen -->
            <div class="relative h-14 overflow-hidden rounded bg-[#2b2d31]">
                <div class="absolute inset-x-0 bottom-0 h-2.5 bg-black/40" />
                <div v-if="o.id === 'visible'"
                    class="absolute left-1/2 top-2 h-7 w-14 -translate-x-1/2 rounded-sm border border-white/20 bg-white/90">
                    <div class="h-1.5 bg-dq-blurple/60" />
                </div>
                <div v-if="o.id === 'minimized'" class="absolute bottom-0.5 left-3 h-1.5 w-5 rounded-sm bg-white/70" />
                <div class="absolute bottom-0.5 right-2 h-1.5 w-1.5 rounded-full bg-dq-blurple" />
            </div>
            <div>
                <div class="flex items-center gap-1.5 text-sm font-semibold text-dq-strong">
                    <span class="grid h-4 w-4 place-items-center rounded-full border-2"
                        :class="model === o.id ? 'border-dq-blurple' : 'border-dq-faint'">
                        <span v-if="model === o.id" class="h-1.5 w-1.5 rounded-full bg-dq-blurple" />
                    </span>
                    {{ t(o.title) }}
                </div>
                <div class="mt-0.5 text-xs text-dq-muted">{{ t(o.desc) }}</div>
            </div>
        </button>
    </div>
</template>
