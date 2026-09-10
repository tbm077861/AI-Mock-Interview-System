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

const VIETNAMESE_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const GOOD_ANSWER =
  'Theo em, đầu tiên cần phân tích yêu cầu, sau đó thiết kế giải pháp rõ ràng. ' +
  'Ví dụ trong dự án thực tế trước đây, em đã áp dụng cách này với service và database, ' +
  'nhờ đó hệ thống dễ bảo trì, dễ kiểm thử và việc tối ưu hiệu năng cũng thuận lợi hơn nhiều.';

async function playFullSession(token, body) {
  const created = await api('/api/sessions', { method: 'POST', token, body });
  const sid = created.data.id;
  for (let i = 0; i < body.totalQuestions; i++) {
    await api(`/api/sessions/${sid}/answer`, { method: 'POST', token, body: { content: GOOD_ANSWER, mode: 'text' } });
  }
  const finished = await api(`/api/sessions/${sid}/finish`, { method: 'POST', token });
  return { sid, finished };
}

async function run() {
  console.log('== Test luong Admin + tinh nang moi ==');

  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@phongvan.ai', password: 'Admin@123' },
  });
  check('admin dang nhap 200 + role admin', adminLogin.status === 200 && adminLogin.data.user?.role === 'admin');
  const adminToken = adminLogin.data.token;

  const emailA = `user_a_${Date.now()}@example.com`;
  const regA = await api('/api/auth/register', {
    method: 'POST',
    body: { email: emailA, password: '123456', fullName: 'Người Dùng A' },
  });
  check('dang ky user thuong 201 + role user', regA.status === 201 && regA.data.user?.role === 'user');
  const tokenA = regA.data.token;

  const emailB = `user_b_${Date.now()}@example.com`;
  const regB = await api('/api/auth/register', {
    method: 'POST',
    body: { email: emailB, password: '123456', fullName: 'Người Dùng B' },
  });
  const tokenB = regB.data.token;

  const forbiddenStats = await api('/api/admin/stats', { token: tokenA });
  check('user thuong goi /api/admin/stats -> 403', forbiddenStats.status === 403);
  const forbiddenQuestions = await api('/api/admin/questions', { token: tokenA });
  check('user thuong goi /api/admin/questions -> 403', forbiddenQuestions.status === 403);
  const noTokenAdmin = await api('/api/admin/users');
  check('goi /api/admin/users khong token -> 401', noTokenAdmin.status === 401);

  const createdQ = await api('/api/admin/questions', {
    method: 'POST',
    token: adminToken,
    body: { position: 'Backend', level: 'Junior', type: 'Technical', content: 'Câu hỏi kiểm thử CRUD ngân hàng?', language: 'vi' },
  });
  check('admin tao cau hoi ngan hang', createdQ.status === 200 && createdQ.data.id > 0);
  const bankQuestionId = createdQ.data.id;

  const invalidQ = await api('/api/admin/questions', {
    method: 'POST',
    token: adminToken,
    body: { position: 'SaiViTri', level: 'Junior', type: 'Technical', content: 'x' },
  });
  check('tao cau hoi sai position -> 400', invalidQ.status === 400);

  const listQ = await api('/api/admin/questions?position=Backend&level=Junior&type=Technical&page=1&pageSize=50', { token: adminToken });
  check('danh sach cau hoi co filter + phan trang', listQ.status === 200 && listQ.data.total > 0 && listQ.data.items.some((q) => q.id === bankQuestionId));

  const updatedQ = await api(`/api/admin/questions/${bankQuestionId}`, {
    method: 'PUT',
    token: adminToken,
    body: { content: 'Câu hỏi kiểm thử CRUD ngân hàng (đã sửa)?' },
  });
  check('admin sua cau hoi', updatedQ.status === 200 && updatedQ.data.content.includes('đã sửa'));

  const deletedQ = await api(`/api/admin/questions/${bankQuestionId}`, { method: 'DELETE', token: adminToken });
  const afterDelete = await api(`/api/admin/questions?position=Backend&level=Junior&type=Technical&isActive=false&pageSize=100`, { token: adminToken });
  check('admin xoa mem cau hoi (isActive=false)', deletedQ.status === 200 && afterDelete.data.items.some((q) => q.id === bankQuestionId && q.isActive === false));

  const users = await api('/api/admin/users', { token: adminToken });
  const userRow = users.data.find?.((u) => u.email === emailA);
  check('admin users: co user + khong lo passwordHash', users.status === 200 && userRow && userRow.passwordHash === undefined && typeof userRow.sessionCount === 'number');

  const selfDelete = await api(`/api/admin/users/${adminLogin.data.user.id}`, { method: 'DELETE', token: adminToken });
  check('admin tu xoa chinh minh -> 400', selfDelete.status === 400);

  const stats = await api('/api/admin/stats', { token: adminToken });
  check('stats co du lieu tong quan', stats.status === 200 && stats.data.totalUsers > 0 && stats.data.last7Days?.length === 7 && Array.isArray(stats.data.sessionsByPosition));

  const emptyName = await api('/api/auth/profile', { method: 'PUT', token: tokenA, body: { fullName: '   ' } });
  check('doi ten rong -> 400', emptyName.status === 400);
  const renamed = await api('/api/auth/profile', { method: 'PUT', token: tokenA, body: { fullName: 'Người Dùng A Mới' } });
  check('doi ten thanh cong', renamed.status === 200 && renamed.data.user.fullName === 'Người Dùng A Mới');

  const wrongPass = await api('/api/auth/password', {
    method: 'PUT',
    token: tokenA,
    body: { currentPassword: 'sai-mat-khau', newPassword: 'matkhau-moi-1' },
  });
  check('doi mat khau sai mat khau cu -> 400', wrongPass.status === 400 && wrongPass.data.message === 'Mật khẩu hiện tại không đúng.');

  const changedPass = await api('/api/auth/password', {
    method: 'PUT',
    token: tokenA,
    body: { currentPassword: '123456', newPassword: 'matkhau-moi-1' },
  });
  check('doi mat khau dung -> 200', changedPass.status === 200);

  const reLogin = await api('/api/auth/login', { method: 'POST', body: { email: emailA, password: 'matkhau-moi-1' } });
  check('dang nhap bang mat khau moi -> 200', reLogin.status === 200 && reLogin.data.token);

  const englishSession = await api('/api/sessions', {
    method: 'POST',
    token: tokenA,
    body: { position: 'Backend', level: 'Junior', type: 'English', totalQuestions: 3 },
  });
  const firstEnglishQuestion = englishSession.data.questions?.[0]?.content || '';
  check('buoi English: cau hoi dau bang tieng Anh', englishSession.status === 200 && firstEnglishQuestion.length > 0 && !VIETNAMESE_RE.test(firstEnglishQuestion));

  const meta = await api('/api/meta');
  check('meta co typeLanguages (English=en)', meta.data.typeLanguages?.English === 'en' && meta.data.typeLanguages?.HR === 'vi');

  const questionToBookmark = englishSession.data.questions[0].id;
  const bookmarked = await api('/api/bookmarks', {
    method: 'POST',
    token: tokenA,
    body: { questionId: questionToBookmark, note: 'Câu này hay, cần ôn lại.' },
  });
  check('bookmark cau hoi cua minh -> 200', bookmarked.status === 200 && bookmarked.data.questionId === questionToBookmark);

  const stolenBookmark = await api('/api/bookmarks', {
    method: 'POST',
    token: tokenB,
    body: { questionId: questionToBookmark },
  });
  check('bookmark cau hoi nguoi khac -> 404', stolenBookmark.status === 404);

  const bookmarkList = await api('/api/bookmarks', { token: tokenA });
  const bookmarkRow = bookmarkList.data.find?.((b) => b.questionId === questionToBookmark);
  check('danh sach bookmark co noi dung cau hoi + session', bookmarkList.status === 200 && bookmarkRow && bookmarkRow.question.length > 0 && bookmarkRow.session?.type === 'English' && bookmarkRow.note === 'Câu này hay, cần ôn lại.');

  const unbookmarked = await api(`/api/bookmarks/${questionToBookmark}`, { method: 'DELETE', token: tokenA });
  const unbookmarkAgain = await api(`/api/bookmarks/${questionToBookmark}`, { method: 'DELETE', token: tokenA });
  check('xoa bookmark -> 200, xoa lai -> 404', unbookmarked.status === 200 && unbookmarkAgain.status === 404);

  const s1 = await playFullSession(tokenA, { position: 'Backend', level: 'Junior', type: 'Technical', totalQuestions: 3 });
  const s2 = await playFullSession(tokenA, { position: 'Backend', level: 'Junior', type: 'Technical', totalQuestions: 3 });
  check('hoan thanh 2 buoi de so sanh', s1.finished.data.status === 'finished' && s2.finished.data.status === 'finished');

  const compared = await api(`/api/sessions/compare?a=${s1.sid}&b=${s2.sid}`, { token: tokenA });
  check('so sanh 2 buoi: co overallScore + delta + 5 tieu chi', compared.status === 200
    && typeof compared.data.a?.overallScore === 'number'
    && typeof compared.data.delta?.overallScore === 'number'
    && Object.keys(compared.data.a?.criteriaAverages || {}).length === 5
    && Object.keys(compared.data.delta?.criteria || {}).length === 5);

  const inProgress = await api('/api/sessions', {
    method: 'POST',
    token: tokenA,
    body: { position: 'Backend', level: 'Junior', type: 'HR', totalQuestions: 3 },
  });
  const compareUnfinished = await api(`/api/sessions/compare?a=${s1.sid}&b=${inProgress.data.id}`, { token: tokenA });
  check('so sanh voi buoi chua hoan thanh -> 400', compareUnfinished.status === 400);

  const compareForeign = await api(`/api/sessions/compare?a=${s1.sid}&b=${s2.sid}`, { token: tokenB });
  check('so sanh buoi cua nguoi khac -> 404', compareForeign.status === 404);

  console.log(`\n== KET QUA: ${pass} pass / ${fail} fail ==`);
  process.exit(fail ? 1 : 0);
}

run().catch((e) => {
  console.error('Loi test:', e);
  process.exit(1);
});
