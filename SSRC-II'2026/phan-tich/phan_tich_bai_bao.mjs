// Phân tích thống kê cho bài báo SSRC-II'2026.
// Chỉ đọc dữ liệu trong backend/experiments (và CSV khảo sát nếu có), không gọi API, không sửa dữ liệu gốc.
// Chạy từ thư mục gốc dự án:  node "SSRC-II'2026/phan-tich/phan_tich_bai_bao.mjs" [--tham-chieu nguoi1|nguoi2|trungbinh] [--ra <thư mục>] [--sus <form2.csv>]
// Mặc định tham chiếu là người chấm 1 (tham chiếu chính của bài). Hai tham chiếu còn lại ghi ra ket-qua/tham-chieu-nguoi2 và ket-qua/tham-chieu-trungbinh.
// Kết quả: SSRC-II'2026/phan-tich/ket-qua/so_lieu_bai_bao.json và KET_QUA_PHAN_TICH.md
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import {
  mean, sampleSd, pearson, spearman, mae, meanBias, weightedKappaQuadratic, makeRng,
  bootstrapInterval, leaveOneOutCalibratedMae, iccAbsoluteAgreement, r3, r1,
} from '../../backend/experiments/thongke.mjs';
import { CRITERIA as APP_CRITERIA } from '../../backend/src/ai/constants.js';

// ---------- tham số dòng lệnh ----------
const argv = process.argv.slice(2);
const argOf = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
// --exp và --ra chỉ dùng để chạy thử script trên bản sao dữ liệu; mặc định đọc dữ liệu thật trong repo.
const EXP = argOf('exp') ? resolve(argOf('exp')) : join(ROOT, 'backend', 'experiments');
const OUT = argOf('ra') ? resolve(argOf('ra')) : join(HERE, 'ket-qua');
const SEED = 20261010;
const B = 2000;

// ---------- rubric: ngưỡng dưới của các mức Trung bình, Khá, Xuất sắc (Bảng 2.2 KLTN, SCORING_RUBRIC) ----------
const CRITERIA = [
  { key: 'scoreKnowledge', label: 'Knowledge', max: 30, cuts: [8, 16, 24] },
  { key: 'scoreLogic', label: 'Reasoning', max: 20, cuts: [6, 11, 16] },
  { key: 'scoreCommunication', label: 'Communication', max: 20, cuts: [6, 11, 16] },
  { key: 'scoreConfidence', label: 'Confidence', max: 15, cuts: [4, 8, 12] },
  { key: 'scorePractical', label: 'Practicality', max: 15, cuts: [4, 8, 12] },
];
for (const c of CRITERIA) {
  const app = APP_CRITERIA.find((a) => a.key === c.key);
  if (!app || app.max !== c.max) throw new Error(`Tiêu chí ${c.key} không khớp constants.js`);
}
const TIERS = ['tot', 'trung_binh', 'kem'];
const TIER_EN = { tot: 'Good', trung_binh: 'Average', kem: 'Poor' };

// ---------- tiện ích ----------
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const words = (s) => String(s).trim().split(/\s+/).filter(Boolean).length;
const levelOf = (score, cuts) => (score >= cuts[2] ? 3 : score >= cuts[1] ? 2 : score >= cuts[0] ? 1 : 0);
const totalOf = (s) => CRITERIA.reduce((acc, c) => acc + s[c.key], 0);

function parseCsv(text, delimiters = [',', ';']) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const input = text.replace(/^﻿/, '');
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (delimiters.includes(ch)) { row.push(cell); cell = ''; } else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

// QWK tổng quát trên các hạng 0..k-1
function qwkCats(a, b, k) {
  const n = a.length;
  const O = Array.from({ length: k }, () => Array(k).fill(0));
  for (let i = 0; i < n; i++) O[a[i]][b[i]]++;
  const rs = O.map((row) => row.reduce((s, v) => s + v, 0));
  const cs = Array(k).fill(0);
  for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) cs[j] += O[i][j];
  let num = 0; let den = 0;
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      const w = ((i - j) ** 2) / ((k - 1) ** 2);
      num += w * O[i][j];
      den += w * (rs[i] * cs[j]) / n;
    }
  }
  return den === 0 ? 1 : 1 - num / den;
}
const icc2 = (xs, ys) => iccAbsoluteAgreement(xs.map((x, i) => [x, ys[i]]));
const pick = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))];

// ---------- phân phối t (cho kiểm định Williams và CI của SUS) ----------
function gammaln(x) {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x; const tmp = x + 5.5 - (x + 0.5) * Math.log(x + 5.5);
  let ser = 1.000000000190015;
  for (const cj of c) ser += cj / ++y;
  return -tmp + Math.log(2.5066282746310005 * ser / x);
}
function betacf(a, b, x) {
  const MAXIT = 300; const EPS = 3e-14; const FPMIN = 1e-300;
  const qab = a + b; const qap = a + 1; const qam = a - 1;
  let c = 1; let d = 1 - qab * x / qap; if (Math.abs(d) < FPMIN) d = FPMIN; d = 1 / d; let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN; c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN; d = 1 / d; h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN; c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN; d = 1 / d;
    const del = d * c; h *= del; if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}
function betai(a, b, x) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const bt = Math.exp(gammaln(a + b) - gammaln(a) - gammaln(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
}
const tTwoSidedP = (t, df) => betai(df / 2, 0.5, df / (df + t * t));
function tCritical(df, level = 0.95) {
  const target = 1 - level; let lo = 0; let hi = 100;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (tTwoSidedP(mid, df) > target) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

// Williams (1959) theo Steiger (1980), so sánh r(ref,A) với r(ref,B) khi A và B cùng chấm một bộ mẫu
function williams(xA, xB, y) {
  const n = y.length;
  const r12 = pearson(y, xA); const r13 = pearson(y, xB); const r23 = pearson(xA, xB);
  const detR = 1 - r12 ** 2 - r13 ** 2 - r23 ** 2 + 2 * r12 * r13 * r23;
  const rbar = (r12 + r13) / 2;
  const t = (r12 - r13) * Math.sqrt(((n - 1) * (1 + r23)) / (2 * ((n - 1) / (n - 3)) * detR + rbar ** 2 * (1 - r23) ** 3));
  const df = n - 3;
  const pRaw = tTwoSidedP(Math.abs(t), df);
  return { rA: r3(r12), rB: r3(r13), rAB: r3(r23), t: r3(t), df, p: r3(pRaw), pRaw };
}

// Holm (1979): p đã hiệu chỉnh cho một họ phép so sánh, trả về theo đúng thứ tự đầu vào
function holm(ps) {
  const m = ps.length; const adj = new Array(m); let run = 0;
  ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]).forEach(([p, i], k) => {
    run = Math.max(run, Math.min(1, (m - k) * p));
    adj[i] = run;
  });
  return adj;
}

