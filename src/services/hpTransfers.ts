import { get, increment, ref, update } from "firebase/database";
import { DB_PATH, GAME_STAGE_TYPE, GAME_STAGES, GAME_STATUS } from "@/constants";
import { database } from "@/firebaseConfig";
import type { IGame, IPlayer } from "@/interfaces";

export const TRADE_RECEIVE_LIMIT = 10;

export function getMaxHpTransfer(giver: IPlayer, receiver: IPlayer) {
  return Math.max(
    0,
    Math.min(giver.hp - 1, TRADE_RECEIVE_LIMIT - (receiver.tradeReceivedHp ?? 0)),
  );
}

export async function transferHp(game: IGame, giverId: string, receiverId: string, amount: number) {
  const [gameSnapshot, playersSnapshot] = await Promise.all([
    get(ref(database, DB_PATH.GAME)),
    get(ref(database, DB_PATH.PLAYERS)),
  ]);
  const currentGame = gameSnapshot.val() as IGame | null;
  if (!currentGame || currentGame.status !== GAME_STATUS.IN_PROGRESS ||
      currentGame.createdAt !== game.createdAt || currentGame.stageIndex !== game.stageIndex ||
      GAME_STAGES[currentGame.stageIndex]?.type !== GAME_STAGE_TYPE.DISCUSSION) {
    throw new Error("只有討論階段可以交易血量。");
  }

  const players = playersSnapshot.val() as Record<string, IPlayer> | null;
  const giver = players?.[giverId];
  const receiver = players?.[receiverId];
  if (!giver || !receiver || giverId === receiverId ||
      giver.isDead || receiver.isDead || giver.hp <= 0 || receiver.hp <= 0) {
    throw new Error("請選擇兩位不同的存活玩家。");
  }
  const max = getMaxHpTransfer(giver, receiver);
  if (!Number.isInteger(amount) || amount < 1 || amount > max) {
    throw new Error(`目前最多可轉 ${max} 血，請調整數量。`);
  }

  const receivedTotal = (receiver.tradeReceivedHp ?? 0) + amount;
  const key = `transfer-${crypto.randomUUID()}`;
  const timestamp = new Date().toISOString();
  await update(ref(database), {
    [`${DB_PATH.PLAYERS}/${giverId}/hp`]: increment(-amount),
    [`${DB_PATH.PLAYERS}/${receiverId}/hp`]: increment(amount),
    [`${DB_PATH.PLAYERS}/${receiverId}/tradeReceivedHp`]: increment(amount),
    ...makeTradeReceipts(key, giverId, receiverId, amount, timestamp, currentGame.createdAt),
    [`${DB_PATH.TRADING_LOGS}/${key}`]: {
      type: "hp-transfer",
      timestamp,
      gameCreatedAt: currentGame.createdAt,
      stageIndex: currentGame.stageIndex,
      giverId,
      receiverId,
      amount,
      receivedTotal,
      description: `${giver.number} 號 ${giver.nickname} 給 ${receiver.number} 號 ${receiver.nickname} ${amount} 血。接收者本局累計收到 ${receivedTotal}／${TRADE_RECEIVE_LIMIT} 血。`,
    },
  });
}

export function makeTradeReceipts(
  key: string, giverId: string, receiverId: string, amount: number,
  timestamp: string, gameCreatedAt: string,
) {
  const common = { amount, timestamp, gameCreatedAt };
  return {
    [`${DB_PATH.PLAYERS}/${giverId}/tradeHistory/${key}`]: {
      ...common, otherPlayerId: receiverId, direction: "sent",
    },
    [`${DB_PATH.PLAYERS}/${receiverId}/tradeHistory/${key}`]: {
      ...common, otherPlayerId: giverId, direction: "received",
    },
  };
}
