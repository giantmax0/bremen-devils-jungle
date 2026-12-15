import {
  EVOLUTION_TRAITS,
  PLAYER_TYPE,
  PLAYER_TYPE_LABELS,
  TRAIT_LABELS,
  TRAIT_DESCRIPTIONS,
  ROUND_TRAIT_MAP,
} from "@/constants";

export const getTraitLabel = (trait: EVOLUTION_TRAITS): string => {
  return TRAIT_LABELS[trait as EVOLUTION_TRAITS] || trait;
};

export const getPlayerTypeLabel = (type: PLAYER_TYPE) => {
  return PLAYER_TYPE_LABELS[type as PLAYER_TYPE] || type;
};

export const getPlayerElementLabel = (type: PLAYER_TYPE, elementCount: number) => {
  const label = getPlayerTypeLabel(type);
  return type === PLAYER_TYPE.ELECTRIC ? label : `${label} • 元素 ${elementCount}`;
};

export const getTraitDescription = (trait: string) => {
  return TRAIT_DESCRIPTIONS[trait as EVOLUTION_TRAITS] || "";
};

export const getAvailableTraits = (round: number): EVOLUTION_TRAITS[] => {
  return ROUND_TRAIT_MAP[round] ?? [];
};