// ---------- thống kê đồng thuận ----------
const METRICS = { r: pearson, rho: spearman, mae, qwk: weightedKappaQuadratic, bias: meanBias, icc: icc2 };
function withCi(xs, ys) {
  const out = { n: xs.length };
  for (const [name, fn] of Object.entries(METRICS)) {
    const ci = bootstrapInterval(xs, ys, fn, { resamples: B, seed: SEED });
    out[name] = { value: r3(fn(xs, ys)), ci: [r3(ci.low), r3(ci.high)] };
  }
  return out;
}
function pairedBootstrap(a, b, y, fn) {
  const n = y.length; const rng = makeRng(SEED); const deltas = [];
  for (let s = 0; s < B; s++) {
    const ia = []; const ib = []; const iy = [];
    for (let i = 0; i < n; i++) { const k = Math.floor(rng() * n); ia.push(a[k]); ib.push(b[k]); iy.push(y[k]); }
    deltas.push(fn(ia, iy) - fn(ib, iy));
  }
  deltas.sort((p, q) => p - q);
  const share = (pred) => deltas.filter(pred).length / deltas.length;
  return {
    delta: r3(fn(a, y) - fn(b, y)),
    ci: [r3(pick(deltas, 0.025)), r3(pick(deltas, 0.975))],
    pTwoSided: r3(Math.min(1, 2 * Math.min(share((d) => d <= 0), share((d) => d >= 0)))),
  };
}
function blandAltman(xs, ys) {
  const diffs = xs.map((x, i) => x - ys[i]);
  const avgs = xs.map((x, i) => (x + ys[i]) / 2);
  const d = mean(diffs); const sd = sampleSd(diffs);
  const mx = mean(avgs);
  const slope = avgs.reduce((s, a, i) => s + (a - mx) * (diffs[i] - d), 0) / avgs.reduce((s, a) => s + (a - mx) ** 2, 0);
  return { meanDiff: r3(d), sd: r3(sd), loa: [r3(d - 1.96 * sd), r3(d + 1.96 * sd)], slopeDiffOnMean: r3(slope), rDiffMean: r3(pearson(avgs, diffs)) };
}

// Hồi quy đẳng trương (PAVA), dự đoán bằng nội suy tuyến tính giữa các mốc và kẹp ngoài miền (như sklearn IsotonicRegression)
function isotonicFit(x, y) {
  const pairs = x.map((v, i) => [v, y[i]]).sort((p, q) => p[0] - q[0]);
  const ux = []; const uy = []; const uw = [];
  for (const [v, t] of pairs) {
    if (ux.length && ux[ux.length - 1] === v) { const k = ux.length - 1; uy[k] = (uy[k] * uw[k] + t) / (uw[k] + 1); uw[k] += 1; } else { ux.push(v); uy.push(t); uw.push(1); }
  }
  const blocks = ux.map((_, i) => ({ start: i, end: i, value: uy[i], weight: uw[i] }));
  const stack = [];
  for (const blk of blocks) {
    stack.push({ ...blk });
    while (stack.length > 1 && stack[stack.length - 2].value > stack[stack.length - 1].value) {
      const b2 = stack.pop(); const b1 = stack.pop();
      const w = b1.weight + b2.weight;
      stack.push({ start: b1.start, end: b2.end, value: (b1.value * b1.weight + b2.value * b2.weight) / w, weight: w });
    }
  }
  const fitted = Array(ux.length);
  for (const blk of stack) for (let i = blk.start; i <= blk.end; i++) fitted[i] = blk.value;
  return (x0) => {
    if (x0 <= ux[0]) return fitted[0];
    if (x0 >= ux[ux.length - 1]) return fitted[fitted.length - 1];
    let j = 1; while (ux[j] < x0) j++;
    const t = (x0 - ux[j - 1]) / (ux[j] - ux[j - 1]);
    return fitted[j - 1] + t * (fitted[j] - fitted[j - 1]);
  };
}
function looIsotonicMae(xs, ys) {
  let total = 0;
  for (let i = 0; i < xs.length; i++) {
    const f = isotonicFit(xs.filter((_, k) => k !== i), ys.filter((_, k) => k !== i));
    total += Math.abs(f(xs[i]) - ys[i]);
  }
  return total / xs.length;
}
function linearFit(xs, ys) {
  const mx = mean(xs); const my = mean(ys);
  let num = 0; let den = 0;
  for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  const slope = den === 0 ? 0 : num / den;
  return { slope, intercept: my - slope * mx };
}

// Phân tích đầy đủ một bộ chấm so với điểm tham chiếu, theo thứ tự mẫu cho trước
function analyseScorer(order, scorer, ref, tierOf) {
  const xs = order.map((id) => scorer.get(id).total);
  const ys = order.map((id) => ref.get(id).total);
  const res = { overall: withCi(xs, ys) };
  res.tiers = {};
  for (const t of TIERS) {
    const ids = order.filter((id) => tierOf(id) === t);
    if (!ids.length) continue;
    const tx = ids.map((id) => scorer.get(id).total); const ty = ids.map((id) => ref.get(id).total);
    const ci = bootstrapInterval(tx, ty, pearson, { resamples: B, seed: SEED });
    res.tiers[t] = {
      n: ids.length, meanScorer: r1(mean(tx)), meanRef: r1(mean(ty)), bias: r1(meanBias(tx, ty)), mae: r1(mae(tx, ty)),
      r: r3(pearson(tx, ty)), rCi: [r3(ci.low), r3(ci.high)],
    };
  }
  res.criteria = {};
  for (const c of CRITERIA) {
    const cx = order.map((id) => scorer.get(id)[c.key]); const cy = order.map((id) => ref.get(id)[c.key]);
    const lx = cx.map((v) => levelOf(v, c.cuts)); const ly = cy.map((v) => levelOf(v, c.cuts));
    const biasByTier = {};
    const biasByTierPctOfMax = {};
    for (const t of TIERS) {
      const ids = order.filter((id) => tierOf(id) === t);
      if (!ids.length) continue;
      const b = meanBias(ids.map((id) => scorer.get(id)[c.key]), ids.map((id) => ref.get(id)[c.key]));
      biasByTier[t] = r1(b);
      biasByTierPctOfMax[t] = r1((100 * b) / c.max);
    }
    res.criteria[c.key] = {
      r: r3(pearson(cx, cy)), mae: r3(mae(cx, cy)), bias: r3(meanBias(cx, cy)), qwk4: r3(qwkCats(lx, ly, 4)),
      exactLevelAgreement: r3(lx.filter((v, i) => v === ly[i]).length / lx.length), biasByTier, biasByTierPctOfMax,
    };
  }
  // Số điểm tiêu chí rơi vào từng mức rubric (gộp 5 tiêu chí), theo nhóm, cho bộ chấm và cho điểm tham chiếu
  const LEVEL_NAMES = ['Weak', 'Basic', 'Proficient', 'Excellent'];
  const levelCounts = (src, ids) => {
    const cnt = Object.fromEntries(LEVEL_NAMES.map((l) => [l, 0]));
    for (const id of ids) for (const c of CRITERIA) cnt[LEVEL_NAMES[levelOf(src.get(id)[c.key], c.cuts)]] += 1;
    return cnt;
  };
  res.levelCountsByTier = {};
  for (const t of TIERS) {
    const ids = order.filter((id) => tierOf(id) === t);
    if (ids.length) res.levelCountsByTier[t] = { n: ids.length * CRITERIA.length, scorer: levelCounts(scorer, ids), reference: levelCounts(ref, ids) };
  }
  res.blandAltman = blandAltman(xs, ys);
  const lin = linearFit(xs, ys);
  res.calibration = {
    maeRaw: r3(mae(xs, ys)),
    maeLinearLoo: r3(leaveOneOutCalibratedMae(xs, ys)),
    maeIsotonicLoo: r3(looIsotonicMae(xs, ys)),
    linearOnAll: { slope: r3(lin.slope), intercept: r3(lin.intercept) },
  };
  return res;
}

