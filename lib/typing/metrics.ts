import type { FingerId, KeyStat } from './types';
import { getFingerForKey } from './keyboardData';

/**
 * Standard Net WPM: (correctChars / 5) / minutes.
 * Guards against near-zero elapsed times to prevent astronomical initial spikes.
 */
export function calculateNetWpm(correctChars: number, elapsedMs: number): number {
  if (correctChars <= 0 || elapsedMs < 400) return 0;
  const minutes = elapsedMs / 60000;
  return Math.max(0, Math.round(correctChars / 5 / minutes));
}

/**
 * Raw WPM: (totalTypedChars / 5) / minutes (includes errors before correction).
 */
export function calculateRawWpm(totalTypedChars: number, elapsedMs: number): number {
  if (totalTypedChars <= 0 || elapsedMs < 400) return 0;
  const minutes = elapsedMs / 60000;
  return Math.max(0, Math.round(totalTypedChars / 5 / minutes));
}

/**
 * Accuracy percentage [0, 100].
 */
export function calculateAccuracy(correctChars: number, totalTypedChars: number): number {
  if (totalTypedChars <= 0) return 100;
  const clampedCorrect = Math.max(0, Math.min(correctChars, totalTypedChars));
  return Math.round((clampedCorrect / totalTypedChars) * 100);
}

/**
 * Monkeytype-inspired Consistency score [0, 100].
 * Uses normalized coefficient of variation across per-second WPM intervals.
 */
export function calculateConsistency(wpmSamples: number[]): number {
  const valid = wpmSamples.filter((v) => Number.isFinite(v) && v >= 0);
  if (valid.length <= 1) return 100;
  const mean = valid.reduce((sum, v) => sum + v, 0) / valid.length;
  if (mean <= 0) return 0;
  const variance = valid.reduce((sum, v) => sum + (v - mean) * (v - mean), 0) / valid.length;
  const sd = Math.sqrt(variance);
  const cv = sd / mean;
  // Map CV cleanly into 0..100 (CV=0 => 100%, CV=0.5 => ~61%, CV>=1.2 => 0%)
  const score = Math.round(Math.max(0, Math.min(100, (1 - cv * 0.85) * 100)));
  return score;
}

export interface WeakKeyReport {
  key: string;
  accuracy: number;
  avgLatencyMs: number;
  misses: number;
  attempts: number;
  weaknessScore: number;
}

/**
 * Keybr-inspired weak-key identifier.
 * Combines error rate penalty + latency penalty for keys with at least 1 attempt.
 */
export function identifyWeakKeys(
  keyStats: Record<string, KeyStat>,
  limit = 6
): WeakKeyReport[] {
  const reports: WeakKeyReport[] = [];

  for (const stat of Object.values(keyStats)) {
    const key = stat.key.toLowerCase();
    // Track letters, digits, and printable symbols (exclude whitespace/control names)
    if (key.length !== 1 || key === ' ' || key === '\n' || key === '\t') continue;
    const attempts = stat.hits + stat.misses;
    if (attempts <= 0) continue;

    const accuracy = Math.round((stat.hits / attempts) * 100);
    const avgLatencyMs =
      stat.samples > 0 ? Math.round(stat.totalLatencyMs / stat.samples) : 220;
    const errorRate = stat.misses / attempts;
    const latencyFactor = Math.min(1.5, avgLatencyMs / 400);
    const weaknessScore = Number((errorRate * 100 + latencyFactor * 25).toFixed(2));

    reports.push({
      key,
      accuracy,
      avgLatencyMs,
      misses: stat.misses,
      attempts,
      weaknessScore,
    });
  }

  return reports
    .sort((a, b) => b.weaknessScore - a.weaknessScore || b.misses - a.misses)
    .slice(0, limit);
}

const VOWELS = ['a', 'e', 'i', 'o', 'u'];
const CONSONANTS = ['t', 'n', 's', 'r', 'h', 'l', 'd', 'c', 'm', 'p', 'f', 'g', 'b', 'v', 'k', 'w'];

/**
 * Keybr-style phonotactic adaptive drill generator.
 * Generates pronounceable pseudo-words densely seeded with the player's weakest keys.
 */
