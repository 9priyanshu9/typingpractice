'use client';

import React from 'react';
import { FINGER_META } from '@/lib/typing/keyboardData';
import type { FingerId } from '@/lib/typing/types';

interface VisualHandsOverlayProps {
  activeFinger: FingerId | null;
  shiftFinger?: FingerId | null;
  inspectedFinger?: FingerId | null;
  expectedLabel?: string;
  onInspectFinger?: (finger: FingerId | null) => void;
}

interface FingerGeom {
  id: FingerId;
  x: number;
  y: number;
  w: number;
  h: number;
  anchor: string;
  angle?: number;
}

const LEFT_FINGERS: FingerGeom[] = [
  { id: 'left-pinky', x: 34, y: 42, w: 22, h: 66, anchor: 'A', angle: -5 },
  { id: 'left-ring', x: 64, y: 24, w: 24, h: 82, anchor: 'S', angle: -2 },
  { id: 'left-middle', x: 96, y: 14, w: 25, h: 90, anchor: 'D', angle: 0 },
  { id: 'left-index', x: 129, y: 24, w: 25, h: 82, anchor: 'F', angle: 2 },
  { id: 'thumb', x: 162, y: 74, w: 42, h: 24, anchor: '␣', angle: 16 },
];

const RIGHT_FINGERS: FingerGeom[] = [
  { id: 'thumb', x: 256, y: 74, w: 42, h: 24, anchor: '␣', angle: -16 },
  { id: 'right-index', x: 306, y: 24, w: 25, h: 82, anchor: 'J', angle: -2 },
  { id: 'right-middle', x: 339, y: 14, w: 25, h: 90, anchor: 'K', angle: 0 },
  { id: 'right-ring', x: 372, y: 24, w: 24, h: 82, anchor: 'L', angle: 2 },
  { id: 'right-pinky', x: 404, y: 42, w: 22, h: 66, anchor: ';', angle: 5 },
];

export default function VisualHandsOverlay({
  activeFinger,
  shiftFinger = null,
  inspectedFinger = null,
  expectedLabel,
  onInspectFinger,
}: VisualHandsOverlayProps) {
  const renderFinger = (f: FingerGeom, keyId: string) => {
    const meta = FINGER_META[f.id];
    const isPrimary = activeFinger === f.id;
    const isShift = shiftFinger === f.id;
    const isInspected = inspectedFinger === f.id;
    const isHighlighted = isPrimary || isShift || isInspected;
    const cx = f.x + f.w / 2;
    const cy = f.y + f.h / 2;
    const liftY = isPrimary || isShift ? -7 : isInspected ? -4 : 0;

    return (
      <g
        key={keyId}
        transform={`translate(0, ${liftY}) rotate(${f.angle ?? 0} ${cx} ${cy})`}
        onMouseEnter={() => onInspectFinger?.(f.id)}
        onMouseLeave={() => onInspectFinger?.(null)}
        onClick={() => onInspectFinger?.(inspectedFinger === f.id ? null : f.id)}
        className="cursor-pointer transition-transform duration-150"
      >
        {/* Active glow halo */}
        {isHighlighted && (
          <rect
            x={f.x - 3}
            y={f.y - 3}
            width={f.w + 6}
            height={f.h + 6}
            rx={14}
            fill="none"
            stroke={isPrimary ? '#F4C97A' : meta.color}
            strokeWidth={2}
            strokeOpacity={0.85}
          />
        )}

        {/* Finger body */}
        <rect
          x={f.x}
          y={f.y}
          width={f.w}
          height={f.h}
          rx={11}
          fill={isHighlighted ? meta.color : '#1D222E'}
          stroke={isHighlighted ? '#F4F1EA' : meta.color}
          strokeOpacity={isHighlighted ? 0.95 : 0.45}
          strokeWidth={isHighlighted ? 1.8 : 1.2}
        />

        {/* Fingernail / tactile tip accent */}
        <rect
          x={f.x + 4}
          y={f.y + 4}
          width={f.w - 8}
          height={Math.min(18, f.h - 8)}
          rx={6}
          fill={isHighlighted ? 'rgba(15, 17, 22, 0.28)' : meta.bgTint}
        />

        {/* Home-row resting key label right on the fingertip */}
        <text
          x={cx}
          y={f.id === 'thumb' ? f.y + 16 : f.y + 18}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fontFamily="var(--font-mono), monospace"
          fill={isHighlighted ? '#0F1116' : '#F4F1EA'}
        >
          {f.anchor}
        </text>

        {/* Active action micro-tag */}
        {isPrimary && expectedLabel && (
          <text
            x={cx}
            y={f.y - 7}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fontFamily="var(--font-mono), monospace"
            fill="#F4C97A"
          >
            {expectedLabel}
          </text>
        )}
        {isShift && !isPrimary && (
          <text
            x={cx}
            y={f.y - 7}
            textAnchor="middle"
            fontSize="9"
            fontWeight="700"
            fontFamily="var(--font-mono), monospace"
            fill="#F4C97A"
          >
            SHIFT
          </text>
        )}
      </g>
    );
  };

  return (
    <div
      data-testid="visual-hands-guide"
      className="w-full max-w-[780px] mx-auto mt-2 flex flex-col items-center"
    >
      <svg
        viewBox="0 0 460 158"
        className="w-full max-w-[540px] h-auto overflow-visible"
        role="img"
        aria-label="Interactive left and right hand finger placement guide showing home row resting keys A S D F and J K L semicolon"
      >
        {/* Left Palm Silhouette */}
        <path
          d="M36 96 C36 88 156 88 156 96 L160 132 C160 144 146 150 100 150 C52 150 36 144 36 132 Z"
          fill="#161A23"
          stroke="rgba(244, 241, 234, 0.14)"
          strokeWidth="1.4"
        />
        <text
          x="96"
          y="134"
          textAnchor="middle"
          fontSize="10"
          fontFamily="var(--font-mono), monospace"
          fill="#8E94A0"
        >
          LEFT HAND · A S D F
        </text>

        {/* Right Palm Silhouette */}
        <path
          d="M304 96 C304 88 424 88 424 96 L424 132 C424 144 408 150 360 150 C314 150 300 144 300 132 Z"
          fill="#161A23"
          stroke="rgba(244, 241, 234, 0.14)"
          strokeWidth="1.4"
        />
        <text
          x="364"
          y="134"
          textAnchor="middle"
          fontSize="10"
          fontFamily="var(--font-mono), monospace"
          fill="#8E94A0"
        >
          RIGHT HAND · J K L ;
        </text>

        {/* Left & Right Fingers */}
        {LEFT_FINGERS.map((f, idx) => renderFinger(f, `L-${idx}`))}
        {RIGHT_FINGERS.map((f, idx) => renderFinger(f, `R-${idx}`))}
      </svg>
    </div>
  );
}
