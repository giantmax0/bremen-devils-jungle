import { EVOLUTION_TRAITS as Trait } from "@/constants";
import type { processCombatPhase } from "./combatLogic";

export type CombatResult = ReturnType<typeof processCombatPhase>;

export function damageSummary(result: CombatResult) {
  const rows = new Map<string, { total: number; parts: string[] }>();
  const add = (id: string, amount: number, name: string) => {
    const row = rows.get(id) ?? { total: 0, parts: [] as string[] };
    row.total += amount;
    row.parts.push(`${amount}（${name}）`);
    rows.set(id, row);
  };
  const effects = result.traitsTriggered;
  const strike = (id: string, success: boolean, follow: boolean) => {
    const victim = success ? result.target.id : id;
    const name = follow ? "獅子王爪牙追擊" : "基本傷害";
    const blocked = effects.some(e => e.trait === Trait.TAIL_REGROWTH && e.sourceId === id);
    if (blocked) {
      add(victim, 0, name + "遭斷尾抵銷");
      return;
    }
    add(victim, result.damageDealt, success ? name : follow ? "爪牙追擊失敗" : "攻擊失敗");
    const bonus = effects.find(e => e.trait === Trait.BLOODTHIRSTY && e.sourceId === id);
    if (success && bonus) add(victim, bonus.damage, follow ? "爪牙嗜血" : "嗜血");
  };

  if (!result.interruptedBySpikes) strike(result.attacker.id, result.success, false);
  const follow = result.followUp;
  if (follow && !follow.interrupted) strike(follow.attackerId, follow.success, true);
  for (const effect of effects) {
    if (effect.trait === Trait.SHARP_SPIKES || effect.trait === Trait.DEADLY_POISON) {
      add(effect.targetId, effect.damage, effect.trait === Trait.SHARP_SPIKES ? "尖刺" : "劇毒");
    }
  }
  return Array.from(rows, ([id, row]) => ({ id, ...row }));
}
