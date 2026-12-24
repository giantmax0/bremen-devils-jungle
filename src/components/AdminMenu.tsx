"use client";

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Menu, Moon, Sun, Monitor, QrCode, Settings, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/components/ThemeProvider";
import { GAME_STAGES, GAME_STAGE_TYPE, GAME_STATUS } from "@/constants";
import type { IGame } from "@/interfaces";
import { getStartingHp, resetGame } from "@/utils/game";
import { COMBAT_CHANGED, resetCombatState } from "@/services/combatServices";

type Action = "重置血量" | "清除本局";
type Props = { game: IGame | null; count: number; onCombatReset: () => void };

export function AdminMenu({ game, count, onCombatReset }: Props) {
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const joinLinks = () => navigate("/admin/join-links");
  const dark = theme === "dark";
  const ThemeIcon = dark ? Moon : theme === "light" ? Sun : Monitor;

  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" onClick={joinLinks} className="min-h-11 gap-1 px-2 sm:px-3">
        <QrCode className="h-5 w-5" />
        <span><span className="hidden sm:inline">玩家</span>重新加入<span className="hidden sm:inline">連結</span></span>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="開啟選單">
            <Menu className="h-5 w-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onSelect={joinLinks} className="min-h-12 gap-2">
            <QrCode className="h-4 w-4" />玩家重新加入連結
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setTheme(dark ? "light" : "dark")} className="min-h-12 gap-2">
            <ThemeIcon className="h-4 w-4" />切換至{dark ? "淺色" : "深色"}模式
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={!game} onSelect={() => setOpen(true)} className="min-h-12 gap-2">
            <Settings className="h-4 w-4" />遊戲管理
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {open && game && (
        <GameManagement
          key={[game.createdAt, game.stageIndex, game.status, game.combatRevision, count].join("/")}
          game={game} count={count} onClose={() => setOpen(false)} onCombatReset={onCombatReset}
        />
      )}
    </div>
  );
}

function GameManagement({ game, count, onClose, onCombatReset }: Props & { game: IGame; onClose: () => void }) {
  const [action, setAction] = useState<Action | null>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const stage = GAME_STAGES[game.stageIndex];
  const canReset = game.status === GAME_STATUS.IN_PROGRESS && stage?.type === GAME_STAGE_TYPE.COMBAT && count > 0;
  const ready = !busy && action !== null && typed === action && (action !== "重置血量" || canReset);
  const hpInfo = `將全員恢復至 ${getStartingHp(count)} 血，復活死亡玩家並清除戰鬥狀態。保留目前階段、元素與技能。`;
  const clearInfo = "移除所有玩家、重連連結與本局紀錄。下一局須重新加入。";

  async function execute() {
    if (!ready || !action) return;
    setBusy(true);
    try {
      if (action === "重置血量") {
        await resetCombatState(game, count);
        onCombatReset();
        toast.success("已重置全員血量與戰鬥狀態");
      } else {
        await resetGame(game);
        toast.success("已清除本局");
      }
      onClose();
    } catch (error) {
      setTyped("");
      toast.error(error instanceof Error && error.message === COMBAT_CHANGED
        ? "遊戲狀態已改變，請重新核對。" : "操作失敗，請檢查連線與權限。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={value => { if (!value && !busy) onClose(); }}>
      <DialogContent className="max-h-[90dvh] w-[94vw] max-w-md overflow-y-auto rounded-xl">
        <DialogTitle>{action ? `確認${action}` : "遊戲管理"}</DialogTitle>
        <DialogDescription>
          {game.status === GAME_STATUS.JOINING ? "等待加入" : game.status === GAME_STATUS.ENDED ? "本局已結束" :
            stage?.round ? `第 ${stage.round} 回合` : "準備階段"} · {count} 位玩家
        </DialogDescription>
        {!action ? (
          <>
            {canReset && (
              <section className="space-y-2 rounded-lg border p-3">
                <h3 className="font-semibold">重置血量與戰鬥狀態</h3>
                <p className="text-sm">{hpInfo}</p>
                <Button variant="outline" onClick={() => setAction("重置血量")}>查看重置選項</Button>
              </section>
            )}
            <section className="space-y-2 rounded-lg border border-destructive/40 p-3">
              <h3 className="font-semibold text-destructive">清除本局</h3>
              <p className="text-sm">{clearInfo}</p>
              <Button variant="outline" onClick={() => setAction("清除本局")}>查看清除選項</Button>
            </section>
            <Button variant="secondary" onClick={onClose}>返回主持頁</Button>
          </>
        ) : (
          <>
            <p>{action === "重置血量" ? hpInfo : clearInfo}</p>
            <p className="flex items-center gap-2 font-semibold text-destructive">
              <TriangleAlert className="h-5 w-5" />此操作無法復原
            </p>
            <label htmlFor="reset-confirmation">請輸入「<strong>{action}</strong>」以確認</label>
            <Input id="reset-confirmation" autoComplete="off" disabled={busy}
              value={typed} onChange={event => setTyped(event.target.value)} />
            <Button variant="outline" disabled={busy} onClick={onClose}>取消，返回主持頁</Button>
            <Button type="button" variant="destructive" disabled={!ready} onClick={execute}>
              {busy ? "處理中…" : `確認${action}`}
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
