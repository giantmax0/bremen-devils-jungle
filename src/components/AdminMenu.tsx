"use client";

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Menu, Moon, Sun, Monitor, QrCode, Heart, RotateCcw, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/components/ThemeProvider";
import { GAME_STAGES, GAME_STAGE_TYPE, GAME_STATUS } from "@/constants";
import type { IGame } from "@/interfaces";
import { getStartingHp, resetGame } from "@/utils/game";
import { COMBAT_CHANGED, resetCombatState } from "@/services/combatServices";

type Action = "重置血量" | "重置整局遊戲";
type Props = { game: IGame | null; count: number; onCombatReset: () => void };

export function AdminMenu(props: Props) {
  const { game, count } = props;
  const key = [game?.createdAt, game?.stageIndex, game?.status, game?.combatRevision, count].join("/");
  return <MenuActions key={key} {...props} />;
}

function MenuActions({ game, count, onCombatReset }: Props) {
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [action, setAction] = useState<Action | null>(null);
  const canReset = game?.status === GAME_STATUS.IN_PROGRESS &&
    GAME_STAGES[game.stageIndex]?.type === GAME_STAGE_TYPE.COMBAT && count > 0;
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
          <DropdownMenuItem onSelect={() => setTheme(dark ? "light" : "dark")} className="min-h-12 gap-2">
            <ThemeIcon className="h-4 w-4" />切換至{dark ? "淺色" : "深色"}模式
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {canReset && (
            <DropdownMenuItem onSelect={() => setAction("重置血量")} className="min-h-12 gap-2">
              <Heart className="h-4 w-4" />重置全員血量
            </DropdownMenuItem>
          )}
          <DropdownMenuItem disabled={!game} onSelect={() => setAction("重置整局遊戲")} className="min-h-12 gap-2 text-destructive">
            <RotateCcw className="h-4 w-4" />重置整局遊戲
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {action && game && (
        <GameManagement
          action={action}
          game={game} count={count} onClose={() => setAction(null)} onCombatReset={onCombatReset}
        />
      )}
    </div>
  );
}

function GameManagement({ game, count, action, onClose, onCombatReset }: Props & {
  game: IGame;
  action: Action;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const stage = GAME_STAGES[game.stageIndex];
  const canReset = game.status === GAME_STATUS.IN_PROGRESS && stage?.type === GAME_STAGE_TYPE.COMBAT && count > 0;
  const ready = !busy && (action !== "重置血量" || canReset);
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
      onClose();
      toast.error(error instanceof Error && error.message === COMBAT_CHANGED
        ? "遊戲狀態已改變，請重新核對。" : "操作失敗，請檢查連線與權限。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={value => { if (!value && !busy) onClose(); }}>
      <DialogContent className="max-h-[90dvh] w-[94vw] max-w-md overflow-y-auto rounded-xl">
        <DialogTitle>{action === "重置血量" ? "確定重置全員血量？" : "確定重置整局遊戲？"}</DialogTitle>
        <DialogDescription>
          {game.status === GAME_STATUS.JOINING ? "等待加入" : game.status === GAME_STATUS.ENDED ? "本局已結束" :
            stage?.round ? `第 ${stage.round} 回合` : "準備階段"} · {count} 位玩家
        </DialogDescription>
        <p>{action === "重置血量" ? hpInfo : clearInfo}</p>
        <p className="flex items-center gap-2 font-semibold text-destructive">
          <TriangleAlert className="h-5 w-5" />此操作無法復原
        </p>
        <div className="flex gap-3">
          <Button autoFocus className="min-h-12 flex-1" variant="outline" disabled={busy} onClick={onClose}>取消</Button>
          <Button type="button" className="min-h-12 flex-1" variant="destructive" disabled={!ready} onClick={execute}>
            {busy ? "處理中…" : action === "重置血量" ? "確認重置血量" : "確認清除整局"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
