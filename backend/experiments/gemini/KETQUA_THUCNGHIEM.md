# KẾT QUẢ THỰC NGHIỆM ĐỘ ĐỒNG THUẬN NGƯỜI – AI (lượt gemini)

- Số mẫu: 45 cặp câu hỏi – câu trả lời; vị trí: Backend, Frontend, Data Analyst; loại: Technical, HR, Behavioral; cấp độ: Junior.
- Điểm tham chiếu: chấm tay theo rubric 5 tiêu chí, một người chấm.
- Bộ chấm tự động: mock (heuristic, tất định) và Gemini (mô hình gemini-3.1-flash-lite, chạy ngày 23/07/2026, temperature 0,7).
- Băng điểm rời rạc hóa cho QWK: [0;20], (20;40], (40;60], (60;80], (80;100].
- Thang diễn giải κ theo Landis và Koch (1977).

## 1. Bảng so sánh tổng hợp

| Cặp so sánh | Pearson r | Spearman ρ | MAE | QWK |
|---|---|---|---|---|
| Gemini vs Tham chiếu | 0.899 | 0.841 | 14.467 | 0.695 |
| Mock vs Tham chiếu | 0.9 | 0.837 | 11.344 | 0.762 |
| Gemini vs Mock | 0.89 | 0.803 | 13.887 | 0.774 |

## 2. Chi tiết từng cặp so sánh

### Gemini vs Tham chiếu

| Chỉ số | Giá trị | Nhận định |
|---|---|---|
| Pearson r (tổng điểm) | 0.899 | tương quan mạnh |
| Spearman ρ (tổng điểm) | 0.841 | tương quan mạnh |
| MAE (tổng điểm) | 14.467 | sai lệch trung bình 14.467 điểm trên thang 100 |
| QWK (Cohen's κ trọng số bậc hai, 5 băng điểm) | 0.695 | đồng thuận đáng kể |

| Tiêu chí | Pearson r | MAE |
|---|---|---|
| Kiến thức (scoreKnowledge, tối đa 30) | 0.888 | 4.133 |
| Tư duy & logic (scoreLogic, tối đa 20) | 0.877 | 2.933 |
| Giao tiếp (scoreCommunication, tối đa 20) | 0.89 | 3.044 |
| Tự tin (scoreConfidence, tối đa 15) | 0.902 | 2.356 |
| Tính thực tế (scorePractical, tối đa 15) | 0.897 | 2.489 |

### Mock vs Tham chiếu

| Chỉ số | Giá trị | Nhận định |
|---|---|---|
| Pearson r (tổng điểm) | 0.9 | tương quan rất mạnh |
| Spearman ρ (tổng điểm) | 0.837 | tương quan mạnh |
| MAE (tổng điểm) | 11.344 | sai lệch trung bình 11.344 điểm trên thang 100 |
| QWK (Cohen's κ trọng số bậc hai, 5 băng điểm) | 0.762 | đồng thuận đáng kể |

| Tiêu chí | Pearson r | MAE |
|---|---|---|
| Kiến thức (scoreKnowledge, tối đa 30) | 0.796 | 3.491 |
| Tư duy & logic (scoreLogic, tối đa 20) | 0.61 | 3.424 |
| Giao tiếp (scoreCommunication, tối đa 20) | 0.908 | 5.011 |
| Tự tin (scoreConfidence, tối đa 15) | 0.912 | 3.282 |
| Tính thực tế (scorePractical, tối đa 15) | 0.592 | 2.633 |

### Gemini vs Mock

| Chỉ số | Giá trị | Nhận định |
|---|---|---|
| Pearson r (tổng điểm) | 0.89 | tương quan mạnh |
| Spearman ρ (tổng điểm) | 0.803 | tương quan mạnh |
| MAE (tổng điểm) | 13.887 | sai lệch trung bình 13.887 điểm trên thang 100 |
| QWK (Cohen's κ trọng số bậc hai, 5 băng điểm) | 0.774 | đồng thuận đáng kể |

| Tiêu chí | Pearson r | MAE |
|---|---|---|
| Kiến thức (scoreKnowledge, tối đa 30) | 0.735 | 6.3 |
| Tư duy & logic (scoreLogic, tối đa 20) | 0.493 | 4.611 |
| Giao tiếp (scoreCommunication, tối đa 20) | 0.963 | 2.682 |
| Tự tin (scoreConfidence, tối đa 15) | 0.981 | 1.682 |
| Tính thực tế (scorePractical, tối đa 15) | 0.651 | 3.904 |

## 3. Điểm trung bình theo nhóm chất lượng

| Nhóm chất lượng | Số mẫu | Tham chiếu | Gemini | Mock |
|---|---|---|---|---|
| Tốt | 18 | 82.9 | 89.9 | 83.2 |
| Trung bình | 18 | 57.7 | 81.6 | 70.8 |
| Kém | 9 | 23.4 | 13 | 40.2 |
| Toàn bộ | 45 | 60.9 | 71.2 | 69.6 |

## 4. Năm mẫu Gemini lệch nhiều nhất so với tham chiếu

| Mẫu | Nhóm | Tham chiếu | Gemini | Chênh lệch | Câu hỏi |
|---|---|---|---|---|---|
| DA-TECH-03 | Trung bình | 57 | 92 | +35 | Khi nào nên dùng trung vị (median) thay vì trung bình (mean)? |
| FE-TECH-04 | Trung bình | 59 | 91 | +32 | CSS Flexbox dùng để làm gì? Nêu vài thuộc tính bạn hay dùng. |
| DA-HR-04 | Trung bình | 53 | 85 | +32 | Bạn kỳ vọng gì ở vị trí này trong 6 tháng đầu tiên? |
| FE-TECH-03 | Trung bình | 55 | 84 | +29 | Sự khác nhau giữa var, let và const trong JavaScript là gì? |
| FE-BEH-03 | Trung bình | 56 | 85 | +29 | Kể về một lần bạn phối hợp với backend để xử lý một vấn đề tích hợp API. |

## 6. Khoảng tin cậy bootstrap, tương quan trong từng nhóm và hiệu chỉnh tuyến tính

- Khoảng tin cậy 95% của Pearson r: bootstrap phân vị, 2000 lần lấy mẫu lại có hoàn lại, hạt giống 20261010.
- MAE sau hiệu chỉnh: hồi quy tuyến tính điểm tham chiếu theo điểm bộ chấm, đánh giá bằng kiểm định chéo leave-one-out.

| Chỉ số | Gemini | Mock |
|---|---|---|
| Pearson r (45 mẫu) | 0.899 | 0.9 |
| Khoảng tin cậy 95% của r | [0.822; 0.941] | [0.824; 0.945] |
| r trong nhóm Tốt (18 mẫu) | 0.443 | 0.171 |
| r trong nhóm Trung bình (18 mẫu) | 0.517 | 0.655 |
| r trong nhóm Kém (9 mẫu) | 0.75 | -0.256 |
| Độ lệch trung bình nhóm Tốt | 7.1 | 0.3 |
| Độ lệch trung bình nhóm Trung bình | 23.9 | 13.1 |
| Độ lệch trung bình nhóm Kém | -10.4 | 16.7 |
| Độ lệch trung bình so với tham chiếu | 10.3 | 8.7 |
| MAE gốc | 14.467 | 11.344 |
| MAE sau hiệu chỉnh tuyến tính (leave-one-out) | 8.654 | 8.014 |
