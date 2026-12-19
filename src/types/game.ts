export type CharacterId =
  | 'milo'
  | 'lily'
  | 'noah'
  | 'maya'
  | 'asha'
  | 'priya'
  | 'rohan'
  | 'vikram'
  | 'elena'
  | 'arthur';

export type CharacterCategory = 'child' | 'youth' | 'adult' | 'elderly';

export type GeminiVoice = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

export interface CharacterProfile {
  id: CharacterId;
  name: string;
  role: string;
  category: CharacterCategory;
  ageLabel: string;
  heightScale: number; // relative height on cliff/bridge
  buildScale: number;  // relative shoulder width
  accentColor: string; // restrained natural pencil tint on clothing
  voice: GeminiVoice;
  voiceStyle: string;
}

export type PersonStatus = 'waiting' | 'crossing' | 'safe' | 'lost';

export interface GamePerson {
  profile: CharacterProfile;
  weight: number;
  status: PersonStatus;
  thankQuote: string;
}

export interface RoundSpec {
  roundNumber: number;
  clueDisplay: string;         // Main bold signboard figure e.g. "120 kg" or "~100–110 kg"
  clueSubtext: string;         // e.g. "this time." or "Frayed left rope: stay cautious"
  displayedCapacity: number;   // Reference capacity for live calculation display
  trueCapacity: number;        // Actual deterministic failure threshold
  isApproximate: boolean;      // Whether clue is an estimate/range rather than exact
}

export interface LevelConfig {
  id: number; // 1 to 5
  name: string;
  difficultyLabel: 'Easy' | 'Normal' | 'Challenging' | 'Hard' | 'Expert';
  subtitle: string;
  tipText: string;
  plankCount: number;          // Visual bridge length & plank density
  baseSwayFactor: number;      // 1.0 = gentle, 2.2 = high instability
  crossingDurationMs: number;
  maxCrossings: number;        // Crossing windows available before river rises
  weights: Record<CharacterId, number>;
  rounds: RoundSpec[];
}

export type CrossingPhase =
  | 'idle'
  | 'walking'
  | 'warning'   // Bridge straining & cracking right before snap
  | 'breaking'  // Bridge snaps & selected people splash into river
  | 'round_modal'
  | 'final_modal';

export interface SpeechWishLine {
  speaker: string;
  voice: GeminiVoice;
  style: string;
  text: string;
}

export interface RoundOutcome {
  success: boolean;
  peopleCount: number;
  peopleIds: CharacterId[];
  peopleCategories: CharacterCategory[];
  totalWeight: number;
  trueCapacity: number;
  headline: string;
  message: string;
  specialBadge?: string;
  speechLines?: SpeechWishLine[];
}

export interface LevelBestRecord {
  bestSaved: number;
  fewestCrossings: number | null;
  completed: boolean;
}
