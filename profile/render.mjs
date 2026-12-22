import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const dataPath = path.join(__dirname, 'data', 'github.json');
const cardsDir = path.join(__dirname, 'cards');
const readmePath = path.join(rootDir, 'README.md');

const fontRegularPath = path.join(
  rootDir,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'
);
const fontBoldPath = path.join(
  rootDir,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'
);

const fontRegularBuf = fs.readFileSync(fontRegularPath);
const fontBoldBuf = fs.readFileSync(fontBoldPath);

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function shortHash(text) {
  return crypto.createHash('sha1').update(String(text)).digest('hex').slice(0, 7);
}

function seededRandom(seed) {
  let s = 0;
  const str = String(seed);
  for (let i = 0; i < str.length; i++) {
    s = (s * 31 + str.charCodeAt(i)) >>> 0;
  }
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function fmtDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00Z');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function wrapText(text, maxChars) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if ((current + ' ' + w).length <= maxChars) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

const fontCache = new Map();
async function buildFontCSS(charsNeeded) {
  const unique = [...new Set([...String(charsNeeded), ' ', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'])]
    .sort()
    .join('');
  if (fontCache.has(unique)) return fontCache.get(unique);

  const [subReg, subBold] = await Promise.all([
    subsetFont(fontRegularBuf, unique, { targetFormat: 'woff2' }),
    subsetFont(fontBoldBuf, unique, { targetFormat: 'woff2' }),
  ]);

  const css = `
@font-face {
  font-family: 'JBMono';
  font-style: normal;
  font-weight: 400;
  src: url('data:font/woff2;base64,${subReg.toString('base64')}') format('woff2');
}
@font-face {
  font-family: 'JBMono';
  font-style: normal;
  font-weight: 700;
  src: url('data:font/woff2;base64,${subBold.toString('base64')}') format('woff2');
}
`;
  fontCache.set(unique, css);
  return css;
}

// ---------------------------------------------------------------------------
// Icons (simple-icons + minimal line icon fallbacks)
// ---------------------------------------------------------------------------

const ICON_MAP = {
  c: 'siC',
  css: 'siCss',
  css3: 'siCss',
  dart: 'siDart',
  html5: 'siHtml5',
  python: 'siPython',
  javascript: 'siJavascript',
  js: 'siJavascript',
  java: 'siOpenjdk',
  openjdk: 'siOpenjdk',
  flutter: 'siFlutter',
  nodedotjs: 'siNodedotjs',
  nodejs: 'siNodedotjs',
  firebase: 'siFirebase',
  supabase: 'siSupabase',
  mongodb: 'siMongodb',
  postgresql: 'siPostgresql',
  nginx: 'siNginx',
  pytorch: 'siPytorch',
  dotnet: 'siDotnet',
  github: 'siGithub',
  instagram: 'siInstagram',
  youtube: 'siYoutube',
  gmail: 'siGmail',
};

const FALLBACK_ICONS = {
  csharp: `<path d="M12 2L4 6.5v11L12 22l8-4.5v-11L12 2z" fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linejoin="round"/><path d="M10.5 9.5a3 3 0 1 0 0 5M14.2 9.5l-.6 5M16.2 9.5l-.6 5M13.2 11h3.5M12.9 13h3.5" fill="none" stroke="CURRENT" stroke-width="1.4" stroke-linecap="round"/>`,
  linkedin: `<rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="CURRENT" stroke-width="1.8"/><path d="M8 10.5V16M8 7.5v.1M12 16v-3.2a2 2 0 0 1 4 0V16M12 10.5V16" fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  mail: `<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="CURRENT" stroke-width="1.8"/><path d="M4 7l8 6 8-6" fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  phone: `<path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.4 11.4 0 0 0 .57 3.6 1 1 0 0 1-.25 1l-2.22 2.2z" fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  code: `<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12" fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
};

function renderIcon(key, color, x, y, size) {
  const norm = String(key || '').toLowerCase();
  const exportName = ICON_MAP[norm];
  const scale = size / 24;
  if (exportName && simpleIcons[exportName]) {
    return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale.toFixed(4)})"><path d="${simpleIcons[exportName].path}" fill="${color}"/></g>`;
  }
  const fb = FALLBACK_ICONS[norm] || FALLBACK_ICONS.code;
  return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale.toFixed(4)})">${fb.replaceAll('CURRENT', color)}</g>`;
}

// ---------------------------------------------------------------------------
// 5x7 Pixel Font for Header Name
// ---------------------------------------------------------------------------

const PIXEL_FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '10000', '11110', '00001', '00001', '11110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function buildPixelNameBitmap(name) {
  const chars = String(name || 'DEV').toUpperCase().slice(0, 8).split('');
  const cols = chars.length * 6 - 1;
  const rows = 7;
  const grid = Array.from({ length: rows }, () => Array(cols).fill(0));
  chars.forEach((ch, ci) => {
    const glyph = PIXEL_FONT_5X7[ch] || PIXEL_FONT_5X7[' '];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 5; c++) {
        grid[r][ci * 6 + c] = glyph[r][c] === '1' ? 1 : 0;
      }
    }
  });
  return { grid, cols, rows };
}

// ---------------------------------------------------------------------------
// Load real GitHub data OR build deterministic sample data
// ---------------------------------------------------------------------------

function computeStreaks(weeks) {
  const days = [];
  for (const w of weeks) {
    for (const d of w.contributionDays || []) {
      days.push({ date: d.date, count: d.contributionCount || 0 });
    }
  }
  days.sort((a, b) => a.date.localeCompare(b.date));

  let longestLen = 0;
  let longestStart = null;
  let longestEnd = null;
  let runLen = 0;
  let runStart = null;

  for (const d of days) {
    if (d.count > 0) {
      if (runLen === 0) runStart = d.date;
      runLen++;
      if (runLen > longestLen) {
        longestLen = runLen;
        longestStart = runStart;
        longestEnd = d.date;
      }
    } else {
      runLen = 0;
      runStart = null;
    }
  }

  // Current streak (allowing today to be 0 if yesterday was active)
  let currentLen = 0;
  let currentStart = null;
  let currentEnd = null;
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].count === 0) idx--;
  while (idx >= 0 && days[idx].count > 0) {
    if (currentLen === 0) currentEnd = days[idx].date;
    currentStart = days[idx].date;
    currentLen++;
    idx--;
  }

  return {
    days,
    longest: { length: longestLen, start: longestStart, end: longestEnd },
    current: { length: currentLen, start: currentStart, end: currentEnd },
  };
}

