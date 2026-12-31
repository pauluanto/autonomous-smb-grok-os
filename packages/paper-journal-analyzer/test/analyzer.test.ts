import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  HORIZONS,
  analyzePaperJournal,
  evaluateTrade,
  parsePaperJournalJsonl,
  type PaperTradeRecord
} from "../src/index.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURE_PATH = resolve(HERE, "../fixtures/synthetic-session.jsonl");

function makeTrade(overrides: Partial<PaperTradeRecord> = {}): PaperTradeRecord {
  return {
    id: "TEST-1",
    symbol: "SIM-FUT",
    side: "long",
    contracts: 2,
    pointValue: 2,
    slot: "OPEN_DRIVE",
    entryTime: "2026-12-15T14:30:00Z",
    exitTime: "2026-12-15T14:35:00Z",
    entryPrice: 20000,
    exitPrice: 20010,
    stopPrice: 19992,
    exitReason: "target",
    commissionPerContractRoundTurn: 1.5,
    entrySlippagePoints: 0.25,
    exitSlippagePoints: 0.25,
    horizonExcursions: {
      "30s": { high: 20003, low: 19999 },
      "2m": { high: 20007, low: 19998.5 },
      "5m": { high: 20011, low: 19998.5 },
      "15m": { high: 20015, low: 19998 }
    },
    ...overrides
  };
}

