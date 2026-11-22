export function mean(xs) {
  return xs.reduce((s, v) => s + v, 0) / xs.length;
}

export function sampleSd(xs) {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((s, v) => s + (v - m) ** 2, 0) / (xs.length - 1));
}

export function pearson(xs, ys) {
  const n = xs.length;
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    dx += (xs[i] - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  }
  if (dx === 0 || dy === 0) return 0;
  return num / Math.sqrt(dx * dy);
}

function averageRanks(values) {
  const order = values.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const ranks = Array(values.length);
  let i = 0;
  while (i < order.length) {
    let j = i;
    while (j + 1 < order.length && order[j + 1][0] === order[i][0]) j++;
    const rank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[order[k][1]] = rank;
    i = j + 1;
  }
  return ranks;
}

export function spearman(xs, ys) {
  return pearson(averageRanks(xs), averageRanks(ys));
}

export function mae(xs, ys) {
  return xs.reduce((s, v, i) => s + Math.abs(v - ys[i]), 0) / xs.length;
}

export function meanBias(xs, ys) {
  return xs.reduce((s, v, i) => s + (v - ys[i]), 0) / xs.length;
}

export function toBand(total) {
  if (total <= 20) return 0;
  if (total <= 40) return 1;
  if (total <= 60) return 2;
  if (total <= 80) return 3;
  return 4;
}

export function weightedKappaQuadratic(xs, ys) {
  const K = 5;
  const n = xs.length;
  const observed = Array.from({ length: K }, () => Array(K).fill(0));
  for (let i = 0; i < n; i++) observed[toBand(xs[i])][toBand(ys[i])]++;
  const rowSum = observed.map((row) => row.reduce((s, v) => s + v, 0));
  const colSum = Array(K).fill(0);
  for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) colSum[j] += observed[i][j];
  let numer = 0;
  let denom = 0;
  for (let i = 0; i < K; i++) {
    for (let j = 0; j < K; j++) {
      const w = ((i - j) ** 2) / ((K - 1) ** 2);
      numer += w * observed[i][j];
      denom += w * (rowSum[i] * colSum[j]) / n;
    }
  }
  if (denom === 0) return 1;
  return 1 - numer / denom;
}

export function r3(v) {
  return Math.round(v * 1000) / 1000;
}

export function r1(v) {
  return Math.round(v * 10) / 10;
}

export function makeRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function bootstrapInterval(xs, ys, statFn, { resamples = 2000, seed = 20261010, level = 0.95 } = {}) {
  const n = xs.length;
  const rng = makeRng(seed);
  const values = [];
  for (let b = 0; b < resamples; b++) {
    const bx = Array(n);
    const by = Array(n);
    for (let i = 0; i < n; i++) {
      const k = Math.floor(rng() * n);
      bx[i] = xs[k];
      by[i] = ys[k];
    }
    values.push(statFn(bx, by));
  }
  values.sort((a, b) => a - b);
  const alpha = (1 - level) / 2;
  const pick = (q) => values[Math.min(values.length - 1, Math.max(0, Math.round(q * (values.length - 1))))];
  return { low: pick(alpha), high: pick(1 - alpha) };
}

export function leaveOneOutCalibratedMae(xs, ys) {
  const n = xs.length;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const tx = xs.filter((_, k) => k !== i);
    const ty = ys.filter((_, k) => k !== i);
    const mx = mean(tx);
    const my = mean(ty);
    let num = 0;
    let den = 0;
    for (let k = 0; k < tx.length; k++) {
      num += (tx[k] - mx) * (ty[k] - my);
      den += (tx[k] - mx) ** 2;
    }
    const slope = den === 0 ? 0 : num / den;
    const intercept = my - slope * mx;
    total += Math.abs(intercept + slope * xs[i] - ys[i]);
  }
  return total / n;
}

export function iccAbsoluteAgreement(matrix) {
  const n = matrix.length;
  const k = matrix[0].length;
  const grand = mean(matrix.flat());
  const rowMeans = matrix.map((row) => mean(row));
  const colMeans = Array.from({ length: k }, (_, j) => mean(matrix.map((row) => row[j])));
  const ssRows = k * rowMeans.reduce((s, m) => s + (m - grand) ** 2, 0);
  const ssCols = n * colMeans.reduce((s, m) => s + (m - grand) ** 2, 0);
  const ssTotal = matrix.flat().reduce((s, v) => s + (v - grand) ** 2, 0);
  const ssError = ssTotal - ssRows - ssCols;
  const msRows = ssRows / (n - 1);
  const msCols = ssCols / (k - 1);
  const msError = ssError / ((n - 1) * (k - 1));
  const denom = msRows + (k - 1) * msError + (k * (msCols - msError)) / n;
  if (denom === 0) return 1;
  return (msRows - msError) / denom;
}
