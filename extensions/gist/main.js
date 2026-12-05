const ICON = '<path fill="currentColor" d="M5 3h10l4 4v14H5zM14 4v4h4M8 12h8v1.5H8zm0 3h8v1.5H8zm0 3h5v1.5H8z"/>';
export function activate(api) {
  const { h } = api;
  const st = { gists: null, open: new Set(), err: null, loading: false };
  const base = p => String(p || '').split(/[\\/]/).pop();
  async function load() {
    if (!api.github.account()) { st.gists = null; return; }
    st.loading = true; st.err = null; rerender();
    try { st.gists = await api.github.api('GET', '/gists?per_page=100'); } catch (e) { st.err = e.message; }
    st.loading = false; rerender();
  }
  let host = null;
  function rerender() { if (host && host.isConnected) render(host); }
  async function create(fromSelection) {
    if (!api.github.account()) { await api.github.signIn(); if (!api.github.account()) return; }
    const sel = api.editor.selection(); const all = api.editor.text();
    const text = fromSelection ? sel : all;
    if (!text) return api.toast(fromSelection ? 'Select some code first.' : 'Open a file first.', true);
    const name = base(api.editor.active()) || 'snippet.lua';
    let desc = '', pub = false;
    const box = [h('div', { class: 'gx-form' },
      h('div', {}, 'File: ' + name + (fromSelection ? ' (selection)' : '')),
      h('input', { type: 'text', placeholder: 'Description', oninput: e => { desc = e.target.value; } }),
      h('label', {}, h('input', { type: 'checkbox', onchange: e => { pub = e.target.checked; } }), ' Public (anyone can find it)'))];
    const ok = await api.modal('Create Gist', box, [{ label: 'Cancel', value: false }, { label: 'Create', cls: 'primary', value: true }]);
    if (!ok) return;
    try {
      const g = await api.github.api('POST', '/gists', { description: desc, public: pub, files: { [name]: { content: text } } });
      api.toast('Gist created.'); api.openExternal(g.html_url); load();
    } catch (e) { api.toast(e.message, true); }
  }
  async function insertFile(f) {
    try { const t = f.truncated || !f.content ? await fetch(f.raw_url).then(r => r.text()) : f.content; if (!api.editor.insert(t)) api.toast('Open a file to insert into.', true); } catch (e) { api.toast(e.message, true); }
  }
  async function del(g) {
    if (!await api.confirm('Delete gist "' + (g.description || Object.keys(g.files)[0]) + '" from GitHub?')) return;
    try { await api.github.api('DELETE', '/gists/' + g.id); api.toast('Gist deleted.'); load(); } catch (e) { api.toast(e.message, true); }
  }
  function render(el) {
    host = el; el.innerHTML = '';
    el.append(h('div', { class: 'gx-bar' },
      h('button', { class: 'gx-b p', onclick: () => create(false) }, 'New from file'),
      h('button', { class: 'gx-b', onclick: () => create(true) }, 'New from selection'),
      h('button', { class: 'gx-b', onclick: load }, 'Refresh')));
    if (!api.github.account()) { el.append(h('div', { class: 'gx-empty' }, 'Sign in to GitHub to see your gists. ', h('button', { class: 'gx-b p', onclick: async () => { await api.github.signIn(); load(); } }, 'Sign in'))); return; }
    if (st.err) { el.append(h('div', { class: 'gx-empty' }, st.err)); return; }
    if (st.loading && !st.gists) { el.append(h('div', { class: 'gx-empty' }, 'Loading gists...')); return; }
    if (!st.gists) { load(); return; }
    if (!st.gists.length) { el.append(h('div', { class: 'gx-empty' }, 'You have no gists yet.')); return; }
    for (const g of st.gists) {
      const files = Object.values(g.files || {});
      const item = h('div', {}, h('div', { class: 'gx-item', onclick: () => { st.open.has(g.id) ? st.open.delete(g.id) : st.open.add(g.id); rerender(); } },
        h('div', { class: 'gx-d' }, (st.open.has(g.id) ? '▾ ' : '▸ ') + (g.description || files[0]?.filename || g.id)),
        h('div', { class: 'gx-m' }, (g.public ? 'Public' : 'Secret') + ' · ' + files.length + ' file' + (files.length === 1 ? '' : 's') + ' · ' + new Date(g.updated_at).toLocaleDateString())));
      if (st.open.has(g.id)) {
        for (const f of files) item.append(h('div', { class: 'gx-f', title: 'Insert into the editor', onclick: () => insertFile(f) }, f.filename));
        item.append(h('div', { class: 'gx-acts' }, h('button', { class: 'gx-b', onclick: () => api.openExternal(g.html_url) }, 'Open on GitHub'), h('button', { class: 'gx-b', onclick: () => del(g) }, 'Delete')));
      }
      el.append(item);
    }
  }
  api.addPanel('main', { title: 'GITHUB GISTS', icon: ICON, render });
  api.addCommand('fromFile', 'Create Gist from File', () => create(false), 'tools');
  api.addCommand('fromSel', 'Create Gist from Selection', () => create(true), 'tools');
}
