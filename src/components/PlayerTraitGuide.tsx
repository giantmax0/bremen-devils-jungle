import { ChevronDown, LockKeyhole } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DB_PATH, GAME_STAGE_TYPE, GAME_STAGES, GAME_STATUS } from "@/constants";
import type { IGame, IPlayerSummary } from "@/interfaces";
import { getAvailableTraits, getTraitDescription, getTraitLabel } from "@/utils/labelHelper";

import { useData } from "@/services/firebaseHelpers";
import type { PublicAuctionAward } from "@/services/playerHistory";

export function PlayerTraitGuide({ game, roster }: {
  game: IGame;
  roster: Record<string, IPlayerSummary> | null;
}) {
  const { data, loading, error } = useData<Record<string, PublicAuctionAward>>(DB_PATH.PUBLIC_AUCTION_AWARDS);
  if (game.status === GAME_STATUS.JOINING) return null;

  const winners = new Map<PublicAuctionAward["trait"], PublicAuctionAward>();
  for (const award of Object.values(data ?? {})) {
    if (award.gameCreatedAt !== game.createdAt) continue;
    const previous = winners.get(award.trait);
    if (!previous || award.timestamp > previous.timestamp) winners.set(award.trait, award);
  }

  return (
    <Card className="border-0 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">技能卡圖鑑</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {GAME_STAGES.map((stage, index) => {
          if (stage.type !== GAME_STAGE_TYPE.EVOLUTION) return null;
          const title = `第 ${stage.round} 回合`;
          const isEnded = game.status === GAME_STATUS.ENDED;
          if (!isEnded && game.stageIndex < index) {
            return (
              <div key={stage.round} className="flex min-h-11 items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
                <span>{title}</span>
                <span className="flex items-center gap-1 text-muted-foreground">
                  <LockKeyhole className="h-4 w-4" aria-hidden="true" />
                  演化開始後揭曉
                </span>
              </div>
            );
          }

          return (
            <details key={stage.round} open={!isEnded && game.stageIndex === index}
              className="group rounded-md border">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
                {title}
                <ChevronDown className="h-4 w-4 text-muted-foreground group-open:rotate-180" aria-hidden="true" />
              </summary>
              <ul className="divide-y border-t px-3">
                {getAvailableTraits(stage.round).map((trait) => {
                  const award = winners.get(trait);
                  const player = award && roster?.[award.playerId];
                  return (
                    <li key={trait} className="py-3">
                      <h3 className="text-sm font-semibold">{getTraitLabel(trait)}</h3>
                      <p className="mt-1 text-xs font-medium">
                        {error ? "暫時無法讀取得標資料" :
                          loading || (award && !roster) ? "得標資料載入中…" :
                          player ? `得標者：${player.number} 號 ${player.nickname}` :
                          award ? "得標者資料暫時無法顯示" : "尚無得標紀錄"}
                      </p>
                      <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                        {getTraitDescription(trait)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </details>
          );
        })}
      </CardContent>
    </Card>
  );
}
