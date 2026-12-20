import { readFile, readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CARDS_DIR = resolve(__dirname, 'cards');

const EXPECTED_BASES = [
  'header',
  'about',
  'stack',
  'stats',
  'languages',
  'streak',
  'projects-heading',
  'project-1',
  'project-2',
  'project-3',
  'project-4',
  'link-1',
  'link-2',
  'link-3',
  'link-4',
  'footer',
];

const EXPECTED_FILES = EXPECTED_BASES.flatMap((base) => [`${base}-light.svg`, `${base}-dark.svg`]);

function checkWellFormedXml(xml) {
  const errors = [];
  // Strip XML declaration, comments, and style blocks (check style content separately for bad tokens)
  const stripped = xml
    .replace(/<\?xml[\s\S]*?\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<style>([\s\S]*?)<\/style>/g, '<style></style>');

  // Verify no stray unescaped ampersands outside valid entities
  const badAmp = stripped.match(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g);
  if (badAmp) {
    errors.push(`Found ${badAmp.length} unescaped "&" character(s)`);
  }

  const tagRe = /<\/?([a-zA-Z_][\w:.-]*)((?:\s+[\w:.-]+="[^"]*")*)\s*(\/?)>/g;
  const stack = [];
  let match;
  let lastIndex = 0;

  while ((match = tagRe.exec(stripped)) !== null) {
    const between = stripped.slice(lastIndex, match.index);
    if (between.includes('<') || between.includes('>')) {
      errors.push(`Malformed tag delimiter near index ${match.index}: ${between.slice(0, 60)}`);
    }
    lastIndex = tagRe.lastIndex;

    const full = match[0];
    const name = match[1];
    const isClose = full.startsWith('</');
    const isSelfClose = match[3] === '/';

    if (isClose) {
      const top = stack.pop();
      if (top !== name) {
        errors.push(`Mismatched closing tag </${name}> (expected </${top ?? 'EOF'}>)`);
      }
    } else if (!isSelfClose) {
      stack.push(name);
    }
  }

  const trailing = stripped.slice(lastIndex);
  if (trailing.includes('<') || trailing.includes('>')) {
    errors.push('Malformed trailing tag delimiter');
  }
  if (stack.length > 0) {
    errors.push(`Unclosed tag(s): ${stack.join(', ')}`);
  }

  return errors;
}

async function main() {
  const actualFiles = (await readdir(CARDS_DIR)).filter((f) => f.endsWith('.svg')).sort();
  const missing = EXPECTED_FILES.filter((f) => !actualFiles.includes(f));
  let failed = false;
  let totalBytes = 0;

  if (missing.length > 0) {
    console.error(`Missing expected SVG files (${missing.length}): ${missing.join(', ')}`);
    failed = true;
  }

  console.log(`Checking ${actualFiles.length} SVG cards in profile/cards/...\n`);

  for (const file of actualFiles) {
    const fullPath = resolve(CARDS_DIR, file);
    const content = await readFile(fullPath, 'utf8');
    const bytes = Buffer.byteLength(content, 'utf8');
    totalBytes += bytes;

    const issues = [...checkWellFormedXml(content)];

    if (/<script\b/i.test(content)) issues.push('Contains forbidden <script> tag');
    if (/javascript:/i.test(content)) issues.push('Contains forbidden javascript: URI');
    if (/\bon[a-z]+\s*=/i.test(content)) issues.push('Contains forbidden inline event handler');
    if (/:hover\b/i.test(content)) issues.push('Contains forbidden :hover rule');
    if (!/data:font\/woff2;base64,/.test(content)) issues.push('Missing embedded base64 WOFF2 font');
    if (!/@media\s*\(prefers-reduced-motion:\s*reduce\)/.test(content)) {
      issues.push('Missing prefers-reduced-motion media query');
    }

    // External URLs check (allow only SVG xmlns)
    const urls = content.match(/https?:\/\/[^\s"'<>)]+/gi) ?? [];
    const forbiddenUrls = urls.filter((u) => u !== 'http://www.w3.org/2000/svg');
    if (forbiddenUrls.length > 0) {
      issues.push(`Contains external URL(s): ${forbiddenUrls.join(', ')}`);
    }

    if (bytes > 500 * 1024) {
      issues.push(`Exceeds 500 KB limit (${(bytes / 1024).toFixed(1)} KB)`);
    }

    const kb = (bytes / 1024).toFixed(1).padStart(6);
    if (issues.length > 0) {
      failed = true;
      console.error(`FAIL  ${kb} KB  ${file}`);
      for (const issue of issues) console.error(`              - ${issue}`);
    } else {
      console.log(`PASS  ${kb} KB  ${file}`);
    }
  }

  console.log(`\nTotal: ${actualFiles.length} SVGs, ${(totalBytes / 1024).toFixed(1)} KB`);
  if (failed) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
