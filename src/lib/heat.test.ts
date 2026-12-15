import test from "node:test";
import assert from "node:assert/strict";
import { fresh, releases, testSetup, eventStats } from "./heat.ts";
const series = Array.from({ length: 720 }, (_, i) => ({
  day: String(i),
  open: i + 1,
  high: i + 2,
  low: i + 1,
  close: i + 2,
  volume: 1,
}));
test("qualify only after later validation and reject negative net results", () => {
  const r = testSetup(series, 0);
  assert.deepEqual(r.reasons, ["No advantage over all later days"]);
  assert.deepEqual(
    testSetup(
      series
        .slice(0, 680)
        .map((c, i) => ({
          ...c,
          close:
            100 +
            (Math.floor(i / 40) % 2) * 20 +
            (Math.floor(i / 40) % 2 === 0 ? i % 40 : 40 - (i % 40)),
        })),
      0,
    ).reasons,
    [],
  );
  assert.equal(r.early.n + r.late.n, 720 - 19 - 2 - 2);
  assert.ok(testSetup(series, 100).reasons.length);
  assert.ok(testSetup(series.slice(0, 100), 0).reasons.length);
});
test("later price changes cannot improve early estimate when setup unchanged", () => {
  const other = series.map((b, i) =>
    i > 500 && i < 620 ? { ...b, close: 1000 - i } : b,
  );
  assert.deepEqual(testSetup(other, 1).early, testSetup(series, 1).early);
  assert.notDeepEqual(testSetup(other, 1).late, testSetup(series, 1).late);
});
test("Friday remains current on Sunday only for stocks", () => {
  const now = Date.UTC(2026, 11, 13);
  assert.ok(fresh("2026-12-11", false, now));
  assert.ok(!fresh("2026-12-11", true, now));
});
test("calendar filters cancellations, excludes later dates from event context", () => {
  const e =
    "BEGIN:VEVENT\nDTSTART;TZID=US-Eastern:20261215T083000\nSUMMARY:Producer Price Index\n";
  const events = releases(
    e + "END:VEVENT\n" + e + "STATUS:CANCELLED\nEND:VEVENT",
  );
  assert.deepEqual(events, [
    { day: "2026-12-15", time: "08:30", name: "Producer Price Index" },
  ]);
  assert.equal(
    eventStats(
      series,
      ["101", "102", "103", "104"].map((day) => ({ ...events[0], day })),
      { ...events[0], day: "104" },
    ).n,
    3,
  );
});
