import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { CRITERIA } from '../src/ai/constants.js';
import { readArgs, resolveRun, RUNS, EXPERIMENTS_DIR, TESTSET_PATH } from './thamso.mjs';
import {
  mean, pearson, spearman, mae, meanBias, weightedKappaQuadratic, r3, r1,
  bootstrapInterval, leaveOneOutCalibratedMae,
} from './thongke.mjs';

const QUALITIES = ['tot', 'trung_binh', 'kem'];
const QUALITY_LABELS = { tot: 'Tốt', trung_binh: 'Trung bình', kem: 'Kém' };
const BAND_LABELS = '[0;20], (20;40], (40;60], (60;80], (80;100]';

function comparePair(results, keyA, keyB) {
  const totalsA = results.map((r) => r[keyA].total);
  const totalsB = results.map((r) => r[keyB].total);
  const perCriterion = {};
  for (const c of CRITERIA) {
    const xs = results.map((r) => r[keyA][c.key]);
    const ys = results.map((r) => r[keyB][c.key]);
    perCriterion[c.key] = { r: r3(pearson(xs, ys)), mae: r3(mae(xs, ys)) };
  }
  return {
    rTotal: r3(pearson(totalsA, totalsB)),
    rhoTotal: r3(spearman(totalsA, totalsB)),
    maeTotal: r3(mae(totalsA, totalsB)),
    kappa: r3(weightedKappaQuadratic(totalsA, totalsB)),
    perCriterion,
  };
}

function interpretR(r) {
  const a = Math.abs(r);
  if (a >= 0.9) return 'tương quan rất mạnh';
  if (a >= 0.7) return 'tương quan mạnh';
  if (a >= 0.5) return 'tương quan trung bình';
  if (a >= 0.3) return 'tương quan yếu';
  return 'gần như không tương quan';
}

function interpretKappa(k) {
  if (k > 0.8) return 'đồng thuận gần như hoàn hảo';
  if (k > 0.6) return 'đồng thuận đáng kể';
  if (k > 0.4) return 'đồng thuận trung bình';
  if (k > 0.2) return 'đồng thuận thấp';
  return 'đồng thuận rất thấp';
}

function pairTable(name, stats) {
  const lines = [];
  lines.push(`### ${name}`);
  lines.push('');
  lines.push('| Chỉ số | Giá trị | Nhận định |');
  lines.push('|---|---|---|');
  lines.push(`| Pearson r (tổng điểm) | ${stats.rTotal} | ${interpretR(stats.rTotal)} |`);
  lines.push(`| Spearman ρ (tổng điểm) | ${stats.rhoTotal} | ${interpretR(stats.rhoTotal)} |`);
  lines.push(`| MAE (tổng điểm) | ${stats.maeTotal} | sai lệch trung bình ${stats.maeTotal} điểm trên thang 100 |`);
  lines.push(`| QWK (Cohen's κ trọng số bậc hai, 5 băng điểm) | ${stats.kappa} | ${interpretKappa(stats.kappa)} |`);
  lines.push('');
  lines.push('| Tiêu chí | Pearson r | MAE |');
  lines.push('|---|---|---|');
  for (const c of CRITERIA) {
    const s = stats.perCriterion[c.key];
    lines.push(`| ${c.label} (${c.key}, tối đa ${c.max}) | ${s.r} | ${s.mae} |`);
  }
  lines.push('');
  return lines.join('\n');
}

function extendedStats(results, key) {
  const xs = results.map((r) => r[key].total);
  const ys = results.map((r) => r.reference.total);
  const ci = bootstrapInterval(xs, ys, pearson);
  const withinGroup = {};
  for (const q of QUALITIES) {
    const subset = results.filter((r) => r.quality === q);
    withinGroup[q] = {
      n: subset.length,
      r: r3(pearson(subset.map((r) => r[key].total), subset.map((r) => r.reference.total))),
      bias: r1(meanBias(subset.map((r) => r[key].total), subset.map((r) => r.reference.total))),
    };
  }
  return {
    r: r3(pearson(xs, ys)),
    ciLow: r3(ci.low),
    ciHigh: r3(ci.high),
    bias: r1(meanBias(xs, ys)),
    mae: r3(mae(xs, ys)),
    maeCalibrated: r3(leaveOneOutCalibratedMae(xs, ys)),
    withinGroup,
  };
}