// ---------- nạp dữ liệu 45 mẫu ----------
const testset = readJson(join(EXP, 'testset.json'));
const tierMap = new Map(testset.map((t) => [t.id, t.quality]));
const tierOf = (id) => tierMap.get(id);
const rater1 = new Map(testset.map((t) => [t.id, { ...t.referenceScores }]));
const sortedIds = [...rater1.keys()].sort();

const e1Gpt = readJson(join(EXP, 'gpt-4o-mini', 'ketqua_cham.json'));
const e1Gem = readJson(join(EXP, 'gemini', 'ketqua_cham.json'));
for (const row of [...e1Gpt, ...e1Gem]) {
  if (row.reference.total !== rater1.get(row.itemId).total) throw new Error(`Điểm tham chiếu lệch testset ở ${row.itemId}`);
}
const orderGpt = e1Gpt.map((r) => r.itemId);
const orderGem = e1Gem.map((r) => r.itemId);
const scorers = {
  'gpt-4o-mini (E1, P0)': { map: new Map(e1Gpt.map((r) => [r.itemId, r.gpt])), order: orderGpt, source: 'gpt-4o-mini/ketqua_cham.json', runs: 1 },
  'gemini-3.1-flash-lite (E1, P0)': { map: new Map(e1Gem.map((r) => [r.itemId, r.gemini])), order: orderGem, source: 'gemini/ketqua_cham.json', runs: 1 },
  'heuristic': { map: new Map(e1Gpt.map((r) => [r.itemId, r.mock])), order: orderGpt, source: 'gpt-4o-mini/ketqua_cham.json (mock)', runs: 1 },
};

// Các lượt biến thể prompt (3 lần lặp): điểm từng mẫu là trung bình 3 lần
const VARIANT_FILES = [
  ['gpt-4o-mini', 'ketqua_cham.json', 'tong_hop.json'],
  ['gpt-6.1-sol', 'ketqua_cham_gpt-6.1-sol.json', 'tong_hop_gpt-6.1-sol.json'],
  ['gpt-6-astra', 'ketqua_cham_gpt-6-astra.json', 'tong_hop_gpt-6-astra.json'],
  ['qwen2.5-7b-ctx8k', 'ketqua_cham_qwen2.5-7b-ctx8k.json', 'tong_hop_qwen2.5-7b-ctx8k.json'],
];
const variantRuns = {};
const variantCost = {};
for (const [model, file, summaryFile] of VARIANT_FILES) {
  const path = join(EXP, 'bien-the-prompt', file);
  if (!existsSync(path)) continue;
  const rows = readJson(path);
  const summaryPath = join(EXP, 'bien-the-prompt', summaryFile);
  if (existsSync(summaryPath)) {
    for (const s of readJson(summaryPath).cauHinh) {
      variantCost[`${model} ${s.cauHinh}`] = {
        latencyMeanMs: s.doTreTrungBinhMs, latencyMedianMs: s.doTreTrungViMs, tokensIn: s.tokenVao, tokensOut: s.tokenRa, usdPer1000Calls: s.chiPhiNghinLoiGoiUsd,
      };
    }
  }
  for (const cfg of [...new Set(rows.map((r) => r.cauHinh))].sort()) {
    const own = rows.filter((r) => r.cauHinh === cfg);
    const ids = [...new Set(own.map((r) => r.itemId))].sort();
    const complete = ids.length === testset.length && ids.every((id) => own.filter((r) => r.itemId === id).length === 3);
    if (!complete) continue;
    const perItem = new Map();
    const perRun = [1, 2, 3].map((lan) => new Map(own.filter((r) => r.lan === lan).map((r) => [r.itemId, r])));
    for (const id of ids) {
      const runs = own.filter((r) => r.itemId === id);
      const avg = { total: mean(runs.map((r) => r.total)) };
      for (const c of CRITERIA) avg[c.key] = mean(runs.map((r) => r[c.key]));
      perItem.set(id, avg);
    }
    const name = `${model} ${cfg} (3-run mean)`;
    scorers[name] = { map: perItem, order: ids, source: `bien-the-prompt/${file}`, runs: 3 };
    variantRuns[`${model} ${cfg}`] = { ids, perRun, responseModels: [...new Set(own.map((r) => r.responseModel).filter(Boolean))] };
  }
}

// ---------- người chấm thứ hai (nếu có) ----------
const R2_PATH = join(EXP, 'nguoi-cham-2', 'phieu_cham_mu_da_cham.csv');
let rater2 = null;
if (existsSync(R2_PATH)) {
  const key = readJson(join(EXP, 'nguoi-cham-2', 'khoa_ma_phieu.json'));
  const [header, ...rows] = parseCsv(readFileSync(R2_PATH, 'utf8'));
  const col = Object.fromEntries(CRITERIA.map((c) => [c.key, header.findIndex((h) => h.trim().startsWith(c.key))]));
  rater2 = new Map();
  for (const row of rows) {
    const id = key[row[0].trim()];
    if (!id) throw new Error(`Mã phiếu không hợp lệ: ${row[0]}`);
    const s = {};
    for (const c of CRITERIA) {
      const raw = String(row[col[c.key]] ?? '').trim().replace(',', '.');
      const v = Number(raw);
      if (raw === '' || !Number.isFinite(v) || v < 0 || v > c.max) throw new Error(`Phiếu ${row[0]}: ${c.key} thiếu hoặc ngoài khoảng 0-${c.max}`);
      s[c.key] = v;
    }
    s.total = totalOf(s);
    rater2.set(id, s);
  }
  if (rater2.size !== testset.length) throw new Error(`Người chấm 2 mới có ${rater2.size}/${testset.length} mẫu`);
  // Người chấm 2 cũng được phân tích như một bộ chấm (so với điểm tham chiếu đang chọn)
  scorers['Second rater'] = { map: rater2, order: sortedIds, source: 'nguoi-cham-2/phieu_cham_mu_da_cham.csv', runs: 1 };
}
// Tham chiếu chính của bài là người chấm 1; nguoi2 và trungbinh dùng để kiểm tra độ vững (ghi ra thư mục khác bằng --ra).
const refChoice = argOf('tham-chieu') || 'nguoi1';
if (!['nguoi1', 'nguoi2', 'trungbinh'].includes(refChoice)) throw new Error(`--tham-chieu không hợp lệ: ${refChoice}`);
if (refChoice !== 'nguoi1' && !rater2) throw new Error(`Chưa có điểm người chấm 2 nên không dùng được --tham-chieu ${refChoice}`);
const reference = refChoice === 'trungbinh'
  ? new Map(sortedIds.map((id) => { const a = rater1.get(id); const b = rater2.get(id); const s = {}; for (const c of CRITERIA) s[c.key] = (a[c.key] + b[c.key]) / 2; s.total = totalOf(s); return [id, s]; }))
  : refChoice === 'nguoi2' ? rater2 : rater1;