export function generateAdaptiveDrill(
  keyStats: Record<string, KeyStat>,
  wordCount = 24,
  seed = 42
): { text: string; targetKeys: string[] } {
  const weak = identifyWeakKeys(keyStats, 5);
  const targetKeys =
    weak.length >= 3
      ? weak.map((w) => w.key)
      : ['e', 't', 'a', 'o', 'i', 'n', 'r', 's'].slice(0, 5);

  const targetVowels = targetKeys.filter((k) => VOWELS.includes(k));
  const targetConsonants = targetKeys.filter((k) => !VOWELS.includes(k));

  const vowelPool = targetVowels.length > 0 ? [...targetVowels, ...targetVowels, 'e', 'a', 'o'] : ['e', 'a', 'i', 'o'];
  const consonantPool =
    targetConsonants.length > 0
      ? [...targetConsonants, ...targetConsonants, ...targetConsonants, 't', 'n', 'r', 's', 'l']
      : CONSONANTS.slice(0, 8);

  let state = seed;
  const rand = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

  const patterns = ['CVCV', 'CVCCV', 'CVC', 'VCVC', 'CCVC', 'CVCC'];
  const words: string[] = [];

  for (let i = 0; i < wordCount; i += 1) {
    const pattern = patterns[Math.floor(rand() * patterns.length)];
    let word = '';
    for (const ch of pattern) {
      word += ch === 'V' ? pick(vowelPool) : pick(consonantPool);
    }
    // Guarantee at least one target weak key per word
    const mustInclude = targetKeys[i % targetKeys.length];
    if (!word.includes(mustInclude)) {
      const idx = VOWELS.includes(mustInclude) ? 1 : 0;
      word = word.slice(0, idx) + mustInclude + word.slice(idx + 1);
    }
    words.push(word);
  }

  return {
    text: words.join(' '),
    targetKeys,
  };
}

export interface FingerSummary {
  finger: FingerId;
  hits: number;
  misses: number;
  accuracy: number;
  avgLatencyMs: number;
}

export function calculateFingerBreakdown(
  keyStats: Record<string, KeyStat>
): FingerSummary[] {
  const agg: Record<
    FingerId,
    { hits: number; misses: number; totalMs: number; samples: number }
  > = {
    'left-pinky': { hits: 0, misses: 0, totalMs: 0, samples: 0 },
    'left-ring': { hits: 0, misses: 0, totalMs: 0, samples: 0 },
    'left-middle': { hits: 0, misses: 0, totalMs: 0, samples: 0 },
    'left-index': { hits: 0, misses: 0, totalMs: 0, samples: 0 },
    thumb: { hits: 0, misses: 0, totalMs: 0, samples: 0 },
    'right-index': { hits: 0, misses: 0, totalMs: 0, samples: 0 },
    'right-middle': { hits: 0, misses: 0, totalMs: 0, samples: 0 },
    'right-ring': { hits: 0, misses: 0, totalMs: 0, samples: 0 },
    'right-pinky': { hits: 0, misses: 0, totalMs: 0, samples: 0 },
  };

  for (const stat of Object.values(keyStats)) {
    const finger = getFingerForKey(stat.key);
    agg[finger].hits += stat.hits;
    agg[finger].misses += stat.misses;
    agg[finger].totalMs += stat.totalLatencyMs;
    agg[finger].samples += stat.samples;
  }

  return (Object.keys(agg) as FingerId[]).map((finger) => {
    const d = agg[finger];
    const total = d.hits + d.misses;
    return {
      finger,
      hits: d.hits,
      misses: d.misses,
      accuracy: total > 0 ? Math.round((d.hits / total) * 100) : 100,
      avgLatencyMs: d.samples > 0 ? Math.round(d.totalMs / d.samples) : 0,
    };
  });
}

export function computeComboMultiplier(streak: number): number {
  if (streak >= 40) return 4;
  if (streak >= 25) return 3;
  if (streak >= 10) return 2;
  return 1;
}

export function scoreWordDestroy(
  wordLength: number,
  streak: number,
  wave: number
): number {
  const mult = computeComboMultiplier(streak);
  return Math.round((wordLength * 25 + wave * 15) * mult);
}

