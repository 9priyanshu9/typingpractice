'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import {
  Crosshair,
  Flag,
  Swords,
  BookOpen,
  Gauge,
  Volume2,
  VolumeX,
  Pause,
  RotateCcw,
  BarChart3,
  Play,
  Home,
  Hand,
  Flame,
  Layers,
} from 'lucide-react';
import titleArt from '@/src/assets/images/title_bg_1797429256062.jpg';
import type {
  GameMode,
  GameShellState,
  KeyStat,
  SessionTelemetry,
  SoundProfile,
  TypingProfile,
} from '@/lib/typing/types';
import {
  clearProfileProgress,
  createDefaultProfile,
  getModeBestLabel,
  importProfileJson,
  loadProfile,
  recordSessionToProfile,
  updateProfileCaret,
  updateProfileDailyGoal,
  updateProfileSound,
} from '@/lib/typing/storage';
import { getLevelFromXp, identifyWeakKeys } from '@/lib/typing/metrics';
import { soundEngine } from '@/lib/typing/sound';
import StarfallDefenseGame from './games/StarfallDefenseGame';
import TurboCircuitGame from './games/TurboCircuitGame';
import DungeonScribeGame from './games/DungeonScribeGame';
import CadenceFallsGame from './games/CadenceFallsGame';
import CurriculumStudio from './CurriculumStudio';
import VelocitySprint from './VelocitySprint';
import ResultsAndCoachModal from './ResultsAndCoachModal';
import AnalyticsDrawer from './AnalyticsDrawer';
import PostureAndFingerModal from './PostureAndFingerModal';

const MODE_CARDS: Array<{
  id: GameMode;
  name: string;
  short: string;
  role: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'starfall',
    name: 'Starfall Defense',
    short: 'Starfall',
    role: 'Arcade word shooter',
    icon: Crosshair,
  },
  {
    id: 'racer',
    name: 'Turbo Circuit',
    short: 'Racer',
    role: '3-rival prose racer',
    icon: Flag,
  },
  {
    id: 'dungeon',
    name: 'Dungeon Scribe',
    short: 'Dungeon',
    role: 'Boss battle & parries',
    icon: Swords,
  },
  {
    id: 'cadence',
    name: 'Cadence Falls',
    short: 'Cadence',
    role: '8-finger rhythm lanes',
    icon: Layers,
  },
  {
    id: 'lessons',
    name: 'Curriculum Studio',
    short: 'Lessons',
    role: '38 lessons · Visual hands',
    icon: BookOpen,
  },
  {
    id: 'sprint',
    name: 'Velocity Sprint',
    short: 'Sprint',
    role: 'Timed WPM · Ghost caret',
    icon: Gauge,
  },
];

const SOUND_CYCLE: SoundProfile[] = ['thock', 'clicky', 'linear', 'muted'];