function buildSampleData() {
  const rand = seededRandom(config.username + '-sample-2026');
  const weeks = [];
  const today = new Date('2026-12-22T00:00:00Z');
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 52 * 7 + 1);
  // align to Sunday
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());

  let total = 0;
  const cursor = new Date(start);
  let dayIdx = 0;
  while (cursor <= today) {
    const contributionDays = [];
    for (let dow = 0; dow < 7; dow++) {
      if (cursor > today) break;
      const iso = cursor.toISOString().slice(0, 10);
      // carve a clear sample longest streak around weeks 30-33
      let count = 0;
      if (dayIdx >= 215 && dayIdx <= 238) {
        count = 3 + Math.floor(rand() * 8);
      } else if (dayIdx >= 358 && dayIdx <= 368) {
        count = 2 + Math.floor(rand() * 6);
      } else {
        const r = rand();
        if (r > 0.62) count = 1 + Math.floor(rand() * 3);
        if (r > 0.86) count = 4 + Math.floor(rand() * 7);
        if (r > 0.96) count = 10 + Math.floor(rand() * 8);
      }
      total += count;
      contributionDays.push({ date: iso, contributionCount: count });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      dayIdx++;
    }
    if (contributionDays.length) weeks.push({ contributionDays });
  }

  return {
    isSample: true,
    username: config.username,
    followers: 12,
    stats: {
      commits: 412,
      prs: 28,
      issues: 14,
      stars: 19,
      repos: 17,
    },
    calendar: {
      totalContributions: total,
      weeks,
    },
    languages: [
      { name: 'Python', size: 42000, color: '#E1141A' },
      { name: 'Dart', size: 28000, color: '#B50E14' },
      { name: 'JavaScript', size: 15000, color: '#F08A80' },
      { name: 'HTML', size: 9000, color: '#7C080C' },
      { name: 'C', size: 6000, color: '#F7C6BF' },
    ],
  };
}

function loadGitHubData() {
  if (fs.existsSync(dataPath)) {
    const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
    return { ...raw, isSample: false };
  }
  return buildSampleData();
}

// ---------------------------------------------------------------------------
// Avatar 40x40 rounded-square grid using sharp
// ---------------------------------------------------------------------------

async function loadPortraitGrid(avatarFile, crop) {
  const fullPath = path.join(rootDir, avatarFile);
  const meta = await sharp(fullPath).metadata();
  const iw = meta.width || 400;
  const ih = meta.height || 400;

  const left = Math.max(0, Math.round((crop?.left ?? 0) * iw));
  const top = Math.max(0, Math.round((crop?.top ?? 0) * ih));
  const width = Math.min(iw - left, Math.max(1, Math.round((crop?.width ?? 1) * iw)));
  const height = Math.min(ih - top, Math.max(1, Math.round((crop?.height ?? 1) * ih)));

  const size = 40;
  const { data } = await sharp(fullPath)
    .extract({ left, top, width, height })
    .resize(size, size, { fit: 'cover', position: 'attention' })
    .grayscale()
    .normalise()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Detect background luminance from the top & side borders (2px strip)
  const borderVals = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (y < 2 || x < 2 || x >= size - 2) {
        borderVals.push(data[y * size + x]);
      }
    }
  }
  borderVals.sort((a, b) => a - b);
  const bgMedian = borderVals[Math.floor(borderVals.length * 0.5)] ?? 0;
  const bgIsDark = bgMedian < 110;

  const grid = [];
  for (let y = 0; y < size; y++) {
    const row = [];
    for (let x = 0; x < size; x++) {
      const lum = data[y * size + x]; // 0 = black, 255 = white
      const distFromBg = Math.abs(lum - bgMedian);

      // Plain background becomes empty square (0)
      if (distFromBg < 24 && ((bgIsDark && lum < 52) || (!bgIsDark && lum > 205))) {
        row.push(0);
        continue;
      }

      // Normalize brightness 0..1 across foreground range
      const norm = lum / 255;
      // 1..6 = 6 visible shades, 0 = empty background (total 7 levels)
      let level;
      if (bgIsDark) {
        // Dark background, bright face: brighter face pixels = higher level
        level = Math.max(1, Math.min(6, Math.ceil(norm * 6)));
      } else {
        // Light background, darker features: darker pixels = higher level
        level = Math.max(1, Math.min(6, Math.ceil((1 - norm) * 6)));
      }
      row.push(level);
    }
    grid.push(row);
  }
  return { grid, size, bgIsDark };
}

// ---------------------------------------------------------------------------
// SVG Wrapper
// ---------------------------------------------------------------------------

