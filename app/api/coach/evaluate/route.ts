import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import type { CoachEvaluation, GameMode } from '@/lib/typing/types';

const BOTTLENECK_LABELS: Record<string, string> = {
  sloppy_speed: 'Sloppy Speed (High Raw-to-Net Gap)',
  finger_hesitation: 'Weak-Key & Finger Hesitation',
  rhythm_inconsistency: 'Erratic Cadence & Consistency Drops',
  punctuation_symbols: 'Shift, Numbers & Symbol Friction',
  ready_for_speed_push: 'Clean Mechanics — Ready for Speed Push',
};

const RECOMMENDED_MODE_META: Record<
  string,
  { label: string; targetMode: GameMode; targetLessonId?: string }
> = {
  curriculum_home_row: {
    label: 'Home Row & Finger Foundation',
    targetMode: 'lessons',
    targetLessonId: 'p1-home-row',
  },
  adaptive_weak_keys: {
    label: 'Adaptive Weak-Key Forge (Keybr Drill)',
    targetMode: 'lessons',
    targetLessonId: 'p2-adaptive-weak',
  },
  ngram_rolls: {
    label: 'N-Gram Rolling Rhythm Drills',
    targetMode: 'lessons',
    targetLessonId: 'p3-trigrams',
  },
  code_symbols: {
    label: 'Numbers, Shift & Code Mastery',
    targetMode: 'lessons',
    targetLessonId: 'p1-numbers-symbols',
  },
  velocity_sprint: {
    label: 'Velocity Sprint Speed Benchmark',
    targetMode: 'sprint',
  },
  starfall_defense: {
    label: 'Starfall Defense Arcade Reflex',
    targetMode: 'starfall',
  },
  turbo_circuit: {
    label: 'Turbo Circuit Prose Racing',
    targetMode: 'racer',
  },
  dungeon_scribe: {
    label: 'Dungeon Scribe Pressure Combat',
    targetMode: 'dungeon',
  },
};

const MASTERY_RUBRIC = [
  'Tier 0 — Foundation Builder: Below 25 Net WPM or under 88% accuracy; still mapping home-row fingers.',
  'Tier 1 — Developing Touch Typist: 25 to 44 Net WPM with 88% to 93% accuracy; building core muscle memory.',
  'Tier 2 — Fluent Everyday Typist: 45 to 64 Net WPM with 93%+ accuracy and steady rhythm.',
  'Tier 3 — High-Velocity Precision Typist: 65 to 89 Net WPM with 95%+ accuracy and high consistency.',
  'Tier 4 — Competitive Master: 90+ Net WPM with 96%+ accuracy, minimal raw-to-net gap, and elite consistency.',
];

