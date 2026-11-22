"""Vẽ Hình 2 và Hình 3 cho bài báo SSRC (nhãn tiếng Anh, font Times, chữ >= 8 pt).

Chạy từ thư mục gốc repo:  python "SSRC-II'2026/phan-tich/ve_hinh_bai_bao.py"
Đọc: backend/experiments/testset.json, backend/experiments/gpt-4o-mini/ketqua_cham.json,
      SSRC-II'2026/phan-tich/ket-qua/so_lieu_bai_bao.json
Ghi: SSRC-II'2026/bai-bao/hinh/fig2_agreement.pdf, fig3_bias_heatmap.pdf
"""
import json
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.colors import LinearSegmentedColormap, TwoSlopeNorm  # noqa: E402
from matplotlib.lines import Line2D  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
EXP = ROOT / "backend" / "experiments"
SOLIEU = ROOT / "SSRC-II'2026" / "phan-tich" / "ket-qua" / "so_lieu_bai_bao.json"
OUT = ROOT / "SSRC-II'2026" / "bai-bao" / "hinh"
OUT.mkdir(parents=True, exist_ok=True)

plt.rcParams.update({
    "font.family": "serif",
    "font.serif": ["Times New Roman", "STIXGeneral", "DejaVu Serif"],
    "mathtext.fontset": "stix",
    "font.size": 8,
    "axes.titlesize": 8,
    "axes.labelsize": 8,
    "xtick.labelsize": 8,
    "ytick.labelsize": 8,
    "legend.fontsize": 8,
    "axes.linewidth": 0.6,
    "xtick.major.width": 0.6,
    "ytick.major.width": 0.6,
    "pdf.fonttype": 42,
    "ps.fonttype": 42,
})

# 3 màu đầu của bảng màu phân loại (đã kiểm bằng validate_palette.js, --pairs all), kèm hình dạng điểm
TIERS = [("tot", "Good", "#2a78d6", "o"), ("trung_binh", "Average", "#eb6834", "s"), ("kem", "Poor", "#1baf7a", "^")]
INK = "#0b0b0b"
MUTED = "#6b6a66"
GRID = "#d9d8d3"

solieu = json.loads(SOLIEU.read_text(encoding="utf-8"))
rows = json.loads((EXP / "gpt-4o-mini" / "ketqua_cham.json").read_text(encoding="utf-8"))
testset = {t["id"]: t for t in json.loads((EXP / "testset.json").read_text(encoding="utf-8"))}
for r in rows:  # cùng điều kiện kiểm tra như phan_tich_bai_bao.mjs
    assert r["reference"]["total"] == testset[r["itemId"]]["referenceScores"]["total"], r["itemId"]


def fmt(v, sign=False):
    """Số 1 chữ số thập phân, dùng dấu trừ thật (U+2212) cho số âm."""
    txt = f"{v:+.1f}" if sign else f"{v:.1f}"
    return txt.replace("-", "−")


def style_axes(ax):
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    ax.spines["left"].set_color(MUTED)
    ax.spines["bottom"].set_color(MUTED)
    ax.tick_params(colors=INK, length=2.5)
    ax.grid(True, color=GRID, linewidth=0.4)
    ax.set_axisbelow(True)


def scatter_panel(ax, key, title, overall_r):
    ax.plot([0, 100], [0, 100], color=MUTED, linewidth=0.8, linestyle=(0, (4, 3)), zorder=1)
    for tier, label, color, marker in TIERS:
        sub = [r for r in rows if r["quality"] == tier]
        ax.scatter([r["reference"]["total"] for r in sub], [r[key]["total"] for r in sub], s=16, marker=marker,
                   facecolor=color, edgecolor="white", linewidth=0.5, label=label, zorder=3)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 102)
    ax.set_xticks(range(0, 101, 20))
    ax.set_yticks(range(0, 101, 20))
    ax.set_xlabel("Rater 1 score")
    ax.set_ylabel("Automatic score")
    ax.set_title(title, loc="left")
    ax.text(97, 4, f"$r$ = {overall_r:.3f}", ha="right", va="bottom", color=INK)
    style_axes(ax)


res_gpt = solieu["results"]["gpt-4o-mini (E1, P0)"]
res_heu = solieu["results"]["heuristic"]

fig, axes = plt.subplots(1, 3, figsize=(7.16, 2.45), constrained_layout=True)
scatter_panel(axes[0], "gpt", "(a) gpt-4o-mini, original prompt", res_gpt["overall"]["r"]["value"])
scatter_panel(axes[1], "mock", "(b) Heuristic scorer", res_heu["overall"]["r"]["value"])