// ---------- 1. kiểm tra tái lập số liệu khóa luận (luôn so với người chấm 1) ----------
const checks = [];
const expect = (label, got, want) => checks.push({ label, got, want, ok: Math.abs(got - want) < 1e-9 });
{
  const g = analyseScorer(orderGpt, scorers['gpt-4o-mini (E1, P0)'].map, rater1, tierOf);
  const m = analyseScorer(orderGem, scorers['gemini-3.1-flash-lite (E1, P0)'].map, rater1, tierOf);
  const h = analyseScorer(orderGpt, scorers.heuristic.map, rater1, tierOf);
  expect('GPT r', g.overall.r.value, 0.904); expect('GPT rho', g.overall.rho.value, 0.865); expect('GPT MAE', g.overall.mae.value, 12.711);
  expect('GPT QWK', g.overall.qwk.value, 0.74); expect('GPT CI r thấp', g.overall.r.ci[0], 0.836); expect('GPT CI r cao', g.overall.r.ci[1], 0.944);
  expect('GPT bias', r1(g.overall.bias.value), 8.8); expect('GPT MAE hiệu chỉnh LOO', g.calibration.maeLinearLoo, 8.747);
  expect('GPT r nhóm Tốt', g.tiers.tot.r, 0.554); expect('GPT r nhóm TB', g.tiers.trung_binh.r, 0.658); expect('GPT r nhóm Kém', g.tiers.kem.r, 0.221);
  expect('GPT điểm nhóm Tốt', g.tiers.tot.meanScorer, 87.7); expect('GPT điểm nhóm TB', g.tiers.trung_binh.meanScorer, 79.7); expect('GPT điểm nhóm Kém', g.tiers.kem.meanScorer, 13.9);
  expect('Tham chiếu nhóm Tốt', g.tiers.tot.meanRef, 82.9); expect('Tham chiếu nhóm TB', g.tiers.trung_binh.meanRef, 57.7); expect('Tham chiếu nhóm Kém', g.tiers.kem.meanRef, 23.4);
  expect('GPT r Kiến thức', g.criteria.scoreKnowledge.r, 0.901); expect('GPT MAE Kiến thức', g.criteria.scoreKnowledge.mae, 4.022);
  expect('GPT r Thực tế', g.criteria.scorePractical.r, 0.848);
  expect('Gemini r', m.overall.r.value, 0.899); expect('Gemini MAE', m.overall.mae.value, 14.467); expect('Gemini QWK', m.overall.qwk.value, 0.695);
  expect('Gemini CI r thấp', m.overall.r.ci[0], 0.822); expect('Gemini CI r cao', m.overall.r.ci[1], 0.941); expect('Gemini MAE hiệu chỉnh LOO', m.calibration.maeLinearLoo, 8.654);
  expect('Gemini điểm nhóm TB', m.tiers.trung_binh.meanScorer, 81.6);
  expect('Heuristic r', h.overall.r.value, 0.9); expect('Heuristic MAE', h.overall.mae.value, 11.344); expect('Heuristic QWK', h.overall.qwk.value, 0.762);
  expect('Heuristic CI r thấp', h.overall.r.ci[0], 0.827); expect('Heuristic CI r cao', h.overall.r.ci[1], 0.948); expect('Heuristic MAE hiệu chỉnh LOO', h.calibration.maeLinearLoo, 8.014);
  expect('Heuristic r nhóm Kém', h.tiers.kem.r, -0.256);
  const gx = sortedIds.map((id) => scorers['gpt-4o-mini (E1, P0)'].map.get(id).total);
  const mx = sortedIds.map((id) => scorers['gemini-3.1-flash-lite (E1, P0)'].map.get(id).total);
  expect('GPT với Gemini r', r3(pearson(gx, mx)), 0.987); expect('GPT với Gemini MAE', r3(mae(gx, mx)), 3.889);
  // Bảng biến thể: trung bình chỉ số của 3 lần (cách tính của KLTN)
  const thesisVariants = {
    'gpt-4o-mini A': [0.908, 12.363, 0.762, 0.996], 'gpt-4o-mini B': [0.904, 12.2, 0.738, 0.999],
    'gpt-4o-mini C': [0.911, 11.659, 0.724, 0.998], 'gpt-4o-mini D': [0.942, 11.585, 0.826, 0.988],
    'gpt-6.1-sol A': [0.902, 10.941, 0.721, 0.999], 'gpt-6.1-sol C': [0.922, 8.311, 0.813, 0.998], 'gpt-6-astra A': [0.9, 10.467, 0.728, 0.998],
  };
  for (const [name, [wr, wm, wq, wi]] of Object.entries(thesisVariants)) {
    const v = variantRuns[name];
    if (!v) { checks.push({ label: `${name}: thiếu dữ liệu`, got: null, want: wr, ok: false }); continue; }
    const per = v.perRun.map((run) => { const xs = v.ids.map((id) => run.get(id).total); const ys = v.ids.map((id) => run.get(id).referenceTotal); return [pearson(xs, ys), mae(xs, ys), weightedKappaQuadratic(xs, ys)]; });
    expect(`${name} r`, r3(mean(per.map((p) => p[0]))), wr);
    expect(`${name} MAE`, r3(mean(per.map((p) => p[1]))), wm);
    expect(`${name} QWK`, r3(mean(per.map((p) => p[2]))), wq);
    expect(`${name} ICC`, r3(iccAbsoluteAgreement(v.ids.map((id) => v.perRun.map((run) => run.get(id).total)))), wi);
  }
  const d = analyseScorer(sortedIds, scorers['gpt-4o-mini D (3-run mean)'].map, rater1, tierOf);
  const a = analyseScorer(sortedIds, scorers['gpt-4o-mini A (3-run mean)'].map, rater1, tierOf);
  expect('A MAE nhóm TB', a.tiers.trung_binh.mae, 21.2); expect('D MAE nhóm TB', d.tiers.trung_binh.mae, 12.6);
  expect('A điểm nhóm TB', a.tiers.trung_binh.meanScorer, 78.9); expect('D điểm nhóm TB', d.tiers.trung_binh.meanScorer, 70.3);
}
const allOk = checks.every((c) => c.ok);

