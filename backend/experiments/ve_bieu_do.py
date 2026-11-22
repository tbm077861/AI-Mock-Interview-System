import json
import os
import sys

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

THU_MUC = os.path.dirname(os.path.abspath(__file__))
NHOM = [('tot', 'Nhóm Tốt (18 mẫu)', '#1b7f5a', 'o'),
        ('trung_binh', 'Nhóm Trung bình (18 mẫu)', '#d98a00', 's'),
        ('kem', 'Nhóm Kém (9 mẫu)', '#c0392b', '^')]


def ve_phan_tan(luot, khoa, nhan, tep_ra):
    with open(os.path.join(THU_MUC, luot, 'ketqua_cham.json'), encoding='utf-8') as f:
        ket_qua = json.load(f)
    plt.rcParams['font.family'] = 'Times New Roman'
    plt.rcParams['font.size'] = 13
    hinh, truc = plt.subplots(figsize=(6.2, 5.6), dpi=220)
    truc.plot([0, 100], [0, 100], color='#555555', linestyle='--', linewidth=1.2, label='Đường y = x (đồng thuận tuyệt đối)')
    for ma, ten, mau, dau in NHOM:
        mau_nhom = [r for r in ket_qua if r['quality'] == ma]
        truc.scatter([r['reference']['total'] for r in mau_nhom], [r[khoa]['total'] for r in mau_nhom],
                     c=mau, marker=dau, s=46, alpha=0.85, edgecolors='white', linewidths=0.6, label=ten)
    truc.set_xlim(0, 102)
    truc.set_ylim(0, 102)
    truc.set_aspect('equal')
    truc.set_xlabel('Điểm tham chiếu (người chấm)')
    truc.set_ylabel(f'Điểm do {nhan} chấm')
    truc.grid(True, color='#dddddd', linewidth=0.6)
    truc.legend(loc='lower right', fontsize=10.5, frameon=True)
    hinh.tight_layout()
    hinh.savefig(tep_ra)
    plt.close(hinh)
    print('Đã ghi', tep_ra)


if __name__ == '__main__':
    dich = sys.argv[1] if len(sys.argv) > 1 else os.path.join(THU_MUC, 'gpt-4o-mini', 'phan_tan_gpt.png')
    ve_phan_tan('gpt-4o-mini', 'gpt', 'GPT (gpt-4o-mini)', dich)