async function wrapSVG({ width, height, title, css, body, chars, theme }) {
  const pal = config.colors[theme];
  const fontCSS = await buildFontCSS(chars + title);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>${fontCSS}
    * { box-sizing: border-box; }
    text { font-family: 'JBMono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    ${css}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
    }
  </style>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="18" fill="${pal.card}" stroke="${pal.border}" stroke-width="1.5"/>
  ${body}
</svg>
`;
}

function sampleBadge(theme, x, y) {
  const pal = config.colors[theme];
  return `
    <g transform="translate(${x}, ${y})">
      <rect x="0" y="0" width="96" height="22" rx="6" fill="${pal.squares[0]}" stroke="${pal.border}" stroke-width="1"/>
      <circle cx="11" cy="11" r="3" fill="${pal.squares[3]}"/>
      <text x="20" y="14.5" font-size="10.5" fill="${pal.muted}">Sample data</text>
    </g>
  `;
}

// ---------------------------------------------------------------------------
// Card 1: Header (1280x420)
// ---------------------------------------------------------------------------

async function renderHeader(theme, portrait) {
  const W = 1280, H = 420;
  const pal = config.colors[theme];
  const dur = 12;

  // Left: 40x40 portrait grid
  const pSize = portrait.size;
  const cell = 8;
  const gap = 1.2;
  const gridPx = pSize * cell - gap; // ~318.8
  const pX = 48;
  const pY = Math.round((H - gridPx) / 2);

  // Flip shades between light and dark mode so the face always reads clearly
  const portraitSquares = [];
  for (let r = 0; r < pSize; r++) {
    for (let c = 0; c < pSize; c++) {
      const rawLevel = portrait.grid[r][c];
      let fill;
      if (rawLevel === 0) {
        fill = pal.squares[0];
      } else {
        // Light mode: darker ink for high contrast on cream card
        // Dark mode: brighter crimson/rose glow on dark card
        const idx = theme === 'light' ? 7 - rawLevel : rawLevel;
        fill = pal.portrait[Math.max(1, Math.min(6, idx))];
      }
      const x = pX + c * cell;
      const y = pY + r * cell;
      const wave = (r + c) / (pSize * 2 - 2);
      const delay = (wave * 1.45).toFixed(3);
      portraitSquares.push(
        `<rect class="px" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(cell - gap).toFixed(1)}" height="${(cell - gap).toFixed(1)}" rx="1.6" fill="${fill}" style="animation-delay:${delay}s"/>`
      );
    }
  }

  // Right: 5x7 pixel name on contribution graph grid
  const { grid: nameGrid, cols: nameCols, rows: nameRows } = buildPixelNameBitmap(config.shortName);
  const padCols = 2;
  const padRows = 2;
  const gCols = nameCols + padCols * 2;
  const gRows = nameRows + padRows * 2;
  const maxNameW = 810;
  const nCell = Math.min(22, Math.floor(maxNameW / gCols));
  const nGap = 3;
  const nGridW = gCols * nCell - nGap;
  const nGridH = gRows * nCell - nGap;
  const nX = 420;
  const nY = 74;

  const rand = seededRandom(config.username + '-header-bg');
  const bgCells = [];
  const fgCells = [];
  for (let r = 0; r < gRows; r++) {
    for (let c = 0; c < gCols; c++) {
      const x = nX + c * nCell;
      const y = nY + r * nCell;
      const nr = r - padRows;
      const nc = c - padCols;
      const isName = nr >= 0 && nr < nameRows && nc >= 0 && nc < nameCols && nameGrid[nr][nc] === 1;
      const bgLevel = rand() > 0.72 ? (rand() > 0.5 ? 2 : 1) : 0;
      bgCells.push(
        `<rect class="bgc" x="${x}" y="${y}" width="${nCell - nGap}" height="${nCell - nGap}" rx="3" fill="${pal.squares[bgLevel]}"/>`
      );
      if (isName) {
        const delay = (0.45 + (nc / Math.max(1, nameCols - 1)) * 1.35 + nr * 0.04).toFixed(3);
        const litFill = theme === 'dark' ? pal.squares[4] : pal.squares[3];
        fgCells.push(
          `<rect class="nm" x="${x}" y="${y}" width="${nCell - nGap}" height="${nCell - nGap}" rx="3" fill="${litFill}" style="animation-delay:${delay}s"/>`
        );
      }
    }
  }

  const clipId = `name-clip-${theme}`;
  const sweepY = nY + nGridH;
  const roleY = sweepY + 56;
  const locY = roleY + 34;

  const body = `
    <defs>
      <clipPath id="${clipId}">
        <rect x="${nX}" y="${nY}" width="${nGridW}" height="${nGridH}" rx="4"/>
      </clipPath>
      <linearGradient id="sweep-${theme}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0"/>
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="${theme === 'dark' ? '0.45' : '0.65'}"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </linearGradient>
    </defs>

    <!-- Portrait frame -->
    <rect x="${pX - 10}" y="${pY - 10}" width="${(gridPx + 20).toFixed(1)}" height="${(gridPx + 20).toFixed(1)}" rx="14" fill="none" stroke="${pal.border}" stroke-width="1.2"/>
    <g>${portraitSquares.join('')}</g>

    <!-- Name pixel grid -->
    <g>${bgCells.join('')}</g>
    <g>${fgCells.join('')}</g>
    <g clip-path="url(#${clipId})">
      <rect class="sweep" x="${nX - 160}" y="${nY}" width="140" height="${nGridH}" fill="url(#sweep-${theme})"/>
    </g>

    <!-- Role & Location -->
    <g class="meta">
      <text x="${nX}" y="${roleY}" font-size="22" font-weight="700" fill="${pal.text}">${esc(config.role)}</text>
      <rect x="${nX}" y="${locY - 13}" width="11" height="11" rx="2.5" fill="${pal.squares[3]}"/>
      <text x="${nX + 20}" y="${locY - 2}" font-size="16" fill="${pal.muted}">${esc(config.location)}  ·  @${esc(config.username)}</text>
    </g>
  `;

  const css = `
    .px {
      transform-box: fill-box;
      transform-origin: center;
      animation: popIn ${dur}s ease-in-out infinite;
    }
    .nm {
      transform-box: fill-box;
      transform-origin: center;
      animation: nameLit ${dur}s ease-in-out infinite;
    }
    .sweep {
      animation: lightSweep ${dur}s ease-in-out infinite;
    }
    .meta {
      animation: fadeHold ${dur}s ease-in-out infinite;
    }
    @keyframes popIn {
      0%, 2% { opacity: 0; transform: scale(0.25); }
      10%, 84% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0; transform: scale(0.4); }
    }
    @keyframes nameLit {
      0%, 4% { opacity: 0; transform: scale(0.4); }
      12%, 84% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0; transform: scale(0.4); }
    }
    @keyframes lightSweep {
      0%, 20% { transform: translateX(0); opacity: 0; }
      24% { opacity: 1; }
      38% { transform: translateX(${nGridW + 220}px); opacity: 0.9; }
      40%, 100% { transform: translateX(${nGridW + 220}px); opacity: 0; }
    }
    @keyframes fadeHold {
      0%, 10% { opacity: 0; transform: translateY(8px); }
      18%, 85% { opacity: 1; transform: translateY(0); }
      95%, 100% { opacity: 0; transform: translateY(-4px); }
    }
  `;

  const chars = `${config.role}${config.location}@${config.username}·`;
  return wrapSVG({
    width: W,
    height: H,
    title: `${config.shortName} — ${config.role}`,
    css,
    body,
    chars,
    theme,
  });
}

// ---------------------------------------------------------------------------
// Card 2: About (git log --graph panel, 1280 wide)
// ---------------------------------------------------------------------------

