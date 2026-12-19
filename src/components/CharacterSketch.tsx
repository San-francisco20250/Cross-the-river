import React from 'react';
import { CharacterId } from '../types/game';

export type CharacterPose = 'idle' | 'walking' | 'worried' | 'falling' | 'celebrating';

interface CharacterArtProps {
  id: CharacterId;
  pose?: CharacterPose;
  walkPhase?: number; // 0..2*PI for animated walking stride
  selected?: boolean;
  facingLeft?: boolean;
}

const INK = '#1F2429';
const SKIN = '#FAF5EC';
const SKIN_SHADE = '#E9E0D1';

// Core SVG vector body drawn in normalized coordinate box:
// Origin (0, 0) is bottom-center between feet; height ~86 units upward (-86 to 0).
export const CharacterBodySvg: React.FC<CharacterArtProps> = ({
  id,
  pose = 'idle',
  walkPhase = 0,
  selected = false,
  facingLeft = false,
}) => {
  const isWalking = pose === 'walking';
  const isCelebrating = pose === 'celebrating';
  const isFalling = pose === 'falling';
  const isWorried = pose === 'worried';

  const stride = isWalking ? Math.sin(walkPhase) * 7 : 0;
  const bodyBob = isWalking ? Math.abs(Math.cos(walkPhase)) * -2.2 : isCelebrating ? Math.sin(walkPhase) * -1.8 : 0;

  // Height & proportion adjustments per character
  const scaleMap: Record<CharacterId, { sx: number; sy: number }> = {
    milo: { sx: 0.86, sy: 0.74 },
    lily: { sx: 0.88, sy: 0.81 },
    noah: { sx: 0.92, sy: 0.87 },
    maya: { sx: 0.92, sy: 0.93 },
    asha: { sx: 0.96, sy: 0.97 },
    priya: { sx: 0.95, sy: 0.96 },
    elena: { sx: 0.95, sy: 0.91 },
    rohan: { sx: 1.02, sy: 1.03 },
    arthur: { sx: 0.98, sy: 0.97 },
    vikram: { sx: 1.12, sy: 1.06 },
  };

  const { sx, sy } = scaleMap[id];
  const flipX = facingLeft ? -1 : 1;

  // Clothing palette (restrained graphite + subtle natural wash)
  const clothes: Record<CharacterId, { top: string; bottom: string; hair: string; extra: string }> = {
    milo: { top: '#DFE6EC', bottom: '#8E99A2', hair: '#2C3035', extra: '#5B768C' },
    lily: { top: '#F3EAE4', bottom: '#C9B1A8', hair: '#312A27', extra: '#9C5A52' },
    noah: { top: '#D8DED4', bottom: '#7C857A', hair: '#2A2D32', extra: '#5B6E58' },
    maya: { top: '#EAE0D6', bottom: '#8A7B70', hair: '#2A2624', extra: '#7C5D46' },
    asha: { top: '#E8DDD6', bottom: '#D3BEB4', hair: '#22252A', extra: '#945247' },
    priya: { top: '#DCE3E8', bottom: '#798591', hair: '#24272C', extra: '#4F6A80' },
    elena: { top: '#E7E3DC', bottom: '#CFC7BA', hair: '#C8C5BE', extra: '#7C7365' },
    rohan: { top: '#E6E9EC', bottom: '#7A8087', hair: '#23262B', extra: '#4D5C6B' },
    arthur: { top: '#E5DFD5', bottom: '#8C8478', hair: '#D2CFC7', extra: '#6E5A44' },
    vikram: { top: '#DEE2DC', bottom: '#6B7268', hair: '#25282C', extra: '#555E50' },
  };

  const pal = clothes[id];
  const isSaree = id === 'asha' || id === 'elena';
  const isDress = id === 'lily';
  const isSkirt = id === 'maya';
  const isShorts = id === 'milo';
  const hasBackpack = id === 'milo' || id === 'noah' || id === 'maya';
  const hasCane = id === 'arthur';
  const hasGlasses = id === 'elena' || id === 'arthur';

  return (
    <g transform={`scale(${sx * flipX}, ${sy}) translate(0, ${bodyBob.toFixed(2)})`}>
      {/* Subtle selection highlight halo under feet */}
      {selected && (
        <ellipse
          cx={0}
          cy={1}
          rx={18}
          ry={4.5}
          fill="#235B8C"
          fillOpacity={0.22}
          stroke="#235B8C"
          strokeWidth={1.3}
          strokeDasharray="3 2"
        />
      )}

      {/* Ground shadow */}
      {!isFalling && (
        <ellipse cx={0} cy={1} rx={12} ry={3} fill={INK} fillOpacity={0.14} />
      )}

      {/* Backpack behind torso */}
      {hasBackpack && (
        <g transform="translate(-10, -47)">
          <rect
            x={-5}
            y={0}
            width={9}
            height={17}
            rx={3.5}
            fill={pal.extra}
            fillOpacity={0.55}
            stroke={INK}
            strokeWidth={1.6}
          />
          <path d="M-4 5 L3 5" stroke={INK} strokeWidth={1.1} />
        </g>
      )}

      {/* LEGS / LOWER GARMENT */}
      {isSaree ? (
        <g>
          {/* Draped saree skirt + feet */}
          <path
            d={`M-9 -29 L9 -29 L11 ${isWalking ? -3 + stride * 0.25 : -2} L-10 ${isWalking ? -2 - stride * 0.25 : -2} Z`}
            fill={pal.bottom}
            stroke={INK}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
          {/* Saree pleats */}
          <path d="M-3 -28 L-4 -3 M1 -28 L1 -3 M5 -28 L6 -3" stroke={INK} strokeWidth={1} strokeOpacity={0.55} />
          {/* Decorative hem */}
          <path d="M-10 -5.5 L10.5 -5.5" stroke={pal.extra} strokeWidth={1.8} />
          {/* Feet */}
          <ellipse cx={-4.5 - stride * 0.35} cy={-1} rx={4} ry={2.2} fill="#5C5248" stroke={INK} strokeWidth={1.3} />
          <ellipse cx={4.5 + stride * 0.35} cy={-1} rx={4} ry={2.2} fill="#5C5248" stroke={INK} strokeWidth={1.3} />
        </g>
      ) : (
        <g>
          {/* Back leg */}
          <g transform={`translate(${(-4 - stride * 0.65).toFixed(2)}, 0)`}>
            <path
              d="M-3 -28 L-3 -4 L3 -4 L2.5 -28 Z"
              fill={isShorts || isDress || isSkirt ? SKIN_SHADE : pal.bottom}
              stroke={INK}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
            {isShorts && (
              <path d="M-3.5 -28 L3 -28 L3.2 -17 L-3.5 -17 Z" fill={pal.bottom} stroke={INK} strokeWidth={1.5} />
            )}
            <ellipse cx={1} cy={-2} rx={4.5} ry={2.4} fill="#3E4348" stroke={INK} strokeWidth={1.4} />
          </g>

          {/* Front leg */}
          <g transform={`translate(${(4 + stride * 0.65).toFixed(2)}, 0)`}>
            <path
              d="M-2.5 -28 L-3 -4 L3 -4 L3 -28 Z"
              fill={isShorts || isDress || isSkirt ? SKIN : pal.bottom}
              stroke={INK}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
            {isShorts && (
              <path d="M-3 -28 L3.5 -28 L3.5 -17 L-3.2 -17 Z" fill={pal.bottom} stroke={INK} strokeWidth={1.5} />
            )}
            <ellipse cx={1.5} cy={-2} rx={4.5} ry={2.4} fill="#3E4348" stroke={INK} strokeWidth={1.4} />
          </g>

          {/* Dress or skirt flare */}
          {(isDress || isSkirt) && (
            <path
              d="M-8.5 -32 L8.5 -32 L12 -14 L-12 -14 Z"
              fill={isDress ? pal.bottom : pal.bottom}
              stroke={INK}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
          )}
        </g>
      )}

      {/* BACK ARM */}
      <g
        transform={
          isCelebrating
            ? 'translate(-9, -49) rotate(-135)'
            : isFalling
            ? 'translate(-9, -49) rotate(-120)'
            : `translate(-9, -49) rotate(${(stride * 2.8).toFixed(1)})`
        }
      >
        <path
          d="M-2 0 L-4 17 C-4 19 -1 20 0.5 18 L2.5 2 Z"
          fill={id === 'vikram' ? SKIN_SHADE : pal.top}
          stroke={INK}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <circle cx={-1.5} cy={18.5} r={2.3} fill={SKIN} stroke={INK} strokeWidth={1.3} />
      </g>

      {/* TORSO */}
      <path
        d="M-9.5 -52 C-10 -45 -9.5 -35 -8.5 -28 L8.5 -28 C9.5 -35 10 -45 9.5 -52 C5 -54 -5 -54 -9.5 -52 Z"
        fill={pal.top}
        stroke={INK}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />

      {/* Torso character details */}
      {isSaree && (
        <>
          <path
            d="M-9 -51 C-3 -42 3 -36 9 -29 L9 -35 C4 -41 -1 -46 -4 -52 Z"
            fill={pal.extra}
            fillOpacity={0.35}
            stroke={INK}
            strokeWidth={1.3}
          />
          {id === 'elena' && (
            <path d="M-9 -51 Q0 -45 9 -51" fill="none" stroke={INK} strokeWidth={1.2} strokeDasharray="2 2" />
          )}
        </>
      )}
      {id === 'noah' && (
        <>
          <path d="M-5 -40 L5 -40 L6 -31 L-6 -31 Z" fill={pal.extra} fillOpacity={0.25} stroke={INK} strokeWidth={1.1} />
          <path d="M-2 -52 L-2 -45 M2 -52 L2 -45" stroke={INK} strokeWidth={1.1} />
        </>
      )}
      {id === 'rohan' && (
        <>
          <path d="M0 -52 L0 -29" stroke={INK} strokeWidth={1.1} strokeOpacity={0.7} />
          <path d="M-4 -52 L0 -47 L4 -52" fill="none" stroke={INK} strokeWidth={1.3} />
        </>
      )}
      {id === 'arthur' && (
        <>
          {/* Sweater vest */}
          <path
            d="M-8.5 -52 L-4 -52 L0 -44 L4 -52 L8.5 -52 L8 -29 L-8 -29 Z"
            fill={pal.extra}
            fillOpacity={0.38}
            stroke={INK}
            strokeWidth={1.3}
          />
        </>
      )}
      {id === 'vikram' && (
        <>
          <path d="M-4 -52 L0 -46 L4 -52" fill="none" stroke={INK} strokeWidth={1.3} />
          <path d="M-8.5 -29 L8.5 -29" stroke={INK} strokeWidth={2.2} />
        </>
      )}
      {id === 'lily' && (
        <path d="M-5 -52 L-5 -32 M5 -52 L5 -32" stroke={INK} strokeWidth={1.4} />
      )}

      {/* FRONT ARM (+ Walking Cane for Arthur) */}
      <g
        transform={
          isCelebrating
            ? 'translate(9, -49) rotate(-145)'
            : isFalling
            ? 'translate(9, -49) rotate(130)'
            : `translate(9, -49) rotate(${(-stride * 2.5).toFixed(1)})`
        }
      >
        <path
          d="M-2 1 L0 18 C1 20 4 19 4 17 L2.5 0 Z"
          fill={id === 'vikram' ? SKIN : pal.top}
          stroke={INK}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <circle cx={2} cy={18.5} r={2.3} fill={SKIN} stroke={INK} strokeWidth={1.3} />
        {hasCane && !isFalling && !isCelebrating && (
          <g transform="translate(3, 18)">
            <path
              d="M-2 0 C-2 -3 3 -3 3 0 L3 30"
              fill="none"
              stroke="#5A3E24"
              strokeWidth={2.4}
              strokeLinecap="round"
            />
            <path d="M2.2 0 L2.2 30" stroke={INK} strokeWidth={0.9} />
          </g>
        )}
      </g>

      {/* NECK */}
      <rect x={-3} y={-57} width={6} height={6} fill={SKIN_SHADE} stroke={INK} strokeWidth={1.3} />

      {/* HEAD & HAIR */}
      <g transform="translate(0, -68)">
        {/* Long back hair for Maya, Priya, Lily */}
        {id === 'lily' && (
          <path d="M-9 -4 C-14 -1 -15 7 -11 11 C-8 8 -7 3 -8 -2 Z" fill={pal.hair} stroke={INK} strokeWidth={1.5} />
        )}
        {id === 'maya' && (
          <path d="M-8 -1 C-12 5 -12 14 -9 18 C-7 16 -6 10 -6 2 Z" fill={pal.hair} stroke={INK} strokeWidth={1.5} />
        )}
        {id === 'priya' && (
          <path d="M-10 -4 C-13 5 -12 14 -8 17 L8 17 C11 12 11 4 9 -4 Z" fill={pal.hair} stroke={INK} strokeWidth={1.5} />
        )}
        {(id === 'asha' || id === 'elena') && (
          <circle cx={-10} cy={-1} r={4.8} fill={pal.hair} stroke={INK} strokeWidth={1.5} />
        )}

        {/* Face oval */}
        <ellipse cx={0} cy={0} rx={10.2} ry={11.5} fill={SKIN} stroke={INK} strokeWidth={1.7} />

        {/* Subtle cheek pencil shading */}
        <ellipse cx={4.5} cy={3.2} rx={2.2} ry={1.2} fill="#D99B8C" fillOpacity={0.35} />

        {/* Hair top */}
        {id === 'milo' && (
          <path
            d="M-10.5 -2 C-11 -11 -4 -14 2 -13 C7 -14 11 -9 10.5 -2 C6 -6 -5 -6 -10.5 -2 Z"
            fill={pal.hair}
            stroke={INK}
            strokeWidth={1.5}
          />
        )}
        {(id === 'noah' || id === 'rohan' || id === 'vikram') && (
          <path
            d="M-10.5 -2 C-11 -12 -3 -14 3 -13 C9 -12 11 -8 10.2 -2 C6 -7 -4 -7 -10.5 -2 Z"
            fill={pal.hair}
            stroke={INK}
            strokeWidth={1.5}
          />
        )}
        {(id === 'lily' || id === 'maya' || id === 'asha' || id === 'priya' || id === 'elena') && (
          <path
            d="M-10.5 -1 C-10.5 -11 -3 -13.5 1 -13 C7 -13 10.5 -8 10.5 -1 C5 -6 -2 -7 -10.5 -1 Z"
            fill={pal.hair}
            stroke={INK}
            strokeWidth={1.5}
          />
        )}
        {id === 'arthur' && (
          <>
            {/* Side grey tufts */}
            <path d="M-10.5 -2 C-12 -5 -10 -8 -7 -7 M10.5 -2 C12 -5 10 -8 7 -7" fill={pal.hair} stroke={INK} strokeWidth={1.4} />
            {/* Forehead wrinkle lines */}
            <path d="M-4 -7 L4 -7" stroke={INK} strokeWidth={0.8} strokeOpacity={0.45} />
          </>
        )}

        {/* Eyes */}
        {isWorried || isFalling ? (
          <>
            <circle cx={-3.2} cy={-1} r={1.5} fill={INK} />
            <circle cx={4.2} cy={-1} r={1.5} fill={INK} />
            <path d="M-5.5 -4.5 L-1.5 -3.5 M6 -4.5 L2 -3.5" stroke={INK} strokeWidth={1.1} />
          </>
        ) : (
          <>
            <circle cx={-3} cy={-1} r={1.35} fill={INK} />
            <circle cx={4.2} cy={-1} r={1.35} fill={INK} />
            <path d="M-5 -3.8 Q-3 -4.8 -1 -3.8 M2 -3.8 Q4 -4.8 6 -3.8" fill="none" stroke={INK} strokeWidth={1} />
          </>
        )}

        {/* Glasses for Elena & Arthur */}
        {hasGlasses && (
          <g fill="none" stroke={INK} strokeWidth={1.2}>
            <circle cx={-3} cy={-1} r={3.2} />
            <circle cx={4.2} cy={-1} r={3.2} />
            <line x1={0.2} y1={-1} x2={1.0} y2={-1} />
          </g>
        )}

        {/* Bindi for Asha */}
        {id === 'asha' && <circle cx={0.8} cy={-4.2} r={1} fill="#9E1F1B" />}

        {/* Moustache / Beard */}
        {id === 'rohan' && (
          <path d="M-2.2 3.2 Q0.8 1.8 3.8 3.2" fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
        )}
        {id === 'vikram' && (
          <path
            d="M-7.5 2 C-7 8 -2 11 1 11 C5 11 8 8 8.5 2"
            fill="none"
            stroke={INK}
            strokeWidth={1.8}
            strokeOpacity={0.7}
          />
        )}
        {id === 'arthur' && (
          <path
            d="M-6 2.5 C-5 9 -1 11 1.5 11 C4.5 11 7 8 7.5 2.5 Z"
            fill={pal.hair}
            stroke={INK}
            strokeWidth={1.3}
          />
        )}

        {/* Mouth */}
        {isFalling ? (
          <ellipse cx={1} cy={5.2} rx={2.2} ry={2.8} fill={INK} />
        ) : isWorried ? (
          <path d="M-2 5.5 Q1 3.8 4 5.5" fill="none" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
        ) : isCelebrating ? (
          <path d="M-2.5 4.2 Q1 8 4.5 4.2 Z" fill="#8C3F3B" stroke={INK} strokeWidth={1.2} />
        ) : (
          <path d="M-2 4.8 Q1 6.8 4 4.5" fill="none" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
        )}
      </g>

      {/* Cute little dog companion beside Lily */}
      {id === 'lily' && (
        <g transform={`translate(15, 0) scale(0.95)`}>
          <PuppyBodySvg pose={pose} walkPhase={walkPhase} />
        </g>
      )}
    </g>
  );
};

