'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Eye, EyeOff, Flame, Star, Hand, Timer, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { CURRICULUM_LESSONS } from '@/lib/typing/curriculum';
import {
  calculateAccuracy,
  calculateConsistency,
  calculateLessonStars,
  calculateNetWpm,
  calculateRawWpm,
  generateAdaptiveDrill,
  generateTargetedDrillFromKeys,
  getKeyMasteryProgress,
} from '@/lib/typing/metrics';
import { soundEngine } from '@/lib/typing/sound';
import type { KeyStat, LessonDef, SessionTelemetry, TypingProfile } from '@/lib/typing/types';
import VisualKeyboard from './VisualKeyboard';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');
const NUM_SYM_STRIP = [
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '0',
  '!', '@', '#', '$', '%', '^', '&', '*', '(', ')',
  '-', '=', '[', ']', ';', '/',
];
type MetronomeSetting = 0 | 40 | 60 | 80;

function renderTextSegment(text: string, isTyped: boolean) {
  return text.split('').map((ch, idx) => {
    if (ch === '\t') {
      return (
        <span
          key={idx}
          className={`inline-block mr-3 ${isTyped ? 'text-[#2BB673]/65' : 'text-[#5E6573]'}`}
        >
          ⇥
        </span>
      );
    }
    if (ch === '\n') {
      return (
        <React.Fragment key={idx}>
          <span className={isTyped ? 'text-[#2BB673]/65' : 'text-[#5E6573]'}>↵</span>
          {'\n'}
        </React.Fragment>
      );
    }
    return <React.Fragment key={idx}>{ch}</React.Fragment>;
  });
}

interface CurriculumStudioProps {
  profile: TypingProfile;
  paused: boolean;
  runKey: number;
  initialLessonId?: string;
  customFocusKeys?: string[];
  onOpenPostureGuide?: () => void;
  onFinish: (telemetry: SessionTelemetry, keyStats: Record<string, KeyStat>) => void;
}

