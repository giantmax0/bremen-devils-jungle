import { GAME_FULL, reservePlayerSeat } from "./player";

export async function createDummyPlayer(playerCount: number) {
  try {
    await reservePlayerSeat(`測試玩家 ${playerCount + 1}`);
    return true;
  } catch (error) {
    if (error instanceof Error && error.message === GAME_FULL) return false;
    throw error;
  }
}
