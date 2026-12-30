import {
  HORIZONS,
  LOSS_TAGS,
  type AverageHorizonExcursion,
  type EvaluatedTrade,
  type Horizon,
  type HorizonExcursionMetrics,
  type JournalAnalysisReport,
  type LossTag,
  type LossTagThresholds,
  type PaperTradeRecord,
  type SlotSummary
} from "./types.js";

const DEFAULT_THRESHOLDS: Required<LossTagThresholds> = {
  gaveBackMfeMinPoints: 4,
  immediateAdverseMaeMinPoints: 3,
  immediateAdverseMfeMaxPoints: 1,
  deepMaeMinPoints: 10
};

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

function computeHorizonMetrics(
  record: PaperTradeRecord,
  effectiveEntryPrice: number,
  horizon: Horizon
): HorizonExcursionMetrics {
  const range = record.horizonExcursions[horizon];
  const mfePoints =
    record.side === "long"
      ? Math.max(0, range.high - effectiveEntryPrice)
      : Math.max(0, effectiveEntryPrice - range.low);
  const maePoints =
    record.side === "long"
      ? Math.max(0, effectiveEntryPrice - range.low)
      : Math.max(0, range.high - effectiveEntryPrice);

  const multiplier = record.pointValue * record.contracts;
  return {
    mfePoints: round4(mfePoints),
    maePoints: round4(maePoints),
    mfeCurrency: round4(mfePoints * multiplier),
    maeCurrency: round4(maePoints * multiplier)
  };
}

/**
 * Deterministic loss classification rules. Winning and breakeven trades return
 * an empty tag array.
 */
export function classifyLossTags(
  params: {
    readonly grossPnl: number;
    readonly slippageCost: number;
    readonly netPnl: number;
    readonly exitReason: PaperTradeRecord["exitReason"];
    readonly excursions: Readonly<Record<Horizon, HorizonExcursionMetrics>>;
    readonly maxMfePoints: number;
    readonly maxMaePoints: number;
  },
  thresholds: LossTagThresholds = {}
): readonly LossTag[] {
  if (params.netPnl >= 0) {
    return [];
  }

  const cfg: Required<LossTagThresholds> = {
    ...DEFAULT_THRESHOLDS,
    ...thresholds
  };

  const tags: LossTag[] = [];
  const pnlAfterSlippage = params.grossPnl - params.slippageCost;

  if (params.grossPnl > 0 && pnlAfterSlippage < 0) {
    tags.push("SLIPPAGE_EROSION");
  }

  if (pnlAfterSlippage >= 0 && params.netPnl < 0) {
    tags.push("FEE_DRAG");
  }

  if (params.maxMfePoints >= cfg.gaveBackMfeMinPoints) {
    tags.push("GAVE_BACK_MFE");
  }

  const thirtySec = params.excursions["30s"];
  if (
    thirtySec.maePoints >= cfg.immediateAdverseMaeMinPoints &&
    thirtySec.mfePoints <= cfg.immediateAdverseMfeMaxPoints
  ) {
    tags.push("IMMEDIATE_ADVERSE_EXCURSION");
  }

  if (params.exitReason === "stop") {
    tags.push("STOP_OUT");
  }

  if (params.maxMaePoints >= cfg.deepMaeMinPoints) {
    tags.push("DEEP_MAE");
  }

  return tags;
}

/**
 * Evaluates a single paper trade with adverse entry/exit slippage, round-turn
 * commissions, multi-horizon MFE/MAE (30s, 2m, 5m, 15m), and deterministic
 * loss tags.
 */
