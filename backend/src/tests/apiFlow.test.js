const BASE = process.env.BASE || 'http://localhost:4300';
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

async function run() {
  console.log('== Test luong API ==');

  const health = await api('/api/health');
  check('health 200', health.status === 200 && health.data.ok);

  const email = `test_${Date.now()}@example.com`;
  const reg = await api('/api/auth/register', {
    method: 'POST',
    body: { email, password: '123456', fullName: 'Người Kiểm Thử' },
  });
  check('register 201 + token', reg.status === 201 && reg.data.token);
  const token = reg.data.token;

  const dupe = await api('/api/auth/register', {
    method: 'POST',
    body: { email, password: '123456', fullName: 'Trùng' },
  });
  check('register trùng email -> 409', dupe.status === 409);

  const me = await api('/api/auth/me', { token });
  check('me 200 + đúng email', me.status === 200 && me.data.user.email === email);

  const noAuth = await api('/api/sessions');
  check('sessions không token -> 401', noAuth.status === 401);

  const meta = await api('/api/meta');
  check('meta có positions/criteria', meta.data.positions?.length > 0 && meta.data.criteria?.length === 5);

  const created = await api('/api/sessions', {
    method: 'POST',
    token,
    body: { position: 'Backend', level: 'Junior', type: 'Technical', totalQuestions: 3 },
  });
  check('tạo buổi 200 + có câu hỏi đầu', created.status === 200 && created.data.questions?.length === 1);
  const sid = created.data.id;

  // Trả lời 3 câu: 1 ngắn, 2 tốt
  let last;
  const totals = [];
  for (let i = 0; i < 3; i++) {
    last = await api(`/api/sessions/${sid}/answer`, {
      method: 'POST',
      token,
      body: { content: i === 0 ? SHORT : GOOD, mode: 'text' },
    });
    totals.push(last.data.evaluation?.total);
    check(`trả lời câu ${i + 1} -> có evaluation.total`, typeof last.data.evaluation?.total === 'number');
  }
  check('câu cuối done=true', last.data.done === true);
  // So sánh thật: câu 2 (trả lời tốt) phải cao điểm hơn câu 1 (trả lời ngắn)
  check('điểm trả lời tốt > điểm trả lời ngắn (logic chấm)', totals[1] > totals[0]);

  const finished = await api(`/api/sessions/${sid}/finish`, { method: 'POST', token });
  check('finish -> status finished + overallScore', finished.data.status === 'finished' && finished.data.overallScore != null);

  const detail = await api(`/api/sessions/${sid}`, { token });
  const evals = detail.data.questions.map((q) => q.answer?.evaluation?.total);
  check('chi tiết: mọi câu đều có điểm', evals.every((t) => typeof t === 'number'));
  console.log('   -> điểm từng câu:', evals.join(', '), '| tổng kết:', finished.data.overallScore);

  const list = await api('/api/sessions', { token });
  check('lịch sử có >= 1 buổi', Array.isArray(list.data) && list.data.length >= 1);

  const dash = await api('/api/dashboard', { token });
  check('dashboard có avgScore + strongest/weakest', dash.data.avgScore != null && dash.data.strongest && dash.data.weakest);
  console.log('   -> dashboard:', JSON.stringify(dash.data));

  console.log(`\n== KET QUA: ${pass} pass / ${fail} fail ==`);
  process.exit(fail ? 1 : 0);
}

run().catch((e) => {
  console.error('Loi test:', e);
  process.exit(1);
});
