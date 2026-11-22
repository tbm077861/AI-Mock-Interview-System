import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { EXPERIMENTS_DIR } from './thamso.mjs';
import { makeRng } from './thongke.mjs';

const OUT_DIR = join(EXPERIMENTS_DIR, 'kiem-tra-tang');
const SHEET_PATH = join(OUT_DIR, 'phieu_kiem_tra_tang.csv');
const KEY_PATH = join(OUT_DIR, 'khoa_kiem_tra_tang.json');
const SO_MAU_MOI_TANG = 10;
const TEN_TANG = { tot: 'Tốt', trung_binh: 'Trung bình', kem: 'Kém' };

function csvCell(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function xaoTron(mang, rng) {
  const ketQua = [...mang];
  for (let i = ketQua.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ketQua[i], ketQua[j]] = [ketQua[j], ketQua[i]];
  }
  return ketQua;
}

mkdirSync(OUT_DIR, { recursive: true });
const items = JSON.parse(readFileSync(join(EXPERIMENTS_DIR, 'mo-rong', 'testset_mo_rong.json'), 'utf8'));
const rng = makeRng(20261114);
const chon = Object.keys(TEN_TANG).flatMap((tang) => xaoTron(items.filter((x) => x.quality === tang), rng).slice(0, SO_MAU_MOI_TANG));
const phieu = xaoTron(chon, rng);

const header = ['maPhieu', 'viTri', 'capDo', 'hinhThuc', 'cauHoi', 'cauTraLoi', 'mucChatLuong (Tốt / Trung bình / Kém)', 'ghiChu'];
const lines = [header.map(csvCell).join(',')];
const key = {};
phieu.forEach((item, index) => {
  const code = `T${String(index + 1).padStart(2, '0')}`;
  key[code] = { id: item.id, tangThietKe: TEN_TANG[item.quality] };
  lines.push([code, item.position, item.level, item.type, item.question, item.answer, '', ''].map(csvCell).join(','));
});

writeFileSync(SHEET_PATH, '﻿' + lines.join('\r\n'), 'utf8');
writeFileSync(KEY_PATH, JSON.stringify(key, null, 2), 'utf8');
console.log(`Đã ghi ${SHEET_PATH} (${phieu.length} phiếu)`);
console.log(`Đã ghi ${KEY_PATH} (không gửi tệp này cho người kiểm tra)`);
process.exit(0);
