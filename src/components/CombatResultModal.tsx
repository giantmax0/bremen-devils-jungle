"use client";

import { CheckCircle, XCircle, AlertCircle, Heart, Skull, Swords, Zap } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { IPlayer } from "@/interfaces";
import { EVOLUTION_TRAITS as Trait } from "@/constants";
import { damageSummary, type CombatResult } from "@/utils/damageSummary";

interface CombatResultModalProps {
  isOpen: boolean;
  onClose: () => void;
  result: (CombatResult & { before: IPlayer[] }) | null;
}

export function CombatReport({ result, before }: { result: CombatResult; before: IPlayer[] }) {
  const { attacker, target, followUp, traitsTriggered, damageDealt } = result;
  const label = (id: string) => {
    const p = result.players[id];
    return p ? `${p.number} 號 ${p.nickname}` : id;
  };
  const deaths = [attacker, target, ...(followUp ? [result.players[followUp.attackerId]] : [])]
    .filter(p => p?.isDead);
  const lines: string[] = [];
  for (const e of traitsTriggered) {
    const source = label(e.sourceId);
    const recipient = label(e.targetId);
    const n = Math.abs(e.damage);
    switch (e.trait) {
      case Trait.LION_KING:
        if (e.note === "tribute") lines.push(`爪牙 ${recipient} 奉獻 ${n} 點生命值給獅子王 ${source}。`);
        break;
      case Trait.PARASITIC:
        lines.push(`${source} 寄生於 ${recipient}，同步回復 ${n} 點生命值。`);
        break;
      case Trait.HIBERNATION:
        lines.push(`${source} 進入冬眠，本階段無法被攻擊。`);
        break;
      case Trait.AMPHIBIOUS:
        lines.push(`${source} 發動兩棲，在同元素對戰中獲勝。`);
        break;
    }
  }
  for (const reward of result.killRewards) {
    lines.push(`${label(reward.killerId)} 擊殺 ${label(reward.victimId)}，獲得 ${reward.hp} 點生命值。`);
  }
  // Poison resolves after attack healing and kill rewards.
  for (const e of traitsTriggered.filter(e => e.trait === Trait.DEADLY_POISON)) {
    lines.push(`${label(e.sourceId)} 觸發劇毒，${label(e.targetId)} 失去剩餘的 ${e.damage} 點生命值。`);
  }
  const damage = damageSummary(result);
  const roleOrder = (p: IPlayer) => p.id === attacker.id ? 0 : p.id === target.id ? 1 : 2;
  const participants = [...before].sort((a, b) => roleOrder(a) - roleOrder(b) || a.number - b.number);
  const scavengers = traitsTriggered.filter(e => e.trait === Trait.SCAVENGER);
  return (
    <div className="space-y-4 break-words text-lg leading-relaxed">
      {damage.map(({ id, spikes, interrupted, blocked, amount, tribute, extra, victim, winner, success }, index) => (
        <div key={id} className="space-y-4">
          {spikes && (
            <section className="space-y-2">
              <h3 className="flex items-center gap-2 font-semibold">
                <Zap className="h-5 w-5 text-purple-500" />{index ? "追擊前效果" : "攻擊前效果"}
              </h3>
              <div className="rounded-lg border bg-muted/40 px-3 py-3 text-base leading-7">
                <strong>{label(spikes.sourceId)}</strong> 觸發尖刺，<strong>{label(id)}</strong> 先受到{" "}
                <strong className="whitespace-nowrap text-red-700 dark:text-red-300">{spikes.damage} 點傷害</strong>。
                {interrupted && <p className="font-semibold">{index ? "追擊" : "攻擊"}中止，不再結算這次攻擊。</p>}
              </div>
            </section>
          )}
          {!interrupted && (
            <section className="space-y-2">
              <h3 className="flex items-center gap-2 font-semibold">
                <Swords className="h-5 w-5" />{index ? "爪牙追擊結算" : "攻擊結算"}
              </h3>
              <div className="rounded-lg border bg-muted/40 px-3 py-3 text-base leading-7">
                {blocked && <p><strong>{label(victim)}</strong> 發動斷尾，抵銷 {amount} 點傷害。</p>}
                <p className="text-lg font-medium leading-8">
                  <strong>{label(victim)}</strong> 受到 <strong className="whitespace-nowrap text-red-700 dark:text-red-300">{blocked ? 0 : amount} 點傷害</strong>，
                  <strong>{label(winner)}</strong>{success ? " " : " 防守成功，"}{tribute ? "實際回復" : "回復"} <strong className="whitespace-nowrap text-emerald-700 dark:text-emerald-300">{amount - tribute} 點血</strong>。
                </p>
                {tribute > 0 && (
                  <p className="text-sm leading-6 text-muted-foreground">
                    {amount} ＝ 自留 {amount - tribute} ＋ 奉獻 {tribute}
                  </p>
                )}
                {extra > 0 && <p className="text-muted-foreground">{amount} = {damageDealt}（基本）＋ {extra}（嗜血）</p>}
              </div>
            </section>
          )}
        </div>
      ))}
      {(lines.length > 0 || deaths.length > 0 || scavengers.length > 0) && (
        <section className="space-y-2 text-base leading-6">
          <h3 className="flex items-center gap-2 font-semibold">
            <Zap className="h-5 w-5 text-purple-500" />技能與擊殺效果
          </h3>
          <div className="divide-y rounded-lg border bg-muted/30 px-4 text-[15px]">
            {lines.map((line, i) => <p key={i} className="whitespace-pre-line py-2">{line}</p>)}
            {deaths.map(p => (
              <p key={p.id} className="flex items-center gap-2 py-2 font-bold text-red-800 dark:text-red-300">
                <Skull className="h-5 w-5 shrink-0" />{label(p.id)} 死亡。
              </p>
            ))}
            {scavengers.map(e => <p className="py-2" key={e.sourceId + e.targetId}>
              {label(e.sourceId)} 因 {label(e.targetId)} 死亡觸發食腐，<br />回復 {Math.abs(e.damage)} 點生命值。
            </p>)}
          </div>
        </section>
      )}
      {!deaths.length && <p className="text-base text-muted-foreground">本次戰鬥無人死亡。</p>}
      <section className="space-y-2 border-t pt-3">
        <h3 className="flex items-center gap-2 font-semibold">
          <Heart className="h-5 w-5 text-red-500" />最終血量
          <span className="text-sm font-normal text-muted-foreground">主持人核對用</span>
        </h3>
        {participants.map(p => {
          const { hp, isDead } = result.players[p.id];
          const delta = hp - p.hp;
          const history = result.hpHistory?.[p.id];
          const steps = history && history.length > 1 ? history : [{ hp: p.hp, reason: "起始" }, { hp, reason: delta === 0 ? "不變" : "結算" }];
          const roles = [
            p.id === attacker.id && "攻擊者",
            p.id === target.id && "防守者",
            p.id === followUp?.attackerId && "爪牙",
            traitsTriggered.some(e => e.sourceId === p.id && e.trait === Trait.PARASITIC) && "寄生",
            scavengers.some(e => e.sourceId === p.id) && "食腐",
          ].filter(Boolean);
          const tone = isDead ? "bg-red-900 border-red-900 text-white" :
            delta > 0 ? "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100" :
            delta < 0 ? "bg-red-50 border-red-200 text-red-900 dark:bg-red-950 dark:text-red-100" :
            "bg-gray-100 border-gray-200 text-gray-800 dark:bg-gray-800 dark:text-gray-100";
          return (
            <div key={p.id} className={`space-y-1 rounded-lg border px-3 py-2 ${tone}`}>
              <p className="text-sm font-medium">{roles.join(" · ")}</p>
              <div className="flex items-center justify-between gap-2">
                <strong className="min-w-0">{label(p.id)}</strong>
                <strong className="flex shrink-0 items-center gap-1 tabular-nums">
                  {isDead && <><Skull className="h-4 w-4" /><span className="mr-1">死亡</span></>}
                  {delta > 0 ? "+" : delta === 0 ? "±" : ""}{delta} HP
                </strong>
              </div>
              <div className="pt-1 tabular-nums">
                <div className="flex flex-wrap items-end justify-end gap-x-1 gap-y-2 text-base leading-5 max-[480px]:gap-x-0.5 max-[480px]:text-sm">
                  <span>{steps[0].hp}</span>
                  {steps.slice(1).map(({ hp: value, reason }, i) => {
                    const change = value - steps[i].hp;
                    return (
                      <span key={i} className="inline-flex items-end gap-1 max-[480px]:gap-0.5">
                        <span className="flex flex-col items-center">
                          <span className="whitespace-nowrap text-xs font-semibold">
                            {reason === "主攻" ? "攻擊" : reason}({change > 0 ? "+" : change === 0 ? "±" : ""}{change})
                          </span>
                          <svg aria-hidden="true" className="h-5 w-14 max-[480px]:w-12" viewBox="0 0 56 20" fill="none">
                            <path d="M2 10H54M49 5L54 10L49 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                        {value}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}

export function StrikeResults({ result }: { result: CombatResult }) {
  const { attacker, target, followUp, players } = result;
  const minionId = followUp?.attackerId ??
    (attacker.evolutionCards?.includes(Trait.LION_KING) ? attacker.minionId : undefined);
  const minion = minionId && players[minionId];
  function line(player: IPlayer, role: string, success?: boolean, interrupted?: boolean) {
    const stopped = interrupted || success === undefined;
    const text = interrupted ? "攻擊中止（尖刺）" : success === undefined ? "未發動追擊" :
      success ? "攻擊成功" : "攻擊失敗";
    const Icon = stopped ? AlertCircle : success ? CheckCircle : XCircle;
    const color = stopped ? "text-amber-800 dark:text-amber-300" : success ?
      "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300";
    return (
      <span className="block break-words py-2">
        <strong className={`flex items-center gap-2 text-xl ${color}`}><Icon className="h-5 w-5 shrink-0" />{role} · {text}</strong>
        <span className="block text-base font-medium leading-6">
          {player.number} 號 {player.nickname}
          {success !== undefined && <> → {target.number} 號 {target.nickname}</>}
        </span>
      </span>
    );
  }
  return (
    <span className="block divide-y">
      {line(attacker, "主攻", result.success, result.interruptedBySpikes)}
      {minion && line(minion, "獅子王爪牙", followUp?.success, followUp?.interrupted)}
    </span>
  );
}

export function CombatResultModal({ isOpen, onClose, result }: CombatResultModalProps) {
  if (!result) return null;
  return (
    <Dialog open={isOpen}>
      <DialogContent
        className="flex max-h-[92dvh] w-[97vw] max-w-xl flex-col gap-0 overflow-hidden rounded-xl p-0 [&>button]:hidden"
        onPointerDownOutside={event => event.preventDefault()}
        onEscapeKeyDown={event => event.preventDefault()}
        onOpenAutoFocus={event => {
          event.preventDefault();
          if (event.currentTarget instanceof HTMLElement) {
            event.currentTarget.querySelector<HTMLElement>("[data-report]")?.focus();
          }
        }}
      >
        <header className="max-h-[48dvh] shrink-0 overflow-y-auto border-b px-5 py-1">
          <DialogTitle><StrikeResults result={result} /></DialogTitle>
          <DialogDescription className="sr-only">下方依序列出傷害、技能效果與死亡結果。</DialogDescription>
        </header>
        <div data-report tabIndex={0} className="min-h-0 focus:outline-none overflow-y-auto overscroll-contain px-4 py-4">
          <CombatReport result={result} before={result.before} />
        </div>
        <footer className="shrink-0 border-t p-3">
          <Button className="min-h-12 w-full text-lg" onClick={onClose}>已宣讀完畢，關閉</Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
