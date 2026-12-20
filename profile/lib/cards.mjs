import { embedSubsetFonts } from './font.mjs';
import { renderIconMarkup } from './icons.mjs';
import { rasterizeWord } from './pixel-font.mjs';
import { getLangColor } from './theme.mjs';
import {
  allocateSquares,
  escapeXml,
  formatDateRange,
  formatNumber,
  mulberry32,
  renderSampleBadge,
  renderSvgDocument,
  seedFromString,
  shortHash,
  wrapText,
} from './svg-utils.mjs';

function buildWaveRules(prefix, count, stepSec, baseSec = 0) {
  let css = '';
  for (let i = 0; i < count; i += 1) {
    css += `    .${prefix}-${i} { animation-delay: ${(baseSec + i * stepSec).toFixed(3)}s; }\n`;
  }
  return css;
}

/**
 * 1. Header Card (1280 x 420)
 */
export async function renderHeaderCard({ config, avatarGrid, theme }) {
  const width = 1280;
  const height = 420;
  const shortName = String(config.shortName || config.username).toUpperCase().slice(0, 8);
  const role = String(config.role || '');
  const location = String(config.location || '');
  const handle = `@${config.username}`;

  const textUsed = `${handle} ${role} ${location} ${shortName} HEAD`;
  const fontCss = await embedSubsetFonts(textUsed, [400, 700]);

  // Left: 40x40 avatar grid
  const avN = avatarGrid.length || 40;
  const avCell = 7;
  const avGap = 1.5;
  const avStep = avCell + avGap;
  const avTotal = avN * avCell + (avN - 1) * avGap; // 338.5
  const avX = 48;
  const avY = Math.round((height - avTotal) / 2);

  const avRects = [];
  const avWaves = 20;
  for (let r = 0; r < avN; r += 1) {
    for (let c = 0; c < avN; c += 1) {
      const shade = avatarGrid[r][c];
      const x = (avX + c * avStep).toFixed(1);
      const y = (avY + r * avStep).toFixed(1);
      const fill = theme.avatarShades[shade];
      const wave = Math.min(avWaves - 1, Math.floor(((r + c) / ((avN - 1) * 2)) * avWaves));
      const cls = shade === 0 ? `av-bg` : `av-sq av-w-${wave}`;
      avRects.push(`<rect class="${cls}" x="${x}" y="${y}" width="${avCell}" height="${avCell}" rx="1.8" fill="${fill}" />`);
    }
  }

  // Right: 5x7 pixel font name on a contribution-style grid
  const { grid: nameGrid, rows, cols } = rasterizeWord(shortName, { padX: 2, padY: 2 });
  const areaX = 436;
  const areaW = width - areaX - 48; // 796
  const maxGridH = 196;
  const cellFromW = Math.floor((areaW - (cols - 1) * 4) / cols);
  const cellFromH = Math.floor((maxGridH - (rows - 1) * 4) / rows);
  const nameCell = Math.max(10, Math.min(18, Math.min(cellFromW, cellFromH)));
  const nameGap = Math.max(3, Math.round(nameCell * 0.28));
  const nameStep = nameCell + nameGap;
  const nameW = cols * nameCell + (cols - 1) * nameGap;
  const nameH = rows * nameCell + (rows - 1) * nameGap;
  const nameX = areaX;
  const nameY = 82;

  const rand = mulberry32(seedFromString(`${config.username}:${shortName}:header`));
  const nameRects = [];
  const bgLevelRules = new Map();
  let bgRuleIdx = 0;

  // Group background cells by random initial contribution level (1..4) for tiny CSS
  const randLevels = [1, 2, 3, 4];
  const colWaves = Math.min(cols, 24);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = nameX + c * nameStep;
      const y = nameY + r * nameStep;
      const cw = Math.min(colWaves - 1, Math.floor((c / Math.max(1, cols - 1)) * colWaves));
      const isName = nameGrid[r][c];
      const randomLvl = rand() > 0.34 ? randLevels[Math.floor(rand() * randLevels.length)] : 0;

      if (isName) {
        const finalColor = theme.name === 'light'
          ? (r % 3 === 0 ? theme.accentStrong : theme.accent)
          : (r % 3 === 0 ? theme.accentStrong : theme.accent);
        const clsKey = `nm-c-${cw}`;
        nameRects.push(`<rect class="nm-on ${clsKey}" x="${x}" y="${y}" width="${nameCell}" height="${nameCell}" rx="3.2" fill="${finalColor}" />`);
      } else {
        let lvlCls = '';
        if (randomLvl > 0) {
          if (!bgLevelRules.has(randomLvl)) {
            bgLevelRules.set(randomLvl, `nm-rand-${bgRuleIdx++}`);
          }
          lvlCls = `${bgLevelRules.get(randomLvl)} nm-bg-w-${cw % 12}`;
        }
        nameRects.push(`<rect class="nm-off ${lvlCls}" x="${x}" y="${y}" width="${nameCell}" height="${nameCell}" rx="3.2" fill="${theme.gridBgSquare}" />`);
      }
    }
  }

  let extraBgKeyframes = '';
  for (const [lvl, cls] of bgLevelRules.entries()) {
    const randColor = theme.squares[lvl];
    extraBgKeyframes += `
    .${cls} { animation: nm-bg-fade-${lvl} 12s ease-in-out infinite both; }
    @keyframes nm-bg-fade-${lvl} {
      0%, 7% { fill: ${randColor}; opacity: 0.9; }
      18%, 85% { fill: ${theme.gridBgSquare}; opacity: 0.65; }
      92%, 100% { fill: ${randColor}; opacity: 0.9; }
    }`;
  }

  // Soft light sweep gradient clip across the name grid
  const defs = `
    <clipPath id="name-grid-clip">
      <rect x="${nameX}" y="${nameY}" width="${nameW}" height="${nameH}" rx="6" />
    </clipPath>
    <linearGradient id="sweep-grad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${theme.nameGlow}" stop-opacity="0" />
      <stop offset="50%" stop-color="${theme.nameGlow}" stop-opacity="${theme.name === 'light' ? '0.68' : '0.45'}" />
      <stop offset="100%" stop-color="${theme.nameGlow}" stop-opacity="0" />
    </linearGradient>
    <clipPath id="av-frame-clip">
      <rect x="${avX - 10}" y="${avY - 10}" width="${(avTotal + 20).toFixed(1)}" height="${(avTotal + 20).toFixed(1)}" rx="14" />
    </clipPath>
  `;

  const styles = `
    .av-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: av-pop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes av-pop {
      0% { opacity: 0; transform: scale(0.2); }
      7%, 85% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.25); }
    }
${buildWaveRules('av-w', avWaves, 0.045)}
    .nm-on {
      transform-box: fill-box;
      transform-origin: center;
      animation: nm-light 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes nm-light {
      0%, 4% { opacity: 0.25; transform: scale(0.6); fill: ${theme.squares[1]}; }
      11%, 84% { opacity: 1; transform: scale(1); }
      92%, 100% { opacity: 0.25; transform: scale(0.6); fill: ${theme.squares[1]}; }
    }
${buildWaveRules('nm-c', colWaves, 0.055, 0.3)}
${extraBgKeyframes}
${buildWaveRules('nm-bg-w', 12, 0.035)}
    .sweep-bar {
      animation: light-sweep 12s ease-in-out infinite both;
    }
    @keyframes light-sweep {
      0%, 24% { transform: translateX(-220px); opacity: 0; }
      28% { opacity: 1; }
      46% { transform: translateX(${nameW + 180}px); opacity: 1; }
      49%, 100% { transform: translateX(${nameW + 180}px); opacity: 0; }
    }
    .meta-fade {
      animation: meta-in 12s ease-out infinite both;
    }
    @keyframes meta-in {
      0%, 8% { opacity: 0; transform: translateY(6px); }
      18%, 85% { opacity: 1; transform: translateY(0); }
      92%, 100% { opacity: 0; transform: translateY(4px); }
    }
  `;

  const roleLines = wrapText(role, 54, 2);
  const roleY = nameY + nameH + 34;

  const body = `
  <!-- Avatar frame -->
  <rect x="${avX - 10}" y="${avY - 10}" width="${(avTotal + 20).toFixed(1)}" height="${(avTotal + 20).toFixed(1)}" rx="14" fill="${theme.surface}" stroke="${theme.surfaceBorder}" stroke-width="1" />
  <g clip-path="url(#av-frame-clip)">
    ${avRects.join('\n    ')}
  </g>

  <!-- Handle eyebrow -->
  <g class="meta-fade">
    <rect x="${areaX}" y="44" width="9" height="9" rx="2.2" fill="${theme.accent}" />
    <text class="mono" x="${areaX + 18}" y="52.5" font-size="13" font-weight="700" fill="${theme.accentStrong}" letter-spacing="0.06em">${escapeXml(handle)}</text>
    <text class="mono muted" x="${width - 48}" y="52.5" text-anchor="end" font-size="12">40×40 portrait · live SVG</text>
  </g>

  <!-- Pixel font name grid -->
  <g>
    ${nameRects.join('\n    ')}
  </g>
  <g clip-path="url(#name-grid-clip)" pointer-events="none">
    <rect class="sweep-bar" x="${nameX}" y="${nameY - 6}" width="160" height="${nameH + 12}" fill="url(#sweep-grad)" opacity="0" />
  </g>

  <!-- Role & Location -->
  <g class="meta-fade">
    ${roleLines.map((line, i) => `<text class="mono txt" x="${areaX}" y="${roleY + i * 24}" font-size="16" font-weight="700">${escapeXml(line)}</text>`).join('\n    ')}
    <g transform="translate(${areaX}, ${roleY + roleLines.length * 24 + 12})">
      <rect x="0" y="2" width="12" height="12" rx="3" fill="${theme.squares[2]}" />
      <rect x="4" y="6" width="4" height="4" rx="1" fill="${theme.accentStrong}" />
      <text class="mono muted" x="20" y="12.5" font-size="13.5">${escapeXml(location)}</text>
    </g>
  </g>
`;

  return renderSvgDocument({
    width,
    height,
    title: `${shortName} — ${config.username}`,
    ariaLabel: `Header card for ${config.username}: ${role} in ${location}`,
    theme,
    fontCss,
    styles,
    defs,
    body,
  });
}

