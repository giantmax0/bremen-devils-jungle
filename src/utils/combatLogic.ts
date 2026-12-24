import type { IBattleOutcome, IPlayer, IGame, ITraitEffectLog } from "@/interfaces";
import { EVOLUTION_TRAITS, PLAYER_TYPE, SCAVENGER_HP_PER_DEATH } from "@/constants";

const BLOODTHIRSTY_ADDITIONAL_AMOUNT = 2;
const LION_KING_HEAL_AMOUNT = 3;
const KILL_REWARD_HP = 3;

export interface KillReward {
  killerId: string;
  victimId: string;
  hp: number;
}

const awardKill = (killer: IPlayer, victimId: string, rewards: KillReward[]) => {
  if (killer.isDead || killer.hp <= 0 || killer.id === victimId) return;
  killer.hp += KILL_REWARD_HP;
  rewards.push({ killerId: killer.id, victimId, hp: KILL_REWARD_HP });
};

const updateDeathStatus = (player: IPlayer) => {
  if (player.hp <= 0) {
    player.hp = 0;
    player.isDead = true;
  }
};

/** Copy a resolved healing reward once, without cascading between parasites. */
const shareParasiticHealing = (
  allPlayers: Record<string, IPlayer>,
  hostId: string,
  amount: number,
  traitsTriggered: ITraitEffectLog[],
) => {
  if (amount <= 0) return;
  for (const parasite of Object.values(allPlayers)) {
    if (parasite.id === hostId || parasite.isDead || parasite.hp <= 0 ||
        parasite.parasiticTargetId !== hostId ||
        !parasite.evolutionCards?.includes(EVOLUTION_TRAITS.PARASITIC)) continue;
    parasite.hp += amount;
    traitsTriggered.push({
      trait: EVOLUTION_TRAITS.PARASITIC,
      sourceId: parasite.id,
      targetId: hostId,
      damage: -amount,
    });
  }
};

const triggerSharpSpikesTrait = (attacker: IPlayer, target: IPlayer): void => {
  if (target.evolutionCards?.includes(EVOLUTION_TRAITS.SHARP_SPIKES)) {
    attacker.hp = Math.max(0, attacker.hp - 2);
  }
};

const triggerBloodthirstyTrait = (
  updatedAttacker: IPlayer,
  updatedTarget: IPlayer,
  success: boolean,
  traitsTriggered: ITraitEffectLog[],
  tailBlocksDamage: boolean,
): void => {
  if (success && updatedAttacker.evolutionCards?.includes(EVOLUTION_TRAITS.BLOODTHIRSTY)) {
    updatedAttacker.hp += BLOODTHIRSTY_ADDITIONAL_AMOUNT;
    if (!tailBlocksDamage) {
      updatedTarget.hp = Math.max(0, updatedTarget.hp - BLOODTHIRSTY_ADDITIONAL_AMOUNT);
    }

    traitsTriggered.push({
      trait: EVOLUTION_TRAITS.BLOODTHIRSTY,
      sourceId: updatedAttacker.id,
      targetId: updatedTarget.id,
      damage: BLOODTHIRSTY_ADDITIONAL_AMOUNT,
      ...(tailBlocksDamage && { note: "blocked-by-tail" }),
    });
  }
};

const isDeadlyPoisonTriggered = (target: IPlayer) =>
  target.hp === 0 && target.evolutionCards?.includes(EVOLUTION_TRAITS.DEADLY_POISON);

const triggerDeadlyPoisonTrait = (
  updatedAttacker: IPlayer,
  updatedTarget: IPlayer,
  traitsTriggered: ITraitEffectLog[],
): void => {
  if (isDeadlyPoisonTriggered(updatedTarget)) {
    const hpLost = updatedAttacker.hp;
    updatedAttacker.hp = 0;
    updateDeathStatus(updatedAttacker);

    traitsTriggered.push({
      trait: EVOLUTION_TRAITS.DEADLY_POISON,
      sourceId: updatedTarget.id,
      targetId: updatedAttacker.id,
      damage: hpLost,
    });
  }
};

const triggerHibernationTrait = (updatedAttacker: IPlayer, effects: ITraitEffectLog[]): void => {
  if (updatedAttacker.evolutionCards?.includes(EVOLUTION_TRAITS.HIBERNATION)) {
    updatedAttacker.protected = true;
    effects.push({ trait: EVOLUTION_TRAITS.HIBERNATION, sourceId: updatedAttacker.id,
      targetId: updatedAttacker.id, damage: 0 });
  }
};