describe("paper-journal-analyzer", () => {
  describe("tolerant JSONL parser", () => {
    it("parses the synthetic session fixture with zero errors", () => {
      const raw = readFileSync(FIXTURE_PATH, "utf8");
      const parsed = parsePaperJournalJsonl(raw);

      expect(parsed.errors).toEqual([]);
      expect(parsed.records).toHaveLength(10);
      expect(parsed.records.every((r) => r.symbol === "SIM-FUT")).toBe(true);
    });

    it("reports malformed JSON and schema errors with line numbers without crashing", () => {
      const validLine = JSON.stringify(makeTrade({ id: "OK-1" }));
      const badJsonLine = '{"id": "BROKEN", ';
      const missingHorizonLine = JSON.stringify({
        ...makeTrade({ id: "BAD-SCHEMA" }),
        horizonExcursions: { "30s": { high: 100, low: 99 } }
      });
      const invertedHighLowLine = JSON.stringify({
        ...makeTrade({ id: "BAD-RANGE" }),
        horizonExcursions: {
          "30s": { high: 90, low: 100 },
          "2m": { high: 100, low: 90 },
          "5m": { high: 100, low: 90 },
          "15m": { high: 100, low: 90 }
        }
      });

      const content = [
        "",
        validLine,
        badJsonLine,
        "   ",
        missingHorizonLine,
        invertedHighLowLine
      ].join("\n");

      const parsed = parsePaperJournalJsonl(content);
      expect(parsed.records).toHaveLength(1);
      expect(parsed.records[0]?.id).toBe("OK-1");
      expect(parsed.errors).toHaveLength(3);
      expect(parsed.errors[0]?.line).toBe(3);
      expect(parsed.errors[0]?.reason).toContain("Malformed JSON");
      expect(parsed.errors[1]?.line).toBe(5);
      expect(parsed.errors[1]?.reason).toContain('horizonExcursions["2m"]');
      expect(parsed.errors[2]?.line).toBe(6);
      expect(parsed.errors[2]?.reason).toContain("high < low");
    });
  });

  describe("multi-horizon MFE/MAE & fill realism", () => {
    it("computes long MFE/MAE across 30s, 2m, 5m, 15m relative to adverse effective entry", () => {
      const evaluated = evaluateTrade(makeTrade());

      // Long entry 20000 + 0.25 slippage = 20000.25; exit 20010 - 0.25 = 20009.75
      expect(evaluated.effectiveEntryPrice).toBe(20000.25);
      expect(evaluated.effectiveExitPrice).toBe(20009.75);
      expect(evaluated.grossPnl).toBe(40); // 10 pts * $2 * 2 contracts
      expect(evaluated.slippageCost).toBe(2); // 0.5 pts * $2 * 2 contracts
      expect(evaluated.feeCost).toBe(3); // $1.5 * 2 contracts
      expect(evaluated.netPnl).toBe(35);

      expect(evaluated.excursions["30s"].mfePoints).toBe(2.75);
      expect(evaluated.excursions["30s"].maePoints).toBe(1.25);
      expect(evaluated.excursions["2m"].mfePoints).toBe(6.75);
      expect(evaluated.excursions["5m"].mfePoints).toBe(10.75);
      expect(evaluated.excursions["15m"].mfePoints).toBe(14.75);
      expect(evaluated.excursions["15m"].maePoints).toBe(2.25);
      expect(evaluated.excursions["15m"].mfeCurrency).toBe(59);
      expect(evaluated.lossTags).toEqual([]);
    });

    it("computes short MFE/MAE and adverse slippage accurately", () => {
      const evaluated = evaluateTrade(
        makeTrade({
          id: "SHORT-1",
          side: "short",
          contracts: 1,
          pointValue: 2,
          entryPrice: 20050,
          exitPrice: 20040,
          entrySlippagePoints: 0.5,
          exitSlippagePoints: 0.25,
          commissionPerContractRoundTurn: 2,
          horizonExcursions: {
            "30s": { high: 20051, low: 20046 },
            "2m": { high: 20052, low: 20043 },
            "5m": { high: 20052, low: 20039 },
            "15m": { high: 20053, low: 20035 }
          }
        })
      );

      // Short adverse entry = 20050 - 0.5 = 20049.5; adverse exit = 20040 + 0.25 = 20040.25
      expect(evaluated.effectiveEntryPrice).toBe(20049.5);
      expect(evaluated.effectiveExitPrice).toBe(20040.25);
      expect(evaluated.grossPnl).toBe(20);
      expect(evaluated.slippageCost).toBe(1.5);
      expect(evaluated.feeCost).toBe(2);
      expect(evaluated.netPnl).toBe(16.5);

      expect(evaluated.excursions["30s"].mfePoints).toBe(3.5);
      expect(evaluated.excursions["30s"].maePoints).toBe(1.5);
      expect(evaluated.excursions["15m"].mfePoints).toBe(14.5);
      expect(evaluated.excursions["15m"].maePoints).toBe(3.5);
    });
  });

  describe("deterministic loss tags", () => {
    it("tags FEE_DRAG when commissions flip a positive post-slippage trade into a net loss", () => {
      const evaluated = evaluateTrade(
        makeTrade({
          contracts: 1,
          pointValue: 2,
          entryPrice: 20000,
          exitPrice: 20001,
          entrySlippagePoints: 0.25,
          exitSlippagePoints: 0.25,
          commissionPerContractRoundTurn: 2.5,
          exitReason: "manual",
          horizonExcursions: {
            "30s": { high: 20001.5, low: 19999.5 },
            "2m": { high: 20002, low: 19999.5 },
            "5m": { high: 20002, low: 19999.5 },
            "15m": { high: 20002, low: 19999.5 }
          }
        })
      );

      // Gross = +2, slippage = 1 -> after slippage = +1; fee = 2.5 -> net = -1.5
      expect(evaluated.grossPnl).toBe(2);
      expect(evaluated.netPnl).toBe(-1.5);
      expect(evaluated.lossTags).toContain("FEE_DRAG");
      expect(evaluated.lossTags).not.toContain("SLIPPAGE_EROSION");
    });

    it("tags SLIPPAGE_EROSION when adverse fill slippage flips a gross winner negative", () => {
      const evaluated = evaluateTrade(
        makeTrade({
          contracts: 1,
          pointValue: 2,
          entryPrice: 20000,
          exitPrice: 20000.5,
          entrySlippagePoints: 0.5,
          exitSlippagePoints: 0.5,
          commissionPerContractRoundTurn: 1.5,
          exitReason: "timeout",
          horizonExcursions: {
            "30s": { high: 20001, low: 19999.5 },
            "2m": { high: 20001.5, low: 19999.5 },
            "5m": { high: 20001.5, low: 19999.5 },
            "15m": { high: 20001.5, low: 19999.5 }
          }
        })
      );

      // Gross = +1, slippage = 2 -> after slippage = -1; net = -2.5
      expect(evaluated.grossPnl).toBe(1);
      expect(evaluated.netPnl).toBe(-2.5);
      expect(evaluated.lossTags).toContain("SLIPPAGE_EROSION");
      expect(evaluated.lossTags).not.toContain("FEE_DRAG");
    });

    it("tags IMMEDIATE_ADVERSE_EXCURSION, STOP_OUT, and DEEP_MAE on an instant stop-out", () => {
      const evaluated = evaluateTrade(
        makeTrade({
          entryPrice: 20000,
          exitPrice: 19990,
          exitReason: "stop",
          horizonExcursions: {
            "30s": { high: 20000.5, low: 19995 },
            "2m": { high: 20000.5, low: 19989 },
            "5m": { high: 20000.5, low: 19988 },
            "15m": { high: 20000.5, low: 19988 }
          }
        })
      );

      expect(evaluated.lossTags).toContain("IMMEDIATE_ADVERSE_EXCURSION");
      expect(evaluated.lossTags).toContain("STOP_OUT");
      expect(evaluated.lossTags).toContain("DEEP_MAE");
    });

    it("tags GAVE_BACK_MFE when a losing trade had significant favorable excursion", () => {
      const evaluated = evaluateTrade(
        makeTrade({
          entryPrice: 20000,
          exitPrice: 19996,
          exitReason: "manual",
          horizonExcursions: {
            "30s": { high: 20002, low: 19999.5 },
            "2m": { high: 20006, low: 19999 },
            "5m": { high: 20006, low: 19995 },
            "15m": { high: 20006, low: 19994 }
          }
        })
      );

      expect(evaluated.lossTags).toContain("GAVE_BACK_MFE");
    });
  });

  describe("aggregate statistics, drawdown, profit factor & slot breakdown", () => {
    it("analyzes the full synthetic session fixture end to end", () => {
      const raw = readFileSync(FIXTURE_PATH, "utf8");
      const { records, errors } = parsePaperJournalJsonl(raw);
      expect(errors).toEqual([]);

      const report = analyzePaperJournal(records);

      expect(report.tradeCount).toBe(10);
      expect(report.winCount).toBe(5);
      expect(report.lossCount).toBe(5);
      expect(report.breakevenCount).toBe(0);
      expect(report.winRate).toBe(0.5);
      expect(report.netPnl).toBeLessThan(report.grossPnl);
      expect(report.totalFees).toBeGreaterThan(0);
      expect(report.totalSlippage).toBeGreaterThan(0);
      expect(report.netExpectancy).toBeCloseTo(report.netPnl / 10, 4);
      expect(report.profitFactor).not.toBeNull();
      expect(report.profitFactor ?? 0).toBeGreaterThan(1);
      expect(report.maxIntradayDrawdown).toBeGreaterThan(0);

      for (const h of HORIZONS) {
        expect(report.averageExcursionsByHorizon[h].avgMfePoints).toBeGreaterThan(0);
        expect(report.averageExcursionsByHorizon[h].avgMaePoints).toBeGreaterThan(0);
      }

      expect(report.lossTagCounts.FEE_DRAG).toBeGreaterThanOrEqual(1);
      expect(report.lossTagCounts.SLIPPAGE_EROSION).toBeGreaterThanOrEqual(1);
      expect(report.lossTagCounts.GAVE_BACK_MFE).toBeGreaterThanOrEqual(1);
      expect(report.lossTagCounts.STOP_OUT).toBe(2);

      expect(Object.keys(report.bySlot).sort()).toEqual([
        "LUNCH_LULL",
        "MID_MORNING",
        "OPEN_DRIVE",
        "POWER_HOUR"
      ]);
      expect(report.bySlot["OPEN_DRIVE"]?.tradeCount).toBe(3);
      expect(report.bySlot["POWER_HOUR"]?.tradeCount).toBe(3);
    });

    it("handles an empty journal gracefully", () => {
      const report = analyzePaperJournal([]);
      expect(report.tradeCount).toBe(0);
      expect(report.winRate).toBe(0);
      expect(report.netExpectancy).toBe(0);
      expect(report.profitFactor).toBeNull();
      expect(report.maxIntradayDrawdown).toBe(0);
      expect(report.bySlot).toEqual({});
    });

    it("computes exact peak-to-trough intraday drawdown and Infinity profit factor with zero losses", () => {
      const winningOnly = analyzePaperJournal([
        makeTrade({
          id: "W1",
          exitTime: "2026-12-15T14:35:00Z",
          exitPrice: 20010
        }),
        makeTrade({
          id: "W2",
          exitTime: "2026-12-15T14:45:00Z",
          exitPrice: 20005
        })
      ]);
      expect(winningOnly.profitFactor).toBe(Number.POSITIVE_INFINITY);
      expect(winningOnly.maxIntradayDrawdown).toBe(0);

      // Sequence: +35 -> -45 (equity -10, dd from peak 35 = 45) -> -25 (equity -35, dd = 70) -> +50 (equity +15)
      const seq = analyzePaperJournal([
        makeTrade({
          id: "T1",
          exitTime: "2026-12-15T14:35:00Z",
          entryPrice: 20000,
          exitPrice: 20010,
          commissionPerContractRoundTurn: 1.5,
          entrySlippagePoints: 0.25,
          exitSlippagePoints: 0.25
        }),
        makeTrade({
          id: "T2",
          exitTime: "2026-12-15T14:45:00Z",
          entryPrice: 20000,
          exitPrice: 19990,
          exitReason: "stop",
          commissionPerContractRoundTurn: 1.5,
          entrySlippagePoints: 0.25,
          exitSlippagePoints: 0.25
        }),
        makeTrade({
          id: "T3",
          exitTime: "2026-12-15T14:55:00Z",
          entryPrice: 20000,
          exitPrice: 19995,
          exitReason: "manual",
          commissionPerContractRoundTurn: 1.5,
          entrySlippagePoints: 0.25,
          exitSlippagePoints: 0.25
        }),
        makeTrade({
          id: "T4",
          exitTime: "2026-12-15T15:05:00Z",
          entryPrice: 20000,
          exitPrice: 20013.75,
          commissionPerContractRoundTurn: 1.5,
          entrySlippagePoints: 0.25,
          exitSlippagePoints: 0.25
        })
      ]);

      // T1 = +35 (peak 35), T2 = -45 (eq -10, dd 45), T3 = -25 (eq -35, dd 70), T4 = +50 (eq +15)
      expect(seq.maxIntradayDrawdown).toBe(70);
    });
  });
});
