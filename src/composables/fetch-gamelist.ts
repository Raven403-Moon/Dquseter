import type { Game } from '@/types/types';
import { invoke } from '@tauri-apps/api/core';
import { createGlobalState } from '@vueuse/core';
import { computed, ref, shallowRef } from 'vue';
import { useGlobalState } from './app-state';
import { isTauriApp } from '@/constants/constants';
import { t } from '@/i18n';

export type GameListSource = 'mirror' | 'discord' | 'bundled' | null;

function isValidGameList(data: unknown): data is Game[] {
    return Array.isArray(data) && !!data[0] && 'name' in data[0] && 'executables' in data[0];
}

function parse(data: unknown): unknown {
    if (data instanceof ArrayBuffer) {
        data = new TextDecoder().decode(data);
    }
    if (typeof data === 'string') {
        try {
            return JSON.parse(data);
        } catch {
            return null;
        }
    }
    return data;
}

/**
 * Global detectable-game list. Order of preference:
 * GitHub mirror → Discord API → bundled `gamelist.json`.
 */
export const useGameDB = createGlobalState(() => {
    const { addLog } = useGlobalState();

    const gameDB = shallowRef<Game[]>([]);
    const source = ref<GameListSource>(null);
    const isLoading = ref(false);
    const loadingStep = ref('');
    const fetchError = ref<string | null>(null);

    const gameById = computed(() => {
        const map = new Map<string, Game>();
        for (const g of gameDB.value) map.set(g.id, g);
        return map;
    });

    async function tryInvoke(command: string): Promise<Game[] | null> {
        if (!isTauriApp()) return null;
        try {
            const data = parse(await invoke(command));
            return isValidGameList(data) ? data : null;
        } catch (err) {
            addLog('error', `${command} failed: ${String(err)}`);
            return null;
        }
    }

    async function fetchGameList() {
        if (isLoading.value) return;
        isLoading.value = true;
        fetchError.value = null;
        try {
            loadingStep.value = t('gamelist.loadingMirror');
            let list = await tryInvoke('fetch_gamelist_gh_mirror');
            if (list) {
                source.value = 'mirror';
            } else {
                loadingStep.value = t('gamelist.loadingDiscord');
                list = await tryInvoke('fetch_gamelist_from_discord');
                if (list) source.value = 'discord';
            }
            if (!list) {
                loadingStep.value = t('gamelist.loadingBundled');
                fetchError.value = isTauriApp() ? t('gamelist.fallback') : null;
                list = (await import('../assets/gamelist.json')).default as unknown as Game[];
                source.value = 'bundled';
            }
            gameDB.value = list;
            addLog(`Game list loaded (${source.value}): ${list.length} entries`);
        } finally {
            isLoading.value = false;
            loadingStep.value = '';
        }
    }

    return { gameDB, gameById, source, isLoading, loadingStep, fetchError, fetchGameList };
});
