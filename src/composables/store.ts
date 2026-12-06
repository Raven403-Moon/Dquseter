import { createGlobalState, useStorage } from '@vueuse/core';
import { computed } from 'vue';
import type { GameStat } from '@/types/types';

export type RunnerWindowMode = 'visible' | 'minimized' | 'hidden';
export type Language = 'ko' | 'en';
export type ThemeMode = 'dark' | 'light' | 'system';

export interface DquseterSettings {
    /** Default minutes for a single "퀘스트 시작" run (Discord quests are usually 15 min). */
    questMinutes: number;
    /** Stop the quest automatically when the timer reaches questMinutes. */
    autoStopQuest: boolean;
    /** Minutes a game must run to count toward the Game Variety badge. */
    varietyMinMinutes: number;
    /** How many games the variety batch runs at the same time. */
    batchConcurrency: number;
    /** Goal for the variety batch (unique games). */
    varietyGoal: number;
    /** Goal for the Game Time badge, in hours. */
    gameTimeGoalHours: number;
    /** How dummy game windows are shown: normal window, minimized, or background (tray only). */
    runnerWindow: RunnerWindowMode;
    /** First-launch setup was completed. */
    onboarded: boolean;
    /** UI language. */
    language: Language;
    /** Color theme. */
    theme: ThemeMode;
    /** Prevent the PC from sleeping during batch / marathon. */
    keepAwake: boolean;
    /** Hide adult-themed games from the list and the batch. */
    hideAdult: boolean;
    /** Only show games that have an executable for this OS. */
    onlyLaunchable: boolean;
}

const DEFAULT_SETTINGS: DquseterSettings = {
    questMinutes: 15,
    autoStopQuest: true,
    varietyMinMinutes: 5,
    batchConcurrency: 3,
    varietyGoal: 100,
    gameTimeGoalHours: 5000,
    runnerWindow: 'hidden',
    onboarded: false,
    language: typeof navigator !== 'undefined' && !navigator.language.toLowerCase().startsWith('ko') ? 'en' : 'ko',
    theme: 'dark',
    keepAwake: true,
    hideAdult: true,
    onlyLaunchable: true,
};

export const useStore = createGlobalState(() => {
    const settings = useStorage<DquseterSettings>('dquseter.settings', { ...DEFAULT_SETTINGS }, localStorage, {
        mergeDefaults: true,
    });
    const stats = useStorage<Record<string, GameStat>>('dquseter.stats', {}, localStorage);
    const favorites = useStorage<string[]>('dquseter.favorites', [], localStorage);
    const recent = useStorage<string[]>('dquseter.recent', [], localStorage);
    const marathonGameIds = useStorage<string[]>('dquseter.marathon', [], localStorage);
    /** Executable (full Discord name) the user picked per game id. */
    const exeChoice = useStorage<Record<string, string>>('dquseter.exeChoice', {}, localStorage);

    const favoriteSet = computed(() => new Set(favorites.value));

    function toggleFavorite(id: string) {
        if (favoriteSet.value.has(id)) {
            favorites.value = favorites.value.filter(f => f !== id);
        } else {
            favorites.value = [id, ...favorites.value];
        }
    }

    function touchRecent(id: string) {
        recent.value = [id, ...recent.value.filter(r => r !== id)].slice(0, 40);
    }

    function ensureStat(id: string, name: string): GameStat {
        let stat = stats.value[id];
        if (!stat) {
            stat = { name, seconds: 0, lastPlayed: Date.now(), counted: false, questsCompleted: 0 };
            stats.value[id] = stat;
        }
        return stat;
    }

    /** Adds played time to a game and updates its Game Variety status. */
    function addPlayTime(id: string, name: string, seconds: number) {
        const stat = ensureStat(id, name);
        stat.seconds += seconds;
        stat.lastPlayed = Date.now();
        if (!stat.counted && stat.seconds >= settings.value.varietyMinMinutes * 60) {
            stat.counted = true;
        }
    }

    function markQuestCompleted(id: string, name: string) {
        ensureStat(id, name).questsCompleted += 1;
    }

    const countedGames = computed(() => Object.values(stats.value).filter(s => s.counted).length);
    const totalSeconds = computed(() => Object.values(stats.value).reduce((sum, s) => sum + s.seconds, 0));

    function resetStats() {
        stats.value = {};
    }

    function resetSettings() {
        settings.value = { ...DEFAULT_SETTINGS, onboarded: true };
    }

    return {
        settings,
        stats,
        favorites,
        exeChoice,
        favoriteSet,
        recent,
        marathonGameIds,
        toggleFavorite,
        touchRecent,
        addPlayTime,
        markQuestCompleted,
        countedGames,
        totalSeconds,
        resetStats,
        resetSettings,
    };
});
