'use client';

import React, { useRef, useState } from 'react';
import { X, Trash2, Award, Flame, Star, ArrowRight, Download, Upload } from 'lucide-react';
import { FINGER_META } from '@/lib/typing/keyboardData';
import { CURRICULUM_LESSONS } from '@/lib/typing/curriculum';
import {
  calculateFingerBreakdown,
  getLevelFromXp,
  getSpeedCertificateRank,
  identifyWeakKeys,
} from '@/lib/typing/metrics';
import type { TypingProfile } from '@/lib/typing/types';
import VisualKeyboard from './VisualKeyboard';

const DAILY_GOAL_PRESETS = [100, 150, 300, 500];

interface AnalyticsDrawerProps {
  profile: TypingProfile;
  onClose: () => void;
  onResetProgress: () => void;
  onUpdateDailyGoal?: (goalWords: number) => void;
  onImportProfile?: (rawJson: string) => boolean;
  onLaunchWeakKeyDrill?: (keys?: string[]) => void;
}

export default function AnalyticsDrawer({
  profile,
  onClose,
  onResetProgress,
  onUpdateDailyGoal,
  onImportProfile,
  onLaunchWeakKeyDrill,
}: AnalyticsDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const weakKeys = identifyWeakKeys(profile.keyStats, 6);
  const fingerStats = calculateFingerBreakdown(profile.keyStats);
  const levelInfo = getLevelFromXp(profile.xp);
  const certRank = getSpeedCertificateRank(profile.bestWpm, profile.bestAccuracy);
  const totalStars = Object.values(profile.lessonStars).reduce((sum, s) => sum + s, 0);
  const maxStars = CURRICULUM_LESSONS.length * 5;
  const dailyPct = Math.min(
    100,
    Math.round((profile.dailyWordsToday / Math.max(1, profile.dailyGoalWords)) * 100)
  );

  // Recent WPM progression (oldest -> newest across last 20 runs)
  const trendRuns = profile.history.slice(0, 20).reverse();
  const trendAvgWpm =
    trendRuns.length > 0
      ? Math.round(trendRuns.reduce((s, r) => s + r.netWpm, 0) / trendRuns.length)
      : 0;
  const trendMax = Math.max(40, ...trendRuns.map((r) => r.netWpm));
  const trendPoints =
    trendRuns.length >= 2
      ? trendRuns
          .map((r, i) => {
            const x = (i / Math.max(1, trendRuns.length - 1)) * 680;
            const y = 68 - (r.netWpm / trendMax) * 56;
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(' ')
      : '';

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `keycraft-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
    setBackupNotice('Backup exported');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onImportProfile) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportProfile(String(reader.result ?? ''));
      setBackupNotice(ok ? 'Backup restored' : 'Invalid backup file');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const downloadCertificate = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Warm obsidian background
    ctx.fillStyle = '#0F1116';
    ctx.fillRect(0, 0, 1200, 720);

    // Double brass border frame
    ctx.strokeStyle = '#E08B3E';
    ctx.lineWidth = 4;
    ctx.strokeRect(32, 32, 1136, 656);
    ctx.strokeStyle = 'rgba(244, 201, 122, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(48, 48, 1004 + 100, 624);

    // Header
    ctx.textAlign = 'center';
    ctx.fillStyle = '#E08B3E';
    ctx.font = '700 18px monospace';
    ctx.fillText('KEYCRAFT · TOUCH-TYPING MASTERY STUDIO', 600, 118);

    ctx.fillStyle = '#F4F1EA';
    ctx.font = '800 48px sans-serif';
    ctx.fillText('CERTIFICATE OF TYPING SPEED', 600, 184);

    // Tier seal
    ctx.fillStyle = certRank.color;
    ctx.font = '700 28px sans-serif';
    ctx.fillText(certRank.label.toUpperCase(), 600, 246);

    // Divider line
    ctx.strokeStyle = 'rgba(244, 241, 234, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(260, 286);
    ctx.lineTo(940, 286);
    ctx.stroke();

    // 3 Metric Pillars
    const pillars = [
      { label: 'BEST NET SPEED', value: `${profile.bestWpm} WPM`, color: '#E08B3E', x: 300 },
      { label: 'BEST ACCURACY', value: `${profile.bestAccuracy}%`, color: '#2BB673', x: 600 },
      { label: 'CURRICULUM STARS', value: `${totalStars} / ${maxStars} ★`, color: '#F4C97A', x: 900 },
    ];
    for (const p of pillars) {
      ctx.fillStyle = '#9AA0AC';
      ctx.font = '600 15px monospace';
      ctx.fillText(p.label, p.x, 354);
      ctx.fillStyle = p.color;
      ctx.font = '800 46px monospace';
      ctx.fillText(p.value, p.x, 412);
    }

    // Rank & date footer
    ctx.fillStyle = '#D9D4CA';
    ctx.font = '600 20px sans-serif';
    ctx.fillText(
      `Rank: Level ${levelInfo.level} ${levelInfo.title} · ${profile.totalWordsTyped.toLocaleString()} Total Words Typed`,
      600,
      526
    );

    ctx.fillStyle = '#8E94A0';
    ctx.font = '500 15px monospace';
    ctx.fillText(`Issued ${new Date().toISOString().slice(0, 10)} · Local Verified Telemetry`, 600, 586);

    const link = document.createElement('a');
    link.download = `keycraft-certificate-${profile.bestWpm}wpm.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Typing analytics and keyboard heatmap"
      className="fixed inset-0 z-40 bg-[#0A0C10]/85 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-4xl bg-[#131720] border border-[#F4F1EA]/15 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-[#F4F1EA]/10 flex items-center justify-between bg-[#171B26]">
          <div>
            <h2 className="font-display font-bold text-xl text-[#F4F1EA]">
              Keycraft Telemetry &amp; Heatmap
            </h2>
            <p className="text-xs text-[#A7A298]">
              Cumulative per-key accuracy, finger speed, daily goal, and speed certification
            </p>
          </div>
          <button
            type="button"
            aria-label="Close analytics"
            onClick={onClose}
            className="p-2 rounded-lg bg-[#1F2532] hover:bg-[#2B3344] text-[#F4F1EA] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex flex-col gap-6">
          {/* Rank Progression, Daily Goal & Ratatype Speed Certification */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-[#0F1218] border border-[#E08B3E]/25 rounded-xl p-4 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-[#A7A298]">
                    TYPIST RANK · LVL {levelInfo.level}
                  </div>
                  <div className="font-display font-bold text-lg text-[#F4F1EA]">
                    {levelInfo.title}
                  </div>
                </div>
                <div className="text-right font-mono text-xs flex flex-col items-end gap-0.5">
                  <span className="inline-flex items-center gap-1 text-[#E08B3E] font-semibold tabular-nums">
                    <Flame className="w-3.5 h-3.5" />
                    {profile.dailyStreak}d streak
                  </span>
                  <span className="text-[#9AA0AC] tabular-nums">
                    Daily Goal: {profile.dailyWordsToday}/{profile.dailyGoalWords}w ({dailyPct}%)
                  </span>
                </div>
              </div>
              <div>
                <div className="h-1.5 bg-[#202633] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#E08B3E] rounded-full transition-all"
                    style={{ width: `${levelInfo.progressPct}%` }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] font-mono text-[#7C828F] tabular-nums">
                  <span>
                    {levelInfo.currentXp} / {levelInfo.nextLevelXp} XP to Level {levelInfo.level + 1}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#F4C97A]">
                    <Star className="w-3 h-3 fill-current" />
                    {totalStars} / {maxStars}
                  </span>
                </div>
                {onUpdateDailyGoal && (
                  <div className="mt-2 pt-2 border-t border-[#F4F1EA]/8 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="text-[#9AA0AC]">Daily word target:</span>
                    <div className="flex items-center gap-1">
                      {DAILY_GOAL_PRESETS.map((goal) => (
                        <button
                          key={goal}
                          type="button"
                          onClick={() => onUpdateDailyGoal(goal)}
                          className={`px-2 py-0.5 rounded transition-colors tabular-nums ${
                            profile.dailyGoalWords === goal
                              ? 'bg-[#E08B3E] text-[#0F1116] font-bold'
                              : 'bg-[#191E2A] text-[#9AA0AC] hover:text-[#F4F1EA]'
                          }`}
                        >
                          {goal}w
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-[#0F1218] border border-[#F4F1EA]/12 rounded-xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border"
                  style={{
                    borderColor: `${certRank.color}55`,
                    backgroundColor: `${certRank.color}18`,
                  }}
                >
                  <Award className="w-5 h-5" style={{ color: certRank.color }} />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-mono text-[#A7A298]">SPEED CERTIFICATION</div>
                  <div
                    className="font-display font-bold text-sm sm:text-base leading-snug"
                    style={{ color: certRank.color }}
                  >
                    {certRank.label}
                  </div>
                  <div className="text-[11px] font-mono text-[#7C828F] tabular-nums">
                    {certRank.requirement} · Best Acc {profile.bestAccuracy}%
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={downloadCertificate}
                title="Download PNG Speed Certificate"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1B202B] hover:bg-[#252D3D] border border-[#F4F1EA]/12 text-[11px] font-mono text-[#F4F1EA] transition-colors shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-[#E08B3E]" />
                PNG
              </button>
            </div>
          </div>

          {/* Lifetime KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-4">
              <div className="text-[11px] font-mono text-[#A7A298]">BEST NET WPM</div>
              <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-[#E08B3E]">
                {profile.bestWpm}
              </div>
            </div>
            <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-4">
              <div className="text-[11px] font-mono text-[#A7A298]">SESSIONS</div>
              <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-[#F4F1EA]">
                {profile.totalSessions}
              </div>
            </div>
            <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-4">
              <div className="text-[11px] font-mono text-[#A7A298]">WORDS TYPED</div>
              <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-[#F4F1EA]">
                {profile.totalWordsTyped.toLocaleString()}
              </div>
            </div>
            <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-4">
              <div className="text-[11px] font-mono text-[#A7A298]">LESSONS DONE</div>
              <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-[#2BB673]">
                {profile.completedLessons.length} / {CURRICULUM_LESSONS.length}
              </div>
            </div>
          </div>

          {/* Recent WPM Progression Trend */}
          {trendRuns.length >= 2 && (
            <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs font-mono">
                <span className="text-[#F4F1EA] font-semibold">
                  Recent WPM Trend (last {trendRuns.length} runs)
                </span>
                <span className="text-[#A7A298] tabular-nums">
                  Avg <strong className="text-[#E08B3E]">{trendAvgWpm} WPM</strong> · Peak{' '}
                  <strong className="text-[#2BB673]">{Math.max(...trendRuns.map((r) => r.netWpm))} WPM</strong>
                </span>
              </div>
              <svg viewBox="0 0 680 76" className="w-full h-20 overflow-visible">
                <line
                  x1="0"
                  y1="68"
                  x2="680"
                  y2="68"
                  stroke="rgba(244,241,234,0.12)"
                  strokeWidth="1"
                />
                <polyline
                  fill="none"
                  stroke="#E08B3E"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={trendPoints}
                />
                {trendRuns.map((r, i) => {
                  const x = (i / Math.max(1, trendRuns.length - 1)) * 680;
                  const y = 68 - (r.netWpm / trendMax) * 56;
                  return (
                    <circle key={r.id} cx={x} cy={y} r="3" fill="#F4C97A" />
                  );
                })}
              </svg>
            </div>
          )}

          {/* Interactive Keyboard Heatmap */}
          <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-4">
            <VisualKeyboard keyStats={profile.keyStats} mode="heatmap" compact />
          </div>

          {/* Finger Breakdown & Weak Keys */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-4">
              <h3 className="font-display font-semibold text-sm text-[#F4F1EA] mb-3">
                Per-Finger Accuracy &amp; Latency
              </h3>
              <div className="flex flex-col gap-2">
                {fingerStats.map((fs) => {
                  const total = fs.hits + fs.misses;
                  const meta = FINGER_META[fs.finger];
                  return (
                    <div
                      key={fs.finger}
                      className="flex items-center justify-between text-xs font-mono"
                    >
                      <div className="flex items-center gap-2 w-28">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span className="text-[#D9D4CA] truncate">{meta.name}</span>
                      </div>
                      <div className="flex-1 mx-3 h-1.5 bg-[#202633] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${total > 0 ? fs.accuracy : 0}%`,
                            backgroundColor:
                              fs.accuracy >= 94
                                ? '#2BB673'
                                : fs.accuracy >= 86
                                  ? '#E08B3E'
                                  : '#E05252',
                          }}
                        />
                      </div>
                      <span className="w-24 text-right tabular-nums text-[#A7A298]">
                        {total > 0 ? `${fs.accuracy}% · ${fs.avgLatencyMs}ms` : 'No data'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="font-display font-semibold text-sm text-[#F4F1EA]">
                    Priority Weak Keys (Keybr Pool)
                  </h3>
                  {onLaunchWeakKeyDrill && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onLaunchWeakKeyDrill();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#E08B3E] hover:bg-[#EB9B52] text-[#0F1116] font-semibold text-[11px] transition-colors whitespace-nowrap"
                    >
                      Practice Weak Keys
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
                {weakKeys.length === 0 ? (
                  <p className="text-xs text-[#A7A298]">
                    Complete any game or lesson to populate per-key weakness rankings.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {weakKeys.map((wk) => (
                      <button
                        key={wk.key}
                        type="button"
                        title={`Practice focused drill for ${wk.key.toUpperCase()}`}
                        onClick={() => {
                          if (!onLaunchWeakKeyDrill) return;
                          onClose();
                          onLaunchWeakKeyDrill([wk.key]);
                        }}
                        className="bg-[#161A24] hover:bg-[#1E2433] border border-[#F4F1EA]/10 hover:border-[#E08B3E]/55 rounded-lg p-2.5 text-center font-mono transition-colors"
                      >
                        <div className="text-lg font-bold uppercase text-[#F4F1EA]">
                          {wk.key}
                        </div>
                        <div className="text-[11px] text-[#E08B3E] tabular-nums">
                          {wk.accuracy}% · {wk.avgLatencyMs}ms
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="font-display font-semibold text-sm text-[#F4F1EA] mb-2">
                  Recent Sessions
                </h3>
                {profile.history.length === 0 ? (
                  <p className="text-xs text-[#A7A298]">No recorded runs yet.</p>
                ) : (
                  <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto">
                    {profile.history.slice(0, 6).map((h) => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between text-xs font-mono px-2.5 py-1.5 rounded bg-[#161A24]"
                      >
                        <span className="text-[#D9D4CA] truncate pr-2">{h.subLabel}</span>
                        <span className="text-[#E08B3E] tabular-nums shrink-0">
                          {h.netWpm} WPM · {h.accuracy}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer Backup & Reset */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F4F1EA]/10">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={exportBackup}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-[#D9D4CA] hover:text-[#F4F1EA] transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#E08B3E]" />
                Export JSON
              </button>
              {onImportProfile && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-[#D9D4CA] hover:text-[#F4F1EA] transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#2BB673]" />
                    Import JSON
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onResetProgress}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-[#E05252] hover:text-[#F29B9B] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Reset Local Stats
              </button>
              {backupNotice && (
                <span className="text-[11px] font-mono text-[#F4C97A]">{backupNotice}</span>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#E08B3E] hover:bg-[#EB9B52] text-xs font-bold text-[#0F1116] transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
