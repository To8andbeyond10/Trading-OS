import { strict as assert } from "node:assert";
import test from "node:test";
import { issue, scoreReady, closeUnobserved, mergeRows, isSavedRow, summarize } from "../public/forward-score.mjs";

const prices = () => Array.from({length:13}, (_, i) => [99, 100 + i / 2, 110]);
const initial = () => issue(60000, 60600, prices());

test("freezes a timestamped projection without storing a mutable path reference", () => {
  const series = prices();
  const row = issue(60000, 60600, series);
  series[1][1] = 999;
  assert.equal(row.targets[0].median, 100.5);
  assert.equal(row.anchor, 100);
  assert.ok(isSavedRow(row));
  assert.equal(issue(60000, 62001, series), null);
});
test("scores only after the target bin and receipt grace period close", () => {
  const row = initial();
  const tape = (bin) => bin === 60000 ? {p:101, t:64000, receivedAt:65001} : undefined;
  assert.equal(scoreReady(row, 66999, tape).targets[0].done, false);
  const after = scoreReady(row, 67000, tape);
  assert.equal(after.targets[0].actual, 101);
  assert.equal(after.targets[1].done, false);
  const result = summarize([after])[0];
  assert.equal(result.model, 50);
  assert.equal(result.flat, 100);
  assert.equal(result.coverage, 1);
});
test("missing, presignal, late and adjacent-bin outcomes are never filled", () => {
  for (const tick of [undefined, {p:101,t:60500,receivedAt:61000},
    {p:101,t:64000,receivedAt:67001}, {p:101,t:65000,receivedAt:65000}]) {
    const row = scoreReady(initial(), 67000, () => tick);
    assert.equal(row.targets[0].actual, null);
    assert.equal(summarize([row])[0].missing, 1);
    assert.equal(summarize([row])[0].model, null);
  }
});
test("reload/disconnect cannot backfill; duplicate timestamps cannot repaint forecasts", () => {
  const row = initial();
  assert.ok(closeUnobserved(row).targets.every((q) => q.done));
  const newPath = prices().map(q => q.map(x => x + 1));
  const replacement = issue(60000, 60700, newPath);
  assert.deepEqual(mergeRows([row], [replacement]), [row]);
  const done = scoreReady(row, 67000, () => ({p:101,t:64000,receivedAt:64120}));
  assert.equal(mergeRows([row], [done])[0].targets[0].actual, 101);
  assert.deepEqual(mergeRows([done], [row]), [done]);
});
test("stored history is bounded and malformed rows cannot enter the dashboard", () => {
  const rows = Array.from({length:1010}, (_, i) => issue(i * 60000, i * 60000 + 100, prices()));
  assert.equal(mergeRows([], rows).length, 1000);
  assert.equal(isSavedRow({...initial(), anchor: 0}), false);
  const row = initial();
  row.targets[0].actual = 101;
  assert.equal(isSavedRow(row), false);
});
