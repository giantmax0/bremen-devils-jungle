import { IGameStage } from "./interfaces";

export enum DB_PATH {
  GAME = "game",
  PLAYERS = "players",
  COMBAT_LOGS = "combat_logs",
  PUBLIC_BATTLES = "public_battles",
  PUBLIC_AUCTION_AWARDS = "public_auction_awards",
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
  GENE_MUTATION = "Gene Mutation", // Pay 3 less HP after winning an auction, leaving at least 1 HP.
  DEADLY_POISON = "Deadly Poison", // During the attack phase, if the owner is the target and dies, the attacker dies as well.
  BLOODTHIRSTY = "Bloodthirsty", // On a successful attack by the owner, gain 2 HP and deal 2 extra damage.
  SHARP_SPIKES = "Sharp Spikes", // During the attack phase, when the owner is attacked, the attacker must lose 2 HP before combat.
  HORUS_EYE = "Horus' Eye", // During the discussion phase, the owner can view another player's HP.

  // Second Round Evolution
  AMPHIBIOUS = "Amphibious", // The only combatant with this trait wins same-element matchups.
  PARASITIC = "Parasitic", // The parasite copies the host's healing from a successful attack.
  FOREST_SCEPTER = "Forest Scepter", // During the attack phase, the owner can determine who goes first when an attack begins.
  TAIL_REGROWTH = "Tail Regrowth", // During the attack phase, the owner can discard 2 attack cards to preserve HP; the attacker still gains the HP bonus if the attack succeeds.
  SPECIES_EXTINCTION = "Species Extinction", // Once per game, all non-electric players with the chosen element number (1–4) lose 5 HP.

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
  [EVOLUTION_TRAITS.TAIL_REGROWTH]: "斷尾",
  [EVOLUTION_TRAITS.SPECIES_EXTINCTION]: "物種消亡",
  [EVOLUTION_TRAITS.LION_KING]: "獅子王",
  [EVOLUTION_TRAITS.FIERCE_GAZE]: "兇狠目光",
  [EVOLUTION_TRAITS.HIBERNATION]: "冬眠",
  [EVOLUTION_TRAITS.SCAVENGER]: "食腐",
};

export const TRAIT_DESCRIPTIONS: Record<EVOLUTION_TRAITS, string> = {
  [EVOLUTION_TRAITS.GENE_MUTATION]: "拍賣得標後少支付3點生命值，實付可為0，結算後須至少剩1點生命值。",
  [EVOLUTION_TRAITS.DEADLY_POISON]: "在攻擊階段，死亡時攻擊者也會死亡。",
  [EVOLUTION_TRAITS.BLOODTHIRSTY]: "主動攻擊成功時，自己額外回復2點生命值，目標額外失去2點生命值。被攻擊時，此技能不觸發。",
  [EVOLUTION_TRAITS.SHARP_SPIKES]: "在攻擊階段，被攻擊時攻擊者先失去2血量。",
  [EVOLUTION_TRAITS.HORUS_EYE]: "每個討論階段，可以確認其他一位玩家，目前的生命值。",
  [EVOLUTION_TRAITS.AMPHIBIOUS]: "同元素交戰時，只有你擁有兩棲則你獲勝，攻守皆適用。",
  [EVOLUTION_TRAITS.PARASITIC]: "在下個討論階段之後，可以決定另一位玩家為宿主。之後宿主在攻擊階段主動攻擊，成功回血時，自己也獲得相同血量。",
  [EVOLUTION_TRAITS.FOREST_SCEPTER]: "可以決定之後每回合，第一個發起攻擊的玩家。",
  [EVOLUTION_TRAITS.TAIL_REGROWTH]: "可棄2張攻擊卡抵銷本次攻擊的全部傷害，攻擊者仍可回血。",
  [EVOLUTION_TRAITS.SPECIES_EXTINCTION]: `選擇元素編號1～4中的一個，所有該編號的火、水、木玩家失去5點生命值。電元素不受影響，每局限一次。

※如殺死其他玩家，可獲得擊殺獎勵。`,
  [EVOLUTION_TRAITS.LION_KING]: `選定一名爪牙。獅子王攻擊後，爪牙追擊同一名玩家，兩次攻擊各自判定勝負。
爪牙攻擊成功：將 3 點獲得的生命值，奉獻給獅子王。
爪牙攻擊失敗：自行承受傷害。
※ 獅子王無法攻擊自己的爪牙，選定後也無法更換。
※ 爪牙追擊免用攻擊卡，擊殺獎勵歸獅子王。`,
  [EVOLUTION_TRAITS.FIERCE_GAZE]: "在攻擊階段，不需使用攻擊卡進行攻擊。",
  [EVOLUTION_TRAITS.HIBERNATION]: "攻擊成功後，本階段無法被攻擊，第四回合的兩次攻擊階段分開計算。",
  [EVOLUTION_TRAITS.SCAVENGER]: "任何玩家死亡時獲得4血量，包含物種滅絕。",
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