const triggerTailRegrowthTrait = (
  updatedAttacker: IPlayer,
  updatedTarget: IPlayer,
  traitsTriggered: ITraitEffectLog[],
  isMinionCombat: boolean = false,
): void => {
  if (isMinionCombat) updatedTarget.hasUsedMinionTailRegrowth = false;
  else updatedTarget.hasUsedTailRegrowth = false;
  traitsTriggered.push({
    trait: EVOLUTION_TRAITS.TAIL_REGROWTH,
    sourceId: updatedAttacker.id,
    targetId: updatedTarget.id,
    damage: 0,
  });
};

export const applyScavengerDeaths = (
  players: Record<string, IPlayer>,
  deaths: readonly string[],
  traitsTriggered: ITraitEffectLog[] = [],
  recordHp?: (player: IPlayer) => void,
) => {
  for (const player of Object.values(players)) {
    if (player.isDead || player.hp <= 0 ||
        !player.evolutionCards?.includes(EVOLUTION_TRAITS.SCAVENGER)) continue;

    for (const deadId of new Set(deaths)) {
      player.hp += SCAVENGER_HP_PER_DEATH;
      recordHp?.(player);
      traitsTriggered.push({
        trait: EVOLUTION_TRAITS.SCAVENGER,
        sourceId: player.id,
        targetId: deadId,
        damage: -SCAVENGER_HP_PER_DEATH,
      });
    }
  }
};

export const resolveSpeciesExtinction = (
  caster: IPlayer,
  elementNumber: number,
  players: Record<string, IPlayer>,
) => {
  const traitsTriggered: ITraitEffectLog[] = [];
  const killRewards: KillReward[] = [];
  const deaths: string[] = [];
  const affected = Object.values(players).filter((player) =>
    !player.isDead && player.hp > 0 &&
    player.type !== PLAYER_TYPE.ELECTRIC && player.elementCount === elementNumber,
  );
  for (const player of affected) {
    player.hp = Math.max(0, player.hp - 5);
    updateDeathStatus(player);
    if (player.isDead) deaths.push(player.id);
  }
  for (const id of deaths) awardKill(caster, id, killRewards);
  applyScavengerDeaths(players, deaths, traitsTriggered);
  return {
    affectedIds: affected.map((player) => player.id),
    deaths,
    traitsTriggered,
    killRewards,
  };
};

/**
 * Apply evolution trait effects that occur after combat.
 */
const applyAfterCombatEffects = (
  updatedAttacker: IPlayer,
  updatedTarget: IPlayer,
  success: boolean,
  traitsTriggered: ITraitEffectLog[],
  tailBlocksDamage = false,
  onAttackHealing?: () => void,
) => {
  triggerBloodthirstyTrait(
    updatedAttacker,
    updatedTarget,
    success,
    traitsTriggered,
    tailBlocksDamage,
  );
  updateDeathStatus(updatedAttacker);
  updateDeathStatus(updatedTarget);
  onAttackHealing?.();
  triggerDeadlyPoisonTrait(updatedAttacker, updatedTarget, traitsTriggered);
  if (success && !updatedAttacker.isDead) triggerHibernationTrait(updatedAttacker, traitsTriggered);
};

type HpStep = { hp: number; reason: string };
type HpHistory = Record<string, HpStep[]>;