async function renderAbout(theme) {
  const W = 1280;
  const rows = config.about || [];
  const rowH = 52;
  const topPad = 92;
  const H = topPad + rows.length * rowH + 34;
  const pal = config.colors[theme];
  const dur = 11.5;

  const lineStartX = 56;
  const lineStartY = topPad + 14;
  const lineEndY = topPad + (rows.length - 1) * rowH + 14;
  const lineLen = Math.max(10, lineEndY - lineStartY);

  const items = rows.map((entry, i) => {
    const hash = shortHash(`${entry.message}|${entry.date}`);
    const y = topPad + i * rowH + 14;
    const isHead = i === 0;
    const delay = (0.35 + i * 0.42).toFixed(2);
    const refTag = isHead ? ` (HEAD -> main)` : '';
    const msgX = isHead ? 334 : 184;
    return `
      <g class="commit" style="animation-delay:${delay}s">
        <rect x="${lineStartX - 7}" y="${y - 7}" width="14" height="14" rx="3" fill="${isHead ? pal.squares[3] : pal.squares[2]}" stroke="${pal.card}" stroke-width="2"/>
        <text x="86" y="${y + 5}" font-size="15.5" font-weight="700" fill="${pal.squares[3]}">${esc(hash)}</text>
        ${isHead ? `<text x="174" y="${y + 5}" font-size="14" font-weight="700" fill="${pal.squares[theme === 'dark' ? 4 : 3]}">${esc(refTag)}</text>` : ''}
        <text x="${msgX}" y="${y + 5}" font-size="16" fill="${pal.text}">${esc(entry.message)}</text>
        <text x="${W - 48}" y="${y + 5}" font-size="14" text-anchor="end" fill="${pal.muted}">${esc(entry.date)}</text>
      </g>
    `;
  });

  const body = `
    <g>
      <rect x="40" y="34" width="12" height="12" rx="2.5" fill="${pal.squares[3]}"/>
      <text x="64" y="45" font-size="16" font-weight="700" fill="${pal.text}">$ git log --graph --oneline</text>
      <line x1="40" y1="64" x2="${W - 40}" y2="64" stroke="${pal.border}" stroke-width="1"/>
    </g>

    <line class="branch" x1="${lineStartX}" y1="${lineStartY}" x2="${lineStartX}" y2="${lineEndY}" stroke="${pal.squares[3]}" stroke-width="3" stroke-linecap="round" stroke-dasharray="${lineLen}" stroke-dashoffset="0"/>

    ${items.join('')}
  `;

  const css = `
    .branch {
      animation: drawLine ${dur}s ease-in-out infinite;
    }
    .commit {
      animation: slideIn ${dur}s ease-in-out infinite;
    }
    @keyframes drawLine {
      0%, 2% { stroke-dashoffset: ${lineLen}; opacity: 0.4; }
      20%, 84% { stroke-dashoffset: 0; opacity: 1; }
      94%, 100% { stroke-dashoffset: ${lineLen}; opacity: 0; }
    }
    @keyframes slideIn {
      0%, 2% { opacity: 0; transform: translateX(-14px); }
      10%, 84% { opacity: 1; transform: translateX(0); }
      94%, 100% { opacity: 0; transform: translateX(8px); }
    }
  `;

  const chars = `$ git log --graph --oneline (HEAD -> main) ` + rows.map((r) => `${shortHash(`${r.message}|${r.date}`)}${r.message}${r.date}`).join('');
  return wrapSVG({
    width: W,
    height: H,
    title: `About ${config.username} — git log`,
    css,
    body,
    chars,
    theme,
  });
}

// ---------------------------------------------------------------------------
// Card 3: Stack (8 square tiles per row, 1280 wide)
// ---------------------------------------------------------------------------

async function renderStack(theme) {
  const W = 1280;
  const cols = 8;
  const stack = (config.stack || []).slice(0, 16);
  const rowsCount = Math.ceil(stack.length / cols);
  const gap = 16;
  const padX = 40;
  const tileW = Math.floor((W - padX * 2 - gap * (cols - 1)) / cols);
  const tileH = 116;
  const startY = 82;
  const H = startY + rowsCount * tileH + (rowsCount - 1) * gap + 36;
  const pal = config.colors[theme];
  const dur = 12.5;

  const tiles = stack.map((item, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = padX + c * (tileW + gap);
    const y = startY + r * (tileH + gap);
    const delay = (0.18 + idx * 0.08).toFixed(2);
    const iconColor = theme === 'dark' ? pal.squares[4] : pal.squares[3];
    return `
      <g class="tile" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${pal.squares[0]}" stroke="${pal.border}" stroke-width="1.2"/>
        ${renderIcon(item.icon, iconColor, x + tileW / 2 - 19, y + 24, 38)}
        <text x="${x + tileW / 2}" y="${y + 88}" font-size="13.5" font-weight="700" text-anchor="middle" fill="${pal.text}">${esc(item.name)}</text>
      </g>
    `;
  });

  const body = `
    <g>
      <rect x="40" y="34" width="12" height="12" rx="2.5" fill="${pal.squares[3]}"/>
      <text x="64" y="45" font-size="16" font-weight="700" fill="${pal.text}">TECH STACK</text>
      <text x="${W - 40}" y="45" font-size="13" text-anchor="end" fill="${pal.muted}">${stack.length} tools</text>
      <line x1="40" y1="62" x2="${W - 40}" y2="62" stroke="${pal.border}" stroke-width="1"/>
    </g>
    ${tiles.join('')}
  `;

  const css = `
    .tile {
      transform-box: fill-box;
      transform-origin: center;
      animation: flipTile ${dur}s ease-in-out infinite;
    }
    @keyframes flipTile {
      0%, 2% { opacity: 0; transform: scaleX(0.08) scaleY(0.92); }
      10%, 84% { opacity: 1; transform: scaleX(1) scaleY(1); }
      94%, 100% { opacity: 0; transform: scaleX(0.1) scaleY(0.92); }
    }
  `;

  const chars = `TECH STACK ${stack.length} tools ` + stack.map((s) => s.name).join('');
  return wrapSVG({
    width: W,
    height: H,
    title: `${config.username} Tech Stack`,
    css,
    body,
    chars,
    theme,
  });
}

// ---------------------------------------------------------------------------
// Card 4: Stats (half width 630, stacked blocks on log scale)
// ---------------------------------------------------------------------------

