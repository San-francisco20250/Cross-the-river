import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Layers, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { BridgeScene } from './components/BridgeScene';
import { CharacterDeck } from './components/CharacterDeck';
import {
  FinalSummaryModal,
  LevelSelectModal,
  RoundResultModal,
} from './components/Modals';
import { CHARACTER_PROFILES, LEVELS, THANK_QUOTES } from './data/levels';
import {
  CharacterId,
  CrossingPhase,
  GamePerson,
  LevelBestRecord,
  LevelConfig,
  RoundOutcome,
  SpeechWishLine,
} from './types/game';
import { soundEngine } from './utils/soundEngine';

const STORAGE_RECORDS_KEY = 'save10lives_records_v1';

function loadBestRecords(): Record<number, LevelBestRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_RECORDS_KEY);
    if (raw) {
      return JSON.parse(raw) as Record<number, LevelBestRecord>;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

function saveBestRecords(records: Record<number, LevelBestRecord>): void {
  try {
    localStorage.setItem(STORAGE_RECORDS_KEY, JSON.stringify(records));
  } catch {
    // ignore
  }
}

function createInitialPeople(level: LevelConfig): GamePerson[] {
  return CHARACTER_PROFILES.map((profile) => {
    const quotes = THANK_QUOTES[profile.id];
    const quote = quotes[level.id % quotes.length];
    return {
      profile,
      weight: level.weights[profile.id],
      status: 'waiting',
      thankQuote: quote,
    };
  });
}

function numberToWord(n: number): string {
  const words = [
    'Zero',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
  ];
  return words[n] ?? String(n);
}

function buildWishLinesForGroup(groupPeople: GamePerson[]): SpeechWishLine[] {
  // Pick up to 2 speakers with varied voices so Gemini 3.8 multi-speaker TTS plays distinct voices!
  const chosen: GamePerson[] = [];
  for (const person of groupPeople) {
    if (chosen.length === 0) {
      chosen.push(person);
    } else if (chosen.length === 1 && person.profile.voice !== chosen[0].profile.voice) {
      chosen.push(person);
      break;
    }
  }
  if (chosen.length < 2 && groupPeople.length >= 2) {
    chosen.push(groupPeople[1]);
  }

  return chosen.map((p) => ({
    speaker: p.profile.name.replace(' & Pup', ''),
    voice: p.profile.voice,
    style: p.profile.voiceStyle,
    text: p.thankQuote,
  }));
}

export default function App() {
  const [levelId, setLevelId] = useState<number>(1);
  const level = useMemo(
    () => LEVELS.find((l) => l.id === levelId) ?? LEVELS[0],
    [levelId]
  );

  const [people, setPeople] = useState<GamePerson[]>(() => createInitialPeople(LEVELS[0]));
  const [selectedIds, setSelectedIds] = useState<CharacterId[]>([]);
  const [crossingIds, setCrossingIds] = useState<CharacterId[]>([]);
  const [roundIndex, setRoundIndex] = useState<number>(0);
  const [crossingsLeft, setCrossingsLeft] = useState<number>(LEVELS[0].maxCrossings);
  const [successfulCrossings, setSuccessfulCrossings] = useState<number>(0);
  const [failedCrossings, setFailedCrossings] = useState<number>(0);

  const [crossingPhase, setCrossingPhase] = useState<CrossingPhase>('idle');
  const [walkProgress, setWalkProgress] = useState<number>(0);
  const [breakProgress, setBreakProgress] = useState<number>(0);
  const [activeLoadRatio, setActiveLoadRatio] = useState<number>(0);
  const [roundOutcome, setRoundOutcome] = useState<RoundOutcome | null>(null);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => soundEngine.isEnabled());
  const [records, setRecords] = useState<Record<number, LevelBestRecord>>(() => loadBestRecords());
  const [showLevelModal, setShowLevelModal] = useState<boolean>(false);

  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const rafRef = useRef<number | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());
  const prefetchedTtsRef = useRef<Promise<string | null> | null>(null);

  const stopWishAudio = useCallback(() => {
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    prefetchedTtsRef.current = null;
    soundEngine.stopVoice();
    setIsSpeaking(false);
  }, []);

  const cancelAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cancelAnimation();
      stopWishAudio();
    };
  }, [cancelAnimation, stopWishAudio]);

  const fetchTtsWav = useCallback(async (lines: SpeechWishLine[], signal?: AbortSignal): Promise<string> => {
    const cacheKey = JSON.stringify(lines.map((l) => [l.speaker, l.voice, l.text]));
    const cached = ttsCacheRef.current.get(cacheKey);
    if (cached) return cached;

    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lines }),
      signal,
    });

    const data = (await res.json()) as {
      audioBase64?: string;
      mimeType?: string;
      error?: string;
    };

    if (!res.ok || !data.audioBase64) {
      throw new Error(data.error || `Speech request failed (${res.status})`);
    }

    ttsCacheRef.current.set(cacheKey, data.audioBase64);
    return data.audioBase64;
  }, []);

  const speakWishes = useCallback(
    async (lines: SpeechWishLine[], forcePlay = false, prefetchedPromise?: Promise<string | null> | null) => {
      if (!forcePlay && !soundEnabled) return;
      if (!lines || lines.length === 0) return;

      soundEngine.unlock();
      if (ttsAbortRef.current) {
        ttsAbortRef.current.abort();
      }
      soundEngine.stopVoice();
      setSpeechError(null);
      setIsSpeaking(true);

      const controller = new AbortController();
      ttsAbortRef.current = controller;

      try {
        let base64Wav: string | null = null;
        if (prefetchedPromise) {
          base64Wav = await prefetchedPromise;
        }
        if (!base64Wav) {
          base64Wav = await fetchTtsWav(lines, controller.signal);
        }

        if (controller.signal.aborted) return;

        await soundEngine.playVoiceWavBase64(base64Wav, () => {
          setIsSpeaking(false);
        });
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        const msg = err instanceof Error ? err.message : 'Unable to play voice wish.';
        setSpeechError(msg);
        setIsSpeaking(false);
      }
    },
    [fetchTtsWav, soundEnabled]
  );

  const startLevel = useCallback(
    (targetLevelId: number) => {
      cancelAnimation();
      stopWishAudio();
      const targetLevel = LEVELS.find((l) => l.id === targetLevelId) ?? LEVELS[0];
      setLevelId(targetLevel.id);
      setPeople(createInitialPeople(targetLevel));
      setSelectedIds([]);
      setCrossingIds([]);
      setRoundIndex(0);
      setCrossingsLeft(targetLevel.maxCrossings);
      setSuccessfulCrossings(0);
      setFailedCrossings(0);
      setCrossingPhase('idle');
      setWalkProgress(0);
      setBreakProgress(0);
      setActiveLoadRatio(0);
      setRoundOutcome(null);
      setSpeechError(null);
    },
    [cancelAnimation, stopWishAudio]
  );

  const currentRound = level.rounds[Math.min(roundIndex, level.rounds.length - 1)];

  const savedCount = people.filter((p) => p.status === 'safe').length;
  const lostCount = people.filter((p) => p.status === 'lost').length;
  const waitingCount = people.filter((p) => p.status === 'waiting').length;

  const totalWeightSelected = useMemo(
    () =>
      people
        .filter((p) => selectedIds.includes(p.profile.id))
        .reduce((sum, p) => sum + p.weight, 0),
    [people, selectedIds]
  );

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEngine.setEnabled(next);
    if (!next) {
      stopWishAudio();
    }
  };

  const handleToggleSelect = useCallback(
    (id: CharacterId) => {
      if (crossingPhase !== 'idle') return;
      const target = people.find((p) => p.profile.id === id);
      if (!target || target.status !== 'waiting') return;

      setSelectedIds((prev) => {
        const exists = prev.includes(id);
        soundEngine.playSelect(!exists);
        return exists ? prev.filter((item) => item !== id) : [...prev, id];
      });
    },
    [crossingPhase, people]
  );

  const handleResetSelection = useCallback(() => {
    if (crossingPhase !== 'idle' || selectedIds.length === 0) return;
    soundEngine.playReset();
    setSelectedIds([]);
  }, [crossingPhase, selectedIds.length]);

  const handleHearSafeWish = useCallback(
    (person: GamePerson) => {
      const lines = buildWishLinesForGroup([person]);
      speakWishes(lines, true);
    },
    [speakWishes]
  );

  const recordLevelAttempt = useCallback(
    (finalSaved: number, tripsUsed: number) => {
      setRecords((prev) => {
        const existing = prev[level.id];
        const nextBestSaved = Math.max(existing?.bestSaved ?? 0, finalSaved);
        const completed = (existing?.completed ?? false) || finalSaved === 10;
        let nextFewest = existing?.fewestCrossings ?? null;
        if (finalSaved === 10) {
          nextFewest = nextFewest === null ? tripsUsed : Math.min(nextFewest, tripsUsed);
        }
        const updated = {
          ...prev,
          [level.id]: {
            bestSaved: nextBestSaved,
            fewestCrossings: nextFewest,
            completed,
          },
        };
        saveBestRecords(updated);
        return updated;
      });
    },
    [level.id]
  );

  const handleSendThem = useCallback(() => {
    if (crossingPhase !== 'idle' || selectedIds.length === 0 || crossingsLeft <= 0) return;
    soundEngine.unlock();
    cancelAnimation();
    stopWishAudio();

    const groupIds = [...selectedIds];
    const groupPeople = people.filter((p) => groupIds.includes(p.profile.id));
    const groupWeight = groupPeople.reduce((sum, p) => sum + p.weight, 0);
    const trueCap = currentRound.trueCapacity;
    const isOverload = groupWeight > trueCap;
    const ratio = groupWeight / trueCap;

    setCrossingIds(groupIds);
    setSelectedIds([]);
    setActiveLoadRatio(ratio);
    setWalkProgress(0);
    setBreakProgress(0);
    setCrossingPhase('walking');
    setSpeechError(null);

    setPeople((prev) =>
      prev.map((p) => (groupIds.includes(p.profile.id) ? { ...p, status: 'crossing' } : p))
    );

    soundEngine.playRopeStrain();

    // Pre-fetch Gemini 3.8 multi-voice TTS while travelers walk across the bridge
    // so voices play the exact moment they reach safety without autoplay delay!
    const plannedSpeechLines = !isOverload ? buildWishLinesForGroup(groupPeople) : [];
    if (!isOverload && soundEnabled && plannedSpeechLines.length > 0) {
      const prefetchController = new AbortController();
      ttsAbortRef.current = prefetchController;
      prefetchedTtsRef.current = fetchTtsWav(plannedSpeechLines, prefetchController.signal).catch(
        (err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return null;
          setSpeechError(err instanceof Error ? err.message : 'Unable to generate voice.');
          return null;
        }
      );
    }

    const walkDur = isOverload
      ? level.crossingDurationMs * 0.54
      : level.crossingDurationMs;
    const warnDur = 680;
    const breakDur = 1320;

    let startTime: number | null = null;
    let lastFootstep = 0;
    let lastCreak = 0;
    let warningSoundFired = false;
    let breakSoundFired = false;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;

      if (!isOverload) {
        const rawT = Math.min(1, elapsed / walkDur);
        const eased = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
        setWalkProgress(eased);

        if (elapsed - lastFootstep > 260 && rawT < 0.94) {
          lastFootstep = elapsed;
          soundEngine.playFootstep(Math.min(1, ratio));
        }
        const creakInterval = ratio > 0.85 ? 520 : 820;
        if (elapsed - lastCreak > creakInterval && rawT > 0.12 && rawT < 0.9) {
          lastCreak = elapsed;
          soundEngine.playCreak(ratio);
        }

        if (rawT < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          rafRef.current = null;
          soundEngine.playSafeCrossing();

          setPeople((prev) =>
            prev.map((p) => (groupIds.includes(p.profile.id) ? { ...p, status: 'safe' } : p))
          );

          const nextSavedTotal = savedCount + groupPeople.length;
          const hasLily = groupPeople.some((p) => p.profile.id === 'lily');
          const hasChild = groupPeople.some((p) => p.profile.category === 'child');
          const hasElderly = groupPeople.some((p) => p.profile.category === 'elderly');

          let specialBadge: string | undefined;
          if (nextSavedTotal === 10) {
            specialBadge = 'ALL 10 TRAVELERS ARE NOW SAFE!';
          } else if (hasLily) {
            specialBadge = 'YOU SAVED LILY & HER PUPPY!';
          } else if (hasChild && hasElderly) {
            specialBadge = 'YOU SAVED A CHILD & AN ELDERLY TRAVELER!';
          } else if (hasChild) {
            specialBadge = 'YOU SAVED A CHILD!';
          } else if (hasElderly) {
            specialBadge = 'YOU SAVED AN ELDERLY PERSON!';
          }

          const count = groupPeople.length;
          const headline =
            count === 1 ? 'YOU SAVED 1 LIFE!' : `YOU SAVED ${count} LIVES!`;
          const message =
            count === 1
              ? `${groupPeople[0].profile.name} safely reached the other side.`
              : `${numberToWord(count)} people safely reached the other side. ${nextSavedTotal} ${
                  nextSavedTotal === 1 ? 'person is' : 'people are'
                } now safe!`;

          setSuccessfulCrossings((c) => c + 1);
          setCrossingsLeft((c) => Math.max(0, c - 1));
          setRoundOutcome({
            success: true,
            peopleCount: count,
            peopleIds: groupIds,
            peopleCategories: groupPeople.map((p) => p.profile.category),
            totalWeight: groupWeight,
            trueCapacity: trueCap,
            headline,
            message,
            specialBadge,
            speechLines: plannedSpeechLines,
          });
          setCrossingPhase('round_modal');

          // Play pre-fetched Gemini 3.8 multi-voice blessings via unlocked AudioContext!
          if (soundEnabled) {
            const prefetched = prefetchedTtsRef.current;
            prefetchedTtsRef.current = null;
            speakWishes(plannedSpeechLines, false, prefetched);
          }
        }
      } else {
        if (elapsed < walkDur) {
          const rawT = elapsed / walkDur;
          const eased = rawT * 0.52;
          setWalkProgress(eased);

          if (elapsed - lastFootstep > 250) {
            lastFootstep = elapsed;
            soundEngine.playFootstep(1);
          }
          if (elapsed - lastCreak > 420 && rawT > 0.15) {
            lastCreak = elapsed;
            soundEngine.playCreak(1.1);
          }
          rafRef.current = requestAnimationFrame(tick);
        } else if (elapsed < walkDur + warnDur) {
          setCrossingPhase('warning');
          setWalkProgress(0.52);
          if (!warningSoundFired) {
            warningSoundFired = true;
            soundEngine.playCreak(1.35);
            soundEngine.playRopeStrain();
          }
          rafRef.current = requestAnimationFrame(tick);
        } else if (elapsed < walkDur + warnDur + breakDur) {
          setCrossingPhase('breaking');
          const bT = Math.min(1, (elapsed - walkDur - warnDur) / breakDur);
          setBreakProgress(bT);
          if (!breakSoundFired) {
            breakSoundFired = true;
            soundEngine.playBridgeCrackAndSplash();
          }
          rafRef.current = requestAnimationFrame(tick);
        } else {
          rafRef.current = null;
          setPeople((prev) =>
            prev.map((p) => (groupIds.includes(p.profile.id) ? { ...p, status: 'lost' } : p))
          );

          const remainingAfter = waitingCount - groupPeople.length;
          const count = groupPeople.length;
          const message =
            remainingAfter > 0
              ? `${numberToWord(count)} ${
                  count === 1 ? 'person' : 'people'
                } fell into the rushing river below. Do not give up — ${remainingAfter} ${
                  remainingAfter === 1 ? 'person still needs' : 'people still need'
                } your help on the cliff!`
              : `${numberToWord(count)} ${
                  count === 1 ? 'person' : 'people'
                } fell into the rushing river below.`;

          setFailedCrossings((c) => c + 1);
          setCrossingsLeft((c) => Math.max(0, c - 1));
          setRoundOutcome({
            success: false,
            peopleCount: count,
            peopleIds: groupIds,
            peopleCategories: groupPeople.map((p) => p.profile.category),
            totalWeight: groupWeight,
            trueCapacity: trueCap,
            headline: 'THE BRIDGE GAVE WAY!',
            message,
          });
          setCrossingPhase('round_modal');
        }
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [
    cancelAnimation,
    crossingPhase,
    crossingsLeft,
    currentRound.trueCapacity,
    level.crossingDurationMs,
    people,
    savedCount,
    selectedIds,
    soundEnabled,
    speakWishes,
    stopWishAudio,
    waitingCount,
  ]);

  const handleContinueAfterRound = useCallback(() => {
    stopWishAudio();
    setRoundOutcome(null);
    setCrossingIds([]);
    setWalkProgress(0);
    setBreakProgress(0);
    setActiveLoadRatio(0);

    const remainingNow = people.filter((p) => p.status === 'waiting').length;
    const savedNow = people.filter((p) => p.status === 'safe').length;

    if (remainingNow === 0 || crossingsLeft === 0) {
      recordLevelAttempt(savedNow, successfulCrossings + failedCrossings);
      if (savedNow === 10) {
        soundEngine.playVictoryFanfare();
      }
      setCrossingPhase('final_modal');
    } else {
      setRoundIndex((idx) => Math.min(level.rounds.length - 1, idx + 1));
      setCrossingPhase('idle');
    }
  }, [
    crossingsLeft,
    failedCrossings,
    level.rounds.length,
    people,
    recordLevelAttempt,
    stopWishAudio,
    successfulCrossings,
  ]);

  const difficultyColorMap: Record<LevelConfig['difficultyLabel'], string> = {
    Easy: 'bg-[#235B8C] text-white',
    Normal: 'bg-[#2E6B47] text-white',
    Challenging: 'bg-[#B36A1E] text-white',
    Hard: 'bg-[#9E1F1B] text-white',
    Expert: 'bg-[#2C2421] text-[#F5E6C8]',
  };

  return (
    <div className="min-h-screen paper-texture flex flex-col justify-between px-2 sm:px-5 py-2 sm:py-3.5">
      <div className="mx-auto w-full max-w-[1340px] flex flex-col gap-2 sm:gap-3">
        {/* TOP HEADER SIGNBOARDS (Responsive for mobile portrait & desktop) */}
        <header className="grid grid-cols-2 md:grid-cols-[220px_1fr_220px] items-stretch gap-2 sm:gap-4">
          {/* Left Signboard: Level & Difficulty */}
          <button
            type="button"
            onClick={() => setShowLevelModal(true)}
            className="wood-sign rounded-xl px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-center hover:brightness-[1.03] transition-transform active:translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#235B8C]"
          >
            <div className="flex items-center justify-center gap-1.5">
              <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#4A3722]" aria-hidden="true" />
              <span className="font-hand text-lg sm:text-2xl font-bold text-[#1F2429] leading-none">
                Level: {level.id}/5
              </span>
            </div>
            <div className="mt-1 flex items-center justify-center gap-1.5 sm:gap-2">
              <span
                className={`inline-block rounded px-2 py-0.5 text-[11px] sm:text-xs font-bold tracking-wide ${
                  difficultyColorMap[level.difficultyLabel]
                }`}
              >
                {level.difficultyLabel}
              </span>
              <span className="text-[11px] font-semibold text-[#4A3722] underline underline-offset-2">
                Change
              </span>
            </div>
          </button>

          {/* Center Main Title Signboard */}
          <div className="order-3 md:order-2 col-span-2 md:col-span-1 wood-sign rounded-xl px-3 sm:px-5 py-1.5 sm:py-2 text-center">
            <h1 className="font-hand text-2xl sm:text-4xl font-bold text-[#1F2429] leading-none tracking-wide">
              <span className="underline decoration-[#9E1F1B] decoration-2 underline-offset-4">
                Save 10 Lives
              </span>
            </h1>
            <p className="font-hand text-sm sm:text-lg font-semibold text-[#2E261E] mt-0.5 sm:mt-1 leading-tight">
              Choose wisely... Don&apos;t break the bridge!
            </p>
            <div className="mt-0.5 sm:mt-1 flex flex-wrap items-center justify-center gap-x-2.5 sm:gap-x-3 gap-y-0.5 text-[11px] sm:text-xs font-bold text-[#3D3124] font-mono-num">
              <span className="text-[#1D6B3A]">Saved: {savedCount}/10</span>
              <span aria-hidden="true">·</span>
              <span>Lost: {lostCount}</span>
              <span aria-hidden="true">·</span>
              <span className={crossingsLeft <= 1 ? 'text-[#9E1F1B]' : ''}>
                Crossings Left: {crossingsLeft}
              </span>
            </div>
          </div>

          {/* Right Signboard: Sound Toggle & Restart */}
          <div className="order-2 md:order-3 wood-sign rounded-xl px-2 sm:px-3 py-1.5 sm:py-2 flex items-center justify-between gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-pressed={soundEnabled}
              aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
              className="flex-1 min-h-[40px] rounded-lg px-1.5 sm:px-2 py-1 flex items-center justify-center gap-1 sm:gap-1.5 hover:bg-black/5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#235B8C]"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-[#1F2429] shrink-0" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-[#9E1F1B] shrink-0" aria-hidden="true" />
              )}
              <div className="text-left leading-tight">
                <div className="font-hand text-xs sm:text-sm font-bold text-[#1F2429]">Sound</div>
                <div
                  className={`font-hand text-sm sm:text-base font-bold leading-none ${
                    soundEnabled ? 'text-[#1D6B3A]' : 'text-[#9E1F1B]'
                  }`}
                >
                  {soundEnabled ? 'ON' : 'OFF'}
                </div>
              </div>
            </button>

            <div className="w-px h-7 sm:h-8 bg-[#2b241d]/25" aria-hidden="true" />

            <button
              type="button"
              onClick={() => startLevel(level.id)}
              title="Restart this level"
              aria-label="Restart current level"
              className="min-w-[42px] min-h-[40px] rounded-lg px-1.5 sm:px-2 py-1 flex flex-col items-center justify-center hover:bg-black/5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#235B8C]"
            >
              <RotateCcw className="w-4 h-4 text-[#1F2429]" aria-hidden="true" />
              <span className="font-hand text-[11px] sm:text-xs font-bold text-[#1F2429] leading-none mt-0.5">
                Restart
              </span>
            </button>
          </div>
        </header>

        {/* MAIN ILLUSTRATED BRIDGE SCENE */}
        <main>
          <BridgeScene
            level={level}
            round={currentRound}
            people={people}
            selectedIds={selectedIds}
            crossingIds={crossingIds}
            crossingPhase={crossingPhase}
            walkProgress={walkProgress}
            breakProgress={breakProgress}
            loadRatio={activeLoadRatio}
            onToggleSelect={handleToggleSelect}
            onHearSafeWish={handleHearSafeWish}
            totalWeightSelected={totalWeightSelected}
          />
        </main>

        {/* BOTTOM CHARACTER DECK & WEIGHT CONTROLS */}
        <CharacterDeck
          level={level}
          round={currentRound}
          people={people}
          selectedIds={selectedIds}
          crossingPhase={crossingPhase}
          crossingsLeft={crossingsLeft}
          onToggleSelect={handleToggleSelect}
          onResetSelection={handleResetSelection}
          onSendThem={handleSendThem}
        />
      </div>

      {/* MODALS */}
      {crossingPhase === 'round_modal' && roundOutcome && (
        <RoundResultModal
          outcome={roundOutcome}
          remainingWaitingCount={waitingCount}
          crossingsLeft={crossingsLeft}
          isSpeaking={isSpeaking}
          speechError={speechError}
          onReplayWishes={(lines) => speakWishes(lines, true)}
          onContinue={handleContinueAfterRound}
        />
      )}

      {crossingPhase === 'final_modal' && (
        <FinalSummaryModal
          level={level}
          people={people}
          savedCount={savedCount}
          lostCount={lostCount}
          strandedCount={waitingCount}
          successfulCrossings={successfulCrossings}
          failedCrossings={failedCrossings}
          bestSaved={Math.max(records[level.id]?.bestSaved ?? 0, savedCount)}
          hasNextLevel={level.id < LEVELS.length}
          onReplay={() => startLevel(level.id)}
          onNextLevel={() => startLevel(Math.min(LEVELS.length, level.id + 1))}
        />
      )}

      {showLevelModal && (
        <LevelSelectModal
          levels={LEVELS}
          currentLevelId={level.id}
          records={records}
          onSelectLevel={startLevel}
          onClose={() => setShowLevelModal(false)}
        />
      )}
    </div>
  );
}
