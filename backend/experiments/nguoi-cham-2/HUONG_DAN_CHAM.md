# HƯỚNG DẪN CHẤM MÙ CHO NGƯỜI CHẤM THỨ HAI

1. Mở tệp `phieu_cham_mu.csv` bằng Excel hoặc Google Sheets. Mỗi dòng là một cặp câu hỏi và câu trả lời của ứng viên.
2. Thứ tự các dòng đã được xáo trộn và mã phiếu không cho biết nhóm chất lượng. Người chấm không được xem điểm của AI, điểm của người chấm thứ nhất hay tệp `khoa_ma_phieu.json`.
3. Với mỗi dòng, đọc câu hỏi và câu trả lời, chọn mức phù hợp nhất cho từng tiêu chí theo rubric bên dưới rồi điền một số trong khoảng điểm của mức đó vào năm cột điểm. Không cần điền điểm tổng.
4. Lưu lại đúng định dạng CSV với tên `phieu_cham_mu_da_cham.csv` trong cùng thư mục rồi chạy `npm run exp:nguoicham`.

```
RUBRIC CHẤM ĐIỂM (tổng tối đa 100):

1) scoreKnowledge — Kiến thức chuyên môn (0–30):
- Xuất sắc (24–30): trả lời đúng trọng tâm, khái niệm chính xác, có chiều sâu, nêu được cả trường hợp biên hoặc so sánh các phương án.
- Khá (16–23): nắm đúng kiến thức cốt lõi, còn thiếu chiều sâu hoặc bỏ sót một vài ý phụ.
- Trung bình (8–15): hiểu bề mặt, có ý đúng nhưng chung chung, lẫn lộn thuật ngữ hoặc thiếu ý quan trọng.
- Kém (0–7): sai kiến thức căn bản, lạc đề, hoặc gần như không có nội dung chuyên môn.

2) scoreLogic — Tư duy và logic (0–20):
- Xuất sắc (16–20): lập luận mạch lạc theo trình tự rõ (vấn đề → phân tích → kết luận), biết cân nhắc ưu nhược điểm.
- Khá (11–15): có mạch lập luận nhưng đôi chỗ nhảy ý hoặc thiếu bước giải thích trung gian.
- Trung bình (6–10): ý rời rạc, liệt kê không theo trình tự, ít giải thích vì sao.
- Kém (0–5): không có lập luận, trả lời cụt hoặc mâu thuẫn nội tại.

3) scoreCommunication — Giao tiếp (0–20):
- Xuất sắc (16–20): diễn đạt trôi chảy, câu cú rõ ràng, độ dài hợp lý, dễ theo dõi, biết mở–thân–kết.
- Khá (11–15): diễn đạt hiểu được, đôi chỗ dài dòng hoặc lủng củng nhẹ.
- Trung bình (6–10): câu tối nghĩa, quá ngắn hoặc lan man khiến người nghe khó nắm ý chính.
- Kém (0–5): diễn đạt rất kém, gần như không truyền đạt được thông tin.

4) scoreConfidence — Tự tin (0–15), đánh giá qua ngôn ngữ:
- Xuất sắc (12–15): giọng văn quyết đoán, khẳng định rõ quan điểm ("tôi sẽ", "cách tốt nhất là"), cấu trúc chắc chắn, không từ đệm.
- Khá (8–11): nhìn chung chắc chắn, thỉnh thoảng rào đón nhẹ ("có lẽ", "chắc là") hoặc 1–2 từ đệm.
- Trung bình (4–7): nhiều từ đệm ("ờ", "à", "kiểu như", "um"), câu do dự, vòng vo, hay tự phủ định.
- Kém (0–3): rất do dự, đầy từ đệm, câu bỏ lửng, thể hiện không nắm được điều mình nói.

5) scorePractical — Tính thực tế (0–15):
- Xuất sắc (12–15): có ví dụ hoặc trải nghiệm dự án cụ thể, nêu bối cảnh, hành động và kết quả đo được.
- Khá (8–11): có nhắc ví dụ hoặc kinh nghiệm nhưng còn sơ lược, thiếu kết quả cụ thể.
- Trung bình (4–7): chỉ nói lý thuyết chung, ví dụ mơ hồ kiểu "trong dự án của tôi" mà không có chi tiết.
- Kém (0–3): hoàn toàn không có yếu tố thực tế hoặc ví dụ sai lệch.

Nguyên tắc: chấm độc lập từng tiêu chí đúng khoảng điểm của mức phù hợp nhất; câu trả lời rỗng hoặc vô nghĩa nhận điểm ở mức Kém; không cộng điểm thương cảm.
```
