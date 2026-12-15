import { IGameStage } from "./interfaces";

export enum DB_PATH {
  GAME = "game",
  PLAYERS = "players",
  COMBAT_LOGS = "combat_logs",
  TRADING_LOGS = "trading_logs",
}

export enum GAME_STATUS {
  JOINING = "joining", // players are still joining
  IN_PROGRESS = "in_progress", // game is in progress, going through stages
  ENDED = "ended", // game is over, show results
}

export enum PLAYER_TYPE {
  FIRE = "fire",
  WATER = "water",
  WOOD = "wood",
  ELECTRIC = "electric",
}

export const SCAVENGER_HP_PER_DEATH = 4;

export enum PLAYER_COUNT {
  MIN = 10,
  MAX = 14,
}

export const CORE_PLAYER_TYPES = [
  PLAYER_TYPE.FIRE,
  PLAYER_TYPE.WATER,
  PLAYER_TYPE.WOOD,
];

export const OPTIONAL_PLAYER_TYPE = PLAYER_TYPE.ELECTRIC;

export const PLAYER_TYPE_LABELS: Record<PLAYER_TYPE, string> = {
  [PLAYER_TYPE.FIRE]: "火",
  [PLAYER_TYPE.WATER]: "水",
  [PLAYER_TYPE.WOOD]: "木",
  [PLAYER_TYPE.ELECTRIC]: "電",
};

export enum EVOLUTION_TRAITS {
  // First Round Evolution
  GENE_MUTATION = "Gene Mutation", // During the evolution phase, costs 3 less HP.
  DEADLY_POISON = "Deadly Poison", // During the attack phase, if the owner is the target and dies, the attacker dies as well.
  BLOODTHIRSTY = "Bloodthirsty", // During the attack phase, when battling a player with the Bloodthirsty trait, the victor gains 2 HP, and the defeated player loses 2 additional HP.
  SHARP_SPIKES = "Sharp Spikes", // During the attack phase, when the owner is attacked, the attacker must lose 2 HP before combat.
  HORUS_EYE = "Horus' Eye", // During the discussion phase, the owner can view another player's HP.

  // Second Round Evolution
  AMPHIBIOUS = "Amphibious", // The only combatant with this trait wins same-element matchups.
  PARASITIC = "Parasitic", // During the attack phase, if the host gains HP, the parasite also gains the same amount of HP.
  FOREST_SCEPTER = "Forest Scepter", // During the attack phase, the owner can determine who goes first when an attack begins.
  TAIL_REGROWTH = "Tail Regrowth", // During the attack phase, the owner can discard 2 attack cards to preserve HP; the attacker still gains the HP bonus if the attack succeeds.
  SPECIES_EXTINCTION = "Species Extinction", // During the discussion phase, the owner can remove 5 HP from all players of a specific number of element. (Only once per game.)

  // Third Round Evolution
  LION_KING = "Lion King", // During the attack phase, the owner can designate one player as their minion. When the owner attacks a target, the minion also attacks that target. (Once a minion is chosen, the owner can no longer attack them.)
  FIERCE_GAZE = "Fierce Gaze", // During the attack phase, the owner can attack a target without using an attack card.
  HIBERNATION = "Hibernation", // During the attack phase, if the owner's attack succeeds, they cannot be targeted for the rest of the phase.
  SCAVENGER = "Scavenger", // During any phase, whenever a player dies, the owner gains 4 HP.
}

export const TRAIT_LABELS: Record<EVOLUTION_TRAITS, string> = {
  [EVOLUTION_TRAITS.GENE_MUTATION]: "基因突變",
  [EVOLUTION_TRAITS.DEADLY_POISON]: "劇毒",
  [EVOLUTION_TRAITS.BLOODTHIRSTY]: "嗜血",
  [EVOLUTION_TRAITS.SHARP_SPIKES]: "尖刺",
  [EVOLUTION_TRAITS.HORUS_EYE]: "荷魯斯之眼",
  [EVOLUTION_TRAITS.AMPHIBIOUS]: "兩棲",
  [EVOLUTION_TRAITS.PARASITIC]: "寄生",
  [EVOLUTION_TRAITS.FOREST_SCEPTER]: "森林權杖",
  [EVOLUTION_TRAITS.TAIL_REGROWTH]: "斷尾求生",
  [EVOLUTION_TRAITS.SPECIES_EXTINCTION]: "物種滅絕",
  [EVOLUTION_TRAITS.LION_KING]: "獅子王",
  [EVOLUTION_TRAITS.FIERCE_GAZE]: "兇狠目光",
  [EVOLUTION_TRAITS.HIBERNATION]: "冬眠",
  [EVOLUTION_TRAITS.SCAVENGER]: "食腐",
};

