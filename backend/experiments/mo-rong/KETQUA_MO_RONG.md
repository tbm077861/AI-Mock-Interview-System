# THỰC NGHIỆM TRÊN BỘ MẪU MỞ RỘNG 360 CẶP

- Bộ mẫu do mô hình ngôn ngữ sinh theo thiết kế: 6 vị trí × 3 cấp độ × 4 hình thức × 5 câu (2 tốt, 2 trung bình, 1 kém). Không có điểm người chấm.
- Độ chính xác xếp cặp: tỷ lệ cặp mẫu khác nhóm mà mẫu thuộc nhóm cao hơn được điểm cao hơn (0,5 là ngẫu nhiên, 1 là tách hoàn toàn).
- Tham chiếu mô hình mạnh: gpt-6.1-sol_A.

| Lượt chấm | Tốt | Trung bình | Kém | ρ với nhóm | Xếp cặp đúng | r với mô hình mạnh | MAE | QWK | Độ lệch | Độ trễ (ms) | USD/1000 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| gpt-4o-mini_A | 93.5 | 74 | 31 | 0.928 | 0.998 | 0.961 | 6.011 | 0.944 | 3.9 | 1969 | 0.242 |
| gpt-4o-mini_B | 93.5 | 73.8 | 31.1 | 0.93 | 0.999 | 0.961 | 5.922 | 0.947 | 3.9 | 1886 | 0.241 |
| gpt-4o-mini_D | 96.6 | 66.1 | 24.9 | 0.933 | 1 | 0.942 | 7.9 | 0.929 | 0.8 | 2915 | 0.428 |
| gpt-6.1-sol_A | 89.7 | 69.5 | 27.8 | 0.927 | 0.998 | – | – | – | – | 6934 | 4.968 |

## gpt-4o-mini_A theo hình thức

| Nhóm | Số mẫu | Tốt | Trung bình | Kém | Xếp cặp đúng |
|---|---|---|---|---|---|
| Behavioral | 90 | 94.6 | 71.3 | 25.8 | 1 |
| English | 90 | 93.8 | 74.6 | 32.9 | 0.997 |
| HR | 90 | 93.2 | 74.1 | 30.4 | 1 |
| Technical | 90 | 92.4 | 75.9 | 34.9 | 0.997 |

## gpt-4o-mini_A theo cấp độ

| Nhóm | Số mẫu | Tốt | Trung bình | Kém | Xếp cặp đúng |
|---|---|---|---|---|---|
| Fresher | 120 | 91.4 | 73.5 | 30.9 | 0.996 |
| Junior | 120 | 91.6 | 73.2 | 29.8 | 0.999 |
| Senior | 120 | 97.5 | 75.2 | 32.5 | 1 |

## gpt-4o-mini_A theo vị trí

| Nhóm | Số mẫu | Tốt | Trung bình | Kém | Xếp cặp đúng |
|---|---|---|---|---|---|
| Backend | 60 | 94.2 | 75.5 | 31.3 | 0.998 |
| Data Analyst | 60 | 92.5 | 75 | 30.8 | 0.996 |
| Frontend | 60 | 93.5 | 70.7 | 29.7 | 1 |
| Fullstack | 60 | 91.5 | 74.7 | 33.9 | 0.999 |
| Mobile | 60 | 94.3 | 73.3 | 31.1 | 0.996 |
| Tester | 60 | 95 | 74.6 | 29.4 | 1 |