interface EvaluatePayload {
  mode: GameMode;
  subLabel?: string;
  netWpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  durationSec: number;
  errors: number;
  maxStreak: number;
  topMissedKeys: Array<{ key: string; misses: number; accuracy: number }>;
  slowestKeys: Array<{ key: string; avgMs: number }>;
  recentAverageWpm?: number;
  completedLessonCount?: number;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: 'GEMINI_API_KEY is not configured on the server.' },
      { status: 503 }
    );
  }

  let body: EvaluatePayload;
  try {
    body = (await req.json()) as EvaluatePayload;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (
    typeof body.netWpm !== 'number' ||
    typeof body.accuracy !== 'number' ||
    !Number.isFinite(body.netWpm) ||
    !Number.isFinite(body.accuracy)
  ) {
    return NextResponse.json(
      { error: 'Session telemetry must include numeric netWpm and accuracy.' },
      { status: 400 }
    );
  }

  const telemetrySummary = {
    mode: String(body.mode || 'sprint').slice(0, 32),
    subLabel: String(body.subLabel || '').slice(0, 80),
    netWpm: Math.max(0, Math.min(300, Math.round(body.netWpm))),
    rawWpm: Math.max(0, Math.min(350, Math.round(body.rawWpm || body.netWpm))),
    rawToNetGap: Math.max(0, Math.round((body.rawWpm || body.netWpm) - body.netWpm)),
    accuracyPercent: Math.max(0, Math.min(100, Math.round(body.accuracy))),
    consistencyPercent: Math.max(0, Math.min(100, Math.round(body.consistency ?? 80))),
    durationSec: Math.max(1, Math.min(3600, Math.round(body.durationSec || 30))),
    errors: Math.max(0, Math.round(body.errors || 0)),
    maxStreak: Math.max(0, Math.round(body.maxStreak || 0)),
    topMissedKeys: Array.isArray(body.topMissedKeys) ? body.topMissedKeys.slice(0, 6) : [],
    slowestKeys: Array.isArray(body.slowestKeys) ? body.slowestKeys.slice(0, 6) : [],
    recentAverageWpm:
      typeof body.recentAverageWpm === 'number' ? Math.round(body.recentAverageWpm) : undefined,
    completedLessonCount:
      typeof body.completedLessonCount === 'number' ? body.completedLessonCount : 0,
  };

  try {
    const decisionsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const result = await decisionsAi.decisions.create({
      model: 'gemini-decision-1',
      input: [
        {
          type: 'text',
          text:
            'Typing practice session telemetry (JSON):\n' +
            JSON.stringify(telemetrySummary, null, 2),
        },
      ],
      questions: {
        ready_to_advance: {
          type: 'noul',
          instructions:
            'Has this typist demonstrated clean enough accuracy and control to advance to a harder lesson or higher speed tier?',
          criteria: {
            true_description:
              'Accuracy is at least 94%, rawToNetGap is small (<= 8 WPM), and consistencyPercent is solid (>= 72%).',
            false_description:
              'Accuracy is below 94%, rawToNetGap is large (> 8 WPM), or errors show clear mechanical hesitation.',
          },
        },
        primary_bottleneck: {
          type: 'choice',
          instructions:
            'Which single mechanical bottleneck is most limiting this typist based on the session telemetry?',
          criteria: {
            sloppy_speed:
              'High raw WPM with a notable rawToNetGap or accuracyPercent below 92% caused by rushing past errors.',
            finger_hesitation:
              'Specific keys in topMissedKeys or slowestKeys show repeated misses or slow latency (> 260ms).',
            rhythm_inconsistency:
              'Acceptable accuracy (>= 92%) but low consistencyPercent (< 75%), showing bursts followed by pauses.',
            punctuation_symbols:
              'Missed or slow keys are primarily punctuation, numbers, shift/capitals, or code symbols.',
            ready_for_speed_push:
              'High accuracy (>= 95%) and strong consistency (>= 80%) with few errors; ready to push raw velocity higher.',
          },
        },
        recommended_mode: {
          type: 'choice',
          instructions:
            'Which Keycraft training drill or game mode is the best next session for this typist?',
          criteria: {
            curriculum_home_row:
              'Beginner with netWpm < 28 or accuracyPercent < 88% who needs foundational home-row finger placement.',
            adaptive_weak_keys:
              'Specific letter misses or high per-key latency in topMissedKeys/slowestKeys needing Keybr-style targeted repetition.',
            ngram_rolls:
              'Solid accuracy (>= 92%) but moderate speed (30-65 WPM) or low consistency needing multi-letter bigram/trigram flow.',
            code_symbols:
              'Errors concentrated on punctuation, numbers, brackets, or capital letters.',
            velocity_sprint:
              'Clean mechanics (>= 95% accuracy) ready for a timed speed benchmark to raise net WPM.',
            starfall_defense:
              'Good foundational accuracy wanting fast single-word reflex pressure and hand-eye speed.',
            turbo_circuit:
              'Intermediate to advanced typist ready to sustain prose rhythm under competitive race pacing.',
            dungeon_scribe:
              'Needs accuracy composure and quick recovery under timed boss counter-spell pressure.',
          },
        },
        typing_mastery_tier: {
          type: 'score',
          instructions:
            'Rate the typist overall proficiency on the ordered 5-tier touch-typing mastery rubric.',
          criteria: MASTERY_RUBRIC,
        },
      },
    });

    const answers = result.answers;
    if (!answers) {
      return NextResponse.json(
        { error: 'Decisions API returned no answers.', promptFeedback: result.prompt_feedback },
        { status: 502 }
      );
    }

    const readyAns = answers.ready_to_advance;
    const bottleneckAns = answers.primary_bottleneck;
    const modeAns = answers.recommended_mode;
    const tierAns = answers.typing_mastery_tier;

    if (
      readyAns?.type !== 'noul' ||
      bottleneckAns?.type !== 'choice' ||
      modeAns?.type !== 'choice' ||
      tierAns?.type !== 'score'
    ) {
      return NextResponse.json(
        { error: 'Unexpected answer types returned by Decisions API.' },
        { status: 502 }
      );
    }

    const topTierKey = Object.entries(tierAns.probabilities).sort(([, a], [, b]) => b - a)[0]?.[0];
    const recMeta =
      RECOMMENDED_MODE_META[modeAns.choice] ?? RECOMMENDED_MODE_META.adaptive_weak_keys;

    const evaluation: CoachEvaluation = {
      readyToAdvance: {
        probability: readyAns.noul,
        confidence: readyAns.confidence,
        passed: readyAns.noul >= 0.55,
      },
      primaryBottleneck: {
        choice: bottleneckAns.choice,
        label: BOTTLENECK_LABELS[bottleneckAns.choice] ?? bottleneckAns.choice,
        confidence: bottleneckAns.confidence,
        probabilities: bottleneckAns.probabilities,
      },
      recommendedMode: {
        choice: modeAns.choice,
        label: recMeta.label,
        targetMode: recMeta.targetMode,
        targetLessonId: recMeta.targetLessonId,
        confidence: modeAns.confidence,
      },
      masteryTier: {
        score: tierAns.score,
        maxScore: MASTERY_RUBRIC.length - 1,
        normalized: tierAns.score / (MASTERY_RUBRIC.length - 1),
        topLevelLabel:
          (topTierKey ? tierAns.legend[topTierKey] : undefined) ??
          MASTERY_RUBRIC[Math.round(tierAns.score)] ??
          MASTERY_RUBRIC[1],
        confidence: tierAns.confidence,
        legend: tierAns.legend,
      },
    };

    return NextResponse.json({ evaluation });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Decisions API request failed.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
