# THỬ NGHIỆM BIẾN THỂ PROMPT CHẤM ĐIỂM (TN1)

- Mô hình gpt-4o-mini; 45 mẫu trong testset.json; mỗi cấu hình chấm lặp 3 lần.
- r, ρ, MAE, QWK là trung bình của các lần chấm, mỗi lần tính trên 45 mẫu so với điểm tham chiếu.
- SD giữa các lần: độ lệch chuẩn điểm tổng của cùng một mẫu qua các lần chấm, lấy trung bình trên 45 mẫu.
- ICC: hệ số tương quan nội lớp ICC(2,1), đồng thuận tuyệt đối giữa các lần chấm.
- Chi phí tính theo giá 0.15 USD (đầu vào) và 0.6 USD (đầu ra) cho một triệu token.

| Cấu hình | r | ρ | MAE | QWK | Điểm nhóm Tốt | Điểm nhóm TB | Điểm nhóm Kém | SD giữa các lần | ICC | Độ trễ TB (ms) | Token vào/ra | USD/1000 lời gọi |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A. Gốc, temperature 0,7 | 0.908 | 0.888 | 12.363 | 0.762 | 87.4 | 78.9 | 13.7 | 1.491 | 0.996 | 1787 | 1108/115 | 0.235 |
| B. Temperature 0 | 0.904 | 0.874 | 12.2 | 0.738 | 87.1 | 79.1 | 14 | 0.457 | 0.999 | 1775 | 1108/114 | 0.235 |
| C. B + 3 ví dụ neo điểm | 0.911 | 0.86 | 11.659 | 0.724 | 87.7 | 78.6 | 18.1 | 0.65 | 0.998 | 1807 | 1799/116 | 0.339 |
| D. C + phân tích từng tiêu chí | 0.942 | 0.887 | 11.585 | 0.826 | 89.6 | 70.3 | 11.7 | 1.969 | 0.988 | 2737 | 1864/231 | 0.418 |
| E. D + bọc thẻ answer (mặc định) | 0.928 | 0.865 | 13.696 | 0.788 | 92.5 | 73.5 | 11.9 | 1.55 | 0.994 | 3915 | 1953/225 | 0.428 |
| Tham chiếu (người chấm) | – | – | – | – | 82.9 | 57.7 | 23.4 | – | – | – | – | – |

| Cấu hình | MAE nhóm Tốt | MAE nhóm TB | MAE nhóm Kém | Số mẫu đổi điểm giữa các lần | Biên độ lớn nhất |
|---|---|---|---|---|---|
| A. Gốc, temperature 0,7 | 4.7 | 21.2 | 9.7 | 40/45 | 10 |
| B. Temperature 0 | 4.3 | 21.5 | 9.4 | 17/45 | 6 |
| C. B + 3 ví dụ neo điểm | 5.5 | 21 | 5.3 | 19/45 | 7 |
| D. C + phân tích từng tiêu chí | 9.7 | 12.6 | 11.7 | 33/45 | 21 |
| E. D + bọc thẻ answer (mặc định) | 12.6 | 15.9 | 11.5 | 29/45 | 19 |
