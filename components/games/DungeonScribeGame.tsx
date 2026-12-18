'use client';

import React, { useEffect, useRef, useState } from 'react';
import { DUNGEON_COUNTER_WORDS, DUNGEON_SPELL_WORDS } from '@/lib/typing/curriculum';
import {
  calculateAccuracy,
  calculateConsistency,
  calculateNetWpm,
  calculateRawWpm,
} from '@/lib/typing/metrics';
import { FINGER_META, getFingerForKey, lookupCharKey } from '@/lib/typing/keyboardData';
import { soundEngine } from '@/lib/typing/sound';
import type { KeyStat, SessionTelemetry } from '@/lib/typing/types';

type SpellMode = 'standard' | 'capitals';

interface BossSpec {
  name: string;
  title: string;
  maxHp: number;
  attackInterval: number;
  color: string;
  accent: string;
}

const BOSSES: BossSpec[] = [
  {
    name: 'Clockwork Golem',
    title: 'Stage 1 · Brass Sentinel',
    maxHp: 100,
    attackInterval: 7.5,
    color: '#3A2E24',
    accent: '#E08B3E',
  },
  {
    name: 'Obsidian Wyrm',
    title: 'Stage 2 · Cinder Drake',
    maxHp: 140,
    attackInterval: 6.4,
    color: '#2A1D29',
    accent: '#D97757',
  },
  {
    name: 'Arch-Archivist',
    title: 'Stage 3 · Sovereign Scribe',
    maxHp: 185,
    attackInterval: 5.5,
    color: '#1C2636',
    accent: '#E05252',
  },
];

interface DungeonScribeGameProps {
  paused: boolean;
  runKey: number;
  onFinish: (telemetry: SessionTelemetry, keyStats: Record<string, KeyStat>) => void;
}

