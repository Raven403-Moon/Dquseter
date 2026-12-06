<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { refDebounced, useIntersectionObserver } from '@vueuse/core';
import Fuse from 'fuse.js';
import type { Game } from '@/types/types';
import { useGameDB } from '@/composables/fetch-gamelist';
import { useStore } from '@/composables/store';
import { useSessions } from '@/composables/sessions';
import { isAdult, isLaunchable, THEME_LABELS, themeLabel } from '@/services/games';
import { t, type MessageKey } from '@/i18n';
import QuestCard from '@/components/QuestCard.vue';
import DqIcon from '@/components/DqIcon.vue';
import PageHeader from '@/components/PageHeader.vue';
import HeaderTab from '@/components/HeaderTab.vue';
import { isTauriApp } from '@/constants/constants';

const inApp = isTauriApp();

type Tab = 'all' | 'favorites' | 'recent' | 'running' | 'played';

const { gameDB, gameById, isLoading, loadingStep, fetchError, source, fetchGameList } = useGameDB();
const store = useStore();
const sessions = useSessions();

const query = shallowRef('');
const debouncedQuery = refDebounced(query, 200);
const tab = ref<Tab>('all');
const genre = ref<string | null>(null);
const PAGE = 36;
const visible = ref(PAGE);

const tabs = computed<{ id: Tab; label: MessageKey; count?: number }[]>(() => [
    { id: 'all', label: 'quests.tab.all' },
    { id: 'favorites', label: 'quests.tab.favorites', count: store.favorites.value.length },
    { id: 'recent', label: 'quests.tab.recent', count: store.recent.value.length },
    { id: 'running', label: 'quests.tab.running', count: sessions.runningCount.value },
    { id: 'played', label: 'quests.tab.played', count: Object.keys(store.stats.value).length },
]);

const genres = Object.keys(THEME_LABELS).slice(0, 14);

// Base list after visibility settings (launchable / adult).
const baseList = computed(() => {
    const s = store.settings.value;
    return gameDB.value.filter(g => (!s.onlyLaunchable || isLaunchable(g)) && !(s.hideAdult && isAdult(g)));
});

// Search also covers games Discord detects without an executable (e.g. Subnautica 2),
// so they show up with a "not detectable" note instead of silently missing.
const searchList = computed(() => {
    const s = store.settings.value;
    return gameDB.value.filter(g => !(s.hideAdult && isAdult(g)));
});

const IGNORED = /[©™®]/g;
const fuse = computed(
    () =>
        new Fuse(searchList.value, {
            keys: [
                { name: 'name', weight: 0.7 },
                { name: 'aliases', weight: 0.2 },
                { name: 'executables.name', weight: 0.1 },
            ],
            getFn: (obj, path) => {
                const v = Fuse.config.getFn(obj, path);
                return typeof v === 'string' ? v.replace(IGNORED, '') : v;
            },
            threshold: 0.35,
            ignoreLocation: true,
        }),
);

function idsToGames(ids: string[]): Game[] {
    return ids.map(id => gameById.value.get(id)).filter((g): g is Game => !!g);
}

const tabList = computed<Game[]>(() => {
    switch (tab.value) {
        case 'favorites':
            return idsToGames(store.favorites.value);
        case 'recent':
            return idsToGames(store.recent.value);
        case 'running':
            return idsToGames(sessions.sessionList.value.map(s => s.gameId));
        case 'played':
            return idsToGames(
                Object.entries(store.stats.value)
                    .sort((a, b) => b[1].lastPlayed - a[1].lastPlayed)
                    .map(([id]) => id),
            );
        default:
            return baseList.value;
    }
});

const results = computed<Game[]>(() => {
    let list: Game[];
    const q = debouncedQuery.value.trim();
    if (q) {
        const allowed = tab.value === 'all' ? null : new Set(tabList.value.map(g => g.id));
        list = fuse.value
            .search(q, { limit: 300 })
            .map(r => r.item)
            .filter(g => !allowed || allowed.has(g.id));
    } else {
        list = tabList.value;
    }
    if (genre.value) list = list.filter(g => g.themes?.includes(genre.value!));
    return list;
});

const shown = computed(() => results.value.slice(0, visible.value));

watch([debouncedQuery, tab, genre], () => (visible.value = PAGE));

