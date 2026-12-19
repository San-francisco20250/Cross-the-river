import React, { useState } from 'react';
import { Award, Check, ChevronRight, RotateCcw, Share2, Trophy, Volume2, X } from 'lucide-react';
import {
  CharacterId,
  GamePerson,
  LevelBestRecord,
  LevelConfig,
  RoundOutcome,
  SpeechWishLine,
} from '../types/game';
import { CharacterPortrait } from './CharacterSketch';

interface RoundModalProps {
  outcome: RoundOutcome;
  remainingWaitingCount: number;
  crossingsLeft: number;
  isSpeaking: boolean;
  speechError: string | null;
  onReplayWishes: (lines: SpeechWishLine[]) => void;
  onContinue: () => void;
}

export const RoundResultModal: React.FC<RoundModalProps> = ({
  outcome,
  remainingWaitingCount,
  crossingsLeft,
  isSpeaking,
  speechError,
  onReplayWishes,
  onContinue,
}) => {
  const isFinalStep = remainingWaitingCount === 0 || crossingsLeft === 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2429]/55 p-3 sm:p-4 backdrop-blur-[2px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="round-modal-title"
    >
      <div className="parchment-panel w-full max-w-md rounded-2xl p-5 sm:p-6 text-center relative my-auto">
        <div
          className={`inline-block rounded-lg px-3 py-1 text-xs font-bold uppercase tracking-wider mb-2.5 border ${
            outcome.success
              ? 'bg-[#E3F1E7] text-[#1D6B3A] border-[#1D6B3A]/40'
              : 'bg-[#F8E4E2] text-[#9E1F1B] border-[#9E1F1B]/40'
          }`}
        >
          {outcome.success ? 'Safe Crossing' : 'Bridge Overload'}
        </div>

        <h2
          id="round-modal-title"
          className={`font-hand text-3xl sm:text-4xl font-bold leading-tight mb-1.5 ${
            outcome.success ? 'text-[#1D6B3A]' : 'text-[#9E1F1B]'
          }`}
        >
          {outcome.headline}
        </h2>

        {outcome.specialBadge && (
          <p className="font-hand text-lg sm:text-xl font-bold text-[#9A5B13] mb-1.5">
            {outcome.specialBadge}
          </p>
        )}

        <p className="text-sm sm:text-base text-[#2D333B] leading-relaxed mb-3.5">
          {outcome.message}
        </p>

        {/* Mini portraits of characters from this crossing */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-3.5 py-2 px-3 rounded-xl bg-[#EFE8D8] border border-[#2a2d32]/15">
          {outcome.peopleIds.map((id: CharacterId) => (
            <div key={id} className="flex flex-col items-center">
              <CharacterPortrait
                id={id}
                className={`w-10 h-11 ${!outcome.success ? 'grayscale opacity-65' : ''}`}
              />
            </div>
          ))}
        </div>

        {/* Heartfelt wishes from the rescued travelers + Gemini multi-voice replay */}
        {outcome.success && outcome.speechLines && outcome.speechLines.length > 0 && (
          <div className="mb-4 rounded-xl border border-[#1D6B3A]/30 bg-[#EEF7F0] p-3 text-left space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-hand text-base font-bold text-[#1D6B3A]">
                Wishes from the safe side:
              </span>
              <button
                type="button"
                onClick={() => onReplayWishes(outcome.speechLines!)}
                disabled={isSpeaking}
                className="inline-flex items-center gap-1 rounded-lg border border-[#1D6B3A]/40 bg-white px-2.5 py-1 text-xs font-bold text-[#1D6B3A] hover:bg-[#E3F1E7] disabled:opacity-60 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isSpeaking ? 'Speaking...' : 'Hear Wishes'}</span>
              </button>
            </div>
            <div className="space-y-1">
              {outcome.speechLines.map((line, i) => (
                <p key={i} className="text-xs sm:text-sm text-[#1F2429] leading-snug">
                  <span className="font-bold text-[#1D6B3A]">{line.speaker}:</span> &ldquo;{line.text}&rdquo;
                </p>
              ))}
            </div>
            {speechError && (
              <p className="text-[11px] font-medium text-[#9E1F1B]">
                Voice playback unavailable: {speechError}
              </p>
            )}
          </div>
        )}

        <div className="text-xs font-mono-num text-[#4A525C] mb-4 flex items-center justify-center gap-4">
          <span>Load: {outcome.totalWeight} kg</span>
          <span>·</span>
          <span>Bridge Limit: {outcome.trueCapacity} kg</span>
        </div>

        <button
          type="button"
          onClick={onContinue}
          className="wood-button w-full min-h-[46px] rounded-xl px-5 py-2.5 font-hand text-2xl font-bold text-[#1F2429] flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#235B8C]"
        >
          <span>{isFinalStep ? 'View Final Summary' : 'Continue Rescue'}</span>
          <ChevronRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

interface FinalModalProps {
  level: LevelConfig;
  people: GamePerson[];
  savedCount: number;
  lostCount: number;
  strandedCount: number;
  successfulCrossings: number;
  failedCrossings: number;
  bestSaved: number;
  hasNextLevel: boolean;
  onReplay: () => void;
  onNextLevel: () => void;
}

export const FinalSummaryModal: React.FC<FinalModalProps> = ({
  level,
  people,
  savedCount,
  lostCount,
  strandedCount,
  successfulCrossings,
  failedCrossings,
  bestSaved,
  hasNextLevel,
  onReplay,
  onNextLevel,
}) => {
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const isPerfectVictory = savedCount === 10;

  const handleShare = async () => {
    const text = isPerfectVictory
      ? `I saved ALL 10 LIVES in Save 10 Lives (Level ${level.id}: ${level.name}) in ${successfulCrossings} crossings!`
      : `I saved ${savedCount}/10 lives in Save 10 Lives (Level ${level.id}: ${level.name}). Can you save all 10?`;

    if (navigator.share) {
      try {
        await navigator.share({ title: 'Save 10 Lives', text });
        setShareFeedback('Shared!');
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      setShareFeedback('Result copied!');
      setTimeout(() => setShareFeedback(null), 2500);
    } catch {
      setShareFeedback(text);
    }
  };

  const confettiPieces = isPerfectVictory
    ? Array.from({ length: 22 }).map((_, i) => ({
        left: `${(i * 4.7) % 96}%`,
        delay: `${(i * 0.14) % 1.8}s`,
        duration: `${2.2 + (i % 4) * 0.4}s`,
        color: ['#1D6B3A', '#D9953E', '#235B8C', '#9E1F1B'][i % 4],
      }))
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2429]/60 p-4 backdrop-blur-[2px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="final-modal-title"
    >
      <div className="parchment-panel w-full max-w-xl rounded-2xl p-6 sm:p-7 text-center relative overflow-hidden my-auto">
        {/* Confetti overlay for all 10 saved */}
        {isPerfectVictory && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {confettiPieces.map((piece, idx) => (
              <span
                key={idx}
                className="absolute top-0 w-2.5 h-2.5 rounded-sm"
                style={{
                  left: piece.left,
                  backgroundColor: piece.color,
                  animation: `confettiDrift ${piece.duration} linear ${piece.delay} infinite`,
                }}
              />
            ))}
          </div>
        )}

        <div className="relative z-10">
          <div className="mx-auto mb-3 w-12 h-12 rounded-full border-2 border-[#2a2d32] bg-[#FAF6ED] flex items-center justify-center">
            {isPerfectVictory ? (
              <Trophy className="w-6 h-6 text-[#C87F29]" aria-hidden="true" />
            ) : (
              <Award className="w-6 h-6 text-[#235B8C]" aria-hidden="true" />
            )}
          </div>

          <h2
            id="final-modal-title"
            className={`font-hand text-3xl sm:text-4xl font-bold leading-tight mb-2 ${
              isPerfectVictory ? 'text-[#1D6B3A]' : 'text-[#1F2429]'
            }`}
          >
            {isPerfectVictory
              ? 'AMAZING! YOU SAVED ALL 10 LIVES!'
              : `YOU SAVED ${savedCount} ${savedCount === 1 ? 'LIFE' : 'LIVES'}!`}
          </h2>

          <p className="text-sm sm:text-base text-[#2D333B] max-w-md mx-auto mb-4">
            {isPerfectVictory
              ? 'Everyone reached safety. You made the right predictions and saved the entire group.'
              : `${savedCount} ${savedCount === 1 ? 'person' : 'people'} reached safety. ${
                  lostCount > 0 ? `${lostCount} ${lostCount === 1 ? 'person was' : 'people were'} lost in the river. ` : ''
                }${
                  strandedCount > 0
                    ? `${strandedCount} ${strandedCount === 1 ? 'person' : 'people'} ran out of crossings before nightfall. `
                    : ''
                }Can you do better next time?`}
          </p>

          {/* All 10 group portrait row showing who made it */}
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 bg-[#EFE8D8] border border-[#2a2d32]/20 rounded-xl p-2.5 mb-4">
            {people.map((person) => {
              const isSafe = person.status === 'safe';
              return (
                <div key={person.profile.id} className="flex flex-col items-center">
                  <CharacterPortrait
                    id={person.profile.id}
                    className={`w-9 h-10 ${!isSafe ? 'grayscale opacity-45' : ''}`}
                  />
                  <span
                    className={`text-[10px] font-bold ${
                      isSafe ? 'text-[#1D6B3A]' : 'text-[#6C6862]'
                    }`}
                  >
                    {isSafe ? 'Safe' : person.status === 'lost' ? 'Lost' : 'Left'}
                  </span>
                </div>
              );
            })}
          </div>

          {!isPerfectVictory && (
            <p className="font-hand text-xl font-bold text-[#9E1F1B] mb-4">
              PLAY AGAIN AND SAVE ALL 10 LIVES!
            </p>
          )}

          {/* Stats summary */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center mb-5">
            <div className="rounded-lg bg-[#FFFDF8] border border-[#2a2d32]/20 p-2">
              <div className="text-[11px] text-[#58616B]">Saved</div>
              <div className="font-mono-num text-lg font-bold text-[#1D6B3A]">{savedCount}/10</div>
            </div>
            <div className="rounded-lg bg-[#FFFDF8] border border-[#2a2d32]/20 p-2">
              <div className="text-[11px] text-[#58616B]">Lost</div>
              <div className="font-mono-num text-lg font-bold text-[#9E1F1B]">
                {lostCount + strandedCount}
              </div>
            </div>
            <div className="rounded-lg bg-[#FFFDF8] border border-[#2a2d32]/20 p-2">
              <div className="text-[11px] text-[#58616B]">Safe Trips</div>
              <div className="font-mono-num text-lg font-bold text-[#1F2429]">{successfulCrossings}</div>
            </div>
            <div className="rounded-lg bg-[#FFFDF8] border border-[#2a2d32]/20 p-2">
              <div className="text-[11px] text-[#58616B]">Collapsed</div>
              <div className="font-mono-num text-lg font-bold text-[#1F2429]">{failedCrossings}</div>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-lg bg-[#FFFDF8] border border-[#2a2d32]/20 p-2">
              <div className="text-[11px] text-[#58616B]">Best (Lv.{level.id})</div>
              <div className="font-mono-num text-lg font-bold text-[#235B8C]">{bestSaved}/10</div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
            <button
              type="button"
              onClick={onReplay}
              className="flex-1 min-h-[46px] rounded-xl border-2 border-[#2a2d32] bg-[#FAF6ED] hover:bg-[#EFE7D6] px-4 py-2 font-hand text-xl font-bold text-[#1F2429] flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#235B8C]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Play Again</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="flex-1 min-h-[46px] rounded-xl border-2 border-[#2a2d32] bg-[#FAF6ED] hover:bg-[#EFE7D6] px-4 py-2 font-hand text-xl font-bold text-[#235B8C] flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#235B8C]"
            >
              {shareFeedback ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>{shareFeedback}</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" aria-hidden="true" />
                  <span>Share Result</span>
                </>
              )}
            </button>

            {hasNextLevel && (
              <button
                type="button"
                onClick={onNextLevel}
                className="wood-button flex-1 min-h-[46px] rounded-xl px-5 py-2 font-hand text-xl font-bold text-[#1F2429] flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#235B8C]"
              >
                <span>Next Level</span>
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface LevelSelectModalProps {
  levels: LevelConfig[];
  currentLevelId: number;
  records: Record<number, LevelBestRecord>;
  onSelectLevel: (id: number) => void;
  onClose: () => void;
}

export const LevelSelectModal: React.FC<LevelSelectModalProps> = ({
  levels,
  currentLevelId,
  records,
  onSelectLevel,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2429]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="level-modal-title"
    >
      <div className="parchment-panel w-full max-w-lg rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 id="level-modal-title" className="font-hand text-3xl font-bold text-[#1F2429]">
            Choose a Crossing Level
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close level selector"
            className="w-10 h-10 rounded-lg border-2 border-[#2a2d32] bg-[#FAF6ED] hover:bg-[#EFE7D6] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2.5 max-h-[65vh] overflow-y-auto pr-1">
          {levels.map((lvl) => {
            const rec = records[lvl.id];
            const isCurrent = lvl.id === currentLevelId;
            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => {
                  onSelectLevel(lvl.id);
                  onClose();
                }}
                className={`w-full text-left rounded-xl border-2 p-3.5 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  isCurrent
                    ? 'bg-[#E3EEF7] border-[#235B8C]'
                    : 'bg-[#FFFDF8] border-[#2a2d32]/70 hover:border-[#235B8C]'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-hand text-xl font-bold text-[#1F2429]">
                      Level {lvl.id}: {lvl.name}
                    </span>
                    <span className="text-xs font-bold text-[#235B8C]">
                      · {lvl.difficultyLabel}
                    </span>
                  </div>
                  <p className="text-xs text-[#4A525C] mt-0.5">{lvl.subtitle}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono-num text-sm font-bold text-[#1D6B3A]">
                    {rec ? `${rec.bestSaved}/10` : '0/10'}
                  </div>
                  <div className="text-[10px] text-[#58616B]">Best Saved</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
