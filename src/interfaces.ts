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
  protected: boolean;
  hasFought?: boolean;
  isResting: boolean;
  isPassed: boolean;
  isDead: boolean;
  attackCards: { [playerNumber: number]: number };
  evolutionCards: EVOLUTION_TRAITS[];
  minionId?: string; // for LION_KING
  parasiticTargetId?: string; // for PARASITIC
  hasUsedTailRegrowth?: boolean; // for TAIL_REGROWTH
  hasUsedMinionTailRegrowth?: boolean; // for minion attack on TAIL_REGROWTH
}

export type IPlayerSummary = Pick<IPlayer, "id" | "nickname" | "number" | "isDead">;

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
