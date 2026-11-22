import json
import os
import sys

import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

THU_MUC = os.path.dirname(os.path.abspath(__file__))
SO_LAN_BOOTSTRAP = 2000
HAT_GIONG = 20261114
TIEU_CHI = [
    ('scoreKnowledge', 'Kiến thức', [(24, 30), (16, 23), (8, 15), (0, 7)]),
    ('scoreLogic', 'Tư duy và logic', [(16, 20), (11, 15), (6, 10), (0, 5)]),
    ('scoreCommunication', 'Giao tiếp', [(16, 20), (11, 15), (6, 10), (0, 5)]),
    ('scoreConfidence', 'Tự tin', [(12, 15), (8, 11), (4, 7), (0, 3)]),
    ('scorePractical', 'Tính thực tế', [(12, 15), (8, 11), (4, 7), (0, 3)]),
]
NHOM = ['tot', 'trung_binh', 'kem']


def doc_json(*phan):
    with open(os.path.join(THU_MUC, *phan), encoding='utf-8') as f:
        return json.load(f)


def pearson(x, y):
    x = np.asarray(x, float)
    y = np.asarray(y, float)
    if x.std() == 0 or y.std() == 0:
        return float('nan')
    return float(np.corrcoef(x, y)[0, 1])


def mae(x, y):
    return float(np.mean(np.abs(np.asarray(x, float) - np.asarray(y, float))))


def icc_a1(x, y):
    du_lieu = np.column_stack([np.asarray(x, float), np.asarray(y, float)])
    n, k = du_lieu.shape
    tb_chung = du_lieu.mean()
    ms_hang = k * np.sum((du_lieu.mean(axis=1) - tb_chung) ** 2) / (n - 1)
    ms_cot = n * np.sum((du_lieu.mean(axis=0) - tb_chung) ** 2) / (k - 1)
    tong_sai_so = np.sum((du_lieu - du_lieu.mean(axis=1, keepdims=True) - du_lieu.mean(axis=0, keepdims=True) + tb_chung) ** 2)
    ms_sai_so = tong_sai_so / ((n - 1) * (k - 1))
    return float((ms_hang - ms_sai_so) / (ms_hang + (k - 1) * ms_sai_so + k * (ms_cot - ms_sai_so) / n))


def qwk(a, b, so_muc):
    a = np.asarray(a, int)
    b = np.asarray(b, int)
    quan_sat = np.zeros((so_muc, so_muc))
    for i, j in zip(a, b):
        quan_sat[i, j] += 1
    ky_vong = np.outer(quan_sat.sum(axis=1), quan_sat.sum(axis=0)) / quan_sat.sum()
    trong_so = np.array([[(i - j) ** 2 for j in range(so_muc)] for i in range(so_muc)]) / (so_muc - 1) ** 2
    mau_so = np.sum(trong_so * ky_vong)
    return float(1 - np.sum(trong_so * quan_sat) / mau_so) if mau_so else float('nan')


def muc_rubric(diem, khoang):
    for chi_so, (thap, cao) in enumerate(khoang):
        if diem >= thap - 0.5:
            return chi_so
    return len(khoang) - 1


def khoang_tin_cay(gia_tri):
    gia_tri = np.asarray([v for v in gia_tri if not np.isnan(v)])
    return [float(np.percentile(gia_tri, 2.5)), float(np.percentile(gia_tri, 97.5))]


def bootstrap_r(x, y, rng):
    x = np.asarray(x, float)
    y = np.asarray(y, float)
    n = len(x)
    mau = [pearson(x[c], y[c]) for c in (rng.integers(0, n, n) for _ in range(SO_LAN_BOOTSTRAP))]
    return khoang_tin_cay(mau)


def bootstrap_mae(x, y, rng):
    x = np.asarray(x, float)
    y = np.asarray(y, float)
    n = len(x)
    mau = [mae(x[c], y[c]) for c in (rng.integers(0, n, n) for _ in range(SO_LAN_BOOTSTRAP))]
    return khoang_tin_cay(mau)


def bootstrap_cap(tham_chieu, diem_1, diem_2, rng):
    tham_chieu = np.asarray(tham_chieu, float)
    diem_1 = np.asarray(diem_1, float)
    diem_2 = np.asarray(diem_2, float)
    n = len(tham_chieu)
    hieu_r, hieu_mae = [], []
    for _ in range(SO_LAN_BOOTSTRAP):
        c = rng.integers(0, n, n)
        hieu_r.append(pearson(diem_2[c], tham_chieu[c]) - pearson(diem_1[c], tham_chieu[c]))
        hieu_mae.append(mae(diem_2[c], tham_chieu[c]) - mae(diem_1[c], tham_chieu[c]))
    return {
        'hieuR': pearson(diem_2, tham_chieu) - pearson(diem_1, tham_chieu),
        'ciHieuR': khoang_tin_cay(hieu_r),
        'hieuMae': mae(diem_2, tham_chieu) - mae(diem_1, tham_chieu),
        'ciHieuMae': khoang_tin_cay(hieu_mae),
    }