function extendedSection(label, llm, mock) {
  const lines = [];
  lines.push('## 6. Khoảng tin cậy bootstrap, tương quan trong từng nhóm và hiệu chỉnh tuyến tính');
  lines.push('');
  lines.push('- Khoảng tin cậy 95% của Pearson r: bootstrap phân vị, 2000 lần lấy mẫu lại có hoàn lại, hạt giống 20261010.');
  lines.push('- MAE sau hiệu chỉnh: hồi quy tuyến tính điểm tham chiếu theo điểm bộ chấm, đánh giá bằng kiểm định chéo leave-one-out.');
  lines.push('');
  lines.push(`| Chỉ số | ${label} | Mock |`);
  lines.push('|---|---|---|');
  lines.push(`| Pearson r (45 mẫu) | ${llm.r} | ${mock.r} |`);
  lines.push(`| Khoảng tin cậy 95% của r | [${llm.ciLow}; ${llm.ciHigh}] | [${mock.ciLow}; ${mock.ciHigh}] |`);
  for (const q of QUALITIES) {
    lines.push(`| r trong nhóm ${QUALITY_LABELS[q]} (${llm.withinGroup[q].n} mẫu) | ${llm.withinGroup[q].r} | ${mock.withinGroup[q].r} |`);
  }
  for (const q of QUALITIES) {
    lines.push(`| Độ lệch trung bình nhóm ${QUALITY_LABELS[q]} | ${llm.withinGroup[q].bias} | ${mock.withinGroup[q].bias} |`);
  }
  lines.push(`| Độ lệch trung bình so với tham chiếu | ${llm.bias} | ${mock.bias} |`);
  lines.push(`| MAE gốc | ${llm.mae} | ${mock.mae} |`);
  lines.push(`| MAE sau hiệu chỉnh tuyến tính (leave-one-out) | ${llm.maeCalibrated} | ${mock.maeCalibrated} |`);
  lines.push('');
  return lines.join('\n');
}

function avgBy(results, source, filterFn = () => true) {
  const subset = results.filter(filterFn);
  if (!subset.length) return 0;
  return r1(mean(subset.map((r) => r[source].total)));
}

function largestDeviations(results, key, limit = 5) {
  return [...results]
    .map((r) => ({ ...r, diff: r1(r[key].total - r.reference.total) }))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
    .slice(0, limit);
}

function latencySummary(results) {
  const values = results.map((r) => r.latencyMs).filter((v) => Number.isFinite(v));
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return {
    n: values.length,
    mean: Math.round(mean(values)),
    median: sorted[Math.floor(sorted.length / 2)],
    max: sorted[sorted.length - 1],
  };
}

