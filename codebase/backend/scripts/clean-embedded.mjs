import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '..', 'public');

for (const dir of ['assets', 'icons']) {
  const target = path.join(publicDir, dir);
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
  }
}

for (const entry of fs.readdirSync(publicDir)) {
  if (
    entry === 'spa.html' ||
    entry === 'index.html' ||
    entry === 'manifest.webmanifest' ||
    entry === 'sw.js' ||
    entry === 'registerSW.js' ||
    entry === 'firebase-messaging-sw.js' ||
    entry === 'favicon.svg' ||
    /^workbox-.*\.js$/.test(entry)
  ) {
    fs.rmSync(path.join(publicDir, entry), { force: true });
  }
}

console.log('Cleaned embedded frontend artifacts from backend/public.');
