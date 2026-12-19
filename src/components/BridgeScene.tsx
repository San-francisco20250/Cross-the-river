import React from 'react';
import { CharacterId, CrossingPhase, GamePerson, LevelConfig, RoundSpec } from '../types/game';
import { CharacterBodySvg, CharacterPose } from './CharacterSketch';
import { FloodRiverCanvas } from './FloodRiverCanvas';

interface BridgeSceneProps {
  level: LevelConfig;
  round: RoundSpec;
  people: GamePerson[];
  selectedIds: CharacterId[];
  crossingIds: CharacterId[];
  crossingPhase: CrossingPhase;
  walkProgress: number; // 0..1 across bridge
  breakProgress: number; // 0..1 collapse & fall
  loadRatio: number; // selectedWeight / trueCapacity during crossing
  onToggleSelect: (id: CharacterId) => void;
  onHearSafeWish?: (person: GamePerson) => void;
  totalWeightSelected: number;
}

const INK = '#1F2429';
const BRIDGE_LEFT_X = 386;
const BRIDGE_RIGHT_X = 814;
const BRIDGE_SPAN = BRIDGE_RIGHT_X - BRIDGE_LEFT_X;
const BRIDGE_DECK_Y = 280;
const RIVER_SURFACE_Y = 432;

export const BridgeScene: React.FC<BridgeSceneProps> = ({
  level,
  round,
  people,
  selectedIds,
  crossingIds,
  crossingPhase,
  walkProgress,
  breakProgress,
  loadRatio,
  onToggleSelect,
  onHearSafeWish,
  totalWeightSelected,
}) => {
  const isCrossingActive =
    crossingPhase === 'walking' || crossingPhase === 'warning' || crossingPhase === 'breaking';

  const waitingPeople = people.filter((p) => p.status === 'waiting');
  const safePeople = people.filter((p) => p.status === 'safe');
  const crossingPeople = people.filter((p) => crossingIds.includes(p.profile.id));

  // Idle tension sag vs active crossing sag
  const previewSag =
    crossingPhase === 'idle' && selectedIds.length > 0
      ? Math.min(10, (totalWeightSelected / round.displayedCapacity) * 7)
      : 0;

  const activeSag = isCrossingActive
    ? (10 + Math.min(34, loadRatio * 24)) * level.baseSwayFactor * 0.72
    : previewSag;

  const tremorX =
    crossingPhase === 'warning'
      ? Math.sin(walkProgress * 180) * 3.2
      : isCrossingActive && loadRatio > 0.85
      ? Math.sin(walkProgress * 95) * 1.1
      : 0;
  const tremorY =
    crossingPhase === 'warning'
      ? Math.cos(walkProgress * 150) * 2.5
      : isCrossingActive && loadRatio > 0.85
      ? Math.cos(walkProgress * 85) * 0.9
      : 0;

  // Helper to evaluate catenary + walker local sag along normalized t in [0, 1]
  const getDeckPoint = (t: number): { x: number; y: number; angle: number } => {
    const x = BRIDGE_LEFT_X + t * BRIDGE_SPAN;
    const baseCatenary = Math.sin(Math.PI * t) * (10 + activeSag);
    // Extra localized dip near current walker position
    const walkerCenter = Math.min(0.95, Math.max(0.05, walkProgress));
    const dist = Math.abs(t - walkerCenter);
    const localDip = isCrossingActive ? Math.exp(-(dist * dist) / 0.04) * (6 + loadRatio * 10) : 0;
    const y = BRIDGE_DECK_Y + baseCatenary + localDip;

    // Approximate slope for plank tilt
    const dt = 0.02;
    const t2 = Math.min(1, t + dt);
    const cat2 = Math.sin(Math.PI * t2) * (10 + activeSag);
    const dist2 = Math.abs(t2 - walkerCenter);
    const dip2 = isCrossingActive ? Math.exp(-(dist2 * dist2) / 0.04) * (6 + loadRatio * 10) : 0;
    const y2 = BRIDGE_DECK_Y + cat2 + dip2;
    const angle = (Math.atan2(y2 - y, dt * BRIDGE_SPAN) * 180) / Math.PI;
    return { x, y, angle };
  };

  // Build bridge planks
  const plankCount = level.plankCount;
  const midIndex = Math.floor(plankCount / 2);

  // Compute rope curve strings (intact vs snapped)
  const buildCurvePath = (offsetY: number, isBroken: boolean, side: 'left' | 'right' | 'full') => {
    const pts: string[] = [];
    const steps = 20;
    if (!isBroken || side === 'full') {
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const p = getDeckPoint(t);
        pts.push(`${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${(p.y + offsetY).toFixed(1)}`);
      }
      return pts.join(' ');
    }
    if (side === 'left') {
      for (let i = 0; i <= 10; i++) {
        const t = (i / 10) * 0.48;
        const p = getDeckPoint(t);
        const drop = Math.pow(t / 0.48, 1.6) * breakProgress * 125;
        const swingX = -Math.sin(breakProgress * Math.PI * 0.5) * (t / 0.48) * 34;
        pts.push(`${i === 0 ? 'M' : 'L'} ${(p.x + swingX).toFixed(1)} ${(p.y + offsetY + drop).toFixed(1)}`);
      }
      return pts.join(' ');
    }
    for (let i = 0; i <= 10; i++) {
      const t = 1 - (i / 10) * 0.48;
      const p = getDeckPoint(t);
      const frac = (1 - t) / 0.48;
      const drop = Math.pow(frac, 1.6) * breakProgress * 125;
      const swingX = Math.sin(breakProgress * Math.PI * 0.5) * frac * 34;
      pts.push(`${i === 0 ? 'M' : 'L'} ${(p.x + swingX).toFixed(1)} ${(p.y + offsetY + drop).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const isBreaking = crossingPhase === 'breaking';

  // Fixed visual slots on left cliff for waiting people (up to 10 slots)
  // Staggered so all 10 bodies & weight bubbles remain crisp & readable
  const cliffSlots = [
    { x: 42, y: 282, bubbleDy: -95 },
    { x: 76, y: 290, bubbleDy: -114 },
    { x: 112, y: 282, bubbleDy: -95 },
    { x: 146, y: 290, bubbleDy: -114 },
    { x: 180, y: 282, bubbleDy: -95 },
    { x: 214, y: 290, bubbleDy: -114 },
    { x: 248, y: 282, bubbleDy: -95 },
    { x: 282, y: 290, bubbleDy: -114 },
    { x: 316, y: 282, bubbleDy: -95 },
    { x: 350, y: 290, bubbleDy: -114 },
  ];

  // Safe cliff slots on right bank
  const safeSlots = [
    { x: 856, y: 288 },
    { x: 890, y: 280 },
    { x: 924, y: 288 },
    { x: 958, y: 280 },
    { x: 992, y: 288 },
    { x: 1026, y: 280 },
    { x: 1060, y: 288 },
    { x: 1094, y: 280 },
    { x: 1128, y: 288 },
    { x: 1162, y: 280 },
  ];

  return (
    <div className="relative mx-auto w-full max-w-[1180px] select-none overflow-hidden rounded-xl border-2 border-[#2a2d32] bg-[#faf6ed] shadow-[3px_4px_0_rgba(31,36,41,0.16)]">
      {/* LAYER 0: SKY, MOUNTAINS, PINES & CANYON GORGE BACKDROP */}
      <svg
        viewBox="0 0 1200 490"
        className="block w-full h-auto"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="skyWash" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F5F1E7" />
            <stop offset="65%" stopColor="#FAF7EF" />
            <stop offset="100%" stopColor="#EFE9DC" />
          </linearGradient>
        </defs>

        {/* SKY BACKDROP */}
        <rect x={0} y={0} width={1200} height={490} fill="url(#skyWash)" />

        {/* DISTANT PENCIL MOUNTAIN PEAKS */}
        <g stroke={INK} strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M0 190 L95 110 L170 165 L265 65 L370 160 L485 95 L595 178 L715 112 L820 170 L945 78 L1065 150 L1145 92 L1200 135 L1200 285 L0 285 Z"
            fill="#EAE4D7"
            strokeOpacity={0.35}
            strokeWidth={1.3}
          />
          <path d="M265 65 L285 125 L245 160 M485 95 L505 145 L465 180 M945 78 L968 138 L920 168" fill="none" strokeOpacity={0.28} strokeWidth={1.1} />
          <path
            d="M0 225 L130 168 L280 215 L430 195 L520 250 L680 245 L800 190 L965 210 L1100 165 L1200 195 L1200 295 L0 295 Z"
            fill="#EFE9DC"
            strokeOpacity={0.45}
            strokeWidth={1.4}
          />
        </g>

        {/* SOARING PENCIL BIRDS */}
        <g fill="none" stroke={INK} strokeWidth={1.4} strokeLinecap="round" strokeOpacity={0.7}>
          <path d="M885 72 Q893 64 900 71 Q907 64 915 72" />
          <path d="M926 56 Q932 50 938 56 Q944 50 950 56" />
          <path d="M948 80 Q954 75 959 80 Q964 75 969 80" />
        </g>

        {/* PINE TREES ON RIDGES */}
        {[
          { x: 35, y: 208, s: 0.85 },
          { x: 64, y: 198, s: 1.0 },
          { x: 95, y: 212, s: 0.78 },
          { x: 1020, y: 202, s: 0.82 },
          { x: 1054, y: 194, s: 0.96 },
          { x: 1092, y: 186, s: 1.08 },
          { x: 1134, y: 195, s: 0.92 },
          { x: 1170, y: 184, s: 1.02 },
        ].map((tree, idx) => (
          <g key={idx} transform={`translate(${tree.x}, ${tree.y}) scale(${tree.s})`} stroke={INK} strokeWidth={1.2}>
            <line x1={0} y1={0} x2={0} y2={22} strokeWidth={2} />
            <polygon points="0,-24 -12,-6 12,-6" fill="#C9D0C4" />
            <polygon points="0,-16 -15,3 15,3" fill="#BCC5B6" />
            <polygon points="0,-6 -18,14 18,14" fill="#B1BBA9" />
          </g>
        ))}

        {/* CANYON BACK WALL BEHIND RIVER */}
        <path d="M340 285 L860 285 L830 490 L370 490 Z" fill="#D4CBBC" />
      </svg>

      {/* LAYER 1: 60FPS PERSPECTIVE-ANIMATED RAGING FLOODED RIVER */}
      <FloodRiverCanvas />

      {/* LAYER 2: CLIFFS, BOULDERS, SIGNBOARDS, SUSPENSION BRIDGE & TRAVELERS */}
      <svg
        viewBox="0 0 1200 490"
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label="Mountain river gorge with fragile wooden suspension bridge and stranded travelers"
      >
        <defs>
          <linearGradient id="cliffWash" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E6DFD1" />
            <stop offset="100%" stopColor="#C7BEB0" />
          </linearGradient>
          <linearGradient id="woodSignBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EED6B3" />
            <stop offset="100%" stopColor="#D7B282" />
          </linearGradient>
          <pattern id="rockHatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
            <line x1="0" y1="0" x2="0" y2="12" stroke={INK} strokeWidth="0.6" strokeOpacity="0.14" />
          </pattern>
        </defs>

        {/* Partially submerged canyon rocks with crashing whitewater foam collars */}
        <g>
          <path d="M540 368 Q557 346 578 368 Z" fill="#7D766B" stroke={INK} strokeWidth={1.6} />
          <path d="M533 369 Q557 357 585 370" fill="none" stroke="#FAF8F4" strokeWidth={3.2} strokeLinecap="round" className="animate-foam-pulse" />
          <path d="M630 413 Q651 390 675 413 Z" fill="#7D766B" stroke={INK} strokeWidth={1.6} />
          <path d="M623 415 Q651 402 681 416" fill="none" stroke="#FAF8F4" strokeWidth={3.4} strokeLinecap="round" className="animate-foam-pulse" />
          <path d="M475 449 Q495 430 518 450 Z" fill="#7D766B" stroke={INK} strokeWidth={1.6} />
          <path d="M469 452 Q495 439 524 453" fill="none" stroke="#FAF8F4" strokeWidth={3.2} strokeLinecap="round" className="animate-foam-pulse" />
        </g>

        {/* LEFT & RIGHT ROCKY CLIFFS */}
        {/* Left cliff */}
        <g>
          <path
            d="M0 282 L396 282 L408 308 L392 350 L422 410 L405 490 L0 490 Z"
            fill="url(#cliffWash)"
            stroke={INK}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <path
            d="M0 282 L396 282 L408 308 L392 350 L422 410 L405 490 L0 490 Z"
            fill="url(#rockHatch)"
          />
          {/* Cliff top grass lip */}
          <path
            d="M0 282 L396 282 L392 292 L0 292 Z"
            fill="#D4D7C5"
            stroke={INK}
            strokeWidth={1.4}
          />
          {/* Rock fracture lines */}
          <path
            d="M52 308 L70 365 L58 435 M128 300 L145 378 L130 465 M220 305 L245 390 L228 475 M325 298 L345 380 L330 470 M285 338 L372 345"
            fill="none"
            stroke={INK}
            strokeWidth={1.2}
            strokeOpacity={0.55}
          />
        </g>

        {/* Right cliff */}
        <g>
          <path
            d="M804 282 L1200 282 L1200 490 L795 490 L778 412 L808 348 L792 308 Z"
            fill="url(#cliffWash)"
            stroke={INK}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <path
            d="M804 282 L1200 282 L1200 490 L795 490 L778 412 L808 348 L792 308 Z"
            fill="url(#rockHatch)"
          />
          <path
            d="M804 282 L1200 282 L1200 292 L808 292 Z"
            fill="#D4D7C5"
            stroke={INK}
            strokeWidth={1.4}
          />
          <path
            d="M845 302 L832 375 L848 468 M930 310 L912 395 L928 475 M1035 304 L1052 385 L1035 470 M1130 315 L1115 415 L1132 480"
            fill="none"
            stroke={INK}
            strokeWidth={1.2}
            strokeOpacity={0.55}
          />
        </g>

        {/* SAFE ARRIVAL SIGNBOARD ON RIGHT CLIFF */}
        <g transform="translate(1110, 212)">
          <rect x={-4} y={24} width={8} height={48} fill="#B88E5E" stroke={INK} strokeWidth={1.6} />
          <rect x={-52} y={-22} width={104} height={54} rx={4} fill="url(#woodSignBg)" stroke={INK} strokeWidth={2} />
          <line x1={-46} y1={-4} x2={46} y2={-4} stroke={INK} strokeWidth={0.8} strokeOpacity={0.35} />
          <text x={0} y={-7} textAnchor="middle" className="font-hand" fontSize={18} fontWeight={700} fill={INK}>
            Safe
          </text>
          <text x={0} y={11} textAnchor="middle" className="font-hand" fontSize={17} fontWeight={700} fill={INK}>
            Arrival
          </text>
          {/* Hand-drawn arrow */}
          <path d="M-24 21 L18 21 L12 16 M18 21 L12 26" fill="none" stroke="#1D6B3A" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* HANGING BRIDGE CAPACITY SIGNBOARD */}
        <g transform="translate(600, 12)">
          {/* Hanging ropes */}
          <line x1={-110} y1={-15} x2={-110} y2={14} stroke="#6E5233" strokeWidth={2.4} />
          <line x1={110} y1={-15} x2={110} y2={14} stroke="#6E5233" strokeWidth={2.4} />
          <g className="animate-sign-sway">
            {/* Wooden plank board */}
            <rect
              x={-165}
              y={10}
              width={330}
              height={112}
              rx={6}
              fill="url(#woodSignBg)"
              stroke={INK}
              strokeWidth={2.4}
            />
            {/* Wood grain lines & nail heads */}
            <line x1={-155} y1={38} x2={155} y2={38} stroke={INK} strokeWidth={0.9} strokeOpacity={0.25} />
            <line x1={-155} y1={90} x2={155} y2={90} stroke={INK} strokeWidth={0.9} strokeOpacity={0.25} />
            <circle cx={-150} cy={22} r={2.6} fill="#5C442B" />
            <circle cx={150} cy={22} r={2.6} fill="#5C442B" />
            <circle cx={-150} cy={110} r={2.6} fill="#5C442B" />
            <circle cx={150} cy={110} r={2.6} fill="#5C442B" />

            <text x={0} y={32} textAnchor="middle" className="font-hand" fontSize={19} fontWeight={700} fill={INK}>
              This bridge can safely carry:
            </text>

            {/* Decorative ink flanking lines */}
            <line x1={-136} y1={63} x2={-78} y2={63} stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
            <line x1={78} y1={63} x2={136} y2={63} stroke={INK} strokeWidth={2.2} strokeLinecap="round" />

            <text
              x={0}
              y={76}
              textAnchor="middle"
              className="font-hand"
              fontSize={42}
              fontWeight={700}
              fill="#9E1F1B"
            >
              {round.clueDisplay}
            </text>
            <text x={0} y={108} textAnchor="middle" className="font-hand" fontSize={16} fontWeight={600} fill="#362C23">
              {round.clueSubtext}
            </text>
          </g>
        </g>

        {/* SUSPENSION BRIDGE */}
        <g transform={`translate(${tremorX.toFixed(2)}, ${tremorY.toFixed(2)})`}>
          {/* Left & Right anchor guy-ropes */}
          <line x1={382} y1={232} x2={346} y2={282} stroke="#6E5233" strokeWidth={2.4} />
          <line x1={818} y1={232} x2={854} y2={282} stroke="#6E5233" strokeWidth={2.4} />

          {/* Back handrail rope */}
          <path
            d={buildCurvePath(-40, isBreaking, isBreaking ? 'left' : 'full')}
            fill="none"
            stroke="#8B6B47"
            strokeWidth={2.2}
          />
          {isBreaking && (
            <path
              d={buildCurvePath(-40, true, 'right')}
              fill="none"
              stroke="#8B6B47"
              strokeWidth={2.2}
            />
          )}

          {/* Vertical suspender ropes */}
          {Array.from({ length: plankCount }).map((_, idx) => {
            const t = (idx + 0.5) / plankCount;
            const p = getDeckPoint(t);
            const isLeftHalf = idx < midIndex;
            const drop = isBreaking
              ? Math.pow(isLeftHalf ? t / 0.5 : (1 - t) / 0.5, 1.5) * breakProgress * 125
              : 0;
            const swingX = isBreaking
              ? (isLeftHalf ? -1 : 1) * Math.sin(breakProgress * Math.PI * 0.5) * (isLeftHalf ? t / 0.5 : (1 - t) / 0.5) * 34
              : 0;

            return (
              <line
                key={`susp-${idx}`}
                x1={(p.x + swingX).toFixed(1)}
                y1={(p.y - 40 + drop).toFixed(1)}
                x2={(p.x + swingX).toFixed(1)}
                y2={(p.y + 4 + drop).toFixed(1)}
                stroke="#6E5233"
                strokeWidth={1.6}
                strokeOpacity={0.85}
              />
            );
          })}

          {/* Support cables under planks */}
          <path
            d={buildCurvePath(4, isBreaking, isBreaking ? 'left' : 'full')}
            fill="none"
            stroke="#5C442B"
            strokeWidth={3.2}
          />
          {isBreaking && (
            <path
              d={buildCurvePath(4, true, 'right')}
              fill="none"
              stroke="#5C442B"
              strokeWidth={3.2}
            />
          )}

          {/* Individual wooden planks */}
          {Array.from({ length: plankCount }).map((_, idx) => {
            const t = (idx + 0.5) / plankCount;
            const p = getDeckPoint(t);
            const plankW = Math.min(34, (BRIDGE_SPAN / plankCount) * 0.84);
            const isMiddle = Math.abs(idx - midIndex) <= 1;

            let extraDropY = 0;
            let extraX = 0;
            let extraRot = p.angle;

            if (isBreaking) {
              const isLeftHalf = idx < midIndex;
              if (idx === midIndex) {
                // Center plank tumbles straight down into gorge
                extraDropY = breakProgress * breakProgress * 185;
                extraRot = breakProgress * 220;
              } else {
                const frac = isLeftHalf ? t / 0.5 : (1 - t) / 0.5;
                extraDropY = Math.pow(frac, 1.5) * breakProgress * 125;
                extraX = (isLeftHalf ? -1 : 1) * Math.sin(breakProgress * Math.PI * 0.5) * frac * 34;
                extraRot = (isLeftHalf ? 1 : -1) * breakProgress * 58 * frac;
              }
            } else if (crossingPhase === 'warning' && isMiddle) {
              extraRot += (idx % 2 === 0 ? 1 : -1) * 8;
            }

            return (
              <g
                key={`plank-${idx}`}
                transform={`translate(${(p.x + extraX).toFixed(1)}, ${(p.y + extraDropY).toFixed(1)}) rotate(${extraRot.toFixed(1)})`}
              >
                <rect
                  x={-plankW / 2}
                  y={-3}
                  width={plankW}
                  height={9}
                  rx={1.5}
                  fill={isMiddle && crossingPhase === 'warning' ? '#E4B29D' : '#D2AA7A'}
                  stroke={INK}
                  strokeWidth={1.6}
                />
                <line x1={-plankW * 0.35} y1={1.5} x2={plankW * 0.35} y2={1.5} stroke={INK} strokeWidth={0.7} strokeOpacity={0.45} />
                {/* Warning crack line on middle planks */}
                {(crossingPhase === 'warning' || isBreaking) && isMiddle && (
                  <path
                    d="M-3 -3 L1 2 L-2 6"
                    fill="none"
                    stroke="#9E1F1B"
                    strokeWidth={1.8}
                    strokeLinecap="round"
                  />
                )}
              </g>
            );
          })}

          {/* Front handrail rope */}
          <path
            d={buildCurvePath(-36, isBreaking, isBreaking ? 'left' : 'full')}
            fill="none"
            stroke="#785838"
            strokeWidth={2.8}
          />
          {isBreaking && (
            <path
              d={buildCurvePath(-36, true, 'right')}
              fill="none"
              stroke="#785838"
              strokeWidth={2.8}
            />
          )}

          {/* Left & Right wooden anchor posts (drawn in front of rope ends) */}
          <g>
            <rect x={375} y={228} width={14} height={58} rx={2} fill="#C69A6B" stroke={INK} strokeWidth={2} />
            <ellipse cx={382} cy={228} rx={7} ry={2.8} fill="#DFBE97" stroke={INK} strokeWidth={1.6} />
            <rect x={811} y={228} width={14} height={58} rx={2} fill="#C69A6B" stroke={INK} strokeWidth={2} />
            <ellipse cx={818} cy={228} rx={7} ry={2.8} fill="#DFBE97" stroke={INK} strokeWidth={1.6} />
          </g>

          {/* Overload warning burst text in sky during warning/breaking */}
          {(crossingPhase === 'warning' || crossingPhase === 'breaking') && (
            <g transform="translate(600, 185)">
              <text
                x={0}
                y={0}
                textAnchor="middle"
                className="font-hand"
                fontSize={24}
                fontWeight={700}
                fill="#9E1F1B"
              >
                {crossingPhase === 'warning' ? 'CRACK! Too heavy!' : 'SNAP! The bridge gave way!'}
              </text>
            </g>
          )}
        </g>

        {/* WAITING CHARACTERS ON LEFT CLIFF */}
        <g>
          {waitingPeople.map((person) => {
            const origIndex = people.findIndex((p) => p.profile.id === person.profile.id);
            const slot = cliffSlots[origIndex] || { x: 50 + origIndex * 32, y: 285, bubbleDy: -98 };
            const isSelected = selectedIds.includes(person.profile.id);
            const bubbleY = slot.bubbleDy;

            return (
              <g
                key={person.profile.id}
                transform={`translate(${slot.x}, ${slot.y})`}
                onClick={() => crossingPhase === 'idle' && onToggleSelect(person.profile.id)}
                style={{ cursor: crossingPhase === 'idle' ? 'pointer' : 'default' }}
              >
                {/* Above-head weight speech bubble */}
                <g transform={`translate(0, ${bubbleY})`}>
                  <rect
                    x={-17}
                    y={-18}
                    width={34}
                    height={26}
                    rx={6}
                    fill={isSelected ? '#E3EEF7' : '#FFFDF8'}
                    stroke={isSelected ? '#235B8C' : INK}
                    strokeWidth={isSelected ? 2 : 1.5}
                  />
                  <path
                    d="M-4 8 L0 14 L4 8"
                    fill={isSelected ? '#E3EEF7' : '#FFFDF8'}
                    stroke={isSelected ? '#235B8C' : INK}
                    strokeWidth={1.4}
                  />
                  <text
                    x={0}
                    y={-5}
                    textAnchor="middle"
                    className="font-hand"
                    fontSize={12.5}
                    fontWeight={700}
                    fill={isSelected ? '#153F64' : INK}
                  >
                    {person.weight}
                  </text>
                  <text
                    x={0}
                    y={5}
                    textAnchor="middle"
                    className="font-hand"
                    fontSize={10.5}
                    fontWeight={600}
                    fill={isSelected ? '#153F64' : '#525A63'}
                  >
                    kg
                  </text>
                </g>

                <CharacterBodySvg
                  id={person.profile.id}
                  pose="idle"
                  selected={isSelected}
                />
              </g>
            );
          })}
        </g>

        {/* CROSSING WALKERS ON THE BRIDGE (OR FALLING INTO RIVER) */}
        {isCrossingActive && (
          <g>
            {crossingPeople.map((person, idx) => {
              // Stagger walkers slightly so group moves naturally across bridge
              const stagger = (crossingPeople.length - 1 - idx) * 0.055;
              const t = Math.max(0.02, Math.min(1.03, walkProgress - stagger));
              const deckPt = getDeckPoint(Math.min(1, t));

              let posX = deckPt.x;
              let posY = deckPt.y;
              let pose: CharacterPose = 'walking';
              let rot = 0;

              if (crossingPhase === 'warning') {
                pose = 'worried';
                posY += Math.sin(walkProgress * 140 + idx) * 2;
              } else if (isBreaking) {
                pose = 'falling';
                // Parabolic fall into the river gorge
                const fallDistance = Math.min(165, Math.pow(breakProgress, 1.35) * 185);
                posY = deckPt.y + fallDistance;
                posX += (idx - (crossingPeople.length - 1) / 2) * breakProgress * 18;
                rot = (idx % 2 === 0 ? 1 : -1) * breakProgress * 32;
              }

              // Hide once submerged beneath river splash
              const submergedOpacity =
                isBreaking && posY > RIVER_SURFACE_Y + 28
                  ? Math.max(0, 1 - (posY - (RIVER_SURFACE_Y + 28)) / 22)
                  : 1;

              return (
                <g
                  key={`walker-${person.profile.id}`}
                  transform={`translate(${posX.toFixed(1)}, ${posY.toFixed(1)}) rotate(${rot.toFixed(1)})`}
                  opacity={submergedOpacity}
                >
                  <CharacterBodySvg
                    id={person.profile.id}
                    pose={pose}
                    walkPhase={walkProgress * 38 + idx * 1.3}
                  />
                </g>
              );
            })}

            {/* NON-GRAPHIC WATER SPLASH AT RIVER SURFACE DURING BREAKING */}
            {isBreaking && breakProgress > 0.42 && (
              <g transform={`translate(600, ${RIVER_SURFACE_Y})`}>
                {(() => {
                  const s = Math.min(1, (breakProgress - 0.42) / 0.58);
                  const opacity = Math.max(0, 1 - s * 0.65);
                  return (
                    <g opacity={opacity} fill="none" stroke="#36647D" strokeLinecap="round">
                      {/* Expanding water ripples */}
                      <ellipse cx={0} cy={6} rx={22 + s * 65} ry={6 + s * 14} strokeWidth={2.2} />
                      <ellipse cx={0} cy={8} rx={12 + s * 42} ry={4 + s * 9} strokeWidth={1.6} />
                      {/* Arcing ink water splashes */}
                      <path
                        d={`M-12 2 Q${(-25 - s * 35).toFixed(1)} ${(-40 * Math.sin(s * Math.PI)).toFixed(1)} ${(-38 - s * 50).toFixed(1)} 4`}
                        strokeWidth={2.3}
                      />
                      <path
                        d={`M12 2 Q${(25 + s * 35).toFixed(1)} ${(-44 * Math.sin(s * Math.PI)).toFixed(1)} ${(38 + s * 52).toFixed(1)} 4`}
                        strokeWidth={2.3}
                      />
                      <path
                        d={`M0 0 Q-8 ${(-54 * Math.sin(s * Math.PI)).toFixed(1)} -18 3`}
                        strokeWidth={2}
                      />
                      <path
                        d={`M4 0 Q14 ${(-50 * Math.sin(s * Math.PI)).toFixed(1)} 24 3`}
                        strokeWidth={2}
                      />
                      {/* Droplets */}
                      <circle cx={-30 - s * 30} cy={-26 * Math.sin(s * Math.PI)} r={2.2} fill="#6F98AD" stroke="none" />
                      <circle cx={28 + s * 32} cy={-30 * Math.sin(s * Math.PI)} r={2.4} fill="#6F98AD" stroke="none" />
                      <circle cx={6} cy={-44 * Math.sin(s * Math.PI)} r={2} fill="#6F98AD" stroke="none" />
                    </g>
                  );
                })()}
              </g>
            )}
          </g>
        )}

        {/* RESCUED SAFE PEOPLE ON RIGHT CLIFF */}
        <g>
          {safePeople.map((person, idx) => {
            const slot = safeSlots[idx] || { x: 860 + idx * 30, y: 286 };
            const showLatestQuote = idx === safePeople.length - 1 && crossingPhase === 'idle';
            const shortBadge =
              person.profile.id === 'lily'
                ? 'Woof! Bless you!'
                : person.profile.category === 'elderly'
                ? 'God bless you!'
                : 'Thanks my friend!';

            return (
              <g
                key={`safe-${person.profile.id}`}
                transform={`translate(${slot.x}, ${slot.y})`}
                onClick={() => onHearSafeWish?.(person)}
                style={{ cursor: onHearSafeWish ? 'pointer' : 'default' }}
              >
                <CharacterBodySvg
                  id={person.profile.id}
                  pose="celebrating"
                  walkPhase={idx * 1.1}
                  facingLeft={true}
                />
                {showLatestQuote && (
                  <g transform="translate(-14, -96)">
                    <rect
                      x={-56}
                      y={-18}
                      width={112}
                      height={22}
                      rx={6}
                      fill="#EEF7F0"
                      stroke="#1D6B3A"
                      strokeWidth={1.5}
                    />
                    <text
                      x={0}
                      y={-3}
                      textAnchor="middle"
                      className="font-hand"
                      fontSize={12.5}
                      fontWeight={700}
                      fill="#1D6B3A"
                    >
                      {shortBadge}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
};
