import type { IPlayer, IGame, ITraitEffectLog } from "@/interfaces";
import { EVOLUTION_TRAITS, PLAYER_TYPE, SCAVENGER_HP_PER_DEATH } from "@/constants";

const BLOODTHIRSTY_ADDITIONAL_AMOUNT = 2;
const LION_KING_HEAL_AMOUNT = 3;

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
  receivedHealing: Record<string, number>,
  traitsTriggered: ITraitEffectLog[],
) => {
  if (amount <= 0) return;
  for (const parasite of Object.values(allPlayers)) {
    if (parasite.id === hostId || parasite.isDead || parasite.hp <= 0 ||
        parasite.parasiticTargetId !== hostId ||
        !parasite.evolutionCards?.includes(EVOLUTION_TRAITS.PARASITIC)) continue;
    parasite.hp += amount;
    receivedHealing[parasite.id] = (receivedHealing[parasite.id] ?? 0) + amount;
    traitsTriggered.push({
      trait: EVOLUTION_TRAITS.PARASITIC,
      sourceId: parasite.id,
      targetId: hostId,
      damage: -amount,
    });
  }
};

type ShareAttackHealing = (
  hostId: string,
  amount: number,
  effects: ITraitEffectLog[],
) => void;

const triggerSharpSpikesTrait = (
  attacker: IPlayer,
  target: IPlayer,
  sharpSpikesLosses: Record<string, number>,
): void => {
  if (target.evolutionCards?.includes(EVOLUTION_TRAITS.SHARP_SPIKES)) {
    const hpBefore = attacker.hp;
    attacker.hp = Math.max(0, attacker.hp - 2);
    const hpLost = hpBefore - attacker.hp;
    sharpSpikesLosses[attacker.id] =
      (sharpSpikesLosses[attacker.id] ?? 0) + hpLost;
  }
};

