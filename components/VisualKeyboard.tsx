'use client';

import React, { useState } from 'react';
import { FINGER_META, KEYBOARD_ROWS, lookupCharKey } from '@/lib/typing/keyboardData';
import type { FingerId, KeyStat } from '@/lib/typing/types';
import VisualHandsOverlay from './VisualHandsOverlay';

interface VisualKeyboardProps {
  expectedChar?: string;
  lastKeyFlash?: { key: string; hit: boolean; seq: number } | null;
  keyStats?: Record<string, KeyStat>;
  mode?: 'guide' | 'heatmap';
  showFingerZones?: boolean;
  showHands?: boolean;
  compact?: boolean;
  forcedInspectFinger?: FingerId | null;
  onInspectFingerChange?: (finger: FingerId | null) => void;
}

const LEGEND_FINGERS: FingerId[] = [
  'left-pinky',
  'left-ring',
  'left-middle',
  'left-index',
  'thumb',
  'right-index',
  'right-middle',
  'right-ring',
  'right-pinky',
];

export default function VisualKeyboard({
  expectedChar,
  lastKeyFlash,
  keyStats = {},
  mode = 'guide',
  showFingerZones = true,
  showHands = true,
  compact = false,
  forcedInspectFinger = null,
  onInspectFingerChange,
}: VisualKeyboardProps) {
  const [hoveredFinger, setHoveredFinger] = useState<FingerId | null>(null);
  const inspectedFinger = forcedInspectFinger ?? hoveredFinger;

  const handleInspect = (f: FingerId | null) => {
    setHoveredFinger(f);
    onInspectFingerChange?.(f);
  };

  const targetLookup = expectedChar ? lookupCharKey(expectedChar) : null;
  const activeFingerId: FingerId | null = targetLookup ? targetLookup.def.finger : null;
  const shiftFingerId: FingerId | null =
    targetLookup && targetLookup.needsShift
      ? targetLookup.shiftSide === 'ShiftLeft'
        ? 'left-pinky'
        : 'right-pinky'
      : null;

  const activeFinger = activeFingerId ? FINGER_META[activeFingerId] : null;
  const inspectedMeta = inspectedFinger ? FINGER_META[inspectedFinger] : null;

  const formatActionName = (ch?: string): string => {
    if (!ch) return '';
    if (ch === ' ') return 'Spacebar';
    if (ch === '\n') return 'Enter ↵';
    if (ch === '\t') return 'Tab ⇥';
    return ch;
  };

  const formatHandTag = (ch?: string): string | undefined => {
    if (!ch) return undefined;
    if (ch === ' ') return 'SPACE';
    if (ch === '\n') return 'ENTER';
    if (ch === '\t') return 'TAB';
    return ch.toUpperCase();
  };

  const getHeatmapStyle = (
    code: string,
    shiftLabel?: string
  ): { bg: string; border: string; subtext?: string } | null => {
    if (mode !== 'heatmap') return null;
    const baseStat = keyStats[code.toLowerCase()] ?? keyStats[code];
    const shiftStat = shiftLabel ? keyStats[shiftLabel] : undefined;
    const hits = (baseStat?.hits ?? 0) + (shiftStat?.hits ?? 0);
    const misses = (baseStat?.misses ?? 0) + (shiftStat?.misses ?? 0);
    const totalLatencyMs = (baseStat?.totalLatencyMs ?? 0) + (shiftStat?.totalLatencyMs ?? 0);
    const samples = (baseStat?.samples ?? 0) + (shiftStat?.samples ?? 0);
    const attempts = hits + misses;

    if (attempts === 0) {
      return { bg: '#161A22', border: 'rgba(244, 241, 234, 0.08)' };
    }
    const acc = Math.round((hits / attempts) * 100);
    const avgMs = samples > 0 ? Math.round(totalLatencyMs / samples) : 0;

    if (acc < 86 || avgMs > 340) {
      return {
        bg: 'rgba(224, 82, 82, 0.34)',
        border: '#E05252',
        subtext: `${acc}%`,
      };
    }
    if (acc < 95 || avgMs > 230) {
      return {
        bg: 'rgba(224, 139, 62, 0.28)',
        border: '#E08B3E',
        subtext: `${acc}%`,
      };
    }
    return {
      bg: 'rgba(43, 182, 115, 0.24)',
      border: '#2BB673',
      subtext: `${acc}%`,
    };
  };

  return (
    <div className="w-full max-w-[780px] mx-auto select-none">
      {/* Explicit Finger Placement & Key Assignment Callout */}
      {mode === 'guide' && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#A7A298] px-1">
          {inspectedMeta ? (
            <div className="flex items-center gap-2">
              <span
                className="inline-block w-2.5 h-2.5 rounded-xs"
                style={{ backgroundColor: inspectedMeta.color }}
                aria-hidden="true"
              />
              <span className="text-[#F4F1EA] font-semibold">
                {inspectedMeta.name} (rests on {inspectedMeta.homeKey})
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#E08B3E]">
                Keys: {inspectedMeta.assignedKeys.join(' ')}
              </span>
            </div>
          ) : activeFinger && targetLookup ? (
            <div className="flex items-center gap-2">
              <span
                className="inline-block w-2.5 h-2.5 rounded-xs"
                style={{ backgroundColor: activeFinger.color }}
                aria-hidden="true"
              />
              <span className="text-[#F4F1EA] font-semibold">
                {targetLookup.needsShift
                  ? `Hold ${targetLookup.shiftSide === 'ShiftLeft' ? 'Left Shift (L-Pinky)' : 'Right Shift (R-Pinky)'} + ${activeFinger.name}`
                  : `${activeFinger.name} (rests on ${activeFinger.homeKey})`}
              </span>
              <span aria-hidden="true">→</span>
              <span className="text-[#E08B3E] font-bold">
                Press {formatActionName(expectedChar)}
              </span>
            </div>
          ) : (
            <span>Hover or click any finger below to see its assigned keys</span>
          )}
          <span className="text-[#8E94A0]">Home row: A S D F · J K L ;</span>
        </div>
      )}

      {mode === 'heatmap' && (
        <div className="mb-2 flex items-center justify-between text-xs font-mono text-[#A7A298] px-1">
          <span>Key Accuracy &amp; Latency Heatmap</span>
          <div className="flex items-center gap-3">
            <span className="text-[#2BB673]">95%+ Clean</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#E08B3E]">86–94% Slow</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#E05252]">&lt;86% Weak</span>
          </div>
        </div>
      )}

      {/* Sculpted Keyboard Deck */}
      <div className="bg-[#12151C] border border-[#F4F1EA]/12 rounded-xl p-2.5 shadow-inner flex flex-col gap-1.5">
        {KEYBOARD_ROWS.map((row, rowIdx) => (
          <div
            key={rowIdx}
            className={`flex items-center gap-1.5 ${
              rowIdx === 4 ? 'justify-center px-[22%]' : ''
            }`}
          >
            {row.map((keyDef) => {
              const isTarget =
                mode === 'guide' &&
                targetLookup &&
                (targetLookup.def.code === keyDef.code ||
                  (targetLookup.needsShift && targetLookup.shiftSide === keyDef.code));

              const isFlashing =
                lastKeyFlash &&
                lastKeyFlash.key.toLowerCase() === keyDef.code.toLowerCase();

              const matchesInspected =
                mode === 'guide' &&
                inspectedFinger !== null &&
                keyDef.finger === inspectedFinger;

              const dimmedByInspect =
                mode === 'guide' &&
                inspectedFinger !== null &&
                keyDef.finger !== inspectedFinger &&
                !isTarget;

              const isPrimaryTarget =
                mode === 'guide' &&
                targetLookup !== null &&
                targetLookup.def.code === keyDef.code;

              const isShiftedSymbolTarget =
                isPrimaryTarget &&
                Boolean(targetLookup?.needsShift) &&
                Boolean(keyDef.shiftLabel);

              const heat = getHeatmapStyle(keyDef.code, keyDef.shiftLabel);
              const fingerMeta = FINGER_META[keyDef.finger];

              let bg = '#1B202B';
              let border = 'rgba(244, 241, 234, 0.1)';
              let textColor = '#D9D4CA';

              if (mode === 'heatmap' && heat) {
                bg = heat.bg;
                border = heat.border;
              } else if (matchesInspected) {
                bg = fingerMeta.color;
                border = '#F4F1EA';
                textColor = '#0F1116';
              } else if (showFingerZones && mode === 'guide') {
                bg = keyDef.code.length === 1 ? fingerMeta.bgTint : '#181C26';
                border = 'rgba(244, 241, 234, 0.12)';
              }

              if (isTarget) {
                bg = '#E08B3E';
                border = '#F4C97A';
                textColor = '#0F1116';
              } else if (isFlashing) {
                bg = lastKeyFlash.hit ? '#2BB673' : '#E05252';
                border = lastKeyFlash.hit ? '#7CE2B0' : '#F29B9B';
                textColor = '#0F1116';
              }

              const heightClass = compact ? 'h-9' : 'h-10';

              return (
                <div
                  key={keyDef.code}
                  title={`${keyDef.label}${keyDef.shiftLabel ? ` / ${keyDef.shiftLabel}` : ''} — ${fingerMeta.name} (rests on ${fingerMeta.homeKey})`}
                  onMouseEnter={() => {
                    if (mode === 'guide' && !forcedInspectFinger) setHoveredFinger(keyDef.finger);
                  }}
                  onMouseLeave={() => {
                    if (mode === 'guide' && !forcedInspectFinger) setHoveredFinger(null);
                  }}
                  style={{
                    flexGrow: keyDef.width,
                    flexBasis: 0,
                    backgroundColor: bg,
                    borderColor: border,
                    color: textColor,
                    opacity: dimmedByInspect ? 0.32 : 1,
                  }}
                  className={`relative ${heightClass} rounded-md border flex flex-col items-center justify-center font-mono transition-all duration-100 ${
                    isTarget ? 'scale-[1.05] font-bold shadow-md z-10' : ''
                  }`}
                >
                  {isShiftedSymbolTarget ? (
                    <>
                      <span className="text-sm font-extrabold leading-none">
                        {keyDef.shiftLabel}
                      </span>
                      <span className="absolute bottom-0.5 right-1 text-[8px] opacity-65 leading-none">
                        {keyDef.label}
                      </span>
                    </>
                  ) : (
                    <>
                      {keyDef.shiftLabel && (
                        <span className="absolute top-0.5 left-1.5 text-[9px] opacity-65 leading-none">
                          {keyDef.shiftLabel}
                        </span>
                      )}
                      <span
                        className={keyDef.code.length > 1 ? 'text-[10px]' : 'text-xs font-semibold'}
                      >
                        {keyDef.label}
                      </span>
                    </>
                  )}
                  {heat?.subtext && (
                    <span className="text-[9px] opacity-80 leading-none mt-0.5 tabular-nums">
                      {heat.subtext}
                    </span>
                  )}
                  {/* Tactile home-row ridge on F & J */}
                  {keyDef.homeBump && (
                    <span
                      className="absolute bottom-1 w-3.5 h-0.5 rounded-full"
                      style={{
                        backgroundColor: isTarget || matchesInspected ? '#0F1116' : '#E08B3E',
                      }}
                      aria-hidden="true"
                    />
                  )}
                  {/* Subtle finger-zone bottom bar on non-bump keys */}
                  {!keyDef.homeBump && mode === 'guide' && showFingerZones && !isTarget && !matchesInspected && (
                    <span
                      className="absolute bottom-0.5 w-2.5 h-[2px] rounded-full opacity-75"
                      style={{ backgroundColor: fingerMeta.color }}
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Animated Left & Right Visual Hands Overlay */}
      {mode === 'guide' && showHands && (
        <VisualHandsOverlay
          activeFinger={activeFingerId}
          shiftFinger={shiftFingerId}
          inspectedFinger={inspectedFinger}
          expectedLabel={formatHandTag(expectedChar)}
          onInspectFinger={handleInspect}
        />
      )}

      {/* Interactive Finger-Zone Color Legend (hover/click to spotlight assigned keys) */}
      {mode === 'guide' && showFingerZones && (
        <div className="mt-1.5 flex flex-wrap lg:flex-nowrap items-center justify-center gap-1">
          {LEGEND_FINGERS.map((fid) => {
            const meta = FINGER_META[fid];
            const isHighlighted = inspectedFinger === fid || activeFingerId === fid;
            return (
              <button
                key={fid}
                type="button"
                tabIndex={-1}
                onMouseEnter={() => handleInspect(fid)}
                onMouseLeave={() => handleInspect(forcedInspectFinger ?? null)}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleInspect(inspectedFinger === fid ? null : fid);
                }}
                className={`px-1.5 py-0.5 rounded border text-[9.5px] font-mono inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                  isHighlighted
                    ? 'bg-[#1D2330] border-[#E08B3E] text-[#F4F1EA]'
                    : 'bg-[#12151C] border-[#F4F1EA]/10 text-[#9AA0AC] hover:text-[#F4F1EA]'
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-xs shrink-0"
                  style={{ backgroundColor: meta.color }}
                />
                <span>
                  {meta.short} ({meta.homeKey})
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
