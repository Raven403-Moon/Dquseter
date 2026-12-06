import { createGlobalState } from '@vueuse/core';
import { computed, reactive, ref, watch } from 'vue';
import type { Game, GameSession, SessionMode } from '@/types/types';
import { isAdult, isGameRunning, isLaunchable, launchGame, setKeepAwake, stopAllGames, stopGame } from '@/services/games';
import { useStore } from './store';
import { useGlobalState } from './app-state';
import { useGameDB } from './fetch-gamelist';
import { t } from '@/i18n';

export interface Toast {
    id: number;
    kind: 'success' | 'error' | 'info';
    title: string;
    body?: string;
}

/** Extra seconds added on top of the variety threshold so Discord surely records it. */
const BATCH_GRACE_SECONDS = 30;
/** Ignore ticks longer than this (PC was asleep, app was frozen, ...). */
const MAX_TICK_SECONDS = 5;
const HEALTH_CHECK_MS = 5000;

export const useSessions = createGlobalState(() => {
    const store = useStore();
    const { addLog } = useGlobalState();
    const { gameDB } = useGameDB();

    const sessions = ref<Record<string, GameSession>>({});
    const gameRefs = new Map<string, Game>();
    const pending = reactive(new Set<string>());
    const completedQuests = reactive(new Set<string>());
    const toasts = ref<Toast[]>([]);
    let toastId = 0;

    const sessionList = computed(() => Object.values(sessions.value).sort((a, b) => a.startedAt - b.startedAt));
    const runningCount = computed(() => sessionList.value.length);

    function notify(kind: Toast['kind'], title: string, body?: string) {
        const id = ++toastId;
        toasts.value = [...toasts.value, { id, kind, title, body }].slice(-5);
        setTimeout(() => dismissToast(id), kind === 'error' ? 7000 : 4500);
    }

    function dismissToast(id: number) {
        toasts.value = toasts.value.filter(t => t.id !== id);
    }

    function isRunning(gameId: string) {
        return !!sessions.value[gameId];
    }

    function isBusy(gameId: string) {
        return pending.has(gameId);
    }

    async function start(
        game: Game,
        mode: SessionMode,
        opts: { target?: number | null; silent?: boolean } = {},
    ): Promise<boolean> {
        if (isRunning(game.id) || pending.has(game.id)) return false;
        pending.add(game.id);
        try {
            const { pid, filename } = await launchGame(game, { windowMode: store.settings.value.runnerWindow });
            sessions.value[game.id] = {
                gameId: game.id,
                name: game.name,
                pid,
                filename,
                mode,
                startedAt: Date.now(),
                elapsed: 0,
                target: opts.target ?? null,
                restarts: 0,
            };
            gameRefs.set(game.id, game);
            completedQuests.delete(game.id);
            store.touchRecent(game.id);
            addLog(`[${mode}] started: ${game.name} (pid ${pid}, ${filename})`);
            if (!opts.silent) notify('info', t('toast.running', { name: game.name }), t('toast.runningBody'));
            return true;
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            addLog('error', `launch failed: ${game.name} – ${msg}`);
            notify('error', t('toast.launchFailed', { name: game.name }), msg);
            return false;
        } finally {
            pending.delete(game.id);
        }
    }

    async function stop(gameId: string, reason?: string) {
        const session = sessions.value[gameId];
        if (!session || pending.has(gameId)) return;
        pending.add(gameId);
        try {
            await stopGame(session.pid, session.filename);
        } catch (err) {
            addLog('error', `stop failed: ${session.name} – ${String(err)}`);
        } finally {
            delete sessions.value[gameId];
            pending.delete(gameId);
            addLog(`[${session.mode}] stopped: ${session.name}${reason ? ` (${reason})` : ''}`);
        }
    }

    async function stopAll() {
        batch.running = false;
        await stopAllGames().catch(() => undefined);
        for (const id of Object.keys(sessions.value)) delete sessions.value[id];
        addLog('Stopped all games.');
    }

    async function stopMode(mode: SessionMode) {
        await Promise.all(sessionList.value.filter(s => s.mode === mode).map(s => stop(s.gameId)));
    }

    // ---------------------------------------------------------------- ticker
    let lastTick = Date.now();
    function tick() {
        const now = Date.now();
        const delta = Math.min((now - lastTick) / 1000, MAX_TICK_SECONDS);
        lastTick = now;

        for (const session of Object.values(sessions.value)) {
            if (pending.has(session.gameId)) continue;
            session.elapsed += delta;
            store.addPlayTime(session.gameId, session.name, delta);

            if (session.target !== null && session.elapsed >= session.target) {
                onTargetReached(session);
            }
        }
        fillBatch();
    }

    function onTargetReached(session: GameSession) {
        if (session.mode === 'quest') {
            if (!completedQuests.has(session.gameId)) {
                completedQuests.add(session.gameId);
                store.markQuestCompleted(session.gameId, session.name);
                notify('success', t('toast.questDone'), t('toast.questDoneBody', { name: session.name }));
            }
            if (store.settings.value.autoStopQuest) stop(session.gameId, 'quest time reached');
        } else if (session.mode === 'batch') {
            batch.completedThisRun += 1;
            stop(session.gameId, 'batch target reached');
        } else {
            notify('success', t('toast.marathonDone'), session.name);
            stop(session.gameId, 'marathon target reached');
        }
    }

    // ---------------------------------------------------------- health check
    async function healthCheck() {
        for (const session of Object.values(sessions.value)) {
            if (pending.has(session.gameId)) continue;
            let alive = true;
            try {
                alive = await isGameRunning(session.pid);
            } catch {
                continue;
            }
            if (alive || !sessions.value[session.gameId]) continue;

            if (session.mode === 'marathon') {
                // Keep marathon games alive: relaunch the runner if it was closed / crashed.
                const game = gameRefs.get(session.gameId);
                if (!game) continue;
                pending.add(session.gameId);
                try {
                    const { pid } = await launchGame(game, { windowMode: store.settings.value.runnerWindow });
                    session.pid = pid;
                    session.restarts += 1;
                    addLog('warning', `marathon relaunch: ${session.name} (#${session.restarts})`);
                } catch (err) {
                    addLog('error', `marathon relaunch failed: ${session.name} – ${String(err)}`);
                    delete sessions.value[session.gameId];
                } finally {
                    pending.delete(session.gameId);
                }
            } else {
                delete sessions.value[session.gameId];
                addLog(`window closed, session ended: ${session.name}`);
            }
        }
    }

    // ------------------------------------------------------------ variety batch
    const batch = reactive({
        running: false,
        order: 'popular' as 'popular' | 'random',
        completedThisRun: 0,
        failed: new Set<string>(),
        startedAt: 0,
    });

    const batchSessions = computed(() => sessionList.value.filter(s => s.mode === 'batch'));

    function batchCandidates(): Game[] {
        const settings = store.settings.value;
        const stats = store.stats.value;
        const list = gameDB.value.filter(
            g =>
                isLaunchable(g) &&
                !stats[g.id]?.counted &&
                !isRunning(g.id) &&
                !batch.failed.has(g.id) &&
                !(settings.hideAdult && isAdult(g)),
        );
        if (batch.order === 'random') {
            for (let i = list.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [list[i], list[j]] = [list[j], list[i]];
            }
        }
        return list;
    }

    let filling = false;
    async function fillBatch() {
        if (!batch.running || filling) return;
        const settings = store.settings.value;

        if (store.countedGames.value >= settings.varietyGoal) {
            if (batchSessions.value.length === 0) {
                batch.running = false;
                notify('success', t('toast.varietyDone'), t('toast.varietyDoneBody', { n: settings.varietyGoal }));
                addLog(`batch finished: ${store.countedGames.value} games`);
            }
            return;
        }

        const slots = Math.max(1, settings.batchConcurrency) - batchSessions.value.length;
        const remaining = settings.varietyGoal - store.countedGames.value - batchSessions.value.length;
        const toStart = Math.min(slots, remaining);
        if (toStart <= 0) return;

        filling = true;
        try {
            const candidates = batchCandidates().slice(0, toStart);
            if (candidates.length === 0 && batchSessions.value.length === 0) {
                batch.running = false;
                notify('info', t('toast.batchEnd'), t('toast.batchEndBody'));
                return;
            }
            for (const game of candidates) {
                if (!batch.running) break;
                const ok = await start(game, 'batch', {
                    target: settings.varietyMinMinutes * 60 + BATCH_GRACE_SECONDS,
                    silent: true,
                });
                if (!ok) batch.failed.add(game.id);
            }
        } finally {
            filling = false;
        }
    }

    function startBatch() {
        if (batch.running) return;
        if (gameDB.value.length === 0) {
            notify('error', t('toast.noList'), t('toast.noListBody'));
            return;
        }
        batch.running = true;
        batch.completedThisRun = 0;
        batch.failed.clear();
        batch.startedAt = Date.now();
        addLog('Variety batch started.');
        fillBatch();
    }

    async function stopBatch() {
        batch.running = false;
        await stopMode('batch');
        addLog('Variety batch stopped.');
    }

    // ------------------------------------------------------------ marathon
    const marathonSessions = computed(() => sessionList.value.filter(s => s.mode === 'marathon'));

    async function startMarathon(games: Game[], hours: number | null) {
        const target = hours && hours > 0 ? hours * 3600 : null;
        for (const game of games) {
            await start(game, 'marathon', {
                target,
                silent: true,
            });
        }
        if (games.length > 0) notify('info', t('toast.marathonStart'), t('toast.marathonStartBody', { n: games.length }));
    }

    // ------------------------------------------------------------ keep awake
    const needsKeepAwake = computed(
        () => store.settings.value.keepAwake && sessionList.value.some(s => s.mode !== 'quest'),
    );
    watch(needsKeepAwake, v => setKeepAwake(v), { immediate: true });

    setInterval(tick, 1000);
    setInterval(healthCheck, HEALTH_CHECK_MS);

    return {
        sessions,
        sessionList,
        runningCount,
        completedQuests,
        toasts,
        notify,
        dismissToast,
        isRunning,
        isBusy,
        start,
        stop,
        stopAll,
        stopMode,
        batch,
        batchSessions,
        startBatch,
        stopBatch,
        marathonSessions,
        startMarathon,
    };
});
