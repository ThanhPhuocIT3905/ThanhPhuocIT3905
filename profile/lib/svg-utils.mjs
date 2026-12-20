import { createHash } from 'node:crypto';

export function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function shortHash(input) {
  return createHash('sha1').update(String(input)).digest('hex').slice(0, 7);
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFromString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (`${current} ${word}`.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        current = word;
      } else if (lines.length >= maxLines) {
        const last = lines[maxLines - 1];
        lines[maxLines - 1] = last.length > maxChars - 1 ? `${last.slice(0, maxChars - 1)}…` : `${last}…`;
        return lines;
      } else {
        current = word;
      }
    }
  }
  if (current) {
    if (lines.length >= maxLines) {
      const last = lines[maxLines - 1];
      lines[maxLines - 1] = last.length > maxChars - 1 ? `${last.slice(0, maxChars - 1)}…` : `${last}…`;
    } else {
      lines.push(current.length > maxChars ? `${current.slice(0, maxChars - 1)}…` : current);
    }
  }
  return lines;
}

export function formatShortDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (!y || !m || !d) return iso;
  return `${months[m - 1]} ${d}, ${y}`;
}

export function formatDateRange(start, end) {
  if (!start || !end) return 'No active streak';
  if (start === end) return formatShortDate(start);
  const [sy, sm, sd] = start.split('-').map(Number);
  const [ey, em, ed] = end.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (sy === ey) {
    return `${months[sm - 1]} ${sd} – ${months[em - 1]} ${ed}, ${ey}`;
  }
  return `${months[sm - 1]} ${sd}, ${sy} – ${months[em - 1]} ${ed}, ${ey}`;
}

export function formatNumber(n) {
  return Number(n ?? 0).toLocaleString('en-US');
}

export function renderSampleBadge({ x, y, theme, text = 'Sample data' }) {
  const width = Math.round(text.length * 6.9 + 24);
  return `
    <g aria-label="${escapeXml(text)}">
      <rect x="${x}" y="${y}" width="${width}" height="22" rx="6" fill="${theme.sampleBadgeBg}" />
      <rect x="${x + 8}" y="${y + 7}" width="8" height="8" rx="2" fill="${theme.accent}" />
      <text x="${x + 21}" y="${y + 15}" font-family="'JetBrains Mono', monospace" font-size="10.5" font-weight="700" fill="${theme.sampleBadgeText}">${escapeXml(text)}</text>
    </g>
  `;
}

export function renderSvgDocument({
  width,
  height,
  title,
  theme,
  fontCss,
  styles,
  defs = '',
  body,
  radius = 18,
  ariaLabel,
}) {
  const label = ariaLabel ?? title;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(label)}">
  <title>${escapeXml(title)}</title>
  ${defs ? `<defs>${defs}</defs>` : ''}
  <style>
${fontCss}
    .card-bg { fill: ${theme.card}; stroke: ${theme.border}; stroke-width: 1.5; }
    .mono { font-family: 'JetBrains Mono', monospace; }
    .txt { fill: ${theme.text}; }
    .muted { fill: ${theme.secondary}; }
${styles}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
    }
  </style>
  <rect class="card-bg" x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="${radius}" />
${body}
</svg>
`;
}

/**
 * Computes percentage strings rounded cleanly to 2 decimal places.
 */
export function pct(value) {
  return `${Number(value).toFixed(2)}%`;
}

/**
 * Splits 100 grid cells across items using the largest-remainder method.
 */
export function allocateSquares(items, totalCells = 100) {
  if (!items.length) return [];
  const totalValue = items.reduce((sum, item) => sum + item.value, 0);
  if (totalValue <= 0) return [];

  const quotas = items.map((item, idx) => {
    const exact = (item.value / totalValue) * totalCells;
    return {
      ...item,
      idx,
      exact,
      count: Math.floor(exact),
      remainder: exact - Math.floor(exact),
    };
  });

  let assigned = quotas.reduce((sum, q) => sum + q.count, 0);
  const byRemainder = [...quotas].sort((a, b) => b.remainder - a.remainder || a.idx - b.idx);
  let i = 0;
  while (assigned < totalCells && byRemainder.length > 0) {
    byRemainder[i % byRemainder.length].count += 1;
    assigned += 1;
    i += 1;
  }

  return quotas.filter((q) => q.count > 0);
}
