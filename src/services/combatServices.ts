import { get, ref } from "firebase/database";
import { processCombatPhase, resolveSpeciesExtinction, type KillReward } from "@/utils/combatLogic";
import { updateData } from "@/services/firebaseHelpers";
import { DB_PATH, EVOLUTION_TRAITS, GAME_STAGE_TYPE, GAME_STAGES, GAME_STATUS } from "@/constants";
import { database } from "@/firebaseConfig";
import type { IPlayer, IGame, ITraitEffectLog } from "@/interfaces";
import { getStartingHp } from "@/utils/game";

export const COMBAT_CHANGED = "戰鬥狀態已更新，請重新選擇玩家。";

async function readCombatPlayers(expected: IGame) {
  const game = (await get(ref(database, DB_PATH.GAME))).val() as IGame | null;
  if (!game || game.status === GAME_STATUS.JOINING ||
      game.createdAt !== expected.createdAt || game.stageIndex !== expected.stageIndex ||
      game.status !== expected.status || game.combatRevision !== expected.combatRevision) {
    throw new Error(COMBAT_CHANGED);
  }
  return (await get(ref(database, DB_PATH.PLAYERS))).val() as Record<string, IPlayer> | null;
}

function makeCombatWrite(game: IGame, log: Record<string, unknown>) {
  const key = `combat-${crypto.randomUUID()}`;
  const revision = (game.combatRevision ?? 0) + 1;
  const timestamp = new Date().toISOString();
  const updates: Record<string, unknown> = {
    [`${DB_PATH.GAME}/combatRevision`]: revision,
    [`${DB_PATH.COMBAT_LOGS}/${key}`]: {
      ...log,
      timestamp,
      revision,
      gameCreatedAt: game.createdAt,
      stageIndex: game.stageIndex,
      gameStatus: game.status,
    },
  };
  return { key, timestamp, updates };
}

async function writeCombat(updates: Record<string, unknown>) {
  try {
    await updateData("/", updates);
  } catch (error) {
    if (error instanceof Error && /permission.denied/i.test(error.message)) {
      throw new Error(COMBAT_CHANGED);
    }
    throw error;
  }
}

function addPlayerChanges(
  updates: Record<string, unknown>,
  players: Record<string, IPlayer>,
  previousPlayers: Record<string, IPlayer>,
) {
  for (const player of Object.values(players)) {
    const previous = previousPlayers[player.id];
    for (const [field, value] of Object.entries(player)) {
      if (value !== previous?.[field as keyof IPlayer]) {
        updates[`players/${player.id}/${field}`] = value;
      }
    }
    if (previous?.protected !== player.protected) {
      updates[`roster/${player.id}/protected`] = !!player.protected;
    }
    if (previous?.isDead !== player.isDead) {
      updates[`roster/${player.id}/isDead`] = player.isDead;
    }
  }
}

function addEffectLogs(
  updates: Record<string, unknown>,
  combatLogRef: string,
  traits: ITraitEffectLog[],
  killRewards: KillReward[],
  stageIndex: number,
) {
  const timestamp = new Date().toISOString();
  for (const effect of traits) {
    updates[`${DB_PATH.COMBAT_LOGS}/trait-${crypto.randomUUID()}`] = {
      timestamp,
      type: "trait-effect",
      combatLogRef,
      stageIndex,
      ...effect,
    };
  }
  for (const reward of killRewards) {
    updates[`${DB_PATH.COMBAT_LOGS}/kill-${crypto.randomUUID()}`] = {
      timestamp,
      type: "kill-reward",
      combatLogRef,
      stageIndex,
      ...reward,
    };
  }
}

