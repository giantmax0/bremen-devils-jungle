import { GAME_FULL, reservePlayerSeat } from "./player";

const dummyNames = [
  "Alice",
  "Bob",
  "Charlie",
  "David",
  "Eve",
  "Frank",
  "Grace",
  "Hank",
  "Ivy",
  "Jack",
  "Karl",
  "Lily",
  "Mike",
  "Nancy",
];

export async function createDummyPlayer(playerCount: number) {
  try {
    const nickname = dummyNames[playerCount] ?? `測試玩家 ${playerCount + 1}`;
    await reservePlayerSeat(nickname);
    return true;
  } catch (error) {
    if (error instanceof Error && error.message === GAME_FULL) return false;
    throw error;
  }
}
