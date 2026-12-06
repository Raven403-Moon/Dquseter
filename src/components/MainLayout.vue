<script setup lang="ts">
import { computed } from 'vue';
import { Pages, useGlobalState } from '@/composables/app-state';
import { useSessions } from '@/composables/sessions';
import { useStore } from '@/composables/store';
import { isTauriApp } from '@/constants/constants';
import { formatHours } from '@/services/games';
import { t, type MessageKey } from '@/i18n';
import { useResolvedTheme } from '@/composables/theme';
import AppLogo from './AppLogo.vue';
import DqIcon, { ICONS } from './DqIcon.vue';

const { page, setPage } = useGlobalState();
const { runningCount, stopAll, batch } = useSessions();
const { countedGames, totalSeconds, settings } = useStore();
const resolvedTheme = useResolvedTheme();
const inApp = isTauriApp();

const nav: { id: Pages; label: MessageKey; icon: keyof typeof ICONS }[] = [
    { id: Pages.QUESTS, label: 'nav.quests', icon: 'compass' },
    { id: Pages.BADGES, label: 'nav.badges', icon: 'trophy' },
    { id: Pages.RUNNING, label: 'nav.running', icon: 'activity' },
    { id: Pages.ADVANCED, label: 'nav.advanced', icon: 'video' },
    { id: Pages.SETTINGS, label: 'nav.settings', icon: 'settings' },
];

const isDark = computed(() => resolvedTheme.value === 'dark');
function toggleTheme() {
    settings.value.theme = isDark.value ? 'light' : 'dark';
}
function toggleLanguage() {
    settings.value.language = settings.value.language === 'ko' ? 'en' : 'ko';
}
</script>

<template>
    <div class="flex h-dvh overflow-hidden bg-dq-bg text-dq-text">
        <aside class="flex w-60 shrink-0 flex-col bg-dq-bg-2">
            <div class="flex h-12 items-center gap-2 pl-4 pr-2 shadow-[0_1px_0_rgba(0,0,0,0.15)]">
                <AppLogo :size="22" />
                <span class="flex-1 text-[15px] font-semibold text-dq-strong">Dquseter</span>
                <button class="grid h-7 min-w-7 place-items-center rounded px-1 text-[11px] font-bold text-dq-muted hover:bg-dq-hover hover:text-dq-text"
                    :title="settings.language === 'ko' ? 'English' : '한국어'" @click="toggleLanguage">
                    {{ settings.language === 'ko' ? 'EN' : '한' }}
                </button>
                <button class="grid h-7 w-7 place-items-center rounded text-dq-muted hover:bg-dq-hover hover:text-dq-text"
                    :title="isDark ? t('side.toLight') : t('side.toDark')" @click="toggleTheme">
                    <DqIcon :name="isDark ? 'sun' : 'moon'" :size="17" />
                </button>
            </div>

            <nav class="space-y-0.5 px-2 pt-2">
                <button v-for="item in nav" :key="item.id"
                    class="flex h-[42px] w-full items-center gap-3 rounded px-2 text-[15px] font-medium transition-colors"
                    :class="page === item.id
                        ? 'bg-dq-hover text-dq-strong'
                        : 'text-dq-muted hover:bg-dq-hover/50 hover:text-dq-text'"
                    @click="setPage(item.id)">
                    <DqIcon :name="item.icon" :size="20" />
                    <span class="flex-1 text-left">{{ t(item.label) }}</span>
                    <span v-if="item.id === Pages.RUNNING && runningCount > 0"
                        class="min-w-4 rounded-full bg-dq-red px-1 text-center text-[11px] font-bold leading-4 text-white">
                        {{ runningCount }}
                    </span>
                </button>
            </nav>

            <div class="mx-2 mt-5 px-2 text-xs font-semibold text-dq-muted">{{ t('side.badgeProgress') }}</div>
            <div class="mt-1 space-y-0.5 px-2">
                <button class="w-full rounded px-2 py-1.5 text-left hover:bg-dq-hover/50" @click="setPage(Pages.BADGES)">
                    <div class="flex items-center justify-between text-[13px]">
                        <span class="text-dq-text">{{ t('side.variety') }}</span>
                        <span class="tabular-nums text-dq-muted">{{ countedGames }}/{{ settings.varietyGoal }}</span>
                    </div>
                    <div class="mt-1 h-1 overflow-hidden rounded-full bg-dq-bg-3">
                        <div class="h-full bg-dq-blurple" :style="{ width: Math.min(100, countedGames / settings.varietyGoal * 100) + '%' }" />
                    </div>
                </button>
                <button class="w-full rounded px-2 py-1.5 text-left hover:bg-dq-hover/50" @click="setPage(Pages.BADGES)">
                    <div class="flex items-center justify-between text-[13px]">
                        <span class="text-dq-text">{{ t('side.gameTime') }}</span>
                        <span class="tabular-nums text-dq-muted">{{ formatHours(totalSeconds) }}</span>
                    </div>
                    <div class="mt-1 h-1 overflow-hidden rounded-full bg-dq-bg-3">
                        <div class="h-full bg-dq-green" :style="{ width: Math.min(100, totalSeconds / 3600 / settings.gameTimeGoalHours * 100) + '%' }" />
                    </div>
                </button>
            </div>

            <div class="flex-1" />

            <!-- Status panel (like Discord's user panel) -->
            <div class="flex h-[52px] items-center gap-2 bg-dq-panel-dark px-2">
                <div class="relative">
                    <AppLogo :size="32" />
                    <span class="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-[3px] border-dq-panel-dark"
                        :class="!inApp ? 'bg-dq-yellow' : runningCount > 0 ? 'bg-dq-green' : 'bg-dq-faint'" />
                </div>
                <div class="min-w-0 flex-1 leading-tight">
                    <div class="truncate text-sm font-semibold text-dq-strong">
                        {{ !inApp ? t('side.preview') : runningCount > 0 ? t('side.runningN', { n: runningCount }) : t('side.idle') }}
                    </div>
                    <div class="truncate text-xs text-dq-muted">
                        {{ !inApp ? t('side.previewHint') : batch.running ? t('side.batchRunning') : t('side.idleHint') }}
                    </div>
                </div>
                <button v-if="runningCount > 0" :title="t('side.stopAll')"
                    class="grid h-8 w-8 place-items-center rounded text-dq-muted hover:bg-dq-hover hover:text-dq-text"
                    @click="stopAll()">
                    <DqIcon name="stop" :size="16" />
                </button>
            </div>
        </aside>

        <main class="relative flex flex-1 flex-col overflow-y-auto">
            <slot />
        </main>
    </div>
</template>
