const ICON = '<path fill="currentColor" d="M15.5 3 17 3.6 8.5 21 7 20.4zM3 6h5v1.5H3zm0 4h4v1.5H3zm13 7h5v1.5h-5zm1-4h4v1.5h-4z"/>';
export function activate(api) {
  const { h } = api;
  const st = { title: 'MyAddon', key: 'MYADDON', cmds: '/myaddon, /ma', subs: [['show', 'Show the main window'], ['hide', 'Hide the main window'], ['reset', 'Reset settings']] };
  const q = s => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
  function lua() {
    const key = (st.key || 'MYADDON').toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    const cmds = st.cmds.split(',').map(s => s.trim()).filter(Boolean).map(s => s.startsWith('/') ? s : '/' + s);
    let o = '';
    cmds.forEach((c, i) => { o += 'SLASH_' + key + (i + 1) + ' = ' + q(c.toLowerCase()) + '\n'; });
    o += '\nlocal commands = {}\n\n';
    for (const [n, d] of st.subs) if (n) o += 'commands[' + q(n.toLowerCase()) + '] = {\n\tdesc = ' + q(d) + ',\n\trun = function(args)\n\t\t\n\tend,\n}\n\n';
    o += 'local function PrintHelp()\n\tprint("|cffffd100' + st.title.replace(/"/g, '') + '|r commands:")\n\tlocal names = {}\n\tfor name in pairs(commands) do names[#names + 1] = name end\n\ttable.sort(names)\n\tfor _, name in ipairs(names) do\n\t\tprint("  ' + (cmds[0] || '/cmd') + ' " .. name .. " - " .. commands[name].desc)\n\tend\nend\n\n';
    o += 'SlashCmdList.' + key + ' = function(msg)\n\tlocal name, args = strtrim(msg or ""):match("^(%S*)%s*(.-)$")\n\tname = (name or ""):lower()\n\tlocal c = commands[name]\n\tif c then c.run(args) else PrintHelp() end\nend\n';
    return o;
  }
  let host;
  function render(el) {
    host = el; el.innerHTML = '';
    const pre = h('div', { class: 'sc-pre' });
    const upd = () => { pre.textContent = lua(); };
    const field = (lbl, k) => [h('label', {}, lbl), h('input', { value: st[k], oninput: e => { st[k] = e.target.value; upd(); } })];
    const subs = h('div', { style: 'display:flex;flex-direction:column;gap:4px' });
    const drawSubs = () => { subs.innerHTML = ''; st.subs.forEach((s, i) => subs.append(h('div', { class: 'sc-sub' }, h('input', { value: s[0], placeholder: 'name', oninput: e => { s[0] = e.target.value; upd(); } }), h('input', { value: s[1], placeholder: 'help text', oninput: e => { s[1] = e.target.value; upd(); } }), h('button', { class: 'sc-x', title: 'Remove', onclick: () => { st.subs.splice(i, 1); drawSubs(); upd(); } }, '×')))); };
    drawSubs();
    el.append(h('div', { class: 'sc' }, ...field('Addon title (shown in help)', 'title'), ...field('SlashCmdList key', 'key'), ...field('Commands, comma separated', 'cmds'),
      h('label', {}, 'Subcommands'), subs, h('div', { class: 'sc-row' }, h('button', { class: 'sc-b', onclick: () => { st.subs.push(['', '']); drawSubs(); upd(); } }, 'Add subcommand')),
      h('label', {}, 'Generated Lua'), pre,
      h('div', { class: 'sc-row' }, h('button', { class: 'sc-b p', onclick: () => api.editor.insert(lua()) || api.toast('Open a Lua file first.', true) }, 'Insert into file'), h('button', { class: 'sc-b', onclick: () => { navigator.clipboard.writeText(lua()); api.toast('Copied.'); } }, 'Copy'))));
    upd();
  }
  api.addPanel('main', { title: 'SLASH COMMAND BUILDER', icon: ICON, render });
}
