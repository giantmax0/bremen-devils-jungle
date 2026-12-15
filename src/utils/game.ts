import {
  CORE_PLAYER_TYPES,
  DB_PATH,
  GAME_STAGES,
  GAME_STATUS,
  OPTIONAL_PLAYER_TYPE,
  PLAYER_TYPE,
} from "../constants";

import { ref, update } from "firebase/database";
import { database } from "../firebaseConfig";
import { useData } from "../services/firebaseHelpers";

import { IGame, IPlayer } from "../interfaces";

import { usePlayers } from "./player";

const clearedGameData = {
  [DB_PATH.COMBAT_LOGS]: null,
  [DB_PATH.TRADING_LOGS]: null,
  [DB_PATH.PLAYERS]: null,
  roster: null,
  registrations: null,
  reconnectTokens: null,
  reconnectClaims: null,
};

export const createGame = () =>
  update(ref(database), {
    ...clearedGameData,
    [DB_PATH.GAME]: {
      createdAt: new Date().toISOString(),
      status: GAME_STATUS.JOINING,
    },
  });

export const resetGame = () =>
  update(ref(database), { ...clearedGameData, [DB_PATH.GAME]: null });

const getStartingHp = (playerCount: number) => {
  if (playerCount === 10 || playerCount === 11) return 20;
  if (playerCount === 12) return 23;
  return 25;
};

export const resetCombatState = (players: Record<string, IPlayer>) => {
  const playerList = Object.values(players);
  const initialHp = getStartingHp(playerList.length);
  const updates: Record<string, number | boolean> = {};
  for (const player of playerList) {
    const path = `players/${player.id}`;
    updates[`${path}/hp`] = initialHp;
    updates[`${path}/isResting`] = false;
    updates[`${path}/protected`] = false;
    updates[`${path}/isPassed`] = false;
    updates[`${path}/isDead`] = false;
    updates[`${path}/hasFought`] = false;
    updates[`roster/${player.id}/isDead`] = false;
  }
  return update(ref(database), updates);
};

export const useGame = (): { data: IGame | null; loading: boolean } => {
  const { data, loading } = useData<IGame>(DB_PATH.GAME);

  const index = data?.stageIndex ?? -1;
  const stage = GAME_STAGES[index];

  const enrichedGame =
    data && stage
      ? {
          ...data,
          ...stage,
        }
      : data;

  return { data: enrichedGame, loading };
  // return useData(DB_PATH.GAME);
};

export const useStartGame = () => {
  const { data: players } = usePlayers();

  return () => {
    const playerList = players ? Object.values(players) : [];
    playerList.sort((a, b) => a.id.localeCompare(b.id));

    const playerCount = playerList.length;
    const { list, maxElementCount } = getRandomPlayerAttributeList(playerCount);

    const updates: Record<string, unknown> = {
      "game/status": GAME_STATUS.IN_PROGRESS,
      "game/stageIndex": 0,
      "game/maxElementCount": maxElementCount,
    };
    for (const [index, player] of playerList.entries()) {
      for (const [field, value] of Object.entries(list[index])) {
        updates[`players/${player.id}/${field}`] = value;
      }
      updates[`roster/${player.id}/number`] = list[index].number;
      updates[`roster/${player.id}/isDead`] = false;
    }
    return update(ref(database), updates);
  };
};

interface IPlayerAttribute {
  number: number;
  type: PLAYER_TYPE;
  elementCount: number;
  hp: number;
  isPassed?: boolean;
  isDead?: boolean;
}

const getRandomPlayerAttributeList = (playerCount: number) => {
  const elementList = <{ type: PLAYER_TYPE; elementCount: number }[]>[];
  const result = <IPlayerAttribute[]>[];

  const coreElementCount = Math.floor(playerCount / CORE_PLAYER_TYPES.length);
  const optionalElementCount = playerCount % CORE_PLAYER_TYPES.length;

  for (let typeIndex = 0; typeIndex < CORE_PLAYER_TYPES.length; typeIndex++) {
    for (let count = 1; count <= coreElementCount; count++) {
      elementList.push({
        type: CORE_PLAYER_TYPES[typeIndex],
        elementCount: count,
      });
    }
  }
  for (let count = 1; count <= optionalElementCount; count++) {
    elementList.push({
      type: OPTIONAL_PLAYER_TYPE,
      elementCount: count,
    });
  }

  shuffle(elementList);

  const initialHp = getStartingHp(playerCount);

  for (let i = 0; i < playerCount; i++) {
    result.push({
      ...elementList[i],
      number: i + 1,
      hp: initialHp,
      isDead: false,
    });
  }

  return { list: result, maxElementCount: coreElementCount };
};

const shuffle = (array: any[]) => {
  let currentIndex = array.length;

  // While there remain elements to shuffle...
  while (currentIndex !== 0) {
    // Pick a remaining element...
    let randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex--;

    // And swap it with the current element.
    [array[currentIndex], array[randomIndex]] = [
      array[randomIndex],
      array[currentIndex],
    ];
  }
};
