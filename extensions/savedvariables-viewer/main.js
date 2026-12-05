import { parseLua, entries } from './lua.js';
const ICON = '<path fill="currentColor" d="M4 4h16v4H4zm0 6h16v4H4zm0 6h16v4H4zM6 5.5h2v1H6zm0 6h2v1H6zm0 6h2v1H6z"/>';
export function activate(api) {
  const { h } = api;
  const st = { files: null, file: null, data: null, err: '', q: '', open: new Set(['']) };
  let host;
  const sep = p => p.includes('\\') ? '\\' : '/';
  async function scan() {
    st.files = []; st.err = '';
    const game = await api.wow.gameDir().catch(() => null);
    if (!game) { st.err = 'Connect your WoW install first (File, Connect WoW).'; return; }
    const s = sep(game); const acc = game + s + 'WTF' + s + 'Account';
    for (const a of (await api.fs.list(acc)).filter(x => x.dir)) {
      const add = async (dir, label) => { for (const f of await api.fs.list(dir)) if (!f.dir && /\.lua$/i.test(f.name)) st.files.push({ path: f.path, name: f.name.replace(/\.lua$/i, ''), where: label, size: f.size }); };
      await add(a.path + s + 'SavedVariables', a.name);
      for (const r of (await api.fs.list(a.path)).filter(x => x.dir && x.name !== 'SavedVariables')) for (const c of (await api.fs.list(r.path)).filter(x => x.dir)) await add(c.path + s + 'SavedVariables', c.name + ' - ' + r.name);
    }
    if (!st.files.length) st.err = 'No SavedVariables files found. The game writes them when you log out or /reload.';
    const proj = (api.project.dir() || '').split(/[\\/]/).pop();
    st.files.sort((x, y) => (y.name === proj) - (x.name === proj) || x.name.localeCompare(y.name) || x.where.localeCompare(y.where));
  }
  async function load(f) {
    st.file = f; st.data = null; st.err = ''; st.open = new Set(['']); draw();
    if (f.size > 40 * 1048576) { st.err = 'This file is ' + Math.round(f.size / 1048576) + ' MB, too big to show.'; return draw(); }
    try { st.data = parseLua(await api.fs.read(f.path)); } catch (e) { st.err = 'Could not read this file: ' + e.message; }
    draw();
  }
  const fmt = v => v === null ? h('span', { class: 'sv-bool' }, 'nil') : typeof v === 'string' ? h('span', { class: 'sv-s' }, JSON.stringify(v.length > 300 ? v.slice(0, 300) + '…' : v)) : typeof v === 'number' ? h('span', { class: 'sv-num' }, String(v)) : typeof v === 'boolean' ? h('span', { class: 'sv-bool' }, String(v)) : '';
  function matches(k, v, q) { if (String(k).toLowerCase().includes(q)) return true; if (v && typeof v === 'object') return entries(v).some(([a, b]) => matches(a, b, q)); return v != null && String(v).toLowerCase().includes(q); }
  function node(k, v, path, depth, box, q) {
    const isT = v && typeof v === 'object'; const kids = isT ? entries(v) : [];
    const open = q ? true : st.open.has(path);
    const hit = q && String(k).toLowerCase().includes(q);
    box.append(h('div', { class: 'sv-n' + (isT ? ' sv-t' : ''), style: 'padding-left:' + (depth * 14 + 4) + 'px', onclick: isT ? () => { st.open.has(path) ? st.open.delete(path) : st.open.add(path); draw(); } : null },
      isT ? (open ? '▾ ' : '▸ ') : '  ', h('span', { class: 'sv-k' + (hit ? ' sv-hit' : '') }, typeof k === 'number' ? '[' + k + ']' : String(k)), ' = ', isT ? h('span', { class: 'sv-c' }, '{ ' + kids.length + ' }') : fmt(v)));
    if (isT && open) { let shown = 0; for (const [a, b] of kids) { if (q && !matches(a, b, q)) continue; if (++shown > 2000) { box.append(h('div', { class: 'sv-c', style: 'padding-left:' + ((depth + 1) * 14 + 4) + 'px' }, '… more entries hidden')); break; } node(a, b, path + '\u0001' + a, depth + 1, box, q); } }
  }
  function draw() {
    if (!host || !host.isConnected) return; host.innerHTML = '';
    const sel = h('select', { onchange: e => load(st.files[+e.target.value]) }, h('option', { value: '' }, st.files ? 'Choose a SavedVariables file (' + st.files.length + ')' : 'Scanning…'), (st.files || []).map((f, i) => h('option', { value: i, selected: f === st.file }, f.name + '  (' + f.where + ')')));
    const q = h('input', { placeholder: 'Search keys and values', value: st.q, oninput: e => { st.q = e.target.value; clearTimeout(draw.t); draw.t = setTimeout(() => { draw(); const i = host.querySelector('.sv-top input'); i.focus(); i.selectionStart = i.value.length; }, 250); } });
    host.append(h('div', { class: 'sv-top' }, sel, q, h('div', { class: 'sv-row' }, h('button', { class: 'sv-b', onclick: async () => { await scan(); if (st.file) { const f = st.files.find(x => x.path === st.file.path); if (f) return load(f); } draw(); } }, 'Refresh'), st.file ? h('button', { class: 'sv-b', onclick: () => api.fs.reveal(st.file.path) }, 'Show in folder') : null)));
    const tree = h('div', { class: 'sv-tree' }); host.append(tree);
    if (st.err) { tree.append(h('div', { class: 'sv-m' }, st.err)); return; }
    if (!st.file) { tree.append(h('div', { class: 'sv-m' }, 'Pick a file above. Files for the open project are listed first.')); return; }
    if (!st.data) { tree.append(h('div', { class: 'sv-m' }, 'Reading…')); return; }
    const ql = st.q.trim().toLowerCase();
    for (const [k, v] of Object.entries(st.data)) if (!ql || matches(k, v, ql)) node(k, v, k, 0, tree, ql);
  }
  api.addPanel('main', { title: 'SAVEDVARIABLES', icon: ICON, render: async el => { host = el; if (!st.files) { draw(); await scan(); } draw(); } });
}
