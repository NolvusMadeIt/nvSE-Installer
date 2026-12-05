const ICON = '<path fill="currentColor" d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z"/>';
export function activate(api) {
  const { h } = api;
  const st = { q: '', res: [], sel: null, size: 16, timer: null };
  const name = p => p.split('/').pop();
  const luaPath = p => 'Interface\\\\Icons\\\\' + name(p);
  let host;
  async function search() {
    if (!api.wow.status()) { st.res = []; st.msg = 'Connect your WoW install first (File, Connect WoW).'; return draw(); }
    st.msg = 'Searching...'; draw();
    try { st.res = await api.wow.searchTextures('interface/icons/' + st.q.toLowerCase().replace(/\s+/g, '_'), 400); st.msg = st.res.length ? '' : 'No icons match.'; } catch (e) { st.msg = e.message; }
    draw();
  }
  function draw() {
    if (!host || !host.isConnected) return;
    const grid = host.querySelector('.ib-grid'), sel = host.querySelector('.ib-sel'), msg = host.querySelector('.ib-m');
    msg.textContent = st.msg || (st.res.length ? st.res.length + (st.res.length >= 400 ? '+' : '') + ' icons' : '');
    grid.innerHTML = '';
    for (const p of st.res) grid.append(h('img', { src: api.wow.texture(p), title: name(p), loading: 'lazy', onclick: () => { st.sel = p; draw(); } }));
    sel.innerHTML = '';
    if (st.sel) {
      const p = st.sel;
      sel.append(h('img', { src: api.wow.texture(p) }), h('div', {}, h('div', { class: 'n' }, luaPath(p).replace(/\\\\/g, '\\')),
        h('button', { class: 'ib-b p', onclick: () => api.editor.insert('"' + luaPath(p) + '"') || api.toast('Open a file first.', true) }, 'Insert path'),
        h('button', { class: 'ib-b', onclick: () => api.editor.insert('"|T' + luaPath(p) + ':' + st.size + '|t"') || api.toast('Open a file first.', true) }, 'Insert |T markup'),
        h('button', { class: 'ib-b', onclick: () => api.editor.insert(name(p)) || api.toast('Open a file first.', true) }, 'Insert name'),
        h('button', { class: 'ib-b', onclick: () => { navigator.clipboard.writeText(luaPath(p).replace(/\\\\/g, '\\')); api.toast('Copied.'); } }, 'Copy')));
    }
  }
  function render(el) {
    host = el; el.innerHTML = '';
    const q = h('input', { type: 'text', placeholder: 'Search icons, e.g. sword, fire, ability_warrior', value: st.q, oninput: e => { st.q = e.target.value; clearTimeout(st.timer); st.timer = setTimeout(search, 300); } });
    const size = h('select', { onchange: e => { st.size = +e.target.value; } }, [0, 12, 14, 16, 20, 24, 32].map(n => h('option', { value: n, selected: n === st.size }, n === 0 ? '|T size: line height' : '|T size: ' + n)));
    el.append(h('div', { class: 'ib-top' }, q, size), h('div', { class: 'ib-m' }), h('div', { class: 'ib-sel' }), h('div', { class: 'ib-grid' }));
    if (!st.res.length && !st.msg) search(); else draw();
    q.focus();
  }
  api.addPanel('main', { title: 'ICON BROWSER', icon: ICON, render });
}