export const TRAIT_DESCRIPTIONS: Record<EVOLUTION_TRAITS, string> = {
  [EVOLUTION_TRAITS.GENE_MUTATION]: "進化階段消耗減少3點血量",
  [EVOLUTION_TRAITS.DEADLY_POISON]: "死亡時攻擊者也會死亡",
  [EVOLUTION_TRAITS.BLOODTHIRSTY]: "戰鬥時勝者額外獲得2血量，敗者額外失去2血量",
  [EVOLUTION_TRAITS.SHARP_SPIKES]: "被攻擊時攻擊者先失去2血量",
  [EVOLUTION_TRAITS.HORUS_EYE]: "討論階段可查看其他玩家血量",
  [EVOLUTION_TRAITS.AMPHIBIOUS]: "同元素交戰時，只有你擁有兩棲則你獲勝，攻守皆適用",
  [EVOLUTION_TRAITS.PARASITIC]: "寄生目標獲得血量時自己也獲得相同血量",
  [EVOLUTION_TRAITS.FOREST_SCEPTER]: "可決定攻擊順序",
  [EVOLUTION_TRAITS.TAIL_REGROWTH]: "可棄2張攻擊卡保留血量",
  [EVOLUTION_TRAITS.SPECIES_EXTINCTION]:
    "可移除特定元素所有玩家5血量（限一次）",
  [EVOLUTION_TRAITS.LION_KING]: "可指定一名手下，攻擊時手下也會攻擊",
  [EVOLUTION_TRAITS.FIERCE_GAZE]: "可不使用攻擊卡進行攻擊",
  [EVOLUTION_TRAITS.HIBERNATION]: "攻擊成功後本階段無法被攻擊",
  [EVOLUTION_TRAITS.SCAVENGER]: "任何玩家死亡時獲得4血量",
};

export const ROUND_TRAIT_MAP: Record<number, EVOLUTION_TRAITS[]> = {
  1: [
    EVOLUTION_TRAITS.GENE_MUTATION,
    EVOLUTION_TRAITS.DEADLY_POISON,
    EVOLUTION_TRAITS.BLOODTHIRSTY,
    EVOLUTION_TRAITS.SHARP_SPIKES,
    EVOLUTION_TRAITS.HORUS_EYE,
  ],
  2: [
    EVOLUTION_TRAITS.AMPHIBIOUS,
    EVOLUTION_TRAITS.PARASITIC,
    EVOLUTION_TRAITS.FOREST_SCEPTER,
    EVOLUTION_TRAITS.TAIL_REGROWTH,
    EVOLUTION_TRAITS.SPECIES_EXTINCTION,
  ],
  3: [
    EVOLUTION_TRAITS.LION_KING,
    EVOLUTION_TRAITS.FIERCE_GAZE,
    EVOLUTION_TRAITS.HIBERNATION,
    EVOLUTION_TRAITS.SCAVENGER,
  ],
};

export enum GAME_STAGE_TYPE {
  PREPARATION = "preparation",
  DISCUSSION = "discussion",
  COMBAT = "combat",
  EVOLUTION = "evolution",
}

export const GAME_STAGES: IGameStage[] = [
  // ========== Round 0 ==========
  {
    round: 0,
    type: GAME_STAGE_TYPE.PREPARATION,
  },
  // ========== Round 1 ==========
  {
    round: 1,
    type: GAME_STAGE_TYPE.DISCUSSION,
    duration: 15, // minutes
  },
  {
    round: 1,
    type: GAME_STAGE_TYPE.COMBAT,
    damage: 3,
  },
  {
    round: 1,
    type: GAME_STAGE_TYPE.EVOLUTION,
  },

  // ========== Round 2 ==========
  {
    round: 2,
    type: GAME_STAGE_TYPE.DISCUSSION,
    duration: 10, // minutes
  },
  {
    round: 2,
    type: GAME_STAGE_TYPE.COMBAT,
    damage: 4,
  },
  {
    round: 2,
    type: GAME_STAGE_TYPE.EVOLUTION,
  },

  // ========== Round 3 ==========
  {
    round: 3,
    type: GAME_STAGE_TYPE.DISCUSSION,
    duration: 10, // minutes
  },
  {
    round: 3,
    type: GAME_STAGE_TYPE.COMBAT,
    damage: 5,
  },
  {
    round: 3,
    type: GAME_STAGE_TYPE.EVOLUTION,
  },

  // ========== Round 4 ==========
  {
    round: 4,
    type: GAME_STAGE_TYPE.DISCUSSION,
    duration: 10, // minutes
  },
  {
    round: 4,
    type: GAME_STAGE_TYPE.COMBAT,
    damage: 6,
  },
  {
    round: 4,
    type: GAME_STAGE_TYPE.COMBAT,
    damage: 7,
  },
];
