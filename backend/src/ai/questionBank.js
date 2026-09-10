// Ngân hàng câu hỏi cho provider mock.
// Câu hỏi kỹ thuật chia theo vị trí; HR/Behavioral/English dùng chung.

const technicalByPosition = {
  Backend: [
    'Hãy giải thích cơ chế Dependency Injection và lợi ích của nó.',
    'REST API khác GraphQL ở những điểm nào? Khi nào nên dùng mỗi loại?',
    'Vì sao cần đánh Index trong cơ sở dữ liệu? Đánh Index sai có thể gây hại gì?',
    'Trình bày sự khác nhau giữa SQL và NoSQL, cho ví dụ tình huống sử dụng.',
    'Làm thế nào để xử lý đồng thời nhiều request và tránh race condition?',
    'Bạn thiết kế hệ thống chịu tải cao như thế nào (caching, load balancing)?',
  ],
  Frontend: [
    'Virtual DOM là gì và vì sao React dùng nó?',
    'Phân biệt useMemo, useCallback và useEffect trong React.',
    'Làm thế nào để tối ưu hiệu năng tải trang cho một ứng dụng web?',
    'Giải thích cơ chế reactivity và quản lý state trong ứng dụng frontend.',
    'CSS Flexbox khác Grid như thế nào? Khi nào dùng cái nào?',
    'Bạn xử lý khả năng truy cập (accessibility) và responsive ra sao?',
  ],
  'Data Analyst': [
    'Quy trình làm sạch dữ liệu của bạn gồm những bước nào?',
    'Giải thích sự khác nhau giữa tương quan (correlation) và nhân quả (causation).',
    'Bạn dùng những chỉ số nào để đánh giá một chiến dịch kinh doanh?',
    'JOIN trong SQL gồm những loại nào? Cho ví dụ INNER và LEFT JOIN.',
    'Làm sao để trình bày một insight phức tạp cho người không chuyên?',
    'Bạn xử lý dữ liệu thiếu (missing data) như thế nào?',
  ],
  Tester: [
    'Phân biệt kiểm thử hộp đen và hộp trắng.',
    'Một test case tốt cần có những thành phần gì?',
    'Khi nào nên tự động hoá kiểm thử, khi nào nên kiểm thử thủ công?',
    'Giải thích quy trình từ khi phát hiện bug đến khi bug được đóng.',
    'Bạn ưu tiên kiểm thử những phần nào khi thời gian hạn chế?',
    'Phân biệt smoke test, regression test và sanity test.',
  ],
  default: [
    'Hãy mô tả một dự án bạn tâm đắc và vai trò của bạn trong đó.',
    'Bạn tiếp cận một bài toán mới hoàn toàn như thế nào?',
    'Công nghệ nào bạn đang muốn học và vì sao?',
    'Hãy kể về một lần bạn sửa một lỗi khó. Bạn đã làm gì?',
    'Bạn đánh giá chất lượng công việc của mình dựa trên điều gì?',
    'Theo bạn, điều gì làm nên một sản phẩm phần mềm tốt?',
  ],
};

const hr = [
  'Bạn hãy giới thiệu ngắn gọn về bản thân.',
  'Vì sao bạn ứng tuyển vào vị trí này?',
  'Điểm mạnh và điểm yếu lớn nhất của bạn là gì?',
  'Bạn mong muốn mức lương và lộ trình phát triển như thế nào?',
  'Bạn hình dung mình ở đâu sau 3 năm nữa?',
  'Vì sao chúng tôi nên chọn bạn thay vì ứng viên khác?',
];

const behavioral = [
  'Hãy kể về một lần bạn làm việc nhóm và gặp xung đột. Bạn đã xử lý ra sao?',
  'Kể về một lần bạn chịu áp lực deadline lớn và cách bạn vượt qua.',
  'Bạn làm gì khi bất đồng quan điểm với quản lý của mình?',
  'Hãy kể về một thất bại và bài học bạn rút ra.',
  'Bạn ưu tiên công việc như thế nào khi có quá nhiều việc cùng lúc?',
  'Kể về một lần bạn chủ động đề xuất cải tiến cho công việc.',
];

const english = [
  'Please introduce yourself and your background in English.',
  'Describe a project you are proud of and your role in it.',
  'What are your strengths and how do they fit this position?',
  'Tell me about a challenge you faced at work and how you solved it.',
  'Where do you see yourself in the next few years?',
  'Why are you interested in working with our company?',
];

const englishByPosition = {
  Backend: [
    'Explain how you would design a scalable REST API for a high-traffic application.',
    'How do you ensure data consistency when multiple services write to the same database?',
  ],
  Frontend: [
    'How do you optimize the loading performance of a large single-page application?',
    'Describe how you manage application state in a complex frontend project.',
  ],
  'Data Analyst': [
    'Walk me through your process of cleaning and validating a messy dataset.',
    'How would you present a complex data insight to non-technical stakeholders?',
  ],
  Tester: [
    'How do you decide which test cases should be automated first?',
    'Describe your process from finding a bug to verifying its fix.',
  ],
  Fullstack: [
    'How do you keep the frontend and backend of an application well integrated?',
    'Describe a technical decision you made that affected both client and server code.',
  ],
  Mobile: [
    'How do you handle offline support and data synchronization in a mobile app?',
    'What do you consider when optimizing battery and memory usage in mobile apps?',
  ],
};

export function getQuestionBank(type, position) {
  switch (type) {
    case 'HR':
      return hr;
    case 'Behavioral':
      return behavioral;
    case 'English':
      return [...english, ...(englishByPosition[position] || [])];
    case 'Technical':
    default:
      return technicalByPosition[position] || technicalByPosition.default;
  }
}

export function listAllBankEntries(positions, levels) {
  const entries = [];
  for (const position of positions) {
    for (const level of levels) {
      const push = (type, language, contents) => {
        for (const content of contents) {
          entries.push({ position, level, type, content, language });
        }
      };
      push('HR', 'vi', hr);
      push('Behavioral', 'vi', behavioral);
      push('Technical', 'vi', technicalByPosition[position] || technicalByPosition.default);
      push('English', 'en', [...english, ...(englishByPosition[position] || [])]);
    }
  }
  return entries;
}
