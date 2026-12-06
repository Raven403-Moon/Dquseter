import { invoke } from '@tauri-apps/api/core';
import { getCurrentOS, EXECUTABLE_OS, isTauriApp } from '@/constants/constants';
import type { Game, GameExecutable, LaunchTarget } from '@/types/types';
import { t } from '@/i18n';
import { useStore } from '@/composables/store';

const ILLEGAL_PATH_CHARS = ['>', '<', ':', '"', '|', '?', '*'];

/**
 * Executable names come from a remote list, so only accept plain relative paths:
 * no illegal chars (incl. ':' drive letters), no absolute/UNC paths, no '.'/'..' segments.
 */
function isValidPath(name: string) {
    if (ILLEGAL_PATH_CHARS.some(char => name.includes(char))) return false;
    if (/^[\\/]/.test(name)) return false;
    return name.split(/\\|\//).filter(Boolean).every(seg => seg !== '.' && seg !== '..');
}

const currentOS = getCurrentOS();
const sep = currentOS === EXECUTABLE_OS.WINDOWS ? '\\' : '/';

/** All executables Dquseter can create for a game, current OS first, launchers last. */
export function launchableExecutables(game: Game): GameExecutable[] {
    const valid = (game.executables ?? []).filter(e => e?.name && isValidPath(e.name));
    const rank = (e: GameExecutable) => (e.os === currentOS ? 0 : 2) + (e.is_launcher ? 1 : 0);
    return [...valid].sort((a, b) => rank(a) - rank(b));
}

export const OS_LABELS: Record<string, string> = { win32: 'Windows', darwin: 'macOS', linux: 'Linux' };

/**
 * Picks the executable Dquseter should impersonate for a game.
 * Uses the user's choice if set; otherwise prefers a non-launcher executable
 * for the current OS and falls back to any valid executable.
 */
export function pickExecutable(game: Game): GameExecutable | null {
    const valid = (game.executables ?? []).filter(e => e?.name && isValidPath(e.name));
    const chosen = useStore().exeChoice.value[game.id];
    if (chosen) {
        const match = valid.find(e => e.name === chosen);
        if (match) return match;
    }
    const forOS = valid.filter(e => e.os === currentOS);
    const pool = forOS.length > 0 ? forOS : valid;
    return pool.find(e => !e.is_launcher) ?? pool[0] ?? null;
}

/** True when the game has an executable Dquseter can launch on this OS. */
export function isLaunchable(game: Game): boolean {
    return (game.executables ?? []).some(
        e => e?.name && e.os === currentOS && !e.is_launcher && isValidPath(e.name),
    );
}

export function toLaunchTarget(exe: GameExecutable): LaunchTarget {
    const sections = exe.name.split(/\\|\//).filter(Boolean);
    const filename = sections[sections.length - 1] ?? exe.name;
    return {
        path: sections.slice(0, -1).join(sep),
        filename,
        segments: sections.length,
        raw: exe.name,
    };
}

export interface LaunchResult {
    pid: number;
    filename: string;
    /** True when Discord is told about the game over RPC instead of by exe name. */
    rpc: boolean;
}

/**
 * Dummy used for games Discord registers without executables (it detects them
 * through Steam/Xbox/Epic). Discord can't match these by process name, so the
 * dummy announces itself over local RPC with the game's application id instead.
 */
function rpcLaunchTarget(game: Game): LaunchTarget {
    const base = game.name.replace(/[^A-Za-z0-9]+/g, '').slice(0, 40) || 'game';
    const filename = `${base}.exe`;
    return { path: '', filename, segments: 1, raw: filename };
}

/** Creates (or refreshes) the dummy executable and launches it. */
export type WindowMode = 'visible' | 'minimized' | 'hidden';

export async function launchGame(game: Game, opts: { windowMode?: WindowMode } = {}): Promise<LaunchResult> {
    if (!isTauriApp()) {
        throw new Error(t('error.notApp'));
    }
    const exe = pickExecutable(game);
    const useRpc = !exe;
    const target = exe ? toLaunchTarget(exe) : rpcLaunchTarget(game);
    const appId = String(game.id);

    try {
        await invoke('create_fake_game', {
            path: target.path,
            executable_name: target.filename,
            path_len: target.segments,
            app_id: appId,
            display_name: game.name,
        });
    } catch (err) {
        // The file may already exist and be locked by a previous run; try launching anyway.
        console.warn('create_fake_game failed, trying to launch existing file', err);
    }

    const pid = await invoke<number>('run_background_process', {
        name: game.name,
        path: target.path,
        executable_name: target.filename,
        path_len: target.segments,
        app_id: appId,
        window_mode: opts.windowMode ?? 'visible',
    });

    if (useRpc) {
        try {
            await invoke('rpc_attach', { app_id: appId, pid });
        } catch (err) {
            await invoke('stop_game_pid', { pid }).catch(() => undefined);
            throw new Error(t('error.rpcFailed', { msg: err instanceof Error ? err.message : String(err) }));
        }
    }

    return { pid, filename: target.filename, rpc: useRpc };
}

export async function stopGame(pid: number, filename: string) {
    if (pid > 0) {
        await invoke('stop_game_pid', { pid });
    } else {
        // PID unknown (macOS app bundles) – fall back to stopping by name.
        await invoke('stop_process', { exec_name: filename });
    }
}

export async function isGameRunning(pid: number): Promise<boolean> {
    if (pid <= 0 || !isTauriApp()) return true;
    return invoke<boolean>('is_game_pid_running', { pid });
}

export async function stopAllGames() {
    if (!isTauriApp()) return;
    await invoke('stop_all_games');
}

export async function setKeepAwake(enabled: boolean) {
    if (!isTauriApp()) return;
    try {
        await invoke('set_keep_awake', { enabled });
    } catch (err) {
        console.warn('set_keep_awake failed', err);
    }
}

const CDN = 'https://cdn.discordapp.com/app-icons';

export function gameIconUrl(game: Game, size = 64): string | null {
    return game.icon_hash ? `${CDN}/${game.id}/${game.icon_hash}.png?size=${size}` : null;
}

export function gameCoverUrl(game: Game, size = 512): string | null {
    return game.cover_image_hash ? `${CDN}/${game.id}/${game.cover_image_hash}.png?size=${size}` : null;
}

/** Deterministic gradient for games without artwork. */
export function gameGradient(game: Game): string {
    let h = 0;
    for (const ch of game.id) h = (h * 31 + ch.charCodeAt(0)) % 360;
    return `linear-gradient(135deg, hsl(${h} 55% 32%), hsl(${(h + 60) % 360} 50% 18%))`;
}

export const THEME_LABELS: Record<string, string> = {
    'Action': '액션',
    'Fantasy': '판타지',
    'Science fiction': 'SF',
    'Horror': '호러',
    'Comedy': '코미디',
    'Survival': '생존',
    'Open world': '오픈월드',
    'Sandbox': '샌드박스',
    'Kids': '키즈',
    'Historical': '역사',
    'Mystery': '미스터리',
    'Warfare': '전쟁',
    'Party': '파티',
    'Stealth': '잠입',
    'Business': '경영',
    'Drama': '드라마',
    'Educational': '교육',
    'Thriller': '스릴러',
    'Romance': '로맨스',
    'Non-fiction': '논픽션',
};

/** Genre label in the current language (Discord's themes are English already). */
export function themeLabel(theme: string): string {
    return useStore().settings.value.language === 'ko' ? THEME_LABELS[theme] ?? theme : theme;
}

export const ADULT_THEMES = ['Erotic'];

export function isAdult(game: Game) {
    return (game.themes ?? []).some(t => ADULT_THEMES.includes(t));
}

export function formatDuration(totalSeconds: number): string {
    const s = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    return `${m}:${String(sec).padStart(2, '0')}`;
}

export function formatHours(totalSeconds: number): string {
    const hours = totalSeconds / 3600;
    if (hours < 1) return t('unit.min', { n: Math.floor(totalSeconds / 60) });
    return t('unit.hour', { n: hours.toFixed(hours < 10 ? 1 : 0) });
}
