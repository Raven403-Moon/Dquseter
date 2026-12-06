<script setup lang="ts">
import { computed, shallowRef, ref } from 'vue';
import { onClickOutside, refDebounced } from '@vueuse/core';
import Fuse from 'fuse.js';
import type { Game } from '@/types/types';
import { useGameDB } from '@/composables/fetch-gamelist';
import { useStore } from '@/composables/store';
import { useSessions } from '@/composables/sessions';
import { formatDuration, formatHours, gameIconUrl, gameGradient, isLaunchable } from '@/services/games';
import DqIcon from '@/components/DqIcon.vue';
import PageHeader from '@/components/PageHeader.vue';
import { isTauriApp } from '@/constants/constants';
import { t } from '@/i18n';

const inApp = isTauriApp();
const showInfo = ref(false);

const hideImg = (e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden');

const { gameDB, gameById } = useGameDB();
const store = useStore();
const { settings, stats, countedGames, totalSeconds, marathonGameIds } = store;
const sessions = useSessions();
const { batch, batchSessions, marathonSessions } = sessions;

// ---------------------------------------------------------------- variety
const varietyPct = computed(() => Math.min(100, (countedGames.value / settings.value.varietyGoal) * 100));
const varietyRemaining = computed(() => Math.max(0, settings.value.varietyGoal - countedGames.value));
const varietyEta = computed(() => {
    const perGame = settings.value.varietyMinMinutes * 60 + 35;
    const conc = Math.max(1, settings.value.batchConcurrency);
    return Math.ceil(varietyRemaining.value / conc) * perGame;
});
const recentlyCounted = computed(() =>
    Object.entries(stats.value)
        .filter(([, s]) => s.counted)
        .sort((a, b) => b[1].lastPlayed - a[1].lastPlayed)
        .slice(0, 18),
);

// ---------------------------------------------------------------- game time
const timeGoalSeconds = computed(() => settings.value.gameTimeGoalHours * 3600);
const timePct = computed(() => Math.min(100, (totalSeconds.value / timeGoalSeconds.value) * 100));
const marathonHours = ref(0);

const marathonGames = computed(() =>
    marathonGameIds.value.map(id => gameById.value.get(id)).filter((g): g is Game => !!g),
);

const pickerQuery = shallowRef('');
const debouncedPicker = refDebounced(pickerQuery, 150);
const pickerOpen = ref(false);
const pickerRef = ref<HTMLElement | null>(null);
onClickOutside(pickerRef, () => (pickerOpen.value = false));

const pickerFuse = computed(
    () => new Fuse(gameDB.value.filter(isLaunchable), { keys: ['name', 'aliases'], threshold: 0.3, ignoreLocation: true }),
);
const pickerResults = computed(() => {
    const q = debouncedPicker.value.trim();
    if (!q) {
        // Suggest favorites first when the query is empty.
        return store.favorites.value
            .map(id => gameById.value.get(id))
            .filter((g): g is Game => !!g && !marathonGameIds.value.includes(g.id))
            .slice(0, 8);
    }
    return pickerFuse.value
        .search(q, { limit: 8 })
        .map(r => r.item)
        .filter(g => !marathonGameIds.value.includes(g.id));
});

function addMarathonGame(game: Game) {
    if (!marathonGameIds.value.includes(game.id)) marathonGameIds.value = [...marathonGameIds.value, game.id];
    pickerQuery.value = '';
    pickerOpen.value = false;
}
function removeMarathonGame(id: string) {
    marathonGameIds.value = marathonGameIds.value.filter(x => x !== id);
}

const marathonRunning = computed(() => marathonSessions.value.length > 0);

function toggleMarathon() {
    if (marathonRunning.value) {
        sessions.stopMode('marathon');
    } else {
        sessions.startMarathon(
            marathonGames.value.filter(g => !sessions.isRunning(g.id)),
            marathonHours.value,
        );
    }
}

function clampSettings() {
    const s = settings.value;
    s.varietyMinMinutes = Math.min(120, Math.max(1, Math.round(s.varietyMinMinutes || 1)));
    s.batchConcurrency = Math.min(10, Math.max(1, Math.round(s.batchConcurrency || 1)));
    s.varietyGoal = Math.min(1000, Math.max(1, Math.round(s.varietyGoal || 1)));
}
</script>

<template>
    <div class="flex min-h-full flex-col">
        <PageHeader icon="trophy" :title="t('badges.title')" />

        <div class="mx-auto w-full max-w-[1180px] space-y-4 px-6 py-5">
            <!-- Conditions (collapsed by default) -->
            <div class="rounded-lg bg-dq-bg-2 text-[13px]">
                <button class="flex w-full items-center gap-2 px-4 py-2.5 text-left text-dq-muted hover:text-dq-text"
                    @click="showInfo = !showInfo">
                    <DqIcon name="info" :size="16" />
                    <span class="flex-1">{{ t('badges.infoLine') }}</span>
                    <span class="text-dq-link">{{ showInfo ? t('badges.hideInfo') : t('badges.showInfo') }}</span>
                </button>
                <ul v-if="showInfo" class="list-disc space-y-1 border-t border-dq-border/50 py-3 pl-8 pr-4 text-dq-text/90">
                    <li>{{ t('badges.info1') }}</li>
                    <li>{{ t('badges.info2') }}</li>
                    <li>{{ t('badges.info3') }}</li>
                    <li class="text-dq-muted">{{ t('badges.info4') }}</li>
                </ul>
            </div>

            <div class="grid items-start gap-4 lg:grid-cols-2">
                <!-- ============================== GAME VARIETY ============================== -->
                <section class="rounded-lg bg-dq-bg-2">
                    <div class="flex items-center gap-4 p-5">
                        <div class="relative grid h-16 w-16 shrink-0 place-items-center rounded-full bg-dq-bg-3 text-dq-blurple">
                            <svg class="absolute inset-0 -rotate-90" viewBox="0 0 64 64">
                                <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="4" />
                                <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"
                                    :stroke-dasharray="`${varietyPct * 1.822} 999`" />
                            </svg>
                            <DqIcon name="layers" :size="26" />
                        </div>
                        <div class="min-w-0 flex-1">
                            <div class="text-xs font-semibold text-dq-muted">GAME VARIETY</div>
                            <h2 class="text-lg font-bold text-dq-strong">{{ t('badges.variety') }}</h2>
                            <div class="text-sm text-dq-muted">
                                <span class="text-xl font-bold tabular-nums text-dq-strong">{{ countedGames }}</span>
                                {{ t('badges.varietyOf', { n: settings.varietyGoal }) }}
                            </div>
                        </div>
                    </div>

                    <div class="space-y-4 border-t border-dq-border/50 p-5">
                        <div class="grid grid-cols-3 gap-3">
                            <label class="block">
                                <span class="dq-label">{{ t('badges.perGame') }}</span>
                                <input v-model.number="settings.varietyMinMinutes" type="number" min="1" max="120"
                                    class="dq-input mt-1.5" :disabled="batch.running" @change="clampSettings" />
                            </label>
                            <label class="block">
                                <span class="dq-label">{{ t('badges.concurrency') }}</span>
                                <input v-model.number="settings.batchConcurrency" type="number" min="1" max="10"
                                    class="dq-input mt-1.5" @change="clampSettings" />
                            </label>
                            <label class="block">
                                <span class="dq-label">{{ t('badges.goal') }}</span>
                                <input v-model.number="settings.varietyGoal" type="number" min="1" max="1000"
                                    class="dq-input mt-1.5" @change="clampSettings" />
                            </label>
                        </div>

                        <div class="flex items-center gap-2 text-[13px]">
                            <span class="dq-label">{{ t('badges.order') }}</span>
                            <div class="flex rounded bg-dq-bg-3 p-0.5">
                                <button class="h-7 rounded px-3" :class="batch.order === 'popular' ? 'bg-dq-elev text-dq-strong' : 'text-dq-muted'"
                                    @click="batch.order = 'popular'">{{ t('badges.popular') }}</button>
                                <button class="flex h-7 items-center gap-1 rounded px-3"
                                    :class="batch.order === 'random' ? 'bg-dq-elev text-dq-strong' : 'text-dq-muted'"
                                    @click="batch.order = 'random'"><DqIcon name="shuffle" :size="13" />{{ t('badges.random') }}</button>
                            </div>
                            <span class="ml-auto text-dq-muted">{{ t('badges.eta') }} <b class="text-dq-text">{{ formatHours(varietyEta) }}</b></span>
                        </div>

                        <button v-if="!batch.running" class="dq-btn-primary w-full"
                            :disabled="varietyRemaining === 0 || gameDB.length === 0 || !inApp" @click="sessions.startBatch()">
                            {{ varietyRemaining === 0 ? t('badges.goalReached') : t('badges.startBatch', { n: varietyRemaining }) }}
                        </button>
                        <button v-else class="dq-btn-danger w-full" @click="sessions.stopBatch()">{{ t('badges.stopBatch') }}</button>

                        <div v-if="batchSessions.length > 0" class="space-y-1.5">
                            <div class="dq-label">{{ t('badges.runningNow') }}</div>
                            <div v-for="s in batchSessions" :key="s.gameId" class="rounded bg-dq-bg-3/70 px-3 py-2">
                                <div class="flex justify-between gap-2 text-sm">
                                    <span class="truncate text-dq-strong">{{ s.name }}</span>
                                    <span class="shrink-0 tabular-nums text-dq-muted">{{ formatDuration(s.elapsed) }} / {{ formatDuration(s.target ?? 0) }}</span>
                                </div>
                                <div class="mt-1.5 h-1 overflow-hidden rounded-full bg-dq-elev">
                                    <div class="h-full bg-dq-blurple transition-[width] duration-1000 ease-linear"
                                        :style="{ width: Math.min(100, s.elapsed / (s.target || 1) * 100) + '%' }" />
                                </div>
                            </div>
                        </div>

                        <div v-if="recentlyCounted.length > 0">
                            <div class="dq-label mb-1.5">{{ t('badges.counted') }}</div>
                            <div class="flex flex-wrap gap-1">
                                <span v-for="[id, s] in recentlyCounted" :key="id"
                                    class="max-w-[180px] truncate rounded bg-dq-bg-3 px-2 py-0.5 text-xs text-dq-muted">{{ s.name }}</span>
                            </div>
                        </div>
                    </div>
                </section>

                <!-- ============================== GAME TIME ============================== -->
                <section class="rounded-lg bg-dq-bg-2">
                    <div class="flex items-center gap-4 p-5">
                        <div class="relative grid h-16 w-16 shrink-0 place-items-center rounded-full bg-dq-bg-3 text-dq-green">
                            <svg class="absolute inset-0 -rotate-90" viewBox="0 0 64 64">
                                <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="4" />
                                <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"
                                    :stroke-dasharray="`${timePct * 1.822} 999`" />
                            </svg>
                            <DqIcon name="clock" :size="26" />
                        </div>
                        <div class="min-w-0 flex-1">
                            <div class="text-xs font-semibold text-dq-muted">GAME TIME</div>
                            <h2 class="text-lg font-bold text-dq-strong">{{ t('badges.gameTime') }}</h2>
                            <div class="text-sm text-dq-muted">
                                <span class="text-xl font-bold tabular-nums text-dq-strong">{{ (totalSeconds / 3600).toFixed(1) }}</span>
                                {{ t('badges.hoursOf', { n: settings.gameTimeGoalHours.toLocaleString() }) }}
                            </div>
                        </div>
                    </div>

                    <div class="space-y-4 border-t border-dq-border/50 p-5">
                        <div ref="pickerRef" class="relative">
                            <span class="dq-label">{{ t('badges.keepRunning') }}</span>
                            <div class="relative mt-1.5">
                                <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-dq-muted"><DqIcon name="search" :size="16" /></span>
                                <input v-model="pickerQuery" type="search" :placeholder="t('badges.addGame')"
                                    class="dq-input pl-9" @focus="pickerOpen = true" @input="pickerOpen = true" />
                            </div>
                            <div v-if="pickerOpen && pickerResults.length > 0"
                                class="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-dq-border bg-dq-bg p-1 shadow-2xl">
                                <div v-if="!pickerQuery" class="px-2 py-1 text-xs font-semibold text-dq-muted">{{ t('badges.favorites') }}</div>
                                <button v-for="g in pickerResults" :key="g.id"
                                    class="flex w-full items-center gap-2.5 rounded px-2 py-1.5 text-left text-sm hover:bg-dq-hover"
                                    @click="addMarathonGame(g)">
                                    <span class="h-7 w-7 shrink-0 overflow-hidden rounded" :style="{ background: gameGradient(g) }">
                                        <img v-if="gameIconUrl(g)" :src="gameIconUrl(g)!" alt="" class="h-full w-full object-cover" @error="hideImg" />
                                    </span>
                                    <span class="truncate text-dq-text">{{ g.name }}</span>
                                </button>
                            </div>
                        </div>

                        <div v-if="marathonGames.length > 0" class="space-y-1">
                            <div v-for="g in marathonGames" :key="g.id"
                                class="flex items-center gap-2.5 rounded bg-dq-bg-3/70 px-2.5 py-2">
                                <span class="h-8 w-8 shrink-0 overflow-hidden rounded" :style="{ background: gameGradient(g) }">
                                    <img v-if="gameIconUrl(g)" :src="gameIconUrl(g)!" alt="" class="h-full w-full object-cover" @error="hideImg" />
                                </span>
                                <div class="min-w-0 flex-1">
                                    <div class="truncate text-sm text-dq-strong">{{ g.name }}</div>
                                    <div class="text-xs text-dq-muted">
                                        <template v-if="sessions.sessions.value[g.id]">
                                            <span class="text-dq-green">{{ t('badges.running', { t: formatDuration(sessions.sessions.value[g.id].elapsed) }) }}</span>
                                            <span v-if="sessions.sessions.value[g.id].restarts"> · {{ t('badges.restarts', { n: sessions.sessions.value[g.id].restarts }) }}</span>
                                        </template>
                                        <template v-else>{{ t('badges.total', { t: formatHours(stats[g.id]?.seconds ?? 0) }) }}</template>
                                    </div>
                                </div>
                                <button v-if="!sessions.isRunning(g.id)" class="rounded p-1.5 text-dq-muted hover:bg-dq-hover hover:text-dq-text"
                                    :title="t('badges.remove')" @click="removeMarathonGame(g.id)">
                                    <DqIcon name="x" :size="15" />
                                </button>
                            </div>
                        </div>
                        <p v-else class="rounded border border-dashed border-dq-border py-4 text-center text-sm text-dq-muted">
                            {{ t('badges.noGames') }}
                        </p>

                        <div class="flex items-center gap-3">
                            <label class="flex items-center gap-2 text-sm text-dq-muted">
                                {{ t('badges.autoStop') }}
                                <input v-model.number="marathonHours" type="number" min="0" class="dq-input h-8 w-20"
                                    :disabled="marathonRunning" />
                                {{ t('badges.hoursAfter') }}
                            </label>
                            <span class="text-xs text-dq-faint">{{ t('badges.zeroForever') }}</span>
                        </div>

                        <button class="w-full" :class="marathonRunning ? 'dq-btn-danger' : 'dq-btn-success'"
                            :disabled="!marathonRunning && (marathonGames.length === 0 || !inApp)" @click="toggleMarathon">
                            {{ marathonRunning ? t('badges.stopMarathon', { n: marathonSessions.length }) : t('badges.startMarathon') }}
                        </button>
                        <p class="text-xs text-dq-faint">{{ t('badges.marathonNote') }}</p>
                    </div>
                </section>
            </div>
        </div>
    </div>
</template>