export function evaluateTrade(
  record: PaperTradeRecord,
  thresholds?: LossTagThresholds
): EvaluatedTrade {
  const effectiveEntryPrice =
    record.side === "long"
      ? record.entryPrice + record.entrySlippagePoints
      : record.entryPrice - record.entrySlippagePoints;

  const effectiveExitPrice =
    record.side === "long"
      ? record.exitPrice - record.exitSlippagePoints
      : record.exitPrice + record.exitSlippagePoints;

  const grossPoints =
    record.side === "long"
      ? record.exitPrice - record.entryPrice
      : record.entryPrice - record.exitPrice;

  const netPointsBeforeFees =
    record.side === "long"
      ? effectiveExitPrice - effectiveEntryPrice
      : effectiveEntryPrice - effectiveExitPrice;

  const multiplier = record.pointValue * record.contracts;
  const grossPnl = round4(grossPoints * multiplier);
  const slippageCost = round4(
    (record.entrySlippagePoints + record.exitSlippagePoints) * multiplier
  );
  const feeCost = round4(
    record.commissionPerContractRoundTurn * record.contracts
  );
  const netPnl = round4(grossPnl - slippageCost - feeCost);

  const excursions: Record<Horizon, HorizonExcursionMetrics> = {
    "30s": computeHorizonMetrics(record, effectiveEntryPrice, "30s"),
    "2m": computeHorizonMetrics(record, effectiveEntryPrice, "2m"),
    "5m": computeHorizonMetrics(record, effectiveEntryPrice, "5m"),
    "15m": computeHorizonMetrics(record, effectiveEntryPrice, "15m")
  };

  let maxMfePoints = 0;
  let maxMaePoints = 0;
  for (const h of HORIZONS) {
    const ex = excursions[h];
    if (ex.mfePoints > maxMfePoints) maxMfePoints = ex.mfePoints;
    if (ex.maePoints > maxMaePoints) maxMaePoints = ex.maePoints;
  }

  const lossTags = classifyLossTags(
    {
      grossPnl,
      slippageCost,
      netPnl,
      exitReason: record.exitReason,
      excursions,
      maxMfePoints,
      maxMaePoints
    },
    thresholds
  );

  return {
    record,
    effectiveEntryPrice: round4(effectiveEntryPrice),
    effectiveExitPrice: round4(effectiveExitPrice),
    grossPoints: round4(grossPoints),
    netPointsBeforeFees: round4(netPointsBeforeFees),
    grossPnl,
    slippageCost,
    feeCost,
    netPnl,
    excursions,
    maxMfePoints: round4(maxMfePoints),
    maxMaePoints: round4(maxMaePoints),
    lossTags
  };
}

function computeProfitFactor(trades: readonly EvaluatedTrade[]): number | null {
  if (trades.length === 0) {
    return null;
  }
  let grossWins = 0;
  let grossLosses = 0;
  for (const trade of trades) {
    if (trade.netPnl > 0) {
      grossWins += trade.netPnl;
    } else if (trade.netPnl < 0) {
      grossLosses += Math.abs(trade.netPnl);
    }
  }
  if (grossLosses === 0) {
    return grossWins > 0 ? Number.POSITIVE_INFINITY : 0;
  }
  return round4(grossWins / grossLosses);
}

function computeMaxIntradayDrawdown(
  chronologicalTrades: readonly EvaluatedTrade[]
): number {
  let equity = 0;
  let peak = 0;
  let maxDrawdown = 0;

  for (const trade of chronologicalTrades) {
    equity = round4(equity + trade.netPnl);
    if (equity > peak) {
      peak = equity;
    }
    const drawdown = round4(peak - equity);
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
    }
  }

  return maxDrawdown;
}

function summarizeSlot(slot: string, trades: readonly EvaluatedTrade[]): SlotSummary {
  let winCount = 0;
  let lossCount = 0;
  let breakevenCount = 0;
  let grossPnl = 0;
  let netPnl = 0;

  for (const trade of trades) {
    grossPnl += trade.grossPnl;
    netPnl += trade.netPnl;
    if (trade.netPnl > 0) winCount++;
    else if (trade.netPnl < 0) lossCount++;
    else breakevenCount++;
  }

  const tradeCount = trades.length;
  return {
    slot,
    tradeCount,
    winCount,
    lossCount,
    breakevenCount,
    winRate: tradeCount === 0 ? 0 : round4(winCount / tradeCount),
    grossPnl: round4(grossPnl),
    netPnl: round4(netPnl),
    netExpectancy: tradeCount === 0 ? 0 : round4(netPnl / tradeCount),
    profitFactor: computeProfitFactor(trades)
  };
}

