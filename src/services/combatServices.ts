import { processCombatPhase } from "@/utils/combatLogic";
import { updateData } from "@/services/firebaseHelpers";
import { DB_PATH } from "@/constants";
import type { IPlayer, IGame } from "@/interfaces";

export const handlePlayerAttack = async (
  attacker: IPlayer,
  target: IPlayer,
  players: Record<string, IPlayer>,
  game: IGame,
) => {
  const result = processCombatPhase(attacker, target, Object.fromEntries(
    Object.values(players).map((player) => [player.id, { ...player }]),
  ), game);
  if (!result.damageDealt) throw new Error(result.reason);

  const combatLogKey = `combat-${crypto.randomUUID()}`;
  const timestamp = new Date().toISOString();
  const updates: Record<string, unknown> = {
    [`${DB_PATH.COMBAT_LOGS}/${combatLogKey}`]: {
      timestamp,
      attackerId: attacker.id,
      targetId: target.id,
      success: result.success,
      damage: result.damageDealt,
    },
  };
  for (const player of Object.values(result.players)) {
    if (JSON.stringify(players[player.id]) === JSON.stringify(player)) continue;
    updates[`players/${player.id}`] = player;
    updates[`roster/${player.id}/isDead`] = player.isDead;
  }
  for (const effect of result.traitsTriggered) {
    updates[`${DB_PATH.COMBAT_LOGS}/trait-${crypto.randomUUID()}`] = {
      timestamp,
      type: "trait-effect",
      combatLogRef: combatLogKey,
      ...effect,
    };
  }
  await updateData("/", updates);
  return result;
};
