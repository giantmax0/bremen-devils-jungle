import { Users } from "lucide-react";
import type { IPlayerSummary } from "@/interfaces";

export const PlayerGrid = ({
  players,
  title,
}: {
  players: IPlayerSummary[];
  title: string;
}) => (
  <section className="mx-auto w-full max-w-screen-sm px-4">
    <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
      <Users className="h-5 w-5" />
      {title}
    </h2>
    {players.length ? (
      <ul className="space-y-2">
        {players.map((player) => (
          <li key={player.id} className="rounded-lg border bg-card px-4 py-3">
            {player.nickname}
          </li>
        ))}
      </ul>
    ) : <p className="text-muted-foreground">尚無玩家加入</p>}
  </section>
);
