import { readFile, writeFile } from 'node:fs/promises';

// ../t3-claude.json holds the color roles and local font subsets.
// theme.css / theme.christmas.css hold the editable interface rules.
// Each published JSON embeds its own sprite sheet so a user only needs one file.
const baseTheme = JSON.parse(await readFile(new URL('../t3-claude.json', import.meta.url), 'utf8'));

// Cozy Christmas palette: winter cream + sage mist + cranberry in light mode,
// evergreen night + candlelight cream + berry coral in dark mode.
const XMAS_LIGHT = {
  canvas: '#faf8f3', surface: '#faf8f3', toolbar: '#faf8f3',
  chrome: '#f1f3ed', sidebar: '#f1f3ed', sidebarControlSurface: '#f1f3ed',
  secondary: '#f1f3ed', muted: '#f1f3ed', codeBackground: '#f3f4ee',
  surfaceRaised: '#ffffff', surfaceOverlay: '#ffffff', toolbarControl: '#faf8f3', toolbarControlHover: '#f1f3ed',
  text: '#191b19', toolbarForeground: '#191b19', textMuted: '#6f756d',
  mutedForeground: '#6f756d', placeholder: '#6f756d', secondaryLabel: '#6f756d', iconMuted: '#6f756d', sidebarMutedForeground: '#6f756d',
  border: '#dce0d6', input: '#dce0d6', toolbarBorder: '#dce0d6', sidebarBorder: '#dce0d6',
  accent: '#b8473e', focus: '#b8473e', accentForeground: '#ffffff',
  accentSurface: '#f7e6e2', accentSurfaceForeground: '#8f332c',
  messageAction: '#b8473e', messageActionHover: '#a03b33', messageActionForeground: '#ffffff',
  messageSurface: '#eff2ea', messageForeground: '#191b19',
  sidebarRowHover: '#e9ede4', sidebarRowActive: '#dfe7dc', sidebarRowSelected: '#dfe7dc',
  update: '#2f6b4f', updateForeground: '#2f6b4f', updateSurface: '#e4efe7',
  warning: '#96691c', warningForeground: '#96691c', warningSurface: '#f7efdb',
  searchMatchBackground: '#f3dfad', searchMatchActiveBackground: '#b8473e',
  terminalBackground: '#faf8f3', terminalCursor: '#b8473e', terminalSelection: '#dfe7dc',
};
const XMAS_DARK = {
  canvas: '#222725', surface: '#222725', toolbar: '#222725',
  chrome: '#1b201e', sidebar: '#1b201e', sidebarControlSurface: '#1b201e',
  secondary: '#1b201e', muted: '#1b201e', codeBackground: '#1b201e',
  surfaceRaised: '#2c332f', surfaceOverlay: '#2c332f', toolbarControl: '#222725', toolbarControlHover: '#1b201e',
  text: '#f6f2e9', toolbarForeground: '#f6f2e9', textMuted: '#a1a89e',
  mutedForeground: '#a1a89e', placeholder: '#a1a89e', secondaryLabel: '#a1a89e', iconMuted: '#a1a89e', sidebarMutedForeground: '#a1a89e',
  border: '#455047', input: '#455047', toolbarBorder: '#455047', sidebarBorder: '#455047',
  accent: '#e07a6b', focus: '#e07a6b', accentForeground: '#1b1413',
  accentSurface: '#422d29', accentSurfaceForeground: '#f1a597',
  messageAction: '#c9574b', messageActionHover: '#df7062', messageActionForeground: '#ffffff',
  messageSurface: '#2c332f', messageForeground: '#f6f2e9',
  sidebarRowHover: '#2c332f', sidebarRowActive: '#35453b', sidebarRowSelected: '#35453b',
  update: '#84c29b', updateForeground: '#84c29b', updateSurface: '#27392f',
  warning: '#ddb066', warningForeground: '#ddb066', warningSurface: '#3a3120',
  searchMatchBackground: '#665332', searchMatchActiveBackground: '#c9574b',
  terminalBackground: '#222725', terminalCursor: '#e07a6b', terminalSelection: '#3f5447',
  terminalScrollbar: '#5d695f', terminalScrollbarHover: '#7f8d80',
};

const targets = [
  { json: '../t3-claude.json', css: 'theme.css', png: '../t3-claude.png', name: 'T3–Claude' },
  { json: '../t3-claude-christmas.json', css: 'theme.christmas.css', png: 'clawd-christmas.webp', name: 'T3–Claude · Christmas', christmas: true },
  { json: '../t3-claude-santa.json', css: 'theme.santa.css', png: 'clawd-santa.webp', name: 'T3–Claude · Santa', christmas: true },
];

for (const target of targets) {
  const themeUrl = new URL(`./${target.json}`, import.meta.url);
  let theme = baseTheme;
  try {
    theme = JSON.parse(await readFile(themeUrl, 'utf8'));
  } catch {
    theme = { ...baseTheme };
  }
  theme.name = target.name;
  if (target.christmas) {
    theme.canvas = XMAS_LIGHT.canvas;
    theme.accent = XMAS_LIGHT.accent;
    theme.colors = { ...theme.colors, ...XMAS_LIGHT };
    theme.variants = { ...theme.variants, light: { ...(theme.variants?.light || {}), ...XMAS_LIGHT }, dark: { ...(theme.variants?.dark || {}), ...XMAS_DARK } };
  }
  const css = await readFile(new URL(`./${target.css}`, import.meta.url), 'utf8');
  const sprite = await readFile(new URL(`./${target.png}`, import.meta.url));
  const fonts = baseTheme.css.match(/@font-face\s*\{[^}]+\}/g);

  if (fonts?.length !== 2) {
    throw new Error('Expected the two embedded Anthropic Serif font weights.');
  }

  const embeddedSprite = `url("data:image/${target.png.endsWith('.webp') ? 'webp' : 'png'};base64,${sprite.toString('base64')}")`;
  const selfContainedCss = css.replaceAll('var(--theme-background-image)', embeddedSprite);
  if (!selfContainedCss.includes(embeddedSprite)) {
    throw new Error(`Expected the Clawd sprite placeholder in ${target.css}.`);
  }
  // Pack-time CSS minification (source .css files stay readable). Protect the
  // base64 data: URLs from whitespace collapsing by splitting on url(...).
  const minifyCss = (text) => text.split(/(url\(["']?data:[^)]+\))/g).map((part, i) => (
    i % 2 === 1 ? part : part
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
      .replace(/\s*([{};,>])\s*/g, '$1')
      .replace(/:\s+/g, ':')
      .replace(/;}/g, '}')
  )).join('').trim();
  theme.css = minifyCss(`${fonts.join('\n\n')}\n\n${selfContainedCss}`);

  if (theme.css.length > 100_000) {
    throw new Error(`${target.json} CSS exceeds T3 Code’s 100,000-character limit (${theme.css.length}).`);
  }

  if (/@import|image-set\(/i.test(theme.css)) {
    throw new Error(`${target.json} CSS must remain self-contained.`);
  }

  for (const match of theme.css.matchAll(/url\(["']?([^"')]+)/g)) {
    if (!match[1].startsWith('data:') && !match[1].startsWith('#')) {
      throw new Error(`Unsupported theme URL ${match[1]} in ${target.json}`);
    }
  }

  await writeFile(themeUrl, `${JSON.stringify(theme, null, 2)}\n`);
  console.log(`Built ${target.json} (${theme.name}), ${theme.css.length} / 100,000 CSS characters.`);
}
