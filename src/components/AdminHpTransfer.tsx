import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GAME_STATUS } from "@/constants";
import type { IGame, IPlayer } from "@/interfaces";
import { getMaxHpTransfer, TRADE_RECEIVE_LIMIT, transferHp } from "@/services/hpTransfers";

export function AdminHpTransfer({ game, players }: {
  game: IGame;
  players: Record<string, IPlayer>;
}) {
  const [giverId, setGiverId] = useState("");
  const [receiverId, setReceiverId] = useState("");
  const [amount, setAmount] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (game.status !== GAME_STATUS.IN_PROGRESS) return null;

  const living = Object.values(players)
    .filter((player) => !player.isDead && player.hp > 0)
    .sort((a, b) => a.number - b.number);
  const giver = living.find((player) => player.id === giverId);
  const receiver = living.find((player) => player.id === receiverId);
  const received = receiver?.tradeReceivedHp ?? 0;
  const max = giver && receiver ? getMaxHpTransfer(giver, receiver) : 0;
  const amountHp = Number(amount);
  const canSubmit = giver && receiver && giver.id !== receiver.id &&
    Number.isInteger(amountHp) && amountHp > 0 && amountHp <= max;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit || !giver || !receiver || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await transferHp(game, giver.id, receiver.id, amountHp);
      toast.success(`${giver.number} 號 ${giver.nickname} 已轉 ${amountHp} 血給 ${receiver.number} 號 ${receiver.nickname}。`);
      setAmount("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      toast.error(/permission.denied/i.test(message)
        ? "交易未成立，請核對目前階段、血量和接收額度。"
        : message || "血量交易失敗。");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-5 space-y-3 rounded-lg border p-4">
      <h3 className="font-semibold">血量交易</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">
          給血玩家
          <select value={giver?.id ?? ""} disabled={isSubmitting}
            onChange={(event) => {
              const next = event.target.value;
              setGiverId(next);
              if (next === receiverId) setReceiverId("");
              setAmount("");
            }} className="h-10 rounded-md border bg-background px-2">
            <option value="">選擇給血玩家</option>
            {living.map((player) => (
              <option key={player.id} value={player.id}>
                {player.number} 號 {player.nickname}（{player.hp} 血）
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          收血玩家
          <select value={receiver?.id ?? ""} disabled={isSubmitting}
            onChange={(event) => { setReceiverId(event.target.value); setAmount(""); }}
            className="h-10 rounded-md border bg-background px-2">
            <option value="">選擇收血玩家</option>
            {living.filter((player) => player.id !== giver?.id).map((player) => (
              <option key={player.id} value={player.id}>
                {player.number} 號 {player.nickname}（已收 {player.tradeReceivedHp ?? 0}／{TRADE_RECEIVE_LIMIT}）
              </option>
            ))}
          </select>
        </label>
      </div>
      {receiver && (
        <p role="status" className="text-sm text-muted-foreground">
          本局已收 {received}／{TRADE_RECEIVE_LIMIT} 血，還能收 {TRADE_RECEIVE_LIMIT - received} 血。
          {giver && ` 本筆最多可轉 ${max} 血。`}
        </p>
      )}
      <label className="grid max-w-xs gap-1 text-sm">
        血量點數
        <Input type="number" min={1} max={max} step={1} value={amount}
          onChange={(event) => setAmount(event.target.value)} disabled={isSubmitting || max < 1} />
      </label>
      <Button type="submit" disabled={!canSubmit || isSubmitting}>
        {isSubmitting ? "處理中…" : "確認血量交易"}
      </Button>
    </form>
  );
}
