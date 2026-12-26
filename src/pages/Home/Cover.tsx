import { useState } from "react";
import { PlayerSession } from "@/components/GameAccess";
import Home from "./index";

export default function Cover() {
  const [entered, setEntered] = useState(false);
  if (entered) {
    return <PlayerSession><Home /></PlayerSession>;
  }

  return (
    <main className="jungle-cover">
      <div className="jungle-poster">
        <img
          src="/evolution-cover.png"
          alt="魔鬼的邀請・演化之戰。吃或被吃，你選哪邊？"
          fetchPriority="high"
        />
        <button type="button" onClick={() => setEntered(true)}>
          <span className="sr-only">進入遊戲</span>
        </button>
      </div>
    </main>
  );
}
