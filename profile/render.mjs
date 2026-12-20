import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { THEMES } from './lib/theme.mjs';
import { buildAvatarGrid } from './lib/avatar.mjs';
import { buildSampleData } from './lib/sample-data.mjs';
import {
  renderHeaderCard,
  renderAboutCard,
  renderStackCard,
  renderStatsCard,
  renderLanguagesCard,
  renderStreakCard,
  renderProjectsHeadingCard,
  renderProjectCard,
  renderLinkCard,
  renderFooterCard,
} from './lib/cards.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const CONFIG_PATH = resolve(__dirname, 'config.json');
const DATA_PATH = resolve(__dirname, 'data', 'github.json');
const CARDS_DIR = resolve(__dirname, 'cards');
const README_PATH = resolve(ROOT, 'README.md');

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

function escapeAttr(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function pictureTag({ base, alt, width }) {
  return [
    '<picture>',
    `  <source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${base}-dark.svg" />`,
    `  <source media="(prefers-color-scheme: light)" srcset="./profile/cards/${base}-light.svg" />`,
    `  <img alt="${escapeAttr(alt)}" src="./profile/cards/${base}-light.svg" width="${width}" />`,
    '</picture>',
  ].join('\n');
}

function inlinePicture({ base, alt, width }) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${base}-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="./profile/cards/${base}-light.svg" /><img alt="${escapeAttr(alt)}" src="./profile/cards/${base}-light.svg" width="${width}" /></picture>`;
}

function buildReadme(config, data) {
  const sampleNote = data.isSample ? ' (sample data)' : '';
  const projects = (config.projects ?? []).slice(0, 4);
  const links = (config.links ?? []).slice(0, 4);

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((proj, j) => {
      const idx = i + j + 1;
      const alt = `${proj.name} (${proj.language}) — ${proj.description}`;
      return `<a href="${escapeAttr(proj.url)}">${inlinePicture({ base: `project-${idx}`, alt, width: '49%' })}</a>`;
    });
    projectRows.push(`<p align="center">\n  ${pair.join('\n  ')}\n</p>`);
  }

  const linkRow = links
    .map((link, idx) => {
      const alt = `${link.label}: ${link.handle}`;
      return `<a href="${escapeAttr(link.url)}">${inlinePicture({ base: `link-${idx + 1}`, alt, width: '23%' })}</a>`;
    })
    .join('\n  ');

  return `<p align="center">
${pictureTag({
  base: 'header',
  alt: `${config.shortName} (${config.username}) — ${config.role} in ${config.location}`,
  width: '100%',
})}
</p>

<p align="center">
${pictureTag({
  base: 'about',
  alt: `About ${config.username} formatted as git log --graph`,
  width: '100%',
})}
</p>

<p align="center">
${pictureTag({
  base: 'stack',
  alt: `Tech stack: ${(config.stack ?? []).join(', ')}`,
  width: '100%',
})}
</p>

<p align="center">
  ${inlinePicture({
    base: 'stats',
    alt: `GitHub stats for ${config.username}: ${data.stats.commits} commits, ${data.stats.prs} PRs, ${data.stats.issues} issues, ${data.stats.stars} stars, ${data.stats.repos} repos${sampleNote}`,
    width: '49%',
  })}
  ${inlinePicture({
    base: 'languages',
    alt: `Top programming languages for ${config.username} as a 10x10 square grid${sampleNote}`,
    width: '49%',
  })}
</p>

<p align="center">
${pictureTag({
  base: 'streak',
  alt: `Contribution streak for ${config.username}: ${data.calendar.total} total contributions, ${data.calendar.streaks.current.count}-day current streak, ${data.calendar.streaks.longest.count}-day longest streak${sampleNote}`,
  width: '100%',
})}
</p>

<p align="center">
${pictureTag({
  base: 'projects-heading',
  alt: 'Projects section heading',
  width: '100%',
})}
</p>

${projectRows.join('\n\n')}

<p align="center">
  ${linkRow}
</p>

<p align="center">
${pictureTag({
  base: 'footer',
  alt: 'git push origin main — Everything up-to-date',
  width: '100%',
})}
</p>
`;
}

async function main() {
  const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));

  let data;
  if (await exists(DATA_PATH)) {
    data = JSON.parse(await readFile(DATA_PATH, 'utf8'));
    console.log(`Loaded fetched GitHub data from profile/data/github.json (${data.username})`);
  } else {
    data = buildSampleData(config.username);
    console.log('No profile/data/github.json found — using deterministic sample data with "Sample data" badges.');
  }

  const avatarPath = resolve(ROOT, config.avatar || 'profile/avatar.jpg');
  const avatarGrid = await buildAvatarGrid(avatarPath, 40);

  await mkdir(CARDS_DIR, { recursive: true });

  const tasks = [];
  for (const mode of ['light', 'dark']) {
    const theme = THEMES[mode];
    const pushCard = (base, svgPromise) => {
      tasks.push(
        svgPromise.then(async (svg) => {
          const outPath = resolve(CARDS_DIR, `${base}-${mode}.svg`);
          await writeFile(outPath, svg, 'utf8');
          return outPath;
        }),
      );
    };

    pushCard('header', renderHeaderCard({ config, avatarGrid, theme }));
    pushCard('about', renderAboutCard({ config, theme }));
    pushCard('stack', renderStackCard({ config, theme }));
    pushCard('stats', renderStatsCard({ data, theme }));
    pushCard('languages', renderLanguagesCard({ data, theme }));
    pushCard('streak', renderStreakCard({ data, theme }));
    pushCard('projects-heading', renderProjectsHeadingCard({ config, theme }));

    (config.projects ?? []).slice(0, 4).forEach((project, index) => {
      pushCard(`project-${index + 1}`, renderProjectCard({ project, index, theme }));
    });

    (config.links ?? []).slice(0, 4).forEach((link, index) => {
      pushCard(`link-${index + 1}`, renderLinkCard({ link, index, theme }));
    });

    pushCard('footer', renderFooterCard({ theme }));
  }

  const written = await Promise.all(tasks);
  await writeFile(README_PATH, buildReadme(config, data), 'utf8');

  console.log(`Rendered ${written.length} SVG cards into profile/cards/ and updated README.md`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
