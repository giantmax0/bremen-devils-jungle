import { ref, runTransaction } from "firebase/database";
import { database } from "@/firebaseConfig";
import { toast } from "sonner";
import { useState } from "react";
import { EVOLUTION_TRAITS } from "@/constants";
import type { IPlayer } from "@/interfaces";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const label = (p: IPlayer) => `${p.number} 號 ${p.nickname}${p.isDead ? "（已死亡）" : ""}`;

export function TargetAnnouncements({ players, gameId, combat, stageIndex, extinction }: {
  players: Record<string, IPlayer>;
  gameId: string;
  combat: boolean;
  stageIndex: number;
  extinction?: { elementNumber: number; affectedIds?: string[]; affectedCount: number };
}) {
  const storageKey = "announced:" + gameId;
  const [announced, setAnnounced] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) ?? "[]"); }
    catch { return []; }
  });
  const [hidden, setHidden] = useState(false);
  const [resetting, setResetting] = useState(false);
  async function resetTarget(owner: IPlayer, field: "minionId" | "parasiticTargetId", role: string, target: IPlayer) {
    if (resetting || !window.confirm(
      `確定取消 ${label(owner)} 的${role}「${label(target)}」？\n取消後由原玩家重新選擇，已結算的戰鬥不會重算。`
    )) return;
    setResetting(true);
    try {
      const token = crypto.randomUUID();
      const result = await runTransaction(ref(database, `players/${owner.id}`), (current: IPlayer | null) => {
        if (!current || current.isDead || current[field] !== target.id ||
            current.targetResets?.[field]?.token !== owner.targetResets?.[field]?.token) return;
        return {
          ...current,
          [field]: null,
          targetResets: { ...current.targetResets, [field]: { stageIndex, token } },
        };
      }, { applyLocally: false });
      if (!result.committed) return toast.error("配對已變更，請核對最新名單。");
      setHidden(false);
      toast.success(`已取消，請 ${label(owner)} 重新選擇${role}。`);
    } catch {
      toast.error("無法取消選擇，請確認連線與主持權限。");
    } finally {
      setResetting(false);
    }
  }
  const rows = Object.values(players).sort((a, b) => a.number - b.number).flatMap(p =>
    ([
      [EVOLUTION_TRAITS.PARASITIC, "寄生", "宿主", p.parasiticTargetId],
      [EVOLUTION_TRAITS.LION_KING, "獅子王", "爪牙", p.minionId],
    ] as const).flatMap(([trait, skill, role, id]) => {
      if (!p.evolutionCards?.includes(trait) || (!id && p.isDead)) return [];
      const field = trait === EVOLUTION_TRAITS.LION_KING ? "minionId" : "parasiticTargetId";
      const reset = p.targetResets?.[field];
      const key = [p.id, trait, id, ...(reset ? [reset.token] : [])].join("/");
      const target = id && players[id];
      return [{
        key,
        pending: !!target && !announced.includes(key),
        content: (
          <li key={key} className="break-words py-2">
            <strong>{skill} · {label(p)}</strong>
            <div>→ {role}　{target ? label(target) : reset ? "等待玩家重選" : "尚未選擇"}</div>
            {target && !p.isDead && (
              <Button type="button" variant="outline" size="sm" className="mt-2" disabled={resetting}
                onClick={() => resetTarget(p, field, role, target)}>
                取消選擇，讓玩家重選{role}
              </Button>
            )}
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
              <Button disabled={resetting} onClick={confirm}>已公布</Button>
              <Button variant="outline" onClick={() => setHidden(true)}>稍後公布</Button>
            </DialogContent>
          </Dialog>
        </>
      )}
    </section>
  );
}
