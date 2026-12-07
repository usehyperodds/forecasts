import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import {
  board,
  boardLines,
  countedLines,
  isqrt,
  lowerBound,
  mean,
  outcomeBps,
  outcomesToAsk,
  scoreBoard,
  scoreForecast,
} from "../scripts/lib/score.mjs";
import { loadRecords, verifyRecords } from "../scripts/lib/verify.mjs";
import { isKnownKey } from "../scripts/lib/known-keys.mjs";
import { addressOf, devAccount, key, repeated } from "./keys.mjs";

const scoring = fileURLToPath(new URL("fixtures/scoring/", import.meta.url));

async function fixture() {
  const days = verifyRecords(await loadRecords(join(scoring, "records")));
  const json = JSON.parse(await readFile(join(scoring, "settlements.json"), "utf8"));
  const settlements = new Map(Object.entries(json).map(([o, f]) => [Number(o), f]));
  const results = new Map([...settlements].map(([o, f]) => [o, outcomeBps(f)]));
  return { days, settlements, results };
}

test("the spec's scoring example", () => {
  assert.deepEqual(scoreForecast({ probabilityBps: 6200, fairBps: 5810, midBps: 6050 }, 10000), {
    brier: 0.1444,
    brierFair: 0.175561,
    brierMarket: 0.156025,
    skillFair: 0.031161,
    skillMarket: 0.011625,
  });
  assert.deepEqual(scoreForecast({ probabilityBps: 6200, fairBps: null, midBps: null }, 0), {
    brier: 0.3844,
    brierFair: null,
    brierMarket: null,
    skillFair: null,
    skillMarket: null,
  });
});

test("outcomeBps reads the decimal string and rounds half away from zero", () => {
  const cases = {
    "1.0": 10000,
    "0.0": 0,
    "0.5": 5000,
    1: 10000,
    0: 0,
    "1.000": 10000,
    "0.12344": 1234,
    "0.12345": 1235,
    "0.123449999": 1234,
    "0.00005": 1,
    "0.99995": 10000,
    "0.123456789012345678": 1235,
  };
  for (const [s, want] of Object.entries(cases)) assert.equal(outcomeBps(s), want, s);
});

test("outcomeBps reads only 0 or 1 with up to 18 decimals, at most 1", () => {
  for (const s of ["1.00005", "2.0", "-0.5", "-0", "0.5e1", "", "abc", " 1.0", "1.0 ", "1.", ".5", "01.0", "00.5", "0.1234567890123456789", "+1"])
    assert.equal(outcomeBps(s), null, s);
  assert.equal(outcomeBps(null), null);
  assert.equal(outcomeBps(1), null);
});

test("Hyperliquid is asked about unsettled outcomes and those in the three newest records", () => {
  const day = (d, outcomes) => ({ day: d, lines: outcomes.map((outcome) => ({ outcome })) });
  const days = [day("2026-10-01", [1, 2]), day("2026-10-02", [3]), day("2026-10-03", [4]), day("2026-10-04", [5, 1])];
  const cache = { 1: "1.0", 2: "0.0", 3: "1.0", 4: "0.0" };
  assert.deepEqual(outcomesToAsk(days, cache), { outcomes: [1, 2, 3, 4, 5], ask: [1, 3, 4, 5] });
  assert.deepEqual(outcomesToAsk(days, cache, { refetch: true }).ask, [1, 2, 3, 4, 5]);
  assert.deepEqual(outcomesToAsk(days, { ...cache, 5: "1.0" }, { recent: 1 }).ask, [1, 5]);
});

test("means round half away from zero to 6 decimals", () => {
  assert.equal(mean(150n, 1), 0.000002);
  assert.equal(mean(-150n, 1), -0.000002);
  assert.equal(mean(149n, 1), 0.000001);
  assert.equal(mean(-149n, 1), -0.000001);
  assert.equal(mean(1n, 3), 0);
  assert.equal(mean(10n ** 8n * 2n + 1n, 2), 1);
  assert.equal(mean(0n, 0), null);
});

let nextId = 1;
const line = (forecaster, outcome, p, { fair = null, mid = null, time = 1000, id = nextId++ } = {}) => ({
  id,
  forecaster,
  outcome,
  probabilityBps: p,
  fairBps: fair,
  midBps: mid,
  time,
});

test("the forecast with the latest signed time counts, whatever its id; equal times go to the higher id", () => {
  const lines = [
    line("0xa", 1, 9000, { id: 10, time: 2000 }),
    line("0xa", 1, 1000, { id: 11, time: 1999 }),
    line("0xa", 2, 3000, { id: 12, time: 5000 }),
    line("0xa", 2, 4000, { id: 13, time: 5000 }),
  ];
  assert.deepEqual(
    countedLines(lines).map((l) => l.id).sort(),
    [10, 13],
  );
});

