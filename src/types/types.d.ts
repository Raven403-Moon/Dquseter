export interface GameExecutable {
  is_launcher: boolean;
  name: string;
  os: string;
}

export interface Game {
  id: string;
  name: string;
  executables: GameExecutable[];
  aliases?: string[];
  themes?: string[];
  icon_hash?: string | null;
  cover_image_hash?: string | null;
}

/** What Dquseter needs to create + launch a dummy executable. */
export interface LaunchTarget {
  /** Folder part of the executable path, e.g. `_retail_` (may be empty). */
  path: string;
  /** File name, e.g. `wow.exe`. */
  filename: string;
  /** Number of path segments including the file. */
  segments: number;
  /** Original Discord executable entry, e.g. `_retail_/wow.exe`. */
  raw: string;
}

export type SessionMode = 'quest' | 'batch' | 'marathon';

export interface GameSession {
  gameId: string;
  name: string;
  pid: number;
  filename: string;
  mode: SessionMode;
  startedAt: number;
  /** Seconds accumulated during this session. */
  elapsed: number;
  /** Seconds until this session auto-stops, or null for no limit. */
  target: number | null;
  restarts: number;
}

export interface GameStat {
  name: string;
  seconds: number;
  lastPlayed: number;
  /** Counted toward the Game Variety badge (played >= the minimum minutes). */
  counted: boolean;
  questsCompleted: number;
}
