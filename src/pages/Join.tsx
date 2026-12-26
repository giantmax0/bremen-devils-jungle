"use client";

import { useState } from "react";
import { JoinScreen } from "@/components/JoinScreen";

import { createPlayer, GAME_FULL } from "../utils";
import { DB_PATH, GAME_STATUS } from "@/constants";
import type { IGame } from "@/interfaces";
import { useData } from "@/services/firebaseHelpers";
import { toast } from "sonner";

export const getJoinStatusMessage = (
  status: IGame["status"] | undefined,
  loading: boolean,
  error: Error | null,
) => {
  if (loading) return "正在確認遊戲是否開放報名…";
  if (error) return "無法讀取遊戲狀態，請重新整理後再試。";
  if (status === GAME_STATUS.IN_PROGRESS) return "遊戲已開始，本場已停止報名。";
  if (status === GAME_STATUS.ENDED) return "本場遊戲已結束，請等待主持人開放下一場。";
  return "遊戲尚未開放報名，請等待主持人建立新遊戲。";
};

const Join = () => {
  const [isJoining, setIsJoining] = useState(false);
  const { data: game, loading, error } = useData<IGame>(DB_PATH.GAME);

  const handleJoin = async (nickname: string) => {
    setIsJoining(true);
    try {
      const playerId = await createPlayer(nickname);
      window.location.href = `/player/${playerId}`;
    } catch (error) {
      console.error("Failed to create player:", error);
      toast.error(error instanceof Error && error.message === GAME_FULL
        ? "名額已滿（14 人）"
        : "無法加入遊戲，請確認活動仍開放報名後再試。");
      setIsJoining(false);
    }
  };

  const open = isJoining || (!loading && !error && game?.status === GAME_STATUS.JOINING);
  return (
    <JoinScreen
      onJoin={handleJoin}
      isJoining={isJoining}
      status={open ? undefined : getJoinStatusMessage(game?.status, loading, error)}
    />
  );
};

export default Join;
