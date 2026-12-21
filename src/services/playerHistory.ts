import { get, ref, update } from "firebase/database";
import { DB_PATH, EVOLUTION_TRAITS } from "@/constants";
import { database } from "@/firebaseConfig";
import type { IPublicBattle, IPlayer } from "@/interfaces";
import { makeTradeReceipts } from "./hpTransfers";

type BattleLog = Partial<IPublicBattle> & {
  trait?: string;
  combatLogRef?: string;
  sourceId?: string;
  damage?: number;
};

export type PublicAuctionAward = {
  gameCreatedAt: string;
  playerId: string;
  timestamp: string;
  trait: EVOLUTION_TRAITS;
};

type TradeLog = {
  playerId?: string;
  trait?: EVOLUTION_TRAITS;
  type?: string;
  giverId?: string;
  receiverId?: string;
  amount?: number;
  timestamp?: string;
  gameCreatedAt?: string;
};

export async function syncPlayerHistory(gameCreatedAt: string) {
  const [battleSnapshot, tradeSnapshot] = await Promise.all(
    [DB_PATH.COMBAT_LOGS, DB_PATH.TRADING_LOGS].map((path) => get(ref(database, path))),
  );
  const [publicSnapshot, playersSnapshot, auctionSnapshot] = await Promise.all(
    [DB_PATH.PUBLIC_BATTLES, DB_PATH.PLAYERS, DB_PATH.PUBLIC_AUCTION_AWARDS]
      .map((path) => get(ref(database, path))),
  );
  const battles: Record<string, BattleLog> = battleSnapshot.val() ?? {};
  const published: Record<string, IPublicBattle> = publicSnapshot.val() ?? {};
  const trades: Record<string, TradeLog> = tradeSnapshot.val() ?? {};
  const players: Record<string, IPlayer> = playersSnapshot.val() ?? {};
  const publishedAwards: Record<string, PublicAuctionAward> = auctionSnapshot.val() ?? {};
  const updates: Record<string, unknown> = {};
  const effectsByBattle = new Map<string, BattleLog[]>();
  for (const effect of Object.values(battles)) {
    if (!effect.combatLogRef) continue;
    const effects = effectsByBattle.get(effect.combatLogRef) ?? [];
    effects.push(effect);
    effectsByBattle.set(effect.combatLogRef, effects);
  }

  for (const [key, log] of Object.entries(battles)) {
    const { attackerId, targetId, success, stageIndex, timestamp } = log;
    if (published[key] || log.gameCreatedAt !== gameCreatedAt ||
        !attackerId || !targetId || typeof success !== "boolean" ||
        typeof stageIndex !== "number" || !timestamp) continue;
    const effects = effectsByBattle.get(key) ?? [];
    const minion = effects.find((entry) =>
      entry.trait === EVOLUTION_TRAITS.LION_KING &&
      entry.sourceId && entry.sourceId !== attackerId && typeof entry.damage === "number",
    );
    updates[`${DB_PATH.PUBLIC_BATTLES}/${key}`] = {
      attackerId, targetId, success, stageIndex, timestamp, gameCreatedAt,
      ...((log.interrupted || effects.some((effect) => effect.trait === EVOLUTION_TRAITS.SHARP_SPIKES &&
        effect.sourceId === attackerId && effect.targetId === targetId)) && { interrupted: true }),
      ...(minion?.sourceId && {
        followUp: { attackerId: minion.sourceId, targetId, success: (minion.damage ?? 0) < 0 },
      }),
    };
  }
  for (const [key, log] of Object.entries(trades)) {
    const { giverId, receiverId, amount, timestamp, playerId, trait } = log;
    if (log.type === "auction-award") {
      if (!publishedAwards[key] && (!log.gameCreatedAt || log.gameCreatedAt === gameCreatedAt) &&
          playerId && players[playerId] && timestamp && trait &&
          Object.values(EVOLUTION_TRAITS).includes(trait)) {
        updates[`${DB_PATH.PUBLIC_AUCTION_AWARDS}/${key}`] = {
          timestamp, playerId, trait, gameCreatedAt,
        };
      }
      continue;
    }
    if (log.type !== "hp-transfer" || log.gameCreatedAt !== gameCreatedAt ||
        !giverId || !receiverId || !players[giverId] || !players[receiverId] ||
        typeof amount !== "number" || !timestamp ||
        (players[giverId].tradeHistory?.[key] && players[receiverId].tradeHistory?.[key])) continue;
    Object.assign(updates, makeTradeReceipts(key, giverId, receiverId, amount, timestamp, gameCreatedAt));
  }
  if (Object.keys(updates).length > 0) await update(ref(database), updates);
}