async function renderStats(theme, gh) {
  const W = 630, H = 330;
  const pal = config.colors[theme];
  const dur = 11;

  const entries = [
    { label: 'Commits', value: gh.stats.commits },
    { label: 'PRs', value: gh.stats.prs },
    { label: 'Issues', value: gh.stats.issues },
    { label: 'Stars', value: gh.stats.stars },
    { label: 'Repos', value: gh.stats.repos },
  ];

  const maxLog = Math.max(1, ...entries.map((e) => Math.log10(Math.max(1, e.value) + 1)));
  const maxBlocks = 10;
  const blockW = 66;
  const blockH = 14;
  const blockGap = 4;
  const baseY = 270;
  const startX = 68;
  const colGap = 36;

  const towers = [];
  entries.forEach((entry, ci) => {
    const cx = startX + ci * (blockW + colGap);
    const ratio = entry.value <= 0 ? 0 : Math.log10(entry.value + 1) / maxLog;
    const count = entry.value <= 0 ? 1 : Math.max(1, Math.min(maxBlocks, Math.round(ratio * maxBlocks)));
    for (let bi = 0; bi < count; bi++) {
      const by = baseY - (bi + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, 1 + Math.floor((bi / Math.max(1, maxBlocks - 1)) * 3.9));
      const fill = entry.value <= 0 ? pal.squares[0] : pal.squares[shadeIdx];
      const delay = (0.15 + ci * 0.14 + bi * 0.055).toFixed(3);
      towers.push(
        `<rect class="blk" x="${cx}" y="${by}" width="${blockW}" height="${blockH}" rx="3.5" fill="${fill}" style="animation-delay:${delay}s"/>`
      );
    }
    const labelY = baseY - count * (blockH + blockGap) - 10;
    const valDelay = (0.25 + ci * 0.14 + count * 0.055).toFixed(3);
    towers.push(
      `<text class="val" x="${cx + blockW / 2}" y="${labelY}" font-size="16" font-weight="700" text-anchor="middle" fill="${pal.text}" style="animation-delay:${valDelay}s">${esc(fmtNum(entry.value))}</text>`
    );
    towers.push(
      `<text x="${cx + blockW / 2}" y="${baseY + 24}" font-size="13" text-anchor="middle" fill="${pal.muted}">${esc(entry.label)}</text>`
    );
  });

  const body = `
    <g>
      <rect x="32" y="28" width="11" height="11" rx="2.5" fill="${pal.squares[3]}"/>
      <text x="52" y="39" font-size="15" font-weight="700" fill="${pal.text}">STATS (LOG SCALE)</text>
      ${gh.isSample ? sampleBadge(theme, W - 126, 22) : ''}
      <line x1="32" y1="54" x2="${W - 32}" y2="54" stroke="${pal.border}" stroke-width="1"/>
    </g>
    <line x1="48" y1="${baseY}" x2="${W - 48}" y2="${baseY}" stroke="${pal.border}" stroke-width="1.2"/>
    ${towers.join('')}
  `;

  const css = `
    .blk {
      animation: dropBlock ${dur}s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    .val {
      animation: fadeVal ${dur}s ease-in-out infinite;
    }
    @keyframes dropBlock {
      0%, 2% { opacity: 0; transform: translateY(-28px); }
      10%, 84% { opacity: 1; transform: translateY(0); }
      94%, 100% { opacity: 0; transform: translateY(10px); }
    }
    @keyframes fadeVal {
      0%, 5% { opacity: 0; transform: translateY(-6px); }
      14%, 84% { opacity: 1; transform: translateY(0); }
      94%, 100% { opacity: 0; }
    }
  `;

  const chars = `STATS (LOG SCALE) Sample data Commits PRs Issues Stars Repos ` + entries.map((e) => fmtNum(e.value)).join('');
  return wrapSVG({
    width: W,
    height: H,
    title: `${config.username} GitHub Stats`,
    css,
    body,
    chars,
    theme,
  });
}

// ---------------------------------------------------------------------------
// Card 5: Languages (half width 630, 10x10 square grid = 1% each)
// ---------------------------------------------------------------------------

async function renderLanguages(theme, gh) {
  const W = 630, H = 330;
  const pal = config.colors[theme];
  const dur = 12;

  const rawLangs = (gh.languages || []).filter((l) => l.size > 0);
  const top = rawLangs.slice(0, 5);
  const totalSize = top.reduce((s, l) => s + l.size, 0) || 1;

  // Convert to integer percentages summing strictly to 100
  const langs = top.map((l, i) => ({
    name: l.name,
    rawPct: (l.size / totalSize) * 100,
    pct: Math.floor((l.size / totalSize) * 100),
    shade: theme === 'dark' ? [4, 3, 2, 1, 0][i] : [4, 3, 2, 1, 0][i],
    color: [pal.squares[4], pal.squares[3], pal.squares[2], pal.squares[1], pal.muted][i],
  }));
  let rem = 100 - langs.reduce((s, l) => s + l.pct, 0);
  const order = [...langs].sort((a, b) => (b.rawPct % 1) - (a.rawPct % 1));
  for (let i = 0; i < rem; i++) {
    order[i % order.length].pct++;
  }

  const cells = [];
  let cursor = 0;
  const cellSize = 18;
  const gap = 4;
  const gx = 36;
  const gy = 80;

  for (const lang of langs) {
    for (let k = 0; k < lang.pct && cursor < 100; k++) {
      const r = Math.floor(cursor / 10);
      const c = cursor % 10;
      const x = gx + c * (cellSize + gap);
      const y = gy + r * (cellSize + gap);
      const delay = (0.15 + cursor * 0.018).toFixed(3);
      cells.push(
        `<rect class="sq" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="3.5" fill="${lang.color}" style="animation-delay:${delay}s"/>`
      );
      cursor++;
    }
  }

  const lx = 290;
  const ly = 96;
  const legend = langs.map((lang, i) => {
    const y = ly + i * 38;
    const delay = (0.4 + i * 0.12).toFixed(2);
    return `
      <g class="leg" style="animation-delay:${delay}s">
        <rect x="${lx}" y="${y}" width="14" height="14" rx="3" fill="${lang.color}"/>
        <text x="${lx + 24}" y="${y + 12}" font-size="15" font-weight="700" fill="${pal.text}">${esc(lang.name)}</text>
        <text x="${W - 36}" y="${y + 12}" font-size="15" text-anchor="end" fill="${pal.muted}">${lang.pct}%</text>
      </g>
    `;
  });

  const body = `
    <g>
      <rect x="32" y="28" width="11" height="11" rx="2.5" fill="${pal.squares[3]}"/>
      <text x="52" y="39" font-size="15" font-weight="700" fill="${pal.text}">LANGUAGES (1 SQ = 1%)</text>
      ${gh.isSample ? sampleBadge(theme, W - 126, 22) : ''}
      <line x1="32" y1="54" x2="${W - 32}" y2="54" stroke="${pal.border}" stroke-width="1"/>
    </g>
    <g>${cells.join('')}</g>
    <g>${legend.join('')}</g>
  `;

  const css = `
    .sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: fillSq ${dur}s ease-in-out infinite;
    }
    .leg {
      animation: fadeLeg ${dur}s ease-in-out infinite;
    }
    @keyframes fillSq {
      0%, 2% { opacity: 0.12; transform: scale(0.35); }
      10%, 84% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0.12; transform: scale(0.35); }
    }
    @keyframes fadeLeg {
      0%, 4% { opacity: 0; transform: translateX(10px); }
      12%, 84% { opacity: 1; transform: translateX(0); }
      94%, 100% { opacity: 0; }
    }
  `;

  const chars = `LANGUAGES (1 SQ = 1%) Sample data % ` + langs.map((l) => `${l.name}${l.pct}`).join('');
  return wrapSVG({
    width: W,
    height: H,
    title: `${config.username} Top Languages`,
    css,
    body,
    chars,
    theme,
  });
}

