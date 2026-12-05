const ICON = '<path fill="currentColor" d="M12.9 15.1 10.4 12.6l.1-.1A17 17 0 0 0 14.1 6H17V4h-7V2H8v2H1v2h11.2A15.4 15.4 0 0 1 9 11.4 15 15 0 0 1 6.7 8h-2a17 17 0 0 0 3 4.6l-5.1 5L4 19l5-5 3.1 3.1zM18.5 10h-2L12 22h2l1.1-3h4.8l1.1 3h2zm-2.6 7 1.6-4.3 1.6 4.3z"/>';
const LOCALES = ['enUS', 'deDE', 'esES', 'esMX', 'frFR', 'itIT', 'koKR', 'ptBR', 'ruRU', 'zhCN', 'zhTW'];
const unq = s => s.replace(/\\(["'\\nt])/g, (m, c) => ({ n: '\n', t: '\t' }[c] || c));
const q = s => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"';
export function activate(api) {
  const { h } = api;
  const st = { keys: null, locs: [], q: '', onlyMissing: false, msg: '' };
  let host;
  const sep = p => p.includes('\\') ? '\\' : '/';
  function files() { const out = []; const walk = ns => { for (const n of ns || []) { if (n.dir) walk(n.children); else if (/\.lua$/i.test(n.name)) out.push(n); } }; const t = api.project.tree(); walk(t && t.children); return out; }
  const ASSIGN = /^\s*L\s*\[\s*(["'])((?:\\.|(?!\1).)*)\1\s*\]\s*=\s*(?:(["'])((?:\\.|(?!\3).)*)\3|(true))/;
  async function scan() {
    st.msg = ''; const dir = api.project.dir(); if (!dir) { st.keys = null; st.msg = 'Open an addon project first.'; return; }
    const keys = new Map(); st.locs = [];
    for (const f of files()) {
      const text = await api.fs.read(f.path).catch(() => '');
      const loc = LOCALES.find(l => new RegExp('(^|[^A-Za-z])' + l + '\\.lua$', 'i').test(f.name)) || (/GetLocale\(\)\s*[~=]=\s*["'](\w{4})["']/.exec(text) || [])[1];
      const assigns = new Map(); const lines = text.split(/\r?\n/);
      lines.forEach((l, i) => { const m = ASSIGN.exec(l); if (m) assigns.set(unq(m[2]), { value: m[5] ? true : unq(m[4]), line: i + 1 }); });
      if (loc && assigns.size >= 0 && (assigns.size || /locale/i.test(f.path))) { st.locs.push({ loc, path: f.path, name: f.path.slice(dir.length + 1), map: assigns }); continue; }
      const re = /\bL\s*\[\s*(["'])((?:\\.|(?!\1).)*)\1\s*\]|\bL\.([A-Za-z_][A-Za-z0-9_]*)/g; let m;
      while ((m = re.exec(text))) { const k = m[3] || unq(m[2]); const ln = text.slice(0, m.index).split('\n').length; if (!keys.has(k)) keys.set(k, []); keys.get(k).push({ path: f.path, line: ln }); }
    }
    for (const l of st.locs) for (const k of l.map.keys()) if (!keys.has(k)) keys.set(k, []);
    st.keys = [...keys.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    st.locs.sort((a, b) => (a.loc !== 'enUS') - (b.loc !== 'enUS') || a.loc.localeCompare(b.loc));
    if (!st.locs.length) st.msg = 'No locale files found. Create one below (enUS first).';
  }
  async function setValue(l, key, cur) {
    const v = await api.ask(l.loc + ' translation', key, cur === true ? key : (cur || ''));
    if (v == null || v === false) return;
    const text = await api.fs.read(l.path); const nl = text.includes('\r\n') ? '\r\n' : '\n'; const lines = text.split(/\r?\n/);
    const line = 'L[' + q(key) + '] = ' + q(v);
    const e = l.map.get(key);
    if (e) lines[e.line - 1] = lines[e.line - 1].replace(/^(\s*).*$/, '$1' + line); else { while (lines.length && lines[lines.length - 1] === '') lines.pop(); lines.push(line, ''); }
    await api.fs.write(l.path, lines.join(nl)); await scan(); draw();
  }
  async function fillMissing(l) {
    const miss = st.keys.filter(([k]) => !l.map.has(k)).map(([k]) => k); if (!miss.length) return api.toast(l.loc + ' has every key.');
    if (!await api.confirm('Add ' + miss.length + ' missing key' + (miss.length === 1 ? '' : 's') + ' to ' + l.name + ' with the English text as the value?')) return;
    const text = await api.fs.read(l.path); const nl = text.includes('\r\n') ? '\r\n' : '\n';
    const en = st.locs.find(x => x.loc === 'enUS');
    const add = miss.map(k => { const v = en && en.map.get(k); return 'L[' + q(k) + '] = ' + (v && v.value !== true ? q(v.value) : q(k)); });
    await api.fs.write(l.path, text.replace(/\s*$/, '') + nl + add.join(nl) + nl); await scan(); draw(); api.toast('Added ' + miss.length + ' keys to ' + l.name + '.');
  }
  async function newLocale(loc) {
    const dir = api.project.dir(); if (!dir) return; const s = sep(dir);
    const folder = st.locs[0] ? st.locs[0].path.slice(0, st.locs[0].path.lastIndexOf(s)) : dir + s + 'Locales';
    const path = folder + s + loc + '.lua';
    if (await api.fs.exists(path)) return api.toast(loc + '.lua already exists.', true);
    const hasEn = st.locs.some(l => l.loc === 'enUS');
    const body = loc === 'enUS' || !hasEn
      ? 'local addonName, ns = ...\nlocal L = setmetatable({}, { __index = function(t, k) return k end })\nns.L = L\n' + (loc === 'enUS' ? '' : 'if GetLocale() ~= "' + loc + '" then return end\n') + '\n'
      : 'if GetLocale() ~= "' + loc + '" then return end\nlocal addonName, ns = ...\nlocal L = ns.L\n\n';
    await api.fs.write(path, body);
    const toc = (api.project.tree().children || []).find(n => !n.dir && /\.toc$/i.test(n.name));
    if (toc) {
      const rel = path.slice(dir.length + 1); let t = await api.fs.read(toc.path); const nl = t.includes('\r\n') ? '\r\n' : '\n'; const ls = t.split(/\r?\n/);
      if (!ls.some(l => l.trim().toLowerCase() === rel.toLowerCase())) {
        let at = -1; ls.forEach((l, i) => { if (st.locs.some(x => x.name.toLowerCase() === l.trim().toLowerCase())) at = i; });
        if (at < 0) { ls.forEach((l, i) => { if (/^##/.test(l) || !l.trim()) { if (at === i - 1) at = i; } }); }
        ls.splice(at + 1, 0, rel); await api.fs.write(toc.path, ls.join(nl));
      }
    }
    await api.project.refresh(); await scan(); draw(); api.toast('Created ' + loc + '.lua' + (toc ? ' and added it to ' + toc.name : '') + '.');
  }
  function draw() {
    if (!host || !host.isConnected) return; host.innerHTML = '';
    const have = new Set(st.locs.map(l => l.loc));
    host.append(h('div', { class: 'lm-top' },
      h('input', { placeholder: 'Filter keys', value: st.q, oninput: e => { st.q = e.target.value; clearTimeout(draw.t); draw.t = setTimeout(() => { draw(); const i = host.querySelector('.lm-top input'); i.focus(); i.selectionStart = i.value.length; }, 200); } }),
      h('label', { style: 'font-size:12px;display:flex;gap:4px;align-items:center' }, h('input', { type: 'checkbox', checked: st.onlyMissing, onchange: e => { st.onlyMissing = e.target.checked; draw(); } }), 'Missing only'),
      h('button', { class: 'lm-b', onclick: async () => { await api.project.refresh(); await scan(); draw(); } }, 'Rescan'),
      h('select', { onchange: e => { if (e.target.value) newLocale(e.target.value); } }, h('option', { value: '' }, 'New locale file…'), LOCALES.filter(l => !have.has(l)).map(l => h('option', { value: l }, l)))));
    if (!st.keys) { host.append(h('div', { class: 'lm-m' }, st.msg || 'Scanning…')); return; }
    const missing = l => st.keys.filter(([k]) => !l.map.has(k)).length;
    host.append(h('div', { class: 'lm-sum' }, st.keys.length + ' keys in use. ' + st.locs.map(l => l.loc + ': ' + (missing(l) ? missing(l) + ' missing' : 'complete')).join(' · ')));
    if (st.msg) host.append(h('div', { class: 'lm-m' }, st.msg));
    if (!st.locs.length) return;
    const ql = st.q.toLowerCase();
    const rows = st.keys.filter(([k]) => (!ql || k.toLowerCase().includes(ql)) && (!st.onlyMissing || st.locs.some(l => !l.map.has(k))));
    const t = h('table', { class: 'lm-t' }, h('tr', {}, h('th', {}, 'Key'), st.locs.map(l => h('th', { title: l.name }, l.loc, ' ', missing(l) ? h('button', { class: 'lm-b', style: 'padding:0 5px;margin-left:4px', title: 'Add the missing keys to ' + l.name, onclick: () => fillMissing(l) }, '+' + missing(l)) : null))));
    for (const [k, uses] of rows.slice(0, 1500)) {
      t.append(h('tr', {}, h('td', { class: 'lm-k', title: uses.length ? 'Used ' + uses.length + '× · click to open' : 'Not used in code', style: uses.length ? 'cursor:pointer' : 'opacity:.6', onclick: uses.length ? async () => { await api.editor.open(uses[0].path); api.editor.goto(uses[0].line); } : null }, k),
        st.locs.map(l => { const e = l.map.get(k); return e ? h('td', { class: 'lm-v' + (e.value === true ? ' lm-un' : ''), title: (e.value === true ? 'true (uses the key)' : e.value) + ' · click to edit', onclick: () => setValue(l, k, e.value) }, e.value === true ? 'true' : e.value) : h('td', { class: 'lm-miss', title: 'Missing · click to add', onclick: () => setValue(l, k, '') }, 'missing'); })));
    }
    host.append(h('div', { class: 'lm-wrap' }, t));
  }
  api.on('saved', p => { if (st.keys && /\.lua$/i.test(p)) scan().then(draw); });
  api.addPanel('main', { title: 'LOCALIZATION', icon: ICON, render: async el => { host = el; if (!st.keys) { draw(); await scan(); } draw(); } });
}
