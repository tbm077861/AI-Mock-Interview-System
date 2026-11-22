import { existsSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, appendFileSync } from 'fs';
import { spawn } from 'child_process';
import { fileURLToPath, pathToFileURL } from 'url';
import crypto from 'crypto';
import net from 'net';
import os from 'os';
import path from 'path';

const APP_DIR = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(process.env.LOCALAPPDATA || os.homedir(), 'PhongVanAI');
const CONFIG_PATH = path.join(DATA_DIR, 'cau-hinh.env');
const DB_PATH = path.join(DATA_DIR, 'phongvan.db');
const STATE_PATH = path.join(DATA_DIR, 'trang-thai.json');
const LOG_PATH = path.join(DATA_DIR, 'nhat-ky.log');
const TEMPLATE_DB = path.join(APP_DIR, 'mau', 'phongvan.db');
const DEFAULT_PORT = 4300;

function log(...parts) {
  appendFileSync(LOG_PATH, `[${new Date().toISOString()}] ${parts.join(' ')}\n`, 'utf8');
}

function readConfig() {
  const config = {};
  for (const line of readFileSync(CONFIG_PATH, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/);
    if (match) config[match[1]] = match[2].trim().replace(/^"(.*)"$/, '$1');
  }
  return config;
}

function writeDefaultConfig() {
  writeFileSync(CONFIG_PATH, [
    'PORT=4300',
    `JWT_SECRET=${crypto.randomBytes(32).toString('hex')}`,
    'AI_PROVIDER=mock',
    'AI_API_KEY=',
    'AI_MODEL=',
    '',
  ].join('\r\n'), 'utf8');
}

async function isHealthy(port) {
  try {
    const res = await fetch(`http://localhost:${port}/api/health`, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once('error', () => resolve(false));
    tester.once('listening', () => tester.close(() => resolve(true)));
    tester.listen(port);
  });
}

async function pickPort(preferred) {
  for (let port = preferred; port < preferred + 30; port++) {
    if (await isPortFree(port)) return port;
  }
  throw new Error('Không tìm được cổng trống.');
}

function openBrowser(url) {
  if (process.env.PHONGVANAI_KHONG_MO_TRINH_DUYET) return;
  spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}

async function main() {
  mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(CONFIG_PATH)) writeDefaultConfig();
  if (!existsSync(DB_PATH)) copyFileSync(TEMPLATE_DB, DB_PATH);

  if (existsSync(STATE_PATH)) {
    const state = JSON.parse(readFileSync(STATE_PATH, 'utf8'));
    if (await isHealthy(state.port)) {
      openBrowser(`http://localhost:${state.port}`);
      return;
    }
  }

  const config = readConfig();
  const port = await pickPort(Number(config.PORT) || DEFAULT_PORT);
  Object.assign(process.env, {
    NODE_ENV: 'production',
    PORT: String(port),
    DATABASE_URL: `file:${DB_PATH.replace(/\\/g, '/')}`,
    CLIENT_ORIGIN: `http://localhost:${port}`,
    FRONTEND_DIST: path.join(APP_DIR, 'frontend'),
    JWT_SECRET: config.JWT_SECRET || crypto.randomBytes(32).toString('hex'),
    AI_PROVIDER: config.AI_PROVIDER || 'mock',
    AI_API_KEY: config.AI_API_KEY || '',
    AI_MODEL: config.AI_MODEL || '',
  });

  for (const level of ['log', 'warn', 'error']) console[level] = (...args) => log(`[${level}]`, ...args.map(String));
  process.on('uncaughtException', (err) => log('[uncaughtException]', err.stack || err));
  process.on('unhandledRejection', (err) => log('[unhandledRejection]', err?.stack || err));

  log(`Khởi động tại cổng ${port}, nhà cung cấp AI: ${process.env.AI_PROVIDER}`);
  await import(pathToFileURL(path.join(APP_DIR, 'backend', 'src', 'server.js')).href);

  for (let attempt = 0; attempt < 40; attempt++) {
    if (await isHealthy(port)) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  writeFileSync(STATE_PATH, JSON.stringify({ pid: process.pid, port }), 'utf8');
  openBrowser(`http://localhost:${port}`);
}

main().catch((err) => {
  try {
    mkdirSync(DATA_DIR, { recursive: true });
    log('[loi-khoi-dong]', err.stack || err);
  } finally {
    process.exit(1);
  }
});
