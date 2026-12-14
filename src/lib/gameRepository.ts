import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import { getAscensionRank, getTierForLevel, type DifficultyTier } from '../engine/levelGenerator';

export interface LocalLevelRecord {
  levelNumber: number;
  tier: DifficultyTier;
  flawless: boolean;
  bestAccuracy: number;
  bestMoves: number;
  updatedAtMs: number;
}

export interface PlayerProgressState {
  userId: string;
  nickname: string;
  authProvider: 'local' | 'google' | 'password';
  email?: string;
  highestLevel: number;
  unlockedTier: DifficultyTier;
  totalScore: number;
  weeklyScore: number;
  weekKey: string;
  flawlessCount: number;
  totalMoves: number;
  correctMoves: number;
  ascensionRank: number;
  adFree: boolean;
  hintCredits: number;
  interstitialCounter: number;
  soundMuted: boolean;
  levelRecords: Record<number, LocalLevelRecord>;
}

export interface LeaderboardRow {
  userId: string;
  nickname: string;
  score: number;
  weeklyScore: number;
  weekKey: string;
  highestLevel: number;
  flawlessCount: number;
  accuracyAvg: number;
  ascensionRank: number;
  tier: DifficultyTier;
}

const LOCAL_STORAGE_KEY = 'shape_arrow_escape_state_v1';

const ADJECTIVES = [
  'Swift',
  'Crisp',
  'Prism',
  'Vector',
  'Apex',
  'Cobalt',
  'Bright',
  'Kinetic',
  'Nimble',
  'Prime',
];
const NOUNS = [
  'Arrow',
  'Vertex',
  'Hex',
  'Facet',
  'Compass',
  'Spark',
  'Beacon',
  'Orbit',
  'Crest',
  'Glyph',
];

