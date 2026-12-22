import { useState } from "react";
import { EVOLUTION_TRAITS } from "@/constants";
import type { IPlayer } from "@/interfaces";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const label = (p: IPlayer) => `${p.number} 號 ${p.nickname}${p.isDead ? "（已死亡）" : ""}`;

export function TargetAnnouncements({ players, gameId, combat, extinction }: {
  players: Record<string, IPlayer>;
  gameId: string;
  combat: boolean;
  extinction?: { elementNumber: number; affectedIds?: string[]; affectedCount: number };
}) {
  const storageKey = "announced:" + gameId;
  const [announced, setAnnounced] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) ?? "[]"); }
    catch { return []; }
  });
  const [hidden, setHidden] = useState(false);
  const rows = Object.values(players).sort((a, b) => a.number - b.number).flatMap(p =>
    ([
      [EVOLUTION_TRAITS.PARASITIC, "寄生", "宿主", p.parasiticTargetId],
      [EVOLUTION_TRAITS.LION_KING, "獅子王", "爪牙", p.minionId],
    ] as const).flatMap(([trait, skill, role, id]) => {
      if (!p.evolutionCards?.includes(trait) || (!id && p.isDead)) return [];
      const key = [p.id, trait, id].join("/");
      const target = id && players[id];
      return [{
        key,
        pending: !!target && !announced.includes(key),
        content: (
          <li key={key} className="break-words py-2">
            <strong>{skill} · {label(p)}</strong>
            <div>→ {role}　{target ? label(target) : "尚未選擇"}</div>
          </li>
        ),
      }];
    })
  );
  if (extinction && (extinction.affectedIds || extinction.affectedCount === 0)) {
    const key = "species-extinction";
    const ids = [...(extinction.affectedIds ?? [])].sort((a, b) =>
      (players[a]?.number ?? Infinity) - (players[b]?.number ?? Infinity));
    rows.push({
      key,
      pending: !announced.includes(key),
      content: (
        <li key={key} className="break-words py-2">
          <strong>物種消亡 · 元素編號 {extinction.elementNumber}</strong>
          <div>{ids.length ? "以下玩家受到攻擊（各受 5 點傷害）" : "本次無人受到攻擊"}</div>
          {ids.map(id => <div key={id}>{players[id] ? label(players[id]) : id}</div>)}
        </li>
      ),
    });
  }
  if (!rows.length) return null;
  const pending = rows.filter(row => row.pending);
  function confirm() {
    const next = [...announced, ...pending.map(row => row.key)];
    setAnnounced(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); }
    catch { /* Keep the acknowledgement in memory when storage is disabled. */ }
  }
  return (
    <section className="mb-3 rounded-lg border p-3">
      <h3 className="font-semibold">技能公布名單 · 主持人專用</h3>
      <ul className="divide-y text-sm">{rows.map(row => row.content)}</ul>
      {combat && pending.length > 0 && (
        <>
          <Button onClick={() => setHidden(false)}>查看待公布名單（{pending.length}）</Button>
          <Dialog open={!hidden} onOpenChange={open => setHidden(!open)}>
            <DialogContent className="max-h-[85vh] overflow-y-auto">
              <DialogTitle>攻擊開始前，請公布以下結果</DialogTitle>
              <DialogDescription>請向全體玩家宣讀名單上的玩家號碼與暱稱。</DialogDescription>
              <ul className="divide-y">{pending.map(row => row.content)}</ul>
              <Button onClick={confirm}>已公布</Button>
              <Button variant="outline" onClick={() => setHidden(true)}>稍後公布</Button>
            </DialogContent>
          </Dialog>
        </>
      )}
    </section>
  );
}
