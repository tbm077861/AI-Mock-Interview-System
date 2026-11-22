# THỬ NGHIỆM BIẾN THỂ PROMPT CHẤM ĐIỂM (TN1)

- Mô hình gpt-6-astra; 45 mẫu trong testset.json; mỗi cấu hình chấm lặp 3 lần.
- r, ρ, MAE, QWK là trung bình của các lần chấm, mỗi lần tính trên 45 mẫu so với điểm tham chiếu.
- SD giữa các lần: độ lệch chuẩn điểm tổng của cùng một mẫu qua các lần chấm, lấy trung bình trên 45 mẫu.
- ICC: hệ số tương quan nội lớp ICC(2,1), đồng thuận tuyệt đối giữa các lần chấm.
- Chi phí tính theo giá 10 USD (đầu vào) và 50 USD (đầu ra) cho một triệu token.

| Cấu hình | r | ρ | MAE | QWK | Điểm nhóm Tốt | Điểm nhóm TB | Điểm nhóm Kém | SD giữa các lần | ICC | Độ trễ TB (ms) | Token vào/ra | USD/1000 lời gọi |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A. Gốc, temperature 0,7 | 0.9 | 0.837 | 10.467 | 0.728 | 85.4 | 78.9 | 20.3 | 0.93 | 0.998 | 9789 | 1107/259 | 24.037 |
| Tham chiếu (người chấm) | – | – | – | – | 82.9 | 57.7 | 23.4 | – | – | – | – | – |

| Cấu hình | MAE nhóm Tốt | MAE nhóm TB | MAE nhóm Kém | Số mẫu đổi điểm giữa các lần | Biên độ lớn nhất |
|---|---|---|---|---|---|
| A. Gốc, temperature 0,7 | 3.2 | 21.2 | 3.3 | 39/45 | 6 |
