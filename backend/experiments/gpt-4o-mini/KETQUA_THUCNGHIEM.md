# KẾT QUẢ THỰC NGHIỆM ĐỘ ĐỒNG THUẬN NGƯỜI – AI (lượt gpt-4o-mini)

- Số mẫu: 45 cặp câu hỏi – câu trả lời; vị trí: Backend, Frontend, Data Analyst; loại: Technical, HR, Behavioral; cấp độ: Junior.
- Điểm tham chiếu: chấm tay theo rubric 5 tiêu chí, một người chấm.
- Bộ chấm tự động: mock (heuristic, tất định) và GPT (mô hình gpt-4o-mini, chạy ngày 31/07/2026, temperature 0,7).
- Băng điểm rời rạc hóa cho QWK: [0;20], (20;40], (40;60], (60;80], (80;100].
- Thang diễn giải κ theo Landis và Koch (1977).

## 1. Bảng so sánh tổng hợp

| Cặp so sánh | Pearson r | Spearman ρ | MAE | QWK |
|---|---|---|---|---|
| GPT vs Tham chiếu | 0.904 | 0.865 | 12.711 | 0.74 |
| Mock vs Tham chiếu | 0.9 | 0.837 | 11.344 | 0.762 |
| GPT vs Mock | 0.891 | 0.777 | 12.451 | 0.792 |

## 2. Chi tiết từng cặp so sánh

### GPT vs Tham chiếu

| Chỉ số | Giá trị | Nhận định |
|---|---|---|
| Pearson r (tổng điểm) | 0.904 | tương quan rất mạnh |
| Spearman ρ (tổng điểm) | 0.865 | tương quan mạnh |
| MAE (tổng điểm) | 12.711 | sai lệch trung bình 12.711 điểm trên thang 100 |
| QWK (Cohen's κ trọng số bậc hai, 5 băng điểm) | 0.74 | đồng thuận đáng kể |

| Tiêu chí | Pearson r | MAE |
|---|---|---|
| Kiến thức (scoreKnowledge, tối đa 30) | 0.901 | 4.022 |
| Tư duy & logic (scoreLogic, tối đa 20) | 0.897 | 2.778 |
| Giao tiếp (scoreCommunication, tối đa 20) | 0.897 | 2.556 |
| Tự tin (scoreConfidence, tối đa 15) | 0.907 | 1.933 |
| Tính thực tế (scorePractical, tối đa 15) | 0.848 | 2.133 |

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

### GPT vs Mock

| Chỉ số | Giá trị | Nhận định |
|---|---|---|
| Pearson r (tổng điểm) | 0.891 | tương quan mạnh |
| Spearman ρ (tổng điểm) | 0.777 | tương quan mạnh |
| MAE (tổng điểm) | 12.451 | sai lệch trung bình 12.451 điểm trên thang 100 |
| QWK (Cohen's κ trọng số bậc hai, 5 băng điểm) | 0.792 | đồng thuận đáng kể |

| Tiêu chí | Pearson r | MAE |
|---|---|---|
| Kiến thức (scoreKnowledge, tối đa 30) | 0.762 | 6.287 |
| Tư duy & logic (scoreLogic, tối đa 20) | 0.474 | 4.589 |
| Giao tiếp (scoreCommunication, tối đa 20) | 0.951 | 3.056 |
| Tự tin (scoreConfidence, tối đa 15) | 0.97 | 2.282 |
| Tính thực tế (scorePractical, tối đa 15) | 0.62 | 3.522 |

## 3. Điểm trung bình theo nhóm chất lượng

| Nhóm chất lượng | Số mẫu | Tham chiếu | GPT | Mock |
|---|---|---|---|---|
| Tốt | 18 | 82.9 | 87.7 | 83.2 |
| Trung bình | 18 | 57.7 | 79.7 | 70.8 |
| Kém | 9 | 23.4 | 13.9 | 40.2 |
| Toàn bộ | 45 | 60.9 | 69.7 | 69.6 |

## 4. Năm mẫu GPT lệch nhiều nhất so với tham chiếu

| Mẫu | Nhóm | Tham chiếu | GPT | Chênh lệch | Câu hỏi |
|---|---|---|---|---|---|
| DA-BEH-03 | Trung bình | 55 | 85 | +30 | Kể về một lần bạn phải trình bày kết quả phân tích cho người không rành về số liệu. |
| FE-TECH-04 | Trung bình | 59 | 88 | +29 | CSS Flexbox dùng để làm gì? Nêu vài thuộc tính bạn hay dùng. |
| FE-BEH-03 | Trung bình | 56 | 85 | +29 | Kể về một lần bạn phối hợp với backend để xử lý một vấn đề tích hợp API. |
| DA-TECH-03 | Trung bình | 57 | 84 | +27 | Khi nào nên dùng trung vị (median) thay vì trung bình (mean)? |
| DA-HR-04 | Trung bình | 53 | 80 | +27 | Bạn kỳ vọng gì ở vị trí này trong 6 tháng đầu tiên? |

## 6. Khoảng tin cậy bootstrap, tương quan trong từng nhóm và hiệu chỉnh tuyến tính

- Khoảng tin cậy 95% của Pearson r: bootstrap phân vị, 2000 lần lấy mẫu lại có hoàn lại, hạt giống 20261010.
- MAE sau hiệu chỉnh: hồi quy tuyến tính điểm tham chiếu theo điểm bộ chấm, đánh giá bằng kiểm định chéo leave-one-out.

| Chỉ số | GPT | Mock |
|---|---|---|
| Pearson r (45 mẫu) | 0.904 | 0.9 |
| Khoảng tin cậy 95% của r | [0.836; 0.944] | [0.827; 0.948] |
| r trong nhóm Tốt (18 mẫu) | 0.554 | 0.171 |
| r trong nhóm Trung bình (18 mẫu) | 0.658 | 0.655 |
| r trong nhóm Kém (9 mẫu) | 0.221 | -0.256 |
| Độ lệch trung bình nhóm Tốt | 4.8 | 0.3 |
| Độ lệch trung bình nhóm Trung bình | 22 | 13.1 |
| Độ lệch trung bình nhóm Kém | -9.6 | 16.7 |
| Độ lệch trung bình so với tham chiếu | 8.8 | 8.7 |
| MAE gốc | 12.711 | 11.344 |
| MAE sau hiệu chỉnh tuyến tính (leave-one-out) | 8.747 | 8.014 |
