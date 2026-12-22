import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EVOLUTION_TRAITS, GAME_STATUS } from "@/constants";
import type { IGame, IPlayer } from "@/interfaces";
import { executeSpeciesExtinction } from "@/services/combatServices";

export function AdminSpeciesExtinction({ game, players }: {
  game: IGame;
  players: Record<string, IPlayer>;
}) {
  const [selectedCaster, setSelectedCaster] = useState("");
  const [elementNumber, setElementNumber] = useState(1);
  const [isApplying, setIsApplying] = useState(false);
  const holders = Object.values(players).filter((player) =>
    !player.isDead && player.hp > 0 &&
    player.evolutionCards?.includes(EVOLUTION_TRAITS.SPECIES_EXTINCTION),
  );
  const caster = holders.find((player) => player.id === selectedCaster) ?? holders[0];

  if (game.status !== GAME_STATUS.IN_PROGRESS) return null;
  if (game.speciesExtinctionUsed) return <p className="mt-4 text-sm">本局已使用物種消亡。</p>;
  if (!caster) return null;

  async function apply() {
    if (!caster || isApplying) return;
    if (!window.confirm(`確定讓 ${caster.number} 號 ${caster.nickname} 發動物種消亡？所有元素編號 ${elementNumber} 的火、水、木玩家會失去 5 點生命值。每局只能使用一次。`)) return;

    setIsApplying(true);
    try {
      const result = await executeSpeciesExtinction(game, caster.id, elementNumber);
      toast.success(`物種消亡已結算，${result.affectedIds.length} 人扣血、${result.deaths.length} 人死亡。`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "物種消亡結算失敗。");
    } finally {
      setIsApplying(false);
    }
  }

  return (
    <section className="mt-5 space-y-3 rounded-lg border p-4">
      <h3 className="font-semibold">物種消亡</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">
          發動者
          <select className="rounded-md border bg-background p-2" value={caster.id}
            disabled={isApplying} onChange={(event) => setSelectedCaster(event.target.value)}>
            {holders.map((player) => (
              <option key={player.id} value={player.id}>{player.number} {player.nickname}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          元素編號
          <select className="rounded-md border bg-background p-2" value={elementNumber}
            disabled={isApplying} onChange={(event) => setElementNumber(Number(event.target.value))}>
            {[1, 2, 3, 4].map((number) => <option key={number} value={number}>{number}</option>)}
          </select>
        </label>
      </div>
      <Button onClick={apply} disabled={isApplying}>
        {isApplying ? "結算中…" : "結算物種消亡"}
      </Button>
    </section>
  );
}
