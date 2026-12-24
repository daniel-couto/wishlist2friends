// Renders the Google Play pictures: icon, feature graphic and captioned phone screenshots.
// Run from the repository root, with Playwright's Chromium available: node docs/release/play-assets/render.mjs
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../../../', import.meta.url));
const out = fileURLToPath(new URL('./', import.meta.url));

const mark = readFileSync(`${root}apps/web/public/icons/wish2friends-mark.svg`, 'utf8');
const glyph = mark.match(/<g [\s\S]*<\/g>/)[0];
const ACCENT = '#b4235a';

/** In the order of the store page. The pictures come from PlayListingScreenshotTest. */
const shots = [
  ['1-minha-lista', 'wishlist/play_my_list', 'Sua lista de desejos, de qualquer loja'],
  ['2-reservar', 'friends/play_friend_list', 'Reserve o presente sem estragar a surpresa'],
  ['3-adicionar', 'product/play_add_item', 'Digite o nome ou cole o link'],
  ['4-amigos', 'friends/play_friends', 'Convide os amigos com um link'],
];

const page = (css, body) =>
  `<!doctype html><style>*{margin:0;box-sizing:border-box}body{font-family:Inter,sans-serif;overflow:hidden}${css}</style>${body}`;

const browser = await chromium.launch();
const render = async (width, height, html, name) => {
  const tab = await browser.newPage({ viewport: { width, height } });
  await tab.setContent(html, { waitUntil: 'load' });
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: `${out}${name}.png` });
  await tab.close();
};

// Full square: Google Play rounds the corners.
await render(
  512,
  512,
  page(
    'svg{display:block}',
    `<svg width="512" height="512" viewBox="0 0 64 64"><rect width="64" height="64" fill="${ACCENT}"/>${glyph}</svg>`,
  ),
  'icone-512',
);

await render(
  1024,
  500,
  page(
    `body{height:500px;background:${ACCENT};color:#fff;display:flex;align-items:center;justify-content:center;gap:56px}
     h1{font-size:84px;font-weight:700;letter-spacing:-3px;line-height:1}p{font-size:34px;margin-top:20px}`,
    `<svg width="230" height="230" viewBox="12 10 40 44">${glyph}</svg><div><h1>Wish2Friends</h1><p>Desejos que aproximam.</p></div>`,
  ),
  'imagem-de-destaque-1024x500',
);

for (const [name, source, caption] of shots) {
  const [feature, file] = source.split('/');
  const path = `${root}apps/android/feature/${feature}/src/test/screenshots/${file}.png`;
  if (!existsSync(path)) {
    console.warn(`missing ${path}`);
    continue;
  }
  const picture = readFileSync(path).toString('base64');
  // The caption stays under 20% of the picture, as Play asks.
  await render(
    1080,
    1920,
    page(
      `body{height:1920px;background:${ACCENT};text-align:center}
       h1{height:330px;padding:0 90px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:64px;font-weight:700;letter-spacing:-1.5px;line-height:1.15;text-wrap:balance}
       img{width:860px;border-radius:44px 44px 0 0;display:block;margin:0 auto}`,
      `<h1>${caption}</h1><img src="data:image/png;base64,${picture}">`,
    ),
    name,
  );
}
await browser.close();
