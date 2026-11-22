# THỬ NGHIỆM BIẾN THỂ PROMPT CHẤM ĐIỂM (TN1)

- Mô hình gpt-6.1-sol; 45 mẫu trong testset.json; mỗi cấu hình chấm lặp 3 lần.
- r, ρ, MAE, QWK là trung bình của các lần chấm, mỗi lần tính trên 45 mẫu so với điểm tham chiếu.
- SD giữa các lần: độ lệch chuẩn điểm tổng của cùng một mẫu qua các lần chấm, lấy trung bình trên 45 mẫu.
- ICC: hệ số tương quan nội lớp ICC(2,1), đồng thuận tuyệt đối giữa các lần chấm.
- Chi phí tính theo giá 2 USD (đầu vào) và 10 USD (đầu ra) cho một triệu token.

| Cấu hình | r | ρ | MAE | QWK | Điểm nhóm Tốt | Điểm nhóm TB | Điểm nhóm Kém | SD giữa các lần | ICC | Độ trễ TB (ms) | Token vào/ra | USD/1000 lời gọi |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A. Gốc, temperature 0,7 | 0.902 | 0.848 | 10.941 | 0.721 | 85 | 78.1 | 16.2 | 0.78 | 0.999 | 6515 | 1107/250 | 4.719 |
| C. B + 3 ví dụ neo điểm | 0.922 | 0.885 | 8.311 | 0.813 | 82 | 71.6 | 15.6 | 0.837 | 0.998 | 6697 | 1798/254 | 6.14 |
| Tham chiếu (người chấm) | – | – | – | – | 82.9 | 57.7 | 23.4 | – | – | – | – | – |

| Cấu hình | MAE nhóm Tốt | MAE nhóm TB | MAE nhóm Kém | Số mẫu đổi điểm giữa các lần | Biên độ lớn nhất |
|---|---|---|---|---|---|
| A. Gốc, temperature 0,7 | 3.3 | 20.4 | 7.2 | 36/45 | 6 |
| C. B + 3 ví dụ neo điểm | 2.9 | 13.9 | 7.9 | 38/45 | 4 |