export function generateGuestNickname(seedText?: string): string {
  let hash = 2166136261;
  const src = seedText || `${Date.now()}-${Math.random()}`;
  for (let i = 0; i < src.length; i++) {
    hash ^= src.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const adj = ADJECTIVES[Math.abs(hash) % ADJECTIVES.length];
  const noun = NOUNS[Math.abs(hash >> 4) % NOUNS.length];
  const num = (Math.abs(hash >> 8) % 900) + 100;
  return `${adj}${noun}${num}`.slice(0, 32);
}

export function getCurrentWeekKey(): string {
  const now = new Date();
  const oneJan = new Date(now.getFullYear(), 0, 1);
  const days = Math.floor((now.getTime() - oneJan.getTime()) / 86400000);
  const week = Math.ceil((days + oneJan.getDay() + 1) / 7);
  return `${now.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function createDefaultProgress(uid = 'local-device', nickname?: string): PlayerProgressState {
  return {
    userId: uid,
    nickname: nickname || generateGuestNickname(uid),
    authProvider: 'local',
    highestLevel: 1,
    unlockedTier: 'easy',
    totalScore: 0,
    weeklyScore: 0,
    weekKey: getCurrentWeekKey(),
    flawlessCount: 0,
    totalMoves: 0,
    correctMoves: 0,
    ascensionRank: 0,
    adFree: false,
    hintCredits: 5,
    interstitialCounter: 0,
    soundMuted: false,
    levelRecords: {},
  };
}

export function loadLocalProgress(): PlayerProgressState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const initial = createDefaultProgress();
      saveLocalProgress(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProgressState> & { authProvider?: string };
    const base = createDefaultProgress(parsed.userId || 'local-device', parsed.nickname);
    const normalizedProvider: 'local' | 'google' | 'password' =
      parsed.authProvider === 'google' || parsed.authProvider === 'password'
        ? parsed.authProvider
        : 'local';
    const merged: PlayerProgressState = {
      ...base,
      ...parsed,
      authProvider: normalizedProvider,
      soundMuted: Boolean(parsed.soundMuted),
      levelRecords: parsed.levelRecords || {},
    };
    const currentWeek = getCurrentWeekKey();
    if (merged.weekKey !== currentWeek) {
      merged.weekKey = currentWeek;
      merged.weeklyScore = 0;
    }
    return merged;
  } catch {
    return createDefaultProgress();
  }
}

export function saveLocalProgress(state: PlayerProgressState): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function clampNickname(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (clean.length < 2) return 'GuestArrow';
  return clean.slice(0, 32);
}

export function detectAuthProvider(user: User): 'google' | 'password' {
  const hasGoogle = user.providerData.some((p) => p.providerId === 'google.com');
  return hasGoogle ? 'google' : 'password';
}

export async function signInWithGoogleAuth(): Promise<{ user: User; note?: string }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Device is offline. Google Sign-In requires an internet connection, while gameplay continues locally.');
  }
  const res = await signInWithPopup(auth, googleProvider);
  return { user: res.user, note: 'Signed in with Google. Local device progress kept intact.' };
}

export async function authenticateWithEmailPassword(
  email: string,
  password: string,
  mode: 'signup' | 'signin',
  nickname?: string
): Promise<{ user: User; note?: string }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Device is offline. Email authentication requires a network connection, while gameplay continues locally.');
  }
  if (mode === 'signup') {
    const res = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (nickname && nickname.trim().length >= 2) {
      try {
        await updateProfile(res.user, { displayName: clampNickname(nickname) });
      } catch {
        // Non-critical profile displayName update
      }
    }
    return { user: res.user, note: 'Account created and linked to your local device progress.' };
  }
  const res = await signInWithEmailAndPassword(auth, email.trim(), password);
  return { user: res.user, note: 'Signed in with Email & Password.' };
}

export async function signOutAccount(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // Allow local sign-out state even if offline
  }
}

/**
 * Deterministic local benchmark rankings paired with the player's local on-device stats.
 * Runs 100% locally with zero cloud database or network calls.
 */
export function buildLocalLeaderboardRows(progress: PlayerProgressState): LeaderboardRow[] {
  const currentWeek = getCurrentWeekKey();
  const myAccuracy =
    progress.totalMoves > 0
      ? Math.round((progress.correctMoves / progress.totalMoves) * 1000) / 10
      : 100;

  const localBenchmarks: Array<Omit<LeaderboardRow, 'weekKey'>> = [
    {
      userId: 'benchmark-1',
      nickname: 'PrismVertex',
      score: 18400,
      weeklyScore: 4200,
      highestLevel: 145,
      flawlessCount: 92,
      accuracyAvg: 98.4,
      ascensionRank: 0,
      tier: 'easy',
    },
    {
      userId: 'benchmark-2',
      nickname: 'CobaltCompass',
      score: 42500,
      weeklyScore: 7650,
      highestLevel: 310,
      flawlessCount: 214,
      accuracyAvg: 97.1,
      ascensionRank: 0,
      tier: 'hard',
    },
    {
      userId: 'benchmark-3',
      nickname: 'ApexBeacon',
      score: 96000,
      weeklyScore: 12400,
      highestLevel: 640,
      flawlessCount: 478,
      accuracyAvg: 99.1,
      ascensionRank: 0,
      tier: 'master',
    },
    {
      userId: 'benchmark-4',
      nickname: 'KineticGlyph',
      score: 162000,
      weeklyScore: 18900,
      highestLevel: 1042,
      flawlessCount: 810,
      accuracyAvg: 99.6,
      ascensionRank: getAscensionRank(1042),
      tier: 'ascension',
    },
  ];

  const myRow: LeaderboardRow = {
    userId: progress.userId,
    nickname: progress.nickname,
    score: progress.totalScore,
    weeklyScore: progress.weekKey === currentWeek ? progress.weeklyScore : 0,
    weekKey: currentWeek,
    highestLevel: progress.highestLevel,
    flawlessCount: progress.flawlessCount,
    accuracyAvg: myAccuracy,
    ascensionRank: getAscensionRank(progress.highestLevel),
    tier: getTierForLevel(progress.highestLevel),
  };

  return [
    myRow,
    ...localBenchmarks.map((b) => ({
      ...b,
      weekKey: currentWeek,
    })),
  ];
}