/**
 * 2. About Card (1280 x 260) — git log --graph panel
 */
export async function renderAboutCard({ config, theme }) {
  const width = 1280;
  const height = 260;
  const entries = (config.about ?? []).slice(0, 4);
  const rows = entries.map((entry, idx) => ({
    hash: shortHash(`${config.username}:${entry.message}:${entry.date}:${idx}`),
    message: entry.message,
    date: entry.date,
    isHead: idx === 0,
  }));

  const textUsed = [
    'git log --graph --oneline',
    '(HEAD -> main)',
    'ABOUT',
    ...rows.flatMap((r) => [r.hash, r.message, r.date]),
  ].join(' ');
  const fontCss = await embedSubsetFonts(textUsed, [400, 700]);

  const startY = 86;
  const rowGap = 42;
  const lineX = 56;
  const lineLen = (rows.length - 1) * rowGap;

  const styles = `
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: draw-line 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes draw-line {
      0%, 4% { stroke-dashoffset: ${lineLen}; opacity: 0.2; }
      24%, 86% { stroke-dashoffset: 0; opacity: 1; }
      93%, 100% { stroke-dashoffset: ${lineLen}; opacity: 0.2; }
    }
    .commit-row {
      animation: row-pop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes row-pop {
      0% { opacity: 0; transform: translateX(-10px); }
      8%, 86% { opacity: 1; transform: translateX(0); }
      93%, 100% { opacity: 0; transform: translateX(-6px); }
    }
    .commit-node {
      transform-box: fill-box;
      transform-origin: center;
      animation: node-pop 12s cubic-bezier(0.34, 1.56, 0.64, 1) infinite both;
    }
    @keyframes node-pop {
      0% { opacity: 0; transform: scale(0.2); }
      8%, 86% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.2); }
    }
${buildWaveRules('cr', rows.length, 0.28, 0.15)}
  `;

  const rowMarkup = rows
    .map((r, i) => {
      const y = startY + i * rowGap;
      const headOffset = r.isHead ? 156 : 0;
      const msgX = 166 + headOffset;
      const nodeFill = i === 0 ? theme.accent : theme.squares[Math.max(1, 4 - i)];
      return `
  <g class="commit-row cr-${i}">
    <rect class="commit-node cr-${i}" x="${lineX - 7}" y="${y - 7}" width="14" height="14" rx="3.5" fill="${nodeFill}" stroke="${theme.card}" stroke-width="2" />
    <text class="mono" x="82" y="${y + 5}" font-size="13.5" font-weight="700" fill="${theme.accentStrong}">${escapeXml(r.hash)}</text>
    ${r.isHead ? `
    <rect x="156" y="${y - 12}" width="144" height="23" rx="6" fill="${theme.headBadgeBg}" />
    <text class="mono" x="228" y="${y + 3.5}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${theme.headBadgeText}">(HEAD -&gt; main)</text>` : ''}
    <text class="mono txt" x="${msgX}" y="${y + 5}" font-size="14.5">${escapeXml(r.message)}</text>
    <text class="mono muted" x="${width - 42}" y="${y + 5}" text-anchor="end" font-size="12.5">${escapeXml(r.date)}</text>
  </g>`;
    })
    .join('\n');

  const body = `
  <!-- Title bar -->
  <rect x="34" y="28" width="12" height="12" rx="3" fill="${theme.accent}" />
  <text class="mono txt" x="56" y="39" font-size="14" font-weight="700" letter-spacing="0.06em">ABOUT</text>
  <text class="mono muted" x="122" y="39" font-size="13">$ git log --graph --oneline</text>
  <line x1="34" y1="56" x2="${width - 34}" y2="56" stroke="${theme.border}" stroke-width="1" />

  <!-- Branch spine -->
  <line class="branch-line" x1="${lineX}" y1="${startY}" x2="${lineX}" y2="${startY + lineLen}" stroke="${theme.squares[2]}" stroke-width="3" stroke-linecap="round" />

  ${rowMarkup}
`;

  return renderSvgDocument({
    width,
    height,
    title: 'About — git log --graph',
    ariaLabel: `About panel formatted as git log for ${config.username}`,
    theme,
    fontCss,
    styles,
    body,
  });
}

