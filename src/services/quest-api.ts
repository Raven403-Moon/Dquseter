import { invoke } from '@tauri-apps/api/core';

/** Video quest task types Dquseter can progress (claiming stays manual in Discord). */
export const VIDEO_TASKS = ['WATCH_VIDEO', 'WATCH_VIDEO_ON_MOBILE'] as const;
export type VideoTask = (typeof VIDEO_TASKS)[number];

export interface VideoQuest {
    id: string;
    name: string;
    appName: string;
    task: VideoTask;
    /** Seconds of video required. */
    target: number;
    /** Seconds already credited by Discord. */
    done: number;
    enrolledAt: string | null;
    completedAt: string | null;
    claimedAt: string | null;
    expiresAt: string | null;
}

export interface ApiAuth {
    token: string;
    proxy?: string;
}

export class ApiError extends Error {
    constructor(message: string, public status: number | null, public retryAfter: number | null) {
        super(message);
    }
}

function toApiError(err: unknown): ApiError {
    const msg = err instanceof Error ? err.message : String(err);
    const m = /^HTTP (\d+): ([\s\S]*)$/.exec(msg);
    if (!m) return new ApiError(msg, null, null);
    const status = Number(m[1]);
    let retryAfter: number | null = null;
    try {
        const body = JSON.parse(m[2]);
        if (typeof body?.retry_after === 'number') retryAfter = body.retry_after;
    } catch {
        /* body was truncated or not JSON */
    }
    return new ApiError(msg, status, retryAfter);
}

async function call<T>(auth: ApiAuth, method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    try {
        const text = await invoke<string>('quest_api_call', {
            token: auth.token,
            proxy: auth.proxy?.trim() || null,
            method,
            path,
            body: body === undefined ? null : JSON.stringify(body),
        });
        return (text ? JSON.parse(text) : null) as T;
    } catch (err) {
        throw toApiError(err);
    }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function parseVideoQuest(q: any): VideoQuest | null {
    const tasks = q?.config?.task_config_v2?.tasks ?? q?.config?.task_config?.tasks ?? {};
    const task = VIDEO_TASKS.find(t => tasks[t]);
    if (!task) return null;
    const status = q.user_status ?? {};
    return {
        id: String(q.id),
        name: q.config?.messages?.quest_name ?? q.config?.application?.name ?? String(q.id),
        appName: q.config?.application?.name ?? '',
        task,
        target: Number(tasks[task].target) || 0,
        done: Number(status.progress?.[task]?.value) || 0,
        enrolledAt: status.enrolled_at ?? null,
        completedAt: status.completed_at ?? null,
        claimedAt: status.claimed_at ?? null,
        expiresAt: q.config?.expires_at ?? null,
    };
}

/** Lists the account's current quests that have a video task. */
export async function fetchVideoQuests(auth: ApiAuth): Promise<VideoQuest[]> {
    const res = await call<any>(auth, 'GET', '/quests/@me');
    const list: any[] = Array.isArray(res) ? res : res?.quests ?? [];
    const now = Date.now();
    return list
        .map(parseVideoQuest)
        .filter((q): q is VideoQuest => !!q && (!q.expiresAt || Date.parse(q.expiresAt) > now));
}

/** Reports watched seconds. Returns whether Discord marked the quest completed. */
export async function sendVideoProgress(auth: ApiAuth, questId: string, timestamp: number): Promise<boolean> {
    const res = await call<any>(auth, 'POST', `/quests/${questId}/video-progress`, { timestamp });
    return res?.completed_at != null;
}
/* eslint-enable @typescript-eslint/no-explicit-any */
