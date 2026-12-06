<script setup lang="ts">
import { computed, ref } from 'vue';
import { useStore, type Language, type ThemeMode } from '@/composables/store';
import { useGlobalState } from '@/composables/app-state';
import { useSessions } from '@/composables/sessions';
import { t, type MessageKey } from '@/i18n';
import DqIcon from '@/components/DqIcon.vue';
import PageHeader from '@/components/PageHeader.vue';
import WindowModePicker from '@/components/WindowModePicker.vue';

const store = useStore();
const { settings } = store;
const { logs, clearLogs } = useGlobalState();
const { notify } = useSessions();

const showDebug = ref(false);
const visibleLogs = computed(() =>
    [...logs.value].reverse().filter(l => showDebug.value || l.type !== 'debug'),
);

const languages: { id: Language; label: string }[] = [
    { id: 'ko', label: '한국어' },
    { id: 'en', label: 'English' },
];
const themes: { id: ThemeMode; label: MessageKey }[] = [
    { id: 'dark', label: 'settings.theme.dark' },
    { id: 'light', label: 'settings.theme.light' },
    { id: 'system', label: 'settings.theme.system' },
];

type ToggleKey = 'autoStopQuest' | 'keepAwake' | 'hideAdult' | 'onlyLaunchable';
const toggles: { key: ToggleKey; label: MessageKey; desc: MessageKey }[] = [
    { key: 'autoStopQuest', label: 'settings.autoStop', desc: 'settings.autoStopDesc' },
    { key: 'keepAwake', label: 'settings.keepAwake', desc: 'settings.keepAwakeDesc' },
    { key: 'onlyLaunchable', label: 'settings.onlyLaunchable', desc: 'settings.onlyLaunchableDesc' },
    { key: 'hideAdult', label: 'settings.hideAdult', desc: 'settings.hideAdultDesc' },
];

function resetStats() {
    if (confirm(t('settings.resetStatsConfirm'))) {
        store.resetStats();
        notify('info', t('settings.statsReset'));
    }
}

const logColor: Record<string, string> = {
    info: 'text-dq-text',
    error: 'text-dq-red',
    warning: 'text-dq-yellow',
    debug: 'text-dq-faint',
};
</script>

