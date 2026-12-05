import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { ROOT, EXT, readJson, registry, walk } from './lib.mjs';

const REPO = process.env.GITHUB_REPOSITORY || 'NolvusMadeIt/nvSE-Installer';
const TAG = 'extensions';
const DRY = !!process.env.DRY;
const gh = (...a) => DRY ? (a[0]==='api' && a[1].includes('/releases/tags/') ? '[]' : '[null]') : execFileSync('gh', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const owners = {};
let prAuthor = null;
if (process.env.GITHUB_SHA) { try { prAuthor = JSON.parse(gh('api', `repos/${REPO}/commits/${process.env.GITHUB_SHA}/pulls`, '--jq', '[.[0].user.login]'))[0] || null; } catch {} }
const old = Object.fromEntries((registry().items || []).map(r => [r.id, r]));
if (!DRY) try { gh('release', 'view', TAG, '-R', REPO); } catch { gh('release', 'create', TAG, '-R', REPO, '--title', 'Modules and plugins', '--notes', 'Packages for the nvSE marketplace. Listed in registry.json.', '--latest=false'); }
const assets = JSON.parse(gh('api', `repos/${REPO}/releases/tags/${TAG}`, '--jq', '[.assets[] | {name, download_count}]'));
const have = new Set(assets.map(a => a.name));
const dl = id => assets.filter(a => a.name.startsWith(id + '-') && /^\d/.test(a.name.slice(id.length + 1))).reduce((n, a) => n + a.download_count, 0);
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
const items = [];
for (const id of fs.readdirSync(EXT).filter(n => fs.statSync(path.join(EXT, n)).isDirectory()).sort()) {
  const dir = path.join(EXT, id), m = readJson(path.join(dir, 'manifest.json'));
  if (!m) continue;
  const name = `${id}-${m.version}.zip`, zip = path.join(ROOT, 'dist', name);
  const prev = old[id];
  let sha = prev && prev.version === m.version ? prev.sha256 : null, size = prev && prev.version === m.version ? prev.size : null;
  if (!have.has(name)) {
    fs.rmSync(zip, { force: true });
    execFileSync('python3', ['-c', 'import shutil,sys; shutil.make_archive(sys.argv[1][:-4], "zip", sys.argv[2])', zip, dir]);
    if (!DRY) gh('release', 'upload', TAG, zip, '-R', REPO, '--clobber');
    sha = crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
    size = fs.statSync(zip).size;
  }
  items.push({
    id, name: m.name, type: m.type, version: m.version, author: m.author, owner: (prev && prev.owner) || prAuthor || 'NolvusMadeIt',
    description: m.description, tags: m.tags || [], icon: m.icon ? `https://raw.githubusercontent.com/${REPO}/main/extensions/${id}/${m.icon}` : null,
    url: `https://github.com/${REPO}/releases/download/${TAG}/${name}`, sha256: sha, size,
    files: walk(dir).length, downloads: dl(id), published: (prev && prev.published) || new Date().toISOString(),
    updated: prev && prev.version === m.version ? prev.updated : new Date().toISOString(),
    source: `https://github.com/${REPO}/tree/main/extensions/${id}`
  });
}
fs.writeFileSync(path.join(ROOT, 'registry.json'), JSON.stringify({ updated: new Date().toISOString(), items }, null, 2) + '\n');
console.log('registry.json has', items.length, 'items');
