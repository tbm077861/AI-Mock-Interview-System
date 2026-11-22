import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';
import { EXPERIMENTS_DIR, TESTSET_PATH, readArgs } from './thamso.mjs';
import { mean, pearson, spearman, mae, weightedKappaQuadratic, iccAbsoluteAgreement, r3, r1 } from './thongke.mjs';

const args = readArgs();
const OUT_DIR = join(EXPERIMENTS_DIR, 'nguoi-cham-2');
const FILLED_PATH = args.tep || join(OUT_DIR, 'phieu_cham_mu_da_cham.csv');
const KEY_PATH = join(OUT_DIR, 'khoa_ma_phieu.json');
const REPORT_PATH = join(OUT_DIR, 'KETQUA_NGUOI_CHAM.md');
const SUMMARY_PATH = join(OUT_DIR, 'tong_hop.json');
const AI_RESULT_PATH = join(EXPERIMENTS_DIR, 'gpt-4o-mini', 'ketqua_cham.json');

const { CRITERIA } = await import('../src/ai/constants.js');

if (!existsSync(FILLED_PATH)) {
  console.error(`Chưa có ${FILLED_PATH}. Người chấm thứ hai cần điền phieu_cham_mu.csv và lưu thành tệp này.`);
  process.exit(1);
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const input = text.replace(/^﻿/, '');
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',' || ch === ';') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const key = JSON.parse(readFileSync(KEY_PATH, 'utf8'));
const testset = new Map(JSON.parse(readFileSync(TESTSET_PATH, 'utf8')).map((item) => [item.id, item]));
const aiById = new Map(JSON.parse(readFileSync(AI_RESULT_PATH, 'utf8')).map((r) => [r.itemId, r]));
const [header, ...dataRows] = parseCsv(readFileSync(FILLED_PATH, 'utf8'));
const columnOf = Object.fromEntries(CRITERIA.map((c) => [c.key, header.findIndex((h) => h.trim().startsWith(c.key))]));

const records = [];
for (const row of dataRows) {
  const itemId = key[row[0].trim()];
  if (!itemId) throw new Error(`Mã phiếu không hợp lệ: ${row[0]}`);
  const second = {};
  for (const c of CRITERIA) {
    const value = Number(String(row[columnOf[c.key]] || '').replace(',', '.'));
    if (!Number.isFinite(value) || value < 0 || value > c.max || String(row[columnOf[c.key]]).trim() === '') {
      throw new Error(`Phiếu ${row[0]}: điểm ${c.key} thiếu hoặc ngoài khoảng 0-${c.max}`);
    }
    second[c.key] = value;
  }
  second.total = r1(CRITERIA.reduce((s, c) => s + second[c.key], 0));
  const item = testset.get(itemId);
  records.push({ itemId, quality: item.quality, first: item.referenceScores, second, ai: aiById.get(itemId).gpt, mock: aiById.get(itemId).mock });
}
if (records.length !== testset.size) throw new Error(`Mới có ${records.length}/${testset.size} phiếu được chấm.`);

function agreement(xs, ys) {
  return {
    r: r3(pearson(xs, ys)),
    rho: r3(spearman(xs, ys)),
    mae: r3(mae(xs, ys)),
    kappa: r3(weightedKappaQuadratic(xs, ys)),
    icc: r3(iccAbsoluteAgreement(xs.map((x, i) => [x, ys[i]]))),
  };
}

const firstTotals = records.map((r) => r.first.total);
const secondTotals = records.map((r) => r.second.total);
const meanTotals = records.map((r) => (r.first.total + r.second.total) / 2);
const summary = {
  soMau: records.length,
  haiNguoiCham: agreement(firstTotals, secondTotals),
  theoTieuChi: Object.fromEntries(CRITERIA.map((c) => [c.key, {
    r: r3(pearson(records.map((r) => r.first[c.key]), records.map((r) => r.second[c.key]))),
    mae: r3(mae(records.map((r) => r.first[c.key]), records.map((r) => r.second[c.key]))),
  }])),
  diemTrungBinh: { nguoi1: r1(mean(firstTotals)), nguoi2: r1(mean(secondTotals)) },
  gptSoVoiNguoi1: agreement(records.map((r) => r.ai.total), firstTotals),
  gptSoVoiNguoi2: agreement(records.map((r) => r.ai.total), secondTotals),
  gptSoVoiTrungBinhHaiNguoi: agreement(records.map((r) => r.ai.total), meanTotals),
  mockSoVoiTrungBinhHaiNguoi: agreement(records.map((r) => r.mock.total), meanTotals),
};

const md = [];
md.push('# ĐỘ ĐỒNG THUẬN GIỮA HAI NGƯỜI CHẤM VÀ GIỮA AI VỚI NGƯỜI (TN2)');
md.push('');
md.push('| Cặp so sánh | Pearson r | Spearman ρ | MAE | QWK | ICC(2,1) |');
md.push('|---|---|---|---|---|---|');
const line = (name, a) => `| ${name} | ${a.r} | ${a.rho} | ${a.mae} | ${a.kappa} | ${a.icc} |`;
md.push(line('Người chấm 1 so với người chấm 2', summary.haiNguoiCham));
md.push(line('GPT so với người chấm 1', summary.gptSoVoiNguoi1));
md.push(line('GPT so với người chấm 2', summary.gptSoVoiNguoi2));
md.push(line('GPT so với trung bình hai người', summary.gptSoVoiTrungBinhHaiNguoi));
md.push(line('Mock so với trung bình hai người', summary.mockSoVoiTrungBinhHaiNguoi));
md.push('');
md.push(`Điểm trung bình: người chấm 1 là ${summary.diemTrungBinh.nguoi1}, người chấm 2 là ${summary.diemTrungBinh.nguoi2}.`);
md.push('');
md.push('| Tiêu chí | r giữa hai người chấm | MAE giữa hai người chấm |');
md.push('|---|---|---|');
for (const c of CRITERIA) md.push(`| ${c.label} (tối đa ${c.max}) | ${summary.theoTieuChi[c.key].r} | ${summary.theoTieuChi[c.key].mae} |`);
md.push('');

writeFileSync(REPORT_PATH, md.join('\n'), 'utf8');
writeFileSync(SUMMARY_PATH, JSON.stringify(summary, null, 2), 'utf8');
console.log(md.join('\n'));
console.log(`\nĐã ghi ${REPORT_PATH}\nĐã ghi ${SUMMARY_PATH}`);
process.exit(0);