export default function KeycraftApp() {
  const searchParams = useSearchParams();
  const [shellState, setShellState] = useState<GameShellState>(() =>
    searchParams.get('autostart') === '1' ? 'playing' : 'title'
  );
  const [activeMode, setActiveMode] = useState<GameMode>(() => {
    const modeParam = searchParams.get('mode') as GameMode | null;
    return modeParam && MODE_CARDS.some((m) => m.id === modeParam) ? modeParam : 'starfall';
  });
  const [lessonOverride, setLessonOverride] = useState<string | undefined>(undefined);
  const [mistakeDrillKeys, setMistakeDrillKeys] = useState<string[] | undefined>(undefined);
  const [runKey, setRunKey] = useState(1);
  const [profile, setProfile] = useState<TypingProfile>(createDefaultProfile);
  const [lastSession, setLastSession] = useState<SessionTelemetry | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  // Sync document.body.dataset.state immediately
  useEffect(() => {
    document.body.dataset.state = shellState;
  }, [shellState]);

  // Hydrate saved profile from localStorage after mount
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const loaded = loadProfile();
      setProfile(loaded);
      soundEngine.setProfile(loaded.soundProfile);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const startGame = useCallback(
    (mode?: GameMode, lessonId?: string, focusKeys?: string[]) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      if (mode) setActiveMode(mode);
      setLessonOverride(lessonId);
      setMistakeDrillKeys(focusKeys);
      setLastSession(null);
      setShowStats(false);
      setShowGuide(false);
      setRunKey((k) => k + 1);
      document.body.dataset.state = 'playing';
      setShellState('playing');
    },
    []
  );

  const handleSessionFinish = useCallback(
    (telemetry: SessionTelemetry, sessionKeyStats: Record<string, KeyStat>) => {
      setProfile((prev) => recordSessionToProfile(prev, telemetry, sessionKeyStats));
      setLastSession(telemetry);
      document.body.dataset.state = 'gameover';
      setShellState('gameover');
    },
    []
  );

  const cycleSound = useCallback(() => {
    setProfile((prev) => {
      const idx = SOUND_CYCLE.indexOf(prev.soundProfile);
      const next = SOUND_CYCLE[(idx + 1) % SOUND_CYCLE.length];
      soundEngine.setProfile(next);
      if (next !== 'muted') soundEngine.playKeyHit(2);
      return updateProfileSound(prev, next);
    });
  }, []);

  // Global Title Start (Enter/Space) & Pause (Escape) bindings
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (showStats || showGuide) {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          setShowStats(false);
          setShowGuide(false);
        }
        return;
      }

      if (shellState === 'title') {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          startGame(activeMode);
        }
        return;
      }

      if (ev.key === 'Escape') {
        ev.preventDefault();
        if (shellState === 'playing') {
          document.body.dataset.state = 'paused';
          setShellState('paused');
        } else if (shellState === 'paused') {
          document.body.dataset.state = 'playing';
          setShellState('playing');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shellState, activeMode, showStats, showGuide, startGame]);

  const levelInfo = getLevelFromXp(profile.xp);
  const topWeakKeyChars = identifyWeakKeys(profile.keyStats, 5).map((w) => w.key);

  const soundLabel =
    profile.soundProfile === 'muted'
      ? 'Muted'
      : profile.soundProfile.charAt(0).toUpperCase() + profile.soundProfile.slice(1);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0F1116] text-[#F4F1EA]">
      {/* TITLE SCREEN */}
      {shellState === 'title' && (
        <div className="relative w-full h-full flex flex-col justify-between overflow-hidden">
          {/* Illustrated Key-Art Backdrop with Safe Fallback */}
          <div className="absolute inset-0 bg-gradient-to-br from-[#0D0F14] via-[#151821] to-[#1D1712]">
            <Image
              src={titleArt}
              alt="Brass and obsidian mechanical keyboard resting on a walnut artisan desk"
              fill
              priority
              sizes="100vw"
              referrerPolicy="no-referrer"
              className="object-cover object-right opacity-95"
            />
            {/* Measured Scrim preserving 40% calm left negative space */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0B0D12] via-[#0B0D12]/88 to-[#0B0D12]/25" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D12]/90 via-transparent to-[#0B0D12]/35" />
          </div>

          {/* Top Safe Margin Utility Row (Guide, Audio & Analytics only, zero website navbars) */}
          <div className="relative z-10 flex items-center justify-end gap-2 px-7 pt-5">
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#141821]/90 border border-[#F4F1EA]/12 hover:border-[#E08B3E]/50 text-xs font-mono text-[#D9D4CA] transition-colors whitespace-nowrap"
            >
              <Hand className="w-3.5 h-3.5 text-[#E08B3E]" />
              Finger Guide
            </button>

            <button
              type="button"
              onClick={cycleSound}
              aria-label={`Sound switch profile: ${soundLabel}`}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#141821]/90 border border-[#F4F1EA]/12 hover:border-[#E08B3E]/50 text-xs font-mono text-[#D9D4CA] transition-colors whitespace-nowrap"
            >
              {profile.soundProfile === 'muted' ? (
                <VolumeX className="w-3.5 h-3.5 text-[#E05252]" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#E08B3E]" />
              )}
              Switch: {soundLabel}
            </button>

            <button
              type="button"
              onClick={() => setShowStats(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#141821]/90 border border-[#F4F1EA]/12 hover:border-[#E08B3E]/50 text-xs font-mono text-[#D9D4CA] transition-colors whitespace-nowrap"
            >
              <BarChart3 className="w-3.5 h-3.5 text-[#E08B3E]" />
              Heatmap &amp; Stats
            </button>
          </div>

          {/* Main Asymmetric Composition Over Calm Left Negative Space */}
          <div className="relative z-10 px-7 sm:px-12 lg:px-16 my-auto max-w-2xl">
            {/* Bespoke Inline SVG Title Lockup */}
            <div className="mb-5">
              <svg
                viewBox="0 0 420 82"
                className="w-full max-w-[380px] h-auto"
                role="img"
                aria-label="Keycraft"
              >
                {/* Sculpted Brass Keycap Crest */}
                <rect
                  x="2"
                  y="10"
                  width="56"
                  height="56"
                  rx="11"
                  fill="#181C25"
                  stroke="#E08B3E"
                  strokeWidth="2.5"
                />
                <rect
                  x="9"
                  y="16"
                  width="42"
                  height="38"
                  rx="7"
                  fill="#232834"
                  stroke="#F4C97A"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                />
                <path
                  d="M22 25v20M22 35l11-10M26 32l9 13"
                  stroke="#F4F1EA"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect x="24" y="57" width="12" height="2.6" rx="1.3" fill="#E08B3E" />

                {/* Wordmark */}
                <text
                  x="76"
                  y="54"
                  fill="#F4F1EA"
                  fontFamily="var(--font-display), sans-serif"
                  fontSize="50"
                  fontWeight="800"
                  letterSpacing="-1.5"
                >
                  KEYCRAFT
                </text>
              </svg>
              <p className="mt-2 text-base sm:text-lg text-[#C8C3B9] max-w-lg leading-relaxed">
                Six touch-typing games, animated finger guides, and adaptive drills built to sharpen accuracy and push your speed past 100 WPM.
              </p>
            </div>

            {/* Symmetrical 2x3 Mode Selector Grid */}
            <div
              role="radiogroup"
              aria-label="Select game mode"
              className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-[620px] mb-6"
            >
              {MODE_CARDS.map((card) => {
                const Icon = card.icon;
                const selected = activeMode === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setActiveMode(card.id)}
                    onDoubleClick={() => startGame(card.id)}
                    className={`text-left px-4 py-2.5 rounded-xl border transition-all duration-150 flex items-center justify-between gap-3 ${
                      selected
                        ? 'bg-[#1A1F2B] border-[#E08B3E] shadow-lg'
                        : 'bg-[#12151C]/88 border-[#F4F1EA]/10 hover:border-[#F4F1EA]/28'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          selected ? 'text-[#E08B3E]' : 'text-[#9AA0AC]'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="font-display font-semibold text-sm text-[#F4F1EA] whitespace-nowrap">
                          {card.name}
                        </div>
                        <div className="text-[11px] text-[#A7A298] truncate">
                          {card.role}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-[#E08B3E] shrink-0">
                      {getModeBestLabel(profile, card.id)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Single Dominant Primary CTA */}
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                data-start="true"
                onClick={() => startGame(activeMode)}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-[#E08B3E] hover:bg-[#EB9B52] active:scale-[0.98] text-[#0F1116] font-display font-bold text-base shadow-xl transition-all whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Start {MODE_CARDS.find((m) => m.id === activeMode)?.name}
              </button>

              {(profile.bestWpm > 0 || profile.xp > 0) && (
                <div className="text-xs font-mono text-[#A7A298] tabular-nums flex flex-wrap items-center gap-3">
                  {profile.bestWpm > 0 && (
                    <span>
                      Best <strong className="text-[#F4F1EA] text-sm">{profile.bestWpm} WPM</strong>
                    </span>
                  )}
                  {profile.xp > 0 && (
                    <span>
                      Lvl <strong className="text-[#E08B3E]">{levelInfo.level}</strong>
                    </span>
                  )}
                  {profile.dailyStreak > 0 && (
                    <span className="inline-flex items-center gap-1 text-[#F4C97A]">
                      <Flame className="w-3.5 h-3.5" />
                      {profile.dailyStreak}d
                    </span>
                  )}
                  {profile.dailyWordsToday > 0 && (
                    <span className="text-[#2BB673]">
                      Today {profile.dailyWordsToday}/{profile.dailyGoalWords}w
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Single Flat Borderless Control-Hint Line in Bottom Safe Margin */}
          <div className="relative z-10 px-7 sm:px-12 lg:px-16 pb-5 text-xs font-mono text-[#9AA0AC]">
            Enter / Space Start · Type to Play · Esc Pause · All progress saved locally
          </div>
        </div>
      )}

      {/* ACTIVE PLAYING / PAUSED / GAMEOVER STAGE */}
      {shellState !== 'title' && (
        <>
          {/* Compact Top Utility Strip (Pointer pass-through wrapper, zero backdrop-filter) */}
          <div className="pointer-events-none fixed top-0 inset-x-0 z-30 h-14 px-3 sm:px-4 flex items-center justify-between gap-2 bg-[#0F1116]/95 border-b border-[#F4F1EA]/10">
            {/* Left: Brand Return + Mode Tabs */}
            <div className="pointer-events-auto min-w-0 flex-1 flex items-center gap-2 overflow-x-auto pr-2">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  document.body.dataset.state = 'title';
                  setShellState('title');
                }}
                className="font-display font-bold text-base tracking-tight text-[#F4F1EA] hover:text-[#E08B3E] transition-colors pr-2 whitespace-nowrap shrink-0"
              >
                KEYCRAFT
              </button>

              <div className="h-5 w-px bg-[#F4F1EA]/12 shrink-0" />

              <div className="flex items-center gap-1" role="tablist" aria-label="Game modes">
                {MODE_CARDS.map((m) => {
                  const Icon = m.icon;
                  const active = activeMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        startGame(m.id);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#E08B3E] text-[#0F1116] font-bold'
                          : 'text-[#A7A298] hover:text-[#F4F1EA] hover:bg-[#191E29]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{m.short}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Compact Utility Buttons */}
            <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                tabIndex={-1}
                aria-label={`Sound switch: ${soundLabel}`}
                title={`Switch sound: ${soundLabel}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  cycleSound();
                }}
                className="h-8 px-2.5 rounded-md bg-[#171B24] hover:bg-[#232938] border border-[#F4F1EA]/10 text-xs font-mono text-[#D9D4CA] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {profile.soundProfile === 'muted' ? (
                  <VolumeX className="w-3.5 h-3.5 text-[#E05252]" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#E08B3E]" />
                )}
                <span className="hidden sm:inline">{soundLabel}</span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Open finger placement and posture guide"
                title="Finger Placement Guide"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setShowGuide(true);
                }}
                className="w-8 h-8 rounded-md bg-[#171B24] hover:bg-[#232938] border border-[#F4F1EA]/10 text-[#E08B3E] inline-flex items-center justify-center transition-colors"
              >
                <Hand className="w-4 h-4" />
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Open heatmap and telemetry"
                title="Heatmap & Stats"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setShowStats(true);
                }}
                className="w-8 h-8 rounded-md bg-[#171B24] hover:bg-[#232938] border border-[#F4F1EA]/10 text-[#D9D4CA] inline-flex items-center justify-center transition-colors"
              >
                <BarChart3 className="w-4 h-4" />
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Restart current run"
                title="Restart"
                onClick={(e) => {
                  e.currentTarget.blur();
                  startGame(activeMode, lessonOverride);
                }}
                className="w-8 h-8 rounded-md bg-[#171B24] hover:bg-[#232938] border border-[#F4F1EA]/10 text-[#D9D4CA] inline-flex items-center justify-center transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause game"
                title="Pause (Esc)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  const next = shellState === 'paused' ? 'playing' : 'paused';
                  document.body.dataset.state = next;
                  setShellState(next);
                }}
                className="w-8 h-8 rounded-md bg-[#171B24] hover:bg-[#232938] border border-[#F4F1EA]/10 text-[#D9D4CA] inline-flex items-center justify-center transition-colors"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Active Game / Studio Viewport */}
          <div className="w-full h-full">
            {activeMode === 'starfall' && (
              <StarfallDefenseGame
                key={`starfall-${runKey}`}
                paused={shellState !== 'playing' || showStats || showGuide}
                runKey={runKey}
                weakKeys={topWeakKeyChars}
                onFinish={handleSessionFinish}
              />
            )}
            {activeMode === 'racer' && (
              <TurboCircuitGame
                key={`racer-${runKey}`}
                paused={shellState !== 'playing' || showStats || showGuide}
                runKey={runKey}
                onFinish={handleSessionFinish}
              />
            )}
            {activeMode === 'dungeon' && (
              <DungeonScribeGame
                key={`dungeon-${runKey}`}
                paused={shellState !== 'playing' || showStats || showGuide}
                runKey={runKey}
                onFinish={handleSessionFinish}
              />
            )}
            {activeMode === 'cadence' && (
              <CadenceFallsGame
                key={`cadence-${runKey}`}
                paused={shellState !== 'playing' || showStats || showGuide}
                runKey={runKey}
                onFinish={handleSessionFinish}
              />
            )}
            {activeMode === 'lessons' && (
              <CurriculumStudio
                key={`lessons-${runKey}-${lessonOverride ?? 'default'}-${mistakeDrillKeys?.join('') ?? ''}`}
                profile={profile}
                paused={shellState !== 'playing' || showStats || showGuide}
                runKey={runKey}
                initialLessonId={lessonOverride}
                customFocusKeys={mistakeDrillKeys}
                onFinish={handleSessionFinish}
                onOpenPostureGuide={() => setShowGuide(true)}
              />
            )}
            {activeMode === 'sprint' && (
              <VelocitySprint
                key={`sprint-${runKey}`}
                profile={profile}
                paused={shellState !== 'playing' || showStats || showGuide}
                runKey={runKey}
                onCaretStyleChange={(style) =>
                  setProfile((prev) => updateProfileCaret(prev, style))
                }
                onFinish={handleSessionFinish}
              />
            )}
          </div>
        </>
      )}

      {/* PAUSE MODAL */}
      {shellState === 'paused' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Game paused"
          className="fixed inset-0 z-40 bg-[#0A0C10]/80 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm bg-[#131720] border border-[#E08B3E]/30 rounded-2xl p-6 shadow-2xl text-center">
            <div className="text-xs font-mono text-[#E08B3E]">
              {MODE_CARDS.find((m) => m.id === activeMode)?.name}
            </div>
            <h2 className="mt-1 font-display font-bold text-2xl text-[#F4F1EA]">Paused</h2>
            <p className="mt-1.5 text-sm text-[#A7A298]">
              Press Esc or Resume to jump right back into the action.
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  document.body.dataset.state = 'playing';
                  setShellState('playing');
                }}
                className="w-full py-2.5 rounded-lg bg-[#E08B3E] hover:bg-[#EB9B52] text-[#0F1116] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                Resume
              </button>

              <button
                type="button"
                onClick={() => startGame(activeMode, lessonOverride)}
                className="w-full py-2.5 rounded-lg bg-[#1B202B] hover:bg-[#252C3B] text-[#F4F1EA] font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Restart Run
              </button>

              <button
                type="button"
                onClick={() => {
                  document.body.dataset.state = 'title';
                  setShellState('title');
                }}
                className="w-full py-2.5 rounded-lg bg-transparent hover:bg-[#1B202B] text-[#A7A298] hover:text-[#F4F1EA] font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Home className="w-4 h-4" />
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESULTS & GEMINI DECISION 1 COACH MODAL */}
      {shellState === 'gameover' && lastSession && (
        <ResultsAndCoachModal
          session={lastSession}
          profile={profile}
          onPlayAgain={() => startGame(activeMode, lessonOverride, mistakeDrillKeys)}
          onLaunchMode={(mode, lessonId) => startGame(mode, lessonId)}
          onDrillKeys={(keys) => startGame('lessons', 'p2-adaptive-weak', keys)}
          onReturnTitle={() => {
            document.body.dataset.state = 'title';
            setShellState('title');
          }}
        />
      )}

      {/* ANALYTICS & HEATMAP MODAL */}
      {showStats && (
        <AnalyticsDrawer
          profile={profile}
          onClose={() => setShowStats(false)}
          onResetProgress={() => setProfile(clearProfileProgress())}
          onUpdateDailyGoal={(goal) =>
            setProfile((prev) => updateProfileDailyGoal(prev, goal))
          }
          onImportProfile={(raw) => {
            const imported = importProfileJson(raw);
            if (!imported) return false;
            setProfile(imported);
            soundEngine.setProfile(imported.soundProfile);
            return true;
          }}
          onLaunchWeakKeyDrill={(keys) => startGame('lessons', 'p2-adaptive-weak', keys)}
        />
      )}

      {/* POSTURE & FINGER PLACEMENT GUIDE MODAL */}
      {showGuide && <PostureAndFingerModal onClose={() => setShowGuide(false)} />}
    </div>
  );
}
