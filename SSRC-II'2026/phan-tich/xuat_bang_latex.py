"""Sinh phần thân các bảng số liệu (LaTeX) cho bài báo từ so_lieu_bai_bao.json, để không phải chép số bằng tay.

Chạy từ thư mục gốc repo:  python "SSRC-II'2026/phan-tich/xuat_bang_latex.py"
Đọc: ket-qua/so_lieu_bai_bao.json (tham chiếu chính: người chấm 1), và nếu có
     ket-qua/tham-chieu-nguoi2/so_lieu_bai_bao.json, ket-qua/tham-chieu-trungbinh/so_lieu_bai_bao.json
Ghi vào: SSRC-II'2026/bai-bao/bang/*.tex (main.tex \\input các tệp này)
Làm tròn: nửa lên (ROUND_HALF_UP) trên giá trị đã lưu trong JSON.
"""
import json
import sys
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
KQ = ROOT / "SSRC-II'2026" / "phan-tich" / "ket-qua"
OUT = ROOT / "SSRC-II'2026" / "bai-bao" / "bang"
OUT.mkdir(parents=True, exist_ok=True)
d = json.loads((KQ / "so_lieu_bai_bao.json").read_text(encoding="utf-8"))
R = d["results"]
EXTRA = {}
for tag, sub in (("R2", "tham-chieu-nguoi2"), ("Mean", "tham-chieu-trungbinh")):
    p = KQ / sub / "so_lieu_bai_bao.json"
    if p.exists():
        EXTRA[tag] = json.loads(p.read_text(encoding="utf-8"))["results"]
TIERS = [("tot", "Good"), ("trung_binh", "Average"), ("kem", "Poor")]
MODEL_LABEL = {"gpt-4o-mini": "gpt-4o-mini", "gpt-6.1-sol": "gpt-6.1-sol", "gpt-6-astra": "gpt-6-astra",
               "qwen2.5-7b-ctx8k": "Qwen2.5-7B"}


def f(v, nd, sign=False):
    """Làm tròn nửa lên, dấu trừ dạng toán học của LaTeX."""
    q = Decimal(str(v)).quantize(Decimal(1).scaleb(-nd), rounding=ROUND_HALF_UP)
    if q == 0:
        q = abs(q)
    s = f"{q:.{nd}f}"
    if s.startswith("-"):
        return "$-$" + s[1:]
    return ("$+$" if sign and q > 0 else "") + s


def ci(x, nd):
    return f"[{f(x[0], nd)}, {f(x[1], nd)}]"


def p_fmt(p, family=None):
    """p bootstrap bằng 0 nghĩa là nhỏ hơn 1/2000; p Holm khi đó nhỏ hơn (số phép so sánh) x 0.001."""
    if p == 0:
        return f"$<${0.001 * family:.3f}" if family else "$<$0.001"
    return f(p, 3)


files = {}

# ---------- Bảng III: thống kê bộ dữ liệu ----------
rows = []
for key, lab in TIERS:
    t = d["dataset"]["byTier"][key]
    rows.append(f"{lab} & {t['n']} & {f(t['answerWordsMean'], 1)} ({t['answerWordsMedian']}; {t['answerWordsMin']}--{t['answerWordsMax']}) & "
                f"{f(t['refMean'], 1)} $\\pm$ {f(t['refSd'], 1)} ({t['refMin']}--{t['refMax']}) \\\\")
files["tab_dataset.tex"] = rows

# ---------- Bảng IV: đồng thuận tổng thể với người chấm 1 ----------
AGREE = [("gpt-4o-mini (E1, P0)", "gpt-4o-mini"),
         ("gemini-3.1-flash-lite (E1, P0)", "gemini-3.1-flash-lite"),
         ("heuristic", "Heuristic scorer"),
         None,
         ("Second rater", "Rater 2 (human)")]
rows = []
for item in AGREE:
    if item is None:
        rows.append("\\midrule")
        continue
    name, lab = item
    if name not in R:
        continue
    o = R[name]["overall"]
    cells = [f"{f(o['r']['value'], 3)} {ci(o['r']['ci'], 3)}", f"{f(o['rho']['value'], 3)} {ci(o['rho']['ci'], 3)}",
             f"{f(o['mae']['value'], 1)} {ci(o['mae']['ci'], 1)}", f"{f(o['qwk']['value'], 3)} {ci(o['qwk']['ci'], 3)}",
             f"{f(o['bias']['value'], 1, sign=True)} {ci(o['bias']['ci'], 1)}", f"{f(o['icc']['value'], 3)} {ci(o['icc']['ci'], 3)}"]
    rows.append(f"{lab} & " + " & ".join(cells) + " \\\\")
if rows and rows[-1] == "\\midrule":
    rows.pop()
files["tab_agreement.tex"] = rows

# ---------- Bảng V: điểm trung bình theo nhóm (độ lệch so với người chấm 1) ----------
TIER_GROUPS = [
    [("Second rater", "Rater 2 (human)")],
    [("gpt-4o-mini (E1, P0)", "gpt-4o-mini, A (1 pass)"),
     ("gemini-3.1-flash-lite (E1, P0)", "gemini-3.1-flash-lite, A (1 pass)"),
     ("gpt-4o-mini A (3-run mean)", "gpt-4o-mini, A ($T$\\,=\\,0.7)"),
     ("gpt-4o-mini B (3-run mean)", "gpt-4o-mini, B ($T$\\,=\\,0)"),
     ("gpt-6.1-sol A (3-run mean)", "gpt-6.1-sol, A"),
     ("gpt-6-astra A (3-run mean)", "gpt-6-astra, A"),
     ("qwen2.5-7b-ctx8k A (3-run mean)", "Qwen2.5-7B, A")],
    [("gpt-4o-mini D (3-run mean)", "gpt-4o-mini, D"),
     ("gpt-4o-mini E (3-run mean)", "gpt-4o-mini, E (deployed)"),
     ("gpt-6.1-sol C (3-run mean)", "gpt-6.1-sol, C"),
     ("qwen2.5-7b-ctx8k E (3-run mean)", "Qwen2.5-7B, E")],
    [("heuristic", "Heuristic scorer")],
]
ref = d["dataset"]["byTier"]
rows = ["Rater 1 (reference) & " + " & ".join(f(ref[k]["refMean"], 1) for k, _ in TIERS) + " \\\\"]
for group in TIER_GROUPS:
    present = [(n, lab) for n, lab in group if n in R]
    if not present:
        continue
    rows.append("\\midrule")
    for name, lab in present:
        t = R[name]["tiers"]
        rows.append(f"{lab} & " + " & ".join(f"{f(t[k]['meanScorer'], 1)} ({f(t[k]['bias'], 1, sign=True)})" for k, _ in TIERS) + " \\\\")
files["tab_tiers.tex"] = rows

# r trong nhóm kèm CI (dùng trong đoạn văn, in ra để đối chiếu)
within = {}
for name in ["gpt-4o-mini (E1, P0)", "gemini-3.1-flash-lite (E1, P0)", "heuristic", "Second rater"]:
    if name in R:
        within[name] = {k: (R[name]["tiers"][k]["r"], R[name]["tiers"][k]["rCi"]) for k, _ in TIERS}

# ---------- Bảng VI: ablation, độ ổn định, chi phí, hiệu chỉnh ----------
ABL = [("gpt-4o-mini", "A"), ("gpt-4o-mini", "B"), ("gpt-4o-mini", "C"), ("gpt-4o-mini", "D"), ("gpt-4o-mini", "E"),
       ("gpt-6.1-sol", "A"), ("gpt-6.1-sol", "C"), ("gpt-6-astra", "A"),
       ("qwen2.5-7b-ctx8k", "A"), ("qwen2.5-7b-ctx8k", "E")]
rows = []
shown_model = set()
for model, cfg in ABL:
    key = f"{model} {cfg}"
    if f"{key} (3-run mean)" not in R:
        continue
    res = R[f"{key} (3-run mean)"]
    # Bảng VI theo cách tính của KLTN: chỉ số của từng lần chấm, lấy trung bình ba lần (perRun)
    pr = res["perRun"]
    o = {"r": {"value": pr["r"]}, "mae": {"value": pr["mae"]}, "qwk": {"value": pr["qwk"]}, "bias": {"value": pr["bias"]}}
    st = d["stability"][key]
    cost = d["variantCost"][key]
    cal = {"maeLinearLoo": pr["maeLinearLoo"], "maeIsotonicLoo": pr["maeIsotonicLoo"]}
    avg = res["tiers"]["trung_binh"]
    label = MODEL_LABEL[model] if model not in shown_model else ""
    shown_model.add(model)
    usd = f(cost["usdPer1000Calls"], 3) if cost["usdPer1000Calls"] else "0$^{\\ast}$"
    cells = [label, cfg,
             f(o["r"]["value"], 3), f(o["mae"]["value"], 1), f(o["qwk"]["value"], 3), f(o["bias"]["value"], 1, sign=True),
             f"{f(avg['meanScorer'], 1)} ({f(avg['bias'], 1, sign=True)})", f(st["icc21"], 3), f"{st['itemsChanged']}/45",
             f(cost["latencyMeanMs"] / 1000, 1), usd,
             f"{f(cal['maeLinearLoo'], 1)} / {f(cal['maeIsotonicLoo'], 1)}"]
    rows.append(" & ".join(cells) + " \\\\")
    if (model, cfg) in (("gpt-4o-mini", "E"), ("gpt-6.1-sol", "C"), ("gpt-6-astra", "A")):
        rows.append("\\midrule")
if rows and rows[-1] == "\\midrule":
    rows.pop()
files["tab_ablation.tex"] = rows

# ---------- Bảng VII: so sánh theo cặp ----------
PAIR_LABEL = {
    ("gpt-4o-mini D (3-run mean)", "gpt-4o-mini A (3-run mean)"): "D vs.\\ A (4o-mini)",
    ("gpt-4o-mini C (3-run mean)", "gpt-4o-mini B (3-run mean)"): "C vs.\\ B (4o-mini)",
    ("gpt-4o-mini D (3-run mean)", "gpt-4o-mini C (3-run mean)"): "D vs.\\ C (4o-mini)",
    ("gpt-4o-mini E (3-run mean)", "gpt-4o-mini D (3-run mean)"): "E vs.\\ D (4o-mini)",
    ("gpt-6.1-sol C (3-run mean)", "gpt-6.1-sol A (3-run mean)"): "C vs.\\ A (6.1-sol)",
    ("gpt-4o-mini (E1, P0)", "gemini-3.1-flash-lite (E1, P0)"): "4o-mini vs.\\ Gemini",
    ("gpt-4o-mini (E1, P0)", "heuristic"): "4o-mini vs.\\ heuristic",
    ("qwen2.5-7b-ctx8k A (3-run mean)", "gpt-4o-mini A (3-run mean)"): "Qwen vs.\\ 4o-mini (A)",
    ("qwen2.5-7b-ctx8k E (3-run mean)", "gpt-4o-mini E (3-run mean)"): "Qwen vs.\\ 4o-mini (E)",
}
rows = []
for c in d["comparisons"]:
    lab = PAIR_LABEL.get((c["a"], c["b"]))
    if lab is None:
        continue
    m, r, w, h = c["maeDelta"], c["rDelta"], c["williams"], c["holm"]
    fam = h["family"]
    # "\\{}" để dấu [ của khoảng tin cậy không bị hiểu là tham số khoảng cách dòng của \\
    rows.append(f"{lab} & \\makecell{{{f(m['delta'], 1, sign=True)}\\\\{{}}{ci(m['ci'], 1)}}} & \\makecell{{{p_fmt(m['pTwoSided'])}\\\\{{}}({p_fmt(h['maeP'], fam)})}} & "
                f"\\makecell{{{f(r['delta'], 3, sign=True)}\\\\{{}}{ci(r['ci'], 3)}}} & \\makecell{{{p_fmt(w['p'])}\\\\{{}}({p_fmt(h['williamsP'], fam)})}} \\\\")
    rows.append("\\addlinespace[2pt]")
if rows and rows[-1].startswith("\\addlinespace"):
    rows.pop()
files["tab_pairs.tex"] = rows

# ---------- Bảng VIII: MAE và độ lệch nhóm Trung bình theo từng tham chiếu ----------
if EXTRA:
    REF_ROWS = [("gpt-4o-mini (E1, P0)", "gpt-4o-mini, A (1 pass)"),
                ("gemini-3.1-flash-lite (E1, P0)", "gemini, A (1 pass)"),
                ("gpt-4o-mini D (3-run mean)", "gpt-4o-mini, D"),
                ("gpt-4o-mini E (3-run mean)", "gpt-4o-mini, E"),
                ("gpt-6.1-sol C (3-run mean)", "gpt-6.1-sol, C"),
                ("qwen2.5-7b-ctx8k A (3-run mean)", "Qwen2.5-7B, A"),
                ("qwen2.5-7b-ctx8k E (3-run mean)", "Qwen2.5-7B, E"),
                ("heuristic", "Heuristic scorer")]
    srcs = [("R1", R), ("R2", EXTRA["R2"]), ("Mean", EXTRA["Mean"])]
    rows = []
    for name, lab in REF_ROWS:
        if not all(name in s for _, s in srcs):
            continue
        # Cấu hình chấm ba lần: MAE trung bình của ba lần (như Bảng VI); lượt một lần: MAE của lượt đó
        maes = [f(s[name]["perRun"]["mae"] if "perRun" in s[name] else s[name]["overall"]["mae"]["value"], 1) for _, s in srcs]
        gaps = [f(s[name]["tiers"]["trung_binh"]["bias"], 1, sign=True) for _, s in srcs]
        rows.append(f"{lab} & " + " & ".join(maes) + " & " + " & ".join(gaps) + " \\\\")
    files["tab_references.tex"] = rows

for name, lines in files.items():
    (OUT / name).write_text("% Sinh tự động bởi phan-tich/xuat_bang_latex.py, không sửa tay\n" + "\n".join(lines) + "\n", encoding="utf-8")

sys.stdout.reconfigure(encoding="utf-8")
print("Đã ghi:", ", ".join(sorted(files)))
print("r trong nhóm [CI]:", json.dumps(within, ensure_ascii=False))