export const processCombatPhase = (
  attacker: IPlayer,
  target: IPlayer,
  allPlayers: { [key: string]: IPlayer },
  game: IGame,
): {
  success: boolean;
  reason: string;
  attacker: IPlayer;
  target: IPlayer;
  damageDealt: number;
  interruptedBySpikes?: boolean;
  players: { [key: string]: IPlayer };
  traitsTriggered: ITraitEffectLog[];
  killRewards: KillReward[];
  followUp?: IBattleOutcome;
  hpHistory?: HpHistory;
} => {
  const killRewards: KillReward[] = [];
  const previouslyAlive = new Set(
    Object.values(allPlayers).filter((player) => !player.isDead && player.hp > 0).map((player) => player.id),
  );

  // Prevent attacking dead players or attacking as a dead player
  if (attacker.isDead || attacker.hp <= 0 || attacker.isResting) {
    return {
      success: false,
      reason: "This player cannot attack again in this phase.",
      attacker,
      target,
      damageDealt: 0,
      players: allPlayers,
      traitsTriggered: [],
      killRewards,
    };
  }

  if (target.isDead || target.hp <= 0 || target.protected) {
    return {
      success: false,
      reason: "This player cannot be targeted.",
      attacker,
      target,
      damageDealt: 0,
      players: allPlayers,
      traitsTriggered: [],
      killRewards,
    };
  }

  // Prevent attacking your own minion if you are LION_KING
  if (
    attacker.evolutionCards?.includes(EVOLUTION_TRAITS.LION_KING) &&
    attacker.minionId === target.id
  ) {
    return {
      success: false,
      reason: "You cannot attack your own minion.",
      attacker,
      target,
      damageDealt: 0,
      players: allPlayers,
      traitsTriggered: [],
      killRewards,
    };
  }

  // Host-only history. Capture actual HP after each operation, including capped damage.
  const hpHistory: HpHistory = {};
  function recordHp(player: IPlayer, reason: string) {
    const values = hpHistory[player.id] ??= [];
    if (values[values.length - 1]?.hp !== player.hp) values.push({ hp: player.hp, reason });
  }
  const checkpoint = (reason: string) => Object.values(allPlayers).forEach(p => recordHp(p, reason));
  checkpoint("起始");
  // Main combat resolution.
  const result = resolveDirectCombat(
    attacker,
    target,
    game.maxElementCount,
    game.damage,
    allPlayers,
    game,
    killRewards,
    checkpoint,
  );

  const minion = result.attacker.evolutionCards?.includes(EVOLUTION_TRAITS.LION_KING)
    ? allPlayers[result.attacker.minionId ?? ""]
    : undefined;
  let followUpOutcome: IBattleOutcome | undefined;
  if (minion && !minion.isDead && minion.hp > 0 &&
      minion.id !== attacker.id && minion.id !== target.id &&
      !result.attacker.isDead && !result.target.isDead && !result.target.protected) {
    const followUp = resolveDirectCombat(
      minion, result.target, game.maxElementCount, game.damage,
      allPlayers, game, killRewards, checkpoint, result.attacker,
    );
    followUpOutcome = {
      attackerId: minion.id,
      targetId: target.id,
      success: followUp.success,
      ...(followUp.interruptedBySpikes && { interrupted: true }),
    };

    result.traitsTriggered.push({
      trait: EVOLUTION_TRAITS.LION_KING,
      sourceId: minion.id,
      targetId: target.id,
      damage: followUp.success ? -followUp.damageDealt : followUp.damageDealt,
      note: followUp.interruptedBySpikes ? "interrupted" : followUp.success ? "win" : "loss",
    });
    result.traitsTriggered.push(...followUp.traitsTriggered);
    if (followUp.success && !followUp.attacker.isDead) {
      const transferredHp = Math.min(LION_KING_HEAL_AMOUNT, followUp.attacker.hp);
      result.attacker.hp += transferredHp;
      followUp.attacker.hp -= transferredHp;
      updateDeathStatus(followUp.attacker);
      result.traitsTriggered.push({
        trait: EVOLUTION_TRAITS.LION_KING,
        sourceId: attacker.id,
        targetId: minion.id,
        damage: -transferredHp,
        note: "tribute",
      });
    }

    allPlayers[minion.id] = { ...followUp.attacker, isResting: minion.isResting ?? false };
    result.target = followUp.target;
  }

  allPlayers[attacker.id] = result.attacker;
  allPlayers[target.id] = result.target;
  const deaths = [...previouslyAlive].filter((id) => allPlayers[id].isDead);
  checkpoint("奉獻");
  applyScavengerDeaths(allPlayers, deaths, result.traitsTriggered, p => recordHp(p, "食腐"));

  return {
    ...result,
    players: allPlayers,
    killRewards,
    followUp: followUpOutcome,
    hpHistory,
  };
};