/**
 * 3. Stack Card (1280 x 290) — 8 square tiles per row
 */
export async function renderStackCard({ config, theme }) {
  const width = 1280;
  const height = 290;
  const tools = (config.stack ?? []).slice(0, 16);
  const cols = 8;
  const gap = 14;
  const padX = 34;
  const tileW = Math.floor((width - padX * 2 - gap * (cols - 1)) / cols); // ~139
  const tileH = 88;
  const startY = 74;

  const textUsed = ['STACK', `${tools.length} tools`, ...tools].join(' ');
  const fontCss = await embedSubsetFonts(textUsed, [400, 700]);

  const styles = `
    .tile {
      transform-box: fill-box;
      transform-origin: center;
      animation: tile-flip 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes tile-flip {
      0% { opacity: 0; transform: scaleX(0.05) scaleY(0.92); }
      7%, 85% { opacity: 1; transform: scaleX(1) scaleY(1); }
      92%, 100% { opacity: 0; transform: scaleX(0.05) scaleY(0.92); }
    }
${buildWaveRules('tl', tools.length, 0.08, 0.08)}
  `;

  const tilesMarkup = tools
    .map((tool, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = padX + col * (tileW + gap);
      const y = startY + row * (tileH + gap);
      const iconColor = (i + row) % 3 === 0 ? theme.tileAccent : theme.tileIcon;
      return `
  <g class="tile tl-${i}">
    <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${theme.surface}" stroke="${theme.surfaceBorder}" stroke-width="1" />
    <rect x="${x + 10}" y="${y + 10}" width="6" height="6" rx="1.5" fill="${theme.squares[Math.min(4, (i % 4) + 1)]}" />
    ${renderIconMarkup(tool, { x: Math.round(x + (tileW - 28) / 2), y: y + 19, size: 28, color: iconColor })}
    <text class="mono txt" x="${x + tileW / 2}" y="${y + 68}" text-anchor="middle" font-size="11.5" font-weight="700">${escapeXml(tool)}</text>
  </g>`;
    })
    .join('\n');

  const body = `
  <rect x="34" y="28" width="12" height="12" rx="3" fill="${theme.accent}" />
  <text class="mono txt" x="56" y="39" font-size="14" font-weight="700" letter-spacing="0.06em">STACK</text>
  <text class="mono muted" x="${width - 34}" y="39" text-anchor="end" font-size="12.5">${escapeXml(`${tools.length} tools`)}</text>
  <line x1="34" y1="54" x2="${width - 34}" y2="54" stroke="${theme.border}" stroke-width="1" />
  ${tilesMarkup}
`;

  return renderSvgDocument({
    width,
    height,
    title: 'Tech Stack',
    ariaLabel: `Tech stack tiles: ${tools.join(', ')}`,
    theme,
    fontCss,
    styles,
    body,
  });
}

