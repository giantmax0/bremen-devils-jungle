import { EVOLUTION_TRAITS, GAME_STAGES, GAME_STAGE_TYPE, CORE_PLAYER_TYPES, PLAYER_TYPE, PLAYER_TYPE_LABELS } from "@/constants";
import { getAvailableTraits } from "@/utils/labelHelper";
import type { IPlayer } from "@/interfaces";
import { canWinByElement } from "@/utils/combatLogic";

export function ElementGuide({ player, count, max, stageIndex }: {
  player: IPlayer;
  stageIndex: number;
  count: number;
  max: number;
}) {
  const showAmphibious = GAME_STAGES.some((stage, index) =>
    index <= stageIndex && stage.type === GAME_STAGE_TYPE.EVOLUTION &&
    getAvailableTraits(stage.round).includes(EVOLUTION_TRAITS.AMPHIBIOUS));
  const electric = count - CORE_PLAYER_TYPES.length * max;
  const types = electric > 0 ? [...CORE_PLAYER_TYPES, PLAYER_TYPE.ELECTRIC] : CORE_PLAYER_TYPES;
  const numbers = Array.from({ length: max }, (_, i) => i + 1);
  return (
    <details className="rounded-lg border bg-card p-4 text-sm">
      <summary className="cursor-pointer font-semibold">戰鬥幫助卡 · {count} 人局完整克制表</summary>
      <p className="mt-3 text-muted-foreground">先判定元素，再判定號碼。</p>
      {["元素", "同元素編號"].map((title, index) => {
        const same = index === 1;
        const units = same
          ? numbers.map(elementCount => ({ type: PLAYER_TYPE.FIRE, elementCount, name: String(elementCount) }))
          : types.map(type => ({ type, elementCount: 1, name: PLAYER_TYPE_LABELS[type] }));
        return (
          <table key={title} className="mt-4 w-full table-fixed text-center">
            <caption className="pb-2 text-left font-semibold">{same ? "火、水、木同元素對戰 · 元素編號，非座號" : "不同元素對戰"}</caption>
            <thead className="bg-muted"><tr><th className="py-2">攻擊方</th><th>成功</th><th>失敗</th></tr></thead>
            <tbody>{units.map(a => {
              const mine = same ? player.type !== PLAYER_TYPE.ELECTRIC && a.elementCount === player.elementCount : a.type === player.type;
              const targets = units.filter(b => a !== b || (!same && a.type === PLAYER_TYPE.ELECTRIC && electric > 1));
              return (
                <tr key={a.name} className={mine ? "border-b bg-primary/10 font-bold" : "border-b"}>
                  <th scope="row" className="py-2">{a.name}{mine && "（你）"}</th>
                  {[true, false].map(win => (
                    <td key={String(win)}>{targets.filter(b => canWinByElement(a, b, max, count) === win)
                      .map(b => b.name).join("、") || "—"}</td>
                  ))}
                </tr>
              );
            })}</tbody>
          </table>
        );
      })}
      <p className="mt-3 text-muted-foreground">
        {showAmphibious && "僅一方持有兩棲時，同元素對戰由該方獲勝。"}
        無法攻擊保護區內的玩家。
      </p>
    </details>
  );
}
