import {
  siSpringboot,
  siTypescript,
  siJavascript,
  siReact,
  siNextdotjs,
  siNodedotjs,
  siExpress,
  siHtml5,
  siCss,
  siMongodb,
  siMysql,
  siGit,
  siGithub,
  siInstagram,
  siGmail,
} from 'simple-icons';

const SIMPLE_ICON_MAP = {
  'spring boot': siSpringboot,
  spring: siSpringboot,
  typescript: siTypescript,
  javascript: siJavascript,
  react: siReact,
  'next.js': siNextdotjs,
  nextjs: siNextdotjs,
  'node.js': siNodedotjs,
  nodejs: siNodedotjs,
  express: siExpress,
  html5: siHtml5,
  html: siHtml5,
  css: siCss,
  css3: siCss,
  mongodb: siMongodb,
  mysql: siMysql,
  git: siGit,
  github: siGithub,
  instagram: siInstagram,
  gmail: siGmail,
  email: siGmail,
};

// Clean 24x24 line-art fallback icons for entries not present in simple-icons v16.
const CUSTOM_LINE_ICONS = {
  java: (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5v-4z"/>
      <path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"/>
      <path d="M4 21h14"/>
      <path d="M9 3c1 1.5-1 2.5 0 4"/>
      <path d="M13 3c1 1.5-1 2.5 0 4"/>
    </g>`,
  'c#': (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M11 7a5 5 0 1 0 0 10"/>
      <path d="M15 9l-.8 6"/>
      <path d="M18.5 9l-.8 6"/>
      <path d="M13 10.8h6.5"/>
      <path d="M12.6 13.6h6.5"/>
    </g>`,
  'vs code': (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M16.5 3.5l4 2v13l-4 2-12-9.5 3-2.5 9 7.2V7.8l-9 7.2-3-2.5z"/>
    </g>`,
  linkedin: (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="3"/>
      <path d="M8 11v6"/>
      <path d="M8 7.5v.01"/>
      <path d="M12 17v-6"/>
      <path d="M12 13.5a2.5 2.5 0 0 1 5 0V17"/>
    </g>`,
  mail: (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2.5"/>
      <path d="M3.5 7l8.5 6 8.5-6"/>
    </g>`,
  code: (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 8l-4 4 4 4"/>
      <path d="M16 8l4 4-4 4"/>
      <path d="M13.5 6l-3 12"/>
    </g>`,
};

/**
 * Returns inline SVG markup (scaled inside a 24x24 box) for a tool or link name.
 */
export function renderIconMarkup(name, { x = 0, y = 0, size = 24, color = 'currentColor' } = {}) {
  const key = String(name ?? '').trim().toLowerCase();
  const scale = size / 24;
  const si = SIMPLE_ICON_MAP[key];

  if (si) {
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${si.path}" fill="${color}" /></g>`;
  }

  const custom = CUSTOM_LINE_ICONS[key] ?? CUSTOM_LINE_ICONS.code;
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})">${custom(color)}</g>`;
}