/**
 * 4. Stats Card (630 x 300, half width) — stacked block towers with log scale
 */
export async function renderStatsCard({ data, theme }) {
  const width = 630;
  const height = 300;
  const items = [
    { key: 'Commits', value: data.stats.commits },
    { key: 'PRs', value: data.stats.prs },
    { key: 'Issues', value: data.stats.issues },
    { key: 'Stars', value: data.stats.stars },
    { key: 'Repos', value: data.stats.repos },
  ];

  const maxLog = Math.max(...items.map((it) => Math.log10(Math.max(0, it.value) + 1)), 1);
  const maxBlocks = 10;
  const baseLineY = 238;
  const blockW = 58;
  const blockH = 12;
  const blockGap = 4;
  const blockStep = blockH + blockGap;

  const textUsed = [
    'STATS',
    'log scale',
    'Sample data',
    ...items.flatMap((it) => [it.key, formatNumber(it.value)]),
  ].join(' ');
  const fontCss = await embedSubsetFonts(textUsed, [400, 700]);

  const towers = items.map((it, idx) => {
    const val = Math.max(0, it.value);
    const ratio = Math.log10(val + 1) / maxLog;
    const count = val === 0 ? 1 : Math.max(2, Math.round(ratio * maxBlocks));
    const cx = 78 + idx * 118;
    return { ...it, count, cx };
  });

  const styles = `
    .blk {
      transform-box: fill-box;
      transform-origin: center;
      animation: blk-drop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes blk-drop {
      0% { opacity: 0; transform: translateY(-28px) scaleY(0.8); }
      7%, 85% { opacity: 1; transform: translateY(0) scaleY(1); }
      92%, 100% { opacity: 0; transform: translateY(10px) scaleY(0.8); }
    }
    .val-lbl {
      animation: lbl-in 12s ease-out infinite both;
    }
    @keyframes lbl-in {
      0%, 10% { opacity: 0; transform: translateY(6px); }
      18%, 85% { opacity: 1; transform: translateY(0); }
      92%, 100% { opacity: 0; }
    }
${buildWaveRules('bd', 16, 0.06, 0.06)}
  `;

  const markup = towers
    .map((t, colIdx) => {
      const blocks = [];
      for (let b = 0; b < t.count; b += 1) {
        const y = baseLineY - (b + 1) * blockStep + blockGap;
        const shadeIdx = t.value === 0 ? 0 : Math.min(4, Math.floor((b / Math.max(1, maxBlocks - 1)) * 4) + 1);
        const waveIdx = Math.min(15, colIdx + b);
        blocks.push(
          `<rect class="blk bd-${waveIdx}" x="${t.cx - blockW / 2}" y="${y}" width="${blockW}" height="${blockH}" rx="3.2" fill="${theme.squares[shadeIdx]}" />`,
        );
      }
      const numY = baseLineY - t.count * blockStep - 6;
      return `
  <g>
    ${blocks.join('\n    ')}
    <text class="mono txt val-lbl" x="${t.cx}" y="${numY}" text-anchor="middle" font-size="15" font-weight="700">${escapeXml(formatNumber(t.value))}</text>
    <text class="mono muted" x="${t.cx}" y="${baseLineY + 26}" text-anchor="middle" font-size="12.5">${escapeXml(t.key)}</text>
  </g>`;
    })
    .join('\n');

  const body = `
  <rect x="28" y="24" width="12" height="12" rx="3" fill="${theme.accent}" />
  <text class="mono txt" x="48" y="35" font-size="14" font-weight="700" letter-spacing="0.06em">STATS</text>
  ${data.isSample
    ? renderSampleBadge({ x: width - 130, y: 19, theme })
    : `<text class="mono muted" x="${width - 28}" y="35" text-anchor="end" font-size="11.5">log scale</text>`}
  <line x1="28" y1="50" x2="${width - 28}" y2="50" stroke="${theme.border}" stroke-width="1" />

  <!-- Baseline -->
  <line x1="36" y1="${baseLineY + 4}" x2="${width - 36}" y2="${baseLineY + 4}" stroke="${theme.surfaceBorder}" stroke-width="1.5" />
  ${markup}
`;

  return renderSvgDocument({
    width,
    height,
    title: 'GitHub Stats',
    ariaLabel: `Stats card: ${items.map((i) => `${i.key} ${i.value}`).join(', ')}${data.isSample ? ' (Sample data)' : ''}`,
    theme,
    fontCss,
    styles,
    body,
  });
}