# (c) Bland–Altman cho gpt-4o-mini lượt gốc
ax = axes[2]
ba = res_gpt["blandAltman"]
for tier, label, color, marker in TIERS:
    sub = [r for r in rows if r["quality"] == tier]
    ax.scatter([(r["gpt"]["total"] + r["reference"]["total"]) / 2 for r in sub],
               [r["gpt"]["total"] - r["reference"]["total"] for r in sub], s=16, marker=marker,
               facecolor=color, edgecolor="white", linewidth=0.5, zorder=3)
ax.axhline(0, color=MUTED, linewidth=0.6)
ax.axhline(ba["meanDiff"], color=INK, linewidth=0.9)
for v in ba["loa"]:
    ax.axhline(v, color=INK, linewidth=0.8, linestyle=(0, (4, 3)))
ax.text(1, ba["meanDiff"] + 1.2, f"mean {fmt(ba['meanDiff'], sign=True)}", va="bottom", color=INK)
ax.text(99, ba["loa"][1] + 1.2, f"+1.96 SD: {fmt(ba['loa'][1])}", ha="right", va="bottom", color=INK)
ax.text(99, ba["loa"][0] - 1.2, f"−1.96 SD: {fmt(ba['loa'][0])}", ha="right", va="top", color=INK)
ax.set_xlim(0, 100)
ax.set_ylim(-30, 45)
ax.set_xticks(range(0, 101, 20))
ax.set_xlabel("Mean of the two scores")
ax.set_ylabel("gpt-4o-mini − rater 1")
ax.set_title("(c) Bland–Altman, gpt-4o-mini", loc="left")
style_axes(ax)

handles = [Line2D([], [], linestyle="none", marker=m, markersize=5, markerfacecolor=c, markeredgecolor="white",
                  markeredgewidth=0.5, label=f"{lab} answers") for _, lab, c, m in TIERS]
handles.append(Line2D([], [], color=MUTED, linewidth=0.8, linestyle=(0, (4, 3)), label="$y = x$"))
fig.legend(handles=handles, loc="outside upper center", ncol=4, frameon=False, handletextpad=0.3, columnspacing=1.2)
fig.savefig(OUT / "fig2_agreement.pdf")
plt.close(fig)

# ---------- Hình 3: độ lệch có dấu theo tiêu chí × nhóm, cấu hình A và D (trung bình 3 lần chấm) ----------
CRIT = [("scoreKnowledge", "Knowl."), ("scoreLogic", "Reason."), ("scoreCommunication", "Comm."),
        ("scoreConfidence", "Conf."), ("scorePractical", "Pract.")]
PANELS = [("gpt-4o-mini A (3-run mean)", "(a) Config. A: original prompt"),
          ("gpt-4o-mini D (3-run mean)", "(b) Config. D: anchors + per-criterion analysis")]
cmap = LinearSegmentedColormap.from_list("div", ["#1c5cab", "#86b6ef", "#f0efec", "#f19a99", "#b83332"])
norm = TwoSlopeNorm(vmin=-30, vcenter=0, vmax=30)

fig, axes = plt.subplots(2, 1, figsize=(3.5, 2.75), constrained_layout=True)
for ax, (name, title) in zip(axes, PANELS):
    crit = solieu["results"][name]["criteria"]
    pct = [[crit[k]["biasByTierPctOfMax"][t] for k, _ in CRIT] for t, *_ in TIERS]
    pts = [[crit[k]["biasByTier"][t] for k, _ in CRIT] for t, *_ in TIERS]
    im = ax.imshow(pct, cmap=cmap, norm=norm, aspect="auto")
    for i in range(len(TIERS)):
        for j in range(len(CRIT)):
            ax.text(j, i, fmt(pts[i][j], sign=True), ha="center", va="center",
                    color="white" if abs(pct[i][j]) >= 18 else INK)
    ax.set_xticks(range(len(CRIT)), [lab for _, lab in CRIT])
    ax.set_yticks(range(len(TIERS)), [lab for _, lab, *_ in TIERS])
    ax.tick_params(length=0)
    for s in ax.spines.values():
        s.set_visible(False)
    ax.set_title(title, loc="left")
cb = fig.colorbar(im, ax=axes, shrink=0.9, pad=0.02, aspect=25)
cb.set_label("Signed bias (% of criterion maximum)")
cb.outline.set_visible(False)
cb.ax.tick_params(length=2)
fig.savefig(OUT / "fig3_bias_heatmap.pdf")
plt.close(fig)

sys.stdout.reconfigure(encoding="utf-8")
print("Đã ghi", OUT / "fig2_agreement.pdf", "và", OUT / "fig3_bias_heatmap.pdf")
