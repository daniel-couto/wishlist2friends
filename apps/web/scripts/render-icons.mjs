// Renders the PNG and ICO icons from the brand mark (public/icons/wish2friends-mark.svg).
// Run from apps/web: node scripts/render-icons.mjs  (the ICO step needs ImageMagick's `convert`).
// sharp ships with Next.js as an optional dependency, so it is resolved from next's location.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const require = createRequire(createRequire(import.meta.url).resolve('next/package.json'));
const sharp = require('sharp');

const mark = readFileSync('public/icons/wish2friends-mark.svg', 'utf8');
const glyph = mark.match(/<g [\s\S]*<\/g>/)[0];
const ACCENT = '#b4235a';
// Full-bleed square: the platform (iOS, Android launchers) applies its own mask.
const square = (scale) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${ACCENT}"/>` +
  `<g transform="translate(32 32) scale(${scale}) translate(-32 -32)">${glyph}</g></svg>`;

const png = (svg, size, out) =>
  sharp(Buffer.from(svg), { density: ((72 * size) / 64) * 4 })
    .resize(size, size)
    .png()
    .toFile(out);

await png(mark, 192, 'public/icons/icon-192.png');
await png(mark, 512, 'public/icons/icon-512.png');
// Maskable: glyph shrunk so it stays inside the 80% safe-zone circle.
await png(square(0.8), 512, 'public/icons/icon-maskable-512.png');
await png(square(1), 180, 'src/app/apple-icon.png');

// favicon.ico for browsers that ignore icon.svg: 16, 32 and 48 px.
const sizes = [16, 32, 48];
const tmp = sizes.map((s) => `/tmp/w2f-favicon-${s}.png`);
await Promise.all(sizes.map((s, i) => png(mark, s, tmp[i])));
execFileSync('convert', [...tmp, 'src/app/favicon.ico']);
