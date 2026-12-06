<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Game } from '@/types/types';
import { useSessions } from '@/composables/sessions';
import { useStore } from '@/composables/store';
import {
    formatDuration, formatHours, gameCoverUrl, gameGradient, gameIconUrl, launchableExecutables, OS_LABELS,
    pickExecutable, themeLabel,
} from '@/services/games';
import { isTauriApp } from '@/constants/constants';
import { t, type MessageKey } from '@/i18n';
import DqIcon from './DqIcon.vue';

const props = defineProps<{ game: Game }>();

const inApp = isTauriApp();
const sessions = useSessions();
const store = useStore();

const coverFailed = ref(false);
const iconFailed = ref(false);

const cover = computed(() => (coverFailed.value ? null : gameCoverUrl(props.game)));
const icon = computed(() => (iconFailed.value ? null : gameIconUrl(props.game, 128)));
const exe = computed(() => pickExecutable(props.game));
const exeFile = computed(() => exe.value?.name.split(/\\|\//).pop() ?? '');

const exeOptions = computed(() => launchableExecutables(props.game));

function exeLabel(e: { name: string; os: string; is_launcher: boolean }) {
    const os = OS_LABELS[e.os] ?? e.os;
    return `${os} · ${e.name}${e.is_launcher ? ` (${t('card.launcher')})` : ''}`;
}

function chooseExe(name: string) {
    store.exeChoice.value = { ...store.exeChoice.value, [props.game.id]: name };
}

const session = computed(() => sessions.sessions.value[props.game.id]);
const running = computed(() => !!session.value);
const busy = computed(() => sessions.isBusy(props.game.id));
const completed = computed(() => sessions.completedQuests.has(props.game.id));
const stat = computed(() => store.stats.value[props.game.id]);
const isFavorite = computed(() => store.favoriteSet.value.has(props.game.id));

const questSeconds = computed(() => store.settings.value.questMinutes * 60);
const progress = computed(() => {
    if (!session.value) return 0;
    const target = session.value.target ?? questSeconds.value;
    return Math.min(100, (session.value.elapsed / target) * 100);
});

const genre = computed(() => {
    const th = props.game.themes?.[0];
    return th ? themeLabel(th) : null;
});

const modeKey: Record<string, MessageKey> = { quest: 'mode.quest', batch: 'mode.batch', marathon: 'mode.marathon' };

function onPrimary() {
    if (busy.value) return;
    if (running.value) {
        sessions.stop(props.game.id, 'user');
    } else {
        sessions.start(props.game, 'quest', { target: questSeconds.value });
    }
}
</script>

<template>
    <article class="group relative flex flex-col overflow-hidden rounded-lg border bg-dq-card transition-colors duration-150"
        :class="running ? 'border-dq-green/70' : 'border-dq-border/40 hover:border-dq-border'">
        <!-- Cover -->
        <div class="relative h-32 overflow-hidden">
            <img v-if="cover" :src="cover" alt="" loading="lazy" decoding="async"
                class="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                @error="coverFailed = true" />
            <div v-else class="absolute inset-0" :style="{ background: gameGradient(game) }" />
            <div class="absolute inset-0 bg-gradient-to-b from-black/0 via-black/15 to-black/75" />

            <button
                class="absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full bg-black/45 backdrop-blur-sm transition-colors hover:bg-black/70"
                :class="isFavorite ? 'text-dq-yellow' : 'text-white/80'"
                :title="isFavorite ? t('card.unfavorite') : t('card.favorite')" @click.stop="store.toggleFavorite(game.id)">
                <DqIcon name="star" :size="16" :filled="isFavorite" />
            </button>

            <span v-if="running"
                class="absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                <span class="h-2 w-2 animate-pulse rounded-full bg-dq-green" />
                {{ t('card.inProgress', { mode: t(modeKey[session!.mode]) }) }}
            </span>

            <h3 class="absolute bottom-2 left-3 right-3 truncate text-lg font-extrabold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]"
                :title="game.name">
                {{ game.name }}
            </h3>
        </div>

        <!-- Meta row -->
        <div class="flex items-center justify-between gap-2 px-3 pt-2 text-[13px]">
            <span class="flex min-w-0 items-center gap-1 text-dq-muted">
                <span v-if="exe" class="grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full bg-dq-green text-white">
                    <DqIcon name="check" :size="10" />
                </span>
                <span class="truncate">{{ exe ? t('card.detectable') : t('card.notDetectable') }}{{ genre ? ` · ${genre}` : '' }}</span>
            </span>
            <span v-if="stat && stat.seconds > 0" class="shrink-0 text-dq-muted">{{ formatHours(stat.seconds) }}</span>
        </div>

        <!-- Quest body -->
        <div class="flex flex-1 gap-3 bg-gradient-to-b from-transparent to-[#5865f2]/[0.07] px-3 pb-3 pt-3">
            <div class="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg ring-1 ring-black/10"
                :style="icon ? undefined : { background: gameGradient(game) }">
                <img v-if="icon" :src="icon" alt="" loading="lazy" class="h-full w-full object-cover"
                    @error="iconFailed = true" />
                <span v-else class="grid h-full w-full place-items-center text-2xl font-black text-white/90">
                    {{ game.name.charAt(0) }}
                </span>
            </div>
            <div class="min-w-0 flex-1">
                <div class="truncate text-xs font-bold uppercase tracking-wide text-dq-quest">{{ t('card.questOf', { name: game.name }) }}</div>
                <div class="mt-0.5 flex items-center gap-2">
                    <span class="flex items-center gap-1 text-[17px] font-bold text-dq-strong">
                        <DqIcon name="clock" :size="16" />
                        {{ t('card.playMinutes', { n: store.settings.value.questMinutes }) }}
                    </span>
                    <span v-if="stat?.counted" :title="t('card.countedTitle')"
                        class="flex items-center gap-0.5 rounded bg-dq-blurple/20 px-1.5 py-0.5 text-[11px] font-bold text-dq-quest">
                        <DqIcon name="layers" :size="11" />{{ t('card.counted') }}</span>
                </div>
                <select v-if="exeOptions.length > 1" :value="exe?.name" :disabled="running || busy"
                    :title="t('card.pickExe')"
                    class="mt-1 w-full truncate rounded bg-dq-bg-3 px-1.5 py-1 text-[12px] text-dq-text outline-none focus-visible:ring-2 focus-visible:ring-dq-blurple disabled:opacity-60"
                    @change="chooseExe(($event.target as HTMLSelectElement).value)">
                    <option v-for="e in exeOptions" :key="e.name" :value="e.name">{{ exeLabel(e) }}</option>
                </select>
                <p v-else class="mt-0.5 truncate text-[13px]" :class="exe ? 'text-dq-muted' : 'text-dq-yellow'"
                    :title="exe ? exe.name : t('card.noExeHint')">
                    {{ exe ? t('card.runHint', { exe: exeFile }) : t('card.noExe') }}
                </p>
            </div>
        </div>

        <!-- Progress -->
        <div v-if="running" class="px-3 pb-2">
            <div class="mb-1 flex justify-between text-xs">
                <span class="font-semibold text-dq-green">{{ formatDuration(session!.elapsed) }}</span>
                <span class="text-dq-muted">{{ session!.target ? formatDuration(session!.target) : t('card.unlimited') }}</span>
            </div>
            <div class="h-1.5 overflow-hidden rounded-full bg-dq-elev">
                <div class="h-full rounded-full bg-dq-green transition-[width] duration-1000 ease-linear"
                    :style="{ width: (session!.target ? progress : 100) + '%' }" />
            </div>
        </div>

        <!-- Actions (favorite is the star on the cover) -->
        <div class="px-3 pb-3 [&>button]:w-full">
            <button v-if="running" class="dq-btn-danger" :disabled="busy" @click="onPrimary">
                <DqIcon name="stop" :size="16" /> {{ t('card.stop') }}
            </button>
            <button v-else-if="completed" class="dq-btn-success" :disabled="busy" @click="onPrimary">
                <DqIcon name="check" :size="16" /> {{ t('card.again') }}
            </button>
            <button v-else class="dq-btn-primary" :disabled="busy || !exe || !inApp"
                :title="!inApp ? t('card.needApp') : !exe ? t('card.noExeHint') : undefined" @click="onPrimary">
                <DqIcon name="gamepad" :size="18" />
                {{ busy ? t('card.starting') : !exe ? t('card.cantDetect') : t('card.start') }}
            </button>
        </div>
    </article>
</template>
