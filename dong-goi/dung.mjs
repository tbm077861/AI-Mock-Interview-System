import { existsSync, readFileSync, rmSync } from 'fs';
import os from 'os';
import path from 'path';

const STATE_PATH = path.join(process.env.LOCALAPPDATA || os.homedir(), 'PhongVanAI', 'trang-thai.json');

if (existsSync(STATE_PATH)) {
  const { pid } = JSON.parse(readFileSync(STATE_PATH, 'utf8'));
  try {
    process.kill(pid);
  } catch {
    process.exitCode = 0;
  }
  rmSync(STATE_PATH, { force: true });
}
