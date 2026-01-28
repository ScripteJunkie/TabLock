import { copyFileSync, mkdirSync, existsSync, cpSync, renameSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const root = resolve(__dirname, '..');
const dist = resolve(root, 'dist');

// Ensure dist directory exists
if (!existsSync(dist)) {
  mkdirSync(dist, { recursive: true });
}

// Copy manifest.json
copyFileSync(resolve(root, 'manifest.json'), resolve(dist, 'manifest.json'));

// Copy icons directory
const iconsSource = resolve(root, 'icons');
const iconsDest = resolve(dist, 'icons');
if (existsSync(iconsSource)) {
  cpSync(iconsSource, iconsDest, { recursive: true });
}

// Move HTML files from dist/src/ to dist/
const htmlFiles = ['popup.html', 'options.html', 'blocked.html'];
for (const file of htmlFiles) {
  const sourcePath = resolve(dist, 'src', file.replace('.html', ''), file);
  const destPath = resolve(dist, file);
  
  if (existsSync(sourcePath)) {
    renameSync(sourcePath, destPath);
  }
}

// Copy dev tools
const devSource = resolve(root, 'src', 'dev');
const devDest = resolve(dist, 'dev');
if (existsSync(devSource)) {
  cpSync(devSource, devDest, { recursive: true });
}

console.log('Assets copied to dist/');