function analyzeRun(run) {
  const results = JSON.parse(readFileSync(run.resultPath, 'utf8'));
  const testset = JSON.parse(readFileSync(TESTSET_PATH, 'utf8'));
  const questionById = new Map(testset.map((item) => [item.id, item]));
  const n = results.length;
  const key = run.key;
  const label = run.label;

  const llmVsRef = comparePair(results, key, 'reference');
  const mockVsRef = comparePair(results, 'mock', 'reference');
  const llmVsMock = comparePair(results, key, 'mock');
  const latency = latencySummary(results);

  const md = [];
  md.push(`# KẾT QUẢ THỰC NGHIỆM ĐỘ ĐỒNG THUẬN NGƯỜI – AI (lượt ${run.name})`);
  md.push('');
  const distinct = (field) => [...new Set(testset.map((item) => item[field]))];
  md.push(`- Số mẫu: ${n} cặp câu hỏi – câu trả lời; vị trí: ${distinct('position').join(', ')}; loại: ${distinct('type').join(', ')}; cấp độ: ${distinct('level').join(', ')}.`);
  md.push('- Điểm tham chiếu: chấm tay theo rubric 5 tiêu chí, một người chấm.');
  md.push(`- Bộ chấm tự động: mock (heuristic, tất định) và ${label} (mô hình ${run.model}, chạy ngày ${run.date}, temperature 0,7).`);
  md.push(`- Băng điểm rời rạc hóa cho QWK: ${BAND_LABELS}.`);
  md.push('- Thang diễn giải κ theo Landis và Koch (1977).');
  md.push('');
  md.push('## 1. Bảng so sánh tổng hợp');
  md.push('');
  md.push('| Cặp so sánh | Pearson r | Spearman ρ | MAE | QWK |');
  md.push('|---|---|---|---|---|');
  md.push(`| ${label} vs Tham chiếu | ${llmVsRef.rTotal} | ${llmVsRef.rhoTotal} | ${llmVsRef.maeTotal} | ${llmVsRef.kappa} |`);
  md.push(`| Mock vs Tham chiếu | ${mockVsRef.rTotal} | ${mockVsRef.rhoTotal} | ${mockVsRef.maeTotal} | ${mockVsRef.kappa} |`);
  md.push(`| ${label} vs Mock | ${llmVsMock.rTotal} | ${llmVsMock.rhoTotal} | ${llmVsMock.maeTotal} | ${llmVsMock.kappa} |`);
  md.push('');
  md.push('## 2. Chi tiết từng cặp so sánh');
  md.push('');
  md.push(pairTable(`${label} vs Tham chiếu`, llmVsRef));
  md.push(pairTable('Mock vs Tham chiếu', mockVsRef));
  md.push(pairTable(`${label} vs Mock`, llmVsMock));
  md.push('## 3. Điểm trung bình theo nhóm chất lượng');
  md.push('');
  md.push(`| Nhóm chất lượng | Số mẫu | Tham chiếu | ${label} | Mock |`);
  md.push('|---|---|---|---|---|');
  for (const q of QUALITIES) {
    const f = (r) => r.quality === q;
    md.push(`| ${QUALITY_LABELS[q]} | ${results.filter(f).length} | ${avgBy(results, 'reference', f)} | ${avgBy(results, key, f)} | ${avgBy(results, 'mock', f)} |`);
  }
  md.push(`| Toàn bộ | ${n} | ${avgBy(results, 'reference')} | ${avgBy(results, key)} | ${avgBy(results, 'mock')} |`);
  md.push('');
  md.push(`## 4. Năm mẫu ${label} lệch nhiều nhất so với tham chiếu`);
  md.push('');
  md.push(`| Mẫu | Nhóm | Tham chiếu | ${label} | Chênh lệch | Câu hỏi |`);
  md.push('|---|---|---|---|---|---|');
  for (const r of largestDeviations(results, key)) {
    const question = questionById.get(r.itemId)?.question || '';
    md.push(`| ${r.itemId} | ${QUALITY_LABELS[r.quality]} | ${r.reference.total} | ${r[key].total} | ${r.diff > 0 ? '+' : ''}${r.diff} | ${question} |`);
  }
  md.push('');
  if (latency) {
    md.push('## 5. Độ trễ mỗi lời gọi chấm điểm');
    md.push('');
    md.push(`- ${latency.n} lời gọi: trung bình ${latency.mean} ms, trung vị ${latency.median} ms, lớn nhất ${latency.max} ms.`);
    md.push('');
  }

  const extended = { llm: extendedStats(results, key), mock: extendedStats(results, 'mock') };
  md.push(extendedSection(label, extended.llm, extended.mock));

  writeFileSync(run.reportPath, md.join('\n'), 'utf8');
  writeFileSync(join(run.dir, 'phan_tich_bo_sung.json'), JSON.stringify(extended, null, 2), 'utf8');

  const criteriaCols = CRITERIA.map((c) => c.key);
  const sources = ['reference', key, 'mock'];
  const header = ['itemId', 'position', 'type', 'quality'];
  for (const src of sources) for (const k of [...criteriaCols, 'total']) header.push(`${src}_${k}`);
  const csvRows = [header.join(',')];
  for (const r of results) {
    const row = [r.itemId, r.position, r.type, r.quality];
    for (const src of sources) for (const k of [...criteriaCols, 'total']) row.push(r[src][k]);
    csvRows.push(row.join(','));
  }
  writeFileSync(run.csvPath, '﻿' + csvRows.join('\n'), 'utf8');

  console.log(`Đã ghi ${run.reportPath}`);
  console.log(`Đã ghi ${run.csvPath}`);
  return { run, results, llmVsRef, mockVsRef, llmVsMock, extended };
}

