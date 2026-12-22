"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { get, ref } from "firebase/database";
import type { IGame, IPlayer } from "@/interfaces";
import { DB_PATH, EVOLUTION_TRAITS, GAME_STATUS } from "@/constants";
import { database } from "@/firebaseConfig";
import {
  getTraitLabel,
  getPlayerTypeLabel,
  getAvailableTraits,
} from "@/utils/labelHelper";
import { updateData } from "@/services/firebaseHelpers";
import {
  Check,
  Zap,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Heart,
  ArrowRight,
  Crown,
  Bug,
  Skull,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface AdminTraitAssignmentProps {
  players: { [key: string]: IPlayer };
  game: IGame;
}

const TRAIT_SUMMARIES: Record<EVOLUTION_TRAITS, string> = {
  [EVOLUTION_TRAITS.GENE_MUTATION]: "得標少付 3 血",
  [EVOLUTION_TRAITS.DEADLY_POISON]: "防守被擊殺時反殺",
  [EVOLUTION_TRAITS.BLOODTHIRSTY]: "主動攻擊成功多吸 2 血",
  [EVOLUTION_TRAITS.SHARP_SPIKES]: "被攻擊時先扣攻方 2 血",
  [EVOLUTION_TRAITS.HORUS_EYE]: "每輪討論可查一人的血量",
  [EVOLUTION_TRAITS.AMPHIBIOUS]: "同元素交戰時，僅有兩棲的一方獲勝",
  [EVOLUTION_TRAITS.PARASITIC]: "分享宿主主動攻擊的回血",
  [EVOLUTION_TRAITS.FOREST_SCEPTER]: "決定每回合第一位攻擊者",
  [EVOLUTION_TRAITS.TAIL_REGROWTH]: "棄 2 張攻擊卡抵銷本次傷害",
  [EVOLUTION_TRAITS.SPECIES_EXTINCTION]: "指定編號扣 5 血，電元素免疫",
  [EVOLUTION_TRAITS.LION_KING]: "爪牙追擊，擊殺獎勵歸獅子王",
  [EVOLUTION_TRAITS.FIERCE_GAZE]: "攻擊免交攻擊卡",
  [EVOLUTION_TRAITS.HIBERNATION]: "攻擊成功後本階段受保護",
  [EVOLUTION_TRAITS.SCAVENGER]: "每有一名玩家死亡就回 4 血",
};

const getMaxBid = (player: IPlayer) => {
  const discount = player.evolutionCards?.includes(EVOLUTION_TRAITS.GENE_MUTATION) ? 3 : 0;
  return Math.max(0, player.hp + discount - 1);
};

const getBidDiscount = (player: IPlayer, bid: number) =>
  player.evolutionCards?.includes(EVOLUTION_TRAITS.GENE_MUTATION)
    ? Math.min(3, bid)
    : 0;

export const AdminTraitAssignment = ({
  players,
  game,
}: AdminTraitAssignmentProps) => {
  const [selectedTraits, setSelectedTraits] = useState<{
    [playerId: string]: string;
  }>({});
  const [hpDeductions, setHpDeductions] = useState<{
    [playerId: string]: number;
  }>({});
  const [assigningTraits, setAssigningTraits] = useState<{
    [playerId: string]: boolean;
  }>({});
  const [expandedPlayer, setExpandedPlayer] = useState<string | null>(null);

  const currentRound = game.round ?? 1;
  const availableTraits = getAvailableTraits(currentRound);

  // Create a map of which traits are already assigned to which players
  const assignedTraitsMap = useMemo(() => {
    const traitMap: { [trait: string]: string } = {};

    Object.values(players).forEach((player) => {
      if (player.evolutionCards && player.evolutionCards.length > 0) {
        player.evolutionCards.forEach((trait) => {
          if (availableTraits.includes(trait as EVOLUTION_TRAITS)) {
            traitMap[trait] = player.id;
          }
        });
      }
    });

    return traitMap;
  }, [players, availableTraits]);

  // Check if a trait is already assigned to any player
  const isTraitAssignedToAnyPlayer = (
    trait: string,
    currentPlayerId: string,
  ) => {
    return (
      assignedTraitsMap[trait] !== undefined &&
      assignedTraitsMap[trait] !== currentPlayerId
    );
  };

  // Get the player who has a specific trait
  const getPlayerWithTrait = (trait: string) => {
    const playerId = assignedTraitsMap[trait];
    return playerId ? players[playerId] : null;
  };

  const handlePlayerClick = (playerId: string) => {
    const player = players[playerId];
    if (player.isDead) return; // Don't allow expanding dead players

    if (expandedPlayer === playerId) {
      setExpandedPlayer(null);
    } else {
      setExpandedPlayer(playerId);
      // Clear any selected trait and HP deduction when switching players
      if (selectedTraits[playerId]) {
        setSelectedTraits((prev) => {
          const updated = { ...prev };
          delete updated[playerId];
          return updated;
        });
      }
      if (hpDeductions[playerId] !== undefined) {
        setHpDeductions((prev) => {
          const updated = { ...prev };
          delete updated[playerId];
          return updated;
        });
      }
    }
  };

  const handleTraitSelect = (playerId: string, trait: string) => {
    setSelectedTraits((prev) => ({
      ...prev,
      [playerId]: trait,
    }));
    // Reset HP deduction when trait changes
    setHpDeductions((prev) => ({
      ...prev,
      [playerId]: 0,
    }));
  };

  const handleHpDeductionChange = (playerId: string, value: number) => {
    const player = players[playerId];
    if (!player) return;

    const clampedValue = Math.max(0, Math.min(value, getMaxBid(player)));
    setHpDeductions((prev) => ({
      ...prev,
      [playerId]: clampedValue,
    }));
  };

  const handleAssignTrait = async (playerId: string) => {
    const selectedTrait = selectedTraits[playerId] as EVOLUTION_TRAITS;
    const hpDeduction = hpDeductions[playerId] || 0;

    if (!availableTraits.includes(selectedTrait)) {
      toast.error("請先選擇一個性狀");
      return;
    }

    setAssigningTraits((prev) => ({ ...prev, [playerId]: true }));

    try {
      const [gameSnapshot, playerSnapshot] = await Promise.all([
        get(ref(database, DB_PATH.GAME)),
        get(ref(database, DB_PATH.PLAYERS)),
      ]);
      const currentGame = gameSnapshot.val() as IGame | null;
      if (!currentGame || currentGame.status === GAME_STATUS.JOINING ||
          currentGame.status !== game.status ||
          currentGame.createdAt !== game.createdAt ||
          currentGame.stageIndex !== game.stageIndex) {
        toast.error("拍賣階段已變更，請重新確認。");
        return;
      }

      const currentPlayers = playerSnapshot.val() as Record<string, IPlayer> | null;
      const player = currentPlayers?.[playerId];
      if (!player || player.isDead || player.hp <= 0) {
        toast.error("找不到可得標的存活玩家。");
        return;
      }
      if (!Number.isInteger(hpDeduction) || hpDeduction < 0 ||
          hpDeduction > getMaxBid(player)) {
        toast.error(`出價過高，這位玩家目前最多可出價 ${getMaxBid(player)} 血。`);
        return;
      }

      const label = getTraitLabel(selectedTrait);
      const owner = Object.values(currentPlayers ?? {}).find(
        (candidate) => candidate.evolutionCards?.includes(selectedTrait),
      );
      if (owner) {
        toast.error(`${label} 已分配給 ${owner.number} 號 ${owner.nickname}。`);
        return;
      }

      const discount = getBidDiscount(player, hpDeduction);
      const paidHp = hpDeduction - discount;
      const remainingHp = player.hp - paidHp;
      const description = `第 ${currentRound} 回合，${player.number} 號 ${player.nickname} 以 ${hpDeduction} 血得標「${label}」，實付 ${paidHp} 血${discount > 0 ? `（基因突變減免 ${discount} 血）` : ""}，剩餘 ${remainingHp} 血。`;
      const path = `${DB_PATH.PLAYERS}/${player.id}`;

      const awardId = `auction-${crypto.randomUUID()}`;
      const award = {
        timestamp: new Date().toISOString(),
        playerId: player.id,
        trait: selectedTrait,
        gameCreatedAt: currentGame.createdAt,
      };

      await updateData("/", {
        [`${DB_PATH.PUBLIC_AUCTION_AWARDS}/${awardId}`]: award,
        [`${path}/evolutionCards`]: [...(player.evolutionCards ?? []), selectedTrait],
        [`${path}/hp`]: remainingHp,
        [`${DB_PATH.TRADING_LOGS}/${awardId}`]: {
          ...award,
          type: "auction-award",
          round: currentRound,
          bidHp: hpDeduction,
          paidHp,
          discountHp: discount,
          remainingHp,
          description,
        },
      });

      toast.success(description);

      // Clear the selected trait, HP deduction and collapse the player
      setSelectedTraits((prev) => {
        const updated = { ...prev };
        delete updated[playerId];
        return updated;
      });
      setHpDeductions((prev) => {
        const updated = { ...prev };
        delete updated[playerId];
        return updated;
      });
      setExpandedPlayer(null);
    } catch (error) {
      toast.error("分配性狀失敗");
      console.error("Error assigning trait:", error);
    } finally {
      setAssigningTraits((prev) => ({ ...prev, [playerId]: false }));
    }
  };

  const getTraitIcon = (trait: string) => {
    switch (trait) {
      case EVOLUTION_TRAITS.LION_KING:
        return <Crown className="h-4 w-4 mr-1" />;
      case EVOLUTION_TRAITS.PARASITIC:
        return <Bug className="h-4 w-4 mr-1" />;
      default:
        return <Zap className="h-4 w-4 mr-1" />;
    }
  };

  const playerList = Object.values(players).sort((a, b) => a.number - b.number);

  if (availableTraits.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg sm:text-xl flex items-center gap-2">
            <Zap className="h-5 w-5" />
            性狀分配
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="text-center py-8 text-muted-foreground">
            <Zap className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>當前回合沒有可分配的性狀</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <TooltipProvider>
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg sm:text-xl flex items-center gap-2">
            <Zap className="h-5 w-5" />
            性狀分配 - 第 {currentRound} 回合
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <ScrollArea className="h-[500px] pr-2">
            <div className="space-y-3">
              {playerList.map((player) => {
                const isExpanded = expandedPlayer === player.id;
                const isAssigning = assigningTraits[player.id];
                const selectedTrait = selectedTraits[player.id] as EVOLUTION_TRAITS | undefined;
                const hpDeduction = hpDeductions[player.id] || 0;

                const maxBid = getMaxBid(player);
                const bidExceedsLimit = hpDeduction > maxBid;
                const geneticMutationReduction = getBidDiscount(player, hpDeduction);
                const finalHpDeduction = hpDeduction - geneticMutationReduction;
                const resultingHp = player.hp - finalHpDeduction;

                return (
                  <div
                    key={player.id}
                    className={`border rounded-lg overflow-hidden transition-all duration-200 hover:shadow-sm ${
                      player.isDead
                        ? "opacity-60 bg-gray-50 dark:bg-gray-900"
                        : ""
                    }`}
                  >
                    {/* Player Header - Always Visible */}
                    <div
                      className={`p-6 cursor-pointer transition-colors hover:bg-muted/50 dark:hover:bg-muted/50 ${
                        isExpanded
                          ? "bg-blue-50 dark:bg-blue-900/20 border-b"
                          : "bg-muted/30"
                      } ${player.isDead ? "cursor-not-allowed" : ""}`}
                      onClick={() => handlePlayerClick(player.id)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div>
                            <div
                              className={`font-semibold text-base ${
                                player.isDead
                                  ? "text-gray-500 dark:text-gray-400 line-through"
                                  : ""
                              }`}
                            >
                              {player.number} {player.nickname}
                              {player.isDead && (
                                <span className="ml-2 text-xs bg-red-600 dark:bg-red-700 text-white px-2 py-1 rounded inline-flex items-center gap-1">
                                  <Skull className="h-3 w-3" />
                                  已死亡
                                </span>
                              )}
                            </div>
                            <div
                              className={`text-sm text-muted-foreground ${
                                player.isDead
                                  ? "text-gray-400 dark:text-gray-500"
                                  : ""
                              }`}
                            >
                              {getPlayerTypeLabel(player.type)} • HP:{" "}
                              {player.hp}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div className="flex items-center gap-2">
                              <Heart
                                className={`h-4 w-4 ${
                                  player.isDead
                                    ? "text-gray-400 dark:text-gray-500"
                                    : "text-red-500 dark:text-red-400"
                                }`}
                              />
                              <span
                                className={`text-xl font-bold ${
                                  player.isDead
                                    ? "text-gray-500 dark:text-gray-400"
                                    : ""
                                }`}
                              >
                                {player.hp}
                              </span>
                            </div>
                            {/* Trait count indicator */}
                            {player.evolutionCards &&
                              player.evolutionCards.length > 0 && (
                                <div
                                  className={`text-xs text-muted-foreground mt-1 ${
                                    player.isDead
                                      ? "text-gray-400 dark:text-gray-500"
                                      : ""
                                  }`}
                                >
                                  {player.evolutionCards.length} 個性狀
                                </div>
                              )}
                          </div>
                          {/* Expand/Collapse Icon */}
                          {!player.isDead && (
                            <>
                              {isExpanded ? (
                                <ChevronUp className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <ChevronDown className="h-4 w-4 text-muted-foreground" />
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      {/* Current Traits - Always Visible */}
                      {player.evolutionCards &&
                        player.evolutionCards.length > 0 && (
                          <div className="mt-4">
                            <div
                              className={`text-sm text-muted-foreground mb-2 ${
                                player.isDead
                                  ? "text-gray-400 dark:text-gray-500"
                                  : ""
                              }`}
                            >
                              已擁有性狀：
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {player.evolutionCards.map((trait, index) => (
                                <Badge
                                  key={index}
                                  variant="secondary"
                                  className={`text-xs ${player.isDead ? "opacity-50" : ""}`}
                                >
                                  {getTraitLabel(trait)}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}

                      {/* Special Trait Targets - Always Visible */}
                      <div className="mt-3 space-y-1">
                        {player.minionId && (
                          <div
                            className={`flex items-center gap-1 text-xs text-muted-foreground ${
                              player.isDead
                                ? "text-gray-400 dark:text-gray-500"
                                : ""
                            }`}
                          >
                            <Crown className="h-3 w-3" />
                            <span>
                              手下：
                              {players[player.minionId] ? `${players[player.minionId].number} 號 ${players[player.minionId].nickname}` : "未知玩家"}
                            </span>
                          </div>
                        )}
                        {player.parasiticTargetId && (
                          <div
                            className={`flex items-center gap-1 text-xs text-muted-foreground ${
                              player.isDead
                                ? "text-gray-400 dark:text-gray-500"
                                : ""
                            }`}
                          >
                            <Bug className="h-3 w-3" />
                            <span>
                              寄生目標：
                              {players[player.parasiticTargetId] ? `${players[player.parasiticTargetId].number} 號 ${players[player.parasiticTargetId].nickname}` : "未知玩家"}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Expanded Content - Trait Assignment */}
                    {isExpanded && !player.isDead && (
                      <div className="p-4 bg-background border-t">
                        <div className="space-y-4">
                          {/* Trait Selection */}
                          <div className="space-y-3">
                            <div className="text-sm font-medium text-muted-foreground">
                              選擇要分配的性狀：
                            </div>

                            <Select
                              value={selectedTrait || ""}
                              onValueChange={(value) =>
                                handleTraitSelect(player.id, value)
                              }
                            >
                              <SelectTrigger className="min-h-[44px] min-w-0">
                                <SelectValue placeholder="選擇性狀...">
                                  {selectedTrait && getTraitLabel(selectedTrait)}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                {availableTraits.map((trait) => {
                                  const isAssignedToOther =
                                    isTraitAssignedToAnyPlayer(
                                      trait,
                                      player.id,
                                    );
                                  const isAssignedToSelf =
                                    player.evolutionCards?.includes(trait);
                                  const isDisabled =
                                    isAssignedToOther || isAssignedToSelf;
                                  const assignedPlayer = isAssignedToOther
                                    ? getPlayerWithTrait(trait)
                                    : null;

                                  return (
                                    <SelectItem
                                      key={trait}
                                      value={trait}
                                      disabled={isDisabled}
                                    >
                                      <div className="flex items-center justify-between w-full min-w-0">
                                        <div className="flex min-w-0 flex-col">
                                          <div className="flex items-center">
                                            {getTraitIcon(trait)}
                                            <span className="font-medium">
                                              {getTraitLabel(trait)}
                                            </span>
                                          </div>
                                          <span className="whitespace-normal break-words text-xs text-muted-foreground">
                                            {TRAIT_SUMMARIES[trait]}
                                          </span>
                                        </div>

                                        {isAssignedToOther && (
                                          <Tooltip>
                                            <TooltipTrigger asChild>
                                              <div className="ml-2 flex items-center">
                                                <AlertCircle className="h-4 w-4 text-amber-500" />
                                              </div>
                                            </TooltipTrigger>
                                            <TooltipContent side="right">
                                              <p>
                                                已分配給{" "}
                                                {assignedPlayer?.nickname}
                                              </p>
                                            </TooltipContent>
                                          </Tooltip>
                                        )}

                                        {isAssignedToSelf && (
                                          <Tooltip>
                                            <TooltipTrigger asChild>
                                              <div className="ml-2 flex items-center">
                                                <Check className="h-4 w-4 text-green-500" />
                                              </div>
                                            </TooltipTrigger>
                                            <TooltipContent side="right">
                                              <p>已擁有此性狀</p>
                                            </TooltipContent>
                                          </Tooltip>
                                        )}
                                      </div>
                                    </SelectItem>
                                  );
                                })}
                              </SelectContent>
                            </Select>

                            {/* HP Deduction Input - Only show when trait is selected */}
                            {selectedTrait && (
                              <div className="space-y-3 mt-4">
                                <div className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                                  <Heart className="h-4 w-4" />
                                  血量扣除：
                                </div>

                                {/* Mobile-friendly HP control panel */}
                                <div className="flex items-center justify-between bg-muted/30 rounded-lg p-1 border">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-10 w-10 rounded-md flex items-center justify-center bg-transparent"
                                    onClick={() =>
                                      handleHpDeductionChange(
                                        player.id,
                                        Math.max(
                                          0,
                                          (hpDeductions[player.id] || 0) - 1,
                                        ),
                                      )
                                    }
                                    disabled={hpDeduction <= 0}
                                  >
                                    <span className="text-lg font-bold">-</span>
                                  </Button>

                                  <div className="flex flex-col items-center">
                                    <span className="text-2xl font-bold">
                                      {hpDeduction}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                      得標出價
                                    </span>
                                  </div>

                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-10 w-10 rounded-md flex items-center justify-center bg-transparent"
                                    onClick={() =>
                                      handleHpDeductionChange(
                                        player.id,
                                        Math.min(
                                          maxBid,
                                          (hpDeductions[player.id] || 0) + 1,
                                        ),
                                      )
                                    }
                                    disabled={hpDeduction >= maxBid}
                                  >
                                    <span className="text-lg font-bold">+</span>
                                  </Button>
                                </div>

                                {/* HP Preview with GENETIC_MUTATION effect */}
                                <div className={bidExceedsLimit ? "hidden" : "flex items-center gap-2 text-sm bg-muted/50 p-3 rounded border"}>
                                  <Heart className="h-4 w-4 text-red-500" />
                                  <span className="font-medium">
                                    血量變化：
                                  </span>
                                  <span className="font-mono">{player.hp}</span>
                                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                                  <span
                                    className={`font-mono font-bold ${
                                      resultingHp < player.hp
                                          ? "text-orange-600"
                                          : "text-foreground"
                                    }`}
                                  >
                                    {resultingHp}
                                  </span>
                                  {finalHpDeduction > 0 && (
                                    <span className="text-xs text-muted-foreground ml-2">
                                      (-{finalHpDeduction})
                                    </span>
                                  )}
                                </div>

                                {/* GENETIC_MUTATION effect indicator */}
                                {!bidExceedsLimit && geneticMutationReduction > 0 && (
                                  <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-3">
                                    <div className="flex items-center gap-2 text-purple-800 dark:text-purple-300">
                                      <Zap className="h-4 w-4" />
                                      <span className="text-sm font-medium">
                                        基因突變效果
                                      </span>
                                    </div>
                                    <div className="text-xs text-purple-600 dark:text-purple-400 mt-1">
                                      得標後減免{" "}
                                      {geneticMutationReduction} 血（出價{" "}
                                      {hpDeduction} → 實際 {finalHpDeduction}）
                                    </div>
                                  </div>
                                )}
                                {bidExceedsLimit && (
                                  <p role="alert" className="text-sm text-red-600">
                                    出價過高，目前最多可出價 {maxBid} 血。
                                  </p>
                                )}
                              </div>
                            )}

                            {/* Assign Button */}
                            <Button
                              onClick={() => handleAssignTrait(player.id)}
                              disabled={
                                !selectedTraits[player.id] ||
                                isAssigning ||
                                player.isDead ||
                                bidExceedsLimit
                              }
                              className="w-full min-h-[44px] mt-4"
                              size="lg"
                            >
                              {isAssigning ? (
                                <div className="flex items-center gap-2">
                                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                  <span>分配中...</span>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <Check className="h-4 w-4" />
                                  <span>
                                    確認分配性狀
                                    {selectedTrait &&
                                      finalHpDeduction > 0 &&
                                      ` (扣除 ${finalHpDeduction} HP)`}
                                  </span>
                                </div>
                              )}
                            </Button>
                          </div>

                          {selectedTrait && (
                            <div className="text-sm text-muted-foreground bg-muted/50 p-3 rounded border">
                              {TRAIT_SUMMARIES[selectedTrait]}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </ScrollArea>

          {/* Round Info */}
          <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
            <div className="text-sm text-blue-800 dark:text-blue-300">
              <strong>第 {currentRound} 回合可用性狀：</strong>
              <div className="mt-1 flex flex-wrap gap-1">
                {availableTraits.map((trait) => {
                  const isAssigned = assignedTraitsMap[trait] !== undefined;
                  return (
                    <Badge
                      key={trait}
                      variant={isAssigned ? "secondary" : "outline"}
                      className={`text-xs ${isAssigned ? "opacity-60" : ""}`}
                    >
                      {getTraitLabel(trait)}
                      {isAssigned && " ✓"}
                    </Badge>
                  );
                })}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
};