/**
 * 5. Languages Card (630 x 300, half width) — 10x10 grid (1 square = 1%)
 */
export async function renderLanguagesCard({ data, theme }) {
  const width = 630;
  const height = 300;
  const topLangs = (data.languages ?? []).slice(0, 6);
  const restBytes = (data.languages ?? []).slice(6).reduce((s, l) => s + (l.bytes ?? 0), 0);
  const sourceItems = topLangs.map((l) => ({ name: l.name, value: l.bytes || l.percentage || 0 }));
  if (restBytes > 0) {
    sourceItems.push({ name: 'Other', value: restBytes });
  }

  const allocated = allocateSquares(sourceItems, 100);
  const colored = allocated.map((item, idx) => ({
    ...item,
    color: getLangColor(item.name, idx, theme),
  }));

  const textUsed = [
    'LANGUAGES',
    '1 sq = 1%',
    'Sample data',
    ...colored.flatMap((c) => [c.name, `${c.count}%`]),
  ].join(' ');
  const fontCss = await embedSubsetFonts(textUsed, [400, 700]);

  // Expand to 100 squares
  const cells = [];
  for (const lang of colored) {
    for (let i = 0; i < lang.count; i += 1) {
      cells.push({ name: lang.name, color: lang.color });
    }
  }
  while (cells.length < 100) {
    cells.push({ name: 'Other', color: theme.gridBgSquare });
  }

  const gridX = 36;
  const gridY = 74;
  const cellSize = 16;
  const cellGap = 3.5;
  const step = cellSize + cellGap;

  const waveCount = 20;
  const cellRects = cells.slice(0, 100).map((cell, idx) => {
    const row = Math.floor(idx / 10);
    const col = idx % 10;
    const x = (gridX + col * step).toFixed(1);
    const y = (gridY + row * step).toFixed(1);
    const wave = Math.min(waveCount - 1, Math.floor((idx / 100) * waveCount));
    return `<rect class="lg-sq lg-w-${wave}" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="3.4" fill="${cell.color}" />`;
  });

  const legendX = 270;
  const legendY = 86;
  const legendMarkup = colored
    .slice(0, 7)
    .map((lang, idx) => {
      const y = legendY + idx * 27;
      return `
  <g class="lg-leg lg-l-${idx}">
    <rect x="${legendX}" y="${y - 10}" width="12" height="12" rx="3" fill="${lang.color}" />
    <text class="mono txt" x="${legendX + 20}" y="${y}" font-size="13" font-weight="700">${escapeXml(lang.name)}</text>
    <text class="mono muted" x="${width - 36}" y="${y}" text-anchor="end" font-size="13">${escapeXml(`${lang.count}%`)}</text>
  </g>`;
    })
    .join('\n');

  const styles = `
    .lg-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: lg-pop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes lg-pop {
      0% { opacity: 0; transform: scale(0.2); }
      6%, 85% { opacity: 1; transform: scale(1); }
      92%, 100% { opacity: 0; transform: scale(0.2); }
    }
${buildWaveRules('lg-w', waveCount, 0.055, 0.05)}
    .lg-leg {
      animation: lg-in 12s ease-out infinite both;
    }
    @keyframes lg-in {
      0%, 5% { opacity: 0; transform: translateX(6px); }
      14%, 85% { opacity: 1; transform: translateX(0); }
      92%, 100% { opacity: 0; }
    }
${buildWaveRules('lg-l', Math.max(1, colored.length), 0.12, 0.18)}
  `;

  const body = `
  <rect x="28" y="24" width="12" height="12" rx="3" fill="${theme.accent}" />
  <text class="mono txt" x="48" y="35" font-size="14" font-weight="700" letter-spacing="0.06em">LANGUAGES</text>
  ${data.isSample
    ? renderSampleBadge({ x: width - 130, y: 19, theme })
    : `<text class="mono muted" x="${width - 28}" y="35" text-anchor="end" font-size="11.5">1 sq = 1%</text>`}
  <line x1="28" y1="50" x2="${width - 28}" y2="50" stroke="${theme.border}" stroke-width="1" />

  <g>
    ${cellRects.join('\n    ')}
  </g>
  <g>
    ${legendMarkup}
  </g>
  <text class="mono muted" x="${gridX}" y="${gridY + 10 * step + 12}" font-size="11">10×10 grid · 1 sq = 1%</text>
`;

  return renderSvgDocument({
    width,
    height,
    title: 'Languages',
    ariaLabel: `Languages breakdown: ${colored.map((l) => `${l.name} ${l.count}%`).join(', ')}${data.isSample ? ' (Sample data)' : ''}`,
    theme,
    fontCss,
    styles,
    body,
  });
}

/**
 * 6. Streak Card (1280 x 280) — full year graph + longest streak animation + totals
 */