def bland_altman(may, nguoi):
    may = np.asarray(may, float)
    nguoi = np.asarray(nguoi, float)
    hieu = may - nguoi
    lech = float(hieu.mean())
    sd = float(hieu.std(ddof=1))
    return {'doLech': lech, 'sd': sd, 'gioiHanDuoi': lech - 1.96 * sd, 'gioiHanTren': lech + 1.96 * sd,
            'soMauNgoaiGioiHan': int(np.sum((hieu < lech - 1.96 * sd) | (hieu > lech + 1.96 * sd)))}


def hieu_chinh_mock(mock, llm, tham_chieu):
    mock = np.asarray(mock, float)
    llm = np.asarray(llm, float)
    tham_chieu = np.asarray(tham_chieu, float)
    he_so_goc, he_so_tu_do = np.polyfit(mock, llm, 1)
    du_doan_loo = np.empty_like(mock)
    for i in range(len(mock)):
        giu = np.arange(len(mock)) != i
        a, b = np.polyfit(mock[giu], llm[giu], 1)
        du_doan_loo[i] = a * mock[i] + b
    return {'heSo': float(he_so_goc), 'chan': float(he_so_tu_do),
            'maeMockSoVoiLlmGoc': mae(mock, llm), 'maeMockSoVoiLlmSauHieuChinh': mae(du_doan_loo, llm),
            'maeMockSoVoiThamChieuGoc': mae(mock, tham_chieu), 'maeMockSoVoiThamChieuSauHieuChinh': mae(du_doan_loo, tham_chieu),
            'doLechMockSoVoiLlmGoc': float((mock - llm).mean()), 'doLechSauHieuChinh': float((du_doan_loo - llm).mean())}


def ve_bland_altman(cac_bang, nhom, tep_ra):
    mau_nhom = {'tot': ('#1b7f5a', 'o', 'Nhóm Tốt'), 'trung_binh': ('#d98a00', 's', 'Nhóm Trung bình'),
                'kem': ('#c0392b', '^', 'Nhóm Kém')}
    plt.rcParams['font.family'] = 'Times New Roman'
    plt.rcParams['font.size'] = 11
    hinh, cac_truc = plt.subplots(1, 2, figsize=(8.2, 4.1), dpi=260, sharey=True)
    for truc, (tieu_de, may, nguoi) in zip(cac_truc, cac_bang):
        may = np.asarray(may, float)
        nguoi = np.asarray(nguoi, float)
        trung_binh = (may + nguoi) / 2
        hieu = may - nguoi
        ba = bland_altman(may, nguoi)
        for ma, (mau, dau, ten) in mau_nhom.items():
            chon = np.array([g == ma for g in nhom])
            truc.scatter(trung_binh[chon], hieu[chon], c=mau, marker=dau, s=30, alpha=0.85,
                         edgecolors='white', linewidths=0.6, label=ten)
        truc.axhline(0, color='#888888', linewidth=0.8)
        truc.axhline(ba['doLech'], color='#1f3b73', linewidth=1.4, label='Độ lệch trung bình')
        truc.text(2, ba['doLech'], f"Trung bình: {ba['doLech']:+.1f}".replace('.', ','), va='bottom', ha='left', fontsize=9)
        for chi_so, gioi_han in enumerate((ba['gioiHanDuoi'], ba['gioiHanTren'])):
            truc.axhline(gioi_han, color='#1f3b73', linestyle='--', linewidth=1.1,
                         label='Giới hạn đồng thuận' if chi_so == 0 else None)
        truc.text(2, ba['gioiHanTren'], f"+1,96 SD: {ba['gioiHanTren']:.1f}".replace('.', ',').replace('-', '−'), va='bottom', ha='left', fontsize=9)
        truc.text(101, ba['gioiHanDuoi'], f"−1,96 SD: {ba['gioiHanDuoi']:.1f}".replace('.', ',').replace('-', '−'), va='top', ha='right', fontsize=9)
        truc.set_xlim(0, 102)
        truc.set_title(tieu_de, fontsize=11.5)
        truc.set_xlabel('Trung bình điểm AI và điểm người chấm')
        truc.grid(True, color='#dddddd', linewidth=0.6)
    cac_truc[0].set_ylabel('Điểm AI − điểm người chấm')
    duong, nhan = cac_truc[0].get_legend_handles_labels()
    hinh.legend(duong, nhan, loc='lower center', ncol=5, fontsize=9.5, frameon=False)
    hinh.tight_layout(rect=(0, 0.07, 1, 1))
    hinh.savefig(tep_ra)
    plt.close(hinh)


