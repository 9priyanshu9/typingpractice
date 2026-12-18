'use client';

import React, { useState } from 'react';
import { X, Hand } from 'lucide-react';
import { FINGER_META } from '@/lib/typing/keyboardData';
import type { FingerId } from '@/lib/typing/types';
import VisualKeyboard from './VisualKeyboard';

interface PostureAndFingerModalProps {
  onClose: () => void;
}

const ORDERED_FINGERS: FingerId[] = [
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

const POSTURE_RULES = [
  {
    title: '01. Find the Tactile F & J Ridges',
    detail:
      'Place your left index finger on F and right index finger on J without looking down. Rest the remaining fingers naturally on A S D and K L ; with thumbs floating lightly above Space.',
  },
  {
    title: '02. Return to Home Row After Every Reach',
    detail:
      'Reach up or down with only the assigned finger, strike crisply, and snap right back to your home-row anchor. Never drift your whole hand across the board.',
  },
  {
    title: '03. Use Opposite-Hand Shift',
    detail:
      'For left-hand capitals (like A, S, T), hold Right Shift with your right pinky. For right-hand capitals (like M, P, K), hold Left Shift with your left pinky.',
  },
  {
    title: '04. Ergonomics & Accuracy Before Speed',
    detail:
      'Keep elbows near 90 degrees, wrists level (not resting heavily on desk edges), and eyes locked on the screen. Prioritize 95%+ accuracy—speed rises automatically once hesitation disappears.',
  },
];

export default function PostureAndFingerModal({ onClose }: PostureAndFingerModalProps) {
  const [selectedFinger, setSelectedFinger] = useState<FingerId>('left-index');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Finger placement and touch-typing posture guide"
      className="fixed inset-0 z-50 bg-[#0A0C10]/85 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-4xl bg-[#131720] border border-[#E08B3E]/30 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#F4F1EA]/10 flex items-center justify-between bg-[#171B26]">
          <div className="flex items-center gap-3">
            <Hand className="w-5 h-5 text-[#E08B3E]" />
            <div>
              <h2 className="font-display font-bold text-xl text-[#F4F1EA]">
                Touch-Typing Finger Placement &amp; Posture Guide
              </h2>
              <p className="text-xs text-[#A7A298]">
                Click or hover any finger below to spotlight every key assigned to that finger
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close finger placement guide"
            onClick={onClose}
            className="p-2 rounded-lg bg-[#1F2532] hover:bg-[#2B3344] text-[#F4F1EA] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex flex-col gap-6">
          {/* Interactive Keyboard + Hands Preview */}
          <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-4">
            <VisualKeyboard
              mode="guide"
              showFingerZones
              showHands
              compact
              forcedInspectFinger={selectedFinger}
              onInspectFingerChange={(f) => {
                if (f) setSelectedFinger(f);
              }}
            />
          </div>

          {/* Complete 10-Finger Assignment Chart */}
          <div>
            <h3 className="font-display font-semibold text-sm text-[#F4F1EA] mb-2.5">
              Complete Finger-to-Key Assignment Map (Click to Spotlight)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {ORDERED_FINGERS.map((fid) => {
                const meta = FINGER_META[fid];
                const active = selectedFinger === fid;
                return (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => setSelectedFinger(fid)}
                    className={`text-left p-3 rounded-xl border transition-colors ${
                      active
                        ? 'bg-[#1C2230] border-[#E08B3E]'
                        : 'bg-[#0F1218] border-[#F4F1EA]/10 hover:border-[#F4F1EA]/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-xs shrink-0"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span className="font-display font-semibold text-xs text-[#F4F1EA]">
                          {meta.name}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-[#E08B3E]">
                        Home: {meta.homeKey}
                      </span>
                    </div>
                    <div className="mt-1.5 text-[11px] font-mono text-[#A7A298] leading-relaxed">
                      {meta.assignedKeys.join('  ')}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Numbers, Symbols & Special Keys Reach Reference */}
          <div>
            <h3 className="font-display font-semibold text-sm text-[#F4F1EA] mb-2.5">
              Numbers, Symbols &amp; Special Keys Cheat Sheet
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-3">
                <div className="font-mono font-semibold text-[#E08B3E]">
                  Left Number &amp; Shift Row: 1! 2@ 3# 4$ 5%
                </div>
                <p className="mt-1 text-[#C8C3B9] leading-relaxed">
                  Reach straight up from A S D F (4 &amp; 5 both use Left Index). Hold <strong className="text-[#F4F1EA]">Right Shift</strong> for ! @ # $ %.
                </p>
              </div>
              <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-3">
                <div className="font-mono font-semibold text-[#E08B3E]">
                  Right Number &amp; Shift Row: 6^ 7&amp; 8* 9( 0)
                </div>
                <p className="mt-1 text-[#C8C3B9] leading-relaxed">
                  Reach up from J K L ; (6 &amp; 7 both use Right Index). Hold <strong className="text-[#F4F1EA]">Left Shift</strong> for ^ &amp; * ( ).
                </p>
              </div>
              <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-3">
                <div className="font-mono font-semibold text-[#F4C97A]">
                  Code &amp; Shell Symbols: [ ] &#123; &#125; - _ = + \ | ` ~
                </div>
                <p className="mt-1 text-[#C8C3B9] leading-relaxed">
                  Right Pinky owns brackets, braces, math operators, and backslash/pipe; Left Pinky owns backtick (`) and tilde (~).
                </p>
              </div>
              <div className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-3">
                <div className="font-mono font-semibold text-[#2BB673]">
                  Control Keys: Tab ⇥ · Enter ↵ · Backspace · Space
                </div>
                <p className="mt-1 text-[#C8C3B9] leading-relaxed">
                  Strike <strong className="text-[#F4F1EA]">Tab</strong> with Left Pinky, <strong className="text-[#F4F1EA]">Enter</strong> &amp; <strong className="text-[#F4F1EA]">Bksp</strong> with Right Pinky, and <strong className="text-[#F4F1EA]">Space</strong> with either thumb.
                </p>
              </div>
            </div>
          </div>

          {/* Ergonomic Posture & Mastery Principles */}
          <div>
            <h3 className="font-display font-semibold text-sm text-[#F4F1EA] mb-2.5">
              Essential Touch-Typing Technique
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {POSTURE_RULES.map((rule) => (
                <div
                  key={rule.title}
                  className="bg-[#0F1218] border border-[#F4F1EA]/10 rounded-xl p-3.5"
                >
                  <div className="font-display font-semibold text-sm text-[#F4C97A]">
                    {rule.title}
                  </div>
                  <p className="mt-1 text-xs text-[#C8C3B9] leading-relaxed">{rule.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