export async function renderStreakCard({ data, theme }) {
  const width = 1280;
  const height = 280;
  const weeks = data.calendar.weeks ?? [];
  const total = data.calendar.total ?? 0;
  const current = data.calendar.streaks?.current ?? { count: 0, start: null, end: null, dates: [] };
  const longest = data.calendar.streaks?.longest ?? { count: 0, start: null, end: null, dates: [] };
  const longestIndex = new Map((longest.dates ?? []).map((d, i) => [d, i]));

  const currentRange = formatDateRange(current.start, current.end);
  const longestRange = formatDateRange(longest.start, longest.end);
  const textUsed = [
    'CONTRIBUTION STREAK',
    'Sample data',
    'Total Contributions',
    'Current Streak',
    'Longest Streak',
    'Less',
    'More',
    'days',
    'day',
    formatNumber(total),
    String(current.count),
    String(longest.count),
    currentRange,
    longestRange,
    'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec',
  ].join(' ');
  const fontCss = await embedSubsetFonts(textUsed, [400, 700]);

  const gridX = 40;
  const gridY = 92;
  const cellSize = 12.5;
  const cellGap = 3;
  const step = cellSize + cellGap;

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabels = [];
  let lastMonth = -1;

  const dayRects = [];
  const streakCount = Math.max(1, longest.count);
  const maxStreakWaves = 32;

  for (let w = 0; w < weeks.length; w += 1) {
    const days = weeks[w];
    if (days.length > 0 && days[0].date) {
      const m = Number(days[0].date.slice(5, 7)) - 1;
      if (m !== lastMonth && w > 0) {
        monthLabels.push(
          `<text class="mono muted" x="${(gridX + w * step).toFixed(1)}" y="${gridY - 10}" font-size="10.5">${months[m]}</text>`,
        );
        lastMonth = m;
      } else if (w === 0) {
        lastMonth = m;
      }
    }

    for (const day of days) {
      const d = day.weekday ?? 0;
      const x = (gridX + w * step).toFixed(1);
      const y = (gridY + d * step).toFixed(1);
      const fill = theme.squares[Math.max(0, Math.min(4, day.level ?? 0))];
      const stIdx = longestIndex.get(day.date);
      const baseWave = Math.min(19, Math.floor((w / Math.max(1, weeks.length - 1)) * 20));

      dayRects.push(
        `<rect class="cal-sq cal-w-${baseWave}" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="2.8" fill="${fill}" />`,
      );

      if (stIdx !== undefined) {
        const sw = Math.min(maxStreakWaves - 1, Math.floor((stIdx / Math.max(1, streakCount - 1)) * maxStreakWaves));
        dayRects.push(
          `<rect class="st-hl st-w-${sw}" x="${(Number(x) - 0.5).toFixed(1)}" y="${(Number(y) - 0.5).toFixed(1)}" width="${cellSize + 1}" height="${cellSize + 1}" rx="3" fill="${theme.streakHighlight}" stroke="${theme.streakOutline}" stroke-width="1.3" />`,
        );
      }
    }
  }

  const statsX = 886;
  const styles = `
    .cal-sq {
      animation: cal-in 14s ease-out infinite both;
    }
    @keyframes cal-in {
      0% { opacity: 0.12; }
      8%, 88% { opacity: 1; }
      94%, 100% { opacity: 0.12; }
    }
${buildWaveRules('cal-w', 20, 0.04)}
    .st-hl {
      transform-box: fill-box;
      transform-origin: center;
      animation: st-pop 14s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes st-pop {
      0%, 10% { opacity: 0; transform: scale(0.5); }
      14%, 87% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0; transform: scale(0.5); }
    }
${buildWaveRules('st-w', maxStreakWaves, 0.065, 0.85)}
    .st-kpi {
      animation: kpi-in 14s ease-out infinite both;
    }
    @keyframes kpi-in {
      0%, 6% { opacity: 0; transform: translateY(6px); }
      14%, 88% { opacity: 1; transform: translateY(0); }
      94%, 100% { opacity: 0; }
    }
  `;

  const body = `
  <rect x="34" y="26" width="12" height="12" rx="3" fill="${theme.accent}" />
  <text class="mono txt" x="56" y="37" font-size="14" font-weight="700" letter-spacing="0.06em">CONTRIBUTION STREAK</text>
  ${data.isSample ? renderSampleBadge({ x: width - 138, y: 21, theme }) : ''}
  <line x1="34" y1="54" x2="${width - 34}" y2="54" stroke="${theme.border}" stroke-width="1" />

  <!-- Contribution Calendar -->
  <g>
    ${monthLabels.join('\n    ')}
    ${dayRects.join('\n    ')}
  </g>

  <!-- Legend -->
  <g transform="translate(${gridX}, 224)">
    <text class="mono muted" x="0" y="10" font-size="10.5">Less</text>
    ${theme.squares.map((c, i) => `<rect x="${34 + i * 16}" y="0" width="11.5" height="11.5" rx="2.4" fill="${c}" />`).join('')}
    <text class="mono muted" x="${34 + 5 * 16 + 4}" y="10" font-size="10.5">More</text>
  </g>

  <!-- Divider -->
  <line x1="${statsX - 24}" y1="74" x2="${statsX - 24}" y2="246" stroke="${theme.border}" stroke-width="1" />

  <!-- Right side KPIs -->
  <g class="st-kpi">
    <text class="mono muted" x="${statsX}" y="94" font-size="11.5">Total Contributions</text>
    <text class="mono txt" x="${statsX}" y="122" font-size="28" font-weight="700">${escapeXml(formatNumber(total))}</text>

    <text class="mono muted" x="${statsX}" y="156" font-size="11.5">Current Streak</text>
    <text class="mono" x="${statsX}" y="182" font-size="22" font-weight="700" fill="${theme.accentStrong}">${escapeXml(`${current.count} ${current.count === 1 ? 'day' : 'days'}`)}</text>
    <text class="mono muted" x="${statsX + 124}" y="180" font-size="10.5">${escapeXml(currentRange)}</text>

    <text class="mono muted" x="${statsX}" y="216" font-size="11.5">Longest Streak</text>
    <text class="mono" x="${statsX}" y="242" font-size="22" font-weight="700" fill="${theme.accent}">${escapeXml(`${longest.count} ${longest.count === 1 ? 'day' : 'days'}`)}</text>
    <text class="mono muted" x="${statsX + 124}" y="240" font-size="10.5">${escapeXml(longestRange)}</text>
  </g>
`;

  return renderSvgDocument({
    width,
    height,
    title: 'Contribution Streak',
    ariaLabel: `Contribution streak card: ${total} total, ${current.count} day current streak, ${longest.count} day longest streak${data.isSample ? ' (Sample data)' : ''}`,
    theme,
    fontCss,
    styles,
    body,
  });
}