function writeCombinedReport(analyses) {
  const md = [];
  md.push('# SO SÁNH CÁC BỘ CHẤM TRÊN CÙNG 45 MẪU');
  md.push('');
  md.push(`| Bộ chấm | Lượt chạy | Pearson r | Spearman ρ | MAE | QWK | Điểm TB (tham chiếu ${avgBy(analyses[0].results, 'reference')}) |`);
  md.push('|---|---|---|---|---|---|---|');
  for (const a of analyses) {
    md.push(`| ${a.run.label} (${a.run.model}) | ${a.run.date} | ${a.llmVsRef.rTotal} | ${a.llmVsRef.rhoTotal} | ${a.llmVsRef.maeTotal} | ${a.llmVsRef.kappa} | ${avgBy(a.results, a.run.key)} |`);
  }
  const mockRef = analyses[0].mockVsRef;
  md.push(`| Mock (heuristic) | chấm lại offline | ${mockRef.rTotal} | ${mockRef.rhoTotal} | ${mockRef.maeTotal} | ${mockRef.kappa} | ${avgBy(analyses[0].results, 'mock')} |`);
  md.push('');
  md.push('Ghi chú: mock là heuristic tất định nên cho cùng một điểm ở mọi lượt chạy.');
  md.push('');
  const between = {};
  if (analyses.length === 2) {
    const [a, b] = analyses;
    const byId = new Map(b.results.map((r) => [r.itemId, r]));
    const xs = a.results.map((r) => r[a.run.key].total);
    const ys = a.results.map((r) => byId.get(r.itemId)[b.run.key].total);
    between.r = r3(pearson(xs, ys));
    between.mae = r3(mae(xs, ys));
    md.push(`Tương quan giữa điểm ${a.run.label} và ${b.run.label} trên cùng 45 mẫu: r = ${between.r}, MAE = ${between.mae}.`);
    md.push('');
  }
  writeFileSync(join(EXPERIMENTS_DIR, 'so_sanh_bo_cham.json'), JSON.stringify({
    between,
    runs: Object.fromEntries(analyses.map((a) => [a.run.name, { tong: a.llmVsRef, boSung: a.extended.llm }])),
    mock: { tong: mockRef, boSung: analyses[0].extended.mock },
  }, null, 2), 'utf8');
  const path = join(EXPERIMENTS_DIR, 'SO_SANH_BO_CHAM.md');
  writeFileSync(path, md.join('\n'), 'utf8');
  console.log(`Đã ghi ${path}`);
  console.log('\n' + md.join('\n'));
}

const args = readArgs();
const runNames = args.luot ? [args.luot] : Object.keys(RUNS);
const analyses = runNames.map((name) => analyzeRun(resolveRun(name)));
if (analyses.length > 1) writeCombinedReport(analyses);
