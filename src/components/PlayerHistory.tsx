import { DB_PATH, GAME_STAGES } from "@/constants";
import type { IBattleOutcome, IPlayer, IPlayerSummary, IPublicBattle } from "@/interfaces";
import { useData } from "@/services/firebaseHelpers";
import { TRADE_RECEIVE_LIMIT } from "@/services/hpTransfers";

type Roster = Record<string, IPlayerSummary> | null;

const nameOf = (roster: Roster, id: string) => {
  const player = roster?.[id];
  return player ? `${player.number} 號 ${player.nickname}` : id;
};

export function PlayerTradeHistory({ player, roster }: { player: IPlayer; roster: Roster }) {
  const receipts = Object.entries(player.tradeHistory ?? {}).sort(
    ([, a], [, b]) => b.timestamp.localeCompare(a.timestamp),
  );
  return (
    <section aria-label="血量往來紀錄" className="rounded-lg border bg-card p-4">
      <p className="mb-2 text-sm text-muted-foreground">
        本局累計收到 {player.tradeReceivedHp ?? 0}／{TRADE_RECEIVE_LIMIT} 血
      </p>
      {receipts.length === 0 ? <p className="text-sm">目前沒有血量往來。</p> : (
        <ul className="divide-y">
          {receipts.map(([id, receipt]) => {
            const inbound = receipt.direction === "received";
            return (
              <li key={id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span>{inbound
                  ? `從 ${nameOf(roster, receipt.otherPlayerId)} 收到`
                  : `給 ${nameOf(roster, receipt.otherPlayerId)}`}</span>
                <strong className={inbound ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}>
                  {inbound ? "+" : "−"}{receipt.amount} 血
                </strong>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Outcome({ outcome, roster, followUp = false }: {
  outcome: IBattleOutcome;
  roster: Roster;
  followUp?: boolean;
}) {
  return (
    <p className="text-sm">
      {nameOf(roster, outcome.attackerId)} {followUp ? "追擊" : "攻擊"} {nameOf(roster, outcome.targetId)}
      <strong className="ml-2">{outcome.interrupted
        ? "攻擊中止"
        : `${nameOf(roster, outcome.success ? outcome.attackerId : outcome.targetId)} 獲勝`}</strong>
    </p>
  );
}

export function PlayerBattleHistory({ roster, gameCreatedAt }: { roster: Roster; gameCreatedAt?: string }) {
  const { data, loading, error } = useData<Record<string, IPublicBattle>>(DB_PATH.PUBLIC_BATTLES);
  const battles = Object.entries(data ?? {})
    .filter(([, battle]) => battle.gameCreatedAt === gameCreatedAt)
    .sort(([, a], [, b]) => b.timestamp.localeCompare(a.timestamp));

  return (
    <section aria-label="戰鬥紀錄" className="rounded-lg border bg-card p-4">
      {loading ? <p className="text-sm">載入中…</p> :
        error ? <p className="text-sm">暫時無法讀取戰鬥紀錄。</p> :
        battles.length === 0 ? <p className="text-sm">目前沒有戰鬥紀錄。</p> : (
          <ul className="divide-y">
            {battles.map(([id, battle]) => (
              <li key={id} className="space-y-1 py-3">
                <p className="text-xs text-muted-foreground">第 {GAME_STAGES[battle.stageIndex]?.round} 回合</p>
                <Outcome outcome={battle} roster={roster} />
                {battle.followUp && <Outcome outcome={battle.followUp} roster={roster} followUp />}
              </li>
            ))}
          </ul>
        )}
    </section>
  );
}