// ---------- 2. thống kê bộ dữ liệu ----------
const dataset = { n: testset.length, byTier: {}, byType: {}, byPosition: {}, level: [...new Set(testset.map((t) => t.level))] };
for (const t of TIERS) {
  const items = testset.filter((i) => i.quality === t);
  const lens = items.map((i) => words(i.answer));
  const refs = items.map((i) => reference.get(i.id).total);
  dataset.byTier[t] = {
    n: items.length, answerWordsMean: r1(mean(lens)), answerWordsMedian: median(lens), answerWordsMin: Math.min(...lens), answerWordsMax: Math.max(...lens),
    refMean: r1(mean(refs)), refSd: r1(sampleSd(refs)), refMin: Math.min(...refs), refMax: Math.max(...refs),
  };
}
for (const key of ['type', 'position']) {
  const target = key === 'type' ? dataset.byType : dataset.byPosition;
  for (const v of [...new Set(testset.map((i) => i[key]))]) {
    const items = testset.filter((i) => i[key] === v);
    target[v] = { n: items.length, answerWordsMean: r1(mean(items.map((i) => words(i.answer)))) };
  }
}
const allLens = testset.map((i) => words(i.answer));
dataset.answerWordsMean = r1(mean(allLens));
dataset.questionWordsMean = r1(mean(testset.map((i) => words(i.question))));
dataset.note = 'Đếm theo khoảng trắng; với tiếng Việt đây là số âm tiết.';

// ---------- 3. đồng thuận của từng bộ chấm với điểm tham chiếu ----------
const results = {};
for (const [name, s] of Object.entries(scorers)) {
  // E1 giữ thứ tự tệp như KLTN (để CI của r khớp KLTN); các lượt 3 lần dùng thứ tự mã mẫu.
  results[name] = { source: s.source, runs: s.runs, ...analyseScorer(s.order, s.map, reference, tierOf) };
}
// Cách tính của KLTN (Bảng 5.10, 5.11): tính chỉ số cho từng lần chấm rồi lấy trung bình ba lần,
// tương ứng với việc hệ thống triển khai chấm mỗi câu một lần. Bảng VI của bài dùng cách này.
for (const [name, v] of Object.entries(variantRuns)) {
  const per = v.perRun.map((run) => {
    const xs = v.ids.map((id) => run.get(id).total);
    const ys = v.ids.map((id) => reference.get(id).total);
    return { r: pearson(xs, ys), rho: spearman(xs, ys), mae: mae(xs, ys), qwk: weightedKappaQuadratic(xs, ys), bias: meanBias(xs, ys),
      maeLinearLoo: leaveOneOutCalibratedMae(xs, ys), maeIsotonicLoo: looIsotonicMae(xs, ys) };
  });
  results[`${name} (3-run mean)`].perRun = Object.fromEntries(Object.keys(per[0]).map((k) => [k, r3(mean(per.map((p) => p[k])))]));
}

// ---------- 4. độ ổn định khi chấm lặp ----------
const stability = {};
for (const [name, v] of Object.entries(variantRuns)) {
  const matrix = v.ids.map((id) => v.perRun.map((run) => run.get(id).total));
  const sds = matrix.map((row) => sampleSd(row));
  const ranges = matrix.map((row) => Math.max(...row) - Math.min(...row));
  stability[name] = {
    icc21: r3(iccAbsoluteAgreement(matrix)), meanSdAcrossRuns: r3(mean(sds)), itemsChanged: ranges.filter((x) => x > 0).length, maxRange: r1(Math.max(...ranges)),
    responseModels: v.responseModels,
  };
}

// ---------- 5. so sánh theo cặp (cùng bộ mẫu được lấy lại) ----------
const refSorted = sortedIds.map((id) => reference.get(id).total);
const vec = (name) => sortedIds.map((id) => scorers[name].map.get(id).total);
const PAIRS = [
  ['gpt-4o-mini D (3-run mean)', 'gpt-4o-mini A (3-run mean)', 'Phân tích từng tiêu chí + neo + T=0 (D) so với prompt gốc (A)'],
  ['gpt-4o-mini C (3-run mean)', 'gpt-4o-mini B (3-run mean)', 'Thêm 3 ví dụ neo (C) so với T=0 (B)'],
  ['gpt-4o-mini D (3-run mean)', 'gpt-4o-mini C (3-run mean)', 'Thêm phân tích từng tiêu chí (D) so với C'],
  ['gpt-4o-mini E (3-run mean)', 'gpt-4o-mini D (3-run mean)', 'Bọc thẻ answer (E, cấu hình triển khai) so với D'],
  ['gpt-6.1-sol C (3-run mean)', 'gpt-6.1-sol A (3-run mean)', 'Ví dụ neo trên gpt-6.1-sol (C) so với A'],
  ['gpt-4o-mini (E1, P0)', 'gemini-3.1-flash-lite (E1, P0)', 'GPT so với Gemini (lượt gốc)'],
  ['gpt-4o-mini (E1, P0)', 'heuristic', 'GPT so với bộ chấm heuristic'],
  ['qwen2.5-7b-ctx8k A (3-run mean)', 'gpt-4o-mini A (3-run mean)', 'Mô hình mở so với gpt-4o-mini (prompt gốc A)'],
  ['qwen2.5-7b-ctx8k E (3-run mean)', 'gpt-4o-mini E (3-run mean)', 'Mô hình mở so với gpt-4o-mini (cấu hình E)'],
];
const comparisons = [];
for (const [a, b, label] of PAIRS) {
  if (!scorers[a] || !scorers[b]) continue;
  const va = vec(a); const vb = vec(b);
  comparisons.push({
    label, a, b,
    maeDelta: pairedBootstrap(va, vb, refSorted, mae),
    rDelta: pairedBootstrap(va, vb, refSorted, pearson),
    qwkDelta: pairedBootstrap(va, vb, refSorted, weightedKappaQuadratic),
    williams: williams(va, vb, refSorted),
  });
}
// Hiệu chỉnh Holm trong từng họ phép so sánh (ΔMAE, Williams cho Δr, ΔQWK), họ gồm mọi cặp đã tính ở trên
{
  const hMae = holm(comparisons.map((c) => c.maeDelta.pTwoSided));
  const hR = holm(comparisons.map((c) => c.williams.pRaw));
  const hQwk = holm(comparisons.map((c) => c.qwkDelta.pTwoSided));
  comparisons.forEach((c, i) => { c.holm = { family: comparisons.length, maeP: r3(hMae[i]), williamsP: r3(hR[i]), qwkP: r3(hQwk[i]) }; });
}

