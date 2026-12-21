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
import type { IPlayer, ITraitEffectLog } from "@/interfaces";
import { getTraitLabel } from "@/utils/labelHelper";
import { EVOLUTION_TRAITS } from "@/constants";
import type { KillReward } from "@/utils/combatLogic";

interface CombatResult {
  success: boolean;
  reason: string;
  attacker: IPlayer;
  target: IPlayer;
  damageDealt: number;
  interruptedBySpikes?: boolean;
  killRewards: KillReward[];
  traitsTriggered: ITraitEffectLog[];
  players?: { [key: string]: IPlayer };
}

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

  // Get player info by ID
  const getPlayerInfo = (playerId: string) => {
    if (!allPlayers || !allPlayers[playerId]) {
      return { number: -1, nickname: "未知玩家" };
    }
    return {
      number: allPlayers[playerId].number,
      nickname: allPlayers[playerId].nickname,
    };
  };

  const wasBlockedByTail = (attackerId: string, targetId: string) =>
    result.traitsTriggered.some(
      (effect) => effect.trait === EVOLUTION_TRAITS.TAIL_REGROWTH &&
        effect.sourceId === attackerId && effect.targetId === targetId,
    );

  const traitMessages = result.traitsTriggered.map((effect) => {
    const source = getPlayerInfo(effect.sourceId).nickname;
    const target = getPlayerInfo(effect.targetId).nickname;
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
      `${getPlayerInfo(killerId).nickname} 擊殺 ${getPlayerInfo(victimId).nickname}，獲得 ${hp} 點生命值。`,
    ),
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-[375px] mx-0 max-h-[80vh] flex flex-col p-0">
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
              <div className="text-center text-sm font-semibold">
                {wasBlockedByTail(originalAttacker.id, originalTarget.id)
                  ? "斷尾抵銷本次攻擊傷害"
                  : result.success
                    ? `造成 ${result.damageDealt} 點傷害`
                    : `失去 ${result.damageDealt} 點血量`}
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
                        <p key={index} className="text-xs leading-relaxed">
                          {message}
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
