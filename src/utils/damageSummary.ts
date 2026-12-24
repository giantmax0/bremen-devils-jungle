import { EVOLUTION_TRAITS as Trait } from "@/constants";
import type { processCombatPhase } from "./combatLogic";

export type CombatResult = ReturnType<typeof processCombatPhase>;

export function damageSummary(result: CombatResult) {
  const { attacker, target, followUp, damageDealt, traitsTriggered } = result;
  function strike(id: string, success: boolean, interrupted = false) {
    const spikes = traitsTriggered.find(e => e.trait === Trait.SHARP_SPIKES && e.targetId === id);
    const blocked = traitsTriggered.some(e => e.trait === Trait.TAIL_REGROWTH && e.sourceId === id);
    const extra = traitsTriggered.find(e => e.trait === Trait.BLOODTHIRSTY && e.sourceId === id)?.damage ?? 0;
    const amount = damageDealt + extra;
    return {
      id, spikes, interrupted, blocked, extra, amount, success,
      victim: success ? target.id : id,
      winner: success ? id : target.id,
    };
  }
  const strikes = [strike(attacker.id, result.success, result.interruptedBySpikes)];
  if (followUp) strikes.push(strike(followUp.attackerId, followUp.success, followUp.interrupted));
  return strikes;
}
