# THỬ NGHIỆM BIẾN THỂ PROMPT CHẤM ĐIỂM (TN1)

- Mô hình qwen2.5-7b-ctx8k; 45 mẫu trong testset.json; mỗi cấu hình chấm lặp 3 lần.
- r, ρ, MAE, QWK là trung bình của các lần chấm, mỗi lần tính trên 45 mẫu so với điểm tham chiếu.
- SD giữa các lần: độ lệch chuẩn điểm tổng của cùng một mẫu qua các lần chấm, lấy trung bình trên 45 mẫu.
- ICC: hệ số tương quan nội lớp ICC(2,1), đồng thuận tuyệt đối giữa các lần chấm.
- Mô hình chạy trên máy, không tính phí API (cột USD bằng 0).

| Cấu hình | r | ρ | MAE | QWK | Điểm nhóm Tốt | Điểm nhóm TB | Điểm nhóm Kém | SD giữa các lần | ICC | Độ trễ TB (ms) | Token vào/ra | USD/1000 lời gọi |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A. Gốc, temperature 0,7 | 0.862 | 0.735 | 9.444 | 0.759 | 77 | 70.3 | 20.4 | 4.211 | 0.951 | 3511 | 1120/151 | 0 |
| E. D + bọc thẻ answer (mặc định) | 0.87 | 0.745 | 8.948 | 0.688 | 70.6 | 64 | 25 | 0.539 | 0.995 | 3882 | 1993/190 | 0 |
| Tham chiếu (người chấm) | – | – | – | – | 82.9 | 57.7 | 23.4 | – | – | – | – | – |

| Cấu hình | MAE nhóm Tốt | MAE nhóm TB | MAE nhóm Kém | Số mẫu đổi điểm giữa các lần | Biên độ lớn nhất |
|---|---|---|---|---|---|
| A. Gốc, temperature 0,7 | 7.3 | 12.7 | 5.9 | 44/45 | 20 |
| E. D + bọc thẻ answer (mặc định) | 12.6 | 8.1 | 3.1 | 8/45 | 8 |
