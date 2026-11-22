export const SCORING_EXAMPLES = [
  {
    level: 'Tốt',
    question: 'Bạn hiểu thế nào về cache và khi nào nên dùng cache trong ứng dụng web?',
    answer: 'Theo em, cache là lớp lưu tạm kết quả của những thao tác tốn kém để lần sau trả về ngay mà không phải tính lại. Đầu tiên em xác định dữ liệu nào đọc nhiều nhưng ít thay đổi, ví dụ danh mục sản phẩm hay cấu hình, vì đó là nơi cache có lợi nhất. Sau đó em chọn thời gian hết hạn và cách làm mới khi dữ liệu gốc thay đổi, vì nếu không cache sẽ trả dữ liệu cũ. Tuy nhiên với dữ liệu cần chính xác tức thời như số dư tài khoản thì em không cache. Trong đồ án bán hàng, em đặt Redis trước truy vấn danh mục với thời gian hết hạn năm phút, thời gian phản hồi trang chủ giảm từ 900 mili giây xuống khoảng 120 mili giây.',
    scores: { scoreKnowledge: 26, scoreLogic: 17, scoreCommunication: 16, scoreConfidence: 12, scorePractical: 13 },
    reason: 'Đúng trọng tâm, có trình tự, nêu được trường hợp không nên dùng và có ví dụ dự án kèm số đo cụ thể nên mọi tiêu chí ở mức Xuất sắc.',
  },
  {
    level: 'Trung bình',
    question: 'Git merge và git rebase khác nhau như thế nào?',
    answer: 'Merge là gộp hai nhánh lại và tạo ra một commit gộp, còn rebase là đưa các commit của nhánh mình lên đầu nhánh kia nên lịch sử nhìn thẳng hàng hơn. Merge thì an toàn và giữ nguyên lịch sử, rebase thì gọn hơn nhưng không nên dùng trên nhánh đã đẩy lên chung. Em có dùng cả hai trong bài tập nhóm ở trường nhưng chủ yếu là merge theo hướng dẫn.',
    scores: { scoreKnowledge: 16, scoreLogic: 11, scoreCommunication: 12, scoreConfidence: 9, scorePractical: 7 },
    reason: 'Ý chính đúng và diễn đạt trôi chảy, nhưng chỉ dừng ở mức định nghĩa, không giải thích vì sao, không có tình huống cụ thể hay kết quả; trôi chảy không bù được cho thiếu chiều sâu và dẫn chứng nên Kiến thức ở đầu mức Khá, các tiêu chí còn lại ở mức Trung bình đến đầu Khá.',
  },
  {
    level: 'Kém',
    question: 'Vì sao bạn muốn làm việc ở vị trí này?',
    answer: 'Dạ ờ… em cũng chưa nghĩ kỹ lắm ạ. Kiểu như em học ngành này thì ra trường em xin việc đúng ngành thôi ạ. Ừm… chắc là làm rồi sẽ biết mình có hợp không ạ.',
    scores: { scoreKnowledge: 6, scoreLogic: 4, scoreCommunication: 6, scoreConfidence: 4, scorePractical: 3 },
    reason: 'Không có nội dung trả lời câu hỏi, nhiều từ đệm, câu do dự và không có dẫn chứng nào nên mọi tiêu chí ở mức Kém.',
  },
];