<template>
    <div class="flex min-h-full flex-col">
        <PageHeader icon="settings" :title="t('settings.title')" />
        <div class="mx-auto w-full max-w-[900px] space-y-6 px-6 py-5">
            <!-- Appearance -->
            <section class="divide-y divide-dq-border/50 rounded-lg bg-dq-bg-2">
                <div class="flex items-center justify-between gap-4 px-5 py-4">
                    <div>
                        <div class="font-semibold text-dq-strong">{{ t('settings.language') }}</div>
                        <div class="text-[13px] text-dq-muted">{{ t('settings.languageDesc') }}</div>
                    </div>
                    <div class="flex rounded bg-dq-bg-3 p-0.5 text-sm">
                        <button v-for="l in languages" :key="l.id" class="h-8 rounded px-3"
                            :class="settings.language === l.id ? 'bg-dq-bg text-dq-strong shadow-sm' : 'text-dq-muted hover:text-dq-text'"
                            @click="settings.language = l.id">{{ l.label }}</button>
                    </div>
                </div>
                <div class="flex items-center justify-between gap-4 px-5 py-4">
                    <div>
                        <div class="font-semibold text-dq-strong">{{ t('settings.theme') }}</div>
                        <div class="text-[13px] text-dq-muted">{{ t('settings.themeDesc') }}</div>
                    </div>
                    <div class="flex rounded bg-dq-bg-3 p-0.5 text-sm">
                        <button v-for="th in themes" :key="th.id" class="h-8 rounded px-3"
                            :class="settings.theme === th.id ? 'bg-dq-bg text-dq-strong shadow-sm' : 'text-dq-muted hover:text-dq-text'"
                            @click="settings.theme = th.id">{{ t(th.label) }}</button>
                    </div>
                </div>
            </section>

            <section class="rounded-lg bg-dq-bg-2 px-5 py-4">
                <div class="font-semibold text-dq-strong">{{ t('settings.window') }}</div>
                <div class="mb-3 text-[13px] text-dq-muted">{{ t('settings.windowDesc') }}</div>
                <WindowModePicker v-model="settings.runnerWindow" />
            </section>

            <section class="divide-y divide-dq-border/50 rounded-lg bg-dq-bg-2">
                <div class="flex items-center justify-between gap-4 px-5 py-4">
                    <div>
                        <div class="font-semibold text-dq-strong">{{ t('settings.questMinutes') }}</div>
                        <div class="text-[13px] text-dq-muted">{{ t('settings.questMinutesDesc') }}</div>
                    </div>
                    <div class="flex items-center gap-2">
                        <input v-model.number="settings.questMinutes" type="number" min="1" max="600"
                            class="dq-input w-24 text-right"
                            @change="settings.questMinutes = Math.min(600, Math.max(1, Math.round(settings.questMinutes || 15)))" />
                        <span class="text-sm text-dq-muted">{{ t('settings.minUnit') }}</span>
                    </div>
                </div>
                <div class="flex items-center justify-between gap-4 px-5 py-4">
                    <div>
                        <div class="font-semibold text-dq-strong">{{ t('settings.timeGoal') }}</div>
                        <div class="text-[13px] text-dq-muted">{{ t('settings.timeGoalDesc') }}</div>
                    </div>
                    <div class="flex items-center gap-2">
                        <input v-model.number="settings.gameTimeGoalHours" type="number" min="1"
                            class="dq-input w-24 text-right"
                            @change="settings.gameTimeGoalHours = Math.max(1, Math.round(settings.gameTimeGoalHours || 5000))" />
                        <span class="text-sm text-dq-muted">{{ t('settings.hourUnit') }}</span>
                    </div>
                </div>
                <label v-for="tg in toggles" :key="tg.key" class="flex cursor-pointer items-center justify-between gap-4 px-5 py-4">
                    <div>
                        <div class="font-semibold text-dq-strong">{{ t(tg.label) }}</div>
                        <div class="text-[13px] text-dq-muted">{{ t(tg.desc) }}</div>
                    </div>
                    <span class="relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors"
                        :class="settings[tg.key] ? 'bg-dq-green' : 'bg-dq-secondary'">
                        <input v-model="settings[tg.key]" type="checkbox" class="sr-only" />
                        <span class="absolute h-[18px] w-[18px] rounded-full bg-white shadow transition-transform"
                            :class="settings[tg.key] ? 'translate-x-[19px]' : 'translate-x-[3px]'" />
                    </span>
                </label>
                <div class="flex flex-wrap gap-2 px-5 py-4">
                    <button class="dq-btn-secondary" @click="store.resetSettings()">{{ t('settings.resetSettings') }}</button>
                    <button class="dq-btn-secondary" @click="resetStats">
                        <DqIcon name="trash" :size="16" /> {{ t('settings.resetStats') }}
                    </button>
                </div>
            </section>

            <section class="overflow-hidden rounded-lg bg-dq-bg-2">
                <div class="flex items-center justify-between px-5 py-3">
                    <h2 class="font-semibold text-dq-strong">{{ t('settings.logs') }}</h2>
                    <div class="flex items-center gap-3 text-sm">
                        <label class="flex cursor-pointer items-center gap-1.5 text-dq-muted">
                            <input v-model="showDebug" type="checkbox" class="accent-dq-blurple" /> {{ t('settings.debug') }}
                        </label>
                        <button class="text-dq-muted hover:text-dq-strong" @click="clearLogs()">{{ t('settings.clear') }}</button>
                    </div>
                </div>
                <div class="h-72 select-text overflow-y-auto bg-dq-bg-3 px-4 py-2 font-mono text-xs leading-relaxed">
                    <div v-if="visibleLogs.length === 0" class="py-6 text-center text-dq-faint">{{ t('settings.noLogs') }}</div>
                    <div v-for="(log, i) in visibleLogs" :key="i" :class="logColor[log.type]">
                        <span class="text-dq-faint">{{ log.timestamp.toLocaleTimeString() }}</span>
                        {{ log.message }}
                    </div>
                </div>
            </section>

            <p class="text-center text-xs text-dq-faint">{{ t('settings.credit') }}</p>
        </div>
    </div>
</template>
