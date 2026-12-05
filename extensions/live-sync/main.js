const ICON = '<path fill="currentColor" d="M12 4V1L8 5l4 4V6a6 6 0 0 1 5.2 9l1.5 1.4A8 8 0 0 0 12 4zm0 14a6 6 0 0 1-5.2-9L5.3 7.6A8 8 0 0 0 12 20v3l4-4-4-4z"/>';
export async function activate(api) {
  const { h } = api;
  const st = { on: await api.storage.get('on', true), log: [], busy: false };
  const sbi = api.addStatusItem('', () => api.showPanel('main'));
  const paint = () => { sbi.textContent = 'Live Sync: ' + (st.on ? 'On' : 'Off'); sbi.title = st.on ? 'Your addon is copied to the game on every save.' : 'Live Sync is off.'; };
  let host;
  const time = () => new Date().toLocaleTimeString();
  async function sync(reason) {
    const dir = api.project.dir(); if (!dir) return;
    const addons = await api.wow.addonsDir();
    if (!addons) { st.log.unshift(time() + '  No WoW install connected.'); return draw(); }
    if (st.busy) return; st.busy = true;
    try { const r = await api.install(dir, addons); st.log.unshift(time() + '  ' + reason + ': copied ' + r.files + ' files to ' + r.dest); }
    catch (e) { st.log.unshift(time() + '  Failed: ' + e.message); api.toast('Live Sync: ' + e.message, true); }
    st.busy = false; st.log.length = Math.min(st.log.length, 100); draw();
  }
  api.on('saved', p => { const dir = api.project.dir(); if (st.on && dir && p && p.startsWith(dir)) sync('Saved ' + p.slice(dir.length + 1)); });
  async function draw() {
    paint();
    if (!host || !host.isConnected) return;
    host.innerHTML = '';
    const dir = api.project.dir(); const addons = await api.wow.addonsDir().catch(() => null);
    const name = dir ? dir.split(/[\\/]/).pop() : '';
    host.append(h('div', { class: 'lsy' },
      h('div', {}, 'Status: ', h('b', { class: st.on ? 'lsy-on' : 'lsy-off' }, st.on ? 'On' : 'Off')),
      h('div', { class: 'lsy-k' }, 'Project'), h('div', { class: 'lsy-v' }, dir || 'No project open'),
      h('div', { class: 'lsy-k' }, 'Copies to'), h('div', { class: 'lsy-v' }, addons && dir ? addons + (addons.includes('\\') ? '\\' : '/') + name : 'Connect WoW and open a project'),
      h('div', { class: 'lsy-row' },
        h('button', { class: 'lsy-b p', onclick: async () => { st.on = !st.on; await api.storage.set('on', st.on); draw(); } }, st.on ? 'Turn off' : 'Turn on'),
        h('button', { class: 'lsy-b', onclick: () => sync('Manual sync') }, 'Sync now')),
      h('div', { class: 'lsy-k' }, 'After saving, type /reload in game to load the change.'),
      h('div', { class: 'lsy-log' }, st.log.length ? st.log.map(l => h('div', {}, l)) : 'Nothing synced yet.')));
  }
  api.addPanel('main', { title: 'LIVE SYNC', icon: ICON, render: el => { host = el; draw(); } });
  api.addCommand('toggle', 'Toggle Live Sync', async () => { st.on = !st.on; await api.storage.set('on', st.on); draw(); api.toast('Live Sync is ' + (st.on ? 'on' : 'off') + '.'); });
  api.addCommand('now', 'Live Sync Now', () => sync('Manual sync'));
  paint();
}