// ---------------------------------------------------------------------------
// Card 6: Streak (full year graph + longest streak highlight, 1280 wide)
// ---------------------------------------------------------------------------

async function renderStreak(theme, gh) {
  const W = 1280, H = 314;
  const pal = config.colors[theme];
  const dur = 13.5;

  const weeks = gh.calendar?.weeks || [];
  const streaks = computeStreaks(weeks);
  const longestStart = streaks.longest.start;
  const longestEnd = streaks.longest.end;

  const maxCount = Math.max(1, ...streaks.days.map((d) => d.count));
  const cell = 14;
  const gap = 3;
  const step = cell + gap;
  const gx = 40;
  const gy = 98;

  const squares = [];
  const streakOverlays = [];
  let sIdx = 0;

  weeks.slice(-53).forEach((w, wi) => {
    (w.contributionDays || []).forEach((d, di) => {
      const c = d.contributionCount || 0;
      let level = 0;
      if (c > 0) {
        const ratio = c / maxCount;
        level = ratio > 0.75 ? 4 : ratio > 0.45 ? 3 : ratio > 0.2 ? 2 : 1;
      }
      const x = gx + wi * step;
      const y = gy + di * step;
      const baseDelay = (wi * 0.015).toFixed(3);
      squares.push(
        `<rect class="day" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${pal.squares[level]}" style="animation-delay:${baseDelay}s"/>`
      );

      if (longestStart && longestEnd && d.date >= longestStart && d.date <= longestEnd && c > 0) {
        const sDelay = (0.95 + sIdx * 0.06).toFixed(3);
        const hi = theme === 'dark' ? '#FFFFFF' : '#1E0B0C';
        streakOverlays.push(
          `<rect class="stk" x="${x - 0.5}" y="${y - 0.5}" width="${cell + 1}" height="${cell + 1}" rx="3.2" fill="${pal.squares[4]}" stroke="${hi}" stroke-width="1.2" style="animation-delay:${sDelay}s"/>`
        );
        sIdx++;
      }
    });
  });

  const panelX = 964;
  const longestRange = longestStart && longestEnd
    ? `${fmtDateShort(longestStart)} – ${fmtDateShort(longestEnd)}`
    : 'No streak yet';
  const currentRange = streaks.current.start && streaks.current.end
    ? `${fmtDateShort(streaks.current.start)} – ${fmtDateShort(streaks.current.end)}`
    : 'Start today';

  const body = `
    <g>
      <rect x="40" y="30" width="12" height="12" rx="2.5" fill="${pal.squares[3]}"/>
      <text x="64" y="41" font-size="16" font-weight="700" fill="${pal.text}">CONTRIBUTION STREAK</text>
      ${gh.isSample ? sampleBadge(theme, W - 136, 23) : ''}
      <line x1="40" y1="60" x2="${W - 40}" y2="60" stroke="${pal.border}" stroke-width="1"/>
    </g>

    <g>${squares.join('')}</g>
    <g>${streakOverlays.join('')}</g>

    <text x="${gx}" y="${gy + 7 * step + 28}" font-size="12.5" fill="${pal.muted}">Highlighted: longest streak (${streaks.longest.length} days)</text>

    <!-- Right metrics column -->
    <line x1="${panelX}" y1="78" x2="${panelX}" y2="${H - 30}" stroke="${pal.border}" stroke-width="1"/>

    <g class="stat" style="animation-delay:0.25s">
      <text x="${panelX + 26}" y="106" font-size="12.5" fill="${pal.muted}">TOTAL CONTRIBUTIONS</text>
      <text x="${panelX + 26}" y="138" font-size="30" font-weight="700" fill="${pal.text}">${esc(fmtNum(gh.calendar?.totalContributions ?? 0))}</text>
    </g>

    <g class="stat" style="animation-delay:0.4s">
      <text x="${panelX + 26}" y="176" font-size="12.5" fill="${pal.muted}">CURRENT STREAK</text>
      <text x="${panelX + 26}" y="204" font-size="22" font-weight="700" fill="${pal.text}">${streaks.current.length} days</text>
      <text x="${panelX + 26}" y="222" font-size="11.5" fill="${pal.muted}">${esc(currentRange)}</text>
    </g>

    <g class="stat" style="animation-delay:0.55s">
      <text x="${panelX + 26}" y="250" font-size="12.5" fill="${pal.muted}">LONGEST STREAK</text>
      <text x="${panelX + 26}" y="274" font-size="22" font-weight="700" fill="${pal.squares[theme === 'dark' ? 4 : 3]}">${streaks.longest.length} days</text>
      <text x="${panelX + 26}" y="289" font-size="11.5" fill="${pal.muted}">${esc(longestRange)}</text>
    </g>
  `;

  const css = `
    .day {
      animation: dayIn ${dur}s ease-in-out infinite;
    }
    .stk {
      animation: streakLight ${dur}s ease-in-out infinite;
    }
    .stat {
      animation: statIn ${dur}s ease-in-out infinite;
    }
    @keyframes dayIn {
      0%, 2% { opacity: 0.15; }
      9%, 85% { opacity: 1; }
      95%, 100% { opacity: 0.15; }
    }
    @keyframes streakLight {
      0%, 7% { opacity: 0; }
      14%, 85% { opacity: 1; }
      95%, 100% { opacity: 0; }
    }
    @keyframes statIn {
      0%, 4% { opacity: 0; transform: translateX(8px); }
      14%, 85% { opacity: 1; transform: translateX(0); }
      95%, 100% { opacity: 0; }
    }
  `;

  const chars = `CONTRIBUTION STREAK Sample data Highlighted: longest streak (days) TOTAL CONTRIBUTIONS CURRENT STREAK LONGEST STREAK – ${fmtNum(gh.calendar?.totalContributions ?? 0)} ${streaks.current.length} ${streaks.longest.length} ${currentRange} ${longestRange}`;
  return wrapSVG({
    width: W,
    height: H,
    title: `${config.username} Contribution Streak`,
    css,
    body,
    chars,
    theme,
  });
}

