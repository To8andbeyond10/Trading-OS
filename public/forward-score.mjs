// Prospective scoring, never re-estimating an already-issued prediction.
export const stepMs = 5000;
export const horizons = [5, 15, 30, 60];
export const graceMs = 2000;
export const version = "neighbors-v1";
const cap = 1000;
const validPrice = (p) => Number.isFinite(p) && p > 0;
const targets = (row) => row.targets;
export function issue(bucketEnd, issuedAt, paths) {
  if (!Number.isSafeInteger(bucketEnd) || bucketEnd % stepMs ||
      !Number.isFinite(issuedAt) || issuedAt < bucketEnd || issuedAt > bucketEnd + graceMs ||
      !Array.isArray(paths) || !validPrice(paths[0]?.[1])) return null;
  const rows = horizons.map((seconds) => {
    const q = paths[seconds / 5];
    return Array.isArray(q) && q.length === 3 && q.every(validPrice) && q[0] <= q[1] && q[1] <= q[2]
      ? { seconds, low: q[0], median: q[1], high: q[2], actual: null, observedAt: null, done: false }
      : null;
  });
  if (rows.some((x) => x === null)) return null;
  return { bucketEnd, issuedAt, anchor: paths[0][1], targets: rows, version };
}
export function scoreReady(row, now, getLiveTrade) {
  return { ...row, targets: targets(row).map((q) => {
    const end = row.bucketEnd + q.seconds * 1000;
    if (q.done || now < end + graceMs) return q;
    const t = getLiveTrade(end - stepMs);
    const usable = t && validPrice(t.p) && t.t >= end - stepMs && t.t < end &&
      t.t > row.issuedAt && t.receivedAt >= row.issuedAt && t.receivedAt <= end + graceMs;
    return { ...q, done: true, actual: usable ? t.p : null, observedAt: usable ? t.t : null };
  }) };
}
export function closeUnobserved(row) {
  return { ...row, targets: targets(row).map((q) => q.done ? q : { ...q, done: true }) };
}
export function mergeRows(previous, current) {
  const rows = new Map(previous.map((x) => [x.bucketEnd, x]));
  for (const row of current) {
    const prior = rows.get(row.bucketEnd);
    if (!prior) rows.set(row.bucketEnd, row);
    else if (prior.issuedAt === row.issuedAt && prior.anchor === row.anchor) {
      rows.set(row.bucketEnd, { ...prior, targets: targets(prior).map((q, i) =>
        q.done ? q : { ...q, actual: row.targets[i].actual, observedAt: row.targets[i].observedAt, done: row.targets[i].done },
      ) });
    }
  }
  return [...rows.values()].sort((a, b) => b.bucketEnd - a.bucketEnd).slice(0, cap);
}
export function isSavedRow(row) {
  if (!row || row.version !== version || !validPrice(row.anchor) ||
      !Number.isSafeInteger(row.bucketEnd) || row.bucketEnd % stepMs ||
      !Number.isFinite(row.issuedAt) || row.issuedAt < row.bucketEnd || row.issuedAt > row.bucketEnd + graceMs ||
      !Array.isArray(row.targets) || row.targets.length !== horizons.length) return false;
  return row.targets.every((q, i) => q && q.seconds === horizons[i] &&
    [q.low,q.median,q.high].every(validPrice) && q.low <= q.median && q.median <= q.high &&
    typeof q.done === "boolean" &&
    (q.actual === null ? q.observedAt === null : q.done && validPrice(q.actual) &&
      Number.isFinite(q.observedAt) && q.observedAt > row.issuedAt &&
      q.observedAt >= row.bucketEnd + q.seconds * 1000 - stepMs &&
      q.observedAt < row.bucketEnd + q.seconds * 1000));
}
export function summarize(rows) {
  return horizons.map((seconds, i) => {
    let matched = 0, missing = 0, pending = 0, model = 0, flat = 0, inside = 0;
    for (const row of rows) {
      const q = targets(row)[i];
      if (!q.done) { pending++; continue; }
      if (!validPrice(q.actual)) { missing++; continue; }
      matched++;
      model += 10000 * Math.abs(q.median - q.actual) / row.anchor;
      flat += 10000 * Math.abs(row.anchor - q.actual) / row.anchor;
      inside += Number(q.actual >= q.low && q.actual <= q.high);
    }
    return { seconds, matched, missing, pending, model: matched ? model / matched : null,
      flat: matched ? flat / matched : null, coverage: matched ? inside / matched : null };
  });
}