// ---------- 6. đồng thuận giữa hai người chấm (nếu có) ----------
let interRater = null;
if (rater2) {
  const x2 = sortedIds.map((id) => rater2.get(id).total); const x1 = sortedIds.map((id) => rater1.get(id).total);
  interRater = { overall: withCi(x2, x1), tiers: {}, criteria: {} };
  for (const t of TIERS) {
    const ids = sortedIds.filter((id) => tierOf(id) === t);
    interRater.tiers[t] = {
      n: ids.length, meanRater1: r1(mean(ids.map((id) => rater1.get(id).total))), meanRater2: r1(mean(ids.map((id) => rater2.get(id).total))),
      diff2minus1: r1(meanBias(ids.map((id) => rater2.get(id).total), ids.map((id) => rater1.get(id).total))),
    };
  }
  for (const c of CRITERIA) {
    const a = sortedIds.map((id) => rater2.get(id)[c.key]); const b = sortedIds.map((id) => rater1.get(id)[c.key]);
    interRater.criteria[c.key] = { r: r3(pearson(a, b)), mae: r3(mae(a, b)), qwk4: r3(qwkCats(a.map((v) => levelOf(v, c.cuts)), b.map((v) => levelOf(v, c.cuts)), 4)) };
  }
  interRater.largeDisagreements = sortedIds.filter((id) => Math.abs(rater2.get(id).total - rater1.get(id).total) > 15)
    .map((id) => ({ id, tier: tierOf(id), rater1: rater1.get(id).total, rater2: rater2.get(id).total }));
}

// ---------- 7. năm mẫu GPT lệch nhiều nhất ----------
const topDeviations = sortedIds
  .map((id) => {
    const g = scorers['gpt-4o-mini (E1, P0)'].map.get(id); const ref = reference.get(id);
    return {
      id, tier: tierOf(id), ref: ref.total, gpt: g.total, diff: r1(g.total - ref.total), answerWords: words(testset.find((t) => t.id === id).answer),
      criterionDiff: Object.fromEntries(CRITERIA.map((c) => [c.key, r1(g[c.key] - ref[c.key])])),
    };
  })
  .sort((p, q) => Math.abs(q.diff) - Math.abs(p.diff))
  .slice(0, 5);

// ---------- 8. câu trả lời thật (nếu có) ----------
let realAnswers = null;
const REAL_DIR = join(EXP, 'cau-tra-loi-that');
if (existsSync(join(REAL_DIR, 'cau_tra_loi_that.json'))) {
  const items = readJson(join(REAL_DIR, 'cau_tra_loi_that.json'));
  const key = readJson(join(REAL_DIR, 'khoa_ma_phieu_that.json'));
  const raters = {};
  // Hai người chấm câu trả lời thật (người chấm 2 và người thứ ba), tên tệp trung tính a/b.
  for (const who of ['a', 'b']) {
    const p = join(REAL_DIR, `phieu_cham_that_${who}.csv`);
    if (!existsSync(p)) continue;
    const [header, ...rows] = parseCsv(readFileSync(p, 'utf8'));
    const col = Object.fromEntries(CRITERIA.map((c) => [c.key, header.findIndex((h) => h.trim().startsWith(c.key))]));
    const m = new Map();
    for (const row of rows) {
      const id = key[row[0].trim()];
      if (!id) continue;
      const s = {}; let ok = true;
      for (const c of CRITERIA) {
        const raw = String(row[col[c.key]] ?? '').trim().replace(',', '.');
        const v = Number(raw);
        if (raw === '' || !Number.isFinite(v) || v < 0 || v > c.max) ok = false; else s[c.key] = v;
      }
      if (ok) { s.total = totalOf(s); m.set(id, s); }
    }
    raters[who] = m;
  }
  realAnswers = {
    nAnswers: items.length, nParticipants: new Set(items.map((i) => i.participant)).size,
    nVoice: items.filter((i) => i.mode === 'voice').length, nFallbackLive: items.filter((i) => i.live?.isFallback).length,
    answerWordsMean: r1(mean(items.map((i) => words(i.answer)))), ratersAvailable: Object.keys(raters).map((k) => `${k}: ${raters[k].size}`),
  };
  const ids = items.map((i) => i.id).filter((id) => Object.values(raters).length && Object.values(raters).every((m) => m.has(id)));
  if (ids.length >= 5) {
    const ref = new Map(ids.map((id) => {
      const list = Object.values(raters).map((m) => m.get(id)); const s = {};
      for (const c of CRITERIA) s[c.key] = mean(list.map((v) => v[c.key]));
      s.total = totalOf(s); return [id, s];
    }));
    realAnswers.reference = Object.keys(raters).length === 2 ? 'trung bình hai người chấm' : `chỉ ${Object.keys(raters)[0]}`;
    realAnswers.nRated = ids.length;
    if (raters.a && raters.b) {
      realAnswers.interRater = withCi(ids.map((id) => raters.b.get(id).total), ids.map((id) => raters.a.get(id).total));
    }
    const realScorers = {};
    const live = items.filter((i) => ids.includes(i.id) && i.live && !i.live.isFallback);
    if (live.length >= 5) realScorers['gpt-4o-mini E (chấm trực tiếp, 1 lần)'] = { ids: live.map((i) => i.id), map: new Map(live.map((i) => [i.id, i.live])) };
    for (const model of ['gpt-4o-mini', 'qwen2.5-7b-ctx8k']) {
      const p = join(REAL_DIR, `ketqua_cham_${model}.json`);
      if (!existsSync(p)) continue;
      const rows = readJson(p);
      for (const cfg of [...new Set(rows.map((r) => r.cauHinh))].sort()) {
        const own = rows.filter((r) => r.cauHinh === cfg && ids.includes(r.itemId));
        const okIds = ids.filter((id) => own.filter((r) => r.itemId === id).length === 3);
        if (okIds.length < 5) continue;
        const map = new Map(okIds.map((id) => {
          const runs = own.filter((r) => r.itemId === id); const s = { total: mean(runs.map((r) => r.total)) };
          for (const c of CRITERIA) s[c.key] = mean(runs.map((r) => r[c.key]));
          return [id, s];
        }));
        realScorers[`${model} ${cfg} (3-run mean)`] = { ids: okIds, map };
      }
    }
    realAnswers.scorers = {};
    for (const [name, s] of Object.entries(realScorers)) {
      const xs = s.ids.map((id) => s.map.get(id).total); const ys = s.ids.map((id) => ref.get(id).total);
      const byMode = {};
      for (const mode of ['voice', 'text']) {
        const mids = s.ids.filter((id) => items.find((i) => i.id === id).mode === mode);
        if (mids.length >= 3) byMode[mode] = { n: mids.length, mae: r1(mae(mids.map((id) => s.map.get(id).total), mids.map((id) => ref.get(id).total))), bias: r1(meanBias(mids.map((id) => s.map.get(id).total), mids.map((id) => ref.get(id).total))) };
      }
      realAnswers.scorers[name] = { overall: withCi(xs, ys), byMode, blandAltman: blandAltman(xs, ys) };
    }
    // Hiệu chỉnh khớp trên 45 mẫu (cấu hình E), kiểm trên câu trả lời thật: kiểm chứng độc lập
    const e45 = scorers['gpt-4o-mini E (3-run mean)'];
    const eReal = realScorers['gpt-4o-mini E (3-run mean)'];
    if (e45 && eReal) {
      const fit = linearFit(sortedIds.map((id) => e45.map.get(id).total), refSorted);
      const xs = eReal.ids.map((id) => eReal.map.get(id).total); const ys = eReal.ids.map((id) => ref.get(id).total);
      realAnswers.calibrationTransfer = {
        fitOn: '45 mẫu, gpt-4o-mini E', slope: r3(fit.slope), intercept: r3(fit.intercept),
        maeRaw: r3(mae(xs, ys)), maeCalibrated: r3(mae(xs.map((x) => fit.intercept + fit.slope * x), ys)),
      };
    }
  }
}

