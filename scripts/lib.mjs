import fs from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const EXT = path.join(ROOT, 'extensions');
export const ALLOWED = new Set(['.js', '.mjs', '.css', '.json', '.png', '.svg', '.jpg', '.webp', '.md', '.lua', '.xml', '.toc', '.txt']);
export const MAX_TOTAL = 5 * 1024 * 1024;
export const MAX_FILE = 2 * 1024 * 1024;
export const BANNED = [
  [/\brequire\s*\(/, 'require() is not available to extensions'],
  [/child_process|node:|\bprocess\s*\.\s*(env|exit|kill|binding)/, 'Node APIs are not available to extensions'],
  [/\beval\s*\(/, 'eval() is not allowed'],
  [/new\s+Function\s*\(/, 'new Function() is not allowed'],
  [/import\s*\(\s*['"`]https?:/, 'loading code from the internet is not allowed'],
  [/^\s*import\s[^;]*from\s*['"`]https?:/m, 'loading code from the internet is not allowed'],
  [/document\s*\.\s*cookie/, 'reading cookies is not allowed']
];

export function semver(v) { const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(v || '')); return m ? m.slice(1).map(Number) : null; }
export function newer(a, b) { const x = semver(a), y = semver(b) || [0, 0, 0]; if (!x) return false; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; }
export function walk(dir, base = dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, base)); else out.push({ abs: p, rel: path.relative(base, p).replace(/\\/g, '/'), size: fs.statSync(p).size });
  }
  return out;
}
export function readJson(p, d = null) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } }
export function registry() { return readJson(path.join(ROOT, 'registry.json'), { items: [] }); }
