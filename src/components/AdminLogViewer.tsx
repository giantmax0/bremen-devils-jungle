"use client";

import { useData } from "@/services/firebaseHelpers";
import { DB_PATH, GAME_STAGES } from "@/constants";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { usePlayers } from "@/utils";
import { getTraitLabel } from "@/utils/labelHelper";
import { Activity, TrendingUp } from "lucide-react";

export const AdminLogViewer = ({ mode }: { mode: "combat" | "trading" | "transfers" }) => {
  const { data: combatLogs, loading: combatLoading } = useData(
    DB_PATH.COMBAT_LOGS,
  );
  const { data: tradingLogs, loading: tradingLoading } = useData(
    DB_PATH.TRADING_LOGS,
  );
  const { data: players } = usePlayers();

  const getPlayerName = (playerId: string) => {
    if (!players || !players[playerId]) return playerId;
    return `${players[playerId].number} ${players[playerId].nickname}`;
  };

  const formatTimestamp = (timestamp: string) => {
    if (!timestamp) return "";
    const date = new Date(timestamp);
    return date.toLocaleTimeString("zh-TW", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const formatCombatTime = (staged: { timestamp: string; stageIndex?: number; combatLogRef?: string }) => {
    const parentStage = staged.combatLogRef
      ? Object.entries(combatLogs ?? {}).find(([id]) => id === staged.combatLogRef)?.[1]?.stageIndex
      : undefined;
    const stageIndex = staged.stageIndex ?? parentStage;
    const round = typeof stageIndex === "number" ? GAME_STAGES[stageIndex]?.round : undefined;
    return `${round ? `第 ${round} 回合 · ` : round === 0 ? "準備階段 · " : ""}${formatTimestamp(staged.timestamp)}`;
  };

  const formatHpDiff = (damage: number) => {
    if (damage > 0) {
      return `-${damage}`;
    } else if (damage < 0) {
      return `+${Math.abs(damage)}`;
    }
    return "0";
  };

  const renderCombatLogs = () => {
    if (combatLoading) return <div className="text-center py-8">載入中...</div>;
    if (!combatLogs)
      return (
        <div className="text-center py-8 text-muted-foreground">無戰鬥記錄</div>
      );

    const logs = Object.entries(combatLogs)
      .map(([key, log]) => ({ id: key, ...log }))
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      );

    return (
      <ScrollArea className="h-[400px] pr-2">
        <div className="space-y-3">
          {logs.map((log) => {
            if (log.type === "kill-reward" || log.type === "species-extinction") {
              const isKill = log.type === "kill-reward";
              return (
                <div key={log.id} className="rounded-lg border p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">{isKill ? "擊殺獎勵" : "物種消亡"}</Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatCombatTime(log)}
                    </span>
                  </div>
                  <p className="mt-2">
                    {isKill
                      ? `${getPlayerName(log.killerId)} 擊殺 ${getPlayerName(log.victimId)}，獲得 ${log.hp} 點生命值。`
                      : `${getPlayerName(log.casterId)} 選擇元素編號 ${log.elementNumber}，${log.affectedCount} 人扣血、${log.deathCount} 人死亡。`}
                  </p>
                </div>
              );
            }
            if (log.type === "pass-penalty") {
              return (
                <div key={log.id} className="rounded-lg border p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">未參戰扣血</Badge>
                    <span className="text-xs text-muted-foreground">{formatCombatTime(log)}</span>
                  </div>
                  <p className="mt-2">{getPlayerName(log.playerId)} 跳過兩次且未參與戰鬥，失去 {log.amount} 點生命值。</p>
                </div>
              );
            }
            if (log.type === "combat-reset") {
              return (
                <div key={log.id} className="rounded-lg border p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">主持人重置</Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatCombatTime(log)}
                    </span>
                  </div>
                  <p className="mt-2">
                    主持人重置血量與戰鬥狀態。{log.playerCount} 位玩家恢復至 {log.hp} 血，已死亡玩家復活。
                  </p>
                </div>
              );
            }
            if (log.type === "trait-effect") {
              // Get player names with fallback
              const sourceName = getPlayerName(log.sourceId);
              const targetName = log.targetId
                ? getPlayerName(log.targetId)
                : null;

              // Get trait label with fallback
              const traitLabel = getTraitLabel(log.trait) || log.trait;

              // Format HP difference
              const hpDiff = formatHpDiff(log.damage || 0);

              // Generate localized description
              let description;
              if (targetName && log.targetId !== log.sourceId) {
                description = `${sourceName} 觸發了 ${traitLabel}，影響了 ${targetName}（${hpDiff}）`;
              } else {
                description = `${sourceName} 觸發了 ${traitLabel}（${hpDiff}）`;
              }

              return (
                <div
                  key={log.id}
                  className="border-l-4 border-purple-500 dark:border-purple-400 pl-3 py-3 bg-purple-50 dark:bg-purple-900/20 rounded-r-lg"
                >
                  <div className="flex flex-col sm:flex-row sm:justify-between gap-2">
                    <Badge
                      variant="outline"
                      className="bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-300 w-fit text-xs border-purple-200 dark:border-purple-700"
                    >
                      性狀效果
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatCombatTime(log)}
                    </span>
                  </div>
                  <p className="mt-2 break-words whitespace-pre-line text-sm leading-relaxed">{description.replace(/，/g, "，\n")}</p>
                </div>
              );
            }

            return (
              <div
                key={log.id}
                className={`border-l-4 ${log.success ? "border-green-500 dark:border-green-400" : "border-red-500 dark:border-red-400"} pl-3 py-3 ${log.success ? "bg-green-50 dark:bg-green-900/20" : "bg-red-50 dark:bg-red-900/20"} rounded-r-lg`}
              >
                <div className="flex flex-col sm:flex-row sm:justify-between gap-2">
                  <Badge
                    variant={log.success ? "default" : "destructive"}
                    className="w-fit text-xs"
                  >
                    {log.interrupted ? "攻擊中止" : log.success ? "攻擊成功" : "攻擊失敗"}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatCombatTime(log)}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed">
                  <span className="font-medium">
                    {getPlayerName(log.attackerId)}
                  </span>{" "}
                  攻擊{" "}
                  <span className="font-medium">
                    {getPlayerName(log.targetId)}
                  </span>
                  {log.interrupted ? `，因尖刺先失去 ${log.damage} 點生命值，攻擊中止` : log.success
                    ? `，造成 ${log.damage} 點傷害`
                    : `，攻擊失敗並損失 ${log.damage} 點血量`}
                </p>
                {log.followUp && (
                  <p className="mt-1 text-sm">
                    {getPlayerName(log.followUp.attackerId)} 追擊 {getPlayerName(log.followUp.targetId)}，
                    {log.followUp.interrupted ? "因尖刺中止" : log.followUp.success ? "追擊成功" : "追擊失敗"}
                  </p>
                )}
              </div>
            );
          })}

          {logs.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>尚無戰鬥記錄</p>
            </div>
          )}
        </div>
      </ScrollArea>
    );
  };

  const renderTradingLogs = () => {
    if (tradingLoading)
      return <div className="text-center py-8">載入中...</div>;
    if (!tradingLogs)
      return (
        <div className="text-center py-8 text-muted-foreground">無交易記錄</div>
      );

    const logs = Object.entries(tradingLogs)
      .filter(([, log]) => (log.type === "hp-transfer") === (mode === "transfers"))
      .map(([key, log]) => ({ id: key, ...log }))
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      );

    return (
      <ScrollArea className="h-[400px] pr-2">
        <div className="space-y-3">
          {logs.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <TrendingUp className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>尚無交易記錄</p>
            </div>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className="border-l-4 border-blue-500 dark:border-blue-400 pl-3 py-3 bg-blue-50 dark:bg-blue-900/20 rounded-r-lg"
              >
                <div className="flex flex-col sm:flex-row sm:justify-between gap-2">
                  <Badge
                    variant="outline"
                    className="bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300 w-fit text-xs border-blue-200 dark:border-blue-700"
                  >
                    {mode === "transfers" ? "血量交易" : "交易"}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatTimestamp(log.timestamp)}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed">
                  {log.description || "交易記錄"}
                </p>
              </div>
            ))
          )}
        </div>
      </ScrollArea>
    );
  };

  return mode === "combat" ? renderCombatLogs() : renderTradingLogs();
};