const sentinel = useTemplateRef<HTMLElement>('sentinel');
useIntersectionObserver(
    sentinel,
    ([entry]) => {
        if (entry?.isIntersecting && visible.value < results.value.length) visible.value += PAGE;
    },
    { rootMargin: '600px' },
);

const sourceLabel: Record<string, MessageKey> = { mirror: 'source.mirror', discord: 'source.discord', bundled: 'source.bundled' };
const emptyKey = computed<MessageKey>(() =>
    tab.value === 'favorites' ? 'quests.empty.favorites'
        : tab.value === 'running' ? 'quests.empty.running'
            : tab.value === 'recent' || tab.value === 'played' ? 'quests.empty.played'
                : 'quests.empty.search',
);
</script>

<template>
    <div class="flex min-h-full flex-col">
        <PageHeader icon="compass" :title="t('nav.quests')">
            <HeaderTab v-for="tb in tabs" :key="tb.id" :active="tab === tb.id" :count="tb.count" @click="tab = tb.id">
                {{ t(tb.label) }}
            </HeaderTab>
            <template #right>
                <div class="relative">
                    <input v-model="query" type="search" :placeholder="t('quests.search')"
                        class="h-7 w-60 rounded bg-dq-bg-3 pl-2 pr-7 text-sm text-dq-text placeholder:text-dq-faint outline-none" />
                    <span class="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-dq-muted">
                        <DqIcon name="search" :size="15" />
                    </span>
                </div>
                <button class="grid h-7 w-7 place-items-center rounded text-dq-muted hover:bg-dq-hover hover:text-dq-text disabled:opacity-50"
                    :disabled="isLoading" :title="t('quests.refresh')" @click="fetchGameList()">
                    <DqIcon name="refresh" :size="17" :class="isLoading && 'animate-spin'" />
                </button>
            </template>
        </PageHeader>

        <div v-if="!inApp" class="flex items-center gap-2 bg-dq-yellow px-4 py-1.5 text-[13px] font-medium text-black">
            <DqIcon name="info" :size="15" />
            {{ t('quests.previewBanner') }}
        </div>

        <div class="mx-auto w-full max-w-[1400px] flex-1 px-6 pb-12 pt-4">
            <div class="flex items-center gap-3">
                <div class="scrollbar-none flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
                    <button class="h-7 shrink-0 rounded-full px-3 text-[13px] font-medium transition-colors"
                        :class="!genre ? 'bg-dq-blurple text-white' : 'bg-dq-bg-2 text-dq-muted hover:text-dq-text'"
                        @click="genre = null">{{ t('quests.allGenres') }}</button>
                    <button v-for="g in genres" :key="g"
                        class="h-7 shrink-0 rounded-full px-3 text-[13px] font-medium transition-colors"
                        :class="genre === g ? 'bg-dq-blurple text-white' : 'bg-dq-bg-2 text-dq-muted hover:text-dq-text'"
                        @click="genre = genre === g ? null : g">{{ themeLabel(g) }}</button>
                </div>
            </div>
            <div class="mb-3 mt-2 flex items-baseline justify-between text-xs font-semibold text-dq-muted">
                <span>
                    <template v-if="isLoading">{{ loadingStep }}</template>
                    <template v-else>{{ t('quests.count', { n: results.length.toLocaleString() }) }}</template>
                </span>
                <span v-if="source && !isLoading" class="font-normal">
                    {{ t(sourceLabel[source]) }}<span v-if="fetchError" class="text-dq-yellow"> · {{ fetchError }}</span>
                </span>
            </div>

            <div v-if="isLoading && gameDB.length === 0" class="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
                <div v-for="i in 9" :key="i" class="h-[330px] animate-pulse rounded-lg bg-dq-bg-2" />
            </div>
            <div v-else-if="shown.length > 0" class="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
                <QuestCard v-for="game in shown" :key="game.id" :game="game" />
            </div>
            <div v-else class="flex flex-col items-center py-24 text-center text-dq-muted">
                <DqIcon name="compass" :size="36" />
                <p class="mt-3 font-semibold text-dq-text">
                    {{ t(emptyKey) }}
                </p>
                <p v-if="query" class="mt-1 text-sm">{{ t('quests.empty.hint') }}</p>
            </div>
            <div ref="sentinel" class="h-4" />
        </div>
    </div>
</template>
