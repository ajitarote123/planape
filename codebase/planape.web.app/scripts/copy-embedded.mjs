import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sourceDir = path.resolve(__dirname, '..', 'dist-embedded');
const targetDir = path.resolve(__dirname, '..', '..', 'backend', 'public');

if (!fs.existsSync(sourceDir)) {
  console.error(`Missing embedded build directory: ${sourceDir}`);
  process.exit(1);
}

if (!fs.existsSync(targetDir)) {
  console.error(`Missing Laravel backend public directory: ${targetDir}`);
  process.exit(1);
}

// Clean only previously deployed frontend artifacts; preserve index.php, .htaccess, storage/, robots.txt
const removableDirs = ['assets', 'icons'];
for (const dir of removableDirs) {
  const full = path.join(targetDir, dir);
  if (fs.existsSync(full)) {
    fs.rmSync(full, { recursive: true, force: true });
  }
}

for (const entry of fs.readdirSync(targetDir)) {
  if (
    entry === 'spa.html' ||
    entry === 'index.html' ||
    entry === 'manifest.webmanifest' ||
    entry === 'sw.js' ||
    entry === 'registerSW.js' ||
    entry === 'firebase-messaging-sw.js' ||
    entry === 'favicon.svg' ||
    entry === 'og-share.png' ||
    /^workbox-.*\.js$/.test(entry)
  ) {
    fs.rmSync(path.join(targetDir, entry), { force: true });
  }
}

function copyRecursive(src, dest) {
  for (const item of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, item.name);
    const destPath = path.join(dest, item.name);
    if (item.isDirectory()) {
      fs.mkdirSync(destPath, { recursive: true });
      copyRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

copyRecursive(sourceDir, targetDir);

// Also copy index.html -> spa.html so Laravel routes/web.php fallback works even if server removes index.html
const indexHtmlPath = path.join(targetDir, 'index.html');
const spaHtmlPath = path.join(targetDir, 'spa.html');
if (fs.existsSync(indexHtmlPath)) {
  fs.copyFileSync(indexHtmlPath, spaHtmlPath);
}

console.log(`Copied embedded PWA build from ${sourceDir} to ${targetDir}`);
