"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  CheckCircle,
  XCircle,
  Heart,
  ArrowRight,
  Skull,
  Zap,
} from "lucide-react";
import type { IPlayer } from "@/interfaces";
import { getTraitLabel } from "@/utils/labelHelper";
import { EVOLUTION_TRAITS } from "@/constants";
import { damageSummary, type CombatResult } from "@/utils/damageSummary";


interface CombatResultModalProps {
  isOpen: boolean;
  onClose: () => void;
  result: CombatResult | null;
  originalAttacker: IPlayer | null;
  originalTarget: IPlayer | null;
  allPlayers?: { [key: string]: IPlayer };
}

export const CombatResultModal = ({
  isOpen,
  onClose,
  result,
  originalAttacker,
  originalTarget,
  allPlayers,
}: CombatResultModalProps) => {
  if (!result || !originalAttacker || !originalTarget) return null;

  const attackerHpChange = result.attacker.hp - originalAttacker.hp;
  const targetHpChange = result.target.hp - originalTarget.hp;

  const playerLabel = (id: string) => {
    const p = result.players[id] ?? allPlayers?.[id];
    return p ? `${p.number} 號 ${p.nickname}` : "未知玩家";
  };

  const traitMessages = result.traitsTriggered.map((effect) => {
    const source = playerLabel(effect.sourceId);
    const target = playerLabel(effect.targetId);
    const amount = Math.abs(effect.damage);
    switch (effect.trait) {
      case EVOLUTION_TRAITS.SHARP_SPIKES:
        return `${source} 的尖刺先讓 ${target} 失去 ${amount} 點生命值。`;
      case EVOLUTION_TRAITS.DEADLY_POISON:
        return `${source} 死亡時觸發劇毒，${target} 失去 ${amount} 點生命值並死亡。`;
      case EVOLUTION_TRAITS.SCAVENGER:
        return `${source} 因 ${target} 死亡觸發食腐，回復 ${amount} 點生命值。`;
      case EVOLUTION_TRAITS.BLOODTHIRSTY:
        return effect.note === "blocked-by-tail"
          ? `${source} 觸發嗜血，多回復 ${amount} 點生命值，額外傷害被斷尾抵銷。`
          : `${source} 觸發嗜血，多回復 ${amount} 點生命值，${target} 額外承受 ${amount} 點傷害。`;
      case EVOLUTION_TRAITS.TAIL_REGROWTH:
        return `${target} 觸發斷尾，抵銷本次攻擊傷害。`;
      case EVOLUTION_TRAITS.PARASITIC:
        return `${source} 觸發寄生，從宿主 ${target} 分享 ${amount} 點回血。`;
      case EVOLUTION_TRAITS.HIBERNATION:
        return `${source} 觸發冬眠，本階段無法被攻擊。`;
      case EVOLUTION_TRAITS.AMPHIBIOUS:
        return `${source} 觸發兩棲，同元素交戰時獲勝。`;
      case EVOLUTION_TRAITS.LION_KING:
        if (effect.note === "tribute") return `爪牙 ${target} 奉獻 ${amount} 點生命值給獅子王 ${source}。`;
        return `獅子王的爪牙 ${source} 追擊 ${target}${effect.note === "interrupted"
          ? "，因尖刺中止。" : effect.note === "win" ? "，追擊成功。" : "，追擊失敗。"}`;
      default:
        return `${source} 觸發 ${getTraitLabel(effect.trait)}。`;
    }
  });
  const effectMessages = [
    ...traitMessages,
    ...result.killRewards.map(({ killerId, victimId, hp }) =>
      `${playerLabel(killerId)} 擊殺 ${playerLabel(victimId)}，獲得 ${hp} 點生命值。`,
    ),
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-[460px] mx-0 max-h-[80vh] flex flex-col p-0">
        <DialogHeader className="px-6 pt-6 pb-3 flex-shrink-0">
          <DialogTitle className="flex items-center gap-2 text-base">
            {result.success ? (
              <>
                <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                <span className="text-green-700 dark:text-green-300">
                  攻擊成功
                </span>
              </>
            ) : (
              <>
                <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                <span className="text-red-700 dark:text-red-300">
                  {result.interruptedBySpikes ? "尖刺致死，攻擊中止" : "攻擊失敗"}
                </span>
              </>
            )}
          </DialogTitle>
          <DialogDescription className="sr-only">
            This is combat dialog.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 px-6">
          <div className="space-y-3 pb-4">
            {/* Compact Combat Summary */}
            <div className="bg-muted/50 p-3 rounded-lg">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="font-medium">
                  {originalAttacker.number} {originalAttacker.nickname}
                </span>
                <ArrowRight className="h-3 w-3 text-muted-foreground" />
                <span className="font-medium">
                  {originalTarget.number} {originalTarget.nickname}
                </span>
              </div>
              <div className="divide-y text-sm">
                {damageSummary(result).map(({ id, total, parts }) => (
                  <div key={id} className="break-words py-2">
                    <div className="font-semibold">{playerLabel(id)} · 受到 {total} 點傷害</div>
                    <div className="mt-1 leading-6 text-muted-foreground">
                      {parts.length > 1 && `${total} = `}{parts.join(" + ")}
                    </div>
                  </div>
                ))}
                {result.followUp?.interrupted && <p className="py-2">獅子王爪牙因尖刺死亡，追擊中止。</p>}
                {result.traitsTriggered.filter(e => e.trait === EVOLUTION_TRAITS.LION_KING && e.note === "tribute")
                  .map(e => <p key={e.sourceId} className="py-2">
                    爪牙 {playerLabel(e.targetId)} 奉獻 {Math.abs(e.damage)} 點血量給獅子王 {playerLabel(e.sourceId)}
                  </p>)}
              </div>
            </div>

            {/* Compact HP Changes */}
            <div className="space-y-2">
              <h4 className="font-medium flex items-center gap-2 text-sm">
                <Heart className="h-3 w-3 text-red-500 dark:text-red-400" />
                血量變化
              </h4>

              {/* Attacker HP - Compact */}
              <div className="bg-blue-50 dark:bg-blue-900/20 p-2 rounded border border-blue-200 dark:border-blue-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-blue-800 dark:text-blue-300">
                    {originalAttacker.number} {originalAttacker.nickname}
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="font-mono">{originalAttacker.hp}</span>
                    <ArrowRight className="h-2 w-2 text-muted-foreground" />
                    <span
                      className={`font-mono font-bold ${
                        result.attacker.isDead
                          ? "text-red-600 dark:text-red-400"
                          : attackerHpChange > 0
                            ? "text-green-600 dark:text-green-400"
                            : attackerHpChange < 0
                              ? "text-red-600 dark:text-red-400"
                              : "text-foreground"
                      }`}
                    >
                      {result.attacker.hp}
                    </span>
                    {result.attacker.isDead && (
                      <Skull className="h-3 w-3 text-red-600 dark:text-red-400" />
                    )}
                  </div>
                </div>
                {attackerHpChange !== 0 && (
                  <div className="text-xs text-muted-foreground mt-1">
                    {attackerHpChange > 0
                      ? `+${attackerHpChange}`
                      : `${attackerHpChange}`}{" "}
                    HP
                  </div>
                )}
              </div>

              {/* Target HP - Compact */}
              <div className="bg-red-50 dark:bg-red-900/20 p-2 rounded border border-red-200 dark:border-red-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-red-800 dark:text-red-300">
                    {originalTarget.number} {originalTarget.nickname}
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="font-mono">{originalTarget.hp}</span>
                    <ArrowRight className="h-2 w-2 text-muted-foreground" />
                    <span
                      className={`font-mono font-bold ${
                        result.target.isDead
                          ? "text-red-600 dark:text-red-400"
                          : targetHpChange > 0
                            ? "text-green-600 dark:text-green-400"
                            : targetHpChange < 0
                              ? "text-red-600 dark:text-red-400"
                              : "text-foreground"
                      }`}
                    >
                      {result.target.hp}
                    </span>
                    {result.target.isDead && (
                      <Skull className="h-3 w-3 text-red-600 dark:text-red-400" />
                    )}
                  </div>
                </div>
                {targetHpChange !== 0 && (
                  <div className="text-xs text-muted-foreground mt-1">
                    {targetHpChange > 0
                      ? `+${targetHpChange}`
                      : `${targetHpChange}`}{" "}
                    HP
                  </div>
                )}
              </div>
            </div>

            {/* Other Effects Section */}
            {effectMessages.length > 0 && (
              <>
                <Separator />
                <div className="space-y-2">
                  <h4 className="font-medium flex items-center gap-2 text-sm">
                    <Zap className="h-3 w-3 text-purple-500 dark:text-purple-400" />
                    技能與擊殺效果
                  </h4>

                  <div className="bg-gray-50 dark:bg-gray-900/20 p-3 rounded border border-gray-200 dark:border-gray-700">
                    <div className="space-y-1">
                      {effectMessages.map((message, index) => (
                        <p key={index} className="break-words whitespace-pre-line border-b py-2 text-sm leading-6 last:border-0">
                          {message.replace(/，/g, "，\n")}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Death Notifications - Compact */}
            {(result.attacker.isDead || result.target.isDead) && (
              <>
                <Separator />
                <div className="bg-red-50 dark:bg-red-900/20 p-2 rounded border border-red-200 dark:border-red-800">
                  <div className="flex items-center gap-2 text-red-800 dark:text-red-300 mb-1">
                    <Skull className="h-3 w-3" />
                    <span className="font-medium text-xs">玩家死亡</span>
                  </div>
                  <div className="space-y-0.5 text-xs">
                    {result.attacker.isDead && (
                      <div>
                        • {originalAttacker.number} {originalAttacker.nickname}
                      </div>
                    )}
                    {result.target.isDead && (
                      <div>
                        • {originalTarget.number} {originalTarget.nickname}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </ScrollArea>

        <DialogFooter className="px-6 pb-6 pt-3 flex-shrink-0">
          <Button onClick={onClose} className="w-full min-h-[44px]" size="lg">
            確認
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
