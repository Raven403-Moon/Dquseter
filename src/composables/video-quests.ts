import { createGlobalState, useStorage } from '@vueuse/core';
import { computed, reactive, shallowRef, watch } from 'vue';
import { ApiError, fetchVideoQuests, sendVideoProgress, type VideoQuest } from '@/services/quest-api';
import { useGlobalState } from './app-state';
import { t } from '@/i18n';

/**
 * Advanced feature: progresses accepted video quests through Discord's API with
 * the user's token. Pacing mirrors what the Discord client allows: the reported
 * timestamp may only run ~10 s ahead of real time since enrollment, so a 15 min
 * video still takes about 15 min. Rewards are claimed manually in Discord.
 */
const STEP_SECONDS = 7;
const MAX_AHEAD_SECONDS = 10;
const TICK_MS = 1000;

export type QuestRunState = 'idle' | 'running' | 'done' | 'error' | 'waiting';

export const useVideoQuests = createGlobalState(() => {
    const { addLog } = useGlobalState();

    const prefs = useStorage('dquseter.advanced', { proxy: '', rememberToken: false }, localStorage, {
        mergeDefaults: true,
    });
    const savedToken = useStorage<string>('dquseter.token', '', localStorage);
    const token = shallowRef(prefs.value.rememberToken ? savedToken.value : '');

    // Only persist the token while "remember" is on; wipe it when turned off.
    watch([token, () => prefs.value.rememberToken], ([tok, remember]) => {
        savedToken.value = remember ? tok : '';
    });

    const quests = shallowRef<VideoQuest[]>([]);
    const loading = shallowRef(false);
    const lastError = shallowRef<string | null>(null);
    const runState = reactive<Record<string, QuestRunState>>({});
    const runError = reactive<Record<string, string>>({});
    const running = shallowRef(false);
    let stopRequested = false;

    const auth = () => ({ token: token.value.trim(), proxy: prefs.value.proxy });
    const hasToken = computed(() => token.value.trim().length > 0);

    const pendingQuests = computed(() => quests.value.filter(q => q.enrolledAt && !q.completedAt));

    function describe(err: unknown) {
        if (err instanceof ApiError && err.status === 401) return t('adv.err.401');
        if (err instanceof ApiError && err.status === 403) return t('adv.err.403');
        return err instanceof Error ? err.message : String(err);
    }

    async function load() {
        if (!hasToken.value || loading.value) return;
        loading.value = true;
        lastError.value = null;
        try {
            quests.value = await fetchVideoQuests(auth());
            addLog(`[video] loaded ${quests.value.length} video quest(s)`);
        } catch (err) {
            lastError.value = describe(err);
            addLog('error', `[video] load failed: ${err instanceof Error ? err.message : String(err)}`);
        } finally {
            loading.value = false;
        }
    }

    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

    function update(q: VideoQuest, patch: Partial<VideoQuest>) {
        quests.value = quests.value.map(x => (x.id === q.id ? { ...x, ...patch } : x));
    }

    async function progressOne(q: VideoQuest) {
        if (!q.enrolledAt) return;
        const enrolledAt = Date.parse(q.enrolledAt);
        let done = q.done;
        let completed = false;
        runState[q.id] = 'running';
        delete runError[q.id];
        addLog(`[video] start: ${q.name} (${Math.floor(done)}/${q.target}s)`);

        while (!stopRequested && done < q.target) {
            const maxAllowed = Math.floor((Date.now() - enrolledAt) / 1000) + MAX_AHEAD_SECONDS;
            if (maxAllowed - done >= STEP_SECONDS) {
                const next = Math.min(q.target, done + STEP_SECONDS);
                try {
                    completed = await sendVideoProgress(auth(), q.id, Math.min(q.target, next + Math.random()));
                    done = next;
                    update(q, { done });
                    runState[q.id] = 'running';
                } catch (err) {
                    if (err instanceof ApiError && err.status === 429) {
                        runState[q.id] = 'waiting';
                        await sleep(((err.retryAfter ?? 5) + 1) * 1000);
                        continue;
                    }
                    runState[q.id] = 'error';
                    runError[q.id] = describe(err);
                    addLog('error', `[video] ${q.name}: ${err instanceof Error ? err.message : String(err)}`);
                    return;
                }
            }
            await sleep(TICK_MS);
        }

        if (stopRequested) {
            runState[q.id] = 'idle';
            return;
        }
        try {
            if (!completed) completed = await sendVideoProgress(auth(), q.id, q.target);
        } catch {
            /* the final ping is best-effort; the quest list refresh shows the truth */
        }
        runState[q.id] = completed ? 'done' : 'error';
        if (completed) update(q, { completedAt: new Date().toISOString(), done: q.target });
        else runError[q.id] = t('adv.err.notCompleted');
        addLog(`[video] ${completed ? 'completed' : 'not completed'}: ${q.name}`);
    }

    /** Progresses the given quests one after another. */
    async function run(ids?: string[]) {
        if (running.value || !hasToken.value) return;
        running.value = true;
        stopRequested = false;
        try {
            const targets = pendingQuests.value.filter(q => !ids || ids.includes(q.id));
            for (const q of targets) {
                if (stopRequested) break;
                await progressOne(q);
            }
        } finally {
            running.value = false;
            stopRequested = false;
        }
    }

    function stop() {
        stopRequested = true;
    }

    function forgetToken() {
        token.value = '';
        savedToken.value = '';
        quests.value = [];
    }

    return {
        prefs, token, hasToken, quests, pendingQuests, loading, lastError,
        runState, runError, running, load, run, stop, forgetToken,
    };
});
