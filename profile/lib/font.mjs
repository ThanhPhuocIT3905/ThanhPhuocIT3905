import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..');

const FONT_FILES = {
  400: resolve(ROOT, 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'),
  700: resolve(ROOT, 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'),
};

const rawFontCache = new Map();
const subsetCache = new Map();

async function getRawFont(weight) {
  if (!rawFontCache.has(weight)) {
    const buf = await readFile(FONT_FILES[weight]);
    rawFontCache.set(weight, buf);
  }
  return rawFontCache.get(weight);
}

/**
 * Returns base64-encoded @font-face CSS rules for JetBrains Mono (400 and/or 700),
 * subset strictly to the unique characters used in the given text.
 */
export async function embedSubsetFonts(text, weights = [400, 700]) {
  // Deduplicate and sort so caching hits reliably
  const chars = [...new Set(`${text} `)].sort().join('');
  const rules = [];

  for (const weight of weights) {
    const key = `${weight}:${chars}`;
    let base64 = subsetCache.get(key);
    if (!base64) {
      const raw = await getRawFont(weight);
      const subset = await subsetFont(raw, chars, { targetFormat: 'woff2' });
      base64 = Buffer.from(subset).toString('base64');
      subsetCache.set(key, base64);
    }
    rules.push(
      `    @font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: ${weight}; font-display: block; src: url(data:font/woff2;base64,${base64}) format('woff2'); }`,
    );
  }

  return rules.join('\n');
}
