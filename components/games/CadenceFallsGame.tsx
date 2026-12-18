'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FINGER_META, getFingerForKey, lookupCharKey } from '@/lib/typing/keyboardData';
import {
  calculateAccuracy,
  calculateConsistency,
  calculateNetWpm,
  calculateRawWpm,
  computeComboMultiplier,
} from '@/lib/typing/metrics';
import { soundEngine } from '@/lib/typing/sound';
import type { FingerId, KeyStat, SessionTelemetry } from '@/lib/typing/types';

type KeyPoolId = 'home' | 'top-home' | 'alpha' | 'capitals' | 'mixed' | 'numbers' | 'symbols' | 'num-sym';
type TempoId = 'relaxed' | 'groove' | 'hyper';

const LANE_FINGERS: FingerId[] = [
  'left-pinky',
  'left-ring',
  'left-middle',
  'left-index',
  'right-index',
  'right-middle',
  'right-ring',
  'right-pinky',
];

const KEY_POOLS: Record<KeyPoolId, { label: string; keys: string[] }> = {
  home: {
    label: 'Home Row',
    keys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'],
  },
  'top-home': {
    label: 'Top + Home',
    keys: [
      'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p',
      'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l',
    ],
  },
  alpha: {
    label: 'All a–z',
    keys: 'abcdefghijklmnopqrstuvwxyz'.split(''),
  },
  capitals: {
    label: 'Capitals',
    keys: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
  },
  mixed: {
    label: 'a–Z Mixed',
    keys: [...'abcdefghijklmnopqrstuvwxyz'.split(''), ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')],
  },
  numbers: {
    label: 'Numbers',
    keys: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  },
  symbols: {
    label: 'Symbols',
    keys: ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '-', '_', '=', '+', '[', ']', '{', '}', ';', ':', '/', '?'],
  },
  'num-sym': {
    label: 'Num+Sym',
    keys: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '!', '@', '#', '$', '%', '^', '&', '*', '(', ')'],
  },
};

const TEMPO_CONFIG: Record<
  TempoId,
  { label: string; speed: number; spawnInterval: number; durationSec: number }
> = {
  relaxed: { label: 'Relaxed', speed: 155, spawnInterval: 0.92, durationSec: 60 },
  groove: { label: 'Groove', speed: 215, spawnInterval: 0.68, durationSec: 60 },
  hyper: { label: 'Hyper', speed: 285, spawnInterval: 0.48, durationSec: 60 },
};

interface FallingTile {
  id: number;
  char: string;
  finger: FingerId;
  laneIndex: number;
  y: number;
  spawnedAt: number;
}

interface HitFloater {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface Spark {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface CadenceFallsGameProps {
  paused: boolean;
  runKey: number;
  onFinish: (telemetry: SessionTelemetry, keyStats: Record<string, KeyStat>) => void;
}

export default function CadenceFallsGame({
  paused,
  runKey,
  onFinish,
}: CadenceFallsGameProps) {
  const [poolId, setPoolId] = useState<KeyPoolId>('home');
  const [tempoId, setTempoId] = useState<TempoId>('groove');
  const [sessionNonce, setSessionNonce] = useState(1);
  const [capsLockOn, setCapsLockOn] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    pausedRef.current = paused;
    onFinishRef.current = onFinish;
  }, [paused, onFinish]);