export function getKeyMasteryProgress(stat?: KeyStat): number {
  if (!stat) return 0;
  const attempts = stat.hits + stat.misses;
  if (attempts === 0) return 0;
  const accuracy = stat.hits / attempts;
  const avgMs = stat.samples > 0 ? stat.totalLatencyMs / stat.samples : 450;
  // Target: >= 95% accuracy, <= 200ms latency, >= 12 samples
  const volumeFactor = Math.min(1, attempts / 12);
  const speedFactor = Math.max(0, Math.min(1, (480 - avgMs) / 280));
  const accFactor = Math.max(0, Math.min(1, (accuracy - 0.7) / 0.28));
  return Math.round(volumeFactor * (accFactor * 0.6 + speedFactor * 0.4) * 100);
}

/**
 * TypingClub-style 1-to-5 star rating for completed lessons.
 */
export function calculateLessonStars(
  netWpm: number,
  accuracy: number,
  targetWpm: number,
  targetAccuracy: number
): number {
  if (accuracy >= Math.min(99, targetAccuracy + 2) && netWpm >= Math.round(targetWpm * 1.15)) {
    return 5;
  }
  if (accuracy >= targetAccuracy && netWpm >= targetWpm) {
    return 4;
  }
  if (accuracy >= targetAccuracy - 3 && netWpm >= Math.round(targetWpm * 0.75)) {
    return 3;
  }
  if (accuracy >= 85) {
    return 2;
  }
  return 1;
}

export function calculateXpGain(correctChars: number, accuracy: number, stars = 0): number {
  const base = Math.max(15, Math.round(correctChars * 0.45));
  const accBonus = accuracy >= 96 ? 1.35 : accuracy >= 92 ? 1.15 : 1;
  return Math.round(base * accBonus + stars * 20);
}

export function getLevelFromXp(xp: number): {
  level: number;
  title: string;
  currentXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const perLevel = 450;
  const level = Math.floor(safeXp / perLevel) + 1;
  const currentXp = safeXp % perLevel;
  const titles = [
    'Apprentice',
    'Home-Row Scribe',
    'Keycap Craftsman',
    'Cadence Runner',
    'Velocity Specialist',
    'Precision Virtuoso',
    'Master Typist',
    'Grandmaster',
  ];
  const title = titles[Math.min(titles.length - 1, level - 1)];
  return {
    level,
    title,
    currentXp,
    nextLevelXp: perLevel,
    progressPct: Math.round((currentXp / perLevel) * 100),
  };
}

export interface CertificateRank {
  tier: 'None' | 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
  label: string;
  color: string;
  requirement: string;
}

/**
 * Ratatype-style speed & accuracy certification tiers.
 */
export function getSpeedCertificateRank(bestWpm: number, bestAccuracy: number): CertificateRank {
  if (bestWpm >= 95 && bestAccuracy >= 97) {
    return {
      tier: 'Platinum',
      label: 'Platinum Speed Certified',
      color: '#93C5FD',
      requirement: '95+ WPM · 97%+ Accuracy',
    };
  }
  if (bestWpm >= 70 && bestAccuracy >= 96) {
    return {
      tier: 'Gold',
      label: 'Gold Touch-Typing Certified',
      color: '#F4C97A',
      requirement: '70+ WPM · 96%+ Accuracy',
    };
  }
  if (bestWpm >= 50 && bestAccuracy >= 95) {
    return {
      tier: 'Silver',
      label: 'Silver Touch-Typing Certified',
      color: '#CBD5E1',
      requirement: '50+ WPM · 95%+ Accuracy',
    };
  }
  if (bestWpm >= 30 && bestAccuracy >= 93) {
    return {
      tier: 'Bronze',
      label: 'Bronze Foundation Certified',
      color: '#D97757',
      requirement: '30+ WPM · 93%+ Accuracy',
    };
  }
  return {
    tier: 'None',
    label: 'Unranked (Bronze at 30 WPM)',
    color: '#9AA0AC',
    requirement: '30+ WPM · 93%+ Accuracy',
  };
}

