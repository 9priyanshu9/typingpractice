'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRight, RotateCcw, Home, CheckCircle2, AlertTriangle, Loader2, Star, Sparkles } from 'lucide-react';
import type { CoachEvaluation, GameMode, SessionTelemetry, TypingProfile } from '@/lib/typing/types';
import { CURRICULUM_LESSONS } from '@/lib/typing/curriculum';
import { calculateXpGain } from '@/lib/typing/metrics';

interface ResultsAndCoachModalProps {
  session: SessionTelemetry;
  profile: TypingProfile;
  onPlayAgain: () => void;
  onLaunchMode: (mode: GameMode, lessonId?: string) => void;
  onDrillKeys?: (keys: string[]) => void;
  onReturnTitle: () => void;
}

export default function ResultsAndCoachModal({
  session,
  profile,
  onPlayAgain,
  onLaunchMode,
  onDrillKeys,
  onReturnTitle,
}: ResultsAndCoachModalProps) {
  const [evaluation, setEvaluation] = useState<CoachEvaluation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [evalNonce, setEvalNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const recentAvg =
      profile.history.length > 0
        ? Math.round(
            profile.history.slice(0, 6).reduce((sum, h) => sum + h.netWpm, 0) /
              Math.min(6, profile.history.length)
          )
        : session.netWpm;

    fetch('/api/coach/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: session.mode,
        subLabel: session.subLabel,
        netWpm: session.netWpm,
        rawWpm: session.rawWpm,
        accuracy: session.accuracy,
        consistency: session.consistency,
        durationSec: session.durationSec,
        errors: session.errors,
        maxStreak: session.maxStreak,
        topMissedKeys: session.topMissedKeys,
        slowestKeys: session.slowestKeys,
        recentAverageWpm: recentAvg,
        completedLessonCount: profile.completedLessons.length,
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Coach evaluation failed (HTTP ${res.status})`);
        }
        return data.evaluation as CoachEvaluation;
      })
      .then((ev) => {
        if (!cancelled) {
          setEvaluation(ev);
          setError(null);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to evaluate session.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id, evalNonce]);

  const runCoachEvaluation = () => {
    setLoading(true);
    setError(null);
    setEvalNonce((n) => n + 1);
  };

  // Build SVG WPM sparkline points
  const timeline = session.wpmTimeline.length >= 2 ? session.wpmTimeline : [session.netWpm, session.netWpm];
  const maxVal = Math.max(40, ...timeline);
  const sparkPoints = timeline
    .map((v, i) => {
      const x = (i / Math.max(1, timeline.length - 1)) * 280;
      const y = 58 - (v / maxVal) * 50;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const xpGained = calculateXpGain(
    session.correctChars,
    session.accuracy,
    session.starsEarned ?? 0
  );

  const nextLesson = (() => {
    if (!session.lessonId) return null;
    const idx = CURRICULUM_LESSONS.findIndex((l) => l.id === session.lessonId);
    if (idx >= 0 && idx + 1 < CURRICULUM_LESSONS.length) {
      return CURRICULUM_LESSONS[idx + 1];
    }
    return null;
  })();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Session results and coach evaluation"
      className="fixed inset-0 z-40 bg-[#0A0C10]/85 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-3xl bg-[#131720] border border-[#E08B3E]/30 rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Outcome Banner */}
        <div className="px-6 py-5 border-b border-[#F4F1EA]/10 flex flex-wrap items-center justify-between gap-4 bg-[#171B26]">
          <div>
            <div className="text-xs font-mono text-[#E08B3E]">
              {session.subLabel}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-3">
              <h2 className="font-display font-bold text-2xl text-[#F4F1EA]">
                {session.victory ? 'Run Complete' : 'Session Summary'}
              </h2>
              {typeof session.starsEarned === 'number' && (
                <div
                  className="flex items-center gap-1"
                  aria-label={`${session.starsEarned} out of 5 stars earned`}
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-4 h-4 ${
                        n <= (session.starsEarned ?? 0)
                          ? 'text-[#F4C97A] fill-[#F4C97A]'
                          : 'text-[#394153]'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="text-right font-mono text-xs flex flex-col items-end gap-1">
            <span className="inline-flex items-center gap-1 text-[#2BB673] font-semibold tabular-nums">
              <Sparkles className="w-3.5 h-3.5" />+{xpGained} XP
            </span>
            {session.waveOrStage && (
              <span className="text-[#A7A298] tabular-nums">
                {session.waveOrStage} · {session.durationSec}s
              </span>
            )}
          </div>
        </div>

        <div className="p-6 flex flex-col gap-6">
          {/* Core 4-Metric Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-4">
              <div className="text-[11px] font-mono text-[#A7A298]">NET WPM</div>
              <div className="mt-1 text-3xl font-mono font-bold tabular-nums text-[#E08B3E]">
                {session.netWpm}
              </div>
              <div className="mt-0.5 text-xs font-mono text-[#7C828F] tabular-nums">
                Raw {session.rawWpm} WPM
              </div>
            </div>

            <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-4">
              <div className="text-[11px] font-mono text-[#A7A298]">ACCURACY</div>
              <div className="mt-1 text-3xl font-mono font-bold tabular-nums text-[#2BB673]">
                {session.accuracy}%
              </div>
              <div className="mt-0.5 text-xs font-mono text-[#7C828F] tabular-nums">
                {session.errors} errors
              </div>
            </div>

            <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-4">
              <div className="text-[11px] font-mono text-[#A7A298]">CONSISTENCY</div>
              <div className="mt-1 text-3xl font-mono font-bold tabular-nums text-[#F4F1EA]">
                {session.consistency}%
              </div>
              <div className="mt-0.5 text-xs font-mono text-[#7C828F] tabular-nums">
                Max streak {session.maxStreak}
              </div>
            </div>

            <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-4">
              <div className="text-[11px] font-mono text-[#A7A298]">SCORE</div>
              <div className="mt-1 text-3xl font-mono font-bold tabular-nums text-[#F4C97A]">
                {session.score.toLocaleString()}
              </div>
              <div className="mt-0.5 text-xs font-mono text-[#7C828F] tabular-nums">
                Best {Math.max(profile.highScores[session.mode] ?? 0, session.score).toLocaleString()}
              </div>
            </div>
          </div>

          {/* Cadence Sparkline & Weak Keys Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-4">
              <div className="text-xs font-mono text-[#A7A298] mb-2">
                WPM Cadence Timeline
              </div>
              <svg viewBox="0 0 280 64" className="w-full h-16 overflow-visible">
                <line
                  x1="0"
                  y1="58"
                  x2="280"
                  y2="58"
                  stroke="rgba(244,241,234,0.12)"
                  strokeWidth="1"
                />
                <polyline
                  fill="none"
                  stroke="#E08B3E"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={sparkPoints}
                />
              </svg>
            </div>

            <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="text-xs font-mono text-[#A7A298]">
                  Keys Needing Attention
                </div>
                {onDrillKeys && session.topMissedKeys.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onDrillKeys(session.topMissedKeys.map((k) => k.key))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E08B3E]/18 hover:bg-[#E08B3E]/30 border border-[#E08B3E]/40 text-[11px] font-mono text-[#F4C97A] transition-colors whitespace-nowrap"
                  >
                    Drill Missed Keys
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
              {session.topMissedKeys.length === 0 ? (
                <div className="text-sm text-[#2BB673] font-medium pt-2">
                  Zero missed keys this run — spotless execution.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {session.topMissedKeys.map((item) => (
                    <div
                      key={item.key}
                      className="px-2.5 py-1.5 rounded-lg bg-[#1A1F2B] border border-[#E05252]/35 font-mono text-xs flex items-center gap-2"
                    >
                      <span className="text-[#F4F1EA] font-bold uppercase">
                        {item.key === ' ' ? 'SPACE' : item.key}
                      </span>
                      <span className="text-[#E05252] tabular-nums">
                        {item.misses} miss · {item.accuracy}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Calibrated Rubric & Decision Coach (Gemini Decision 1) */}
          <div className="bg-[#0F1218] border border-[#E08B3E]/30 rounded-xl p-4">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <h3 className="font-display font-semibold text-base text-[#F4F1EA]">
                  Calibrated Mastery Assessment
                </h3>
                <p className="text-xs text-[#A7A298]">
                  Rubric tiering, bottleneck classification, and next-drill routing
                </p>
              </div>
              <button
                type="button"
                onClick={runCoachEvaluation}
                disabled={loading}
                className="px-3 py-1.5 rounded-md bg-[#1B202B] hover:bg-[#252C3B] text-xs font-mono text-[#F4F1EA] disabled:opacity-50 transition-colors"
              >
                {loading ? 'Scoring...' : 'Re-evaluate'}
              </button>
            </div>

            {loading && (
              <div className="py-5 flex items-center justify-center gap-2.5 text-sm text-[#A7A298]">
                <Loader2 className="w-4 h-4 animate-spin text-[#E08B3E]" />
                <span>Evaluating speed, accuracy, and consistency rubric...</span>
              </div>
            )}

            {!loading && error && (
              <div className="p-3.5 rounded-lg bg-[#241519] border border-[#E05252]/40 flex items-start gap-2.5 text-xs text-[#F2B8B8]">
                <AlertTriangle className="w-4 h-4 text-[#E05252] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-[#F4F1EA]">Coach evaluation unavailable</div>
                  <div className="mt-0.5">{error}</div>
                </div>
              </div>
            )}

            {!loading && evaluation && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* 1. Readiness Gate (noul) */}
                <div className="bg-[#151923] rounded-lg p-3.5 border border-[#F4F1EA]/8">
                  <div className="text-[11px] font-mono text-[#A7A298]">
                    ADVANCEMENT READINESS
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        evaluation.readyToAdvance.passed ? 'text-[#2BB673]' : 'text-[#E08B3E]'
                      }`}
                    />
                    <span className="font-semibold text-sm text-[#F4F1EA]">
                      {evaluation.readyToAdvance.passed ? 'Ready to Advance' : 'Build Control First'}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 bg-[#232834] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.round(evaluation.readyToAdvance.probability * 100)}%`,
                        backgroundColor: evaluation.readyToAdvance.passed ? '#2BB673' : '#E08B3E',
                      }}
                    />
                  </div>
                  <div className="mt-1.5 text-[11px] font-mono text-[#9AA0AC] tabular-nums">
                    Probability {Math.round(evaluation.readyToAdvance.probability * 100)}% · Conf{' '}
                    {Math.round(evaluation.readyToAdvance.confidence * 100)}%
                  </div>
                </div>

                {/* 2. Primary Bottleneck (choice) */}
                <div className="bg-[#151923] rounded-lg p-3.5 border border-[#F4F1EA]/8">
                  <div className="text-[11px] font-mono text-[#A7A298]">
                    PRIMARY BOTTLENECK
                  </div>
                  <div className="mt-1.5 font-semibold text-sm text-[#F4F1EA] leading-snug">
                    {evaluation.primaryBottleneck.label}
                  </div>
                  <div className="mt-2 text-[11px] font-mono text-[#9AA0AC] tabular-nums">
                    Confidence {Math.round(evaluation.primaryBottleneck.confidence * 100)}%
                  </div>
                </div>

                {/* 3. Mastery Rubric Score (score) */}
                <div className="bg-[#151923] rounded-lg p-3.5 border border-[#F4F1EA]/8">
                  <div className="text-[11px] font-mono text-[#A7A298]">
                    RUBRIC MASTERY TIER
                  </div>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="text-xl font-mono font-bold tabular-nums text-[#F4C97A]">
                      {evaluation.masteryTier.score.toFixed(1)}
                    </span>
                    <span className="text-xs font-mono text-[#9AA0AC]">
                      / {evaluation.masteryTier.maxScore}.0
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-[#D9D4CA] line-clamp-2">
                    {evaluation.masteryTier.topLevelLabel.split(':')[0]}
                  </div>
                </div>
              </div>
            )}

            {/* One-Click Recommended Drill Action */}
            {!loading && evaluation && (
              <div className="mt-3 pt-3 border-t border-[#F4F1EA]/8 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#C8C3B9]">
                  Recommended next step:{' '}
                  <strong className="text-[#F4F1EA]">
                    {evaluation.recommendedMode.label}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onLaunchMode(
                      evaluation.recommendedMode.targetMode,
                      evaluation.recommendedMode.targetLessonId
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E08B3E] hover:bg-[#EB9B52] text-[#0F1116] font-semibold text-xs transition-colors whitespace-nowrap"
                >
                  Launch Recommended Drill
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Primary Modal Footer CTAs */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onReturnTitle}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1B202B] hover:bg-[#252C3B] text-sm font-medium text-[#F4F1EA] transition-colors whitespace-nowrap"
            >
              <Home className="w-4 h-4" />
              Title Screen
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={onPlayAgain}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${
                  nextLesson
                    ? 'bg-[#1B202B] hover:bg-[#252C3B] text-[#F4F1EA] border border-[#F4F1EA]/12'
                    : 'bg-[#E08B3E] hover:bg-[#EB9B52] text-[#0F1116]'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>

              {nextLesson && (
                <button
                  type="button"
                  onClick={() => onLaunchMode('lessons', nextLesson.id)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E08B3E] hover:bg-[#EB9B52] text-sm font-bold text-[#0F1116] transition-colors whitespace-nowrap"
                >
                  Next: {nextLesson.title}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