def main():
    rng = np.random.default_rng(HAT_GIONG)
    testset = doc_json('testset.json')
    ma_mau = [x['id'] for x in testset]
    nhom = [x['quality'] for x in testset]
    tham_chieu = {x['id']: x['referenceScores'] for x in testset}
    gpt = {r['itemId']: r['gpt'] for r in doc_json('gpt-4o-mini', 'ketqua_cham.json')}
    mock = {r['itemId']: r['mock'] for r in doc_json('gpt-4o-mini', 'ketqua_cham.json')}
    gemini = {r['itemId']: r['gemini'] for r in doc_json('gemini', 'ketqua_cham.json')}

    bien_the = {}
    for dong in doc_json('bien-the-prompt', 'ketqua_cham.json'):
        bien_the.setdefault(dong['cauHinh'], {}).setdefault(dong['itemId'], []).append(dong)

    def trung_binh_bien_the(cau_hinh, khoa='total'):
        return [float(np.mean([d[khoa] for d in bien_the[cau_hinh][m]])) for m in ma_mau]

    tc_tong = [tham_chieu[m]['total'] for m in ma_mau]
    bo_cham = {
        'gpt': [gpt[m]['total'] for m in ma_mau],
        'gemini': [gemini[m]['total'] for m in ma_mau],
        'mock': [mock[m]['total'] for m in ma_mau],
        'gptA': trung_binh_bien_the('A'),
        'gptD': trung_binh_bien_the('D'),
    }

    ket_qua = {'soLanBootstrap': SO_LAN_BOOTSTRAP, 'hatGiong': HAT_GIONG, 'boCham': {}}
    for ten, diem in bo_cham.items():
        dong = {'r': pearson(diem, tc_tong), 'ciR': bootstrap_r(diem, tc_tong, rng),
                'mae': mae(diem, tc_tong), 'ciMae': bootstrap_mae(diem, tc_tong, rng),
                'iccA1': icc_a1(diem, tc_tong), 'blandAltman': bland_altman(diem, tc_tong), 'trongNhom': {}}
        for g in NHOM:
            chon = [i for i, q in enumerate(nhom) if q == g]
            x = [diem[i] for i in chon]
            y = [tc_tong[i] for i in chon]
            dong['trongNhom'][g] = {'n': len(chon), 'r': pearson(x, y), 'ciR': bootstrap_r(x, y, rng)}
        ket_qua['boCham'][ten] = dong

    ket_qua['gptSoVoiMock'] = {'r': pearson(bo_cham['gpt'], bo_cham['mock']),
                               'ciR': bootstrap_r(bo_cham['gpt'], bo_cham['mock'], rng),
                               'mae': mae(bo_cham['gpt'], bo_cham['mock']),
                               'ciMae': bootstrap_mae(bo_cham['gpt'], bo_cham['mock'], rng),
                               'iccA1': icc_a1(bo_cham['gpt'], bo_cham['mock'])}

    ket_qua['kiemDinhCauHinh'] = {}
    for truoc, sau in [('A', 'B'), ('B', 'C'), ('C', 'D'), ('A', 'D')]:
        ket_qua['kiemDinhCauHinh'][f'{truoc}-{sau}'] = bootstrap_cap(
            tc_tong, trung_binh_bien_the(truoc), trung_binh_bien_the(sau), rng)

    ket_qua['qwkTieuChi'] = {}
    for khoa, ten, khoang in TIEU_CHI:
        muc_tc = [muc_rubric(tham_chieu[m][khoa], khoang) for m in ma_mau]
        dong = {'ten': ten}
        for ten_bo, nguon in [('gpt', gpt), ('gemini', gemini), ('mock', mock)]:
            dong[ten_bo] = qwk(muc_tc, [muc_rubric(nguon[m][khoa], khoang) for m in ma_mau], 4)
        dong['gptD'] = qwk(muc_tc, [muc_rubric(v, khoang) for v in trung_binh_bien_the('D', khoa)], 4)
        ket_qua['qwkTieuChi'][khoa] = dong

    ket_qua['hieuChinhMock'] = hieu_chinh_mock(bo_cham['mock'], bo_cham['gpt'], tc_tong)

    if 'E' in bien_the and all(len(bien_the['E'].get(m, [])) == 3 for m in ma_mau):
        diem_e = trung_binh_bien_the('E')
        ket_qua['cauHinhE'] = {
            'r': pearson(diem_e, tc_tong), 'ciR': bootstrap_r(diem_e, tc_tong, rng),
            'mae': mae(diem_e, tc_tong), 'ciMae': bootstrap_mae(diem_e, tc_tong, rng),
            'iccA1': icc_a1(diem_e, tc_tong), 'blandAltman': bland_altman(diem_e, tc_tong),
            'kiemDinh': {f'{truoc}-E': bootstrap_cap(tc_tong, trung_binh_bien_the(truoc), diem_e, rng)
                         for truoc in ('A', 'D')},
        }

    tep_json = os.path.join(THU_MUC, 'phan_tich_gop_y_3.json')
    with open(tep_json, 'w', encoding='utf-8') as f:
        json.dump(ket_qua, f, ensure_ascii=False, indent=2)
    print('Đã ghi', tep_json)

    tep_hinh = sys.argv[1] if len(sys.argv) > 1 else os.path.join(THU_MUC, 'bien-the-prompt', 'bland_altman_gpt.png')
    ve_bland_altman([('gpt-4o-mini, cấu hình A (prompt gốc)', bo_cham['gptA'], tc_tong),
                     ('gpt-4o-mini, cấu hình D', bo_cham['gptD'], tc_tong)], nhom, tep_hinh)
    print('Đã ghi', tep_hinh)


if __name__ == '__main__':
    main()