export const handlePlayerAttack = async (
  attacker: IPlayer,
  target: IPlayer,
  game: IGame,
) => {
  const players = await readCombatPlayers(game);
  const currentAttacker = players?.[attacker.id];
  const currentTarget = players?.[target.id];
  if (!currentAttacker || !currentTarget ||
      currentAttacker.hp !== attacker.hp || currentTarget.hp !== target.hp ||
      currentAttacker.isResting || currentAttacker.isDead ||
      currentTarget.protected || currentTarget.isDead) {
    throw new Error(COMBAT_CHANGED);
  }

  const result = processCombatPhase(
    currentAttacker,
    {
      ...currentTarget,
      hasUsedTailRegrowth: target.hasUsedTailRegrowth ?? false,
      hasUsedMinionTailRegrowth: target.hasUsedMinionTailRegrowth ?? false,
    },
    Object.fromEntries(Object.values(players ?? {}).map((player) => [player.id, { ...player }])),
    game,
  );
  if (!result.damageDealt) throw new Error(result.reason);

  const { key, timestamp, updates } = makeCombatWrite(game, {
    attackerId: attacker.id,
    targetId: target.id,
    success: result.success,
    damage: result.damageDealt,
    ...(result.followUp && { followUp: result.followUp }),
    ...(result.interruptedBySpikes && { interrupted: true }),
  });
  updates[`${DB_PATH.PUBLIC_BATTLES}/${key}`] = {
    attackerId: attacker.id,
    targetId: target.id,
    success: result.success,
    stageIndex: game.stageIndex,
    gameCreatedAt: game.createdAt,
    timestamp,
    ...(result.interruptedBySpikes && { interrupted: true }),
    ...(result.followUp && { followUp: result.followUp }),
  };
  addPlayerChanges(updates, result.players, players ?? {});
  const deathIds = [target.id, attacker.id, result.followUp?.attackerId].filter(
    (id): id is string => !!id && result.players[id]?.isDead && !players?.[id]?.isDead,
  );
  deathIds.forEach((id, order) => {
    updates[`players/${id}/death`] = { timestamp, stageIndex: game.stageIndex, order };
  });
  addEffectLogs(updates, key, result.traitsTriggered, result.killRewards, game.stageIndex);
  await writeCombat(updates);
  // Keep the exact pre-combat snapshot for the host, without writing it to Firebase.
  const participants = new Set([attacker.id, target.id, result.followUp?.attackerId]);
  const before = Object.values(players ?? {}).filter(p =>
    participants.has(p.id) || result.players[p.id].hp !== p.hp ||
    result.traitsTriggered.some(e => e.sourceId === p.id &&
      (e.trait === EVOLUTION_TRAITS.SCAVENGER || e.trait === EVOLUTION_TRAITS.PARASITIC))
  ).sort((a, b) => a.number - b.number);
  return { ...result, before };
};

export async function executeSpeciesExtinction(game: IGame, casterId: string, elementNumber: number) {
  if (game.status !== GAME_STATUS.IN_PROGRESS || game.speciesExtinctionUsed ||
      GAME_STAGES[game.stageIndex]?.type !== GAME_STAGE_TYPE.DISCUSSION ||
      ![1, 2, 3, 4].includes(elementNumber)) {
    throw new Error("目前無法使用物種消亡。");
  }
  const previousPlayers = (await readCombatPlayers(game)) ?? {};
  const players = Object.fromEntries(
    Object.values(previousPlayers).map((player) => [player.id, { ...player }]),
  );
  const caster = players[casterId];
  if (!caster || caster.isDead || caster.hp <= 0 ||
      !caster.evolutionCards?.includes(EVOLUTION_TRAITS.SPECIES_EXTINCTION)) {
    throw new Error("請選擇仍存活的物種消亡持有者。");
  }
  const result = resolveSpeciesExtinction(caster, elementNumber, players);
  const { key, timestamp, updates } = makeCombatWrite(game, {
    type: "species-extinction",
    casterId,
    elementNumber,
    affectedIds: result.affectedIds,
    affectedCount: result.affectedIds.length,
    deathCount: result.deaths.length,
  });
  updates[`${DB_PATH.GAME}/speciesExtinctionUsed`] = true;
  addPlayerChanges(updates, players, previousPlayers);
  for (const id of result.deaths) {
    updates[`players/${id}/death`] = { timestamp, stageIndex: game.stageIndex, order: 0 };
  }
  addEffectLogs(updates, key, result.traitsTriggered, result.killRewards, game.stageIndex);
  await writeCombat(updates);
  return result;
}

export async function resetCombatState(game: IGame, expectedPlayerCount: number) {
  const players = Object.values((await readCombatPlayers(game)) ?? {});
  if (players.length === 0 || players.length !== expectedPlayerCount) {
    throw new Error(COMBAT_CHANGED);
  }
  const hp = getStartingHp(players.length);
  const { updates } = makeCombatWrite(game, {
    type: "combat-reset",
    hp,
    playerCount: players.length,
  });
  for (const { id } of players) {
    const path = `players/${id}`;
    updates[`${path}/hp`] = hp;
    updates[`${path}/isResting`] = false;
    updates[`${path}/protected`] = false;
    updates[`${path}/isPassed`] = false;
    updates[`${path}/isDead`] = false;
    updates[`${path}/death`] = null;
    updates[`roster/${id}/protected`] = false;
    updates[`roster/${id}/isDead`] = false;
    updates[`${path}/hasFought`] = false;
  }
  await writeCombat(updates);
}
