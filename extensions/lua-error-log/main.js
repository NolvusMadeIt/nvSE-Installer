import { parseLua, entries } from './lua.js';
const ICON = '<path fill="currentColor" d="M12 2 1 21h22zm0 4.5L19.5 19h-15zM11 10h2v5h-2zm0 6h2v2h-2z"/>';
export function activate(api) {
  const { h } = api;
  const st = { mode: 'errors', errs: null, logs: null, log: null, logText: '', msg: '', q: '', onlyMine: false, open: new Set() };
  let host;
  const sep = p => p.includes('\\') ? '\\' : '/';
  const proj = () => (api.project.dir() || '').split(/[\\/]/).pop();
  async function scan() {
    st.errs = []; st.logs = []; st.msg = '';
    const game = await api.wow.gameDir().catch(() => null);
    if (!game) { st.msg = 'Connect your WoW install first (File, Connect WoW).'; return; }
    const s = sep(game);
    for (const a of (await api.fs.list(game + s + 'WTF' + s + 'Account')).filter(x => x.dir)) {
      const f = a.path + s + 'SavedVariables' + s + '!BugGrabber.lua';
      if (!await api.fs.exists(f)) continue;
      try {
        const db = parseLua(await api.fs.read(f)).BugGrabberDB;
        const list = entries(db).find(([k]) => k === 'errors');
        for (const [, e] of entries(list && list[1])) { const o = Object.fromEntries(entries(e)); st.errs.push({ msg: String(o.message || ''), stack: String(o.stack || ''), locals: String(o.locals || ''), count: o.counter || 1, time: o.time || '', session: o.session, account: a.name }); }
      } catch (er) { st.msg = 'Could not read ' + f + ': ' + er.message; }
    }
    st.errs.reverse();
    const logs = game + s + 'Logs';
    st.logs = (await api.fs.list(logs)).filter(f => !f.dir && /\.(log|txt)$/i.test(f.name)).sort((x, y) => y.mtime - x.mtime);
    if (!st.errs.length && !st.msg) st.msg = 'No saved Lua errors found. The game only keeps Lua errors on disk when the BugGrabber addon (or BugSack, which includes it) is installed. Install it, reproduce the error, then /reload or log out so it saves.';
  }
  function links(text) {
    const out = []; const re = /\[?(?:@?Interface[\\/])?AddOns[\\/]([^\]:\s]+?)[\\/]([^\]:]+?\.(?:lua|xml))\]?:(\d+)/gi; let last = 0, m;
    while ((m = re.exec(text))) {
      out.push(text.slice(last, m.index));
      const [all, addon, file, line] = m; const dir = api.project.dir();
      if (dir && addon.toLowerCase() === proj().toLowerCase()) { const full = dir + sep(dir) + file.replace(/[\\/]/g, sep(dir)); out.push(h('span', { class: 'le-ln', title: 'Open in the editor', onclick: async () => { await api.editor.open(full); api.editor.goto(+line); } }, all)); }
      else out.push(all);
      last = m.index + all.length;
    }
    out.push(text.slice(last)); return out;
  }
  function draw() {
    if (!host || !host.isConnected) return; host.innerHTML = '';
    const top = h('div', { class: 'le-top' },
      h('button', { class: 'le-b' + (st.mode === 'errors' ? ' on' : ''), onclick: () => { st.mode = 'errors'; draw(); } }, 'Lua errors' + (st.errs ? ' (' + st.errs.length + ')' : '')),
      h('button', { class: 'le-b' + (st.mode === 'logs' ? ' on' : ''), onclick: () => { st.mode = 'logs'; draw(); } }, 'Game logs'),
      h('button', { class: 'le-b', onclick: async () => { await scan(); if (st.log) await openLog(st.log, true); draw(); } }, 'Refresh'));
    host.append(top);
    if (st.mode === 'errors') {
      top.append(h('input', { placeholder: 'Filter errors', value: st.q, oninput: e => { st.q = e.target.value; clearTimeout(draw.t); draw.t = setTimeout(() => { draw(); const i = host.querySelector('.le-top input'); if (i) { i.focus(); i.selectionStart = i.value.length; } }, 250); } }),
        h('label', { style: 'font-size:12px;display:flex;align-items:center;gap:4px' }, h('input', { type: 'checkbox', checked: st.onlyMine, onchange: e => { st.onlyMine = e.target.checked; draw(); } }), 'Only this project'));
      if (!st.errs) { host.append(h('div', { class: 'le-m' }, 'Reading…')); return; }
      if (st.msg && !st.errs.length) { host.append(h('div', { class: 'le-m' }, st.msg)); return; }
      const q = st.q.toLowerCase(), p = proj().toLowerCase();
      const list = st.errs.filter(e => (!q || (e.msg + e.stack).toLowerCase().includes(q)) && (!st.onlyMine || (p && (e.msg + e.stack).toLowerCase().includes('addons/' + p + '/') || (e.msg + e.stack).toLowerCase().includes('addons\\' + p + '\\'))));
      if (!list.length) host.append(h('div', { class: 'le-m' }, 'No errors match.'));
      list.slice(0, 300).forEach((e, i) => {
        const key = e.time + e.msg; const mine = p && (e.msg + e.stack).toLowerCase().replace(/\\/g, '/').includes('addons/' + p + '/');
        const el = h('div', { class: 'le-e' }, h('div', { class: 'le-h', onclick: () => { st.open.has(key) ? st.open.delete(key) : st.open.add(key); draw(); } }, ...links(e.msg)), h('div', { class: 'le-meta' }, (e.count > 1 ? e.count + '× · ' : '') + (e.time || '') + (e.session ? ' · session ' + e.session : ''), mine ? h('span', { class: 'le-own' }, 'This project') : null));
        if (st.open.has(key)) el.append(h('div', { class: 'le-st' }, ...links(e.stack + (e.locals ? '\n\nLocals:\n' + e.locals : ''))), h('button', { class: 'le-b', style: 'margin-top:6px', onclick: () => { navigator.clipboard.writeText(e.msg + '\n' + e.stack); api.toast('Copied.'); } }, 'Copy'));
        host.append(el);
      });
    } else {
      if (!st.logs || !st.logs.length) { host.append(h('div', { class: 'le-m' }, st.logs ? 'No log files found in the game\'s Logs folder.' : 'Reading…')); return; }
      top.append(h('select', { onchange: e => openLog(st.logs[+e.target.value]) }, h('option', { value: '' }, 'Choose a log file'), st.logs.map((f, i) => h('option', { value: i, selected: st.log && st.log.path === f.path }, f.name + '  (' + new Date(f.mtime).toLocaleString() + ')'))));
      if (st.log) host.append(h('div', { class: 'le-log' }, ...links(st.logText)));
    }
  }
  async function openLog(f, quiet) { st.log = f; try { const t = await api.fs.read(f.path); st.logText = t.length > 400000 ? '…\n' + t.slice(-400000) : t; } catch (e) { st.logText = e.message; } if (!quiet) draw(); }
  api.addPanel('main', { title: 'LUA ERRORS', icon: ICON, render: async el => { host = el; if (!st.errs) { draw(); await scan(); } draw(); } });
}
