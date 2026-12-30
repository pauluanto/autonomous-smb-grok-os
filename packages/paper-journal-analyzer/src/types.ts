export const HORIZONS = ["30s", "2m", "5m", "15m"] as const;
export type Horizon = (typeof HORIZONS)[number];

export const LOSS_TAGS = [
  "FEE_DRAG",
  "SLIPPAGE_EROSION",
  "GAVE_BACK_MFE",
  "IMMEDIATE_ADVERSE_EXCURSION",
  "STOP_OUT",
  "DEEP_MAE"
] as const;
export type LossTag = (typeof LOSS_TAGS)[number];

export type TradeSide = "long" | "short";
export type ExitReason = "target" | "stop" | "manual" | "timeout";

export interface HorizonPriceRange {
  readonly high: number;
  readonly low: number;
}

export interface PaperTradeRecord {
  readonly id: string;
  readonly symbol: string;
  readonly side: TradeSide;
  readonly contracts: number;
  readonly pointValue: number;
  readonly slot: string;
  readonly entryTime: string;
  readonly exitTime: string;
  readonly entryPrice: number;
  readonly exitPrice: number;
  readonly stopPrice?: number;
  readonly exitReason: ExitReason;
  readonly commissionPerContractRoundTurn: number;
  readonly entrySlippagePoints: number;
  readonly exitSlippagePoints: number;
  readonly horizonExcursions: Readonly<Record<Horizon, HorizonPriceRange>>;
}

export interface ParseError {
  readonly line: number;
  readonly reason: string;
  readonly raw: string;
}

export interface ParseJournalResult {
  readonly records: readonly PaperTradeRecord[];
  readonly errors: readonly ParseError[];
  readonly totalLines: number;
}

export interface HorizonExcursionMetrics {
  readonly mfePoints: number;
  readonly maePoints: number;
  readonly mfeCurrency: number;
  readonly maeCurrency: number;
}

export interface EvaluatedTrade {
  readonly record: PaperTradeRecord;
  readonly effectiveEntryPrice: number;
  readonly effectiveExitPrice: number;
  readonly grossPoints: number;
  readonly netPointsBeforeFees: number;
  readonly grossPnl: number;
  readonly slippageCost: number;
  readonly feeCost: number;
  readonly netPnl: number;
  readonly excursions: Readonly<Record<Horizon, HorizonExcursionMetrics>>;
  readonly maxMfePoints: number;
  readonly maxMaePoints: number;
  readonly lossTags: readonly LossTag[];
}

export interface LossTagThresholds {
  readonly gaveBackMfeMinPoints?: number;
  readonly immediateAdverseMaeMinPoints?: number;
  readonly immediateAdverseMfeMaxPoints?: number;
  readonly deepMaeMinPoints?: number;
}

export interface AverageHorizonExcursion {
  readonly avgMfePoints: number;
  readonly avgMaePoints: number;
  readonly avgMfeCurrency: number;
  readonly avgMaeCurrency: number;
}

export interface SlotSummary {
  readonly slot: string;
  readonly tradeCount: number;
  readonly winCount: number;
  readonly lossCount: number;
  readonly breakevenCount: number;
  readonly winRate: number;
  readonly grossPnl: number;
  readonly netPnl: number;
  readonly netExpectancy: number;
  readonly profitFactor: number | null;
}

export interface JournalAnalysisReport {
  readonly tradeCount: number;
  readonly winCount: number;
  readonly lossCount: number;
  readonly breakevenCount: number;
  readonly winRate: number;
  readonly grossPnl: number;
  readonly totalFees: number;
  readonly totalSlippage: number;
  readonly netPnl: number;
  readonly netExpectancy: number;
  readonly profitFactor: number | null;
  readonly maxIntradayDrawdown: number;
  readonly averageExcursionsByHorizon: Readonly<
    Record<Horizon, AverageHorizonExcursion>
  >;
  readonly lossTagCounts: Readonly<Record<LossTag, number>>;
  readonly bySlot: Readonly<Record<string, SlotSummary>>;
  readonly trades: readonly EvaluatedTrade[];
}
