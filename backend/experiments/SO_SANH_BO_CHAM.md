# SO SÁNH CÁC BỘ CHẤM TRÊN CÙNG 45 MẪU

| Bộ chấm | Lượt chạy | Pearson r | Spearman ρ | MAE | QWK | Điểm TB (tham chiếu 60.9) |
|---|---|---|---|---|---|---|
| GPT (gpt-4o-mini) | 31/07/2026 | 0.904 | 0.865 | 12.711 | 0.74 | 69.7 |
| Gemini (gemini-3.1-flash-lite) | 23/07/2026 | 0.899 | 0.841 | 14.467 | 0.695 | 71.2 |
| Mock (heuristic) | chấm lại offline | 0.9 | 0.837 | 11.344 | 0.762 | 69.6 |

Ghi chú: mock là heuristic tất định nên cho cùng một điểm ở mọi lượt chạy.

Tương quan giữa điểm GPT và Gemini trên cùng 45 mẫu: r = 0.987, MAE = 3.889.
