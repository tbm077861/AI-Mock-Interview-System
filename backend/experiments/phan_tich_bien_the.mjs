import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';
import { readArgs, EXPERIMENTS_DIR, BIEN_THE, SO_LAN_LAP, GIA_USD_MOI_TRIEU_TOKEN, MO_HINH_CHINH, tepKetQuaBienThe, tenTep } from './thamso.mjs';
import {
  mean, sampleSd, pearson, spearman, mae, weightedKappaQuadratic, iccAbsoluteAgreement, r3, r1,
} from './thongke.mjs';

const OUT_DIR = join(EXPERIMENTS_DIR, 'bien-the-prompt');
const MODEL = readArgs().model || MO_HINH_CHINH;
const HAU_TO = MODEL === MO_HINH_CHINH ? '' : `_${tenTep(MODEL)}`;
const RESULT_PATH = join(OUT_DIR, tepKetQuaBienThe(MODEL));
const REPORT_PATH = join(OUT_DIR, `KETQUA_BIEN_THE${HAU_TO}.md`);
const SUMMARY_PATH = join(OUT_DIR, `tong_hop${HAU_TO}.json`);
const QUALITIES = [['tot', 'Tốt'], ['trung_binh', 'Trung bình'], ['kem', 'Kém']];

if (!existsSync(RESULT_PATH)) {
  console.error(`Chưa có ${RESULT_PATH}. Hãy chạy node experiments/thu_nghiem_prompt.mjs trước.`);
  process.exit(1);
}

const rows = JSON.parse(readFileSync(RESULT_PATH, 'utf8'));
// Mô hình chạy trên máy (ví dụ qua Ollama) không có trong bảng giá: tính 0 USD tiền API.
const CO_GIA = Boolean(GIA_USD_MOI_TRIEU_TOKEN[MODEL]);
const price = GIA_USD_MOI_TRIEU_TOKEN[MODEL] || { input: 0, output: 0 };