  const [hud, setHud] = useState({
    score: 0,
    streak: 0,
    multiplier: 1,
    lives: 5,
    timeLeft: 60,
    wpm: 0,
    accuracy: 100,
    perfects: 0,
    lastJudge: '',
    nextHint: 'Place fingers on A S D F · J K L ;',
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pool = KEY_POOLS[poolId];
    const tempo = TEMPO_CONFIG[tempoId];

    let width = canvas.clientWidth || 1200;
    let height = canvas.clientHeight || 720;
    let bgGrad: CanvasGradient | null = null;

    const resize = () => {
      if (!canvas) return;
      width = Math.max(320, canvas.clientWidth);
      height = Math.max(320, canvas.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, '#0C0E13');
      bgGrad.addColorStop(1, '#141923');
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // Pre-allocated particle ring buffer
    const sparks: Spark[] = Array.from({ length: 140 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.4,
      size: 2.5,
      color: '#E08B3E',
    }));
    let sparkCursor = 0;

    const spawnBurst = (x: number, y: number, color: string, count = 14) => {
      for (let i = 0; i < count; i += 1) {
        const p = sparks[sparkCursor];
        sparkCursor = (sparkCursor + 1) % sparks.length;
        const angle = Math.random() * Math.PI * 2;
        const speed = 70 + Math.random() * 190;
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        p.life = 0.25 + Math.random() * 0.25;
        p.maxLife = p.life;
        p.size = 2 + Math.random() * 2.5;
        p.color = color;
      }
    };

    let nextTileId = 1;
    const tiles: FallingTile[] = [];
    const floaters: HitFloater[] = [];
    const laneFlash = new Array<number>(LANE_FINGERS.length).fill(0);

    let score = 0;
    let streak = 0;
    let maxStreak = 0;
    let lives = 5;
    let perfects = 0;
    let lastJudge = '';
    let elapsedMs = 0;
    let spawnTimer = 0.25;
    let secAccum = 0;
    let charsThisSec = 0;
    let correctChars = 0;
    let totalChars = 0;
    let errors = 0;
    let lastKeyTime = 0;
    let hurtFlash = 0;
    let finished = false;
    const wpmTimeline: number[] = [];
    const keyStats: Record<string, KeyStat> = {};

    const getBoardMetrics = () => {
      const boardW = Math.min(width - 48, 860);
      const boardX = (width - boardW) / 2;
      const laneW = boardW / LANE_FINGERS.length;
      const strikeY = Math.max(260, height - 122);
      return { boardW, boardX, laneW, strikeY };
    };

    const recordKey = (char: string, hit: boolean, latencyMs: number) => {
      const k = char.toLowerCase();
      if (!keyStats[k]) {
        keyStats[k] = { key: k, hits: 0, misses: 0, totalLatencyMs: 0, samples: 0 };
      }
      if (hit) keyStats[k].hits += 1;
      else keyStats[k].misses += 1;
      if (latencyMs > 15 && latencyMs < 2500) {
        keyStats[k].totalLatencyMs += latencyMs;
        keyStats[k].samples += 1;
      }
    };

    const spawnTile = () => {
      const keys = pool.keys;
      const char = keys[Math.floor(Math.random() * keys.length)];
      const finger = getFingerForKey(char);
      const laneIndex = Math.max(0, LANE_FINGERS.indexOf(finger));
      tiles.push({
        id: nextTileId++,
        char,
        finger,
        laneIndex,
        y: 152,
        spawnedAt: performance.now(),
      });
    };

    const getLowestHint = () => {
      if (tiles.length === 0) return 'Keep fingers resting on A S D F · J K L ;';
      let lowest = tiles[0];
      for (const t of tiles) {
        if (t.y > lowest.y) lowest = t;
      }
      const meta = FINGER_META[lowest.finger];
      const info = lookupCharKey(lowest.char);
      if (info?.needsShift && info.shiftSide) {
        const shiftCue = info.shiftSide === 'ShiftLeft' ? 'Hold L-Shift' : 'Hold R-Shift';
        return `Next: ${lowest.char} · ${shiftCue} + ${meta.name} (${meta.homeKey})`;
      }
      return `Next: ${lowest.char} · ${meta.name} (rests on ${meta.homeKey})`;
    };

    const syncHud = () => {
      const timeLeft = Math.max(0, Math.ceil(tempo.durationSec - elapsedMs / 1000));
      setHud({
        score,
        streak,
        multiplier: computeComboMultiplier(streak),
        lives,
        timeLeft,
        wpm: calculateNetWpm(correctChars, elapsedMs),
        accuracy: calculateAccuracy(correctChars, totalChars),
        perfects,
        lastJudge,
        nextHint: getLowestHint(),
      });
    };

    const finishRun = (victory: boolean) => {
      if (finished) return;
      finished = true;
      const durationSec = Math.max(1, Math.round(elapsedMs / 1000));
      const netWpm = calculateNetWpm(correctChars, elapsedMs);
      const rawWpm = calculateRawWpm(totalChars, elapsedMs);
      const accuracy = calculateAccuracy(correctChars, totalChars);
      const consistency = calculateConsistency(wpmTimeline);

      const topMissedKeys = Object.values(keyStats)
        .filter((s) => s.misses > 0)
        .map((s) => ({
          key: s.key,
          misses: s.misses,
          accuracy: Math.round((s.hits / Math.max(1, s.hits + s.misses)) * 100),
        }))
        .sort((a, b) => b.misses - a.misses)
        .slice(0, 5);

      const slowestKeys = Object.values(keyStats)
        .filter((s) => s.samples > 0)
        .map((s) => ({
          key: s.key,
          avgMs: Math.round(s.totalLatencyMs / s.samples),
        }))
        .sort((a, b) => b.avgMs - a.avgMs)
        .slice(0, 5);

      if (victory) soundEngine.playVictory();
      else soundEngine.playDefeat();

      onFinishRef.current(
        {
          id: `cadence-${Date.now()}`,
          timestamp: Date.now(),
          mode: 'cadence',
          subLabel: `Cadence Falls · ${pool.label} (${tempo.label})`,
          victory,
          netWpm,
          rawWpm,
          accuracy,
          consistency,
          score,
          durationSec,
          correctChars,
          totalChars,
          errors,
          maxStreak,
          waveOrStage: `${perfects} Perfect Hits`,
          wpmTimeline,
          topMissedKeys,
          slowestKeys,
        },
        keyStats
      );
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (typeof ev.getModifierState === 'function') {
        setCapsLockOn(ev.getModifierState('CapsLock'));
      }
      if (pausedRef.current || finished) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.key.length !== 1) return;
      ev.preventDefault();

      const caseSensitive = poolId === 'capitals' || poolId === 'mixed';
      const ch = caseSensitive ? ev.key : ev.key.toLowerCase();
      const now = performance.now();
      const latency = lastKeyTime > 0 ? now - lastKeyTime : 0;
      lastKeyTime = now;
      totalChars += 1;

      const { boardX, laneW, strikeY } = getBoardMetrics();

      // Find the lowest matching tile
      let bestIdx = -1;
      let bestY = -Infinity;
      for (let i = 0; i < tiles.length; i += 1) {
        if (tiles[i].char === ch && tiles[i].y > bestY) {
          bestY = tiles[i].y;
          bestIdx = i;
        }
      }

      if (bestIdx >= 0) {
        const hitTile = tiles[bestIdx];
        tiles.splice(bestIdx, 1);

        const dist = Math.abs(hitTile.y - strikeY);
        const isPerfect = dist <= 52;
        const isGood = dist <= 130;
        const judge = isPerfect ? 'PERFECT' : isGood ? 'GOOD' : 'EARLY';
        const basePts = isPerfect ? 120 : isGood ? 75 : 40;

        correctChars += 1;
        charsThisSec += 1;
        streak += 1;
        maxStreak = Math.max(maxStreak, streak);
        if (isPerfect) perfects += 1;
        score += basePts * computeComboMultiplier(streak);
        lastJudge = judge;
        laneFlash[hitTile.laneIndex] = 1;

        recordKey(hitTile.char, true, latency);
        soundEngine.playRhythmHit(isPerfect, streak);

        const cx = boardX + (hitTile.laneIndex + 0.5) * laneW;
        const color = isPerfect ? '#2BB673' : '#F4C97A';
        spawnBurst(cx, hitTile.y, color, isPerfect ? 18 : 11);
        floaters.push({ x: cx, y: hitTile.y - 14, text: judge, color, life: 0.65 });
      } else {
        // Missed keypress
        errors += 1;
        streak = 0;
        lastJudge = 'MISS';
        const target = tiles.length > 0 ? tiles[0].char : ch;
        recordKey(target, false, latency);
        hurtFlash = Math.max(hurtFlash, 0.42);
        soundEngine.playKeyMiss();
      }

      syncHud();
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      if (typeof ev.getModifierState === 'function') {
        setCapsLockOn(ev.getModifierState('CapsLock'));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let prev = performance.now();
    let rafId = 0;
    let hudAccum = 0;

    // Seed two starter tiles immediately so stage is alive on frame 1
    spawnTile();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(Math.max((now - prev) / 1000, 0.001), 0.05);
      prev = now;

      const { boardW, boardX, laneW, strikeY } = getBoardMetrics();

      if (!pausedRef.current && !finished) {
        elapsedMs += dt * 1000;
        secAccum += dt;
        hudAccum += dt;
        spawnTimer -= dt;
        hurtFlash = Math.max(0, hurtFlash - dt * 2.4);

        for (let i = 0; i < laneFlash.length; i += 1) {
          laneFlash[i] = Math.max(0, laneFlash[i] - dt * 3.8);
        }

        if (secAccum >= 1) {
          wpmTimeline.push(Math.round((charsThisSec / 5) * 60));
          charsThisSec = 0;
          secAccum -= 1;
        }

        // Gradual ramp across the 60s run
        const progressRatio = Math.min(1, elapsedMs / (tempo.durationSec * 1000));
        const liveSpeed = tempo.speed * (1 + progressRatio * 0.35);
        const liveInterval = tempo.spawnInterval * (1 - progressRatio * 0.25);

        if (spawnTimer <= 0) {
          spawnTile();
          spawnTimer = Math.max(0.32, liveInterval);
        }

        for (let i = tiles.length - 1; i >= 0; i -= 1) {
          tiles[i].y += liveSpeed * dt;
          if (tiles[i].y > strikeY + 72) {
            const missed = tiles[i];
            tiles.splice(i, 1);
            lives -= 1;
            streak = 0;
            errors += 1;
            totalChars += 1;
            hurtFlash = 0.85;
            lastJudge = 'DROPPED';
            recordKey(missed.char, false, 0);
            soundEngine.playDamage();
            const cx = boardX + (missed.laneIndex + 0.5) * laneW;
            floaters.push({ x: cx, y: strikeY + 12, text: 'MISSED', color: '#E05252', life: 0.7 });
            syncHud();

            if (lives <= 0) {
              finishRun(false);
              break;
            }
          }
        }

        if (!finished && elapsedMs >= tempo.durationSec * 1000) {
          finishRun(true);
        }

        for (let i = floaters.length - 1; i >= 0; i -= 1) {
          floaters[i].y -= 48 * dt;
          floaters[i].life -= dt;
          if (floaters[i].life <= 0) floaters.splice(i, 1);
        }

        for (const p of sparks) {
          if (!p.active) continue;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.94;
          p.vy *= 0.94;
          p.life -= dt;
          if (p.life <= 0) p.active = false;
        }

        if (hudAccum >= 0.25) {
          hudAccum = 0;
          syncHud();
        }
      }

      // RENDER
      ctx.fillStyle = bgGrad ?? '#0E1118';
      ctx.fillRect(0, 0, width, height);

      // Lane columns (start below top HUD bar so lanes and spawned tiles are 100% unobstructed)
      const laneTop = 128;
      for (let i = 0; i < LANE_FINGERS.length; i += 1) {
        const fid = LANE_FINGERS[i];
        const meta = FINGER_META[fid];
        const lx = boardX + i * laneW;

        ctx.fillStyle = i % 2 === 0 ? 'rgba(24, 29, 40, 0.72)' : 'rgba(18, 22, 31, 0.72)';
        ctx.fillRect(lx + 2, laneTop, laneW - 4, strikeY + 54 - laneTop);

        if (laneFlash[i] > 0) {
          ctx.fillStyle = meta.color;
          ctx.globalAlpha = laneFlash[i] * 0.22;
          ctx.fillRect(lx + 2, laneTop, laneW - 4, strikeY + 54 - laneTop);
          ctx.globalAlpha = 1;
        }

        // Center hand divider between left-index (3) and right-index (4)
        if (i === 4) {
          ctx.strokeStyle = 'rgba(224, 139, 62, 0.32)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(lx, laneTop);
          ctx.lineTo(lx, strikeY + 54);
          ctx.stroke();
        }

        // Bottom lane receptor keycap
        const rx = lx + 6;
        const rw = laneW - 12;
        ctx.fillStyle = '#191E2A';
        ctx.strokeStyle = laneFlash[i] > 0.1 ? '#F4C97A' : meta.color;
        ctx.lineWidth = laneFlash[i] > 0.1 ? 2.4 : 1.4;
        ctx.beginPath();
        ctx.roundRect(rx, strikeY - 22, rw, 44, 8);
        ctx.fill();
        ctx.stroke();

        // Anchor home key inside receptor
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.fillStyle = '#F4F1EA';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(meta.homeKey, lx + laneW / 2, strikeY - 3);

        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.fillStyle = '#9AA0AC';
        ctx.fillText(meta.short, lx + laneW / 2, strikeY + 12);
      }

      // Glowing Brass Strike Line
      ctx.strokeStyle = 'rgba(244, 201, 122, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(boardX, strikeY);
      ctx.lineTo(boardX + boardW, strikeY);
      ctx.stroke();

      // Falling Sculpted Keycap Tiles
      for (const tile of tiles) {
        const meta = FINGER_META[tile.finger];
        const cx = boardX + (tile.laneIndex + 0.5) * laneW;
        const tw = Math.min(laneW - 16, 68);
        const th = 46;
        const inStrike = Math.abs(tile.y - strikeY) <= 56;

        ctx.save();
        ctx.translate(cx, tile.y);

        // Tile shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.roundRect(-tw / 2, -th / 2 + 4, tw, th, 9);
        ctx.fill();

        // Keycap body
        ctx.fillStyle = inStrike ? '#E08B3E' : '#202636';
        ctx.strokeStyle = inStrike ? '#F4C97A' : meta.color;
        ctx.lineWidth = inStrike ? 2.5 : 1.8;
        ctx.beginPath();
        ctx.roundRect(-tw / 2, -th / 2, tw, th, 9);
        ctx.fill();
        ctx.stroke();

        // Finger color bar
        ctx.fillStyle = inStrike ? '#0F1116' : meta.color;
        ctx.fillRect(-tw / 2 + 10, th / 2 - 6, tw - 20, 3);

        // Subtle Shift indicator for shifted symbols
        const tileInfo = lookupCharKey(tile.char);
        if (tileInfo?.needsShift) {
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillStyle = inStrike ? '#0F1116' : '#F4C97A';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText('⇧', -tw / 2 + 7, -th / 2 + 5);
        }

        // Key glyph
        ctx.font = '800 20px "JetBrains Mono", monospace';
        ctx.fillStyle = inStrike ? '#0F1116' : '#F4F1EA';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tile.char, 0, -2);

        ctx.restore();
      }

      // Particles
      for (const p of sparks) {
        if (!p.active) continue;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating judge tags
      for (const f of floaters) {
        ctx.globalAlpha = Math.min(1, f.life * 2);
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillStyle = f.color;
        ctx.textAlign = 'center';
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;

      if (hurtFlash > 0.01) {
        ctx.fillStyle = `rgba(224, 82, 82, ${hurtFlash * 0.22})`;
        ctx.fillRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      ro.disconnect();
    };
  }, [runKey, poolId, tempoId, sessionNonce]);

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-[#0C0E13]">
      <canvas
        ref={canvasRef}
        data-testid="cadence-canvas"
        className="block w-full h-full"
      />

      {/* Perimeter HUD */}
      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 pt-16">
        <div className="flex flex-wrap items-start justify-between gap-3">
          {/* Top-Left: Timer, Lives & Score */}
          <div className="flex items-center gap-5 bg-[#111318]/90 border border-[#E08B3E]/25 rounded-lg px-4 py-2 shadow-lg">
            <div>
              <div className="text-[10px] font-mono text-[#A7A298]">TIME</div>
              <div className="text-2xl font-display font-bold tabular-nums text-[#E08B3E] leading-none">
                {hud.timeLeft}s
              </div>
            </div>
            <div className="h-7 w-px bg-[#F4F1EA]/10" />
            <div>
              <div className="text-[10px] font-mono text-[#A7A298]">SCORE</div>
              <div className="text-2xl font-mono font-bold tabular-nums text-[#F4F1EA] leading-none">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div className="h-7 w-px bg-[#F4F1EA]/10" />
            <div>
              <div className="text-[10px] font-mono text-[#A7A298]">COMBO</div>
              <div className="text-2xl font-mono font-bold tabular-nums text-[#F4C97A] leading-none">
                {hud.streak} <span className="text-xs text-[#2BB673]">{hud.multiplier}x</span>
              </div>
            </div>
            <div className="h-7 w-px bg-[#F4F1EA]/10" />
            <div>
              <div className="text-[10px] font-mono text-[#A7A298]">LIVES</div>
              <div className="flex items-center gap-1 mt-1">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <span
                    key={idx}
                    className={`w-2.5 h-2.5 rounded-full ${
                      idx < hud.lives ? 'bg-[#E05252]' : 'bg-[#2C3240]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Top-Right: Pool & Tempo Controls (Interactive) */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 bg-[#111318]/90 border border-[#F4F1EA]/12 rounded-lg px-2.5 py-1.5 shadow-lg">
            <div className="flex flex-wrap items-center gap-0.5">
              {(Object.keys(KEY_POOLS) as KeyPoolId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setPoolId(id);
                    setSessionNonce((n) => n + 1);
                  }}
                  className={`px-1.5 py-1 rounded text-[10.5px] font-mono transition-colors whitespace-nowrap ${
                    poolId === id
                      ? 'bg-[#E08B3E] text-[#0F1116] font-bold'
                      : 'text-[#A7A298] hover:text-[#F4F1EA] hover:bg-[#1C212D]'
                  }`}
                >
                  {KEY_POOLS[id].label}
                </button>
              ))}
            </div>
            <div className="h-5 w-px bg-[#F4F1EA]/10" />
            <div className="flex items-center gap-1">
              {(Object.keys(TEMPO_CONFIG) as TempoId[]).map((tid) => (
                <button
                  key={tid}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setTempoId(tid);
                    setSessionNonce((n) => n + 1);
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-mono transition-colors whitespace-nowrap ${
                    tempoId === tid
                      ? 'bg-[#252B37] text-[#F4C97A] font-semibold'
                      : 'text-[#A7A298] hover:text-[#F4F1EA]'
                  }`}
                >
                  {TEMPO_CONFIG[tid].label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Strip: Live Finger Placement Cue & Telemetry */}
        <div className="flex flex-wrap items-center justify-center sm:justify-between gap-3 sm:pl-14">
          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-[#111318]/92 border border-[#E08B3E]/30 rounded-lg px-3.5 py-1.5 text-xs font-mono text-[#F4F1EA]">
              {hud.nextHint}
            </div>
            {capsLockOn && (
              <div className="bg-[#3A2712]/95 border border-[#F4C97A] rounded-lg px-2.5 py-1.5 text-[11px] font-mono font-bold text-[#F4C97A]">
                CAPS LOCK ON
              </div>
            )}
          </div>
          <div className="bg-[#111318]/92 border border-[#F4F1EA]/12 rounded-lg px-3.5 py-1.5 text-xs font-mono text-[#A7A298] tabular-nums">
            {hud.wpm} WPM · <span className="text-[#2BB673]">{hud.accuracy}% Acc</span> ·{' '}
            <span className="text-[#F4C97A]">{hud.perfects} Perfect</span>
          </div>
        </div>
      </div>
    </div>
  );
}