test("49 forecasts without a fair line and one lucky one with it stay early, below a ranked record", () => {
  const lines = [];
  for (let o = 1; o <= 49; o++) lines.push(line("0xlucky", o, 9000));
  lines.push(line("0xlucky", 50, 9999, { fair: 5000 }));
  for (let o = 1; o <= 50; o++) lines.push(line("0xsteady", o, 5100, { fair: 5000 }));
  const results = new Map(Array.from({ length: 50 }, (_, i) => [i + 1, 10000]));
  const { rows } = scoreBoard(lines, results);
  const lucky = rows.find((r) => r.forecaster === "0xlucky");
  const steady = rows.find((r) => r.forecaster === "0xsteady");
  assert.deepEqual([lucky.n, lucky.nFair, lucky.early, lucky.rank], [50, 1, true, 2]);
  assert.deepEqual([steady.n, steady.nFair, steady.early, steady.rank], [50, 50, false, 1]);
  assert.ok(lucky.skillFair > steady.skillFair);
});

test("established records rank by skill less two standard errors: a steady edge beats copies padded with luck", () => {
  const lines = [];
  for (let o = 1; o <= 60; o++) lines.push(line("0xsteady", o, 5100, { fair: 5000 }));
  for (let o = 1; o <= 50; o++) lines.push(line("0xcopy", o, 5000, { fair: 5000 }));
  lines.push(line("0xcopy", 51, 9999, { fair: 100 }));
  const results = new Map(Array.from({ length: 60 }, (_, i) => [i + 1, 10000]));
  const { rows } = scoreBoard(lines, results);
  const steady = rows.find((r) => r.forecaster === "0xsteady");
  const copy = rows.find((r) => r.forecaster === "0xcopy");
  assert.deepEqual([steady.rank, steady.skillFair, steady.skillFairLow, steady.early], [1, 0.0099, 0.0099, false]);
  assert.deepEqual([copy.rank, copy.skillFair, copy.early], [2, 0.019218, false]);
  assert.ok(copy.skillFairLow < 0);
});

test("skillFairLow is the mean less two standard errors, in integers", () => {
  // Skills 0.12 and 0.24: S = 36e6, Q = 720e12, D = 2Q − S² = 144e12, ⌊√(4D)⌋ = 24e6, (S − 24e6) / 2 = 0.06.
  assert.equal(lowerBound(36_000_000n, 720_000_000_000_000n, 2), 0.06);
  assert.equal(lowerBound(5n, 25n, 1), null);
  assert.equal(lowerBound(3_000_000n, 3_000_000_000_000n, 3), 0.01);
  for (const x of [0n, 1n, 2n, 3n, 4n, 15n, 16n, 17n, 99n, 100n, 101n]) assert.equal(isqrt(x), BigInt(Math.floor(Math.sqrt(Number(x)))));
  for (const r of [12_345_678_901n, 2n ** 64n + 13n, 10n ** 30n + 7n]) {
    assert.equal(isqrt(r * r), r);
    assert.equal(isqrt(r * r - 1n), r - 1n);
    assert.equal(isqrt(r * r + 2n * r), r);
  }
  assert.throws(() => isqrt(-1n));
});

test("the scoring fixture rebuilds the known board", async () => {
  const { days, settlements } = await fixture();
  const want = await readFile(join(scoring, "board.json"), "utf8");
  assert.equal(`${JSON.stringify(board(days, settlements), null, 2)}\n`, want);
});

test("the known board's rows follow the spec", async () => {
  const { days, settlements } = await fixture();
  const b = board(days, settlements);
  const row = (n) => b.rows.find((r) => r.forecaster === addressOf(key(n)));
  assert.equal(b.asOf, "2026-10-24T00:05:00.388Z");
  assert.equal(b.through, "2026-10-23");
  assert.equal(b.records, 2);
  // 51 resolved forecasts with a fair line: ranked first, not early, though its skill is below every early row's.
  assert.deepEqual([row(12).rank, row(12).nFair, row(12).early], [1, 51, false]);
  assert.ok(b.rows.some((r) => r.early && r.skillFair > row(12).skillFair));
  // Copying the fair line scores exactly 0 over it.
  assert.equal(row(4).skillFair, 0);
  // No fair line on any of its forecasts: skillFair is null and ranks last.
  assert.deepEqual([row(5).nFair, row(5).skillFair, row(5).rank], [0, null, b.total]);
  // Identical records tie; the lower address ranks first.
  assert.deepEqual([row(7).skillFair, row(7).n], [row(8).skillFair, row(8).n]);
  assert.equal(row(7).forecaster < row(8).forecaster, row(7).rank < row(8).rank);
  // Only unsettled outcomes: no row.
  assert.equal(row(6), undefined);
  // Replaced forecasts count once, the latest; the unsettled 1058 counts toward nothing.
  assert.equal(row(13).n, 6);
});

test("the latest forecast counts, across records", async () => {
  const { days, results } = await fixture();
  const lines = days.flatMap((d) => d.lines);
  const b3 = addressOf(key(13));
  const on1010 = lines.filter((l) => l.forecaster === b3 && l.outcome === 1010);
  assert.deepEqual(
    on1010.map((l) => [l.cutoff.slice(0, 10), l.probabilityBps]),
    [
      ["2026-10-22", on1010[0].probabilityBps],
      ["2026-10-23", 1200],
    ],
  );
  const only = (keep) => scoreBoard(lines.filter(keep), results).rows.find((r) => r.forecaster === b3);
  const withLatest = only(() => true);
  const withEarlier = only((l) => !(l.forecaster === b3 && l.outcome === 1010 && l.probabilityBps === 1200));
  assert.notEqual(withLatest.brier, withEarlier.brier);
});

