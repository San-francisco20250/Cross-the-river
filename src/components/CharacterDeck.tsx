import React from 'react';
import { ArrowRight, Check, Lightbulb, RotateCcw } from 'lucide-react';
import { CharacterId, CrossingPhase, GamePerson, LevelConfig, RoundSpec } from '../types/game';
import { CharacterPortrait } from './CharacterSketch';

interface CharacterDeckProps {
  level: LevelConfig;
  round: RoundSpec;
  people: GamePerson[];
  selectedIds: CharacterId[];
  crossingPhase: CrossingPhase;
  crossingsLeft: number;
  onToggleSelect: (id: CharacterId) => void;
  onResetSelection: () => void;
  onSendThem: () => void;
}

export const CharacterDeck: React.FC<CharacterDeckProps> = ({
  level,
  round,
  people,
  selectedIds,
  crossingPhase,
  crossingsLeft,
  onToggleSelect,
  onResetSelection,
  onSendThem,
}) => {
  const isIdle = crossingPhase === 'idle';

  const selectedPeople = people.filter((p) => selectedIds.includes(p.profile.id));
  const totalWeight = selectedPeople.reduce((sum, p) => sum + p.weight, 0);
  const remainingRef = round.displayedCapacity - totalWeight;

  const waitingPeople = people.filter((p) => p.status === 'waiting');
  const waitingTotalWeight = waitingPeople.reduce((sum, p) => sum + p.weight, 0);

  let remainingLabel = `${remainingRef} kg`;
  let remainingStatus = 'Safe';
  let remainingColorClass = 'text-[#1D6B3A]';

  if (round.isApproximate) {
    if (remainingRef >= 8) {
      remainingLabel = `~+${remainingRef} kg`;
      remainingStatus = 'Likely safe';
      remainingColorClass = 'text-[#1D6B3A]';
    } else if (remainingRef >= 0) {
      remainingLabel = `~+${remainingRef} kg`;
      remainingStatus = 'Tight margin';
      remainingColorClass = 'text-[#9A5B13]';
    } else {
      remainingLabel = `~${remainingRef} kg`;
      remainingStatus = 'Risky load';
      remainingColorClass = 'text-[#9E1F1B]';
    }
  } else {
    if (remainingRef < 0) {
      remainingLabel = `${Math.abs(remainingRef)} kg over`;
      remainingStatus = 'Overload';
      remainingColorClass = 'text-[#9E1F1B]';
    } else if (remainingRef === 0 && selectedPeople.length > 0) {
      remainingLabel = '0 kg';
      remainingStatus = 'Exact limit';
      remainingColorClass = 'text-[#9A5B13]';
    } else {
      remainingLabel = `${remainingRef} kg`;
      remainingStatus = 'Within limit';
      remainingColorClass = 'text-[#1D6B3A]';
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[210px_1fr_235px] gap-2.5 sm:gap-3 items-stretch">
      {/* TIP NOTE: Bottom on mobile portrait, Left on desktop */}
      <aside className="order-3 lg:order-1 parchment-panel rounded-lg p-2.5 sm:p-3 relative flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-1.5 mb-0.5 sm:mb-1">
            <Lightbulb className="w-4 h-4 text-[#B77B19] shrink-0" aria-hidden="true" />
            <span className="font-hand text-lg sm:text-xl font-bold text-[#9E1F1B] leading-none underline decoration-[#9E1F1B]/50 underline-offset-4">
              Tip:
            </span>
          </div>
          <p className="text-xs sm:text-[13px] leading-snug text-[#2D333B] font-medium">
            {level.tipText}
          </p>
        </div>
        <div className="mt-1.5 pt-1.5 border-t border-[#2a2d32]/15 flex items-center justify-between text-[11px] font-semibold text-[#4A525C] font-mono-num">
          <span>Waiting: {waitingPeople.length}</span>
          <span>Total Left: {waitingTotalWeight} kg</span>
        </div>
      </aside>

      {/* CHARACTER SELECTION TRAY: 5x2 grid on mobile portrait, 10-card row on desktop */}
      <section className="order-1 lg:order-2 parchment-panel rounded-xl px-2 sm:px-3 pt-3.5 sm:pt-4 pb-2.5 sm:pb-3 relative flex flex-col justify-center mt-2 lg:mt-0">
        <div className="mx-auto -mt-6 sm:-mt-7 mb-2 wood-sign rounded-md px-3 sm:px-4 py-0.5 text-center shadow-sm">
          <h2 className="font-hand text-sm sm:text-lg font-bold text-[#1F2429] whitespace-nowrap">
            Select the right people to cross:
          </h2>
        </div>

        <div
          className="grid grid-cols-5 lg:grid-cols-10 gap-1.5 sm:gap-2"
          role="group"
          aria-label="Selectable travelers"
        >
          {people.map((person) => {
            const isSelected = selectedIds.includes(person.profile.id);
            const isSafe = person.status === 'safe';
            const isLost = person.status === 'lost';
            const isDisabled = !isIdle || isSafe || isLost;

            return (
              <button
                key={person.profile.id}
                type="button"
                disabled={isDisabled}
                onClick={() => onToggleSelect(person.profile.id)}
                aria-pressed={isSelected}
                aria-label={`${person.profile.name}, ${person.profile.role}, ${person.weight} kg${
                  isSafe ? ', Safe' : isLost ? ', Lost' : isSelected ? ', Selected' : ''
                }`}
                className={`group relative flex flex-col items-center justify-between rounded-lg border-2 px-1 py-1 sm:px-1.5 sm:py-1.5 min-h-[92px] sm:min-h-[116px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#235B8C] ${
                  isSafe
                    ? 'bg-[#E5EFE7]/85 border-[#2C6B43]/50 opacity-80 cursor-default'
                    : isLost
                    ? 'bg-[#E2DDD4]/75 border-[#6C6862]/45 opacity-60 cursor-not-allowed'
                    : isSelected
                    ? 'bg-[#DFECF7] border-[#235B8C] -translate-y-0.5 shadow-[0_3px_0_rgba(35,91,140,0.28)] cursor-pointer'
                    : 'bg-[#FFFDF8] border-[#2B2F36]/75 hover:border-[#235B8C] hover:-translate-y-0.5 shadow-[0_2px_0_rgba(31,36,41,0.14)] cursor-pointer'
                }`}
              >
                {isSelected && (
                  <span className="absolute top-0.5 right-0.5 sm:top-1 sm:right-1 w-4 h-4 rounded-full bg-[#235B8C] text-white flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" aria-hidden="true" />
                  </span>
                )}

                <div className="w-10 h-11 sm:w-12 sm:h-14 flex items-center justify-center overflow-hidden">
                  <CharacterPortrait
                    id={person.profile.id}
                    className={`w-10 h-11 sm:w-12 sm:h-14 ${isLost ? 'grayscale opacity-70' : ''}`}
                  />
                </div>

                <div className="w-full text-center leading-tight">
                  <div className="font-hand text-[12px] sm:text-[13px] font-bold text-[#1F2429] truncate">
                    {person.profile.name}
                  </div>
                  <div className="text-[9px] sm:text-[10px] text-[#58616B] truncate">
                    {person.profile.id === 'arthur'
                      ? 'Cane'
                      : person.profile.id === 'lily'
                      ? 'Girl+Dog'
                      : person.profile.role.split(' ')[0]}
                  </div>
                </div>

                <div
                  className={`mt-0.5 sm:mt-1 w-full rounded px-0.5 sm:px-1 py-0.5 text-center font-mono-num text-[11px] sm:text-xs font-bold border ${
                    isSafe
                      ? 'bg-[#1D6B3A] text-white border-[#1D6B3A]'
                      : isLost
                      ? 'bg-[#68635B] text-white border-[#68635B]'
                      : isSelected
                      ? 'bg-[#235B8C] text-white border-[#235B8C]'
                      : 'bg-[#F3EDE0] text-[#1F2429] border-[#2B2F36]/30'
                  }`}
                >
                  {isSafe ? 'Safe' : isLost ? 'Lost' : `${person.weight} kg`}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* CALCULATION & ACTION PANEL: 2-column compact row on mobile portrait, stacked on desktop */}
      <aside className="order-2 lg:order-3 grid grid-cols-2 lg:grid-cols-1 gap-2 items-stretch">
        <div className="parchment-panel rounded-lg px-2.5 sm:px-3 py-2 text-xs sm:text-sm space-y-1 flex flex-col justify-center">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[#4A525C] font-medium">Selected:</span>
            <span className="font-mono-num font-bold text-[#1F2429]">
              {selectedPeople.length} {selectedPeople.length === 1 ? 'person' : 'people'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1">
            <span className="text-[#4A525C] font-medium">Weight:</span>
            <span className="font-mono-num font-bold text-[#1F2429]">{totalWeight} kg</span>
          </div>
          <div className="flex items-center justify-between gap-1">
            <span className="text-[#4A525C] font-medium">Capacity:</span>
            <span className="font-mono-num font-bold text-[#1F2429]">
              {round.isApproximate ? `~${round.displayedCapacity} kg` : `${round.displayedCapacity} kg`}
            </span>
          </div>
          <div className="pt-1 border-t border-[#2a2d32]/15 flex items-center justify-between gap-1">
            <span className="text-[#4A525C] font-medium">Left:</span>
            <div className={`text-right font-mono-num font-bold leading-tight ${remainingColorClass}`}>
              <div>{remainingLabel}</div>
              <div className="text-[9px] sm:text-[10px] font-ui font-semibold uppercase tracking-wide">
                {remainingStatus}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-1.5">
          <button
            type="button"
            disabled={!isIdle || selectedPeople.length === 0 || crossingsLeft <= 0}
            onClick={onSendThem}
            className="wood-button flex-1 min-h-[48px] rounded-lg px-3 sm:px-4 py-2 flex items-center justify-center gap-1.5 sm:gap-2 font-hand text-xl sm:text-2xl font-bold text-[#1F2429] tracking-wide cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#235B8C]"
          >
            <span>{isIdle ? 'SEND THEM' : 'CROSSING...'}</span>
            <ArrowRight className="w-5 h-5 stroke-[2.6]" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={!isIdle || selectedPeople.length === 0}
            onClick={onResetSelection}
            className="w-full min-h-[42px] rounded-lg border-2 border-[#2a2d32] bg-[#FAF6ED] hover:bg-[#EFE7D6] disabled:opacity-45 disabled:cursor-not-allowed px-3 py-1 flex items-center justify-center gap-1.5 font-hand text-base sm:text-lg font-bold text-[#1F2429] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#235B8C]"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
