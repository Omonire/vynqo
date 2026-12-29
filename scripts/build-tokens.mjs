// Builds brand/tokens.css from brand/tokens.json.
// Run: node scripts/build-tokens.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tokens = JSON.parse(fs.readFileSync(path.join(root, 'brand/tokens.json'), 'utf8'));

const specialNames = {
  typography: {
    fontFamily: 'font-family',
    fontSize: 'font-size',
    fontWeight: 'font-weight',
    lineHeight: 'line-height',
    letterSpacing: 'letter-spacing',
  },
};

const lines = [
  '/* Generated from brand/tokens.json by scripts/build-tokens.mjs. Do not edit by hand. */',
  ':root {',
];

function fmt(value) {
  const text = String(value);
  if (text.startsWith('@')) {
    const ref = text.slice(1).split('.').join('-');
    return `var(--vq-${ref})`;
  }
  return text;
}

for (const [group, groupValue] of Object.entries(tokens)) {
  if (group.startsWith('$') || group === 'name' || group === 'version' || group === 'description') continue;
  if (typeof groupValue === 'string') {
    lines.push(`  --vq-${group}: ${fmt(groupValue)};`);
    continue;
  }
  if (group === 'typography') {
    for (const [sub, values] of Object.entries(groupValue)) {
      for (const [key, value] of Object.entries(values)) {
        lines.push(`  --vq-${specialNames.typography[sub] || sub}-${key}: ${fmt(value)};`);
      }
    }
    continue;
  }
  if (group === 'motion' || group === 'color') {
    for (const [sub, values] of Object.entries(groupValue)) {
      if (typeof values !== 'object') {
        lines.push(`  --vq-${group}-${sub}: ${fmt(values)};`);
        continue;
      }
      for (const [key, value] of Object.entries(values)) {
        lines.push(`  --vq-${group}-${sub}-${key}: ${fmt(value)};`);
      }
    }
    continue;
  }
  for (const [key, value] of Object.entries(groupValue)) {
    lines.push(`  --vq-${group}-${key}: ${fmt(value)};`);
  }
}

lines.push('}');
fs.writeFileSync(path.join(root, 'brand/tokens.css'), `${lines.join('\n')}\n`);
console.log(`brand/tokens.css written (${lines.length - 3} tokens)`);
