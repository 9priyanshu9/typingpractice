export type GameMode =
  | 'starfall'
  | 'racer'
  | 'dungeon'
  | 'cadence'
  | 'lessons'
  | 'sprint';

export type GameShellState = 'title' | 'playing' | 'paused' | 'gameover';

export type SoundProfile = 'thock' | 'clicky' | 'linear' | 'muted';

export type FingerId =
  | 'left-pinky'
  | 'left-ring'
  | 'left-middle'
  | 'left-index'
  | 'thumb'
  | 'right-index'
  | 'right-middle'
  | 'right-ring'
  | 'right-pinky';

export interface KeyStat {
  key: string;
  hits: number;
  misses: number;
  totalLatencyMs: number;
  samples: number;
}

export type CaretStyle = 'block' | 'line' | 'underline';

export interface SessionTelemetry {
  id: string;
  timestamp: number;
  mode: GameMode;
  subLabel: string;
  victory: boolean;
  netWpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  score: number;
  durationSec: number;
  correctChars: number;
  totalChars: number;
  errors: number;
  maxStreak: number;
  waveOrStage?: string;
  wpmTimeline: number[];
  topMissedKeys: Array<{ key: string; misses: number; accuracy: number }>;
  slowestKeys: Array<{ key: string; avgMs: number }>;
  lessonId?: string;
  starsEarned?: number;
}

export interface CoachEvaluation {
  readyToAdvance: {
    probability: number;
    confidence: number;
    passed: boolean;
  };
  primaryBottleneck: {
    choice: string;
    label: string;
    confidence: number;
    probabilities: Record<string, number>;
  };
  recommendedMode: {
    choice: string;
    label: string;
    targetMode: GameMode;
    targetLessonId?: string;
    confidence: number;
  };
  masteryTier: {
    score: number;
    maxScore: number;
    normalized: number;
    topLevelLabel: string;
    confidence: number;
    legend: Record<string, string>;
  };
}

export interface LessonDef {
  id: string;
  phase: 1 | 2 | 3 | 4 | 5 | 6;
  phaseTitle: string;
  title: string;
  subtitle: string;
  focusKeys: string[];
  targetWpm: number;
  targetAccuracy: number;
  isAdaptive?: boolean;
  text: string;
}

export interface TypingProfile {
  keyStats: Record<string, KeyStat>;
  completedLessons: string[];
  lessonStars: Record<string, number>;
  xp: number;
  dailyStreak: number;
  lastPracticeDate: string | null;
  dailyGoalWords: number;
  dailyWordsToday: number;
  dailyGoalDate: string | null;
  highScores: Record<GameMode, number>;
  bestWpm: number;
  bestAccuracy: number;
  totalSessions: number;
  totalWordsTyped: number;
  history: SessionTelemetry[];
  soundProfile: SoundProfile;
  showKeyboard: boolean;
  showFingerGuide: boolean;
  showHands: boolean;
  caretStyle: CaretStyle;
}