interface PuppyBodyProps {
  pose: CharacterPose;
  walkPhase: number;
}

const PuppyBodySvg: React.FC<PuppyBodyProps> = ({ pose, walkPhase }) => {
  const isWalking = pose === 'walking';
  const isCelebrating = pose === 'celebrating';
  const isFalling = pose === 'falling';
  const trot = isWalking ? Math.sin(walkPhase * 1.4) * 3.5 : 0;
  const tailWag = isCelebrating ? Math.sin(walkPhase * 3.2) * 18 : 6;
  const hop = isCelebrating ? Math.abs(Math.sin(walkPhase * 1.6)) * -2.8 : 0;

  return (
    <g transform={`translate(0, ${hop.toFixed(2)})`}>
      {!isFalling && <ellipse cx={0} cy={1} rx={9} ry={2.2} fill={INK} fillOpacity={0.14} />}

      {/* Wagging tail */}
      <path
        d="M-8 -11 Q-13 -18 -10 -21"
        fill="none"
        stroke="#7D6249"
        strokeWidth={2.5}
        strokeLinecap="round"
        transform={`rotate(${tailWag.toFixed(1)}, -8, -11)`}
      />

      {/* Back & front legs */}
      <line
        x1={-5}
        y1={-7}
        x2={-6 - trot * 0.5}
        y2={-1}
        stroke={INK}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      <line
        x1={-2}
        y1={-7}
        x2={-2 + trot * 0.5}
        y2={-1}
        stroke={INK}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      <line
        x1={4}
        y1={-7}
        x2={4 - trot * 0.5}
        y2={-1}
        stroke={INK}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      <line
        x1={7}
        y1={-7}
        x2={7 + trot * 0.5}
        y2={-1}
        stroke={INK}
        strokeWidth={2.4}
        strokeLinecap="round"
      />

      {/* Puppy torso */}
      <ellipse cx={1} cy={-10} rx={9} ry={5.6} fill="#E6D8C3" stroke={INK} strokeWidth={1.6} />
      {/* Collar */}
      <path d="M5.5 -14.5 L8.5 -9" stroke="#9E1F1B" strokeWidth={2.2} strokeLinecap="round" />

      {/* Puppy head */}
      <g transform="translate(8.5, -17)">
        <circle cx={0} cy={0} r={5.8} fill="#EFE3D0" stroke={INK} strokeWidth={1.6} />
        {/* Floppy ear */}
        <path
          d="M-3.5 -3.5 C-6.5 -1 -6.5 4.5 -3.5 5.2 C-1.5 4.2 -1.2 -0.5 -3.5 -3.5 Z"
          fill="#B39270"
          stroke={INK}
          strokeWidth={1.4}
        />
        {/* Eye & snout */}
        <circle cx={2.2} cy={-1} r={1.15} fill={INK} />
        <ellipse cx={5.6} cy={0.8} rx={1.7} ry={1.3} fill={INK} />
        <path d="M2.5 2.8 Q4.2 4.2 5.4 2.5" fill="none" stroke={INK} strokeWidth={1.1} strokeLinecap="round" />
      </g>
    </g>
  );
};

interface CharacterPortraitProps {
  id: CharacterId;
  className?: string;
}

export const CharacterPortrait: React.FC<CharacterPortraitProps> = ({ id, className = 'w-14 h-16' }) => {
  if (id === 'lily') {
    return (
      <svg viewBox="-24 -84 58 68" className={className} aria-hidden="true">
        <g transform="translate(-5, 0)">
          <CharacterBodySvg id="lily" pose="idle" />
        </g>
        {/* Puppy peeking happily beside Lily in the portrait card */}
        <g transform="translate(14, -22) scale(1.25)">
          <PuppyBodySvg pose="celebrating" walkPhase={0.8} />
        </g>
      </svg>
    );
  }
  // Crop around upper torso + head for clean portrait card framing
  return (
    <svg viewBox="-22 -84 44 52" className={className} aria-hidden="true">
      <CharacterBodySvg id={id} pose="idle" />
    </svg>
  );
};