const triggerBloodthirstyTrait = (
  updatedAttacker: IPlayer,
  updatedTarget: IPlayer,
  success: boolean,
  traitsTriggered: ITraitEffectLog[],
): void => {
  if (
    updatedAttacker.evolutionCards?.includes(EVOLUTION_TRAITS.BLOODTHIRSTY) ||
    updatedTarget.evolutionCards?.includes(EVOLUTION_TRAITS.BLOODTHIRSTY)
  ) {
    const victor = success ? updatedAttacker : updatedTarget;
    const loser = success ? updatedTarget : updatedAttacker;

    victor.hp += BLOODTHIRSTY_ADDITIONAL_AMOUNT;
    loser.hp = Math.max(0, loser.hp - BLOODTHIRSTY_ADDITIONAL_AMOUNT);

    traitsTriggered.push({
      trait: EVOLUTION_TRAITS.BLOODTHIRSTY,
      sourceId: victor.id,
      targetId: loser.id,
      damage: BLOODTHIRSTY_ADDITIONAL_AMOUNT,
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

const triggerHibernationTrait = (updatedAttacker: IPlayer): void => {
  if (updatedAttacker.evolutionCards?.includes(EVOLUTION_TRAITS.HIBERNATION)) {
    updatedAttacker.protected = true;
  }
};

const triggerTailRegrowthTrait = (
  updatedAttacker: IPlayer,
  updatedTarget: IPlayer,
  traitsTriggered: ITraitEffectLog[],
  isMinionCombat: boolean = false,
): void => {
  const tailTraitUsed = isMinionCombat
    ? updatedTarget.hasUsedMinionTailRegrowth
    : updatedTarget.hasUsedTailRegrowth;
  if (
    updatedTarget.evolutionCards?.includes(EVOLUTION_TRAITS.TAIL_REGROWTH) &&
    tailTraitUsed
  ) {
    if (isMinionCombat) updatedTarget.hasUsedMinionTailRegrowth = false;
    else updatedTarget.hasUsedTailRegrowth = false;
    traitsTriggered.push({
      trait: EVOLUTION_TRAITS.TAIL_REGROWTH,
      sourceId: updatedAttacker.id,
      targetId: updatedTarget.id,
      damage: 0,
    });
  }
};

export const applyScavengerDeaths = (
  players: Record<string, IPlayer>,
  deaths: readonly string[],
  traitsTriggered: ITraitEffectLog[] = [],
) => {
  for (const player of Object.values(players)) {
    if (player.isDead || player.hp <= 0 ||
        !player.evolutionCards?.includes(EVOLUTION_TRAITS.SCAVENGER)) continue;

    for (const deadId of new Set(deaths)) {
      player.hp += SCAVENGER_HP_PER_DEATH;
      traitsTriggered.push({
        trait: EVOLUTION_TRAITS.SCAVENGER,
        sourceId: player.id,
        targetId: deadId,
        damage: -SCAVENGER_HP_PER_DEATH,
      });
    }
  }
};

/**
 * Apply evolution trait effects that occur before the combat result is determined.
 * Example: SHARP_SPIKES — attacker takes damage before attacking.
 */
const applyPreOutcomeEffects = (
  updatedAttacker: IPlayer,
  updatedTarget: IPlayer,
  sharpSpikesLosses: Record<string, number>,
) => {
  triggerSharpSpikesTrait(updatedAttacker, updatedTarget, sharpSpikesLosses);
};

/**
 * Apply evolution trait effects that occur after combat.
 */
const applyAfterCombatEffects = (
  updatedAttacker: IPlayer,
  updatedTarget: IPlayer,
  success: boolean,
  traitsTriggered: ITraitEffectLog[],
  onAttackHealing?: () => void,
) => {
  triggerBloodthirstyTrait(
    updatedAttacker,
    updatedTarget,
    success,
    traitsTriggered,
  );
  updateDeathStatus(updatedAttacker);
  updateDeathStatus(updatedTarget);
  onAttackHealing?.();
  triggerDeadlyPoisonTrait(updatedAttacker, updatedTarget, traitsTriggered);
  if (success && !updatedAttacker.isDead) triggerHibernationTrait(updatedAttacker);
};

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
} => {
  // Record all players' hp at begging of combat
  const previouslyAlive = new Set(
    Object.values(allPlayers).filter((player) => !player.isDead && player.hp > 0).map((player) => player.id),
  );
  const previousHp: Record<string, number> = {};
  Object.keys(allPlayers).forEach((id) => {
    previousHp[id] = allPlayers[id].hp;
  });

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
    };
  }

  const sharpSpikesLosses: Record<string, number> = {};
  const sharedAttackHealing: Record<string, number> = {};
  const receivedHealing: Record<string, number> = {};
  const shareAttackHealing: ShareAttackHealing = (hostId, amount, effects) => {
    sharedAttackHealing[hostId] = (sharedAttackHealing[hostId] ?? 0) + amount;
    shareParasiticHealing(allPlayers, hostId, amount, receivedHealing, effects);
  };

  // Main combat resolution.
  const result = resolveDirectCombat(
    attacker,
    target,
    game.maxElementCount,
    game.damage,
    allPlayers,
    game,
    sharpSpikesLosses,
    shareAttackHealing,
  );

  const minion = result.attacker.evolutionCards?.includes(EVOLUTION_TRAITS.LION_KING)
    ? allPlayers[result.attacker.minionId ?? ""]
    : undefined;
  if (minion && !minion.isDead && minion.hp > 0 &&
      minion.id !== attacker.id && minion.id !== target.id &&
      !result.attacker.isDead && !result.target.isDead && !result.target.protected) {
    const followUp = resolveDirectCombat(
      minion, result.target, game.maxElementCount, game.damage,
      allPlayers, game, sharpSpikesLosses, shareAttackHealing, true,
    );

    if (followUp.success && !followUp.attacker.isDead) {
      const transferredHp = Math.min(LION_KING_HEAL_AMOUNT, followUp.attacker.hp);
      result.attacker.hp += transferredHp;
      followUp.attacker.hp -= transferredHp;
      updateDeathStatus(followUp.attacker);
      result.traitsTriggered.push({
        trait: EVOLUTION_TRAITS.LION_KING,
        sourceId: attacker.id,
        targetId: target.id,
        damage: -transferredHp,
      });
    }

    if (!followUp.interruptedBySpikes) {
      result.traitsTriggered.push({
        trait: EVOLUTION_TRAITS.LION_KING,
        sourceId: minion.id,
        targetId: target.id,
        damage: followUp.success ? -followUp.damageDealt : followUp.damageDealt,
      });
    }
    result.traitsTriggered.push(...followUp.traitsTriggered);
    allPlayers[minion.id] = { ...followUp.attacker, isResting: minion.isResting ?? false };
    result.target = followUp.target;
  }

  allPlayers[attacker.id] = result.attacker;
  allPlayers[target.id] = result.target;
  const deaths = [...previouslyAlive].filter((id) => allPlayers[id].isDead);
  applyScavengerDeaths(allPlayers, deaths, result.traitsTriggered);

  // Keep the existing settlement for other gains, excluding healing already copied.
  const remainingHealing = Object.values(allPlayers).map((player) => ({
    id: player.id,
    amount: player.hp - (previousHp[player.id] ?? 0) +
      (sharpSpikesLosses[player.id] ?? 0) -
      (sharedAttackHealing[player.id] ?? 0) - (receivedHealing[player.id] ?? 0),
  }));
  for (const { id, amount } of remainingHealing) {
    shareParasiticHealing(allPlayers, id, amount, receivedHealing, result.traitsTriggered);
  }

  return {
    ...result,
    players: allPlayers,
  };
};

const resolveDirectCombat = (
  attacker: IPlayer,
  target: IPlayer,
  maxElementCount: number,
  damage: number,
  allPlayers: { [key: string]: IPlayer },
  game: IGame,
  sharpSpikesLosses: Record<string, number>,
  shareAttackHealing: ShareAttackHealing,
  isMinionCombat: boolean = false,
) => {
  const playerCount = Object.keys(allPlayers).length;
  const updatedAttacker = { ...attacker };
  const updatedTarget = { ...target };
  // Effects can affect the defender or another participant before this strike ends.
  allPlayers[attacker.id] = updatedAttacker;
  allPlayers[target.id] = updatedTarget;

  const traitsTriggered: ITraitEffectLog[] = [];

  const tailTraitUsed = isMinionCombat
    ? target.hasUsedMinionTailRegrowth
    : target.hasUsedTailRegrowth;

  applyPreOutcomeEffects(updatedAttacker, updatedTarget, sharpSpikesLosses);
  if (updatedAttacker.hp === 0) {
    updateDeathStatus(updatedAttacker);
    updatedAttacker.isResting = true;
    const damageDealt = attacker.hp;
    traitsTriggered.push({
      trait: EVOLUTION_TRAITS.SHARP_SPIKES,
      sourceId: attacker.id,
      targetId: target.id,
      damage: damageDealt,
    });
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

  const elementValid = _canAttackBasedOnElement(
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

  updatedAttacker.hasFought = true;
  updatedTarget.hasFought = true;
  updatedAttacker.isResting = true;

  const success = canWin && !updatedTarget.protected;

  if (success) {
    const hpBeforeReward = updatedAttacker.hp;
    updatedAttacker.hp += damage;
    // Check if target used TAIL_REGROWTH trait
    triggerTailRegrowthTrait(updatedAttacker, updatedTarget, traitsTriggered, isMinionCombat);
    if (
      !(
        updatedTarget.evolutionCards?.includes(
          EVOLUTION_TRAITS.TAIL_REGROWTH,
        ) && tailTraitUsed
      )
    ) {
      // Normal damage application
      updatedTarget.hp = Math.max(0, updatedTarget.hp - damage);
      updatedTarget.protected = game.round === undefined || game.round <= 2;
      updateDeathStatus(updatedTarget);
    }

    applyAfterCombatEffects(
      updatedAttacker,
      updatedTarget,
      success,
      traitsTriggered,
      () => {
        // A surviving minion's shared reward excludes the portion paid to the Lion King.
        const transfer = isMinionCombat && !isDeadlyPoisonTriggered(updatedTarget)
          ? Math.min(LION_KING_HEAL_AMOUNT, updatedAttacker.hp)
          : 0;
        shareAttackHealing(attacker.id, updatedAttacker.hp - hpBeforeReward - transfer, traitsTriggered);
      },
    );
  } else {
    // Attack failed - attacker takes damage, target gains HP
    updatedAttacker.hp = Math.max(0, updatedAttacker.hp - damage);
    updatedAttacker.protected = game.round === undefined || game.round <= 2;
    updateDeathStatus(updatedAttacker);

    updatedTarget.hp += damage;

    applyAfterCombatEffects(
      updatedAttacker,
      updatedTarget,
      success,
      traitsTriggered,
    );
  }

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
  [PLAYER_TYPE.ELECTRIC]: null, // electric can attack everyone
};

const _canAttackBasedOnElement = (
  attacker: IPlayer,
  target: IPlayer,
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
