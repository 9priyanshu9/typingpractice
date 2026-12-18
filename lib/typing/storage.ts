import type {
  CaretStyle,
  GameMode,
  KeyStat,
  SessionTelemetry,
  SoundProfile,
  TypingProfile,
} from './types';
import { calculateXpGain } from './metrics';

const STORAGE_KEY = 'keycraft_profile_v1';

export function createDefaultProfile(): TypingProfile {
  return {
    keyStats: {},
    completedLessons: [],
    lessonStars: {},
    xp: 0,
    dailyStreak: 0,
    lastPracticeDate: null,
    dailyGoalWords: 150,
    dailyWordsToday: 0,
    dailyGoalDate: null,
    highScores: {
      starfall: 0,
      racer: 0,
      dungeon: 0,
      cadence: 0,
      lessons: 0,
      sprint: 0,
    },
    bestWpm: 0,
    bestAccuracy: 0,
    totalSessions: 0,
    totalWordsTyped: 0,
    history: [],
    soundProfile: 'thock',
    showKeyboard: true,
    showFingerGuide: true,
    showHands: true,
    caretStyle: 'block',
  };
}

export function loadProfile(): TypingProfile {
  if (typeof window === 'undefined') return createDefaultProfile();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<TypingProfile>;
    const defaults = createDefaultProfile();
    const today = new Date().toISOString().slice(0, 10);
    const sameDay = parsed.dailyGoalDate === today;
    return {
      ...defaults,
      ...parsed,
      dailyWordsToday: sameDay ? parsed.dailyWordsToday ?? 0 : 0,
      dailyGoalDate: sameDay ? today : parsed.dailyGoalDate ?? null,
      highScores: {
        ...defaults.highScores,
        ...(parsed.highScores ?? {}),
      },
      keyStats: parsed.keyStats ?? {},
      lessonStars: parsed.lessonStars ?? {},
      completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 40) : [],
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: TypingProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function mergeKeyStatMap(
  base: Record<string, KeyStat>,
  delta: Record<string, KeyStat>
): Record<string, KeyStat> {
  const next: Record<string, KeyStat> = { ...base };
  for (const [k, stat] of Object.entries(delta)) {
    const existing = next[k];
    if (!existing) {
      next[k] = { ...stat };
    } else {
      next[k] = {
        key: k,
        hits: existing.hits + stat.hits,
        misses: existing.misses + stat.misses,
        totalLatencyMs: existing.totalLatencyMs + stat.totalLatencyMs,
        samples: existing.samples + stat.samples,
      };
    }
  }
  return next;
}

function computeNextStreak(lastDate: string | null, currentStreak: number): {
  streak: number;
  today: string;
} {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  if (!lastDate) return { streak: 1, today };
  if (lastDate === today) return { streak: Math.max(1, currentStreak), today };
  const prev = new Date(lastDate + 'T00:00:00Z');
  const curr = new Date(today + 'T00:00:00Z');
  const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
  if (diffDays === 1) return { streak: currentStreak + 1, today };
  return { streak: 1, today };
}

export function recordSessionToProfile(
  profile: TypingProfile,
  session: SessionTelemetry,
  sessionKeyStats: Record<string, KeyStat>
): TypingProfile {
  const nextKeyStats = mergeKeyStatMap(profile.keyStats, sessionKeyStats);
  const completedLessons = [...profile.completedLessons];
  const lessonStars = { ...profile.lessonStars };

  if (session.lessonId) {
    const earned = session.starsEarned ?? (session.victory ? 4 : 2);
    lessonStars[session.lessonId] = Math.max(lessonStars[session.lessonId] ?? 0, earned);
    if (earned >= 3 && !completedLessons.includes(session.lessonId)) {
      completedLessons.push(session.lessonId);
    }
  }

  const prevHigh = profile.highScores[session.mode] ?? 0;
  const scoreValue =
    session.mode === 'sprint' || session.mode === 'lessons'
      ? session.netWpm
      : session.score;

  const xpGain = calculateXpGain(
    session.correctChars,
    session.accuracy,
    session.starsEarned ?? 0
  );
  const { streak, today } = computeNextStreak(profile.lastPracticeDate, profile.dailyStreak);
  const wordsThisRun = Math.max(1, Math.round(session.correctChars / 5));
  const prevTodayWords = profile.dailyGoalDate === today ? profile.dailyWordsToday : 0;

  const updated: TypingProfile = {
    ...profile,
    keyStats: nextKeyStats,
    completedLessons,
    lessonStars,
    xp: profile.xp + xpGain,
    dailyStreak: streak,
    lastPracticeDate: today,
    dailyWordsToday: prevTodayWords + wordsThisRun,
    dailyGoalDate: today,
    highScores: {
      ...profile.highScores,
      [session.mode]: Math.max(prevHigh, scoreValue),
    },
    bestWpm: Math.max(profile.bestWpm, session.netWpm),
    bestAccuracy: Math.max(profile.bestAccuracy, session.accuracy),
    totalSessions: profile.totalSessions + 1,
    totalWordsTyped: profile.totalWordsTyped + wordsThisRun,
    history: [session, ...profile.history].slice(0, 40),
  };

  saveProfile(updated);
  return updated;
}

export function updateProfileSound(profile: TypingProfile, soundProfile: SoundProfile): TypingProfile {
  const updated = { ...profile, soundProfile };
  saveProfile(updated);
  return updated;
}

export function updateProfileCaret(profile: TypingProfile, caretStyle: CaretStyle): TypingProfile {
  const updated = { ...profile, caretStyle };
  saveProfile(updated);
  return updated;
}

export function updateProfileDailyGoal(
  profile: TypingProfile,
  dailyGoalWords: number
): TypingProfile {
  const clamped = Math.max(50, Math.min(2000, Math.round(dailyGoalWords)));
  const updated = { ...profile, dailyGoalWords: clamped };
  saveProfile(updated);
  return updated;
}

export function importProfileJson(rawJson: string): TypingProfile | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<TypingProfile>;
    if (!parsed || typeof parsed !== 'object') return null;
    const defaults = createDefaultProfile();
    const today = new Date().toISOString().slice(0, 10);
    const sameDay = parsed.dailyGoalDate === today;
    const merged: TypingProfile = {
      ...defaults,
      ...parsed,
      dailyGoalWords:
        typeof parsed.dailyGoalWords === 'number' && Number.isFinite(parsed.dailyGoalWords)
          ? Math.max(50, Math.min(2000, Math.round(parsed.dailyGoalWords)))
          : defaults.dailyGoalWords,
      dailyWordsToday: sameDay ? Number(parsed.dailyWordsToday) || 0 : 0,
      dailyGoalDate: sameDay ? today : parsed.dailyGoalDate ?? null,
      highScores: {
        ...defaults.highScores,
        ...(parsed.highScores ?? {}),
      },
      keyStats: parsed.keyStats && typeof parsed.keyStats === 'object' ? parsed.keyStats : {},
      lessonStars:
        parsed.lessonStars && typeof parsed.lessonStars === 'object' ? parsed.lessonStars : {},
      completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 40) : [],
    };
    saveProfile(merged);
    return merged;
  } catch {
    return null;
  }
}

export function clearProfileProgress(): TypingProfile {
  const fresh = createDefaultProfile();
  saveProfile(fresh);
  return fresh;
}

export function getModeBestLabel(profile: TypingProfile, mode: GameMode): string {
  const val = profile.highScores[mode] ?? 0;
  if (val <= 0) return 'Unplayed';
  if (mode === 'sprint' || mode === 'lessons') return `${val} WPM`;
  return `${val.toLocaleString()} PTS`;
}
