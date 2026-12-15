import { get, ref, update } from "firebase/database";
import { DB_PATH, PLAYER_COUNT } from "../constants";
import { auth, database } from "../firebaseConfig";
import { useData } from "../services/firebaseHelpers";
import type { IPlayer, IPlayerSummary } from "../interfaces";

export const GAME_FULL = "GAME_FULL";

export async function reservePlayerSeat(nickname: string, ownerUid?: string) {
  const root = ref(database);
  if (ownerUid) {
    const existing = await get(ref(database, `registrations/${ownerUid}`));
    if (existing.exists()) return existing.val() as string;
  }

  const createdAt = new Date().toISOString();
  const admissionId = crypto.randomUUID();
  const roster = await get(ref(database, "roster"));
  for (let number = 1; number <= PLAYER_COUNT.MAX; number++) {
    const id = `p${number.toString().padStart(2, "0")}`;
    if (roster.hasChild(id)) continue;
    try {
      await update(root, {
        [`roster/${id}`]: { id, nickname, admissionId, ...(ownerUid && { ownerUid }) },
        [`players/${id}`]: { id, nickname, createdAt },
        ...(ownerUid && { [`registrations/${ownerUid}`]: id }),
      });
      return id;
    } catch (error) {
      if (!(error instanceof Error) || !/permission.denied/i.test(error.message)) throw error;
      if (ownerUid) {
        const existing = await get(ref(database, `registrations/${ownerUid}`));
        if (existing.exists()) return existing.val() as string;
      }
      if (!(await get(ref(database, `roster/${id}`))).exists()) throw error;
    }
  }
  throw new Error(GAME_FULL);
}

export const createPlayer = (nickname: string) => {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Player session is missing.");
  return reservePlayerSeat(nickname, uid);
};

export const usePlayer = (id?: string) => useData<IPlayer>(`${DB_PATH.PLAYERS}/${id}`);

export const usePlayers = () => useData<Record<string, IPlayer>>(DB_PATH.PLAYERS);

export const useRoster = () => useData<Record<string, IPlayerSummary>>("roster");
