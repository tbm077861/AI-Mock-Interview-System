import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { CRITERIA } from '../src/ai/constants.js';

const DIR = dirname(fileURLToPath(import.meta.url));
const INPUT_PATH = join(DIR, 'ketqua_cham.json');
const MD_PATH = join(DIR, 'KETQUA_THUCNGHIEM.md');
const CSV_PATH = join(DIR, 'ketqua_thucnghiem.csv');

function pearson(xs, ys) {
  const n = xs.length;
  const mx = xs.reduce((s, v) => s + v, 0) / n;
  const my = ys.reduce((s, v) => s + v, 0) / n;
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

function mae(xs, ys) {
  return xs.reduce((s, v, i) => s + Math.abs(v - ys[i]), 0) / xs.length;
}

function toBand(total) {
  if (total <= 20) return 0;
  if (total <= 40) return 1;
  if (total <= 60) return 2;
  if (total <= 80) return 3;
  return 4;
}

function weightedKappaQuadratic(xs, ys) {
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

function r2(v) {
  return Math.round(v * 1000) / 1000;
}

function comparePair(results, keyA, keyB) {
  const totalsA = results.map((r) => r[keyA].total);
  const totalsB = results.map((r) => r[keyB].total);
  const perCriterion = {};
  for (const c of CRITERIA) {
    const xs = results.map((r) => r[keyA][c.key]);
    const ys = results.map((r) => r[keyB][c.key]);
    perCriterion[c.key] = { r: r2(pearson(xs, ys)), mae: r2(mae(xs, ys)) };
  }
  return {
    rTotal: r2(pearson(totalsA, totalsB)),
    maeTotal: r2(mae(totalsA, totalsB)),
    kappa: r2(weightedKappaQuadratic(totalsA, totalsB)),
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
  if (k >= 0.81) return 'đồng thuận gần như hoàn hảo';
  if (k >= 0.61) return 'đồng thuận đáng kể';
  if (k >= 0.41) return 'đồng thuận trung bình';
  if (k >= 0.21) return 'đồng thuận thấp';
  return 'đồng thuận rất thấp';
}

function pairTable(name, stats) {
  const lines = [];
  lines.push(`### ${name}`);
  lines.push('');
  lines.push('| Chỉ số | Giá trị | Nhận định |');
  lines.push('|---|---|---|');
  lines.push(`| Pearson r (tổng điểm) | ${stats.rTotal} | ${interpretR(stats.rTotal)} |`);
  lines.push(`| MAE (tổng điểm) | ${stats.maeTotal} | sai lệch trung bình ${stats.maeTotal} điểm trên thang 100 |`);
  lines.push(`| Cohen's Weighted Kappa (quadratic, 5 băng điểm) | ${stats.kappa} | ${interpretKappa(stats.kappa)} |`);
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

function avgBy(results, source, filterFn) {
  const subset = results.filter(filterFn);
  if (!subset.length) return 0;
  return r2(subset.reduce((s, r) => s + r[source].total, 0) / subset.length);
}

function run() {
  const results = JSON.parse(readFileSync(INPUT_PATH, 'utf8'));
  const n = results.length;

  const geminiVsRef = comparePair(results, 'gemini', 'reference');
  const mockVsRef = comparePair(results, 'mock', 'reference');
  const geminiVsMock = comparePair(results, 'gemini', 'mock');

  const qualities = ['tot', 'trung_binh', 'kem'];
  const qualityLabels = { tot: 'Tốt', trung_binh: 'Trung bình', kem: 'Kém' };

  const md = [];
  md.push('# KẾT QUẢ THỰC NGHIỆM ĐỘ ĐỒNG THUẬN NGƯỜI – AI');
  md.push('');
  md.push(`- Số mẫu: ${n} cặp câu hỏi – câu trả lời (3 vị trí × 3 loại phỏng vấn × 5 mẫu).`);
  md.push('- Điểm tham chiếu (reference): chấm tay theo rubric 5 tiêu chí nhiều mức điểm.');
  md.push('- Hai bộ chấm tự động: mock (heuristic) và Gemini (mô hình ' + (process.env.AI_MODEL || 'gemini-3.1-flash-lite') + ').');
  md.push('- Băng điểm rời rạc hóa cho Kappa: 0–20, 21–40, 41–60, 61–80, 81–100.');
  md.push('');
  md.push('## 1. Bảng so sánh tổng hợp');
  md.push('');
  md.push('| Cặp so sánh | Pearson r (tổng) | MAE (tổng) | Weighted Kappa |');
  md.push('|---|---|---|---|');
  md.push(`| Gemini vs Tham chiếu | ${geminiVsRef.rTotal} | ${geminiVsRef.maeTotal} | ${geminiVsRef.kappa} |`);
  md.push(`| Mock vs Tham chiếu | ${mockVsRef.rTotal} | ${mockVsRef.maeTotal} | ${mockVsRef.kappa} |`);
  md.push(`| Gemini vs Mock | ${geminiVsMock.rTotal} | ${geminiVsMock.maeTotal} | ${geminiVsMock.kappa} |`);
  md.push('');
  md.push('## 2. Chi tiết từng cặp so sánh');
  md.push('');
  md.push(pairTable('Gemini vs Tham chiếu (chấm tay)', geminiVsRef));
  md.push(pairTable('Mock vs Tham chiếu (chấm tay)', mockVsRef));
  md.push(pairTable('Gemini vs Mock', geminiVsMock));
  md.push('## 3. Điểm trung bình theo nhóm chất lượng');
  md.push('');
  md.push('| Nhóm chất lượng | Tham chiếu | Gemini | Mock |');
  md.push('|---|---|---|---|');
  for (const q of qualities) {
    const f = (r) => r.quality === q;
    md.push(`| ${qualityLabels[q]} | ${avgBy(results, 'reference', f)} | ${avgBy(results, 'gemini', f)} | ${avgBy(results, 'mock', f)} |`);
  }
  md.push('');
  md.push('## 4. Nhận định');
  md.push('');
  md.push(`- Gemini vs tham chiếu đạt r = ${geminiVsRef.rTotal} (${interpretR(geminiVsRef.rTotal)}), MAE = ${geminiVsRef.maeTotal} điểm, Kappa = ${geminiVsRef.kappa} (${interpretKappa(geminiVsRef.kappa)}). Ngưỡng r >= 0.7 được coi là tương quan mạnh.`);
  md.push(`- Mock vs tham chiếu đạt r = ${mockVsRef.rTotal} (${interpretR(mockVsRef.rTotal)}), MAE = ${mockVsRef.maeTotal} điểm, Kappa = ${mockVsRef.kappa} (${interpretKappa(mockVsRef.kappa)}).`);
  if (geminiVsRef.rTotal > mockVsRef.rTotal && geminiVsRef.maeTotal < mockVsRef.maeTotal) {
    md.push('- Bộ chấm Gemini bám sát điểm chấm tay hơn bộ chấm heuristic ở cả tương quan lẫn sai số tuyệt đối, củng cố việc chọn Gemini làm bộ chấm chính của hệ thống.');
  } else if (geminiVsRef.rTotal > mockVsRef.rTotal) {
    md.push('- Bộ chấm Gemini có tương quan với điểm chấm tay cao hơn bộ chấm heuristic.');
  } else {
    md.push('- Hai bộ chấm cho mức tương quan với điểm chấm tay khá gần nhau, cần thêm mẫu để phân định rõ hơn.');
  }
  md.push('- Bảng điểm trung bình theo nhóm chất lượng cho thấy khả năng phân tầng tốt/trung bình/kém của từng bộ chấm.');
  md.push('- Hạn chế: cỡ mẫu 45, một người chấm tham chiếu duy nhất, câu trả lời soạn sẵn dạng văn bản nên chưa phản ánh các yếu tố ngôn ngữ nói.');
  md.push('');

  writeFileSync(MD_PATH, md.join('\n'), 'utf8');

  const csvRows = [];
  const criteriaCols = CRITERIA.map((c) => c.key);
  const header = ['itemId', 'position', 'type', 'quality'];
  for (const src of ['reference', 'gemini', 'mock']) {
    for (const k of [...criteriaCols, 'total']) header.push(`${src}_${k}`);
  }
  csvRows.push(header.join(','));
  for (const r of results) {
    const row = [r.itemId, r.position, r.type, r.quality];
    for (const src of ['reference', 'gemini', 'mock']) {
      for (const k of [...criteriaCols, 'total']) row.push(r[src][k]);
    }
    csvRows.push(row.join(','));
  }
  writeFileSync(CSV_PATH, '\ufeff' + csvRows.join('\n'), 'utf8');

  console.log(`Đã ghi ${MD_PATH}`);
  console.log(`Đã ghi ${CSV_PATH}`);
  console.log('\nTóm tắt:');
  console.log(`Gemini vs Ref : r=${geminiVsRef.rTotal} MAE=${geminiVsRef.maeTotal} kappa=${geminiVsRef.kappa}`);
  console.log(`Mock   vs Ref : r=${mockVsRef.rTotal} MAE=${mockVsRef.maeTotal} kappa=${mockVsRef.kappa}`);
  console.log(`Gemini vs Mock: r=${geminiVsMock.rTotal} MAE=${geminiVsMock.maeTotal} kappa=${geminiVsMock.kappa}`);
}

run();
