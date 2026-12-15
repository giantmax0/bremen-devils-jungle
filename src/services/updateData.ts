import { updateData } from "@/services/firebaseHelpers";

/**
 * Updates the current game stage.
 * Includes round, type, damage, and other relevant data.
 *
 * @param stage - The game stage object to set as current
 */
export const updateGameStage = async (stage: any) => {
  await updateData("game", {
    currentStage: stage,
  });
};
