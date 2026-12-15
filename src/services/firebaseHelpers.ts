import { useEffect, useState } from "react";
import { get, increment, onValue, ref, update } from "firebase/database";
import { database } from "../firebaseConfig";
import { EVOLUTION_TRAITS, SCAVENGER_HP_PER_DEATH } from "../constants";
import type { IPlayer } from "../interfaces";

// Generic function to update data
export const updateData = async <T>(
  path: string,
  data: Partial<T>,
): Promise<void> => {
  const player = /^players\/([^/]+)$/.exec(path);
  const publicChanges = data as { isDead?: boolean };
  if (player && publicChanges.isDead !== undefined) {
    const changes: Record<string, unknown> = Object.fromEntries(
      Object.entries(data).map(([key, value]) => [`${path}/${key}`, value]),
    );
    changes[`roster/${player[1]}/isDead`] = publicChanges.isDead;
    if (publicChanges.isDead) {
      const previous = (await get(ref(database, "players"))).val() as Record<string, IPlayer> | null;
      const deceased = previous?.[player[1]];
      if (deceased && !deceased.isDead && deceased.hp > 0) {
        for (const teammate of Object.values(previous ?? {})) {
          if (teammate.id !== deceased.id && !teammate.isDead && teammate.hp > 0 &&
              teammate.evolutionCards?.includes(EVOLUTION_TRAITS.SCAVENGER)) {
            changes[`players/${teammate.id}/hp`] = increment(SCAVENGER_HP_PER_DEATH);
          }
        }
      }
    }
    await update(ref(database), changes);
    return;
  }
  await update(ref(database, path), data);
};

// Hook to fetch and listen for data changes
export const useData = <T>(path?: string) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const dbRef = ref(database, path); // Listen to the <path> node

    // Listen for changes
    const unsubscribe = onValue(
      dbRef,
      (snapshot) => {
        setLoading(false);
        setError(null);
        setData(snapshot.exists() ? (snapshot.val() as T) : null);
      },
      (readError) => {
        setLoading(false);
        setData(null);
        setError(readError);
      },
    );

    return () => unsubscribe(); // Cleanup listener
  }, [path]);

  return { data, loading, error };
};
