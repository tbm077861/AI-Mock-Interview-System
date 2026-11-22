import { chromium } from '@playwright/test';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1640, height: 512 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(path.join(PUBLIC_DIR, 'logo-ngang.svg')).href);
await page.screenshot({ path: path.join(PUBLIC_DIR, 'logo-ngang.png'), omitBackground: true });
await browser.close();
console.log('Đã xuất logo-ngang.png');
