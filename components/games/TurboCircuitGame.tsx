'use client';

import React, { useEffect, useRef, useState } from 'react';
import { RACE_PASSAGES } from '@/lib/typing/curriculum';
import {
  calculateAccuracy,
  calculateConsistency,
  calculateNetWpm,
  calculateRawWpm,
} from '@/lib/typing/metrics';
import { FINGER_META, lookupCharKey } from '@/lib/typing/keyboardData';
import { soundEngine } from '@/lib/typing/sound';
import type { KeyStat, SessionTelemetry } from '@/lib/typing/types';

type RaceClass = 'club' | 'pro' | 'gp';
const RACE_CLASS_META: Record<RaceClass, { label: string; mult: number }> = {
  club: { label: 'Club (40)', mult: 0.68 },
  pro: { label: 'Pro (65)', mult: 1.0 },
  gp: { label: 'GP (90)', mult: 1.42 },
};

interface RivalCar {
  name: string;
  color: string;
  accent: string;
  baseWpm: number;
  variance: number;
  progress: number; // 0..1
  lane: number;
  phase: number;
}

interface TurboCircuitGameProps {
  paused: boolean;
  runKey: number;
  onFinish: (telemetry: SessionTelemetry, keyStats: Record<string, KeyStat>) => void;
}

export default function TurboCircuitGame({
  paused,
  runKey,
  onFinish,
}: TurboCircuitGameProps) {
  const [passageIdx, setPassageIdx] = useState<number>(
    () => Math.max(0, runKey - 1) % RACE_PASSAGES.length
  );
  const [trackNonce, setTrackNonce] = useState(0);
  const passage = RACE_PASSAGES[passageIdx % RACE_PASSAGES.length];
  const targetText = passage.text;

  const [raceClass, setRaceClass] = useState<RaceClass>('pro');
  const [capsLockOn, setCapsLockOn] = useState(false);
  const raceClassRef = useRef<RaceClass>('pro');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    pausedRef.current = paused;
    onFinishRef.current = onFinish;
    raceClassRef.current = raceClass;
  }, [paused, onFinish, raceClass]);

  const [typedIndex, setTypedIndex] = useState(0);
  const typedIndexRef = useRef(0);
  const [errorFlash, setErrorFlash] = useState(false);
  const [wpm, setWpm] = useState(0);
  const [accuracy, setAccuracy] = useState(100);
  const [streak, setStreak] = useState(0);
  const [placement, setPlacement] = useState(1);

  const playerProgressRef = useRef(0);
  const nitroBoostRef = useRef(0);
  const skidShakeRef = useRef(0);
  const startedRef = useRef(false);
  const finishedRef = useRef(false);

  const telemetryRef = useRef({
    elapsedMs: 0,
    correctChars: 0,
    totalChars: 0,
    errors: 0,
    streak: 0,
    maxStreak: 0,
    lastKeyTime: 0,
    charsThisSec: 0,
    wpmTimeline: [] as number[],
    keyStats: {} as Record<string, KeyStat>,
  });

  // 60fps Track Canvas & Rival Simulation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = canvas.clientWidth || 1200;
    let height = canvas.clientHeight || 360;
    const resize = () => {
      if (!canvas) return;
      width = Math.max(320, canvas.clientWidth);
      height = Math.max(220, canvas.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const rivals: RivalCar[] = [
      {
        name: 'APEX-01',
        color: '#3A506B',
        accent: '#6FFFE9',
        baseWpm: 62,
        variance: 10,
        progress: 0,
        lane: 0,
        phase: 0.4,
      },
      {
        name: 'CRUISER',
        color: '#2B4C3B',
        accent: '#52B788',
        baseWpm: 46,
        variance: 7,
        progress: 0,
        lane: 1,
        phase: 1.9,
      },
      {
        name: 'SPRINTER',
        color: '#5C313A',
        accent: '#E05252',
        baseWpm: 36,
        variance: 12,
        progress: 0,
        lane: 3,
        phase: 3.1,
      },
    ];

    // Pre-allocated exhaust particles
    const sparks = Array.from({ length: 80 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      color: '#E08B3E',
    }));
    let sparkCursor = 0;

    let scrollOffset = 0;
    let secAccum = 0;
    let prev = performance.now();
    let rafId = 0;

    const drawCar = (
      x: number,
      y: number,
      bodyColor: string,
      accent: string,
      label: string,
      isPlayer: boolean,
      boosting: boolean
    ) => {
      ctx.save();
      ctx.translate(x, y);

      if (boosting) {
        const grad = ctx.createLinearGradient(-56, 0, -24, 0);
        grad.addColorStop(0, 'rgba(224, 139, 62, 0)');
        grad.addColorStop(1, 'rgba(244, 201, 122, 0.95)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-24, -6);
        ctx.lineTo(-56 - Math.random() * 14, 0);
        ctx.lineTo(-24, 6);
        ctx.closePath();
        ctx.fill();
      }

      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.roundRect(-24, -10, 52, 24, 7);
      ctx.fill();

      // Chassis
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = accent;
      ctx.lineWidth = isPlayer ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.roundRect(-26, -13, 52, 26, 7);
      ctx.fill();
      ctx.stroke();

      // Cockpit glass
      ctx.fillStyle = '#0F1116';
      ctx.beginPath();
      ctx.roundRect(-6, -8, 18, 16, 4);
      ctx.fill();

      // Racing stripe
      ctx.fillStyle = accent;
      ctx.fillRect(-20, -2, 12, 4);
      ctx.fillRect(15, -2, 8, 4);

      // Headlights
      ctx.fillStyle = '#FFF5D6';
      ctx.fillRect(24, -9, 3, 5);
      ctx.fillRect(24, 4, 3, 5);

      // Driver tag
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillStyle = isPlayer ? '#F4C97A' : '#A7A298';
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, -18);

      ctx.restore();
    };

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(Math.max((now - prev) / 1000, 0.001), 0.05);
      prev = now;

      if (!pausedRef.current && !finishedRef.current) {
        if (nitroBoostRef.current > 0) {
          nitroBoostRef.current = Math.max(0, nitroBoostRef.current - dt * 0.7);
        }
        if (skidShakeRef.current > 0) {
          skidShakeRef.current = Math.max(0, skidShakeRef.current - dt * 4);
        }

        if (startedRef.current) {
          telemetryRef.current.elapsedMs += dt * 1000;
          secAccum += dt;
          if (secAccum >= 1) {
            telemetryRef.current.wpmTimeline.push(
              Math.round((telemetryRef.current.charsThisSec / 5) * 60)
            );
            telemetryRef.current.charsThisSec = 0;
            secAccum -= 1;
            setWpm(
              calculateNetWpm(
                telemetryRef.current.correctChars,
                telemetryRef.current.elapsedMs
              )
            );
          }

          // Advance rivals smoothly according to WPM profile & selected Speed Class
          const totalWords = Math.max(10, targetText.length / 5);
          const classMult = RACE_CLASS_META[raceClassRef.current].mult;
          for (const r of rivals) {
            r.phase += dt * 1.1;
            const liveWpm = Math.max(
              18,
              (r.baseWpm + Math.sin(r.phase) * r.variance) * classMult
            );
            const wordsPerSec = liveWpm / 60;
            r.progress = Math.min(1, r.progress + (wordsPerSec / totalWords) * dt);
          }

          // Compute live placement
          const ahead = rivals.filter((r) => r.progress > playerProgressRef.current).length;
          setPlacement(ahead + 1);
        }

        const speedFactor = startedRef.current ? 180 + nitroBoostRef.current * 240 : 40;
        scrollOffset = (scrollOffset + speedFactor * dt) % 80;

        // Exhaust particles when boosting
        if (nitroBoostRef.current > 0.15) {
          const trackLeft = 72;
          const trackRight = width - 72;
          const px = trackLeft + playerProgressRef.current * (trackRight - trackLeft);
          const laneH = (height - 56) / 4;
          const py = 28 + laneH * 2 + laneH / 2;
          const sp = sparks[sparkCursor];
          sparkCursor = (sparkCursor + 1) % sparks.length;
          sp.active = true;
          sp.x = px - 28;
          sp.y = py + (Math.random() * 10 - 5);
          sp.vx = -160 - Math.random() * 120;
          sp.vy = (Math.random() - 0.5) * 35;
          sp.life = 0.25 + Math.random() * 0.2;
          sp.color = Math.random() < 0.5 ? '#E08B3E' : '#F4C97A';
        }

        for (const sp of sparks) {
          if (!sp.active) continue;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.life -= dt;
          if (sp.life <= 0) sp.active = false;
        }
      }

      // Draw raceway
      ctx.save();
      if (skidShakeRef.current > 0) {
        const mag = skidShakeRef.current * 5;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      ctx.fillStyle = '#14171F';
      ctx.fillRect(0, 0, width, height);

      const topPad = 28;
      const botPad = 28;
      const trackH = height - topPad - botPad;
      const laneH = trackH / 4;
      const trackLeft = 72;
      const trackRight = width - 72;

      // Asphalt surface
      ctx.fillStyle = '#1B1F29';
      ctx.fillRect(0, topPad, width, trackH);

      // Subtle painted distance markers on asphalt
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (const mark of [0.25, 0.5, 0.75]) {
        const mx = trackLeft + mark * (trackRight - trackLeft);
        ctx.strokeStyle = 'rgba(244, 241, 234, 0.06)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(mx, topPad);
        ctx.lineTo(mx, height - botPad);
        ctx.stroke();
        ctx.fillStyle = 'rgba(244, 241, 234, 0.22)';
        ctx.fillText(`${Math.round(mark * 100)}%`, mx, topPad + 16);
      }

      // Top & bottom brass curbs
      ctx.fillStyle = '#E08B3E';
      ctx.fillRect(0, topPad - 4, width, 4);
      ctx.fillRect(0, height - botPad, width, 4);

      // Lane dividers
      ctx.strokeStyle = 'rgba(244, 241, 234, 0.12)';
      ctx.lineWidth = 1.5;
      for (let l = 1; l < 4; l += 1) {
        const ly = topPad + laneH * l;
        ctx.setLineDash([28, 22]);
        ctx.lineDashOffset = scrollOffset;
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(width, ly);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Checkered finish line
      const finishX = trackRight + 18;
      const sq = 10;
      for (let fy = topPad; fy < height - botPad; fy += sq) {
        const row = Math.floor((fy - topPad) / sq);
        for (let col = 0; col < 2; col += 1) {
          ctx.fillStyle = (row + col) % 2 === 0 ? '#F4F1EA' : '#111318';
          ctx.fillRect(finishX + col * sq, fy, sq, Math.min(sq, height - botPad - fy));
        }
      }

      // Particles
      for (const sp of sparks) {
        if (!sp.active) continue;
        ctx.globalAlpha = Math.max(0, sp.life * 2.5);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Rivals
      for (const r of rivals) {
        const rx = trackLeft + r.progress * (trackRight - trackLeft);
        const ry = topPad + r.lane * laneH + laneH / 2;
        drawCar(rx, ry, r.color, r.accent, r.name, false, false);
      }

      // Player car in Lane 2
      const px = trackLeft + playerProgressRef.current * (trackRight - trackLeft);
      const py = topPad + 2 * laneH + laneH / 2;
      drawCar(
        px,
        py,
        '#252A36',
        '#E08B3E',
        'YOU',
        true,
        nitroBoostRef.current > 0.1
      );

      ctx.restore();
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [runKey, trackNonce, targetText.length]);

  // Typing input listener
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (typeof ev.getModifierState === 'function') {
        setCapsLockOn(ev.getModifierState('CapsLock'));
      }
      if (pausedRef.current || finishedRef.current) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.key.length !== 1) return;
      ev.preventDefault();

      const t = telemetryRef.current;
      const now = performance.now();
      if (!startedRef.current) {
        startedRef.current = true;
      }
      const latency = t.lastKeyTime > 0 ? now - t.lastKeyTime : 0;
      t.lastKeyTime = now;

      const prevIdx = typedIndexRef.current;
      if (prevIdx >= targetText.length) return;
      const expected = targetText[prevIdx];
      const k = expected.toLowerCase();
      if (!t.keyStats[k]) {
        t.keyStats[k] = { key: k, hits: 0, misses: 0, totalLatencyMs: 0, samples: 0 };
      }
      t.totalChars += 1;

      if (ev.key === expected) {
        t.correctChars += 1;
        t.charsThisSec += 1;
        t.streak += 1;
        t.maxStreak = Math.max(t.maxStreak, t.streak);
        t.keyStats[k].hits += 1;
        if (latency > 15 && latency < 2500) {
          t.keyStats[k].totalLatencyMs += latency;
          t.keyStats[k].samples += 1;
        }

        if (t.streak >= 12) {
          nitroBoostRef.current = Math.min(1, nitroBoostRef.current + 0.35);
        }
        const nextIdx = prevIdx + 1;
        typedIndexRef.current = nextIdx;
        setTypedIndex(nextIdx);
        setStreak(t.streak);
        setErrorFlash(false);
        setAccuracy(calculateAccuracy(t.correctChars, t.totalChars));
        soundEngine.playKeyHit(t.streak);
        playerProgressRef.current = nextIdx / targetText.length;

        if (nextIdx >= targetText.length && !finishedRef.current) {
          finishedRef.current = true;
          const durationSec = Math.max(1, Math.round(t.elapsedMs / 1000));
          const netWpm = calculateNetWpm(t.correctChars, t.elapsedMs);
          const rawWpm = calculateRawWpm(t.totalChars, t.elapsedMs);
          const finalAcc = calculateAccuracy(t.correctChars, t.totalChars);
          const consistency = calculateConsistency(t.wpmTimeline);

          const topMissedKeys = Object.values(t.keyStats)
            .filter((s) => s.misses > 0)
            .map((s) => ({
              key: s.key,
              misses: s.misses,
              accuracy: Math.round((s.hits / Math.max(1, s.hits + s.misses)) * 100),
            }))
            .sort((a, b) => b.misses - a.misses)
            .slice(0, 5);

          const slowestKeys = Object.values(t.keyStats)
            .filter((s) => s.samples > 0)
            .map((s) => ({
              key: s.key,
              avgMs: Math.round(s.totalLatencyMs / s.samples),
            }))
            .sort((a, b) => b.avgMs - a.avgMs)
            .slice(0, 5);

          const finalScore = Math.round(netWpm * 25 + finalAcc * 10 + t.maxStreak * 8);
          soundEngine.playVictory();
          window.setTimeout(() => {
            onFinishRef.current(
              {
                id: `racer-${Date.now()}`,
                timestamp: Date.now(),
                mode: 'racer',
                subLabel: `${passage.title} · P${placement} Finish`,
                victory: placement <= 2,
                netWpm,
                rawWpm,
                accuracy: finalAcc,
                consistency,
                score: finalScore,
                durationSec,
                correctChars: t.correctChars,
                totalChars: t.totalChars,
                errors: t.errors,
                maxStreak: t.maxStreak,
                waveOrStage: `Place #${placement} / 4`,
                wpmTimeline: t.wpmTimeline,
                topMissedKeys,
                slowestKeys,
              },
              t.keyStats
            );
          }, 350);
        }
      } else {
        t.errors += 1;
        t.streak = 0;
        t.keyStats[k].misses += 1;
        skidShakeRef.current = 1;
        setStreak(0);
        setErrorFlash(true);
        setAccuracy(calculateAccuracy(t.correctChars, t.totalChars));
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
  }, [targetText, passage.title, placement]);

  const progressPct = Math.round((typedIndex / targetText.length) * 100);
  const placeSuffix = placement === 1 ? 'ST' : placement === 2 ? 'ND' : placement === 3 ? 'RD' : 'TH';

  return (
    <div className="relative w-full h-full flex flex-col bg-[#0F1116] pt-14 select-none">
      {/* Compact Telemetry Strip */}
      <div className="px-6 py-3 flex items-center justify-between border-b border-[#F4F1EA]/10 bg-[#13161E]">
        <div className="flex items-center gap-6">
          <div>
            <div className="text-[11px] font-mono text-[#A7A298]">POSITION</div>
            <div className="text-2xl font-display font-bold tabular-nums text-[#E08B3E] leading-none">
              {placement}
              <span className="text-sm ml-0.5">{placeSuffix}</span>
              <span className="text-sm text-[#A7A298] font-normal"> / 4</span>
            </div>
          </div>
          <div className="h-7 w-px bg-[#F4F1EA]/10" />
          <div>
            <div className="text-[11px] font-mono text-[#A7A298]">NET WPM</div>
            <div className="text-2xl font-mono font-bold tabular-nums text-[#F4F1EA] leading-none">
              {wpm}
            </div>
          </div>
          <div className="h-7 w-px bg-[#F4F1EA]/10" />
          <div>
            <div className="text-[11px] font-mono text-[#A7A298]">ACCURACY</div>
            <div className="text-2xl font-mono font-bold tabular-nums text-[#2BB673] leading-none">
              {accuracy}%
            </div>
          </div>
          <div className="h-7 w-px bg-[#F4F1EA]/10" />
          <div>
            <div className="text-[11px] font-mono text-[#A7A298]">NITRO STREAK</div>
            <div className="text-2xl font-mono font-bold tabular-nums text-[#F4C97A] leading-none">
              {streak}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 bg-[#0F1116] p-1 rounded-lg border border-[#F4F1EA]/10">
            {(['club', 'pro', 'gp'] as RaceClass[]).map((rc) => (
              <button
                key={rc}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setRaceClass(rc);
                }}
                className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
                  raceClass === rc
                    ? 'bg-[#E08B3E] text-[#0F1116] font-bold'
                    : 'text-[#A7A298] hover:text-[#F4F1EA]'
                }`}
              >
                {RACE_CLASS_META[rc].label}
              </button>
            ))}
          </div>
          <label className="sr-only" htmlFor="racer-passage-select">
            Select track passage
          </label>
          <select
            id="racer-passage-select"
            tabIndex={-1}
            value={passageIdx}
            onChange={(e) => {
              const nextIdx = Number(e.target.value);
              e.currentTarget.blur();
              setPassageIdx(nextIdx);
              typedIndexRef.current = 0;
              setTypedIndex(0);
              setErrorFlash(false);
              setWpm(0);
              setAccuracy(100);
              setStreak(0);
              setPlacement(1);
              playerProgressRef.current = 0;
              nitroBoostRef.current = 0;
              skidShakeRef.current = 0;
              startedRef.current = false;
              finishedRef.current = false;
              telemetryRef.current = {
                elapsedMs: 0,
                correctChars: 0,
                totalChars: 0,
                errors: 0,
                streak: 0,
                maxStreak: 0,
                lastKeyTime: 0,
                charsThisSec: 0,
                wpmTimeline: [],
                keyStats: {},
              };
              setTrackNonce((n) => n + 1);
            }}
            className="bg-[#0F1116] border border-[#F4F1EA]/12 rounded-lg px-2.5 py-1 text-xs font-mono text-[#F4F1EA] focus:outline-none focus:border-[#E08B3E]"
          >
            {RACE_PASSAGES.map((p, idx) => (
              <option key={p.title} value={idx}>
                {p.title}
              </option>
            ))}
          </select>
          <div className="text-right text-xs font-mono text-[#A7A298] whitespace-nowrap tabular-nums">
            {progressPct}%
          </div>
        </div>
      </div>

      {/* Live 60fps Raceway Canvas */}
      <div className="flex-1 min-h-[240px] relative">
        <canvas
          ref={canvasRef}
          data-testid="racer-canvas"
          className="block w-full h-full"
        />
      </div>

      {/* Passage Console */}
      <div className="px-6 py-6 bg-[#13161E] border-t border-[#F4F1EA]/10">
        <div className="max-w-4xl mx-auto">
          <div
            className={`font-mono text-xl leading-relaxed tracking-wide p-5 rounded-xl bg-[#0F1116] border transition-colors duration-150 ${
              errorFlash ? 'border-[#E05252]' : 'border-[#F4F1EA]/12'
            }`}
          >
            <span className="text-[#2BB673]">{targetText.slice(0, typedIndex)}</span>
            {typedIndex < targetText.length && (
              <span
                className={`px-0.5 rounded-sm ${
                  errorFlash
                    ? 'bg-[#E05252] text-[#0F1116]'
                    : 'bg-[#E08B3E] text-[#0F1116] font-bold'
                }`}
              >
                {targetText[typedIndex] === ' ' ? '␣' : targetText[typedIndex]}
              </span>
            )}
            <span className="text-[#9AA0AC]">{targetText.slice(typedIndex + 1)}</span>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#A7A298]">
            <span className="inline-flex items-center gap-2.5">
              <span>Begin typing to launch · 12+ clean streak ignites Nitro Boost</span>
              {capsLockOn && (
                <span className="bg-[#3A2712]/95 border border-[#F4C97A] rounded px-2 py-0.5 text-[10.5px] font-bold text-[#F4C97A]">
                  CAPS LOCK ON
                </span>
              )}
            </span>
            {typedIndex < targetText.length && (() => {
              const ch = targetText[typedIndex];
              const lookup = lookupCharKey(ch);
              if (!lookup) return <span>Esc Pause</span>;
              const meta = FINGER_META[lookup.def.finger];
              return (
                <span className="inline-flex items-center gap-2 text-[#D9D4CA]">
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: meta.color }}
                  />
                  <span>
                    {lookup.needsShift ? `${lookup.shiftSide === 'ShiftLeft' ? 'L-Shift' : 'R-Shift'} + ` : ''}
                    {meta.name} ({meta.homeKey}) →{' '}
                    <strong className="text-[#F4C97A]">{ch === ' ' ? 'SPACE' : ch}</strong>
                  </span>
                </span>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