test("baseline rows pool every counted, resolved forecast", async () => {
  const { days, settlements } = await fixture();
  const [fair, market] = board(days, settlements).baselines;
  assert.deepEqual([fair.key, fair.label, fair.skillFair, fair.n === fair.nFair], ["fair", "Hyperodds fair line", 0, true]);
  assert.deepEqual([market.key, market.label, market.skillMarket, market.n === market.nMarket], ["market", "Market price", 0, true]);
  assert.equal(fair.nMarket, market.nFair);
  assert.equal(fair.skillMarket, -market.skillFair);
});

test("the board names its settlements: count and root over the counted outcomes", async () => {
  const { days, settlements } = await fixture();
  const b = board(days, settlements);
  const counted = new Set(boardLines(days).map((l) => l.outcome));
  const used = [...settlements.keys()].filter((o) => counted.has(o)).sort((a, b) => a - b);
  const text = used.map((o) => `${o}:${settlements.get(o)}\n`).join("");
  assert.equal(b.settled, 56);
  assert.equal(b.settled, used.length);
  assert.equal(b.settlementsRoot, createHash("sha256").update(text).digest("hex"));
  assert.deepEqual(Object.keys(b), [
    "asOf",
    "through",
    "records",
    "settled",
    "settlementsRoot",
    "baselines",
    "total",
    "resolved",
    "established",
    "rows",
  ]);
});

test("known keys are left out before scoring: no row, no baseline count, no settlement", async () => {
  const { days, settlements, results } = await fixture();
  const lines = days.flatMap((d) => d.lines);
  const known = [key(1), repeated("1"), devAccount(0)].map(addressOf);
  for (const a of known) assert.ok(lines.some((l) => l.forecaster === a), `the fixture has lines under ${a}`);
  assert.deepEqual([...new Set(lines.filter((l) => isKnownKey(l.forecaster)).map((l) => l.forecaster))].sort(), known.sort());

  const b = board(days, settlements);
  assert.ok(b.rows.every((r) => !isKnownKey(r.forecaster)));
  const without = days.map((d) => ({ ...d, lines: d.lines.filter((l) => !isKnownKey(l.forecaster)) }));
  assert.deepEqual(board(without, settlements), b);

  // Counted, the same lines would add rows, move the baselines and add 1057, which only 0x11…11 holds.
  const counted = scoreBoard(lines, results);
  assert.equal(counted.rows.length, b.rows.length + 3);
  assert.notDeepEqual(counted.baselines, b.baselines);
  assert.equal(settlements.get(1057), "1.0");
  assert.ok(!boardLines(days).some((l) => l.outcome === 1057));
  assert.equal(b.settled, 56);
});

test("a settlement no counted forecast uses, or an unreadable one, is not in the root", async () => {
  const { days, settlements } = await fixture();
  const b = board(days, settlements);
  const extra = new Map([...settlements, [999999, "1.0"], [1058, "1.5"]]);
  assert.deepEqual([board(days, extra).settled, board(days, extra).settlementsRoot], [b.settled, b.settlementsRoot]);
});

test("the root is over settleFraction exactly as Hyperliquid answers it", async () => {
  const { days, settlements } = await fixture();
  const b = board(days, settlements);
  const respelled = new Map(settlements);
  respelled.set(1000, settlements.get(1000) === "1.0" ? "1" : "0");
  const c = board(days, respelled);
  assert.deepEqual(c.rows, b.rows);
  assert.notEqual(c.settlementsRoot, b.settlementsRoot);
});

test("resolved and established count every row", async () => {
  const { days, settlements } = await fixture();
  const b = board(days, settlements);
  assert.equal(b.resolved, b.rows.reduce((n, r) => n + r.n, 0));
  assert.equal(b.resolved, 82);
  assert.equal(b.established, 1);
  assert.equal(b.established, b.rows.filter((r) => !r.early).length);
});

test("asOf is the newest record's closedAt", async () => {
  const { days, settlements } = await fixture();
  assert.equal(board(days, settlements).asOf, days.at(-1).manifest.closedAt);
  assert.equal(board(days.slice(0, 1), settlements).asOf, "2026-10-23T00:05:00.412Z");
});

test("an empty record gives an empty board", () => {
  assert.deepEqual(board([], new Map()), {
    asOf: null,
    through: null,
    records: 0,
    settled: 0,
    settlementsRoot: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    baselines: [
      { key: "fair", label: "Hyperodds fair line", n: 0, brier: null, nFair: 0, skillFair: null, skillFairLow: null, nMarket: 0, skillMarket: null },
      { key: "market", label: "Market price", n: 0, brier: null, nFair: 0, skillFair: null, skillFairLow: null, nMarket: 0, skillMarket: null },
    ],
    total: 0,
    resolved: 0,
    established: 0,
    rows: [],
  });
});
