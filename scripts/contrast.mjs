// WCAG 2.2 contrast check for the design tokens:  npm run check:contrast
// Reads the colours from the @theme block in app/globals.css, so the check
// always runs against the real values. Exits with code 1 if a pair fails.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(root, 'app', 'globals.css'), 'utf8');
const theme = css.slice(css.indexOf('@theme'), css.indexOf('}', css.indexOf('@theme')));
const tokens = Object.fromEntries([...theme.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const SURFACES = ['paper', 'paper-raised', 'paper-sunk'];
// [foreground, background(s), minimum, what it is]
const PAIRS = [
  ...['ink', 'ink-muted', 'ink-faint', 'accent', 'cat-war', 'cat-science', 'cat-politics', 'cat-culture'].map((fg) => [
    fg,
    SURFACES,
    4.5,
    'body or small text',
  ]),
  ['paper-raised', ['ink', 'accent'], 4.5, 'text on dark buttons'],
  ['warn', ['warn-soft', 'paper-raised'], 4.5, 'notice text'],
  ['ink', ['accent-soft'], 4.5, 'text on the saved-tour highlight'],
  ['ok', ['ok-soft', 'paper', 'paper-raised'], 4.5, 'right-answer text'],
  ['accent', ['accent-soft'], 4.5, 'wrong-answer text'],
  ['star', SURFACES, 3, 'star icon (non-text, 1.4.11)'],
  // Tour: white text on the category colour band, ink and category text on the pale tints.
  ...['war', 'science', 'politics', 'culture'].flatMap((c) => [
    ['paper-raised', [`cat-${c}`], 4.5, `text on the ${c} band`],
    ['ink', [`cat-${c}-soft`], 4.5, `text on the ${c} tint`],
    [`cat-${c}`, [`cat-${c}-soft`], 4.5, `${c} label on its tint`],
  ]),
  ['rule-strong', SURFACES, 3, 'control borders (non-text, 1.4.11)'],
  // The ring is drawn 2px outside the control, so it sits on the surface around it.
  ['focus', SURFACES, 3, 'focus ring (non-text, 1.4.11)'],
];

let failed = 0;
console.log('Contrast check (WCAG 2.2 AA)\n');
for (const [fg, bgs, min, what] of PAIRS) {
  for (const bg of bgs) {
    if (!tokens[fg] || !tokens[bg]) {
      console.log(`  MISSING  --color-${fg} or --color-${bg}`);
      failed++;
      continue;
    }
    const r = ratio(tokens[fg], tokens[bg]);
    const ok = r >= min;
    if (!ok) failed++;
    console.log(`  ${ok ? 'OK  ' : 'FAIL'}  ${r.toFixed(2).padStart(5)}:1 (min ${min})  ${fg} on ${bg}  - ${what}`);
  }
}
console.log(failed ? `\n${failed} pair(s) below the minimum.` : '\nAll pairs pass.');
process.exit(failed ? 1 : 0);