// ---------------------------------------------------------------------------
// Card 7: Projects heading + 4 half-width cards
// ---------------------------------------------------------------------------

async function renderProjectsHeading(theme) {
  const W = 1280, H = 84;
  const pal = config.colors[theme];
  const dur = 10.5;

  const sqs = [0, 1, 2, 3].map((i) => {
    const delay = (0.1 + i * 0.12).toFixed(2);
    return `<rect class="dot" x="${40 + i * 16}" y="35" width="11" height="11" rx="2.5" fill="${pal.squares[i + 1]}" style="animation-delay:${delay}s"/>`;
  });

  const body = `
    ${sqs.join('')}
    <text class="ttl" x="114" y="47" font-size="18" font-weight="700" fill="${pal.text}">SELECTED PROJECTS</text>
    <text x="${W - 40}" y="47" font-size="13.5" text-anchor="end" fill="${pal.muted}">click any card to open on GitHub</text>
  `;

  const css = `
    .dot { animation: pulse ${dur}s ease-in-out infinite; }
    .ttl { animation: fadeT ${dur}s ease-in-out infinite; }
    @keyframes pulse {
      0%, 2% { opacity: 0.2; transform: scale(0.5); }
      10%, 84% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0.2; }
    }
    @keyframes fadeT {
      0%, 3% { opacity: 0; transform: translateX(-6px); }
      12%, 84% { opacity: 1; transform: translateX(0); }
      94%, 100% { opacity: 0; }
    }
  `;

  return wrapSVG({
    width: W,
    height: H,
    title: 'Selected Projects',
    css,
    body,
    chars: 'SELECTED PROJECTS click any card to open on GitHub',
    theme,
  });
}

async function renderProjectCard(theme, proj, idx) {
  const W = 630, H = 200;
  const pal = config.colors[theme];
  const dur = 11 + (idx % 3) * 0.7;

  const descLines = wrapText(proj.description, 52).slice(0, 2);
  let tagX = 32;
  const tagY = 148;
  const tagsSvg = (proj.tags || []).slice(0, 3).map((tag, ti) => {
    const tw = Math.max(54, tag.length * 8.4 + 22);
    const delay = (0.35 + ti * 0.1).toFixed(2);
    const el = `
      <g class="tg" style="animation-delay:${delay}s">
        <rect x="${tagX}" y="${tagY}" width="${tw.toFixed(0)}" height="24" rx="6" fill="${pal.squares[0]}" stroke="${pal.border}" stroke-width="1"/>
        <text x="${(tagX + tw / 2).toFixed(1)}" y="${tagY + 16}" font-size="11.5" text-anchor="middle" fill="${pal.muted}">#${esc(tag)}</text>
      </g>
    `;
    tagX += tw + 10;
    return el;
  });

  const body = `
    <g class="card-in">
      <rect x="32" y="28" width="12" height="12" rx="2.5" fill="${pal.squares[3]}"/>
      <text x="54" y="40" font-size="19" font-weight="700" fill="${pal.text}">${esc(proj.name)}</text>
      <circle cx="${W - 110}" cy="34" r="5" fill="${pal.squares[theme === 'dark' ? 4 : 3]}"/>
      <text x="${W - 98}" y="39" font-size="13" fill="${pal.muted}">${esc(proj.language)}</text>

      <line x1="32" y1="58" x2="${W - 32}" y2="58" stroke="${pal.border}" stroke-width="1"/>

      ${descLines.map((ln, li) => `<text x="32" y="${88 + li * 24}" font-size="15" fill="${pal.muted}">${esc(ln)}</text>`).join('')}
      ${tagsSvg.join('')}
    </g>
  `;

  const css = `
    .card-in { animation: cardPop ${dur}s ease-in-out infinite; }
    .tg { animation: tgIn ${dur}s ease-in-out infinite; }
    @keyframes cardPop {
      0%, 2% { opacity: 0; transform: translateY(6px); }
      10%, 84% { opacity: 1; transform: translateY(0); }
      94%, 100% { opacity: 0; transform: translateY(-4px); }
    }
    @keyframes tgIn {
      0%, 5% { opacity: 0; }
      14%, 84% { opacity: 1; }
      94%, 100% { opacity: 0; }
    }
  `;

  const chars = `${proj.name}${proj.language}${proj.description}#${(proj.tags || []).join('')}`;
  return wrapSVG({
    width: W,
    height: H,
    title: `${proj.name} — ${proj.description}`,
    css,
    body,
    chars,
    theme,
  });
}

// ---------------------------------------------------------------------------
// Card 8: Link button (300x88, rendered at 23% width in README)
// ---------------------------------------------------------------------------

