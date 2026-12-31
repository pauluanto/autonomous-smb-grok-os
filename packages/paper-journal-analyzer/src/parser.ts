import {
  HORIZONS,
  type ExitReason,
  type Horizon,
  type HorizonPriceRange,
  type PaperTradeRecord,
  type ParseError,
  type ParseJournalResult,
  type TradeSide
} from "./types.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isTradeSide(value: unknown): value is TradeSide {
  return value === "long" || value === "short";
}

function isExitReason(value: unknown): value is ExitReason {
  return (
    value === "target" ||
    value === "stop" ||
    value === "manual" ||
    value === "timeout"
  );
}

function isValidIsoTimestamp(value: unknown): value is string {
  return isNonEmptyString(value) && !Number.isNaN(Date.parse(value));
}

function parseHorizonExcursions(
  value: unknown
): { ok: true; value: Record<Horizon, HorizonPriceRange> } | { ok: false; reason: string } {
  if (!isRecord(value)) {
    return { ok: false, reason: 'Field "horizonExcursions" must be an object' };
  }

  const parsed: Partial<Record<Horizon, HorizonPriceRange>> = {};
  for (const horizon of HORIZONS) {
    const range = value[horizon];
    if (!isRecord(range)) {
      return {
        ok: false,
        reason: `Missing or invalid horizonExcursions["${horizon}"]`
      };
    }
    const high = range["high"];
    const low = range["low"];
    if (!isFiniteNumber(high) || !isFiniteNumber(low)) {
      return {
        ok: false,
        reason: `horizonExcursions["${horizon}"] must have finite numeric high and low`
      };
    }
    if (high < low) {
      return {
        ok: false,
        reason: `horizonExcursions["${horizon}"] has high < low`
      };
    }
    parsed[horizon] = { high, low };
  }

  const h30 = parsed["30s"];
  const h2m = parsed["2m"];
  const h5m = parsed["5m"];
  const h15m = parsed["15m"];
  if (!h30 || !h2m || !h5m || !h15m) {
    return { ok: false, reason: "Missing required horizon excursion entries" };
  }

  return {
    ok: true,
    value: { "30s": h30, "2m": h2m, "5m": h5m, "15m": h15m }
  };
}

function validateRecord(
  rawObj: unknown
): { ok: true; record: PaperTradeRecord } | { ok: false; reason: string } {
  if (!isRecord(rawObj)) {
    return { ok: false, reason: "JSON value must be an object" };
  }

  const id = rawObj["id"];
  const symbol = rawObj["symbol"];
  const side = rawObj["side"];
  const contracts = rawObj["contracts"];
  const pointValue = rawObj["pointValue"];
  const slot = rawObj["slot"];
  const entryTime = rawObj["entryTime"];
  const exitTime = rawObj["exitTime"];
  const entryPrice = rawObj["entryPrice"];
  const exitPrice = rawObj["exitPrice"];
  const stopPrice = rawObj["stopPrice"];
  const exitReason = rawObj["exitReason"];
  const commission = rawObj["commissionPerContractRoundTurn"];
  const entrySlippage = rawObj["entrySlippagePoints"];
  const exitSlippage = rawObj["exitSlippagePoints"];

  if (!isNonEmptyString(id)) return { ok: false, reason: 'Invalid "id"' };
  if (!isNonEmptyString(symbol)) return { ok: false, reason: 'Invalid "symbol"' };
  if (!isTradeSide(side)) return { ok: false, reason: 'Invalid "side" (expected "long" | "short")' };
  if (!isFiniteNumber(contracts) || !Number.isInteger(contracts) || contracts <= 0) {
    return { ok: false, reason: 'Invalid "contracts" (expected positive integer)' };
  }
  if (!isFiniteNumber(pointValue) || pointValue <= 0) {
    return { ok: false, reason: 'Invalid "pointValue" (expected positive number)' };
  }
  if (!isNonEmptyString(slot)) return { ok: false, reason: 'Invalid "slot"' };
  if (!isValidIsoTimestamp(entryTime)) return { ok: false, reason: 'Invalid "entryTime"' };
  if (!isValidIsoTimestamp(exitTime)) return { ok: false, reason: 'Invalid "exitTime"' };
  if (Date.parse(exitTime) < Date.parse(entryTime)) {
    return { ok: false, reason: '"exitTime" cannot precede "entryTime"' };
  }
  if (!isFiniteNumber(entryPrice)) return { ok: false, reason: 'Invalid "entryPrice"' };
  if (!isFiniteNumber(exitPrice)) return { ok: false, reason: 'Invalid "exitPrice"' };
  if (stopPrice !== undefined && !isFiniteNumber(stopPrice)) {
    return { ok: false, reason: 'Invalid "stopPrice"' };
  }
  if (!isExitReason(exitReason)) return { ok: false, reason: 'Invalid "exitReason"' };
  if (!isFiniteNumber(commission) || commission < 0) {
    return { ok: false, reason: 'Invalid "commissionPerContractRoundTurn"' };
  }
  if (!isFiniteNumber(entrySlippage) || entrySlippage < 0) {
    return { ok: false, reason: 'Invalid "entrySlippagePoints"' };
  }
  if (!isFiniteNumber(exitSlippage) || exitSlippage < 0) {
    return { ok: false, reason: 'Invalid "exitSlippagePoints"' };
  }

  const excursions = parseHorizonExcursions(rawObj["horizonExcursions"]);
  if (!excursions.ok) {
    return excursions;
  }

  return {
    ok: true,
    record: {
      id,
      symbol,
      side,
      contracts,
      pointValue,
      slot,
      entryTime,
      exitTime,
      entryPrice,
      exitPrice,
      ...(stopPrice !== undefined ? { stopPrice } : {}),
      exitReason,
      commissionPerContractRoundTurn: commission,
      entrySlippagePoints: entrySlippage,
      exitSlippagePoints: exitSlippage,
      horizonExcursions: excursions.value
    }
  };
}

/**
 * Tolerant line-by-line JSONL parser. Blank lines are skipped; malformed JSON
 * or schema violations are recorded in `errors` with 1-based line numbers
 * without throwing or aborting valid records.
 */
export function parsePaperJournalJsonl(jsonl: string): ParseJournalResult {
  const lines = jsonl.split(/\r?\n/);
  const records: PaperTradeRecord[] = [];
  const errors: ParseError[] = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] ?? "";
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      continue;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      const reason =
        err instanceof Error ? `Malformed JSON: ${err.message}` : "Malformed JSON";
      errors.push({ line: i + 1, reason, raw });
      continue;
    }

    const validated = validateRecord(parsed);
    if (!validated.ok) {
      errors.push({ line: i + 1, reason: validated.reason, raw });
      continue;
    }

    records.push(validated.record);
  }

  return {
    records,
    errors,
    totalLines: lines.length
  };
}
