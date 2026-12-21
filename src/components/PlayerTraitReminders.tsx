import { EVOLUTION_TRAITS, GAME_STAGE_TYPE, GAME_STAGES, GAME_STATUS } from "@/constants";
import type { IGame, IPlayer } from "@/interfaces";
import { getTraitLabel } from "@/utils/labelHelper";

const reminders = [
  [EVOLUTION_TRAITS.LION_KING, "最晚可在第 4 回合「討論階段」選擇爪牙，確認後無法更換。"],
  [EVOLUTION_TRAITS.PARASITIC, "最晚可在第 4 回合「討論階段」選擇宿主，確認後無法更換。"],
  [EVOLUTION_TRAITS.SPECIES_EXTINCTION, "最晚可在第 4 回合「討論階段」找主持人發動。第四回合進入戰鬥後無法使用。"],
  [EVOLUTION_TRAITS.HORUS_EYE, "每個討論階段，可找主持人查看一位其他玩家目前的生命值。"],
  [EVOLUTION_TRAITS.FOREST_SCEPTER, "你可以決定之後每回合第一位發起攻擊的玩家，請告知主持人。"],
] as const;

export function PlayerTraitReminders({ game, player }: { game: IGame; player: IPlayer }) {
  const hasUpcomingDiscussion = GAME_STAGES.some(
    (stage, index) => index >= game.stageIndex && stage.type === GAME_STAGE_TYPE.DISCUSSION,
  );
  if (game.status !== GAME_STATUS.IN_PROGRESS || player.isDead || player.hp <= 0 ||
      !hasUpcomingDiscussion) return null;

  const completed = {
    [EVOLUTION_TRAITS.LION_KING]: !!player.minionId,
    [EVOLUTION_TRAITS.PARASITIC]: !!player.parasiticTargetId,
    [EVOLUTION_TRAITS.SPECIES_EXTINCTION]: !!game.speciesExtinctionUsed,
    [EVOLUTION_TRAITS.HORUS_EYE]: false,
    [EVOLUTION_TRAITS.FOREST_SCEPTER]: false,
  };
  const visible = reminders.filter(([trait]) =>
    !completed[trait] && player.evolutionCards?.includes(trait),
  );
  if (!visible.length) return null;

  return (
    <section aria-label="技能提醒" className="space-y-2 rounded-lg border bg-card p-4">
      <h2 className="text-sm font-semibold">技能提醒</h2>
      <ul className="space-y-2 text-sm leading-relaxed">
        {visible.map(([trait, message]) => (
          <li key={trait}>
            <strong>{getTraitLabel(trait)}：</strong>{message}
          </li>
        ))}
      </ul>
    </section>
  );
}