// ---------- 9. khảo sát SUS (nếu có) ----------
let sus = null;
const SUS_PATH = argOf('sus') ? resolve(argOf('sus')) : join(HERE, '..', 'thu-du-lieu', 'form2.csv');
if (existsSync(SUS_PATH)) {
  const [header, ...rows] = parseCsv(readFileSync(SUS_PATH, 'utf8'), [',']);
  const likertCols = header.map((_, j) => j).filter((j) => {
    const vals = rows.map((r) => String(r[j] ?? '').trim()).filter(Boolean);
    return vals.length && vals.every((v) => ['1', '2', '3', '4', '5'].includes(v));
  });
  if (likertCols.length >= 10) {
    const susCols = likertCols.slice(0, 10); const bsCols = likertCols.slice(10, 14);
    const people = rows.filter((r) => susCols.every((j) => String(r[j] ?? '').trim()));
    const scores = people.map((r) => susCols.reduce((s, j, k) => s + (k % 2 === 0 ? Number(r[j]) - 1 : 5 - Number(r[j])), 0) * 2.5);
    const n = scores.length; const m = mean(scores); const sd = sampleSd(scores);
    const half = n > 1 ? tCritical(n - 1) * sd / Math.sqrt(n) : 0;
    const band = (s) => (s >= 85 ? 'Excellent' : s >= 70 ? 'Good' : s >= 50 ? 'OK' : 'Poor');
    sus = {
      // CI theo phân phối t, kẹp trong thang điểm SUS 0–100
      file: SUS_PATH, n, mean: r1(m), sd: r1(sd), ci95: [r1(Math.max(0, m - half)), r1(Math.min(100, m + half))], median: r1(median(scores)), min: Math.min(...scores), max: Math.max(...scores),
      bands: Object.fromEntries(['Excellent', 'Good', 'OK', 'Poor'].map((b) => [b, scores.filter((s) => band(s) === b).length])),
      extra: Object.fromEntries(bsCols.map((j, k) => [`BS${k + 1}`, { mean: r1(mean(people.map((r) => Number(r[j])))), sd: r1(sampleSd(people.map((r) => Number(r[j])))) }])),
    };
  } else {
    sus = { file: SUS_PATH, error: `Chỉ tìm thấy ${likertCols.length} cột thang 1-5, cần ít nhất 10` };
  }
}

// ---------- ghi kết quả ----------
mkdirSync(OUT, { recursive: true });
const output = {
  generatedAt: new Date().toISOString(),
  reference: { trungbinh: 'trung bình người chấm 1 và người chấm 2', nguoi2: 'người chấm 2', nguoi1: 'người chấm 1 (tác giả)' }[refChoice],
  settings: { bootstrapResamples: B, seed: SEED, qwkTotalBands: '[0,20],(20,40],(40,60],(60,80],(80,100]', rubricLevelCuts: Object.fromEntries(CRITERIA.map((c) => [c.key, c.cuts])) },
  reproductionChecks: { allOk, checks },
  dataset, results, stability, comparisons, interRater, topDeviations, variantCost, realAnswers, sus,
};
writeFileSync(join(OUT, 'so_lieu_bai_bao.json'), JSON.stringify(output, null, 2), 'utf8');