/**
 * 7a. Projects Heading Card (1280 x 72)
 */
export async function renderProjectsHeadingCard({ config, theme }) {
  const width = 1280;
  const height = 72;
  const count = (config.projects ?? []).length;
  const textUsed = `PROJECTS ${count} selected repositories`;
  const fontCss = await embedSubsetFonts(textUsed, [400, 700]);

  const squares = Array.from({ length: 6 }, (_, i) => {
    const shade = theme.squares[Math.min(4, (i % 4) + 1)];
    return `<rect class="ph-sq ph-w-${i}" x="${width - 134 + i * 16}" y="29" width="12" height="12" rx="2.8" fill="${shade}" />`;
  }).join('');

  const styles = `
    .ph-sq {
      animation: ph-pulse 11s ease-in-out infinite both;
    }
    @keyframes ph-pulse {
      0% { opacity: 0.2; }
      10%, 84% { opacity: 1; }
      92%, 100% { opacity: 0.2; }
    }
${buildWaveRules('ph-w', 6, 0.12)}
  `;

  const body = `
  <rect x="34" y="29" width="14" height="14" rx="3.2" fill="${theme.accent}" />
  <text class="mono txt" x="58" y="42" font-size="15" font-weight="700" letter-spacing="0.08em">PROJECTS</text>
  <text class="mono muted" x="164" y="41" font-size="13">${escapeXml(`${count} selected repositories`)}</text>
  ${squares}
`;

  return renderSvgDocument({
    width,
    height,
    title: 'Projects',
    ariaLabel: `Projects section heading (${count} repositories)`,
    theme,
    fontCss,
    styles,
    body,
    radius: 14,
  });
}

/**
 * 7b. Individual Project Card (630 x 210, half width)
 */
export async function renderProjectCard({ project, index, theme }) {
  const width = 630;
  const height = 210;
  const descLines = wrapText(project.description, 52, 2);
  const tags = (project.tags ?? []).slice(0, 3);
  const langColor = getLangColor(project.language || 'Code', index, theme);
  const textUsed = [
    project.name,
    project.language || '',
    '↗',
    ...descLines,
    ...tags,
  ].join(' ');
  const fontCss = await embedSubsetFonts(textUsed, [400, 700]);

  const styles = `
    .pj-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: pj-in 11s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes pj-in {
      0% { opacity: 0; transform: scale(0.3); }
      9%, 85% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.3); }
    }
${buildWaveRules('pj-w', 5, 0.08, 0.08 * index)}
    .pj-body {
      animation: pj-fade 11s ease-out infinite both;
      animation-delay: ${(index * 0.1).toFixed(2)}s;
    }
    @keyframes pj-fade {
      0% { opacity: 0.2; transform: translateY(4px); }
      10%, 86% { opacity: 1; transform: translateY(0); }
      93%, 100% { opacity: 0.2; }
    }
  `;

  // Mini decorative corner squares
  const cornerSquares = [0, 1, 2, 3, 4]
    .map((s) => `<rect class="pj-sq pj-w-${s}" x="${width - 108 + s * 16}" y="28" width="11" height="11" rx="2.6" fill="${theme.squares[Math.min(4, ((s + index) % 4) + 1)]}" />`)
    .join('');

  // Tag pills
  let tagX = 28;
  const tagY = 152;
  const tagMarkup = tags
    .map((tag) => {
      const w = Math.max(54, Math.round(tag.length * 7.6 + 22));
      const el = `
      <rect x="${tagX}" y="${tagY}" width="${w}" height="26" rx="7" fill="${theme.pillBg}" stroke="${theme.surfaceBorder}" stroke-width="1" />
      <text class="mono" x="${tagX + w / 2}" y="${tagY + 17}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${theme.pillText}">${escapeXml(tag)}</text>`;
      tagX += w + 8;
      return el;
    })
    .join('');

  const body = `
  <g class="pj-body">
    <rect x="28" y="28" width="12" height="12" rx="3" fill="${theme.accent}" />
    <text class="mono txt" x="48" y="40" font-size="18" font-weight="700">${escapeXml(project.name)}</text>
    ${cornerSquares}

    ${descLines.map((line, i) => `<text class="mono muted" x="28" y="${78 + i * 24}" font-size="14">${escapeXml(line)}</text>`).join('\n    ')}

    <g transform="translate(28, 126)">
      <rect x="0" y="1" width="11" height="11" rx="2.6" fill="${langColor}" />
      <text class="mono txt" x="18" y="11" font-size="12.5" font-weight="700">${escapeXml(project.language || 'Code')}</text>
    </g>

    ${tagMarkup}
    <text class="mono" x="${width - 28}" y="${tagY + 18}" text-anchor="end" font-size="14" font-weight="700" fill="${theme.accentStrong}">↗</text>
  </g>
`;

  return renderSvgDocument({
    width,
    height,
    title: project.name,
    ariaLabel: `${project.name} (${project.language}): ${project.description}`,
    theme,
    fontCss,
    styles,
    body,
  });
}

