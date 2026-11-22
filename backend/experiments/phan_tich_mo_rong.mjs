import { readFileSync, writeFileSync, existsSync, readdirSync } from 'fs';
import { join } from 'path';
import { EXPERIMENTS_DIR, GIA_USD_MOI_TRIEU_TOKEN } from './thamso.mjs';
import { mean, pearson, spearman, mae, meanBias, weightedKappaQuadratic, r3, r1 } from './thongke.mjs';

const OUT_DIR = join(EXPERIMENTS_DIR, 'mo-rong');
const REPORT_PATH = join(OUT_DIR, 'KETQUA_MO_RONG.md');
const SUMMARY_PATH = join(OUT_DIR, 'tong_hop.json');
const REFERENCE_RUN = 'gpt-6.1-sol_A';
const TIER_ORDER = { kem: 0, trung_binh: 1, tot: 2 };
const TIER_LABELS = [['tot', 'Tốt'], ['trung_binh', 'Trung bình'], ['kem', 'Kém']];

const runs = {};
for (const file of readdirSync(OUT_DIR)) {
  const match = file.match(/^ketqua_(.+)_([A-D])\.json$/);
  if (match) runs[`${match[1]}_${match[2]}`] = JSON.parse(readFileSync(join(OUT_DIR, file), 'utf8'));
}
if (!Object.keys(runs).length) {
  console.error('Chưa có kết quả chấm bộ mở rộng.');
  process.exit(1);
}

function pairwiseOrderAccuracy(rows) {
  let correct = 0;
  let total = 0;
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const ti = TIER_ORDER[rows[i].quality];
      const tj = TIER_ORDER[rows[j].quality];
      if (ti === tj) continue;
      total++;
      const hi = ti > tj ? rows[i] : rows[j];
      const lo = ti > tj ? rows[j] : rows[i];
      if (hi.total > lo.total) correct += 1;
      else if (hi.total === lo.total) correct += 0.5;
    }
  }
  return correct / total;
}

function tierStats(rows) {
  const out = {};
  for (const [key] of TIER_LABELS) out[key] = r1(mean(rows.filter((r) => r.quality === key).map((r) => r.total)));
  return out;
}

function summarizeRun(name, rows) {
  const [model] = name.split(/_(?=[A-D]$)/);
  const price = GIA_USD_MOI_TRIEU_TOKEN[model];
  const tokenIn = mean(rows.map((r) => r.inputTokens));
  const tokenOut = mean(rows.map((r) => r.outputTokens));
  const summary = {
    soMau: rows.length,
    diemNhom: tierStats(rows),
    rhoVoiNhom: r3(spearman(rows.map((r) => r.total), rows.map((r) => TIER_ORDER[r.quality]))),
    doChinhXacXepCap: r3(pairwiseOrderAccuracy(rows)),
    doTreTrungBinhMs: Math.round(mean(rows.map((r) => r.latencyMs))),
    chiPhiNghinLoiGoiUsd: price ? Number(((tokenIn * price.input + tokenOut * price.output) / 1000).toFixed(3)) : null,
  };
  const reference = runs[REFERENCE_RUN];
  if (reference && name !== REFERENCE_RUN) {
    const byId = new Map(reference.map((r) => [r.itemId, r]));
    rows = rows.filter((r) => byId.has(r.itemId));
    const xs = rows.map((r) => r.total);
    const ys = rows.map((r) => byId.get(r.itemId).total);
    summary.soMauChung = rows.length;
    summary.soVoiMoHinhManh = {
      r: r3(pearson(xs, ys)),
      rho: r3(spearman(xs, ys)),
      mae: r3(mae(xs, ys)),
      kappa: r3(weightedKappaQuadratic(xs, ys)),
      doLech: r1(meanBias(xs, ys)),
      doLechNhom: Object.fromEntries(TIER_LABELS.map(([key]) => {
        const subset = rows.filter((r) => r.quality === key);
        return [key, r1(meanBias(subset.map((r) => r.total), subset.map((r) => byId.get(r.itemId).total)))];
      })),
    };
  }
  return summary;
}

function breakdown(rows, field) {
  const values = [...new Set(rows.map((r) => r[field]))];
  return Object.fromEntries(values.map((v) => {
    const subset = rows.filter((r) => r[field] === v);
    return [v, { soMau: subset.length, diemNhom: tierStats(subset), doChinhXacXepCap: r3(pairwiseOrderAccuracy(subset)) }];
  }));
}

const summary = { thamChieuMoHinhManh: REFERENCE_RUN, luot: {}, phanRa: {} };
for (const [name, rows] of Object.entries(runs)) summary.luot[name] = summarizeRun(name, rows);
const mainRun = runs['gpt-4o-mini_A'] ? 'gpt-4o-mini_A' : Object.keys(runs)[0];
summary.phanRa = { luot: mainRun, theoHinhThuc: breakdown(runs[mainRun], 'type'), theoCapDo: breakdown(runs[mainRun], 'level'), theoViTri: breakdown(runs[mainRun], 'position') };

const md = [];
md.push('# THỰC NGHIỆM TRÊN BỘ MẪU MỞ RỘNG 360 CẶP');
md.push('');
md.push('- Bộ mẫu do mô hình ngôn ngữ sinh theo thiết kế: 6 vị trí × 3 cấp độ × 4 hình thức × 5 câu (2 tốt, 2 trung bình, 1 kém). Không có điểm người chấm.');
md.push('- Độ chính xác xếp cặp: tỷ lệ cặp mẫu khác nhóm mà mẫu thuộc nhóm cao hơn được điểm cao hơn (0,5 là ngẫu nhiên, 1 là tách hoàn toàn).');
md.push(`- Tham chiếu mô hình mạnh: ${REFERENCE_RUN}.`);
md.push('');
md.push('| Lượt chấm | Tốt | Trung bình | Kém | ρ với nhóm | Xếp cặp đúng | r với mô hình mạnh | MAE | QWK | Độ lệch | Độ trễ (ms) | USD/1000 |');
md.push('|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const [name, s] of Object.entries(summary.luot)) {
  const c = s.soVoiMoHinhManh;
  md.push(`| ${name} | ${s.diemNhom.tot} | ${s.diemNhom.trung_binh} | ${s.diemNhom.kem} | ${s.rhoVoiNhom} | ${s.doChinhXacXepCap} | ${c ? c.r : '–'} | ${c ? c.mae : '–'} | ${c ? c.kappa : '–'} | ${c ? c.doLech : '–'} | ${s.doTreTrungBinhMs} | ${s.chiPhiNghinLoiGoiUsd ?? '–'} |`);
}
md.push('');
for (const [title, key] of [['hình thức', 'theoHinhThuc'], ['cấp độ', 'theoCapDo'], ['vị trí', 'theoViTri']]) {
  md.push(`## ${mainRun} theo ${title}`);
  md.push('');
  md.push('| Nhóm | Số mẫu | Tốt | Trung bình | Kém | Xếp cặp đúng |');
  md.push('|---|---|---|---|---|---|');
  for (const [value, s] of Object.entries(summary.phanRa[key])) {
    md.push(`| ${value} | ${s.soMau} | ${s.diemNhom.tot} | ${s.diemNhom.trung_binh} | ${s.diemNhom.kem} | ${s.doChinhXacXepCap} |`);
  }
  md.push('');
}

writeFileSync(REPORT_PATH, md.join('\n'), 'utf8');
writeFileSync(SUMMARY_PATH, JSON.stringify(summary, null, 2), 'utf8');
console.log(md.join('\n'));
