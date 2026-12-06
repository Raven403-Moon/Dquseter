<script setup lang="ts">
import { ref } from 'vue';
import { useVideoQuests } from '@/composables/video-quests';
import { formatDuration } from '@/services/games';
import { isTauriApp } from '@/constants/constants';
import { t } from '@/i18n';
import type { VideoQuest } from '@/services/quest-api';
import DqIcon from '@/components/DqIcon.vue';
import PageHeader from '@/components/PageHeader.vue';

const vq = useVideoQuests();
const { prefs, token, quests, pendingQuests, loading, lastError, runState, runError, running } = vq;
const inApp = isTauriApp();
const showToken = ref(false);

function percent(q: VideoQuest) {
    return q.target > 0 ? Math.min(100, (q.done / q.target) * 100) : 0;
}

function statusText(q: VideoQuest) {
    if (q.claimedAt) return t('adv.claimed');
    if (q.completedAt) return t('adv.claimManually');
    if (!q.enrolledAt) return t('adv.notEnrolled');
    const st = runState[q.id];
    if (st === 'running') return `${t('adv.state.running')} · ${t('adv.remaining', { time: formatDuration(q.target - q.done) })}`;
    if (st === 'waiting') return t('adv.state.waiting');
    if (st === 'error') return `${t('adv.state.error')}: ${runError[q.id] ?? ''}`;
    return `${formatDuration(q.done)} / ${formatDuration(q.target)}`;
}

function statusClass(q: VideoQuest) {
    if (q.completedAt) return 'text-dq-green';
    if (!q.enrolledAt) return 'text-dq-yellow';
    if (runState[q.id] === 'error') return 'text-dq-red';
    return 'text-dq-muted';
}
</script>

<template>
    <div class="flex min-h-full flex-col">
        <PageHeader icon="video" :title="t('adv.title')">
            <span class="text-sm text-dq-muted">{{ t('adv.subtitle') }}</span>
        </PageHeader>

        <div class="mx-auto w-full max-w-[900px] space-y-5 px-6 py-5">
            <!-- Warning -->
            <section class="rounded-lg border border-dq-red/40 bg-dq-red/10 px-5 py-4">
                <div class="flex items-center gap-2 font-semibold text-dq-strong">
                    <DqIcon name="info" :size="18" class="text-dq-red" /> {{ t('adv.warnTitle') }}
                </div>
                <p class="mt-1 text-[13px] leading-relaxed text-dq-text">{{ t('adv.warn') }}</p>
            </section>

            <!-- Credentials -->
            <section class="divide-y divide-dq-border/50 rounded-lg bg-dq-bg-2">
                <div class="px-5 py-4">
                    <label class="font-semibold text-dq-strong" for="dq-token">{{ t('adv.token') }}</label>
                    <div class="mb-2 text-[13px] text-dq-muted">{{ t('adv.tokenDesc') }}</div>
                    <div class="flex gap-2">
                        <input id="dq-token" v-model="token" :type="showToken ? 'text' : 'password'"
                            autocomplete="off" spellcheck="false" :placeholder="t('adv.tokenPlaceholder')"
                            class="dq-input min-w-0 flex-1 font-mono" />
                        <button class="dq-btn-secondary" @click="showToken = !showToken">
                            {{ showToken ? t('adv.hide') : t('adv.show') }}
                        </button>
                        <button class="dq-btn-secondary" :disabled="!token" @click="vq.forgetToken()">
                            <DqIcon name="trash" :size="16" /> {{ t('adv.forget') }}
                        </button>
                    </div>
                </div>
                <label class="flex cursor-pointer items-center justify-between gap-4 px-5 py-4">
                    <div>
                        <div class="font-semibold text-dq-strong">{{ t('adv.remember') }}</div>
                        <div class="text-[13px] text-dq-muted">{{ t('adv.rememberDesc') }}</div>
                    </div>
                    <span class="relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors"
                        :class="prefs.rememberToken ? 'bg-dq-green' : 'bg-dq-secondary'">
                        <input v-model="prefs.rememberToken" type="checkbox" class="sr-only" />
                        <span class="absolute h-[18px] w-[18px] rounded-full bg-white shadow transition-transform"
                            :class="prefs.rememberToken ? 'translate-x-[19px]' : 'translate-x-[3px]'" />
                    </span>
                </label>
                <div class="px-5 py-4">
                    <label class="font-semibold text-dq-strong" for="dq-proxy">{{ t('adv.proxy') }}</label>
                    <div class="mb-2 text-[13px] text-dq-muted">{{ t('adv.proxyDesc') }}</div>
                    <input id="dq-proxy" v-model="prefs.proxy" type="text" autocomplete="off" spellcheck="false"
                        placeholder="http://host:port" class="dq-input w-full font-mono" />
                </div>
            </section>

            <!-- Quests -->
            <section class="rounded-lg bg-dq-bg-2">
                <div class="flex flex-wrap items-center gap-2 px-5 py-4">
                    <button class="dq-btn-secondary" :disabled="!inApp || !vq.hasToken.value || loading || running"
                        @click="vq.load()">
                        <DqIcon name="refresh" :size="16" /> {{ loading ? t('adv.loading') : t('adv.load') }}
                    </button>
                    <button v-if="!running" class="dq-btn-primary" :disabled="pendingQuests.length === 0"
                        @click="vq.run()">
                        <DqIcon name="play" :size="16" /> {{ t('adv.runAll') }}
                    </button>
                    <button v-else class="dq-btn-danger" @click="vq.stop()">
                        <DqIcon name="stop" :size="16" /> {{ t('adv.stop') }}
                    </button>
                    <p class="basis-full text-[13px] text-dq-muted">{{ t('adv.howto') }}</p>
                    <p v-if="!inApp" class="basis-full text-[13px] text-dq-yellow">{{ t('error.notApp') }}</p>
                    <p v-if="lastError" class="basis-full text-[13px] text-dq-red">{{ lastError }}</p>
                </div>

                <div v-if="quests.length === 0 && !loading" class="border-t border-dq-border/50 px-5 py-6 text-center text-sm text-dq-faint">
                    {{ t('adv.empty') }}
                </div>
                <ul v-else class="divide-y divide-dq-border/50 border-t border-dq-border/50">
                    <li v-for="q in quests" :key="q.id" class="flex items-center gap-4 px-5 py-3">
                        <div class="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-dq-blurple/20 text-dq-quest">
                            <DqIcon name="video" :size="20" />
                        </div>
                        <div class="min-w-0 flex-1">
                            <div class="truncate font-semibold text-dq-strong" :title="q.name">{{ q.name }}</div>
                            <div class="truncate text-[13px]" :class="statusClass(q)">{{ statusText(q) }}</div>
                            <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-dq-elev">
                                <div class="h-full rounded-full transition-[width] duration-700"
                                    :class="q.completedAt ? 'bg-dq-green' : 'bg-dq-blurple'"
                                    :style="{ width: (q.completedAt ? 100 : percent(q)) + '%' }" />
                            </div>
                        </div>
                        <button v-if="q.enrolledAt && !q.completedAt" class="dq-btn-secondary shrink-0"
                            :disabled="running" @click="vq.run([q.id])">
                            <DqIcon name="play" :size="16" /> {{ t('adv.run') }}
                        </button>
                    </li>
                </ul>
            </section>
        </div>
    </div>
</template>