export default function DungeonScribeGame({
  paused,
  runKey,
  onFinish,
}: DungeonScribeGameProps) {
  const [spellMode, setSpellMode] = useState<SpellMode>('standard');
  const [capsLockOn, setCapsLockOn] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    pausedRef.current = paused;
    onFinishRef.current = onFinish;
  }, [paused, onFinish]);

  const [hud, setHud] = useState({
    stage: 0,
    bossName: BOSSES[0].name,
    bossTitle: BOSSES[0].title,
    bossHp: BOSSES[0].maxHp,
    bossMaxHp: BOSSES[0].maxHp,
    bossGhostHp: BOSSES[0].maxHp,
    playerHp: 3,
    score: 0,
    streak: 0,
    wpm: 0,
    accuracy: 100,
    spellWord: DUNGEON_SPELL_WORDS[0],
    spellTyped: 0,
    counterActive: false,
    counterWord: '',
    counterTyped: 0,
    telegraphPct: 0,
    bannerText: '',
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = canvas.clientWidth || 1200;
    let height = canvas.clientHeight || 640;
    const resize = () => {
      if (!canvas) return;
      width = Math.max(320, canvas.clientWidth);
      height = Math.max(320, canvas.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // Simulation state
    let stage = 0;
    let bossHp = BOSSES[0].maxHp;
    let bossGhostHp = BOSSES[0].maxHp;
    let playerHp = 3;
    let score = 0;
    let streak = 0;
    let maxStreak = 0;
    let attackCharge = 0; // 0..1
    let bossHitFlash = 0;
    let playerHitFlash = 0;
    let bossRecoil = 0;
    let playerRecoil = 0;
    let hitstop = 0;
    let trauma = 0;
    let bannerText = '';
    let bannerTimer = 0;
    let endTimer = -1;
    let endVictory = false;
    let finished = false;

    const spellPool =
      spellMode === 'capitals'
        ? DUNGEON_SPELL_WORDS.map((w, i) =>
            i % 4 === 0 && w.length <= 5
              ? w.toUpperCase()
              : w.charAt(0).toUpperCase() + w.slice(1)
          )
        : DUNGEON_SPELL_WORDS;
    const counterPool =
      spellMode === 'capitals'
        ? DUNGEON_COUNTER_WORDS.map((w) => `${w.charAt(0).toUpperCase() + w.slice(1)}!`)
        : DUNGEON_COUNTER_WORDS;

    const pickWord = (list: string[], avoid?: string) => {
      let w = list[Math.floor(Math.random() * list.length)];
      if (w === avoid) w = list[(list.indexOf(w) + 1) % list.length];
      return w;
    };

    let spellWord = pickWord(spellPool);
    let spellTyped = 0;
    let counterWord = '';
    let counterTyped = 0;
    let activeTarget: 'spell' | 'counter' | null = null;

    // Projectiles & floating damage text & particles
    const projectiles: Array<{
      x: number;
      y: number;
      tx: number;
      ty: number;
      t: number;
      color: string;
    }> = [];
    const floaters: Array<{
      x: number;
      y: number;
      vy: number;
      text: string;
      color: string;
      life: number;
    }> = [];
    const particles = Array.from({ length: 140 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.5,
      size: 3,
      color: '#E08B3E',
    }));
    let pCursor = 0;

    const burst = (x: number, y: number, count: number, color: string) => {
      for (let i = 0; i < count; i += 1) {
        const p = particles[pCursor];
        pCursor = (pCursor + 1) % particles.length;
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 190;
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd;
        p.life = 0.28 + Math.random() * 0.35;
        p.maxLife = p.life;
        p.size = 2 + Math.random() * 3;
        p.color = color;
      }
    };

    // Telemetry
    let elapsedMs = 0;
    let correctChars = 0;
    let totalChars = 0;
    let errors = 0;
    let lastKeyTime = 0;
    let charsThisSec = 0;
    let secAccum = 0;
    const wpmTimeline: number[] = [];
    const keyStats: Record<string, KeyStat> = {};

    const syncHud = () => {
      const b = BOSSES[stage];
      setHud({
        stage,
        bossName: b.name,
        bossTitle: b.title,
        bossHp: Math.max(0, Math.round(bossHp)),
        bossMaxHp: b.maxHp,
        bossGhostHp: Math.max(0, Math.round(bossGhostHp)),
        playerHp,
        score,
        streak,
        wpm: calculateNetWpm(correctChars, elapsedMs),
        accuracy: calculateAccuracy(correctChars, totalChars),
        spellWord,
        spellTyped,
        counterActive: Boolean(counterWord),
        counterWord,
        counterTyped,
        telegraphPct: Math.round(attackCharge * 100),
        bannerText: bannerTimer > 0 ? bannerText : '',
      });
    };
    syncHud();

    const finishRun = () => {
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

      if (endVictory) soundEngine.playVictory();
      else soundEngine.playDefeat();

      onFinishRef.current(
        {
          id: `dungeon-${Date.now()}`,
          timestamp: Date.now(),
          mode: 'dungeon',
          subLabel: endVictory
            ? 'All 3 Guardians Vanquished'
            : `Fell to ${BOSSES[stage].name}`,
          victory: endVictory,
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
          waveOrStage: `Stage ${stage + 1} / ${BOSSES.length}`,
          wpmTimeline,
          topMissedKeys,
          slowestKeys,
        },
        keyStats
      );
    };

    const damageBoss = (amount: number, label: string, color: string) => {
      bossHp = Math.max(0, bossHp - amount);
      bossHitFlash = 0.12;
      bossRecoil = 1;
      hitstop = amount >= 30 ? 0.055 : 0.032;
      trauma = Math.min(1, trauma + (amount >= 30 ? 0.4 : 0.2));
      const bx = width * 0.72;
      const by = height * 0.46;
      burst(bx, by, amount >= 30 ? 26 : 16, color);
      floaters.push({
        x: bx + (Math.random() - 0.5) * 40,
        y: by - 45,
        vy: -55,
        text: label,
        color,
        life: 0.95,
      });

      if (bossHp <= 0) {
        score += 500 * (stage + 1);
        soundEngine.playHeavyImpact();
        if (stage + 1 < BOSSES.length) {
          stage += 1;
          bossHp = BOSSES[stage].maxHp;
          bossGhostHp = BOSSES[stage].maxHp;
          attackCharge = 0;
          counterWord = '';
          counterTyped = 0;
          activeTarget = null;
          spellWord = pickWord(spellPool, spellWord);
          spellTyped = 0;
          bannerText = `${BOSSES[stage].name} Approaches`;
          bannerTimer = 2.0;
        } else {
          endVictory = true;
          endTimer = 0.55;
        }
      }
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (typeof ev.getModifierState === 'function') {
        setCapsLockOn(ev.getModifierState('CapsLock'));
      }
      if (pausedRef.current || finished || endTimer >= 0) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.key.length !== 1) return;
      let ch: string;
      if (spellMode === 'capitals') {
        if (ev.key === ' ') return;
        ch = ev.key;
      } else {
        ch = ev.key.toLowerCase();
        if (!/^[a-z]$/.test(ch)) return;
      }
      ev.preventDefault();

      const now = performance.now();
      const latency = lastKeyTime > 0 ? now - lastKeyTime : 0;
      lastKeyTime = now;
      totalChars += 1;

      const record = (k: string, hit: boolean) => {
        const keyId = k.toLowerCase();
        if (!keyStats[keyId]) {
          keyStats[keyId] = { key: keyId, hits: 0, misses: 0, totalLatencyMs: 0, samples: 0 };
        }
        if (hit) keyStats[keyId].hits += 1;
        else keyStats[keyId].misses += 1;
        if (latency > 15 && latency < 2500) {
          keyStats[keyId].totalLatencyMs += latency;
          keyStats[keyId].samples += 1;
        }
      };

      // Route to counter-spell or main spell
      let mode: 'spell' | 'counter' | null = activeTarget;
      if (!mode) {
        if (counterWord && counterWord[0] === ch) mode = 'counter';
        else if (spellWord[0] === ch) mode = 'spell';
      }

      if (mode === 'counter' && counterWord && counterWord[counterTyped] === ch) {
        activeTarget = 'counter';
        correctChars += 1;
        charsThisSec += 1;
        streak += 1;
        maxStreak = Math.max(maxStreak, streak);
        record(ch, true);
        counterTyped += 1;
        soundEngine.playKeyHit(streak);

        if (counterTyped >= counterWord.length) {
          // PERFECT PARRY!
          counterWord = '';
          counterTyped = 0;
          activeTarget = null;
          attackCharge = 0;
          score += 240;
          playerRecoil = -1;
          bannerText = 'PERFECT PARRY';
          bannerTimer = 1.2;
          soundEngine.playHeavyImpact();
          projectiles.push({
            x: width * 0.28,
            y: height * 0.5,
            tx: width * 0.72,
            ty: height * 0.46,
            t: 0,
            color: '#2BB673',
          });
          damageBoss(34, 'PARRY -34', '#2BB673');
        }
      } else if (mode === 'spell' && spellWord[spellTyped] === ch) {
        activeTarget = 'spell';
        correctChars += 1;
        charsThisSec += 1;
        streak += 1;
        maxStreak = Math.max(maxStreak, streak);
        record(ch, true);
        spellTyped += 1;
        soundEngine.playKeyHit(streak);

        if (spellTyped >= spellWord.length) {
          const dmg = Math.round(16 + spellWord.length * 2.2 + Math.min(streak, 20) * 0.4);
          score += dmg * 10;
          playerRecoil = 1;
          spellWord = pickWord(spellPool, spellWord);
          spellTyped = 0;
          activeTarget = null;
          soundEngine.playWordClear(streak);
          projectiles.push({
            x: width * 0.28,
            y: height * 0.5,
            tx: width * 0.72,
            ty: height * 0.46,
            t: 0,
            color: '#E08B3E',
          });
          damageBoss(dmg, `-${dmg}`, '#F4C97A');
        }
      } else {
        errors += 1;
        streak = 0;
        const expected =
          activeTarget === 'counter' && counterWord
            ? counterWord[counterTyped]
            : spellWord[spellTyped] ?? ch;
        record(expected, false);
        trauma = Math.min(1, trauma + 0.1);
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

    let rafId = 0;
    let prev = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(Math.max((now - prev) / 1000, 0.001), 0.05);
      prev = now;

      if (!pausedRef.current && !finished) {
        if (endTimer >= 0) {
          endTimer -= dt;
          if (endTimer <= 0) {
            finishRun();
            return;
          }
        }

        if (hitstop > 0) hitstop = Math.max(0, hitstop - dt);
        if (trauma > 0) trauma = Math.max(0, trauma - dt * 2.1);
        if (bossHitFlash > 0) bossHitFlash = Math.max(0, bossHitFlash - dt);
        if (playerHitFlash > 0) playerHitFlash = Math.max(0, playerHitFlash - dt);
        if (bossRecoil > 0) bossRecoil = Math.max(0, bossRecoil - dt * 5);
        if (playerRecoil !== 0) playerRecoil *= Math.max(0, 1 - dt * 7);
        if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);

        // Trailing ghost HP bar
        if (bossGhostHp > bossHp) {
          bossGhostHp = Math.max(bossHp, bossGhostHp - dt * 38);
        }

        const simDt = hitstop > 0 ? 0 : dt;
        if (simDt > 0 && endTimer < 0) {
          elapsedMs += simDt * 1000;
          secAccum += simDt;
          if (secAccum >= 1) {
            wpmTimeline.push(Math.round((charsThisSec / 5) * 60));
            charsThisSec = 0;
            secAccum -= 1;
            syncHud();
          }

          const boss = BOSSES[stage];
          attackCharge += simDt / boss.attackInterval;

          // Enter windup telegraph at 60% charge -> spawn Counter-Spell
          if (attackCharge >= 0.58 && !counterWord) {
            let cw = pickWord(counterPool);
            // Avoid first-letter collision with active spellWord
            if (cw[0] === spellWord[0]) {
              cw = counterPool.find((w) => w[0] !== spellWord[0]) ?? (spellMode === 'capitals' ? 'Parry!' : 'parry');
            }
            counterWord = cw;
            counterTyped = 0;
            syncHud();
          }

          if (attackCharge >= 1) {
            // Boss strikes player!
            attackCharge = 0;
            counterWord = '';
            counterTyped = 0;
            if (activeTarget === 'counter') activeTarget = null;
            playerHp = Math.max(0, playerHp - 1);
            streak = 0;
            playerHitFlash = 0.3;
            trauma = 0.72;
            hitstop = 0.065;
            burst(width * 0.26, height * 0.52, 24, '#E05252');
            soundEngine.playDamage();
            bannerText = 'STRUCK BY GUARDIAN';
            bannerTimer = 1.1;
            syncHud();

            if (playerHp <= 0) {
              endVictory = false;
              endTimer = 0.55;
            }
          }
        }

        for (let i = projectiles.length - 1; i >= 0; i -= 1) {
          projectiles[i].t += dt * 4.5;
          if (projectiles[i].t >= 1) projectiles.splice(i, 1);
        }
        for (let i = floaters.length - 1; i >= 0; i -= 1) {
          floaters[i].y += floaters[i].vy * dt;
          floaters[i].life -= dt;
          if (floaters[i].life <= 0) floaters.splice(i, 1);
        }
        for (const p of particles) {
          if (!p.active) continue;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.94;
          p.vy *= 0.94;
          p.life -= dt;
          if (p.life <= 0) p.active = false;
        }
      }

      // Render arena
      ctx.save();
      if (trauma > 0) {
        const mag = trauma * trauma * 11;
        ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
      }

      const bg = ctx.createRadialGradient(
        width * 0.5,
        height * 0.45,
        40,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.7
      );
      bg.addColorStop(0, '#1B1F29');
      bg.addColorStop(1, '#0C0E13');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Sanctum floor platform
      const floorY = height * 0.66;
      ctx.strokeStyle = 'rgba(224, 139, 62, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(width * 0.1, floorY);
      ctx.lineTo(width * 0.9, floorY);
      ctx.stroke();

      // Player Scribe Automaton (left)
      const px = width * 0.26 - playerRecoil * 14;
      const py = floorY - 52 + Math.sin(now * 0.004) * 4;
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = playerHitFlash > 0 ? '#E05252' : '#242A36';
      ctx.strokeStyle = '#E08B3E';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-26, -34, 52, 68, 12);
      ctx.fill();
      ctx.stroke();
      // Visor glow
      ctx.fillStyle = '#F4C97A';
      ctx.fillRect(-12, -16, 28, 7);
      // Floating Brass Grimoire
      ctx.fillStyle = '#E08B3E';
      ctx.fillRect(34, -8 + Math.sin(now * 0.006) * 5, 16, 22);
      ctx.restore();

      // Boss Guardian (right)
      const boss = BOSSES[stage];
      const bx = width * 0.72 + bossRecoil * 18;
      const by = floorY - 76 + Math.sin(now * 0.003) * 6;
      ctx.save();
      ctx.translate(bx, by);

      // Windup telegraph ring around boss
      if (attackCharge > 0.3) {
        const ringAlpha = Math.min(0.9, (attackCharge - 0.3) * 1.3);
        ctx.beginPath();
        ctx.arc(0, 0, 74, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * attackCharge);
        ctx.strokeStyle =
          attackCharge >= 0.58
            ? `rgba(224, 82, 82, ${ringAlpha})`
            : `rgba(224, 139, 62, ${ringAlpha * 0.7})`;
        ctx.lineWidth = attackCharge >= 0.58 ? 5 : 3;
        ctx.stroke();
      }

      // Boss silhouette
      ctx.fillStyle = bossHitFlash > 0 ? '#FFFFFF' : boss.color;
      ctx.strokeStyle = boss.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (stage === 0) {
        // Clockwork Golem octagon
        for (let i = 0; i < 8; i += 1) {
          const a = (i * Math.PI) / 4 + Math.PI / 8;
          const r = 56;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
      } else if (stage === 1) {
        // Obsidian Wyrm diamond crest
        ctx.moveTo(0, -64);
        ctx.lineTo(62, -8);
        ctx.lineTo(36, 56);
        ctx.lineTo(-36, 56);
        ctx.lineTo(-62, -8);
        ctx.closePath();
      } else {
        // Sovereign Archivist crown monolith
        ctx.moveTo(0, -68);
        ctx.lineTo(54, -24);
        ctx.lineTo(44, 58);
        ctx.lineTo(-44, 58);
        ctx.lineTo(-54, -24);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();

      // Glowing Boss Core Eye
      ctx.fillStyle = attackCharge >= 0.58 ? '#E05252' : '#F4C97A';
      ctx.beginPath();
      ctx.arc(0, -6, 12 + (attackCharge >= 0.58 ? Math.sin(now * 0.025) * 3 : 0), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Spell Projectiles
      for (const pr of projectiles) {
        const cx = pr.x + (pr.tx - pr.x) * pr.t;
        const cy = pr.y + (pr.ty - pr.y) * pr.t - Math.sin(pr.t * Math.PI) * 45;
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.arc(cx, cy, 8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Particles
      for (const p of particles) {
        if (!p.active) continue;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating damage callouts
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (const f of floaters) {
        ctx.globalAlpha = Math.max(0, f.life);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      ro.disconnect();
    };
  }, [runKey, spellMode]);

  const bossHpPct = Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100));
  const bossGhostPct = Math.max(0, Math.min(100, (hud.bossGhostHp / hud.bossMaxHp) * 100));

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        data-testid="dungeon-canvas"
        className="block w-full h-full"
      />

      {/* World-Matched Arena HUD */}
      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-5 pt-16">
        {/* Top Row: Player Vitality & Boss HP Bar */}
        <div className="flex items-start justify-between gap-6">
          <div className="bg-[#111318]/90 border border-[#E08B3E]/25 rounded-lg px-4 py-2.5 flex items-center gap-5">
            <div>
              <div className="text-[11px] font-mono text-[#A7A298]">VITALITY</div>
              <div className="mt-1 flex items-center gap-1.5">
                {[0, 1, 2].map((idx) => (
                  <svg key={idx} viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                    <path
                      d="M12 21s-7-4.6-9.2-8.7C1.1 9 2.7 5 6.4 5c2.2 0 3.7 1.2 4.6 2.5C11.9 6.2 13.4 5 15.6 5c3.7 0 5.3 4 3.6 7.3C19 16.4 12 21 12 21z"
                      fill={idx < hud.playerHp ? '#E05252' : 'transparent'}
                      stroke={idx < hud.playerHp ? '#F29B9B' : '#4B505C'}
                      strokeWidth="2"
                    />
                  </svg>
                ))}
              </div>
            </div>
            <div className="h-8 w-px bg-[#F4F1EA]/10" />
            <div>
              <div className="text-[11px] font-mono text-[#A7A298]">WPM / ACC</div>
              <div className="text-lg font-mono font-bold tabular-nums text-[#F4F1EA]">
                {hud.wpm} <span className="text-[#2BB673] text-sm">{hud.accuracy}%</span>
              </div>
            </div>
          </div>

          {/* Boss Vitality Bar with Trailing Ghost Bar */}
          <div className="w-full max-w-md bg-[#111318]/90 border border-[#F4F1EA]/12 rounded-lg px-4 py-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-display font-bold text-base text-[#F4F1EA]">
                {hud.bossName}
              </span>
              <span className="text-xs font-mono text-[#A7A298] tabular-nums">
                {hud.bossTitle} · {hud.bossHp}/{hud.bossMaxHp} HP
              </span>
            </div>
            <div className="mt-2 h-2.5 bg-[#232834] rounded-full overflow-hidden relative">
              <div
                className="absolute inset-y-0 left-0 bg-[#F4C97A]/55 transition-transform duration-300 origin-left"
                style={{ width: `${bossGhostPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 bg-[#E05252] transition-transform duration-150 origin-left"
                style={{ width: `${bossHpPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Center Banner Feedback */}
        {hud.bannerText && (
          <div className="self-center px-4 py-1.5 rounded-md bg-[#111318]/90 border border-[#E08B3E]/40 font-display font-bold text-sm tracking-wider text-[#F4C97A]">
            {hud.bannerText}
          </div>
        )}

        {/* Bottom Spell & Counter-Spell Cast Prompts */}
        <div className="flex flex-col items-center gap-3 pb-2">
          <div className="flex flex-wrap items-center justify-center gap-4">
            {/* Primary Arcane Strike Word */}
            <div className="bg-[#111318]/95 border border-[#E08B3E]/45 rounded-xl px-6 py-3.5 text-center shadow-xl">
              <div className="text-[11px] font-mono tracking-wider text-[#A7A298] mb-1">
                ARCANE STRIKE
              </div>
              <div className="font-mono text-2xl font-bold tracking-widest">
                <span className="text-[#2BB673]">
                  {hud.spellWord.slice(0, hud.spellTyped)}
                </span>
                <span className="text-[#E08B3E] underline decoration-2 underline-offset-4">
                  {hud.spellWord[hud.spellTyped] ?? ''}
                </span>
                <span className="text-[#F4F1EA]">
                  {hud.spellWord.slice(hud.spellTyped + 1)}
                </span>
              </div>
            </div>

            {/* Counter-Spell Parry Prompt (appears during boss telegraph windup) */}
            {hud.counterActive && (
              <div className="bg-[#231417]/95 border-2 border-[#E05252] rounded-xl px-6 py-3.5 text-center shadow-xl">
                <div className="text-[11px] font-mono tracking-wider text-[#F29B9B] mb-1">
                  INCOMING ATTACK · TYPE TO PARRY
                </div>
                <div className="font-mono text-2xl font-bold tracking-widest">
                  <span className="text-[#2BB673]">
                    {hud.counterWord.slice(0, hud.counterTyped)}
                  </span>
                  <span className="text-[#F4C97A] underline decoration-2 underline-offset-4">
                    {hud.counterWord[hud.counterTyped] ?? ''}
                  </span>
                  <span className="text-[#F4F1EA]">
                    {hud.counterWord.slice(hud.counterTyped + 1)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {(() => {
            const nextCh =
              hud.counterActive && hud.counterTyped < hud.counterWord.length
                ? hud.counterWord[hud.counterTyped]
                : hud.spellWord[hud.spellTyped];
            if (!nextCh) return null;
            const lookup = lookupCharKey(nextCh);
            const meta = FINGER_META[getFingerForKey(nextCh)];
            const shiftLabel =
              lookup?.needsShift && lookup.shiftSide
                ? `${lookup.shiftSide === 'ShiftLeft' ? 'L-Shift' : 'R-Shift'} + `
                : '';
            return (
              <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-mono text-[#A7A298]">
                <span className="inline-flex items-center gap-2 bg-[#111318]/90 border border-[#F4F1EA]/12 rounded-md px-3 py-1 text-[#D9D4CA]">
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: meta.color }}
                  />
                  <span>
                    {shiftLabel}
                    {meta.name} (rests on {meta.homeKey}) →{' '}
                    <strong className="text-[#F4C97A]">{nextCh}</strong>
                  </span>
                </span>
                {capsLockOn && (
                  <span className="bg-[#3A2712]/95 border border-[#F4C97A] rounded-md px-2.5 py-1 text-[11px] font-bold text-[#F4C97A]">
                    CAPS LOCK ON
                  </span>
                )}
                <div className="pointer-events-auto inline-flex items-center gap-1 bg-[#111318]/90 border border-[#F4F1EA]/12 rounded-md p-0.5">
                  {(['standard', 'capitals'] as SpellMode[]).map((sm) => (
                    <button
                      key={sm}
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setSpellMode(sm);
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] transition-colors capitalize ${
                        spellMode === sm
                          ? 'bg-[#E08B3E] text-[#0F1116] font-bold'
                          : 'text-[#A7A298] hover:text-[#F4F1EA]'
                      }`}
                    >
                      {sm === 'capitals' ? 'Capitals + !' : 'Standard'}
                    </button>
                  ))}
                </div>
                <span className="hidden xl:inline">Parry red spells during windup · Esc Pause</span>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
