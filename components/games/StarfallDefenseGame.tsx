'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ARCADE_CAPS_WORDS,
  ARCADE_CODE_TOKENS,
  ARCADE_HEAVY_WORDS,
  ARCADE_MEDIUM_WORDS,
  ARCADE_SHORT_WORDS,
} from '@/lib/typing/curriculum';
import {
  calculateAccuracy,
  calculateConsistency,
  calculateNetWpm,
  calculateRawWpm,
  computeComboMultiplier,
  pickWeakBiasedWord,
  scoreWordDestroy,
} from '@/lib/typing/metrics';
import { FINGER_META, getFingerForKey, lookupCharKey } from '@/lib/typing/keyboardData';
import { soundEngine } from '@/lib/typing/sound';
import type { KeyStat, SessionTelemetry } from '@/lib/typing/types';

type StarfallDifficulty = 'cadet' | 'pilot' | 'ace';
type StarfallPoolMode = 'words' | 'caps' | 'code';
const POOL_MODE_META: Record<StarfallPoolMode, { label: string }> = {
  words: { label: 'Words' },
  caps: { label: 'Caps' },
  code: { label: 'Code' },
};
const DIFFICULTY_SPEED: Record<StarfallDifficulty, { label: string; mult: number }> = {
  cadet: { label: 'Cadet', mult: 0.78 },
  pilot: { label: 'Pilot', mult: 1.0 },
  ace: { label: 'Ace', mult: 1.28 },
};

type EnemyKind = 'scout' | 'weaver' | 'dreadnought' | 'splitter' | 'shard';

interface Enemy {
  id: number;
  kind: EnemyKind;
  word: string;
  typedIndex: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseX: number;
  phase: number;
  hitFlash: number;
  dying: number; // >0 means KO dissolve countdown
  telegraph: number; // 0..1 for dreadnought warning
  radius: number;
}

interface LaserBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  color: string;
}