async function renderLinkCard(theme, link, idx) {
  const W = 300, H = 88;
  const pal = config.colors[theme];
  const dur = 10.5 + idx * 0.5;
  const iconColor = theme === 'dark' ? pal.squares[4] : pal.squares[3];

  const body = `
    <g class="lnk">
      <rect x="18" y="20" width="48" height="48" rx="12" fill="${pal.squares[0]}" stroke="${pal.border}" stroke-width="1"/>
      ${renderIcon(link.icon, iconColor, 29, 31, 26)}
      <text x="82" y="42" font-size="16" font-weight="700" fill="${pal.text}">${esc(link.label)}</text>
      <text x="82" y="63" font-size="12.5" fill="${pal.muted}">${esc(link.handle)}</text>
    </g>
  `;

  const css = `
    .lnk { animation: lnkIn ${dur}s ease-in-out infinite; }
    @keyframes lnkIn {
      0%, 2% { opacity: 0; transform: translateY(5px); }
      10%, 84% { opacity: 1; transform: translateY(0); }
      94%, 100% { opacity: 0; }
    }
  `;

  return wrapSVG({
    width: W,
    height: H,
    title: `${link.label} (${link.handle})`,
    css,
    body,
    chars: `${link.label}${link.handle}`,
    theme,
  });
}

// ---------------------------------------------------------------------------
// Card 9: Footer ("git push origin main" + progress squares + "Everything up-to-date")
// ---------------------------------------------------------------------------

async function renderFooter(theme) {
  const W = 1280, H = 112;
  const pal = config.colors[theme];
  const dur = 11;

  const totalSq = 28;
  const sqW = 16;
  const sqGap = 6;
  const barX = 330;
  const barY = 48;

  const squares = [];
  for (let i = 0; i < totalSq; i++) {
    const x = barX + i * (sqW + sqGap);
    const delay = (0.2 + i * 0.06).toFixed(3);
    const shade = pal.squares[Math.min(4, 1 + Math.floor((i / totalSq) * 3.9))];
    squares.push(
      `<rect x="${x}" y="${barY}" width="${sqW}" height="${sqW}" rx="3" fill="${pal.squares[0]}"/>` +
      `<rect class="prg" x="${x}" y="${barY}" width="${sqW}" height="${sqW}" rx="3" fill="${shade}" style="animation-delay:${delay}s"/>`
    );
  }

  const body = `
    <text x="40" y="61" font-size="16" font-weight="700" fill="${pal.text}">$ git push origin main</text>
    <g>${squares.join('')}</g>
    <text class="done" x="${W - 40}" y="61" font-size="15.5" font-weight="700" text-anchor="end" fill="${pal.squares[theme === 'dark' ? 4 : 3]}">Everything up-to-date</text>
  `;

  const css = `
    .prg {
      transform-box: fill-box;
      transform-origin: center;
      animation: fillBar ${dur}s ease-in-out infinite;
    }
    .done {
      animation: doneIn ${dur}s ease-in-out infinite;
    }
    @keyframes fillBar {
      0%, 2% { opacity: 0; transform: scale(0.3); }
      10%, 84% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0; transform: scale(0.3); }
    }
    @keyframes doneIn {
      0%, 16% { opacity: 0; transform: translateX(6px); }
      24%, 84% { opacity: 1; transform: translateX(0); }
      94%, 100% { opacity: 0; }
    }
  `;

  return wrapSVG({
    width: W,
    height: H,
    title: 'git push origin main — Everything up-to-date',
    css,
    body,
    chars: '$ git push origin main Everything up-to-date',
    theme,
  });
}

// ---------------------------------------------------------------------------
// README generator
// ---------------------------------------------------------------------------

function pictureTag(name, alt, width) {
  return [
    `<picture>`,
    `  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">`,
    `  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg">`,
    `  <img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg" width="${width}">`,
    `</picture>`,
  ].join('\n');
}

function buildReadme() {
  const projs = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const projRows = [];
  for (let i = 0; i < projs.length; i += 2) {
    const pair = projs.slice(i, i + 2).map((p, j) => {
      const idx = i + j + 1;
      return `<a href="${esc(p.url)}">\n${pictureTag(`project-${idx}`, `${p.name}: ${p.description}`, '49%')}\n</a>`;
    });
    projRows.push(`<p align="center">\n${pair.join('\n')}\n</p>`);
  }

  const linkRow = links.map((l, i) => {
    return `<a href="${esc(l.url)}">\n${pictureTag(`link-${i + 1}`, `${l.label} (${l.handle})`, '23%')}\n</a>`;
  });

  return `<div align="center">

${pictureTag('header', `${config.shortName} — ${config.role}`, '100%')}

${pictureTag('about', `About ${config.username} git log`, '100%')}

${pictureTag('stack', `${config.username} Tech Stack`, '100%')}

<p align="center">
${pictureTag('stats', `${config.username} GitHub Stats`, '49%')}
${pictureTag('languages', `${config.username} Top Languages`, '49%')}
</p>

${pictureTag('streak', `${config.username} Contribution Streak`, '100%')}

${pictureTag('projects-heading', 'Selected Projects', '100%')}

${projRows.join('\n\n')}

<p align="center">
${linkRow.join('\n')}
</p>

${pictureTag('footer', 'git push origin main — Everything up-to-date', '100%')}

</div>
`;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  fs.mkdirSync(cardsDir, { recursive: true });
  const gh = loadGitHubData();
  const portrait = await loadPortraitGrid(config.avatar, config.avatarCrop);

  const themes = ['light', 'dark'];
  let count = 0;

  for (const theme of themes) {
    const files = [
      [`header-${theme}.svg`, await renderHeader(theme, portrait)],
      [`about-${theme}.svg`, await renderAbout(theme)],
      [`stack-${theme}.svg`, await renderStack(theme)],
      [`stats-${theme}.svg`, await renderStats(theme, gh)],
      [`languages-${theme}.svg`, await renderLanguages(theme, gh)],
      [`streak-${theme}.svg`, await renderStreak(theme, gh)],
      [`projects-heading-${theme}.svg`, await renderProjectsHeading(theme)],
      [`footer-${theme}.svg`, await renderFooter(theme)],
    ];

    for (let i = 0; i < Math.min(4, (config.projects || []).length); i++) {
      files.push([`project-${i + 1}-${theme}.svg`, await renderProjectCard(theme, config.projects[i], i)]);
    }

    for (let i = 0; i < Math.min(4, (config.links || []).length); i++) {
      files.push([`link-${i + 1}-${theme}.svg`, await renderLinkCard(theme, config.links[i], i)]);
    }

    for (const [name, svg] of files) {
      fs.writeFileSync(path.join(cardsDir, name), svg, 'utf8');
      count++;
    }
  }

  fs.writeFileSync(readmePath, buildReadme(), 'utf8');
  console.log(`Rendered ${count} SVG cards (${gh.isSample ? 'sample data' : 'live GitHub data'}) and updated README.md.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