/**
 * 8. Link Button Card (305 x 84)
 */
export async function renderLinkCard({ link, index, theme }) {
  const width = 305;
  const height = 84;
  const textUsed = `${link.label} ${link.handle || ''}`;
  const fontCss = await embedSubsetFonts(textUsed, [400, 700]);

  const styles = `
    .lk-sq {
      animation: lk-in 10s ease-in-out infinite both;
    }
    @keyframes lk-in {
      0% { opacity: 0.25; }
      10%, 86% { opacity: 1; }
      93%, 100% { opacity: 0.25; }
    }
${buildWaveRules('lk-w', 4, 0.14, index * 0.1)}
  `;

  const dots = [0, 1, 2]
    .map((d) => `<rect class="lk-sq lk-w-${d}" x="${width - 56 + d * 12}" y="36" width="8" height="8" rx="2" fill="${theme.squares[Math.min(4, ((d + index) % 3) + 2)]}" />`)
    .join('');

  const handle = String(link.handle || '').length > 21
    ? `${String(link.handle).slice(0, 19)}…`
    : String(link.handle || '');

  const body = `
  <rect x="18" y="18" width="48" height="48" rx="12" fill="${theme.surface}" stroke="${theme.surfaceBorder}" stroke-width="1" />
  ${renderIconMarkup(link.label, { x: 30, y: 30, size: 24, color: theme.tileAccent })}
  <text class="mono txt" x="80" y="38" font-size="15.5" font-weight="700">${escapeXml(link.label)}</text>
  <text class="mono muted" x="80" y="57" font-size="11.5">${escapeXml(handle)}</text>
  ${dots}
`;

  return renderSvgDocument({
    width,
    height,
    title: link.label,
    ariaLabel: `${link.label}: ${link.handle}`,
    theme,
    fontCss,
    styles,
    body,
    radius: 14,
  });
}

/**
 * 9. Footer Card (1280 x 110) — git push origin main + square bar + Everything up-to-date
 */
export async function renderFooterCard({ theme }) {
  const width = 1280;
  const height = 110;
  const cmdText = '$ git push origin main';
  const doneText = 'Everything up-to-date';
  const textUsed = `${cmdText} ${doneText}`;
  const fontCss = await embedSubsetFonts(textUsed, [400, 700]);

  const barCount = 24;
  const barX = 360;
  const barY = 47;
  const sqSize = 18;
  const sqGap = 6;

  const squares = Array.from({ length: barCount }, (_, i) => {
    const shadeIdx = Math.min(4, Math.floor((i / (barCount - 1)) * 4) + 1);
    return `
    <rect x="${barX + i * (sqSize + sqGap)}" y="${barY}" width="${sqSize}" height="${sqSize}" rx="4" fill="${theme.gridBgSquare}" />
    <rect class="ft-sq ft-w-${i}" x="${barX + i * (sqSize + sqGap)}" y="${barY}" width="${sqSize}" height="${sqSize}" rx="4" fill="${theme.squares[shadeIdx]}" />`;
  }).join('');

  const styles = `
    .ft-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: ft-fill 10s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes ft-fill {
      0%, 4% { opacity: 0; transform: scale(0.35); }
      10%, 84% { opacity: 1; transform: scale(1); }
      92%, 100% { opacity: 0; transform: scale(0.35); }
    }
${buildWaveRules('ft-w', barCount, 0.065, 0.15)}
    .ft-done {
      animation: ft-done-in 10s ease-out infinite both;
    }
    @keyframes ft-done-in {
      0%, 19% { opacity: 0; transform: translateX(-6px); }
      25%, 85% { opacity: 1; transform: translateX(0); }
      92%, 100% { opacity: 0; }
    }
  `;

  const body = `
  <rect x="34" y="49" width="12" height="12" rx="3" fill="${theme.accent}" />
  <text class="mono txt" x="56" y="60" font-size="16" font-weight="700">${escapeXml(cmdText)}</text>

  <g>
    ${squares}
  </g>

  <g class="ft-done">
    <rect x="${barX + barCount * (sqSize + sqGap) + 22}" y="49" width="10" height="10" rx="2.5" fill="${theme.accentStrong}" />
    <text class="mono" x="${barX + barCount * (sqSize + sqGap) + 40}" y="60" font-size="15.5" font-weight="700" fill="${theme.accentStrong}">${escapeXml(doneText)}</text>
  </g>
`;

  return renderSvgDocument({
    width,
    height,
    title: 'Footer — git push origin main',
    ariaLabel: 'git push origin main — Everything up-to-date',
    theme,
    fontCss,
    styles,
    body,
    radius: 16,
  });
}