interface Particle {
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

interface HudSnapshot {
  score: number;
  wave: number;
  shields: number;
  maxShields: number;
  streak: number;
  multiplier: number;
  wpm: number;
  accuracy: number;
  empCharge: number; // 0..100
  destroyed: number;
  lockedWord: string;
  lockedTyped: number;
}

interface StarfallDefenseGameProps {
  paused: boolean;
  runKey: number;
  weakKeys?: string[];
  onFinish: (telemetry: SessionTelemetry, keyStats: Record<string, KeyStat>) => void;
}

const MAX_PARTICLES = 240;

export default function StarfallDefenseGame({
  paused,
  runKey,
  weakKeys = [],
  onFinish,
}: StarfallDefenseGameProps) {
  const [difficulty, setDifficulty] = useState<StarfallDifficulty>('pilot');
  const [poolMode, setPoolMode] = useState<StarfallPoolMode>('words');
  const [weakKeyMode, setWeakKeyMode] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  const onFinishRef = useRef(onFinish);
  const diffRef = useRef<StarfallDifficulty>(difficulty);
  const weakKeyModeRef = useRef(weakKeyMode);
  const weakKeysRef = useRef(weakKeys);
  useEffect(() => {
    pausedRef.current = paused;
    onFinishRef.current = onFinish;
    diffRef.current = difficulty;
    weakKeyModeRef.current = weakKeyMode;
    weakKeysRef.current = weakKeys;
  }, [paused, onFinish, difficulty, weakKeyMode, weakKeys]);

  const [hud, setHud] = useState<HudSnapshot>({
    score: 0,
    wave: 1,
    shields: 3,
    maxShields: 3,
    streak: 0,
    multiplier: 1,
    wpm: 0,
    accuracy: 100,
    empCharge: 0,
    destroyed: 0,
    lockedWord: '',
    lockedTyped: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = canvas.clientWidth || 1280;
    let height = canvas.clientHeight || 720;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let bgGrad: CanvasGradient | null = null;

    const resize = () => {
      if (!canvas) return;
      width = Math.max(320, canvas.clientWidth);
      height = Math.max(320, canvas.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, '#0C0E13');
      bgGrad.addColorStop(1, '#151922');
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // Pre-allocated zero-GC particle ring buffer
    const particles: Particle[] = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.5,
      size: 2,
      color: '#E08B3E',
    }));
    let particleCursor = 0;

    const spawnParticles = (
      x: number,
      y: number,
      count: number,
      color: string,
      speed = 180
    ) => {
      for (let i = 0; i < count; i += 1) {
        const p = particles[particleCursor];
        particleCursor = (particleCursor + 1) % MAX_PARTICLES;
        const angle = Math.random() * Math.PI * 2;
        const mag = speed * (0.35 + Math.random() * 0.85);
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * mag;
        p.vy = Math.sin(angle) * mag;
        p.life = 0.28 + Math.random() * 0.35;
        p.maxLife = p.life;
        p.size = 1.8 + Math.random() * 2.8;
        p.color = color;
      }
    };

    // Ambient starfield
    const stars = Array.from({ length: 90 }, () => ({
      x: Math.random(),
      y: Math.random(),
      speed: 8 + Math.random() * 24,
      size: 0.8 + Math.random() * 1.6,
      alpha: 0.2 + Math.random() * 0.5,
    }));

    // Simulation state
    let nextEnemyId = 1;
    const enemies: Enemy[] = [];
    const beams: LaserBeam[] = [];
    let lockedEnemyId: number | null = null;
    let score = 0;
    let wave = 1;
    let destroyed = 0;
    let shields = 3;
    const maxShields = 3;
    let streak = 0;
    let maxStreak = 0;
    let empCharge = 0;
    let empWaveRadius = 0;
    let empWaveAlpha = 0;
    let turretAngle = -Math.PI / 2;
    let turretRecoil = 0;

    let hitstop = 0;
    let trauma = 0;
    let hurtFlash = 0;
    let gameOverTimer = -1;
    let finished = false;

    // Telemetry
    const startTime = performance.now();
    let elapsedActiveMs = 0;
    let lastKeyTime = 0;
    let correctChars = 0;
    let totalChars = 0;
    let errors = 0;
    let secAccum = 0;
    let charsThisSec = 0;
    const wpmTimeline: number[] = [];
    const keyStats: Record<string, KeyStat> = {};

    const recordKey = (char: string, hit: boolean, latencyMs: number) => {
      const k = char.toLowerCase();
      if (!keyStats[k]) {
        keyStats[k] = { key: k, hits: 0, misses: 0, totalLatencyMs: 0, samples: 0 };
      }
      if (hit) {
        keyStats[k].hits += 1;
      } else {
        keyStats[k].misses += 1;
      }
      if (latencyMs > 15 && latencyMs < 2500) {
        keyStats[k].totalLatencyMs += latencyMs;
        keyStats[k].samples += 1;
      }
    };

    const usedFirstLetters = () =>
      new Set(enemies.filter((e) => e.dying <= 0).map((e) => e.word[0]));

    const pickUniqueWord = (pool: string[]): string => {
      const used = usedFirstLetters();
      const activeWeak = weakKeyModeRef.current ? weakKeysRef.current : [];
      for (let attempt = 0; attempt < 24; attempt += 1) {
        const candidate =
          activeWeak.length > 0
            ? pickWeakBiasedWord(pool, activeWeak)
            : pool[Math.floor(Math.random() * pool.length)];
        if (!used.has(candidate[0])) return candidate;
      }
      return pool[Math.floor(Math.random() * pool.length)];
    };

    const spawnEnemy = (forceKind?: EnemyKind, originX?: number, originY?: number) => {
      const roll = Math.random();
      let kind: EnemyKind = forceKind ?? 'scout';
      if (!forceKind) {
        if (wave >= 3 && roll < 0.16) kind = 'dreadnought';
        else if (wave >= 2 && roll < 0.36) kind = 'splitter';
        else if (roll < 0.65) kind = 'weaver';
        else kind = 'scout';
      }

      const pool =
        poolMode === 'caps'
          ? ARCADE_CAPS_WORDS
          : poolMode === 'code'
            ? ARCADE_CODE_TOKENS
            : kind === 'dreadnought'
              ? ARCADE_HEAVY_WORDS
              : kind === 'weaver' || kind === 'splitter'
                ? ARCADE_MEDIUM_WORDS
                : ARCADE_SHORT_WORDS;

      const word = pickUniqueWord(pool);
      const margin = Math.min(130, width * 0.14);
      const x =
        originX !== undefined
          ? Math.max(margin, Math.min(width - margin, originX))
          : margin + Math.random() * Math.max(80, width - margin * 2);
      const y = originY !== undefined ? originY : -24;

      const speedRamp = (1 + (wave - 1) * 0.13) * DIFFICULTY_SPEED[diffRef.current].mult;
      const baseVy =
        kind === 'dreadnought'
          ? 24
          : kind === 'shard'
            ? 56
            : kind === 'scout'
              ? 46
              : kind === 'splitter'
                ? 36
                : 34;

      enemies.push({
        id: nextEnemyId++,
        kind,
        word,
        typedIndex: 0,
        x,
        y,
        vx: kind === 'shard' ? (Math.random() < 0.5 ? -48 : 48) : 0,
        vy: baseVy * speedRamp,
        baseX: x,
        phase: Math.random() * Math.PI * 2,
        hitFlash: 0,
        dying: 0,
        telegraph: 0,
        radius: kind === 'dreadnought' ? 28 : kind === 'shard' ? 14 : 20,
      });
    };

    // Opening wave spawns immediately so first-paint has clear targets
    spawnEnemy('scout', width * 0.34, 72);
    spawnEnemy('weaver', width * 0.66, 36);
    let spawnTimer = 1.65;

    const pushHud = () => {
      const locked = enemies.find((e) => e.id === lockedEnemyId && e.dying <= 0);
      setHud({
        score,
        wave,
        shields,
        maxShields,
        streak,
        multiplier: computeComboMultiplier(streak),
        wpm: calculateNetWpm(correctChars, elapsedActiveMs),
        accuracy: calculateAccuracy(correctChars, totalChars),
        empCharge: Math.min(100, Math.round(empCharge)),
        destroyed,
        lockedWord: locked ? locked.word : '',
        lockedTyped: locked ? locked.typedIndex : 0,
      });
    };
    pushHud();

    const triggerEmp = () => {
      if (empCharge < 100 || finished) return;
      empCharge = 0;
      empWaveRadius = 20;
      empWaveAlpha = 1;
      trauma = Math.min(1, trauma + 0.65);
      hitstop = 0.055;
      soundEngine.playHeavyImpact();

      for (const e of enemies) {
        if (e.dying > 0) continue;
        e.dying = 0.26;
        destroyed += 1;
        score += scoreWordDestroy(e.word.length, streak, wave);
        spawnParticles(e.x, e.y, 16, '#E08B3E', 230);
      }
      lockedEnemyId = null;
      wave = Math.max(wave, 1 + Math.floor(destroyed / 8));
      pushHud();
    };

    const finalizeRun = () => {
      if (finished) return;
      finished = true;
      const durationSec = Math.max(1, Math.round(elapsedActiveMs / 1000));
      const netWpm = calculateNetWpm(correctChars, elapsedActiveMs);
      const rawWpm = calculateRawWpm(totalChars, elapsedActiveMs);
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

      soundEngine.playDefeat();
      onFinishRef.current(
        {
          id: `starfall-${Date.now()}`,
          timestamp: Date.now(),
          mode: 'starfall',
          subLabel: `Wave ${wave} · ${destroyed} Targets Cleared`,
          victory: false,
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
          waveOrStage: `Wave ${wave}`,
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
      if (pausedRef.current || finished || gameOverTimer >= 0) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;

      if (ev.key === 'Tab') {
        ev.preventDefault();
        triggerEmp();
        return;
      }

      if (ev.key.length !== 1) return;
      let ch: string;
      if (poolMode === 'code') {
        if (ev.key === ' ') return;
        ch = ev.key;
      } else if (poolMode === 'caps') {
        if (!/^[a-zA-Z]$/.test(ev.key)) return;
        ch = ev.key;
      } else {
        ch = ev.key.toLowerCase();
        if (!/^[a-z]$/.test(ch)) return;
      }
      ev.preventDefault();

      const now = performance.now();
      const latency = lastKeyTime > 0 ? now - lastKeyTime : 0;
      lastKeyTime = now;

      let target = enemies.find((e) => e.id === lockedEnemyId && e.dying <= 0);
      if (!target) {
        // Pick lowest matching enemy (closest threat first)
        const candidates = enemies
          .filter((e) => e.dying <= 0 && e.word[0] === ch)
          .sort((a, b) => b.y - a.y);
        target = candidates[0];
        if (target) {
          lockedEnemyId = target.id;
        }
      }

      totalChars += 1;

      if (target && target.word[target.typedIndex] === ch) {
        correctChars += 1;
        charsThisSec += 1;
        streak += 1;
        maxStreak = Math.max(maxStreak, streak);
        recordKey(ch, true, latency);

        target.typedIndex += 1;
        target.hitFlash = 0.08;
        target.y = Math.max(-10, target.y - 7); // tactile knockback

        const turretX = width * 0.5;
        const turretY = height - 42;
        turretAngle = Math.atan2(target.y - turretY, target.x - turretX);
        turretRecoil = 1;

        beams.push({
          x1: turretX + Math.cos(turretAngle) * 24,
          y1: turretY + Math.sin(turretAngle) * 24,
          x2: target.x,
          y2: target.y,
          life: 0.12,
          maxLife: 0.12,
          color: '#E08B3E',
        });

        spawnParticles(target.x, target.y, 5, '#F4C97A', 140);
        soundEngine.playKeyHit(streak);

        if (target.typedIndex >= target.word.length) {
          // Enemy destroyed!
          target.dying = 0.28;
          lockedEnemyId = null;
          destroyed += 1;
          const pts = scoreWordDestroy(target.word.length, streak, wave);
          score += pts;
          empCharge = Math.min(100, empCharge + (target.kind === 'dreadnought' ? 28 : 14));

          const isHeavy = target.kind === 'dreadnought' || target.kind === 'splitter';
          hitstop = isHeavy ? 0.06 : 0.032;
          trauma = Math.min(1, trauma + (isHeavy ? 0.42 : 0.2));
          spawnParticles(
            target.x,
            target.y,
            isHeavy ? 26 : 14,
            target.kind === 'weaver' ? '#2BB673' : '#E08B3E',
            isHeavy ? 240 : 185
          );
          if (isHeavy) soundEngine.playHeavyImpact();
          else soundEngine.playWordClear(streak);

          // Splitter breaks into 2 swift shards
          if (target.kind === 'splitter') {
            spawnEnemy('shard', target.x - 42, target.y + 8);
            spawnEnemy('shard', target.x + 42, target.y + 8);
          }

          const newWave = 1 + Math.floor(destroyed / 7);
          if (newWave > wave) {
            wave = newWave;
          }
        }
      } else {
        // Missed keystroke
        errors += 1;
        streak = 0;
        trauma = Math.min(1, trauma + 0.12);
        const expected = target ? target.word[target.typedIndex] : ch;
        recordKey(expected, false, latency);
        soundEngine.playKeyMiss();
      }

      pushHud();
    };

    const onBlur = () => {
      // Clear transient recoil/key timer cleanly without auto-pausing
      lastKeyTime = 0;
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      if (typeof ev.getModifierState === 'function') {
        setCapsLockOn(ev.getModifierState('CapsLock'));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let rafId = 0;
    let prev = performance.now();

    const drawEnemy = (e: Enemy) => {
      const alpha = e.dying > 0 ? Math.max(0, e.dying / 0.28) : 1;
      const scale = e.dying > 0 ? 1 + (1 - alpha) * 0.45 : 1;
      const isLocked = e.id === lockedEnemyId && e.dying <= 0;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(e.x, e.y);
      ctx.scale(scale, scale);

      // Telegraph danger halo when near bottom or dreadnought charging
      if (e.telegraph > 0.1 && e.dying <= 0) {
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 10 + Math.sin(performance.now() * 0.02) * 3, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(224, 82, 82, ${0.35 + e.telegraph * 0.6})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Lock-on bracket
      if (isLocked) {
        const b = e.radius + 9;
        ctx.strokeStyle = '#E08B3E';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-b, -b + 7);
        ctx.lineTo(-b, -b);
        ctx.lineTo(-b + 7, -b);
        ctx.moveTo(b - 7, -b);
        ctx.lineTo(b, -b);
        ctx.lineTo(b, -b + 7);
        ctx.moveTo(b, b - 7);
        ctx.lineTo(b, b);
        ctx.lineTo(b - 7, b);
        ctx.moveTo(-b + 7, b);
        ctx.lineTo(-b, b);
        ctx.lineTo(-b, b - 7);
        ctx.stroke();
      }

      // Archetype hull silhouette
      const flash = e.hitFlash > 0;
      if (e.kind === 'scout' || e.kind === 'shard') {
        ctx.beginPath();
        ctx.moveTo(0, e.radius);
        ctx.lineTo(-e.radius * 0.85, -e.radius * 0.8);
        ctx.lineTo(0, -e.radius * 0.4);
        ctx.lineTo(e.radius * 0.85, -e.radius * 0.8);
        ctx.closePath();
        ctx.fillStyle = flash ? '#FFFFFF' : e.kind === 'shard' ? '#D97757' : '#263042';
        ctx.strokeStyle = e.kind === 'shard' ? '#F4C97A' : '#8BA4C7';
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
      } else if (e.kind === 'weaver') {
        ctx.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const ang = (i * Math.PI) / 3 + Math.PI / 6;
          const px = Math.cos(ang) * e.radius;
          const py = Math.sin(ang) * e.radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = flash ? '#FFFFFF' : '#18332B';
        ctx.strokeStyle = '#2BB673';
        ctx.lineWidth = 2.2;
        ctx.fill();
        ctx.stroke();
      } else if (e.kind === 'splitter') {
        ctx.beginPath();
        ctx.arc(-6, 0, e.radius * 0.65, 0, Math.PI * 2);
        ctx.arc(6, 0, e.radius * 0.65, 0, Math.PI * 2);
        ctx.fillStyle = flash ? '#FFFFFF' : '#352617';
        ctx.strokeStyle = '#E08B3E';
        ctx.lineWidth = 2.2;
        ctx.fill();
        ctx.stroke();
      } else {
        // Dreadnought armored cruiser
        ctx.beginPath();
        ctx.moveTo(0, e.radius + 4);
        ctx.lineTo(-e.radius, 0);
        ctx.lineTo(-e.radius * 0.75, -e.radius * 0.9);
        ctx.lineTo(e.radius * 0.75, -e.radius * 0.9);
        ctx.lineTo(e.radius, 0);
        ctx.closePath();
        ctx.fillStyle = flash ? '#FFFFFF' : '#3A1C22';
        ctx.strokeStyle = '#E05252';
        ctx.lineWidth = 2.6;
        ctx.fill();
        ctx.stroke();
      }

      // Word label plaque directly beneath hull
      if (e.dying <= 0) {
        ctx.font = '600 15px "JetBrains Mono", monospace';
        const textWidth = ctx.measureText(e.word).width;
        const padX = 10;
        const boxW = textWidth + padX * 2;
        const boxH = 26;
        const boxY = e.radius + 8;

        ctx.fillStyle = isLocked ? 'rgba(22, 18, 14, 0.96)' : 'rgba(15, 17, 22, 0.88)';
        ctx.strokeStyle = isLocked ? '#E08B3E' : 'rgba(244, 241, 234, 0.22)';
        ctx.lineWidth = isLocked ? 1.8 : 1;
        ctx.beginPath();
        ctx.roundRect(-boxW / 2, boxY, boxW, boxH, 5);
        ctx.fill();
        ctx.stroke();

        const typedPart = e.word.slice(0, e.typedIndex);
        const nextChar = e.word[e.typedIndex] ?? '';
        const remPart = e.word.slice(e.typedIndex + 1);

        const startX = -textWidth / 2;
        const baselineY = boxY + 18;
        ctx.textAlign = 'left';

        // Typed characters (emerald)
        if (typedPart) {
          ctx.fillStyle = '#2BB673';
          ctx.fillText(typedPart, startX, baselineY);
        }
        const typedW = ctx.measureText(typedPart).width;

        // Next character (brass amber highlight)
        if (nextChar) {
          ctx.fillStyle = isLocked ? '#F4C97A' : '#E08B3E';
          ctx.fillText(nextChar, startX + typedW, baselineY);
        }
        const nextW = ctx.measureText(nextChar).width;

        // Remaining characters (ivory)
        if (remPart) {
          ctx.fillStyle = '#F4F1EA';
          ctx.fillText(remPart, startX + typedW + nextW, baselineY);
        }
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const rawDt = (now - prev) / 1000;
      prev = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      if (!pausedRef.current && !finished) {
        if (gameOverTimer >= 0) {
          gameOverTimer -= dt;
          if (gameOverTimer <= 0) {
            finalizeRun();
            return;
          }
        }

        // Real-dt visual timers (shake, flash, hitstop)
        if (hitstop > 0) {
          hitstop = Math.max(0, hitstop - dt);
        }
        if (trauma > 0) trauma = Math.max(0, trauma - dt * 1.9);
        if (hurtFlash > 0) hurtFlash = Math.max(0, hurtFlash - dt * 2.8);
        if (turretRecoil > 0) turretRecoil = Math.max(0, turretRecoil - dt * 8);
        if (empWaveAlpha > 0) {
          empWaveRadius += dt * Math.max(width, height) * 1.1;
          empWaveAlpha = Math.max(0, empWaveAlpha - dt * 1.8);
        }

        const simDt = hitstop > 0 ? 0 : dt;

        if (simDt > 0 && gameOverTimer < 0) {
          elapsedActiveMs += simDt * 1000;
          secAccum += simDt;
          if (secAccum >= 1) {
            wpmTimeline.push(Math.round((charsThisSec / 5) * 60));
            charsThisSec = 0;
            secAccum -= 1;
            pushHud();
          }

          // Spawn cadence
          spawnTimer -= simDt;
          const activeCount = enemies.filter((e) => e.dying <= 0).length;
          const maxConcurrent = Math.min(8, 3 + wave);
          if (spawnTimer <= 0 && activeCount < maxConcurrent) {
            spawnEnemy();
            spawnTimer = Math.max(0.95, 2.35 - wave * 0.14);
          }

          const defenseY = height - 86;

          for (let i = enemies.length - 1; i >= 0; i -= 1) {
            const e = enemies[i];
            if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

            if (e.dying > 0) {
              e.dying -= dt;
              if (e.dying <= 0) {
                enemies.splice(i, 1);
              }
              continue;
            }

            e.phase += simDt * 2.4;
            e.y += e.vy * simDt;

            if (e.kind === 'weaver') {
              e.x = e.baseX + Math.sin(e.phase) * Math.min(90, width * 0.08);
            } else if (e.kind === 'shard') {
              e.x += e.vx * simDt;
              if (e.x < 60 || e.x > width - 60) e.vx *= -1;
            } else if (e.kind === 'scout') {
              // Subtle homing drift toward center turret
              e.x += (width * 0.5 - e.x) * 0.12 * simDt;
            }

            const distRatio = e.y / defenseY;
            if (distRatio > 0.65) {
              e.telegraph = Math.min(1, (distRatio - 0.65) / 0.35);
            }

            if (e.y >= defenseY) {
              // Enemy breached shields!
              if (lockedEnemyId === e.id) lockedEnemyId = null;
              enemies.splice(i, 1);
              shields = Math.max(0, shields - 1);
              streak = 0;
              trauma = 0.7;
              hurtFlash = 1;
              hitstop = 0.065;
              spawnParticles(e.x, defenseY, 24, '#E05252', 220);
              soundEngine.playDamage();
              pushHud();

              if (shields <= 0) {
                gameOverTimer = 0.5;
              }
            }
          }
        }

        // Update stars, beams, particles
        for (const s of stars) {
          s.y += (s.speed * dt) / height;
          if (s.y > 1) {
            s.y = 0;
            s.x = Math.random();
          }
        }
        for (let i = beams.length - 1; i >= 0; i -= 1) {
          beams[i].life -= dt;
          if (beams[i].life <= 0) beams.splice(i, 1);
        }
        for (let i = 0; i < MAX_PARTICLES; i += 1) {
          const p = particles[i];
          if (!p.active) continue;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.96;
          p.vy *= 0.96;
          p.life -= dt;
          if (p.life <= 0) p.active = false;
        }
      }

      // Render frame
      ctx.save();
      if (trauma > 0) {
        const shake = trauma * trauma * 10;
        ctx.translate((Math.random() * 2 - 1) * shake, (Math.random() * 2 - 1) * shake);
      }

      // Deep workshop-space obsidian gradient
      ctx.fillStyle = bgGrad ?? '#0C0E13';
      ctx.fillRect(0, 0, width, height);

      // Subtle architectural grid lines
      ctx.strokeStyle = 'rgba(244, 241, 234, 0.03)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < width; gx += 64) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }

      // Starfield
      for (const s of stars) {
        ctx.fillStyle = `rgba(244, 241, 234, ${s.alpha})`;
        ctx.fillRect(s.x * width, s.y * height, s.size, s.size);
      }

      // Defense perimeter line
      const defenseY = height - 86;
      ctx.strokeStyle =
        shields === 1 ? 'rgba(224, 82, 82, 0.55)' : 'rgba(224, 139, 62, 0.25)';
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(24, defenseY);
      ctx.lineTo(width - 24, defenseY);
      ctx.stroke();
      ctx.setLineDash([]);

      // EMP shockwave ring
      if (empWaveAlpha > 0) {
        ctx.beginPath();
        ctx.arc(width * 0.5, height - 42, empWaveRadius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(224, 139, 62, ${empWaveAlpha})`;
        ctx.lineWidth = 5;
        ctx.stroke();
      }

      // Laser beams
      for (const b of beams) {
        const a = b.life / b.maxLife;
        ctx.strokeStyle = `rgba(244, 201, 122, ${a})`;
        ctx.lineWidth = 3 * a + 1;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
      }

      // Enemies
      for (const e of enemies) {
        drawEnemy(e);
      }

      // Particles
      for (let i = 0; i < MAX_PARTICLES; i += 1) {
        const p = particles[i];
        if (!p.active) continue;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Brass Turret
      const tx = width * 0.5;
      const ty = height - 42;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(turretAngle + Math.PI / 2);
      const recoilOffset = turretRecoil * 6;
      // Barrel
      ctx.fillStyle = '#E08B3E';
      ctx.fillRect(-4, -26 + recoilOffset, 8, 22);
      // Chassis
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fillStyle = '#1E2430';
      ctx.strokeStyle = '#E08B3E';
      ctx.lineWidth = 2.5;
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Hurt peripheral vignette
      if (hurtFlash > 0 || shields === 1) {
        const edgeAlpha = Math.max(hurtFlash * 0.45, shields === 1 ? 0.14 : 0);
        const vig = ctx.createRadialGradient(
          width / 2,
          height / 2,
          Math.min(width, height) * 0.25,
          width / 2,
          height / 2,
          Math.max(width, height) * 0.65
        );
        vig.addColorStop(0, 'rgba(224, 82, 82, 0)');
        vig.addColorStop(1, `rgba(224, 82, 82, ${edgeAlpha})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, width, height);
      }

      ctx.restore();
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      ro.disconnect();
    };
  }, [runKey, poolMode]);

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      {/* Isolated Canvas Surface */}
      <canvas
        ref={canvasRef}
        data-testid="starfall-canvas"
        className="block w-full h-full"
      />

      {/* World-Matched Low-Occlusion Perimeter HUD */}
      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-5 pt-16">
        <div className="flex items-start justify-between gap-4">
          {/* Top-Left Cluster: Shields & Wave */}
          <div className="flex items-center gap-6 bg-[#111318]/85 border border-[#E08B3E]/25 rounded-lg px-4 py-2.5 shadow-lg">
            <div>
              <div className="text-[11px] font-mono tracking-wider text-[#A7A298]">
                SHIELDS
              </div>
              <div className="mt-1 flex items-center gap-1.5" aria-label={`Shields ${hud.shields} of ${hud.maxShields}`}>
                {Array.from({ length: hud.maxShields }).map((_, idx) => {
                  const full = idx < hud.shields;
                  return (
                    <svg
                      key={idx}
                      viewBox="0 0 24 24"
                      className="w-5 h-5"
                      aria-hidden="true"
                    >
                      <path
                        d="M12 2L4 5.5v6.2c0 5.1 3.4 9.7 8 10.8 4.6-1.1 8-5.7 8-10.8V5.5L12 2z"
                        fill={full ? '#E08B3E' : 'transparent'}
                        stroke={full ? '#F4C97A' : '#4B505C'}
                        strokeWidth="2"
                      />
                    </svg>
                  );
                })}
              </div>
            </div>

            <div className="h-8 w-px bg-[#F4F1EA]/10" />

            <div>
              <div className="text-[11px] font-mono tracking-wider text-[#A7A298]">
                WAVE
              </div>
              <div className="text-2xl font-display font-bold tabular-nums leading-none text-[#F4F1EA]">
                {hud.wave}
              </div>
            </div>

            <div className="h-8 w-px bg-[#F4F1EA]/10" />

            <div>
              <div className="text-[11px] font-mono tracking-wider text-[#A7A298]">
                SCORE
              </div>
              <div className="text-2xl font-mono font-bold tabular-nums leading-none text-[#E08B3E]">
                {hud.score.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Top-Right Telemetry Cluster: WPM, Accuracy, Combo */}
          <div className="flex items-center gap-5 bg-[#111318]/85 border border-[#F4F1EA]/12 rounded-lg px-4 py-2.5 shadow-lg">
            <div className="text-right">
              <div className="text-[11px] font-mono tracking-wider text-[#A7A298]">
                NET WPM
              </div>
              <div className="text-2xl font-mono font-bold tabular-nums leading-none text-[#F4F1EA]">
                {hud.wpm}
              </div>
            </div>
            <div className="h-8 w-px bg-[#F4F1EA]/10" />
            <div className="text-right">
              <div className="text-[11px] font-mono tracking-wider text-[#A7A298]">
                ACCURACY
              </div>
              <div className="text-2xl font-mono font-bold tabular-nums leading-none text-[#2BB673]">
                {hud.accuracy}%
              </div>
            </div>
            <div className="h-8 w-px bg-[#F4F1EA]/10" />
            <div className="text-right">
              <div className="text-[11px] font-mono tracking-wider text-[#A7A298]">
                COMBO
              </div>
              <div className="text-2xl font-mono font-bold tabular-nums leading-none text-[#F4C97A]">
                {hud.multiplier}x
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Perimeter Strip: EMP Charge, Live Finger Cue & Wave Controls */}
        <div className="flex flex-wrap items-end justify-between gap-3 sm:pl-14">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="bg-[#111318]/85 border border-[#F4F1EA]/12 rounded-lg px-3.5 py-2 flex items-center gap-3">
              <div className="text-[11px] font-mono tracking-wider text-[#A7A298]">
                EMP PULSE [TAB]
              </div>
              <div className="w-24 h-2 bg-[#232834] rounded-full overflow-hidden">
                <div
                  className="h-full transition-transform duration-150 origin-left"
                  style={{
                    transform: `scaleX(${hud.empCharge / 100})`,
                    backgroundColor: hud.empCharge >= 100 ? '#2BB673' : '#E08B3E',
                  }}
                />
              </div>
              <span className="text-xs font-mono tabular-nums text-[#F4F1EA]">
                {hud.empCharge >= 100 ? 'READY' : `${hud.empCharge}%`}
              </span>
            </div>

            {hud.lockedWord && hud.lockedTyped < hud.lockedWord.length && (() => {
              const nextCh = hud.lockedWord[hud.lockedTyped];
              const lookup = lookupCharKey(nextCh);
              const finger = FINGER_META[getFingerForKey(nextCh)];
              const shiftLabel =
                lookup?.needsShift && lookup.shiftSide
                  ? `${lookup.shiftSide === 'ShiftLeft' ? 'L-Shift' : 'R-Shift'} + `
                  : '';
              return (
                <div className="bg-[#111318]/90 border border-[#E08B3E]/35 rounded-lg px-3 py-2 text-xs font-mono flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: finger.color }}
                  />
                  <span className="text-[#F4C97A] font-bold">{nextCh}</span>
                  <span className="text-[#A7A298]">
                    {shiftLabel}
                    {finger.short} ({finger.homeKey})
                  </span>
                </div>
              );
            })()}
            {capsLockOn && (
              <div className="bg-[#3A2712]/95 border border-[#F4C97A] rounded-lg px-2.5 py-2 text-[11px] font-mono font-bold text-[#F4C97A]">
                CAPS LOCK ON
              </div>
            )}
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center gap-2 bg-[#111318]/85 border border-[#F4F1EA]/12 rounded-lg px-2.5 py-1.5">
            <div className="flex items-center gap-1">
              {(['words', 'caps', 'code'] as StarfallPoolMode[]).map((pm) => (
                <button
                  key={pm}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setPoolMode(pm);
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
                    poolMode === pm
                      ? 'bg-[#4EA8DE] text-[#0F1116] font-bold'
                      : 'text-[#A7A298] hover:text-[#F4F1EA]'
                  }`}
                >
                  {POOL_MODE_META[pm].label}
                </button>
              ))}
            </div>
            <div className="h-4 w-px bg-[#F4F1EA]/12" />
            <div className="flex items-center gap-1">
              {(['cadet', 'pilot', 'ace'] as StarfallDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setDifficulty(d);
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
                    difficulty === d
                      ? 'bg-[#E08B3E] text-[#0F1116] font-bold'
                      : 'text-[#A7A298] hover:text-[#F4F1EA]'
                  }`}
                >
                  {DIFFICULTY_SPEED[d].label}
                </button>
              ))}
            </div>
            <div className="h-4 w-px bg-[#F4F1EA]/12" />
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setWeakKeyMode((v) => !v);
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
                weakKeyMode
                  ? 'bg-[#2BB673]/20 text-[#2BB673] border border-[#2BB673]/40'
                  : 'text-[#A7A298] hover:text-[#F4F1EA]'
              }`}
            >
              Weak-Key Waves: {weakKeyMode ? 'On' : 'Off'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