const resolveDirectCombat = (
  attacker: IPlayer,
  target: IPlayer,
  maxElementCount: number,
  damage: number,
  allPlayers: { [key: string]: IPlayer },
  game: IGame,
  killRewards: KillReward[],
  checkpoint: (reason: string) => void,
  lionKing?: IPlayer,
) => {
  const isMinionCombat = !!lionKing;
  const playerCount = Object.keys(allPlayers).length;
  const updatedAttacker = { ...attacker };
  const updatedTarget = { ...target };
  // Effects can affect the defender or another participant before this strike ends.
  allPlayers[attacker.id] = updatedAttacker;
  allPlayers[target.id] = updatedTarget;

  const traitsTriggered: ITraitEffectLog[] = [];

  triggerSharpSpikesTrait(updatedAttacker, updatedTarget);
  checkpoint("尖刺");
  const spikesDamage = attacker.hp - updatedAttacker.hp;
  if (spikesDamage > 0) {
    traitsTriggered.push({
      trait: EVOLUTION_TRAITS.SHARP_SPIKES,
      sourceId: target.id,
      targetId: attacker.id,
      damage: spikesDamage,
    });
  }
  if (updatedAttacker.hp === 0) {
    updateDeathStatus(updatedAttacker);
    updatedAttacker.isResting = true;
    const damageDealt = spikesDamage;
    return {
      success: false,
      attacker: updatedAttacker,
      target: updatedTarget,
      damageDealt,
      reason: "Attacker died to Sharp Spikes before attacking.",
      interruptedBySpikes: true,
      traitsTriggered,
    };
  }

  const elementValid = canWinByElement(
    attacker,
    target,
    maxElementCount,
    playerCount,
  );
  const attackerHasAdvantage = hasAmphibiousAdvantage(attacker, target);
  const targetHasAdvantage = hasAmphibiousAdvantage(target, attacker);
  const canWin =
    attackerHasAdvantage === targetHasAdvantage
      ? elementValid
      : attackerHasAdvantage;

  if (attackerHasAdvantage !== targetHasAdvantage) {
    const winner = attackerHasAdvantage ? attacker : target;
    const opponent = attackerHasAdvantage ? target : attacker;
    traitsTriggered.push({ trait: EVOLUTION_TRAITS.AMPHIBIOUS,
      sourceId: winner.id, targetId: opponent.id, damage: 0 });
  }

  updatedAttacker.hasFought = true;
  updatedTarget.hasFought = true;
  updatedAttacker.isResting = true;

  const success = canWin && !updatedTarget.protected;

  if (success) {
    const tailBlocksDamage = !!(
      target.evolutionCards?.includes(EVOLUTION_TRAITS.TAIL_REGROWTH) &&
      (isMinionCombat ? target.hasUsedMinionTailRegrowth : target.hasUsedTailRegrowth)
    );
    const hpBeforeReward = updatedAttacker.hp;
    updatedAttacker.hp += damage;
    if (tailBlocksDamage) {
      triggerTailRegrowthTrait(updatedAttacker, updatedTarget, traitsTriggered, isMinionCombat);
    } else {
      // Normal damage application
      updatedTarget.hp = Math.max(0, updatedTarget.hp - damage);
      updatedTarget.protected = game.round === undefined || game.round <= 2;
      updateDeathStatus(updatedTarget);
    }

    checkpoint(isMinionCombat ? "追擊" : "主攻");
    applyAfterCombatEffects(
      updatedAttacker,
      updatedTarget,
      success,
      traitsTriggered,
      tailBlocksDamage,
      () => {
        checkpoint("嗜血");
        // A surviving minion's shared reward excludes the portion paid to the Lion King.
        const transfer = isMinionCombat && !isDeadlyPoisonTriggered(updatedTarget)
          ? Math.min(LION_KING_HEAL_AMOUNT, updatedAttacker.hp)
          : 0;
        shareParasiticHealing(
          allPlayers,
          attacker.id,
          updatedAttacker.hp - hpBeforeReward - transfer,
          traitsTriggered,
        );
        checkpoint("寄生");
        if (updatedTarget.isDead) {
          awardKill(lionKing ?? updatedAttacker, updatedTarget.id, killRewards);
          checkpoint("擊殺");
        }
      },
    );
  } else {
    // Attack failed - attacker takes damage, target gains HP
    updatedAttacker.hp = Math.max(0, updatedAttacker.hp - damage);
    updatedAttacker.protected = game.round === undefined || game.round <= 2;
    updateDeathStatus(updatedAttacker);

    updatedTarget.hp += damage;
    checkpoint("防守");

    applyAfterCombatEffects(
      updatedAttacker,
      updatedTarget,
      success,
      traitsTriggered,
    );
  }

  checkpoint("劇毒");
  return {
    success,
    attacker: updatedAttacker,
    target: updatedTarget,
    damageDealt: damage,
    reason: success ? "Attack succeeded" : "Attack failed",
    traitsTriggered,
  };
};

// element combat rules
const FAILED_ATTACK_MAP = {
  [PLAYER_TYPE.FIRE]: PLAYER_TYPE.WATER,
  [PLAYER_TYPE.WATER]: PLAYER_TYPE.WOOD,
  [PLAYER_TYPE.WOOD]: PLAYER_TYPE.FIRE,
  [PLAYER_TYPE.ELECTRIC]: PLAYER_TYPE.ELECTRIC,
};

export const canWinByElement = (
  attacker: Pick<IPlayer, "type" | "elementCount">,
  target: Pick<IPlayer, "type" | "elementCount">,
  maxElementCount: number,
  playerCount: number,
) => {
  if (FAILED_ATTACK_MAP[attacker.type] === target.type) return false;

  if (attacker.type === target.type) {
    return _canAttackBasedOnElementCount(
      attacker.elementCount,
      target.elementCount,
      maxElementCount,
      playerCount,
    );
  }

  return true;
};

const _canAttackBasedOnElementCount = (
  attackerElementCount: number,
  targetElementCount: number,
  maxElementCount: number,
  playerCount?: number,
) => {
  if (playerCount === 12) {
    return (attackerElementCount % maxElementCount) + 1 !== targetElementCount;
  } else {
    return attackerElementCount - 1 === targetElementCount % maxElementCount;
  }
};

const hasAmphibiousAdvantage = (player: IPlayer, opponent: IPlayer) =>
  player.type === opponent.type &&
  (player.evolutionCards?.includes(EVOLUTION_TRAITS.AMPHIBIOUS) ?? false);
