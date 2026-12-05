import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { EXT, ALLOWED, MAX_TOTAL, MAX_FILE, BANNED, semver, newer, walk, readJson, registry } from './lib.mjs';

const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(EXT).filter(n => fs.statSync(path.join(EXT, n)).isDirectory());
const reg = registry().items || [];
const author = process.env.PR_AUTHOR || '';
let failed = 0;
const report = [];

for (const id of ids) {
  const dir = path.join(EXT, id);
  const errs = [];
  const fail = m => errs.push(m);
  if (!fs.existsSync(dir)) { report.push(`### ${id}\nRemoved.`); continue; }
  const m = readJson(path.join(dir, 'manifest.json'));
  if (!m) fail('manifest.json is missing or is not valid JSON.');
  else {
    if (m.id !== id) fail(`manifest id "${m.id}" must match the folder name "${id}".`);
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(id)) fail('The id may only use a-z, 0-9 and dashes (2 to 40 characters).');
    for (const k of ['name', 'version', 'author', 'description']) if (!m[k] || typeof m[k] !== 'string') fail(`manifest needs a "${k}".`);
    if (!['module', 'plugin'].includes(m.type)) fail('manifest "type" must be "module" or "plugin".');
    if (m.version && !semver(m.version)) fail('manifest "version" must look like 1.2.3.');
    if (m.description && m.description.length > 200) fail('The description must be 200 characters or fewer.');
    const main = m.main || 'main.js';
    if (!fs.existsSync(path.join(dir, main))) fail(`The main file "${main}" is missing.`);
    if (m.style && !fs.existsSync(path.join(dir, m.style))) fail(`The style file "${m.style}" is missing.`);
    if (m.icon && !fs.existsSync(path.join(dir, m.icon))) fail(`The icon file "${m.icon}" is missing.`);
    const pub = reg.find(r => r.id === id);
    if (!process.env.PUBLISH && pub && m.version && !newer(m.version, pub.version)) fail(`Version ${m.version} must be higher than the published ${pub.version}.`);
    if (pub && author && pub.owner && pub.owner.toLowerCase() !== author.toLowerCase() && !/^(NolvusMadeIt)$/i.test(author)) fail(`"${id}" belongs to ${pub.owner}; pick another id.`);
  }
  const files = walk(dir);
  let total = 0;
  for (const f of files) {
    total += f.size;
    if (!ALLOWED.has(path.extname(f.rel).toLowerCase())) fail(`${f.rel}: this file type isn't allowed.`);
    if (f.size > MAX_FILE) fail(`${f.rel}: files must be 2 MB or smaller.`);
    if (/\.(m?js)$/i.test(f.rel)) {
      const src = fs.readFileSync(f.abs, 'utf8');
      for (const [re, why] of BANNED) if (re.test(src)) fail(`${f.rel}: ${why}.`);
      const tmp = path.join(os.tmpdir(), 'chk-' + process.pid + '.mjs');
      fs.writeFileSync(tmp, src);
      try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' }); } catch (e) { fail(`${f.rel}: syntax error\n\n\`\`\`\n${String(e.stderr || e.message).split('\n').slice(0, 6).join('\n')}\n\`\`\``); }
      fs.rmSync(tmp, { force: true });
    }
  }
  if (total > MAX_TOTAL) fail('The whole extension must be 5 MB or smaller.');
  if (!errs.length && m) {
    try { execFileSync(process.execPath, [path.join(path.dirname(new URL(import.meta.url).pathname), 'smoke.mjs'), dir], { stdio: 'pipe', timeout: 30000 }); }
    catch (e) { fail('It failed to start in the test editor:\n\n```\n' + String(e.stderr || e.stdout || e.message).trim().split('\n').slice(0, 12).join('\n') + '\n```'); }
  }
  if (errs.length) failed++;
  report.push(`### ${m && m.name ? m.name : id} (${id}${m && m.version ? ' ' + m.version : ''})\n` + (errs.length ? errs.map(e => '- ' + e).join('\n') : 'All checks passed.'));
}
const out = (failed ? `## ${failed} of ${ids.length} failed\n\n` : `## All ${ids.length} passed\n\n`) + report.join('\n\n');
console.log(out);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, out + '\n');
fs.writeFileSync('check-report.md', out);
process.exit(failed ? 1 : 0);