export default function CurriculumStudio({
  profile,
  paused,
  runKey,
  initialLessonId,
  customFocusKeys,
  onOpenPostureGuide,
  onFinish,
}: CurriculumStudioProps) {
  const [selectedId, setSelectedId] = useState<string>(
    initialLessonId ?? CURRICULUM_LESSONS[0].id
  );
  const [mistakeKeys, setMistakeKeys] = useState<string[]>(customFocusKeys ?? []);
  const [phaseFilter, setPhaseFilter] = useState<number | 'all'>('all');
  const [metronomeWpm, setMetronomeWpm] = useState<MetronomeSetting>(0);
  const [drillSeed, setDrillSeed] = useState(1);
  const [kbMode, setKbMode] = useState<'guide' | 'heatmap'>('guide');
  const [stripOverride, setStripOverride] = useState<'auto' | 'alpha' | 'symbols'>('auto');
  const [showKeyboard, setShowKeyboard] = useState(true);
  const [showHands, setShowHands] = useState(true);

  const activeLesson: LessonDef = useMemo(() => {
    return CURRICULUM_LESSONS.find((l) => l.id === selectedId) ?? CURRICULUM_LESSONS[0];
  }, [selectedId]);

  const adaptiveResult = useMemo(() => {
    if (mistakeKeys.length > 0) {
      return generateTargetedDrillFromKeys(mistakeKeys, 20, runKey * 31 + drillSeed * 17);
    }
    if (!activeLesson.isAdaptive) return null;
    return generateAdaptiveDrill(profile.keyStats, 22, runKey * 31 + drillSeed * 17);
  }, [mistakeKeys, activeLesson.isAdaptive, profile.keyStats, runKey, drillSeed]);

  const targetText = adaptiveResult ? adaptiveResult.text : activeLesson.text;
  const focusKeys = adaptiveResult ? adaptiveResult.targetKeys : activeLesson.focusKeys;

  const [typedIndex, setTypedIndex] = useState(0);
  const typedIndexRef = useRef(0);
  const [errorFlash, setErrorFlash] = useState(false);
  const [wrongKeyNote, setWrongKeyNote] = useState<string | null>(null);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [lastKeyFlash, setLastKeyFlash] = useState<{
    key: string;
    hit: boolean;
    seq: number;
  } | null>(null);
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAcc, setLiveAcc] = useState(100);
  const [liveStreak, setLiveStreak] = useState(0);
  const [liveErrors, setLiveErrors] = useState(0);

  const pausedRef = useRef(paused);
  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    pausedRef.current = paused;
    onFinishRef.current = onFinish;
  }, [paused, onFinish]);

  const stateRef = useRef({
    startedAt: 0,
    lastKeyTime: 0,
    correctChars: 0,
    totalChars: 0,
    errors: 0,
    streak: 0,
    maxStreak: 0,
    charsThisSec: 0,
    wpmTimeline: [] as number[],
    keyStats: {} as Record<string, KeyStat>,
    finished: false,
  });

  const resetLessonProgress = () => {
    typedIndexRef.current = 0;
    setTypedIndex(0);
    setErrorFlash(false);
    setWrongKeyNote(null);
    setLiveWpm(0);
    setLiveAcc(100);
    setLiveStreak(0);
    setLiveErrors(0);
    setLastKeyFlash(null);
    stateRef.current = {
      startedAt: 0,
      lastKeyTime: 0,
      correctChars: 0,
      totalChars: 0,
      errors: 0,
      streak: 0,
      maxStreak: 0,
      charsThisSec: 0,
      wpmTimeline: [],
      keyStats: {},
      finished: false,
    };
  };

  const selectLesson = (id: string) => {
    setMistakeKeys([]);
    setStripOverride('auto');
    setSelectedId(id);
    resetLessonProgress();
  };

  const regenerateAdaptive = () => {
    setDrillSeed((n) => n + 1);
    resetLessonProgress();
  };

  // Optional Cadence Metronome beat (1 beat per 2 chars at target WPM)
  useEffect(() => {
    if (metronomeWpm <= 0) return;
    const msPerBeat = Math.max(180, Math.round(60000 / (metronomeWpm * 2.5)));
    let beatCount = 0;
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (pausedRef.current || s.startedAt === 0 || s.finished) return;
      beatCount += 1;
      soundEngine.playMetronomeTick(beatCount % 4 === 1);
    }, msPerBeat);
    return () => window.clearInterval(id);
  }, [metronomeWpm]);

  // 1-second WPM cadence sampler
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (pausedRef.current || s.startedAt === 0 || s.finished) return;
      s.wpmTimeline.push(Math.round((s.charsThisSec / 5) * 60));
      s.charsThisSec = 0;
      setLiveWpm(calculateNetWpm(s.correctChars, performance.now() - s.startedAt));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Keyboard listener
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (typeof ev.getModifierState === 'function') {
        setCapsLockOn(ev.getModifierState('CapsLock'));
      }
      if (pausedRef.current || stateRef.current.finished) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      let pressed: string | null = null;
      if (ev.key === 'Enter') {
        pressed = '\n';
      } else if (ev.key === 'Tab') {
        pressed = '\t';
      } else if (ev.key.length === 1) {
        pressed = ev.key;
      }
      if (pressed === null) return;
      ev.preventDefault();

      const s = stateRef.current;
      const now = performance.now();
      if (s.startedAt === 0) s.startedAt = now;
      const latency = s.lastKeyTime > 0 ? now - s.lastKeyTime : 0;
      s.lastKeyTime = now;

      const prevIdx = typedIndexRef.current;
      if (prevIdx >= targetText.length) return;
      const expected = targetText[prevIdx];
      const k = expected === '\n' ? 'enter' : expected === '\t' ? 'tab' : expected.toLowerCase();
      if (!s.keyStats[k]) {
        s.keyStats[k] = { key: k, hits: 0, misses: 0, totalLatencyMs: 0, samples: 0 };
      }
      s.totalChars += 1;

      if (pressed === expected) {
        s.correctChars += 1;
        s.charsThisSec += 1;
        s.streak += 1;
        s.maxStreak = Math.max(s.maxStreak, s.streak);
        s.keyStats[k].hits += 1;
        if (latency > 15 && latency < 2500) {
          s.keyStats[k].totalLatencyMs += latency;
          s.keyStats[k].samples += 1;
        }

        const nextIdx = prevIdx + 1;
        typedIndexRef.current = nextIdx;
        setTypedIndex(nextIdx);
        setErrorFlash(false);
        setWrongKeyNote(null);
        const flashKey = expected === '\n' ? 'Enter' : expected === '\t' ? 'Tab' : expected;
        setLastKeyFlash({ key: flashKey, hit: true, seq: now });
        setLiveWpm(calculateNetWpm(s.correctChars, now - s.startedAt));
        setLiveAcc(calculateAccuracy(s.correctChars, s.totalChars));
        setLiveStreak(s.streak);
        soundEngine.playKeyHit(s.streak);

        if (nextIdx >= targetText.length && !s.finished) {
          s.finished = true;
          const elapsedMs = Math.max(500, now - s.startedAt);
          const netWpm = calculateNetWpm(s.correctChars, elapsedMs);
          const rawWpm = calculateRawWpm(s.totalChars, elapsedMs);
          const acc = calculateAccuracy(s.correctChars, s.totalChars);
          const consistency = calculateConsistency(s.wpmTimeline);
          const starsEarned = calculateLessonStars(
            netWpm,
            acc,
            activeLesson.targetWpm,
            activeLesson.targetAccuracy
          );
          const passed = starsEarned >= 3;

          const topMissedKeys = Object.values(s.keyStats)
            .filter((st) => st.misses > 0)
            .map((st) => ({
              key: st.key,
              misses: st.misses,
              accuracy: Math.round((st.hits / Math.max(1, st.hits + st.misses)) * 100),
            }))
            .sort((a, b) => b.misses - a.misses)
            .slice(0, 5);

          const slowestKeys = Object.values(s.keyStats)
            .filter((st) => st.samples > 0)
            .map((st) => ({
              key: st.key,
              avgMs: Math.round(st.totalLatencyMs / st.samples),
            }))
            .sort((a, b) => b.avgMs - a.avgMs)
            .slice(0, 5);

          soundEngine.playVictory();
          window.setTimeout(() => {
            onFinishRef.current(
              {
                id: `lesson-${Date.now()}`,
                timestamp: Date.now(),
                mode: 'lessons',
                subLabel: `${activeLesson.title}`,
                victory: passed,
                netWpm,
                rawWpm,
                accuracy: acc,
                consistency,
                score: Math.round(netWpm * 15 + acc * 10 + starsEarned * 100),
                durationSec: Math.max(1, Math.round(elapsedMs / 1000)),
                correctChars: s.correctChars,
                totalChars: s.totalChars,
                errors: s.errors,
                maxStreak: s.maxStreak,
                waveOrStage: `Goal: ${activeLesson.targetWpm} WPM · ${activeLesson.targetAccuracy}%`,
                wpmTimeline: s.wpmTimeline,
                topMissedKeys,
                slowestKeys,
                lessonId: activeLesson.id,
                starsEarned,
              },
              s.keyStats
            );
          }, 220);
        }
      } else {
        s.errors += 1;
        s.streak = 0;
        s.keyStats[k].misses += 1;
        setErrorFlash(true);
        const missFlashKey = ev.key === 'Enter' ? 'Enter' : ev.key === 'Tab' ? 'Tab' : ev.key;
        const fmtKey = (ch: string) =>
          ch === '\n' ? 'Enter' : ch === '\t' ? 'Tab' : ch === ' ' ? 'Space' : ch;
        setWrongKeyNote(`Pressed ${fmtKey(pressed)} — expected ${fmtKey(expected)}`);
        setLastKeyFlash({ key: missFlashKey, hit: false, seq: now });
        setLiveAcc(calculateAccuracy(s.correctChars, s.totalChars));
        setLiveStreak(0);
        setLiveErrors(s.errors);
        soundEngine.playKeyMiss();
      }
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      if (typeof ev.getModifierState === 'function') {
        setCapsLockOn(ev.getModifierState('CapsLock'));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [targetText, activeLesson]);

  const progressPct = Math.round((typedIndex / targetText.length) * 100);
  const expectedChar = targetText[typedIndex];
  const hasMultiline = targetText.includes('\n');
  const activeStrip: 'alpha' | 'symbols' =
    stripOverride !== 'auto'
      ? stripOverride
      : activeLesson.phase === 4 || activeLesson.id === 'p4-code-ts'
        ? 'symbols'
        : 'alpha';
  const stripKeys = activeStrip === 'symbols' ? NUM_SYM_STRIP : ALPHABET;

  const groupedPhases = useMemo(() => {
    const map = new Map<number, { title: string; lessons: LessonDef[] }>();
    for (const l of CURRICULUM_LESSONS) {
      if (phaseFilter !== 'all' && l.phase !== phaseFilter) continue;
      if (!map.has(l.phase)) {
        map.set(l.phase, { title: l.phaseTitle, lessons: [] });
      }
      map.get(l.phase)!.lessons.push(l);
    }
    return Array.from(map.entries());
  }, [phaseFilter]);

  const totalStarsEarned = Object.values(profile.lessonStars ?? {}).reduce((s, n) => s + n, 0);
  const maxStars = CURRICULUM_LESSONS.length * 5;

  const activeIdx = CURRICULUM_LESSONS.findIndex((l) => l.id === activeLesson.id);
  const prevLesson = activeIdx > 0 ? CURRICULUM_LESSONS[activeIdx - 1] : null;
  const nextLesson =
    activeIdx >= 0 && activeIdx < CURRICULUM_LESSONS.length - 1
      ? CURRICULUM_LESSONS[activeIdx + 1]
      : null;

  const cycleMetronome = () => {
    const order: MetronomeSetting[] = [0, 40, 60, 80];
    setMetronomeWpm(order[(order.indexOf(metronomeWpm) + 1) % order.length]);
  };

  return (
    <div className="w-full h-full flex bg-[#0F1116] pt-14 overflow-hidden select-none">
      {/* Left Curriculum Sidebar */}
      <aside className="hidden lg:flex w-80 shrink-0 flex-col border-r border-[#F4F1EA]/10 bg-[#12151C] overflow-y-auto p-4 pb-14 gap-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-base text-[#F4F1EA]">
              {CURRICULUM_LESSONS.length}-Lesson Curriculum
            </h2>
            <p className="mt-0.5 text-xs text-[#A7A298] tabular-nums">
              {profile.completedLessons.length} / {CURRICULUM_LESSONS.length} done · {totalStarsEarned} / {maxStars} ★
            </p>
          </div>
          {onOpenPostureGuide && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPostureGuide();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1B202B] hover:bg-[#252D3D] border border-[#E08B3E]/30 text-[11px] font-mono text-[#F4C97A] transition-colors shrink-0"
            >
              <Hand className="w-3.5 h-3.5" />
              Guide
            </button>
          )}
        </div>

        {/* Phase Quick-Filter Row */}
        <div className="flex flex-wrap items-center gap-1">
          {(['all', 1, 2, 3, 4, 5, 6] as const).map((pf) => (
            <button
              key={String(pf)}
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setPhaseFilter(pf);
              }}
              className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors ${
                phaseFilter === pf
                  ? 'bg-[#E08B3E] text-[#0F1116] font-bold'
                  : 'bg-[#191E29] text-[#9AA0AC] hover:text-[#F4F1EA]'
              }`}
            >
              {pf === 'all' ? 'All' : `P${pf}`}
            </button>
          ))}
        </div>

        {groupedPhases.map(([phase, group]) => (
          <div key={phase} className="flex flex-col gap-1">
            <div className="text-[11px] font-mono text-[#A7A298] px-2 pb-1">
              {group.title}
            </div>
            {group.lessons.map((lesson) => {
              const active = lesson.id === activeLesson.id;
              const stars = profile.lessonStars?.[lesson.id] ?? 0;
              return (
                <button
                  key={lesson.id}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    selectLesson(lesson.id);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg transition-colors flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-[#E08B3E]/16 border border-[#E08B3E]/45 text-[#F4F1EA]'
                      : 'bg-transparent border border-transparent hover:bg-[#1B202B] text-[#C8C3B9]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{lesson.title}</div>
                    <div className="text-[10px] font-mono text-[#A7A298] tabular-nums">
                      Goal {lesson.targetWpm} WPM · {lesson.targetAccuracy}%
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0" aria-label={`${stars} of 5 stars`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-2.5 h-2.5 ${
                          n <= stars
                            ? 'text-[#F4C97A] fill-[#F4C97A]'
                            : 'text-[#3A404D]'
                        }`}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        ))}
      </aside>

      {/* Main Lesson & Interactive Keyboard + Visual Hands Stage */}
      <main className="flex-1 flex flex-col justify-between px-5 py-2.5 lg:px-8 lg:py-3 overflow-y-auto">
        <div className="max-w-4xl w-full mx-auto flex flex-col gap-2.5">
          {/* Mobile / Compact Lesson Picker */}
          <div className="lg:hidden flex items-center gap-2">
            <label htmlFor="lesson-select" className="text-xs font-mono text-[#A7A298] shrink-0">
              Lesson
            </label>
            <select
              id="lesson-select"
              value={activeLesson.id}
              onChange={(e) => {
                e.currentTarget.blur();
                selectLesson(e.target.value);
              }}
              className="flex-1 bg-[#161A22] border border-[#F4F1EA]/15 rounded-lg px-3 py-2 text-sm text-[#F4F1EA]"
            >
              {CURRICULUM_LESSONS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          </div>

          {/* Lesson Header + Live Readouts */}
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#F4F1EA]/10 pb-2">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-mono text-[#E08B3E]">
                <span>
                  {mistakeKeys.length > 0
                    ? 'Targeted Mistake-Replay Drill'
                    : activeLesson.phaseTitle}
                </span>
                <div className="inline-flex items-center gap-0.5 ml-1">
                  <button
                    type="button"
                    tabIndex={-1}
                    disabled={!prevLesson}
                    aria-label="Previous lesson"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      if (prevLesson) selectLesson(prevLesson.id);
                    }}
                    className="p-0.5 rounded bg-[#1B202B] hover:bg-[#252D3D] disabled:opacity-30 text-[#F4F1EA] transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    disabled={!nextLesson}
                    aria-label="Next lesson"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      if (nextLesson) selectLesson(nextLesson.id);
                    }}
                    className="p-0.5 rounded bg-[#1B202B] hover:bg-[#252D3D] disabled:opacity-30 text-[#F4F1EA] transition-colors"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <h1 className="mt-0.5 font-display font-bold text-xl sm:text-2xl text-[#F4F1EA]">
                {mistakeKeys.length > 0
                  ? `Missed-Key Forge (${mistakeKeys.map((k) => k.toUpperCase()).join(' ')})`
                  : activeLesson.title}
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm text-[#A7A298]">
                {mistakeKeys.length > 0
                  ? 'Auto-generated targeted drill isolating the exact keys you missed in your last session.'
                  : activeLesson.subtitle}
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-[10px] font-mono text-[#A7A298]">NET WPM</div>
                <div className="text-2xl font-mono font-bold tabular-nums text-[#F4F1EA] leading-none">
                  {liveWpm}
                </div>
              </div>
              <div className="h-7 w-px bg-[#F4F1EA]/10" />
              <div className="text-right">
                <div className="text-[10px] font-mono text-[#A7A298]">ACCURACY</div>
                <div className="text-2xl font-mono font-bold tabular-nums text-[#2BB673] leading-none">
                  {liveAcc}%
                </div>
              </div>
              <div className="h-7 w-px bg-[#F4F1EA]/10" />
              <div className="text-right">
                <div className="text-[10px] font-mono text-[#A7A298]">STREAK</div>
                <div className="text-2xl font-mono font-bold tabular-nums text-[#F4C97A] leading-none">
                  {liveStreak}
                </div>
              </div>
              <div className="h-7 w-px bg-[#F4F1EA]/10 hidden sm:block" />
              <div className="text-right hidden sm:block">
                <div className="text-[10px] font-mono text-[#A7A298]">ERRORS</div>
                <div className={`text-2xl font-mono font-bold tabular-nums leading-none ${liveErrors > 0 ? 'text-[#E05252]' : 'text-[#9AA0AC]'}`}>
                  {liveErrors}
                </div>
              </div>
              <div className="h-7 w-px bg-[#F4F1EA]/10" />
              <div className="text-right">
                <div className="text-[10px] font-mono text-[#A7A298]">PROGRESS</div>
                <div className="text-2xl font-mono font-bold tabular-nums text-[#E08B3E] leading-none">
                  {progressPct}%
                </div>
              </div>
            </div>
          </div>

          {/* Keybr-Style A-Z Mastery Strip + Controls */}
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#A7A298]">
              <span className="inline-flex flex-wrap items-center gap-2">
                <span>
                  Focus keys:{' '}
                  <strong className="text-[#F4F1EA]">
                    {focusKeys.join(' ')}
                  </strong>
                </span>
                {capsLockOn && (
                  <span className="bg-[#3A2712]/95 border border-[#F4C97A] rounded px-1.5 py-0.5 text-[10px] font-bold text-[#F4C97A]">
                    CAPS LOCK ON
                  </span>
                )}
                {wrongKeyNote && (
                  <span className="text-[#F29B9B] font-semibold">
                    · {wrongKeyNote}
                  </span>
                )}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(activeLesson.isAdaptive || mistakeKeys.length > 0) && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      regenerateAdaptive();
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1B202B] hover:bg-[#242B3A] text-[#F4F1EA] text-xs transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    New Words
                  </button>
                )}
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    cycleMetronome();
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors tabular-nums ${
                    metronomeWpm > 0
                      ? 'bg-[#4EA8DE]/18 text-[#8CD0F7] border border-[#4EA8DE]/45'
                      : 'bg-[#1B202B] text-[#A7A298] hover:text-[#F4F1EA]'
                  }`}
                >
                  <Timer className="w-3.5 h-3.5" />
                  Beat: {metronomeWpm > 0 ? `${metronomeWpm}` : 'Off'}
                </button>
                {onOpenPostureGuide && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onOpenPostureGuide();
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1B202B] hover:bg-[#242B3A] border border-[#E08B3E]/30 text-[#F4C97A] text-xs transition-colors"
                  >
                    <Hand className="w-3.5 h-3.5" />
                    Finger Map
                  </button>
                )}
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setShowHands((v) => !v);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors ${
                    showHands
                      ? 'bg-[#E08B3E]/18 text-[#F4C97A] border border-[#E08B3E]/40'
                      : 'bg-[#1B202B] text-[#A7A298] hover:text-[#F4F1EA]'
                  }`}
                >
                  Hands: {showHands ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setKbMode((m) => (m === 'guide' ? 'heatmap' : 'guide'));
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1B202B] hover:bg-[#242B3A] text-[#F4F1EA] text-xs transition-colors"
                >
                  <Flame className="w-3.5 h-3.5 text-[#E08B3E]" />
                  {kbMode === 'guide' ? 'Heatmap' : 'Finger Guide'}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setStripOverride(activeStrip === 'alpha' ? 'symbols' : 'alpha');
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1B202B] hover:bg-[#242B3A] text-[#F4F1EA] text-xs transition-colors"
                >
                  {activeStrip === 'alpha' ? '0–9 & Sym' : 'A–Z Strip'}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Reset current lesson"
                  title="Reset lesson progress"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    resetLessonProgress();
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#1B202B] hover:bg-[#242B3A] text-[#A7A298] hover:text-[#F4F1EA] text-xs transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setShowKeyboard((v) => !v);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1B202B] hover:bg-[#242B3A] text-[#F4F1EA] text-xs transition-colors"
                >
                  {showKeyboard ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {showKeyboard ? 'Hide Keys' : 'Show Keys'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-13 sm:grid-cols-26 gap-1">
              {stripKeys.map((glyph) => {
                const mastery = getKeyMasteryProgress(profile.keyStats[glyph]);
                const isFocus = focusKeys.some((k) => k.toLowerCase() === glyph);
                return (
                  <div
                    key={glyph}
                    title={`${glyph.toUpperCase()}: ${mastery}% mastery`}
                    className={`h-6 rounded border flex flex-col items-center justify-center font-mono text-[10px] relative overflow-hidden ${
                      isFocus
                        ? 'border-[#E08B3E]/70 text-[#F4F1EA] font-bold'
                        : 'border-[#F4F1EA]/10 text-[#9AA0AC]'
                    }`}
                  >
                    <div
                      className="absolute inset-x-0 bottom-0 bg-[#2BB673]/30"
                      style={{ height: `${mastery}%` }}
                    />
                    <span className="relative z-10 uppercase">{glyph}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Crisp Typing Stream (supports single-line & multi-line Enter/Tab code lessons) */}
          <div
            data-testid="lesson-typing-stream"
            className={`relative overflow-hidden px-5 py-3 rounded-xl bg-[#141821] border font-mono whitespace-pre-wrap tracking-wide transition-colors duration-150 ${
              hasMultiline
                ? 'text-lg sm:text-xl leading-relaxed'
                : 'text-xl sm:text-2xl leading-relaxed'
            } ${errorFlash ? 'border-[#E05252]' : 'border-[#F4F1EA]/12'}`}
          >
            {/* Slim Brass Completion Bar */}
            <div className="absolute inset-x-0 top-0 h-[3px] bg-[#1F2533]">
              <div
                className="h-full bg-[#E08B3E] transition-all duration-100"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <span className="text-[#2BB673]">
              {renderTextSegment(targetText.slice(0, typedIndex), true)}
            </span>
            {typedIndex < targetText.length && (
              <>
                <span
                  className={`rounded-sm ${
                    targetText[typedIndex] === '\t' ? 'px-1.5 mr-2' : 'px-0.5'
                  } ${
                    errorFlash
                      ? 'bg-[#E05252] text-[#0F1116]'
                      : 'bg-[#E08B3E] text-[#0F1116] font-bold'
                  }`}
                >
                  {targetText[typedIndex] === ' '
                    ? '␣'
                    : targetText[typedIndex] === '\n'
                      ? '↵'
                      : targetText[typedIndex] === '\t'
                        ? '⇥'
                        : targetText[typedIndex]}
                </span>
                {targetText[typedIndex] === '\n' ? '\n' : null}
              </>
            )}
            <span className="text-[#949AA6]">
              {renderTextSegment(targetText.slice(typedIndex + 1), false)}
            </span>
          </div>

          {/* Tactile Visual Keyboard + Animated Visual Hands */}
          {showKeyboard && (
            <div>
              <VisualKeyboard
                expectedChar={expectedChar}
                lastKeyFlash={lastKeyFlash}
                keyStats={profile.keyStats}
                mode={kbMode}
                showFingerZones
                showHands={showHands}
                compact
              />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