/**
 * Generates an instant Mistake-Replay drill focused on specific missed keys.
 * Uses phonetic pseudo-words for pure letter sets, and realistic mixed tokens
 * when digits or symbols are included.
 */
export function generateTargetedDrillFromKeys(
  rawKeys: string[],
  wordCount = 20,
  seed = 77
): { text: string; targetKeys: string[] } {
  const cleaned = Array.from(
    new Set(
      rawKeys
        .map((k) => (k.length === 1 ? k.toLowerCase() : k))
        .filter((k) => k.length === 1 && k !== ' ' && k !== '\n' && k !== '\t')
    )
  ).slice(0, 6);

  const nonLetters = cleaned.filter((k) => !/^[a-z]$/.test(k));
  const letters = cleaned.filter((k) => /^[a-z]$/.test(k));

  // Mixed digit/symbol drill so symbol misses can be drilled directly
  if (nonLetters.length > 0) {
    let state = seed;
    const rand = () => {
      state = (state * 1664525 + 1013904223) % 4294967296;
      return state / 4294967296;
    };
    const stems = [
      'key', 'net', 'run', 'val', 'id', 'sum', 'tag', 'ref', 'app', 'dev',
      'ops', 'cfg', 'log', 'api', 'max', 'min', 'fmt', 'wpm', 'acc', 'row',
    ];
    const tokens: string[] = [];
    for (let i = 0; i < wordCount; i += 1) {
      const sym = nonLetters[i % nonLetters.length];
      const stemA = stems[Math.floor(rand() * stems.length)];
      const stemB = stems[Math.floor(rand() * stems.length)];
      const num = Math.floor(10 + rand() * 89);
      const letterPick = letters.length > 0 ? letters[i % letters.length] : '';
      const mode = i % 4;
      if (mode === 0) {
        tokens.push(`${stemA}${sym}${num}`);
      } else if (mode === 1) {
        tokens.push(`${sym}${stemA}${letterPick}`);
      } else if (mode === 2) {
        tokens.push(`${stemA}${sym}${stemB}`);
      } else {
        tokens.push(`${num}${sym}${num}`);
      }
    }
    return {
      text: tokens.join(' '),
      targetKeys: cleaned,
    };
  }

  const syntheticStats: Record<string, KeyStat> = {};
  letters.forEach((k, idx) => {
    syntheticStats[k] = {
      key: k,
      hits: 2,
      misses: 8 - idx,
      totalLatencyMs: 3800,
      samples: 8,
    };
  });

  if (letters.length < 3) {
    const pad = ['e', 'r', 't', 's', 'a'].filter((c) => !letters.includes(c));
    for (const c of pad) {
      if (Object.keys(syntheticStats).length >= 3) break;
      syntheticStats[c] = { key: c, hits: 6, misses: 2, totalLatencyMs: 2200, samples: 8 };
    }
  }

  return generateAdaptiveDrill(syntheticStats, wordCount, seed);
}

/**
 * Biases arcade word selection toward words containing the player's weakest keys.
 */
export function pickWeakBiasedWord(
  pool: string[],
  weakKeys: string[],
  rng: () => number = Math.random
): string {
  if (pool.length === 0) return 'spark';
  if (weakKeys.length === 0) {
    return pool[Math.floor(rng() * pool.length)];
  }
  const weakSet = new Set(weakKeys.map((k) => k.toLowerCase()));
  const matching = pool.filter((w) => {
    for (const ch of w.toLowerCase()) {
      if (weakSet.has(ch)) return true;
    }
    return false;
  });
  if (matching.length > 0 && rng() < 0.72) {
    return matching[Math.floor(rng() * matching.length)];
  }
  return pool[Math.floor(rng() * pool.length)];
}

/**
 * Deterministic daily seed (0..1) keyed by YYYY-MM-DD calendar date.
 */
export function getDailyChallengeSeed(dateStr?: string): number {
  const iso = dateStr ?? new Date().toISOString().slice(0, 10);
  let hash = 2166136261;
  for (let i = 0; i < iso.length; i += 1) {
    hash ^= iso.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 100000) / 100000;
}