function median(xs) {
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function summarize(cauHinh) {
  const own = rows.filter((r) => r.cauHinh === cauHinh);
  const itemIds = [...new Set(own.map((r) => r.itemId))].sort();
  const byItem = new Map(itemIds.map((id) => [id, own.filter((r) => r.itemId === id).sort((a, b) => a.lan - b.lan)]));
  const complete = itemIds.every((id) => byItem.get(id).length === SO_LAN_LAP);
  if (!itemIds.length || !complete) return null;

  const perRun = [];
  for (let lan = 1; lan <= SO_LAN_LAP; lan++) {
    const run = own.filter((r) => r.lan === lan).sort((a, b) => a.itemId.localeCompare(b.itemId));
    const xs = run.map((r) => r.total);
    const ys = run.map((r) => r.referenceTotal);
    perRun.push({ r: pearson(xs, ys), rho: spearman(xs, ys), mae: mae(xs, ys), kappa: weightedKappaQuadratic(xs, ys) });
  }
  const avg = (field) => mean(perRun.map((p) => p[field]));

  const meanTotals = itemIds.map((id) => mean(byItem.get(id).map((r) => r.total)));
  const refs = itemIds.map((id) => byItem.get(id)[0].referenceTotal);
  const sdPerItem = itemIds.map((id) => sampleSd(byItem.get(id).map((r) => r.total)));
  const rangePerItem = itemIds.map((id) => {
    const totals = byItem.get(id).map((r) => r.total);
    return Math.max(...totals) - Math.min(...totals);
  });
  const matrix = itemIds.map((id) => byItem.get(id).map((r) => r.total));

  const groupMeans = {};
  const groupMae = {};
  for (const [key] of QUALITIES) {
    const ids = itemIds.filter((id) => byItem.get(id)[0].quality === key);
    const xs = ids.map((id) => meanTotals[itemIds.indexOf(id)]);
    const ys = ids.map((id) => byItem.get(id)[0].referenceTotal);
    groupMeans[key] = r1(mean(xs));
    groupMae[key] = r1(mae(xs, ys));
  }

  const latencies = own.map((r) => r.latencyMs);
  const inputTokens = mean(own.map((r) => r.inputTokens));
  const outputTokens = mean(own.map((r) => r.outputTokens));
  const costPerCall = (inputTokens * price.input + outputTokens * price.output) / 1e6;

  return {
    cauHinh,
    label: BIEN_THE[cauHinh].label,
    options: BIEN_THE[cauHinh].options,
    soLoiGoi: own.length,
    r: r3(avg('r')),
    rho: r3(avg('rho')),
    mae: r3(avg('mae')),
    kappa: r3(avg('kappa')),
    rTrungBinhBaLan: r3(pearson(meanTotals, refs)),
    maeTrungBinhBaLan: r3(mae(meanTotals, refs)),
    diemNhom: groupMeans,
    maeNhom: groupMae,
    diemToanBo: r1(mean(meanTotals)),
    sdGiuaCacLan: r3(mean(sdPerItem)),
    bienDoLonNhat: r1(Math.max(...rangePerItem)),
    soMauDoiDiem: rangePerItem.filter((v) => v > 0).length,
    icc: r3(iccAbsoluteAgreement(matrix)),
    doTreTrungBinhMs: Math.round(mean(latencies)),
    doTreTrungViMs: Math.round(median(latencies)),
    tokenVao: Math.round(inputTokens),
    tokenRa: Math.round(outputTokens),
    chiPhiMoiLoiGoiUsd: Number(costPerCall.toFixed(6)),
    chiPhiNghinLoiGoiUsd: Number((costPerCall * 1000).toFixed(3)),
  };
}

const summaries = Object.keys(BIEN_THE).map(summarize).filter(Boolean);
if (!summaries.length) {
  console.error('Chưa có cấu hình nào chạy đủ số lần lặp.');
  process.exit(1);
}

const reference = {};
{
  const first = rows.filter((r) => r.cauHinh === summaries[0].cauHinh && r.lan === 1);
  for (const [key] of QUALITIES) reference[key] = r1(mean(first.filter((r) => r.quality === key).map((r) => r.referenceTotal)));
  reference.toanBo = r1(mean(first.map((r) => r.referenceTotal)));
}

const md = [];
md.push('# THỬ NGHIỆM BIẾN THỂ PROMPT CHẤM ĐIỂM (TN1)');
md.push('');
md.push(`- Mô hình ${MODEL}; 45 mẫu trong testset.json; mỗi cấu hình chấm lặp ${SO_LAN_LAP} lần.`);
md.push('- r, ρ, MAE, QWK là trung bình của các lần chấm, mỗi lần tính trên 45 mẫu so với điểm tham chiếu.');
md.push('- SD giữa các lần: độ lệch chuẩn điểm tổng của cùng một mẫu qua các lần chấm, lấy trung bình trên 45 mẫu.');
md.push('- ICC: hệ số tương quan nội lớp ICC(2,1), đồng thuận tuyệt đối giữa các lần chấm.');
md.push(CO_GIA
  ? `- Chi phí tính theo giá ${price.input} USD (đầu vào) và ${price.output} USD (đầu ra) cho một triệu token.`
  : '- Mô hình chạy trên máy, không tính phí API (cột USD bằng 0).');
md.push('');
md.push('| Cấu hình | r | ρ | MAE | QWK | Điểm nhóm Tốt | Điểm nhóm TB | Điểm nhóm Kém | SD giữa các lần | ICC | Độ trễ TB (ms) | Token vào/ra | USD/1000 lời gọi |');
md.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const s of summaries) {
  md.push(`| ${s.label} | ${s.r} | ${s.rho} | ${s.mae} | ${s.kappa} | ${s.diemNhom.tot} | ${s.diemNhom.trung_binh} | ${s.diemNhom.kem} | ${s.sdGiuaCacLan} | ${s.icc} | ${s.doTreTrungBinhMs} | ${s.tokenVao}/${s.tokenRa} | ${s.chiPhiNghinLoiGoiUsd} |`);
}
md.push(`| Tham chiếu (người chấm) | – | – | – | – | ${reference.tot} | ${reference.trung_binh} | ${reference.kem} | – | – | – | – | – |`);
md.push('');
md.push('| Cấu hình | MAE nhóm Tốt | MAE nhóm TB | MAE nhóm Kém | Số mẫu đổi điểm giữa các lần | Biên độ lớn nhất |');
md.push('|---|---|---|---|---|---|');
for (const s of summaries) {
  md.push(`| ${s.label} | ${s.maeNhom.tot} | ${s.maeNhom.trung_binh} | ${s.maeNhom.kem} | ${s.soMauDoiDiem}/45 | ${s.bienDoLonNhat} |`);
}
md.push('');

writeFileSync(REPORT_PATH, md.join('\n'), 'utf8');
writeFileSync(SUMMARY_PATH, JSON.stringify({ model: MODEL, soLanLap: SO_LAN_LAP, thamChieu: reference, cauHinh: summaries }, null, 2), 'utf8');
console.log(md.join('\n'));
console.log(`\nĐã ghi ${REPORT_PATH}\nĐã ghi ${SUMMARY_PATH}`);
