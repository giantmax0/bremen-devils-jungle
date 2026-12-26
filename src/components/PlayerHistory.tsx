import { useState } from "react";
import { DB_PATH, GAME_STAGES } from "@/constants";
import type { IBattleOutcome, IPlayer, IPlayerSummary, IPublicBattle } from "@/interfaces";
import { useData } from "@/services/firebaseHelpers";
import { TRADE_RECEIVE_LIMIT } from "@/services/hpTransfers";

type Roster = Record<string, IPlayerSummary> | null;

const nameOf = (roster: Roster, id: string) => {
  const player = roster?.[id];
  if (!player) return "未知玩家";
  return player.number > 0 ? `${player.number} 號 ${player.nickname}` : player.nickname;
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

function Outcome({ outcome, roster, viewerId, followUp = false }: {
  outcome: IBattleOutcome;
  roster: Roster;
  viewerId: string;
  followUp?: boolean;
}) {
  function side(id: string, won: boolean) {
    const color = outcome.interrupted ? "" : won
      ? "text-emerald-800 dark:text-emerald-300" : "text-gray-600 dark:text-gray-300";
    return (
      <div className={`min-w-0 last:text-right ${color}`}>
        <div className="break-words font-semibold">
          {nameOf(roster, id)}
          {viewerId === id && <span className="ml-1 inline-block rounded border px-1 text-xs">我</span>}
        </div>
        {!outcome.interrupted && (
          <span className={`mt-1 inline-block rounded px-2 py-0.5 text-xs font-medium ${won
            ? "bg-emerald-100 dark:bg-emerald-950" : "bg-gray-200 dark:bg-gray-700"}`}>
            {won ? "✓ 獲勝" : "戰敗"}
          </span>
        )}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_4rem_minmax(0,1fr)] items-center gap-1 py-3">
      {side(outcome.attackerId, outcome.success)}
      <div className={`flex flex-col items-center text-xs font-medium ${outcome.interrupted
        ? "rounded bg-amber-100 py-1 text-amber-900" : followUp
          ? "text-purple-700 dark:text-purple-300" : "text-muted-foreground"}`}>
        {outcome.interrupted ? (followUp ? "追擊中止" : "攻擊中止") : followUp ? "追擊" : "攻擊"}
        <svg aria-hidden="true" className="mt-1 h-3 w-11" viewBox="0 0 44 12" fill="none">
          <path d="M1 6H42L37 1M42 6L37 11" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </div>
      {side(outcome.targetId, !outcome.success)}
    </div>
  );
}

export function PlayerBattleHistory({ roster, gameCreatedAt, penalties, viewerId }: {
  roster: Roster;
  gameCreatedAt?: string;
  penalties?: IPlayer["passPenalties"];
  viewerId: string;
}) {
  const { data, loading, error } = useData<Record<string, IPublicBattle>>(DB_PATH.PUBLIC_BATTLES);
  const [selected, setSelected] = useState("");
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const players = Object.values(roster ?? {});
  const hasNumbers = players.some(p => p.number > 0);
  const choices = players
    .filter(p => (p.number > 0 && String(p.number).includes(query.trim())) ||
      p.nickname.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (a.number || Number.MAX_SAFE_INTEGER) - (b.number || Number.MAX_SAFE_INTEGER));
  function select(id: string) {
    setSelected(id);
    setPicking(false);
    setQuery("");
  }
  const entries = [
    ...Object.entries(data ?? {})
      .filter(([, b]) => b.gameCreatedAt === gameCreatedAt && (!selected ||
        [b.attackerId, b.targetId, b.followUp?.attackerId, b.followUp?.targetId].includes(selected)))
      .map(([id, battle]) => ({ id, type: "battle" as const, event: battle })),
    ...Object.entries(!selected || selected === viewerId ? penalties ?? {} : {})
      .map(([id, penalty]) => ({ id, type: "penalty" as const, event: penalty })),
  ].sort((a, b) => b.event.timestamp.localeCompare(a.event.timestamp));
  const other = selected && selected !== viewerId;
  const tab = (active: boolean) => `min-h-11 rounded-lg border text-sm font-medium ${active
    ? "bg-primary text-primary-foreground" : "bg-card"}`;
  return (
    <section aria-label="攻擊日誌" className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <button className={tab(!selected && !picking)} aria-pressed={!selected && !picking} onClick={() => select("")}>全部戰鬥</button>
        <button className={tab(selected === viewerId && !picking)} aria-pressed={selected === viewerId && !picking} onClick={() => select(viewerId)}>與我有關</button>
        <button className={tab(!!other || picking)} aria-expanded={picking} onClick={() => { setPicking(!picking); setQuery(""); }}>
          {picking ? "收起名單" : "選擇玩家"}
        </button>
      </div>
      {picking && (
        <div className="space-y-2 rounded-xl border bg-card p-3">
          <input type="search" className="h-11 w-full rounded-lg border bg-background px-3"
            aria-label="搜尋玩家" placeholder={hasNumbers ? "輸入號碼或暱稱" : "輸入暱稱"} value={query} onChange={e => setQuery(e.target.value)} />
          <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto">
            {choices.map(p => (
              <button key={p.id} className={`${tab(selected === p.id)} break-words px-2`} onClick={() => select(p.id)}>
                {nameOf(roster, p.id)}{viewerId === p.id && "（我）"}
              </button>
            ))}
          </div>
          {!choices.length && <p className="text-sm">{roster ? "找不到符合的玩家" : "名單載入中…"}</p>}
        </div>
      )}
      {other && <div className="flex items-center justify-between gap-2 rounded-lg bg-muted px-3 text-sm">
        <strong className="break-words">查看 {nameOf(roster, selected)} 的戰鬥</strong>
        <button className="min-h-11 shrink-0 underline" onClick={() => select("")}>清除篩選</button>
      </div>}
      {error && <p role="alert" className="text-sm">暫時無法讀取公開戰鬥紀錄。</p>}
      {loading ? <p className="text-sm">載入中…</p> :
        !entries.length && !error ? <p className="text-sm">目前沒有符合的戰鬥紀錄。</p> : (
          <ul className="space-y-2">
            {entries.map(({ id, type, event }, i) => {
              const round = GAME_STAGES[event.stageIndex]?.round;
              return (
                <li key={type + id}>
                  {(i === 0 || GAME_STAGES[entries[i-1].event.stageIndex]?.round !== round) && (
                    <h3 className="mb-2 flex items-center justify-between pt-2 font-semibold">
                      第 {round} 回合
                      {i === 0 && <span className="text-xs font-normal text-muted-foreground">最新戰鬥在上方</span>}
                    </h3>
                  )}
                  <div className="divide-y rounded-xl border bg-card px-3">
                    {type === "penalty" ? (
                      <p className="py-3 text-sm">跳過兩次且未參與戰鬥，你失去 {event.amount} 點生命值。</p>
                    ) : (
                      <>
                        <Outcome outcome={event} roster={roster} viewerId={viewerId} />
                        {event.followUp && <Outcome outcome={event.followUp} roster={roster} viewerId={viewerId} followUp />}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
    </section>
  );
}
