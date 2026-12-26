import { useState, type FormEvent } from "react";

interface JoinScreenProps {
  onJoin: (nickname: string) => void;
  isJoining: boolean;
  status?: string;
}

export const JoinScreen = ({ onJoin, isJoining, status }: JoinScreenProps) => {
  const [nickname, setNickname] = useState("");
  const name = nickname.trim();
  const disabled = !!status || isJoining || !name || name.length > 20;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!disabled) onJoin(name);
  };

  return (
    <main className="jungle-cover">
      <form className="jungle-poster jungle-join" onSubmit={handleSubmit}>
        <img
          src="/evolution-cover.png"
          alt="魔鬼的邀請・演化之戰。吃或被吃，你選哪邊？"
          fetchPriority="high"
        />
        {status ? (
          <p className="join-status" role="status">{status}</p>
        ) : (
          <input
            aria-label="玩家姓名"
            name="nickname"
            placeholder="請輸入玩家姓名"
            autoComplete="nickname"
            enterKeyHint="go"
            maxLength={20}
            required
            value={nickname}
            disabled={isJoining}
            onChange={(event) => setNickname(event.target.value)}
          />
        )}
        <button type="submit" disabled={disabled}>
          {isJoining ? <span role="status">加入中…</span> : <span className="sr-only">進入遊戲</span>}
        </button>
      </form>
    </main>
  );
};
