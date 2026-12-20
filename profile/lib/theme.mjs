export const THEMES = {
  light: {
    name: 'light',
    card: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    secondary: '#7A5E5A',
    surface: '#F4E7E1',
    surfaceBorder: '#E5CEC7',
    pillBg: '#F1E2DD',
    pillText: '#7A5E5A',
    accent: '#E1141A',
    accentStrong: '#9A0B10',
    accentSoft: '#F7C6BF',
    squares: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    // Index 0 = empty background square.
    // Indices 1..6 = lightest photo tone (skin highlight / shirt) to darkest (hair / eyes).
    avatarShades: [
      '#F1E2DD', // 0: background (empty)
      '#F8D5CE', // 1: lightest
      '#F3AEA5', // 2
      '#EC7970', // 3
      '#DC3133', // 4
      '#B10E13', // 5
      '#5C0609', // 6: darkest
    ],
    // Harmonious language palette anchored to the warm crimson theme
    langPalette: [
      '#E1141A',
      '#9A0B10',
      '#F08A80',
      '#C84B31',
      '#6E1D24',
      '#D97757',
      '#F7C6BF',
      '#8C605C',
    ],
    gridBgSquare: '#F1E2DD',
    nameGlow: '#FFE6E3',
    headBadgeBg: '#F7C6BF',
    headBadgeText: '#7A0B10',
    sampleBadgeBg: '#F7C6BF',
    sampleBadgeText: '#7A0B10',
    streakHighlight: '#9A0B10',
    streakOutline: '#1E0B0C',
    tileIcon: '#1E0B0C',
    tileAccent: '#E1141A',
  },
  dark: {
    name: 'dark',
    card: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    secondary: '#A98F8B',
    surface: '#1D1011',
    surfaceBorder: '#351F22',
    pillBg: '#24100F',
    pillText: '#D5BCB8',
    accent: '#E1141A',
    accentStrong: '#FF5A5E',
    accentSoft: '#5A0D12',
    squares: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    // Index 0 = empty background square.
    // Flipped ramp from light mode: lightest photo tones render brightest so the face
    // reads naturally as a positive portrait on the dark card (dark hair, bright skin).
    avatarShades: [
      '#24100F', // 0: background (empty)
      '#FFC3BA', // 1: lightest (skin highlights / shirt)
      '#FF857D', // 2
      '#E1141A', // 3
      '#B0151B', // 4
      '#781016', // 5
      '#40090D', // 6: darkest (hair / eyes)
    ],
    langPalette: [
      '#FF5A5E',
      '#E1141A',
      '#9A1218',
      '#FF9B8E',
      '#C84B31',
      '#5A0D12',
      '#F7C6BF',
      '#A98F8B',
    ],
    gridBgSquare: '#24100F',
    nameGlow: '#FFF0ED',
    headBadgeBg: '#5A0D12',
    headBadgeText: '#FFB8B3',
    sampleBadgeBg: '#5A0D12',
    sampleBadgeText: '#FFB8B3',
    streakHighlight: '#FF5A5E',
    streakOutline: '#FBF3EC',
    tileIcon: '#FBF3EC',
    tileAccent: '#FF5A5E',
  },
};

export function getLangColor(lang, index, theme) {
  const palette = theme.langPalette;
  if (index >= 0 && index < palette.length) {
    return palette[index];
  }
  return palette[Math.abs(hashString(lang)) % palette.length];
}

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return h;
}
