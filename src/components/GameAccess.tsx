import { useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { get, ref, set } from "firebase/database";
import { auth, database } from "@/firebaseConfig";
import { Button } from "@/components/ui/button";
import { useData } from "@/services/firebaseHelpers";

let playerSignIn: Promise<unknown> | undefined;

function useSession() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  return user;
}

function AccessScreen({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen grid place-items-center p-6">
      <div className="w-full max-w-md space-y-4 text-center">{children}</div>
    </main>
  );
}

export function AdminAccess({ children }: { children: ReactNode }) {
  const user = useSession();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function signIn() {
    setError("");
    setPending(true);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch {
      setError("Google 登入失敗，請確認瀏覽器允許彈出視窗後再試。");
    } finally {
      setPending(false);
    }
  }

  if (user === undefined) return <AccessScreen>確認登入狀態中…</AccessScreen>;
  if (user?.providerData.some((provider) => provider.providerId === "google.com")) {
    return <AdminPermission key={user.uid} user={user}>{children}</AdminPermission>;
  }
  return (
    <AccessScreen>
      <h1 className="text-xl font-bold">工作人員登入</h1>
      <Button onClick={signIn} disabled={pending}>使用 Google 登入</Button>
      {error && <p role="alert">{error}</p>}
    </AccessScreen>
  );
}

function AdminPermission({ user, children }: { user: User; children: ReactNode }) {
  const { data: isAdmin, loading, error } = useData<boolean>(`admins/${user.uid}`);
  const [signOutError, setSignOutError] = useState(false);
  if (loading) return <AccessScreen>確認後台權限中…</AccessScreen>;
  if (isAdmin === true) return <>{children}</>;

  return (
    <AccessScreen>
      <h1 className="text-xl font-bold">等待後台授權</h1>
      <p>{error ? "無法讀取後台權限，請檢查資料庫規則。" : "請將下方 UID 提供給專案管理員。"}</p>
      <p className="break-all font-mono">{user.uid}</p>
      <Button variant="outline" onClick={() => void signOut(auth).catch(() => setSignOutError(true))}>
        切換帳號
      </Button>
      {signOutError && <p role="alert">登出失敗，請重新整理後再試。</p>}
    </AccessScreen>
  );
}

export function PlayerSession({ children }: { children: ReactNode }) {
  const user = useSession();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (user !== null) return;
    let cancelled = false;
    playerSignIn ??= signInAnonymously(auth).finally(() => {
      playerSignIn = undefined;
    });
    void playerSignIn.catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => { cancelled = true; };
  }, [user]);

  if (user) return <>{children}</>;
  return (
    <AccessScreen>
      {failed ? (
        <>
          <p role="alert">無法連上遊戲，請確認網路後重新整理。</p>
          <Button onClick={() => window.location.reload()}>重新整理</Button>
        </>
      ) : "連接遊戲中…"}
    </AccessScreen>
  );
}

export function PlayerAccess({ children }: { children: ReactNode }) {
  const { playerId } = useParams();
  const { hash, pathname, search } = useLocation();
  const navigate = useNavigate();
  const uid = auth.currentUser?.uid;
  const token = new URLSearchParams(hash.slice(1)).get("reconnect");
  const [status, setStatus] = useState<"pending" | "granted" | "denied">("pending");
  const [verifiedPlayerId, setVerifiedPlayerId] = useState<string>();

  useEffect(() => {
    if (!uid || !playerId || uid === playerId) return;
    let cancelled = false;
    const claim = ref(database, `reconnectClaims/${playerId}/${uid}`);
    async function checkAccess() {
      setStatus("pending");
      try {
        if (token) await set(claim, token);
        const allowed = (await get(claim)).exists();
        if (cancelled) return;
        setVerifiedPlayerId(allowed ? playerId : undefined);
        setStatus(allowed ? "granted" : "denied");
        if (token && allowed) navigate(pathname + search, { replace: true });
      } catch {
        if (!cancelled) setStatus("denied");
      }
    }
    void checkAccess();
    return () => { cancelled = true; };
  }, [uid, playerId, token, pathname, search, navigate]);

  if (uid && (uid === playerId || (status === "granted" && verifiedPlayerId === playerId))) {
    return <>{children}</>;
  }
  return (
    <AccessScreen>
      {status === "denied" ? "這個連結無法恢復玩家資料，請向工作人員索取專屬 QR Code。" : "核對玩家連結中…"}
    </AccessScreen>
  );
}
