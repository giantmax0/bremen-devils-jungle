import { get, ref } from "firebase/database";
import { processCombatPhase } from "@/utils/combatLogic";
import { updateData } from "@/services/firebaseHelpers";
import { DB_PATH, GAME_STATUS } from "@/constants";
import { database } from "@/firebaseConfig";
import type { IPlayer, IGame } from "@/interfaces";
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
  const updates: Record<string, unknown> = {
    [`${DB_PATH.GAME}/combatRevision`]: revision,
    [`${DB_PATH.COMBAT_LOGS}/${key}`]: {
      ...log,
      timestamp: new Date().toISOString(),
      revision,
      gameCreatedAt: game.createdAt,
      stageIndex: game.stageIndex,
      gameStatus: game.status,
    },
  };
  return { key, updates };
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

  const timestamp = new Date().toISOString();
  const { key, updates } = makeCombatWrite(game, {
    attackerId: attacker.id,
    targetId: target.id,
    success: result.success,
    damage: result.damageDealt,
  });
  for (const player of Object.values(result.players)) {
    const previous = players?.[player.id];
    for (const [field, value] of Object.entries(player)) {
      if (value !== previous?.[field as keyof IPlayer]) {
        updates[`players/${player.id}/${field}`] = value;
      }
    }
    if (previous?.isDead !== player.isDead) {
      updates[`roster/${player.id}/isDead`] = player.isDead;
    }
  }
  for (const effect of result.traitsTriggered) {
    updates[`${DB_PATH.COMBAT_LOGS}/trait-${crypto.randomUUID()}`] = {
      timestamp,
      type: "trait-effect",
      combatLogRef: key,
      ...effect,
    };
  }
  await writeCombat(updates);
  return result;
};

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
    updates[`roster/${id}/isDead`] = false;
    updates[`${path}/hasFought`] = false;
  }
  await writeCombat(updates);
}
