import { push, ref, runTransaction } from "firebase/database";
import { DB_PATH, PLAYER_COUNT } from "../constants";
import { database } from "../firebaseConfig";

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

export async function createDummyPlayer() {
  const playersRef = ref(database, DB_PATH.PLAYERS);
  const id = push(playersRef).key;
  if (!id) throw new Error("Could not generate a test player ID.");

  const createdAt = new Date().toISOString();
  const result = await runTransaction(
    playersRef,
    (players) => {
      const count = Object.keys(players ?? {}).length;
      if (count >= PLAYER_COUNT.MAX) return;

      // A test player has its own identity instead of claiming the staff UID.
      return {
        ...players,
        [id]: { id, createdAt, nickname: dummyNames[count] },
      };
    },
    { applyLocally: false },
  );

  return result.committed;
}
