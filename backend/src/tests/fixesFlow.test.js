const BASE = process.env.BASE || 'http://localhost:4300';
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@phongvan.ai';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Admin@123';
let pass = 0;
let fail = 0;

function check(name, cond) {
  if (cond) {
    pass++;
    console.log(`  OK  - ${name}`);
  } else {
    fail++;
    console.log(`  FAIL- ${name}`);
  }
}

async function api(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

const SHORT = 'Em chưa rõ lắm.';
const GOOD =
  'Theo em, Dependency Injection là kỹ thuật đưa các phụ thuộc từ bên ngoài vào một lớp thay vì lớp tự tạo. ' +
  'Vì vậy code dễ kiểm thử và bảo trì hơn. Ví dụ trong dự án thực tế trước đây, em đã dùng cơ chế này với service và repository ' +
  'để tách biệt logic, nhờ đó việc viết unit test cho hệ thống trở nên đơn giản và rõ ràng hơn nhiều.';

async function newUserToken(prefix) {
  const reg = await api('/api/auth/register', {
    method: 'POST',
    body: { email: `${prefix}_${Date.now()}@example.com`, password: '123456', fullName: 'Người Kiểm Thử' },
  });
  return reg.data.token;
}

async function newSession(token, totalQuestions = 5) {
  const created = await api('/api/sessions', {
    method: 'POST',
    token,
    body: { position: 'Backend', level: 'Junior', type: 'Technical', totalQuestions },
  });
  return created.data;
}

async function run() {
  console.log('== Test cac ban sua theo checklist kiem chung ==');
  const token = await newUserToken('fix');

  const s1 = await newSession(token);
  const shortRes = await api(`/api/sessions/${s1.id}/answer`, { method: 'POST', token, body: { content: SHORT, mode: 'voice' } });
  const followUp = shortRes.data.nextQuestion?.content || '';
  check('phản hồi chấm điểm ghi rõ bộ chấm và không đánh dấu dự phòng khi chạy mock', shortRes.data.evaluation?.scoredBy === 'mock' && shortRes.data.evaluation?.isFallback === false);
  check('trả lời quá ngắn -> câu tiếp theo là câu hỏi dồn', followUp.startsWith('Hỏi thêm:'));
  check('câu hỏi dồn nhắc lại đúng câu hỏi trước', followUp.includes(s1.questions[0].content.slice(0, 30)));

  const afterFollowUp = await api(`/api/sessions/${s1.id}/answer`, { method: 'POST', token, body: { content: SHORT, mode: 'text' } });
  check('không hỏi dồn liên tiếp hai lần', !(afterFollowUp.data.nextQuestion?.content || '').startsWith('Hỏi thêm:'));

  const detail1 = await api(`/api/sessions/${s1.id}`, { token });
  check('mode voice được lưu đúng', detail1.data.questions[0].answer?.mode === 'voice');
  check('mode text được lưu đúng', detail1.data.questions[1].answer?.mode === 'text');
  check('bộ chấm được lưu vào cơ sở dữ liệu cùng bản đánh giá', detail1.data.questions[0].answer?.evaluation?.scoredBy === 'mock' && detail1.data.questions[0].answer?.evaluation?.isFallback === false);

  const early = await api(`/api/sessions/${s1.id}/finish`, { method: 'POST', token });
  check('kết thúc sớm khi mới trả lời 2/5 câu -> finished', early.status === 200 && early.data.status === 'finished');

  const s2 = await newSession(token);
  const emptyFinish = await api(`/api/sessions/${s2.id}/finish`, { method: 'POST', token });
  check('kết thúc khi chưa trả lời câu nào -> 400', emptyFinish.status === 400);

  const s3 = await newSession(token);
  const [r1, r2] = await Promise.all([
    api(`/api/sessions/${s3.id}/answer`, { method: 'POST', token, body: { content: GOOD, mode: 'text' } }),
    api(`/api/sessions/${s3.id}/answer`, { method: 'POST', token, body: { content: GOOD, mode: 'text' } }),
  ]);
  const statuses = [r1.status, r2.status].sort();
  console.log('   -> hai lần gửi đồng thời trả về:', statuses.join(', '));
  check('gửi trùng đồng thời: không có lỗi 500', !statuses.includes(500));
  check('gửi trùng đồng thời: ít nhất một lần thành công', statuses.includes(200));
  const detail3 = await api(`/api/sessions/${s3.id}`, { token });
  const answered = detail3.data.questions.filter((q) => q.answer).length;
  check('gửi trùng đồng thời: mỗi câu hỏi có tối đa một câu trả lời', answered === statuses.filter((s) => s === 200).length);

  await api(`/api/sessions/${s3.id}/finish`, { method: 'POST', token });
  const dash = await api('/api/dashboard', { token });
  const averages = dash.data.criteriaAverages || {};
  check('dashboard trả điểm trung bình đủ 5 tiêu chí', dash.data.criteria?.length === 5 && dash.data.criteria.every((c) => typeof averages[c.key] === 'number'));

  const login = await api('/api/auth/login', { method: 'POST', body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
  const stats = await api('/api/admin/stats', { token: login.data.token });
  check('thống kê admin có tổng số câu đã trả lời', stats.status === 200 && Number.isInteger(stats.data.totalAnswers) && stats.data.totalAnswers > 0);
  check('thống kê admin có số câu chấm dự phòng', Number.isInteger(stats.data.fallbackEvaluations) && stats.data.fallbackEvaluations >= 0);

  console.log(`\n== KET QUA: ${pass} pass / ${fail} fail ==`);
  process.exit(fail ? 1 : 0);
}

run().catch((e) => {
  console.error('Loi test:', e);
  process.exit(1);
});
