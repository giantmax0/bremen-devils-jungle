import type {
  GAME_STAGE_TYPE,
  PLAYER_TYPE,
  GAME_STATUS,
  EVOLUTION_TRAITS,
} from "./constants";

export type IGameStage =
  | IDiscussionStage
  | ICombatStage
  | IEvolutionStage
  | IPreparationStage;

export interface IPlayer {
  id: string;
  number: number;
  nickname: string;
  type: PLAYER_TYPE;
  elementCount: number;
  hp: number;
  tradeReceivedHp?: number;
  tradeHistory?: Record<string, IPlayerTradeReceipt>;
  protected: boolean;
  hasFought?: boolean;
  death?: { timestamp: string; stageIndex: number; order: number };
  passPenalties?: Record<string, IPassPenalty>;
  isResting: boolean;
  isPassed: boolean;
  isDead: boolean;
  attackCards: { [playerNumber: number]: number };
  evolutionCards: EVOLUTION_TRAITS[];
  targetResets?: Partial<Record<"minionId" | "parasiticTargetId", { stageIndex: number; token: string }>>;
  minionId?: string; // for LION_KING
  parasiticTargetId?: string; // for PARASITIC
  hasUsedTailRegrowth?: boolean; // for TAIL_REGROWTH
  hasUsedMinionTailRegrowth?: boolean; // for minion attack on TAIL_REGROWTH
}

export type IPlayerSummary = Pick<IPlayer, "id" | "nickname" | "number" | "isDead" | "protected">;

export interface IPassPenalty {
  timestamp: string;
  stageIndex: number;
  amount: number;
}

export interface IPlayerTradeReceipt {
  otherPlayerId: string;
  direction: "received" | "sent";
  amount: number;
  timestamp: string;
  gameCreatedAt: string;
}

export interface IBattleOutcome {
  attackerId: string;
  targetId: string;
  success: boolean;
  interrupted?: boolean;
}

export interface IPublicBattle extends IBattleOutcome {
  stageIndex: number;
  timestamp: string;
  gameCreatedAt: string;
  followUp?: IBattleOutcome;
}

export interface IGame {
  createdAt: string;
  status: GAME_STATUS;
  stageIndex: number;
  combatRevision?: number;
  speciesExtinctionUsed?: boolean;
  round?: number;
  maxElementCount: number;
  damage: number;
}

interface IBaseGameStage {
  round: number;
  type: GAME_STAGE_TYPE;
}

interface IDiscussionStage extends IBaseGameStage {
  type: GAME_STAGE_TYPE.DISCUSSION;
  duration: number;
}

interface ICombatStage extends IBaseGameStage {
  type: GAME_STAGE_TYPE.COMBAT;
  damage: number;
}

interface IEvolutionStage extends IBaseGameStage {
  type: GAME_STAGE_TYPE.EVOLUTION;
}

interface IPreparationStage extends IBaseGameStage {
  type: GAME_STAGE_TYPE.PREPARATION;
}

export interface ITraitEffectLog {
  trait: EVOLUTION_TRAITS;
  sourceId: string;
  targetId: string;
  damage: number;
  note?: string;
}