/**
 * Analyzes a collection of paper trades sorted chronologically by exitTime.
 */
export function analyzePaperJournal(
  records: readonly PaperTradeRecord[],
  thresholds?: LossTagThresholds
): JournalAnalysisReport {
  const sortedRecords = [...records].sort((a, b) => {
    const exitDiff = Date.parse(a.exitTime) - Date.parse(b.exitTime);
    if (exitDiff !== 0) return exitDiff;
    return Date.parse(a.entryTime) - Date.parse(b.entryTime);
  });

  const trades = sortedRecords.map((r) => evaluateTrade(r, thresholds));

  let winCount = 0;
  let lossCount = 0;
  let breakevenCount = 0;
  let grossPnl = 0;
  let totalFees = 0;
  let totalSlippage = 0;
  let netPnl = 0;

  const lossTagCounts: Record<LossTag, number> = {
    FEE_DRAG: 0,
    SLIPPAGE_EROSION: 0,
    GAVE_BACK_MFE: 0,
    IMMEDIATE_ADVERSE_EXCURSION: 0,
    STOP_OUT: 0,
    DEEP_MAE: 0
  };

  const slotBuckets = new Map<string, EvaluatedTrade[]>();

  for (const trade of trades) {
    grossPnl += trade.grossPnl;
    totalFees += trade.feeCost;
    totalSlippage += trade.slippageCost;
    netPnl += trade.netPnl;

    if (trade.netPnl > 0) winCount++;
    else if (trade.netPnl < 0) lossCount++;
    else breakevenCount++;

    for (const tag of trade.lossTags) {
      lossTagCounts[tag] += 1;
    }

    const bucket = slotBuckets.get(trade.record.slot);
    if (bucket !== undefined) {
      bucket.push(trade);
    } else {
      slotBuckets.set(trade.record.slot, [trade]);
    }
  }

  const tradeCount = trades.length;

  const avgForHorizon = (h: Horizon): AverageHorizonExcursion => {
    if (tradeCount === 0) {
      return {
        avgMfePoints: 0,
        avgMaePoints: 0,
        avgMfeCurrency: 0,
        avgMaeCurrency: 0
      };
    }
    let mfePts = 0;
    let maePts = 0;
    let mfeCur = 0;
    let maeCur = 0;
    for (const trade of trades) {
      const ex = trade.excursions[h];
      mfePts += ex.mfePoints;
      maePts += ex.maePoints;
      mfeCur += ex.mfeCurrency;
      maeCur += ex.maeCurrency;
    }
    return {
      avgMfePoints: round4(mfePts / tradeCount),
      avgMaePoints: round4(maePts / tradeCount),
      avgMfeCurrency: round4(mfeCur / tradeCount),
      avgMaeCurrency: round4(maeCur / tradeCount)
    };
  };

  const avgExcursions: Record<Horizon, AverageHorizonExcursion> = {
    "30s": avgForHorizon("30s"),
    "2m": avgForHorizon("2m"),
    "5m": avgForHorizon("5m"),
    "15m": avgForHorizon("15m")
  };

  const bySlot: Record<string, SlotSummary> = {};
  for (const [slot, slotTrades] of slotBuckets.entries()) {
    bySlot[slot] = summarizeSlot(slot, slotTrades);
  }

  // Ensure every LossTag key is initialized (compile-time exhaustiveness check)
  for (const tag of LOSS_TAGS) {
    lossTagCounts[tag] = lossTagCounts[tag];
  }

  return {
    tradeCount,
    winCount,
    lossCount,
    breakevenCount,
    winRate: tradeCount === 0 ? 0 : round4(winCount / tradeCount),
    grossPnl: round4(grossPnl),
    totalFees: round4(totalFees),
    totalSlippage: round4(totalSlippage),
    netPnl: round4(netPnl),
    netExpectancy: tradeCount === 0 ? 0 : round4(netPnl / tradeCount),
    profitFactor: computeProfitFactor(trades),
    maxIntradayDrawdown: computeMaxIntradayDrawdown(trades),
    averageExcursionsByHorizon: avgExcursions,
    lossTagCounts,
    bySlot,
    trades
  };
}
