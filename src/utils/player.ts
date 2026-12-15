import { get, ref, set } from "firebase/database";
import { DB_PATH } from "../constants";
import { auth, database } from "../firebaseConfig";
import { useData } from "../services/firebaseHelpers";

import { IPlayer } from "../interfaces";

export const createPlayer = async (nickname: string) => {
  const id = auth.currentUser?.uid;
  if (!id) throw new Error("Player session is missing.");
  const player = ref(database, `${DB_PATH.PLAYERS}/${id}`);
  if ((await get(player)).exists()) return id;

  const createdAt = new Date().toISOString();

  await set(player, {
    id,
    createdAt,
    nickname,
  });

  return id;
};

export const usePlayer = (
  id?: string,
): { data: IPlayer | null; loading: boolean } => {
  return useData(`${DB_PATH.PLAYERS}/${id}`);
};

export const usePlayers = (): {
  data: { [key: string]: IPlayer } | null;
  loading: boolean;
} => {
  return useData(DB_PATH.PLAYERS);
};
