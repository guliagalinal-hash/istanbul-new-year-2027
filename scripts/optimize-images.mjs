// Converts assets-src/images/*.webp into optimized WebP in public/images (main + 800px variant) and builds og.jpg.
// Usage: npm run images
import sharp from 'sharp';
import { readdirSync, mkdirSync, statSync, rmSync } from 'node:fs';
import { join } from 'node:path';
const SRC = 'assets-src/images', OUT = 'public/images';
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
let before = 0, after = 0;
for (const f of readdirSync(SRC)) {
  if (!f.endsWith('.webp')) continue;
  const base = f.replace('.webp', '');
  await sharp(join(SRC, f)).rotate().resize({ width: 1450, withoutEnlargement: true }).webp({ quality: 78 }).toFile(join(OUT, f));
  await sharp(join(SRC, f)).rotate().resize({ width: 800 }).webp({ quality: 74 }).toFile(join(OUT, `${base}-800.webp`));
  before += statSync(join(SRC, f)).size; after += statSync(join(OUT, f)).size;
}
// Social image 1200x630 (no text on it)
await sharp(join(SRC, 'hero-istanbul.webp')).resize(1200, 630, { fit: 'cover', position: 'attention' }).jpeg({ quality: 82 }).toFile(join(OUT, 'og.jpg'));
console.log(`images: ${(before / 1024).toFixed(0)} KB -> ${(after / 1024).toFixed(0)} KB (main files)`);
