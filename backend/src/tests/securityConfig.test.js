import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const BACKEND_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const STRONG_SECRET = 'khoa-bi-mat-du-manh-cho-kiem-thu-32kt';
const ALLOWED_ORIGIN = 'https://phongvan.example';
const START_TIMEOUT_MS = 20000;

let pass = 0;
let fail = 0;
function check(name, ok) {
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${name}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startServer(extraEnv) {
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: BACKEND_DIR,
    env: { ...process.env, AI_PROVIDER: 'mock', ...extraEnv },
  });
  let output = '';
  child.stdout.on('data', (d) => { output += d.toString(); });
  child.stderr.on('data', (d) => { output += d.toString(); });
  const exited = new Promise((resolve) => child.on('exit', (code) => resolve(code)));
  return { child, exited, getOutput: () => output };
}

async function waitForHealth(port, exited) {
  const deadline = Date.now() + START_TIMEOUT_MS;
  let stopped = false;
  exited.then(() => { stopped = true; });
  while (Date.now() < deadline && !stopped) {
    try {
      const res = await fetch(`http://localhost:${port}/api/health`);
      if (res.ok) return true;
    } catch {
      await sleep(300);
    }
  }
  return false;
}

async function allowedOriginHeader(port, origin) {
  const res = await fetch(`http://localhost:${port}/api/health`, { headers: { Origin: origin } });
  return res.headers.get('access-control-allow-origin');
}

async function stop(server) {
  server.child.kill();
  await server.exited;
}

async function run() {
  console.log('== Kiem thu cau hinh bao mat khi khoi dong ==');

  const weak = startServer({ NODE_ENV: 'production', JWT_SECRET: 'ngan', PORT: '4391' });
  const weakCode = await Promise.race([weak.exited, sleep(START_TIMEOUT_MS).then(() => 'con_chay')]);
  if (weakCode === 'con_chay') await stop(weak);
  check('production + JWT_SECRET dưới 16 ký tự -> tiến trình dừng với mã khác 0', weakCode !== 'con_chay' && weakCode !== 0);
  check('thông báo lỗi nêu rõ JWT_SECRET', weak.getOutput().includes('JWT_SECRET'));

  const badProvider = startServer({ JWT_SECRET: STRONG_SECRET, PORT: '4394', AI_PROVIDER: 'khong-ton-tai' });
  const badCode = await Promise.race([badProvider.exited, sleep(START_TIMEOUT_MS).then(() => 'con_chay')]);
  if (badCode === 'con_chay') await stop(badProvider);
  check('AI_PROVIDER không hợp lệ -> validateEnv dừng khởi động', badCode !== 'con_chay' && badCode !== 0 && badProvider.getOutput().includes('AI_PROVIDER'));

  const prod = startServer({ NODE_ENV: 'production', JWT_SECRET: STRONG_SECRET, PORT: '4392', CLIENT_ORIGIN: ALLOWED_ORIGIN });
  const prodUp = await waitForHealth(4392, prod.exited);
  check('production + JWT_SECRET đủ mạnh -> máy chủ khởi động', prodUp);
  if (prodUp) {
    check('production: origin lạ không nhận header CORS', (await allowedOriginHeader(4392, 'https://evil.example')) === null);
    check('production: http://localhost:5173 cũng bị chặn CORS', (await allowedOriginHeader(4392, 'http://localhost:5173')) === null);
    check('production: CLIENT_ORIGIN được phép', (await allowedOriginHeader(4392, ALLOWED_ORIGIN)) === ALLOWED_ORIGIN);
    const health = await (await fetch('http://localhost:4392/api/health')).json();
    check('production: /api/health không lộ tên nhà cung cấp AI', health.ok === true && !('ai' in health));
  }
  await stop(prod);

  const dev = startServer({ NODE_ENV: 'development', JWT_SECRET: STRONG_SECRET, PORT: '4393', CLIENT_ORIGIN: ALLOWED_ORIGIN });
  const devUp = await waitForHealth(4393, dev.exited);
  if (devUp) {
    check('phát triển: http://localhost:<cổng bất kỳ> được phép', (await allowedOriginHeader(4393, 'http://localhost:5999')) === 'http://localhost:5999');
    check('phát triển: origin lạ ngoài localhost vẫn bị chặn', (await allowedOriginHeader(4393, 'https://evil.example')) === null);
  } else {
    check('phát triển: máy chủ khởi động', false);
  }
  await stop(dev);

  console.log(`\n== KET QUA: ${pass} pass / ${fail} fail ==`);
  process.exit(fail ? 1 : 0);
}

run().catch((e) => {
  console.error('Loi test:', e);
  process.exit(1);
});