const md = [];
const fmtCi = (o) => `${o.value} [${o.ci[0]}; ${o.ci[1]}]`;
md.push('# KẾT QUẢ PHÂN TÍCH CHO BÀI BÁO (sinh tự động, không sửa tay)');
md.push('');
md.push(`- Sinh lúc ${output.generatedAt}. Điểm tham chiếu: **${output.reference}**.`);
md.push(`- Khoảng tin cậy 95%: bootstrap phân vị ${B} lần, seed ${SEED} (như KLTN). Lượt gốc giữ thứ tự tệp như KLTN; các lượt 3 lần dùng điểm trung bình 3 lần của mỗi mẫu.`);
md.push('');
md.push(`## 1. Kiểm tra tái lập số liệu KLTN: ${allOk ? 'TẤT CẢ KHỚP' : 'CÓ CHỖ KHÔNG KHỚP — KHÔNG DÙNG SỐ MỚI TRƯỚC KHI KIỂM TRA'}`);
md.push('');
md.push('| Chỉ số | Tính lại | KLTN | Khớp |');
md.push('|---|---|---|---|');
for (const c of checks) md.push(`| ${c.label} | ${c.got} | ${c.want} | ${c.ok ? '✓' : '✗'} |`);
md.push('');
md.push('## 2. Bộ dữ liệu 45 mẫu');
md.push('');
md.push('| Nhóm | n | Số âm tiết TB (trung vị; min–max) | Điểm tham chiếu TB ± SD |');
md.push('|---|---|---|---|');
for (const t of TIERS) { const d = dataset.byTier[t]; md.push(`| ${TIER_EN[t]} | ${d.n} | ${d.answerWordsMean} (${d.answerWordsMedian}; ${d.answerWordsMin}–${d.answerWordsMax}) | ${d.refMean} ± ${d.refSd} |`); }
md.push('');
md.push('## 3. Đồng thuận với điểm tham chiếu (toàn bộ 45 mẫu)');
md.push('');
md.push('| Bộ chấm | r [CI] | ρ [CI] | MAE [CI] | QWK [CI] | Độ lệch [CI] | ICC(A,1) [CI] |');
md.push('|---|---|---|---|---|---|---|');
for (const [name, r] of Object.entries(results)) {
  const o = r.overall;
  md.push(`| ${name} | ${fmtCi(o.r)} | ${fmtCi(o.rho)} | ${fmtCi(o.mae)} | ${fmtCi(o.qwk)} | ${fmtCi(o.bias)} | ${fmtCi(o.icc)} |`);
}
md.push('');
md.push('## 4. Theo nhóm chất lượng: điểm TB, độ lệch, MAE, r trong nhóm [CI]');
md.push('');
md.push('| Bộ chấm | Good: TB / lệch / MAE / r | Average: TB / lệch / MAE / r | Poor: TB / lệch / MAE / r |');
md.push('|---|---|---|---|');
for (const [name, r] of Object.entries(results)) {
  md.push(`| ${name} | ${TIERS.map((t) => { const x = r.tiers[t]; return `${x.meanScorer} / ${x.bias} / ${x.mae} / ${x.r} [${x.rCi[0]}; ${x.rCi[1]}]`; }).join(' | ')} |`);
}
md.push(`| Tham chiếu | ${TIERS.map((t) => results['gpt-4o-mini (E1, P0)'].tiers[t].meanRef).join(' | ')} |`);
md.push('');
md.push('## 5. Theo tiêu chí: r / MAE / độ lệch / QWK trên 4 mức rubric, và độ lệch theo nhóm (Good, Average, Poor)');
md.push('');
md.push(`| Bộ chấm | ${CRITERIA.map((c) => c.label).join(' | ')} |`);
md.push(`|---|${CRITERIA.map(() => '---').join('|')}|`);
for (const [name, r] of Object.entries(results)) {
  md.push(`| ${name} | ${CRITERIA.map((c) => { const x = r.criteria[c.key]; return `${x.r} / ${x.mae} / ${x.bias} / ${x.qwk4}; lệch ${TIERS.map((t) => x.biasByTier[t]).join(', ')}`; }).join(' | ')} |`);
}
md.push('');
md.push('## 6. Bland–Altman và hiệu chỉnh sau chấm (MAE: gốc → tuyến tính LOO → đẳng trương LOO)');
md.push('');
md.push('| Bộ chấm | Độ lệch TB | Giới hạn đồng thuận 95% | Hệ số góc hiệu theo trung bình | MAE gốc → tuyến tính → đẳng trương |');
md.push('|---|---|---|---|---|');
for (const [name, r] of Object.entries(results)) {
  const ba = r.blandAltman; const c = r.calibration;
  md.push(`| ${name} | ${ba.meanDiff} | [${ba.loa[0]}; ${ba.loa[1]}] | ${ba.slopeDiffOnMean} | ${c.maeRaw} → ${c.maeLinearLoo} → ${c.maeIsotonicLoo} |`);
}
md.push('');
md.push('## 7. Độ ổn định khi chấm lặp 3 lần');
md.push('');
md.push('| Lượt | ICC(2,1) | SD giữa các lần (TB) | Số mẫu đổi điểm | Biên độ lớn nhất | Mã mô hình do API trả về |');
md.push('|---|---|---|---|---|---|');
for (const [name, s] of Object.entries(stability)) md.push(`| ${name} | ${s.icc21} | ${s.meanSdAcrossRuns} | ${s.itemsChanged}/45 | ${s.maxRange} | ${s.responseModels.join(', ') || '(không lưu)'} |`);
md.push('');
md.push('## 8. So sánh theo cặp (bootstrap theo cặp; Williams cho hai hệ số tương quan phụ thuộc)');
md.push('');
md.push(`p hiệu chỉnh Holm tính trong từng họ gồm ${comparisons.length} phép so sánh của bảng này (ΔMAE, Williams, ΔQWK); họ thay đổi khi có thêm cấu hình E hoặc mô hình mở.`);
md.push('');
md.push('| So sánh | ΔMAE [CI] (p) | Δr [CI] (p) | ΔQWK [CI] (p) | Williams t (df), p | p Holm (ΔMAE / Williams / ΔQWK) |');
md.push('|---|---|---|---|---|---|');
for (const c of comparisons) {
  const f = (d) => `${d.delta} [${d.ci[0]}; ${d.ci[1]}] (${d.pTwoSided})`;
  md.push(`| ${c.label} | ${f(c.maeDelta)} | ${f(c.rDelta)} | ${f(c.qwkDelta)} | ${c.williams.t} (${c.williams.df}), ${c.williams.p} | ${c.holm.maeP} / ${c.holm.williamsP} / ${c.holm.qwkP} |`);
}
md.push('');
md.push('## 9. Năm mẫu GPT (lượt gốc) lệch nhiều nhất');
md.push('');
md.push('| Mẫu | Nhóm | Tham chiếu | GPT | Chênh | Số âm tiết | Chênh theo tiêu chí (K, L, C, Cf, P) |');
md.push('|---|---|---|---|---|---|---|');
for (const d of topDeviations) md.push(`| ${d.id} | ${TIER_EN[d.tier]} | ${d.ref} | ${d.gpt} | ${d.diff} | ${d.answerWords} | ${CRITERIA.map((c) => d.criterionDiff[c.key]).join(', ')} |`);
md.push('');
md.push('## 10. Đồng thuận giữa hai người chấm');
md.push('');
if (interRater) {
  const o = interRater.overall;
  md.push(`- Người chấm 2 so với người chấm 1: r ${fmtCi(o.r)}, MAE ${fmtCi(o.mae)}, QWK ${fmtCi(o.qwk)}, ICC(A,1) ${fmtCi(o.icc)}, độ lệch (2 − 1) ${fmtCi(o.bias)}.`);
  md.push(`- Theo nhóm (TB người 1 / TB người 2 / chênh 2 − 1): ${TIERS.map((t) => `${TIER_EN[t]} ${interRater.tiers[t].meanRater1} / ${interRater.tiers[t].meanRater2} / ${interRater.tiers[t].diff2minus1}`).join('; ')}.`);
  md.push(`- QWK 4 mức theo tiêu chí: ${CRITERIA.map((c) => `${c.label} ${interRater.criteria[c.key].qwk4}`).join(', ')}.`);
  md.push(`- Mẫu lệch trên 15 điểm: ${interRater.largeDisagreements.map((d) => `${d.id} (${d.rater1} vs ${d.rater2})`).join(', ') || 'không có'}.`);
} else {
  md.push('- Chưa có `nguoi-cham-2/phieu_cham_mu_da_cham.csv`.');
}
md.push('');
md.push('## 11. Câu trả lời thật');
md.push('');
md.push(realAnswers ? '```json\n' + JSON.stringify(realAnswers, null, 2) + '\n```' : '- Chưa có dữ liệu câu trả lời thật.');
md.push('');
md.push('## 12. Khảo sát SUS');
md.push('');
md.push(sus ? '```json\n' + JSON.stringify(sus, null, 2) + '\n```' : '- Chưa có tệp CSV của Form 2.');
md.push('');
writeFileSync(join(OUT, 'KET_QUA_PHAN_TICH.md'), md.join('\n'), 'utf8');

console.log(`Kiểm tra tái lập: ${checks.filter((c) => c.ok).length}/${checks.length} khớp${allOk ? '' : ' — CÓ CHỖ KHÔNG KHỚP'}`);
for (const c of checks.filter((x) => !x.ok)) console.log(`  ✗ ${c.label}: tính lại ${c.got}, KLTN ${c.want}`);
console.log(`Điểm tham chiếu: ${output.reference}`);
console.log(`Đã ghi ${join(OUT, 'so_lieu_bai_bao.json')}`);
console.log(`Đã ghi ${join(OUT, 'KET_QUA_PHAN_TICH.md')}`);
