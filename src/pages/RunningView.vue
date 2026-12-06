<script setup lang="ts">
import { useGameDB } from '@/composables/fetch-gamelist';
import { useSessions } from '@/composables/sessions';
import { Pages, useGlobalState } from '@/composables/app-state';
import { formatDuration, gameGradient, gameIconUrl } from '@/services/games';
import { t, type MessageKey } from '@/i18n';
import DqIcon from '@/components/DqIcon.vue';
import PageHeader from '@/components/PageHeader.vue';

const { gameById } = useGameDB();
const sessions = useSessions();
const { sessionList } = sessions;
const { setPage } = useGlobalState();

const hideImg = (e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden');

const modeStyle: Record<string, { label: MessageKey; cls: string }> = {
    quest: { label: 'mode.quest', cls: 'bg-dq-blurple' },
    batch: { label: 'mode.batch', cls: 'bg-[#eb459e]' },
    marathon: { label: 'mode.marathon', cls: 'bg-dq-green' },
};
</script>

<template>
    <div class="flex min-h-full flex-col">
        <PageHeader icon="activity" :title="t('nav.running')">
            <span class="text-sm text-dq-muted">{{ t('running.subtitle') }}</span>
            <template #right>
                <button v-if="sessionList.length > 0" class="dq-btn-danger h-7 px-3 text-sm" @click="sessions.stopAll()">
                    {{ t('running.stopAll') }}
                </button>
            </template>
        </PageHeader>

        <div class="mx-auto w-full max-w-[1000px] px-6 py-5">
            <div v-if="sessionList.length === 0"
                class="mt-6 flex flex-col items-center rounded-lg border border-dashed border-dq-border py-16 text-center">
                <DqIcon name="gamepad" :size="40" class="text-dq-faint" />
                <p class="mt-3 font-semibold text-dq-text">{{ t('running.empty') }}</p>
                <button class="dq-btn-primary mt-4" @click="setPage(Pages.QUESTS)">{{ t('running.goQuests') }}</button>
            </div>

            <div v-else class="space-y-2">
                <div v-for="s in sessionList" :key="s.gameId" class="flex items-center gap-4 rounded-lg bg-dq-bg-2 px-4 py-3">
                    <span class="h-12 w-12 shrink-0 overflow-hidden rounded-lg"
                        :style="{ background: gameById.get(s.gameId) ? gameGradient(gameById.get(s.gameId)!) : '#383a40' }">
                        <img v-if="gameById.get(s.gameId) && gameIconUrl(gameById.get(s.gameId)!)"
                            :src="gameIconUrl(gameById.get(s.gameId)!)!" alt="" class="h-full w-full object-cover" @error="hideImg" />
                    </span>
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-2">
                            <span class="truncate font-semibold text-dq-strong">{{ s.name }}</span>
                            <span class="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold text-white" :class="modeStyle[s.mode].cls">
                                {{ t(modeStyle[s.mode].label) }}
                            </span>
                        </div>
                        <div class="mt-0.5 truncate font-mono text-xs text-dq-muted">
                            {{ s.filename }} · pid {{ s.pid || '?' }}<span v-if="s.restarts"> · {{ t('running.restarts', { n: s.restarts }) }}</span>
                        </div>
                        <div v-if="s.target" class="mt-1.5 h-1 overflow-hidden rounded-full bg-dq-elev">
                            <div class="h-full bg-dq-green transition-[width] duration-1000 ease-linear"
                                :style="{ width: Math.min(100, s.elapsed / s.target * 100) + '%' }" />
                        </div>
                    </div>
                    <div class="text-right tabular-nums">
                        <div class="text-lg font-bold text-dq-strong">{{ formatDuration(s.elapsed) }}</div>
                        <div class="text-xs text-dq-muted">{{ s.target ? `/ ${formatDuration(s.target)}` : t('card.unlimited') }}</div>
                    </div>
                    <button class="rounded p-2 text-dq-muted hover:bg-dq-hover hover:text-dq-red" :title="t('running.stop')"
                        :disabled="sessions.isBusy(s.gameId)" @click="sessions.stop(s.gameId, 'user')">
                        <DqIcon name="stop" :size="18" />
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>
