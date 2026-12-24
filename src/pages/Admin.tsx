import { useData } from "@/services/firebaseHelpers";
import { DB_PATH } from "@/constants";
import { TargetAnnouncements } from "@/components/TargetAnnouncements";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  createDummyPlayer,
  createGame,
  useGame,
  usePlayers,
  useStartGame,
} from "../utils";
import {
  GAME_STATUS,
  PLAYER_COUNT,
  GAME_STAGE_TYPE,
  GAME_STAGES,
} from "../constants";
import { Button } from "@/components/ui/button";
import { AdminCombatSelector } from "@/components/AdminCombatSelector";
import { AdminStageController } from "@/components/AdminStageController";
import { AdminSpeciesExtinction } from "@/components/AdminSpeciesExtinction";
import { AdminHpTransfer } from "@/components/AdminHpTransfer";
import { syncPlayerHistory } from "@/services/playerHistory";
import { AdminHpController } from "@/components/AdminHpController";
import { AdminTraitAssignment } from "@/components/AdminTraitAssignment";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminLogViewer } from "@/components/AdminLogViewer";
import { AdminMenu } from "@/components/AdminMenu";
import { Separator } from "@/components/ui/separator";
import {
  AlertCircle,
  Heart,
  Clock,
  FileText,
  Plus,
  Play,
  Zap,
  Swords,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const Admin = () => {
  const [activeTab, setActiveTab] = useState("stage");
  const [combatKey, setCombatKey] = useState(0);
  const [isCreating, setIsCreating] = useState(false);
  const [isAddingDummy, setIsAddingDummy] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const { data: game, loading: gameLoading } = useGame();
  const { data: players, loading: playersLoading } = usePlayers();
  const { data: combatLogs } = useData<Record<string, {
    type?: string; gameCreatedAt: string; elementNumber: number; affectedIds?: string[]; affectedCount: number;
  }>>(DB_PATH.COMBAT_LOGS);
  const extinction = Object.values(combatLogs ?? {}).find(log =>
    log.type === "species-extinction" && log.gameCreatedAt === game?.createdAt);
  const gameCreatedAt = game?.createdAt;
  useEffect(() => {
    if (gameCreatedAt) void syncPlayerHistory(gameCreatedAt).catch(console.error);
  }, [gameCreatedAt]);
  const startGame = useStartGame();

  const playerCount = Object.values(players || {}).length;
  const hasEnoughPlayers = playerCount >= PLAYER_COUNT.MIN;
  const hasReachedMaxPlayers = playerCount >= PLAYER_COUNT.MAX;
  // const isGameInProgress = game?.status === GAME_STATUS.IN_PROGRESS;

  // Check if current stage is evolution
  const currentStageIndex = game?.stageIndex ?? -1;
  const currentStage = GAME_STAGES[currentStageIndex] ?? -1;
  const isEvolutionStage = currentStage.type === GAME_STAGE_TYPE.EVOLUTION;
  const isCombatStage = currentStage.type === GAME_STAGE_TYPE.COMBAT;

  async function handleCreateGame() {
    if (game?.status === GAME_STATUS.ENDED && !window.confirm("建立新遊戲會移除本局名單、重連連結與紀錄。確定繼續？")) return;
    setIsCreating(true);
    try {
      await createGame();
    } catch {
      toast.error("無法建立遊戲，請確認網路和後台權限後再試。");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleStartGame() {
    setIsStarting(true);
    try {
      await startGame();
    } catch {
      toast.error("無法開始遊戲，請確認最新人數後再試。");
    } finally {
      setIsStarting(false);
    }
  }

  async function handleAddDummy() {
    setIsAddingDummy(true);
    try {
      if (!(await createDummyPlayer(playerCount))) {
        toast.info(`已達 ${PLAYER_COUNT.MAX} 人上限`);
      }
    } catch {
      toast.error("無法新增測試玩家，請確認網路後再試。");
    } finally {
      setIsAddingDummy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header - Fixed on mobile */}
      <div className="sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b">
        <div className="container mx-auto px-4 py-3 max-w-5xl">
          {/* Title and Menu Row */}
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold">
              管理員控制台
            </h1>
            <div className="ml-auto">
              <AdminMenu game={game} count={playerCount} onCombatReset={() => setCombatKey(k => k + 1)} />
            </div>
          </div>

          {/* Action Buttons Row */}
          <div className="flex flex-wrap gap-2">
            {(!game || game?.status === GAME_STATUS.ENDED) && (
              <Button
                onClick={handleCreateGame}
                disabled={isCreating || gameLoading}
                size="sm"
                className="flex-1 sm:flex-none min-h-[44px]"
              >
                <Plus className="h-4 w-4 mr-1" />
                <span className="text-sm">建立新遊戲</span>
              </Button>
            )}
            {game?.status === GAME_STATUS.JOINING && (
              <>
                <Button
                  disabled={!hasEnoughPlayers || playerCount > PLAYER_COUNT.MAX || isStarting || isAddingDummy}
                  onClick={handleStartGame}
                  size="sm"
                  className="bg-green-600 hover:bg-green-700 flex-1 sm:flex-none min-h-[44px]"
                >
                  <Play className="h-4 w-4 mr-1" />
                  <span className="text-sm">開始遊戲</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={hasReachedMaxPlayers || isAddingDummy || isStarting}
                  onClick={handleAddDummy}
                  className="flex-1 sm:flex-none min-h-[44px]"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  <span className="text-sm">
                    {isAddingDummy ? "新增中…" : "測試玩家"}
                  </span>
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-4 max-w-5xl">
        {game?.status === GAME_STATUS.ENDED && (
          <Alert className="mb-4">
            <AlertTitle>本局玩家操作已關閉</AlertTitle>
            <AlertDescription>主持人仍可操作後台、查看和更正結果。</AlertDescription>
          </Alert>
        )}
        {gameLoading || playersLoading ? (
          <div className="flex justify-center items-center h-64">
            <p className="text-base sm:text-lg">載入中...</p>
          </div>
        ) : !game ? (
          <Alert className="mx-2">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle className="text-base">未找到遊戲</AlertTitle>
            <AlertDescription className="text-sm">
              請點擊「建立新遊戲」按鈕開始一個新的遊戲。
            </AlertDescription>
          </Alert>
        ) : game.status === GAME_STATUS.JOINING ? (
          <GameSetupStatus
            playerCount={playerCount}
            minPlayers={PLAYER_COUNT.MIN}
            maxPlayers={PLAYER_COUNT.MAX}
          />
        ) : (
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="w-full"
          >
            {players && game.status === GAME_STATUS.IN_PROGRESS &&
              (isCombatStage || currentStage.type === GAME_STAGE_TYPE.DISCUSSION) && (
                <TargetAnnouncements stageIndex={currentStageIndex} key={game.createdAt} players={players}
                  extinction={extinction} gameId={String(game.createdAt)} combat={isCombatStage} />
              )}
            {/* Sticky Tab Bar for Mobile */}
            <div className="sticky top-[89px] sm:top-[97px] z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b mb-4 -mx-4 px-4 py-2">
              <TabsList
                className={`grid w-full h-auto ${isCombatStage || isEvolutionStage ? "grid-cols-5" : "grid-cols-4"}`}
              >
                <TabsTrigger
                  value="stage"
                  className="flex flex-col sm:flex-row gap-1 sm:gap-2 text-xs sm:text-sm min-h-[44px] sm:min-h-[36px]"
                >
                  <Clock className="h-4 w-4" />
                  <span>階段</span>
                </TabsTrigger>
                <TabsTrigger
                  value="hp"
                  className="flex flex-col sm:flex-row gap-1 sm:gap-2 text-xs sm:text-sm min-h-[44px] sm:min-h-[36px]"
                >
                  <Heart className="h-4 w-4" />
                  <span>血量</span>
                </TabsTrigger>
                {isCombatStage && (
                  <TabsTrigger
                    value="combat"
                    className="flex flex-col sm:flex-row gap-1 sm:gap-2 text-xs sm:text-sm min-h-[44px] sm:min-h-[36px]"
                  >
                    <Swords className="h-4 w-4" />
                    <span>戰鬥</span>
                  </TabsTrigger>
                )}
                {isEvolutionStage && (
                  <TabsTrigger
                    value="traits"
                    className="flex flex-col sm:flex-row gap-1 sm:gap-2 text-xs sm:text-sm min-h-[44px] sm:min-h-[36px]"
                  >
                    <Zap className="h-4 w-4" />
                    <span>性狀</span>
                  </TabsTrigger>
                )}
                <TabsTrigger
                  value="log"
                  className="flex flex-col sm:flex-row gap-1 sm:gap-2 text-xs sm:text-sm min-h-[44px] sm:min-h-[36px]"
                >
                  <FileText className="h-4 w-4" />
                  <span>日誌</span>
                </TabsTrigger>
                <TabsTrigger value="transfers" className="min-h-[44px] gap-1 px-1 text-xs sm:text-sm">
                  血量交易
                </TabsTrigger>
              </TabsList>
            </div>

            {isCombatStage && (
              <TabsContent value="combat" className="mt-0">
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-lg sm:text-xl">
                      戰鬥控制
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    {players && game && (
                      <AdminCombatSelector
                        key={combatKey}
                        players={Object.values(players)}
                        game={game}
                        allPlayers={players}
                      />
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            )}

            <TabsContent value="hp" className="mt-0">
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg sm:text-xl">血量控制</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  {players && <AdminHpController players={players} stageIndex={game.stageIndex} />}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="stage" className="mt-0">
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg sm:text-xl">階段控制</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <AdminStageController />
                  {game && players && currentStage.type === GAME_STAGE_TYPE.DISCUSSION && (
                    <>
                      <AdminSpeciesExtinction game={game} players={players} />
                      <AdminHpTransfer game={game} players={players} />
                    </>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {isEvolutionStage && (
              <TabsContent value="traits" className="mt-0">
                {players && game && (
                  <AdminTraitAssignment
                    players={players}
                    game={game}
                  />
                )}
              </TabsContent>
            )}

            <TabsContent value="log" className="mt-0">
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg sm:text-xl">遊戲日誌</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <Tabs defaultValue="combat">
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="combat">戰鬥日誌</TabsTrigger>
                      <TabsTrigger value="trading">交易日誌</TabsTrigger>
                    </TabsList>
                    <TabsContent value="combat"><AdminLogViewer mode="combat" /></TabsContent>
                    <TabsContent value="trading"><AdminLogViewer mode="trading" /></TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="transfers" className="mt-0">
              <Card>
                <CardHeader className="pb-4"><CardTitle>血量交易紀錄</CardTitle></CardHeader>
                <CardContent className="pt-0"><AdminLogViewer mode="transfers" /></CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}
      </div>
    </div>
  );
};

type GameSetupStatusProps = {
  playerCount: number;
  minPlayers: number;
  maxPlayers: number;
};

const GameSetupStatus = ({
  playerCount,
  minPlayers,
  maxPlayers,
}: GameSetupStatusProps) => (
  <Card className="mx-2">
    <CardHeader className="pb-4">
      <CardTitle className="text-lg sm:text-xl">遊戲設置</CardTitle>
    </CardHeader>
    <CardContent className="pt-0">
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="text-center p-4 bg-muted rounded-lg">
            <div className="text-sm text-muted-foreground">當前玩家</div>
            <div className="text-2xl font-bold">{playerCount}</div>
          </div>
          <div className="text-center p-4 bg-muted rounded-lg">
            <div className="text-sm text-muted-foreground">最少需要</div>
            <div className="text-2xl font-bold">{minPlayers}</div>
          </div>
          <div className="text-center p-4 bg-muted rounded-lg">
            <div className="text-sm text-muted-foreground">最大人數</div>
            <div className="text-2xl font-bold">{maxPlayers}</div>
          </div>
        </div>
        <Separator />
        <div className="text-center">
          {playerCount < minPlayers ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle className="text-base">玩家不足</AlertTitle>
              <AlertDescription className="text-sm">
                需要至少 {minPlayers} 名玩家才能開始遊戲。
              </AlertDescription>
            </Alert>
          ) : (
            <Alert className="bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-900">
              <AlertTitle className="text-green-800 dark:text-green-300 text-base">
                準備就緒
              </AlertTitle>
              <AlertDescription className="text-green-700 dark:text-green-400 text-sm">
                已有足夠玩家，可以開始遊戲。
              </AlertDescription>
            </Alert>
          )}
        </div>
      </div>
    </CardContent>
  </Card>
);

export default Admin;
