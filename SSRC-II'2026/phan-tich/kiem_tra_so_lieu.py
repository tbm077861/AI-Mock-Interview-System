"""Đối chiếu mọi số thập phân trong bai-bao/main.tex với các tệp nguồn số liệu.

Chạy từ thư mục gốc repo:  python "SSRC-II'2026/phan-tich/kiem_tra_so_lieu.py"
Một số trong bài được coi là KHỚP nếu có một số nguồn (đúng dấu) mà làm tròn nửa lên đến cùng số chữ số
thập phân thì bằng nó. Nguồn gồm: so_lieu_bai_bao.json (kèm các giá trị /1000 và x100 để đổi ms -> s và tỉ lệ -> %),
KET_QUA_PHAN_TICH.md, các tệp KETQUA của thực nghiệm, mã cấu hình và báo cáo KLTN (đổi dấu phẩy thập phân thành chấm).
Bảng IV--VII không cần kiểm ở đây vì được sinh thẳng từ JSON (bang/*.tex).
"""
import json
import re
import sys
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TEX = ROOT / "SSRC-II'2026" / "bai-bao" / "main.tex"
EXP = ROOT / "backend" / "experiments"
SOURCES_TEXT = [
    ROOT / "SSRC-II'2026" / "phan-tich" / "ket-qua" / "KET_QUA_PHAN_TICH.md",
    EXP / "do-ben" / "KETQUA_DO_BEN.md",
    EXP / "bien-the-prompt" / "KETQUA_BIEN_THE.md",
    EXP / "bien-the-prompt" / "KETQUA_BIEN_THE_gpt-6.1-sol.md",
    EXP / "bien-the-prompt" / "KETQUA_BIEN_THE_gpt-6-astra.md",
    EXP / "bien-the-prompt" / "KETQUA_BIEN_THE_qwen2.5-7b-ctx8k.md",
    EXP / "thamso.mjs",
    ROOT / "backend" / "src" / "ai" / "llmProvider.js",
    ROOT / "docs" / "BaoCaoKLTN_TranBinnhMinh_10102026.txt",
]
KQ = ROOT / "SSRC-II'2026" / "phan-tich" / "ket-qua"
SOURCES_JSON = [KQ / "so_lieu_bai_bao.json", EXP / "do-ben" / "tong_hop.json"]
# Kết quả tính lại theo người chấm 2 và theo trung bình hai người (mục Sensitivity to the Reference Rater)
SOURCES_JSON += [p for p in (KQ / "tham-chieu-nguoi2" / "so_lieu_bai_bao.json", KQ / "tham-chieu-trungbinh" / "so_lieu_bai_bao.json") if p.exists()]


def walk(o, out):
    if isinstance(o, bool):
        return
    if isinstance(o, (int, float)):
        out.append(Decimal(str(o)))
    elif isinstance(o, dict):
        for v in o.values():
            walk(v, out)
    elif isinstance(o, list):
        for v in o:
            walk(v, out)


vals = []
for p in SOURCES_JSON:
    walk(json.loads(p.read_text(encoding="utf-8")), vals)
derived = [v / 1000 for v in vals] + [v * 100 for v in vals]
num_re = re.compile(r"(?<![\w.])(-?\d+\.\d+)")
for p in SOURCES_TEXT:
    t = p.read_text(encoding="utf-8")
    t = re.sub(r"(\d),(\d)", r"\1.\2", t)  # dấu phẩy thập phân tiếng Việt
    t = t.replace("−", "-")
    vals += [Decimal(m) for m in num_re.findall(t)]
pool = vals + derived


def matches(x: Decimal):
    nd = -x.as_tuple().exponent
    q = Decimal(1).scaleb(-nd)
    return any(s.quantize(q, rounding=ROUND_HALF_UP) == x for s in pool)


tex = TEX.read_text(encoding="utf-8")
tex = re.sub(r"(?m)%.*$", "", tex)  # bỏ chú thích
body = tex
body = re.sub(r"(\d),(\d)", r"\1.\2", body)  # tóm tắt tiếng Việt
body = body.replace("$-$", "-").replace("−", "-")
found = [(m.group(1), body.count("\n", 0, m.start()) + 1) for m in re.finditer(r"(?<![\w.\\])(-?\d+\.\d+)", body)]
ok, bad = 0, []
for s, line in found:
    x = Decimal(s)
    if matches(x):
        ok += 1
    elif matches(-x):
        bad.append((line, s, "chỉ khớp khi đổi dấu"))
    else:
        bad.append((line, s, "không có trong nguồn"))

sys.stdout.reconfigure(encoding="utf-8")
print(f"Số thập phân trong main.tex: {len(found)}; khớp nguồn: {ok}; cần xem: {len(bad)}")
for line, s, why in bad:
    print(f"  dòng {line}: {s}  ({why})")
sys.exit(1 if bad else 0)
