'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, FileText, Timer } from 'lucide-react';
import { generateSprintText } from '@/lib/typing/curriculum';
import {
  calculateAccuracy,
  calculateConsistency,
  calculateNetWpm,
  calculateRawWpm,
  getDailyChallengeSeed,
} from '@/lib/typing/metrics';
import { soundEngine } from '@/lib/typing/sound';
import type { CaretStyle, KeyStat, SessionTelemetry, TypingProfile } from '@/lib/typing/types';
import VisualKeyboard from './VisualKeyboard';

type SprintRule = 'time' | 'words';
type LexiconKind = 'common' | 'advanced' | 'quotes' | 'code' | 'symbols' | 'daily' | 'custom';
type PaceTarget = number;

interface VelocitySprintProps {
  profile: TypingProfile;
  paused: boolean;
  runKey: number;
  onCaretStyleChange?: (style: CaretStyle) => void;
  onFinish: (telemetry: SessionTelemetry, keyStats: Record<string, KeyStat>) => void;
}

const DEFAULT_CUSTOM_TEXT =
  'Paste any paragraph, essay, speech, or code snippet here to practice real-world typing rhythm at your own pace.';

export default function VelocitySprint({
  profile,
  paused,
  runKey,
  onCaretStyleChange,
  onFinish,
}: VelocitySprintProps) {
  const [rule, setRule] = useState<SprintRule>('time');
  const [timeLimit, setTimeLimit] = useState<15 | 30 | 60>(30);
  const [wordTarget, setWordTarget] = useState<15 | 30 | 50>(30);
  const [lexicon, setLexicon] = useState<LexiconKind>('common');
  const [punctuation, setPunctuation] = useState(false);
  const [numbers, setNumbers] = useState(false);
  const [caps, setCaps] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [strictStop, setStrictStop] = useState(false);
  const [showKb, setShowKb] = useState(false);
  const [paceWpm, setPaceWpm] = useState<PaceTarget>(0);
  const [metronomeWpm, setMetronomeWpm] = useState<PaceTarget>(0);
  const [caretStyle, setCaretStyle] = useState<CaretStyle>(profile.caretStyle ?? 'block');
  const [customDraft, setCustomDraft] = useState(DEFAULT_CUSTOM_TEXT);
  const [customActiveText, setCustomActiveText] = useState(DEFAULT_CUSTOM_TEXT);
  const [editingCustom, setEditingCustom] = useState(false);
  const [seedTick, setSeedTick] = useState(1);

  const promptText = useMemo(() => {
    if (lexicon === 'custom') {
      const cleaned = customActiveText.replace(/\s+/g, ' ').trim();
      return cleaned.length > 0 ? cleaned : DEFAULT_CUSTOM_TEXT;
    }
    if (lexicon === 'daily') {
      return generateSprintText({
        wordCount: 55,
        lexicon: 'advanced',
        punctuation: true,
        numbers: false,
        seed: getDailyChallengeSeed(),
      });
    }
    const count = rule === 'time' ? Math.max(45, timeLimit * 2) : wordTarget;
    return generateSprintText({
      wordCount: count,
      lexicon,
      punctuation,
      numbers,
      caps,
      seed: ((runKey + 1) * 0.137 + seedTick * 0.293) % 1,
    });
  }, [rule, timeLimit, wordTarget, lexicon, punctuation, numbers, caps, runKey, seedTick, customActiveText]);

  const [typedIndex, setTypedIndex] = useState(0);
  const typedIndexRef = useRef(0);
  const [ghostIndex, setGhostIndex] = useState(0);
  const [errorIndices, setErrorIndices] = useState<Set<number>>(new Set());
  const [timeLeft, setTimeLeft] = useState<number>(timeLimit);
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveRaw, setLiveRaw] = useState(0);
  const [liveAcc, setLiveAcc] = useState(100);
  const [liveStreak, setLiveStreak] = useState(0);
  const [lastFlash, setLastFlash] = useState<{ key: string; hit: boolean; seq: number } | null>(
    null
  );

  const pausedRef = useRef(paused);
  const onFinishRef = useRef(onFinish);
  const editingCustomRef = useRef(editingCustom);
  useEffect(() => {
    pausedRef.current = paused;
    onFinishRef.current = onFinish;
    editingCustomRef.current = editingCustom;
  }, [paused, onFinish, editingCustom]);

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

  const resetSprint = (nextTimeLimit = timeLimit) => {
    typedIndexRef.current = 0;
    setTypedIndex(0);
    setGhostIndex(0);
    setErrorIndices(new Set());
    setTimeLeft(nextTimeLimit);
    setLiveWpm(0);
    setLiveRaw(0);
    setLiveAcc(100);
    setLiveStreak(0);
    setLastFlash(null);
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

  const finishNow = (elapsedMsOverride?: number) => {
    const s = stateRef.current;
    if (s.finished) return;
    s.finished = true;

    const elapsedMs = Math.max(
      1000,
      elapsedMsOverride ?? (s.startedAt > 0 ? performance.now() - s.startedAt : 1000)
    );
    const netWpm = calculateNetWpm(s.correctChars, elapsedMs);
    const rawWpm = calculateRawWpm(s.totalChars, elapsedMs);
    const acc = calculateAccuracy(s.correctChars, s.totalChars);
    const consistency = calculateConsistency(s.wpmTimeline);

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
    onFinishRef.current(
      {
        id: `sprint-${Date.now()}`,
        timestamp: Date.now(),
        mode: 'sprint',
        subLabel:
          lexicon === 'custom'
            ? 'Custom Text Practice'
            : rule === 'time'
              ? `${timeLimit}s Sprint · ${lexicon}`
              : `${wordTarget} Words · ${lexicon}`,
        victory: acc >= 92,
        netWpm,
        rawWpm,
        accuracy: acc,
        consistency,
        score: netWpm,
        durationSec: Math.max(1, Math.round(elapsedMs / 1000)),
        correctChars: s.correctChars,
        totalChars: s.totalChars,
        errors: s.errors,
        maxStreak: s.maxStreak,
        waveOrStage:
          paceWpm > 0
            ? `Pace Goal ${paceWpm} WPM`
            : rule === 'time'
              ? `${timeLimit}s Test`
              : `${wordTarget} Words`,
        wpmTimeline: s.wpmTimeline,
        topMissedKeys,
        slowestKeys,
      },
      s.keyStats
    );
  };

  // Ghost Pace Caret ticker (10Hz smooth progression)
  useEffect(() => {
    if (paceWpm <= 0) return;
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (pausedRef.current || editingCustomRef.current || s.startedAt === 0 || s.finished) return;
      const elapsedSec = (performance.now() - s.startedAt) / 1000;
      const charsPerSec = (paceWpm * 5) / 60;
      setGhostIndex(Math.min(promptText.length - 1, Math.floor(elapsedSec * charsPerSec)));
    }, 100);
    return () => window.clearInterval(id);
  }, [paceWpm, promptText.length]);

  // 1-second timer & WPM cadence sampler
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (pausedRef.current || editingCustomRef.current || s.startedAt === 0 || s.finished) return;

      const elapsedMs = performance.now() - s.startedAt;
      s.wpmTimeline.push(Math.round((s.charsThisSec / 5) * 60));
      s.charsThisSec = 0;

      setLiveWpm(calculateNetWpm(s.correctChars, elapsedMs));
      setLiveRaw(calculateRawWpm(s.totalChars, elapsedMs));

      if (rule === 'time' && lexicon !== 'custom') {
        const rem = Math.max(0, timeLimit - Math.floor(elapsedMs / 1000));
        setTimeLeft(rem);
        if (rem <= 0) {
          finishNow(timeLimit * 1000);
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rule, timeLimit, lexicon, wordTarget, paceWpm]);

  // Typing listener
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (typeof ev.getModifierState === 'function') {
        setCapsLockOn(ev.getModifierState('CapsLock'));
      }
      if (pausedRef.current || editingCustomRef.current || stateRef.current.finished) return;

      // Delete whole word with Ctrl+Backspace or Alt+Backspace
      if (ev.key === 'Backspace' && (ev.ctrlKey || ev.altKey)) {
        ev.preventDefault();
        const prev = typedIndexRef.current;
        if (prev <= 0) return;
        let target = prev;
        while (target > 0 && promptText[target - 1] === ' ') target -= 1;
        while (target > 0 && promptText[target - 1] !== ' ') target -= 1;
        typedIndexRef.current = target;
        setTypedIndex(target);
        setErrorIndices((set) => {
          const copy = new Set(set);
          for (let i = target; i < prev; i += 1) copy.delete(i);
          return copy;
        });
        return;
      }

      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;

      // Monkeytype-style instant sprint restart with Tab
      if (ev.key === 'Tab') {
        ev.preventDefault();
        setSeedTick((n) => n + 1);
        typedIndexRef.current = 0;
        setTypedIndex(0);
        setGhostIndex(0);
        setErrorIndices(new Set());
        setTimeLeft(timeLimit);
        setLiveWpm(0);
        setLiveRaw(0);
        setLiveAcc(100);
        setLiveStreak(0);
        setLastFlash(null);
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
        return;
      }

      if (ev.key === 'Backspace') {
        ev.preventDefault();
        const prev = typedIndexRef.current;
        if (prev <= 0) return;
        const next = prev - 1;
        typedIndexRef.current = next;
        setTypedIndex(next);
        setErrorIndices((set) => {
          const copy = new Set(set);
          copy.delete(next);
          return copy;
        });
        return;
      }

      if (ev.key.length !== 1) return;
      ev.preventDefault();

      const s = stateRef.current;
      const now = performance.now();
      if (s.startedAt === 0) s.startedAt = now;
      const latency = s.lastKeyTime > 0 ? now - s.lastKeyTime : 0;
      s.lastKeyTime = now;

      const prevIdx = typedIndexRef.current;
      if (prevIdx >= promptText.length) return;
      const expected = promptText[prevIdx];
      const k = expected.toLowerCase();
      if (!s.keyStats[k]) {
        s.keyStats[k] = { key: k, hits: 0, misses: 0, totalLatencyMs: 0, samples: 0 };
      }
      s.totalChars += 1;

      const isHit = ev.key === expected;
      if (isHit) {
        s.correctChars += 1;
        s.charsThisSec += 1;
        s.streak += 1;
        s.maxStreak = Math.max(s.maxStreak, s.streak);
        s.keyStats[k].hits += 1;
        if (latency > 15 && latency < 2500) {
          s.keyStats[k].totalLatencyMs += latency;
          s.keyStats[k].samples += 1;
        }
        setLastFlash({ key: expected, hit: true, seq: now });
        setLiveStreak(s.streak);
        soundEngine.playKeyHit(s.streak);
      } else {
        s.errors += 1;
        s.streak = 0;
        s.keyStats[k].misses += 1;
        setLastFlash({ key: ev.key, hit: false, seq: now });
        setLiveStreak(0);
        soundEngine.playKeyMiss();

        if (strictStop) {
          setLiveAcc(calculateAccuracy(s.correctChars, s.totalChars));
          return;
        }
        setErrorIndices((prevSet) => {
          const copy = new Set(prevSet);
          copy.add(prevIdx);
          return copy;
        });
      }

      const elapsedMs = now - s.startedAt;
      setLiveWpm(calculateNetWpm(s.correctChars, elapsedMs));
      setLiveRaw(calculateRawWpm(s.totalChars, elapsedMs));
      setLiveAcc(calculateAccuracy(s.correctChars, s.totalChars));

      const nextIdx = prevIdx + 1;
      typedIndexRef.current = nextIdx;
      setTypedIndex(nextIdx);
      if (nextIdx >= promptText.length) {
        window.setTimeout(() => finishNow(performance.now() - s.startedAt), 120);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promptText, strictStop]);

  const windowStart = Math.max(0, typedIndex - (showKb ? 35 : 70));
  const visibleEnd = Math.min(promptText.length, windowStart + (showKb ? 150 : 310));

  // Cadence Metronome beat while active
  useEffect(() => {
    if (metronomeWpm <= 0) return;
    const msPerBeat = Math.max(150, Math.round(60000 / (metronomeWpm * 2.5)));
    let beatCount = 0;
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (pausedRef.current || s.startedAt === 0 || s.finished) return;
      beatCount += 1;
      soundEngine.playMetronomeTick(beatCount % 4 === 1);
    }, msPerBeat);
    return () => window.clearInterval(id);
  }, [metronomeWpm]);

  const cyclePace = () => {
    const baseOrder: number[] = [0, 40, 60, 80, 100];
    if (profile.bestWpm > 0 && !baseOrder.includes(profile.bestWpm)) {
      baseOrder.push(profile.bestWpm);
      baseOrder.sort((a, b) => a - b);
    }
    const idx = baseOrder.indexOf(paceWpm);
    const next = baseOrder[(idx + 1) % baseOrder.length];
    setPaceWpm(next);
    resetSprint(timeLimit);
  };

  const cycleMetronome = () => {
    const order: number[] = [0, 40, 60, 80, 100];
    const idx = order.indexOf(metronomeWpm);
    setMetronomeWpm(order[(idx + 1) % order.length]);
  };

  const cycleCaret = () => {
    const order: CaretStyle[] = ['block', 'line', 'underline'];
    const next = order[(order.indexOf(caretStyle) + 1) % order.length];
    setCaretStyle(next);
    onCaretStyleChange?.(next);
  };

  return (
    <div className="w-full h-full flex flex-col justify-between bg-[#0F1116] pt-16 pb-5 px-6 overflow-y-auto select-none">
      {/* Monkeytype-Inspired Configuration Bar */}
      <div className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-2.5 bg-[#141821] border border-[#F4F1EA]/10 rounded-xl px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Mode toggle */}
          {lexicon !== 'custom' && (
            <>
              <div className="flex items-center bg-[#0F1116] rounded-lg p-1 gap-1">
                {(['time', 'words'] as SprintRule[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setRule(r);
                      resetSprint(timeLimit);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono capitalize transition-colors ${
                      rule === r
                        ? 'bg-[#E08B3E] text-[#0F1116] font-bold'
                        : 'text-[#A7A298] hover:text-[#F4F1EA]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <div className="flex items-center bg-[#0F1116] rounded-lg p-1 gap-1">
                {rule === 'time'
                  ? ([15, 30, 60] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          setTimeLimit(t);
                          resetSprint(t);
                        }}
                        className={`px-2.5 py-1 rounded-md text-xs font-mono tabular-nums transition-colors ${
                          timeLimit === t
                            ? 'bg-[#252B37] text-[#F4C97A] font-semibold'
                            : 'text-[#A7A298] hover:text-[#F4F1EA]'
                        }`}
                      >
                        {t}s
                      </button>
                    ))
                  : ([15, 30, 50] as const).map((w) => (
                      <button
                        key={w}
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          setWordTarget(w);
                          resetSprint(timeLimit);
                        }}
                        className={`px-2.5 py-1 rounded-md text-xs font-mono tabular-nums transition-colors ${
                          wordTarget === w
                            ? 'bg-[#252B37] text-[#F4C97A] font-semibold'
                            : 'text-[#A7A298] hover:text-[#F4F1EA]'
                        }`}
                      >
                        {w}w
                      </button>
                    ))}
              </div>
            </>
          )}

          {/* Lexicon */}
          <div className="flex items-center bg-[#0F1116] rounded-lg p-1 gap-1">
            {(['common', 'advanced', 'quotes', 'code', 'symbols', 'daily', 'custom'] as LexiconKind[]).map((lex) => (
              <button
                key={lex}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setLexicon(lex);
                  setEditingCustom(lex === 'custom');
                  resetSprint(timeLimit);
                }}
                className={`px-2 py-1 rounded-md text-xs font-mono capitalize transition-colors ${
                  lexicon === lex
                    ? 'bg-[#252B37] text-[#F4F1EA] font-semibold'
                    : 'text-[#A7A298] hover:text-[#F4F1EA]'
                }`}
              >
                {lex}
              </button>
            ))}
          </div>
        </div>

        {/* Modifiers: Ghost Pace Caret, Metronome, Caret Style, Punct, Num, Strict, Visual Hands */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              cyclePace();
            }}
            className={`px-2.5 py-1 rounded-md border transition-colors tabular-nums ${
              paceWpm > 0
                ? 'border-[#4EA8DE] text-[#8CD0F7] bg-[#4EA8DE]/14'
                : 'border-[#F4F1EA]/10 text-[#A7A298] hover:text-[#F4F1EA]'
            }`}
          >
            Pace:{' '}
            {paceWpm > 0
              ? profile.bestWpm > 0 && paceWpm === profile.bestWpm
                ? `PB ${paceWpm}`
                : `${paceWpm} WPM`
              : 'Off'}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              cycleMetronome();
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border transition-colors tabular-nums ${
              metronomeWpm > 0
                ? 'border-[#2BB673] text-[#7CE2B0] bg-[#2BB673]/14'
                : 'border-[#F4F1EA]/10 text-[#A7A298] hover:text-[#F4F1EA]'
            }`}
          >
            <Timer className="w-3 h-3" />
            Beat: {metronomeWpm > 0 ? metronomeWpm : 'Off'}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              cycleCaret();
            }}
            className="px-2.5 py-1 rounded-md border border-[#F4F1EA]/10 text-[#A7A298] hover:text-[#F4F1EA] capitalize transition-colors"
          >
            Caret: {caretStyle}
          </button>

          {lexicon !== 'custom' && (
            <>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setPunctuation((v) => !v);
                  resetSprint(timeLimit);
                }}
                className={`px-2.5 py-1 rounded-md border transition-colors ${
                  punctuation
                    ? 'border-[#E08B3E] text-[#F4C97A] bg-[#E08B3E]/12'
                    : 'border-[#F4F1EA]/10 text-[#A7A298] hover:text-[#F4F1EA]'
                }`}
              >
                @ Punct
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setNumbers((v) => !v);
                  resetSprint(timeLimit);
                }}
                className={`px-2.5 py-1 rounded-md border transition-colors ${
                  numbers
                    ? 'border-[#E08B3E] text-[#F4C97A] bg-[#E08B3E]/12'
                    : 'border-[#F4F1EA]/10 text-[#A7A298] hover:text-[#F4F1EA]'
                }`}
              >
                # Num
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setCaps((v) => !v);
                  resetSprint(timeLimit);
                }}
                className={`px-2.5 py-1 rounded-md border transition-colors ${
                  caps
                    ? 'border-[#E08B3E] text-[#F4C97A] bg-[#E08B3E]/12'
                    : 'border-[#F4F1EA]/10 text-[#A7A298] hover:text-[#F4F1EA]'
                }`}
              >
                Aa Caps
              </button>
            </>
          )}

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setStrictStop((v) => !v);
            }}
            className={`px-2.5 py-1 rounded-md border transition-colors ${
              strictStop
                ? 'border-[#E05252] text-[#F29B9B] bg-[#E05252]/12'
                : 'border-[#F4F1EA]/10 text-[#A7A298] hover:text-[#F4F1EA]'
            }`}
          >
            Strict
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setShowKb((v) => !v);
            }}
            className={`px-2.5 py-1 rounded-md border transition-colors ${
              showKb
                ? 'border-[#E08B3E] text-[#F4C97A] bg-[#E08B3E]/12'
                : 'border-[#F4F1EA]/10 text-[#A7A298] hover:text-[#F4F1EA]'
            }`}
          >
            {showKb ? 'Hide Hands' : 'Keys & Hands'}
          </button>

          {lexicon === 'custom' ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setEditingCustom((v) => !v);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1B202B] hover:bg-[#252C3B] text-[#F4F1EA]"
            >
              <FileText className="w-3.5 h-3.5" />
              Edit Text
            </button>
          ) : (
            <button
              type="button"
              tabIndex={-1}
              aria-label="New text prompt"
              onClick={(e) => {
                e.currentTarget.blur();
                setSeedTick((n) => n + 1);
                resetSprint(timeLimit);
              }}
              className="p-1.5 rounded-md bg-[#1B202B] hover:bg-[#252C3B] text-[#F4F1EA] transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Custom Text Editor Panel */}
      {lexicon === 'custom' && editingCustom && (
        <div className="max-w-4xl w-full mx-auto mt-4 bg-[#141821] border border-[#E08B3E]/40 rounded-xl p-4 flex flex-col gap-3 select-text">
          <label htmlFor="custom-sprint-input" className="text-xs font-mono text-[#F4C97A]">
            Paste custom text, study notes, or code to practice:
          </label>
          <textarea
            id="custom-sprint-input"
            rows={4}
            value={customDraft}
            onChange={(e) => setCustomDraft(e.target.value)}
            className="w-full rounded-lg bg-[#0F1116] border border-[#F4F1EA]/15 p-3 font-mono text-sm text-[#F4F1EA] focus:outline-none focus:border-[#E08B3E]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingCustom(false)}
              className="px-3 py-1.5 rounded-lg bg-[#1B202B] text-xs font-mono text-[#A7A298] hover:text-[#F4F1EA]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setCustomActiveText(customDraft);
                setEditingCustom(false);
                resetSprint(timeLimit);
              }}
              className="px-4 py-1.5 rounded-lg bg-[#E08B3E] hover:bg-[#EB9B52] text-xs font-bold text-[#0F1116]"
            >
              Practice Custom Text
            </button>
          </div>
        </div>
      )}

      {/* Central Focus Arena */}
      <div
        className={`max-w-4xl w-full mx-auto my-auto flex flex-col ${
          showKb ? 'py-2 gap-3' : 'py-4 gap-5'
        }`}
      >
        {/* Big Clean Tabular Readout Bar */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-baseline gap-7">
            <div>
              <div className="text-[11px] font-mono text-[#A7A298]">
                {rule === 'time' && lexicon !== 'custom' ? 'SECONDS LEFT' : 'PROGRESS'}
              </div>
              <div
                className={`${
                  showKb ? 'text-3xl' : 'text-4xl'
                } font-display font-bold tabular-nums text-[#E08B3E] leading-none`}
              >
                {rule === 'time' && lexicon !== 'custom'
                  ? timeLeft
                  : `${Math.round((typedIndex / promptText.length) * 100)}%`}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-mono text-[#A7A298]">NET WPM</div>
              <div
                className={`${
                  showKb ? 'text-3xl' : 'text-4xl'
                } font-mono font-bold tabular-nums text-[#F4F1EA] leading-none`}
              >
                {liveWpm}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-mono text-[#A7A298]">RAW WPM</div>
              <div className="text-2xl font-mono font-semibold tabular-nums text-[#9AA0AC] leading-none">
                {liveRaw}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-mono text-[#A7A298]">ACCURACY</div>
              <div className="text-2xl font-mono font-semibold tabular-nums text-[#2BB673] leading-none">
                {liveAcc}%
              </div>
            </div>
            <div>
              <div className="text-[11px] font-mono text-[#A7A298]">STREAK</div>
              <div className="text-2xl font-mono font-semibold tabular-nums text-[#F4C97A] leading-none">
                {liveStreak}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#A7A298]">
            {capsLockOn && (
              <span className="bg-[#3A2712]/95 border border-[#F4C97A] rounded px-2 py-0.5 text-[10.5px] font-bold text-[#F4C97A]">
                CAPS LOCK ON
              </span>
            )}
            <span>
              {paceWpm > 0
                ? `Blue ghost caret pacing at ${paceWpm} WPM`
                : strictStop
                  ? 'Strict mode: fix errors before advancing'
                  : 'Backspace / Ctrl+Backspace supported'}
            </span>
          </div>
        </div>

        {/* High-Contrast Text Stream with Caret Styles + Ghost Pacer */}
        <div
          data-testid="sprint-typing-stream"
          className={`rounded-2xl bg-[#141821] border border-[#F4F1EA]/12 font-mono tracking-wide ${
            showKb
              ? 'px-5 py-3.5 text-xl sm:text-[22px] leading-[1.6]'
              : 'p-6 text-2xl sm:text-[26px] leading-[1.75]'
          }`}
        >
          {promptText
            .slice(windowStart, visibleEnd)
            .split('')
            .map((ch, localIdx) => {
              const idx = windowStart + localIdx;
              const isCurrent = idx === typedIndex;
              const isGhost = paceWpm > 0 && idx === ghostIndex && idx !== typedIndex;
              const isTyped = idx < typedIndex;
              const isErr = errorIndices.has(idx);

              let cls = 'text-[#777E8C]';
              if (isTyped) {
                cls = isErr
                  ? 'text-[#E05252] underline decoration-[#E05252] decoration-2 underline-offset-4'
                  : 'text-[#F4F1EA]';
              } else if (isCurrent) {
                if (caretStyle === 'block') {
                  cls = 'bg-[#E08B3E] text-[#0F1116] font-bold rounded-xs px-0.5';
                } else if (caretStyle === 'line') {
                  cls = 'border-l-[3px] border-[#E08B3E] text-[#F4F1EA] -ml-[2px] pl-[1px]';
                } else {
                  cls = 'underline decoration-[#E08B3E] decoration-[3px] underline-offset-4 text-[#F4C97A]';
                }
              }

              if (isGhost) {
                cls += ' bg-[#4EA8DE]/30 text-[#8CD0F7] rounded-xs';
              }

              return (
                <span key={idx} className={cls}>
                  {isCurrent && caretStyle === 'block' && ch === ' ' ? '␣' : ch}
                </span>
              );
            })}
        </div>

        {showKb && (
          <VisualKeyboard
            expectedChar={promptText[typedIndex]}
            lastKeyFlash={lastFlash}
            keyStats={profile.keyStats}
            mode="guide"
            showHands
            compact
          />
        )}
      </div>

      <div className="max-w-4xl w-full mx-auto text-center text-xs font-mono text-[#7C828F]">
        Start typing anywhere to begin · Tab New Prompt &amp; Restart · Esc Pause
      </div>
    </div>
  );
}
