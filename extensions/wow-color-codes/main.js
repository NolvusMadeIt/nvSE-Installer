const ICON = '<path fill="currentColor" d="M12 3a9 9 0 0 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.9-.6-1.2-.6-2 0-.9.7-1.4 1.6-1.4H17a4 4 0 0 0 4-4C21 6.8 17 3 12 3zM7 12.5A1.5 1.5 0 1 1 7 9.5a1.5 1.5 0 0 1 0 3zm3-4A1.5 1.5 0 1 1 10 5.5a1.5 1.5 0 0 1 0 3zm4 0A1.5 1.5 0 1 1 14 5.5a1.5 1.5 0 0 1 0 3zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/>';
const CLASSES = [['Death Knight', 'C41E3A'], ['Demon Hunter', 'A330C9'], ['Druid', 'FF7C0A'], ['Evoker', '33937F'], ['Hunter', 'AAD372'], ['Mage', '3FC7EB'], ['Monk', '00FF98'], ['Paladin', 'F48CBA'], ['Priest', 'FFFFFF'], ['Rogue', 'FFF468'], ['Shaman', '0070DD'], ['Warlock', '8788EE'], ['Warrior', 'C69B6D']];
const QUALITY = [['Poor', '9D9D9D'], ['Common', 'FFFFFF'], ['Uncommon', '1EFF00'], ['Rare', '0070DD'], ['Epic', 'A335EE'], ['Legendary', 'FF8000'], ['Artifact', 'E6CC80'], ['Heirloom', '00CCFF'], ['WoW Token', '00CCFF']];
const UI = [['Normal (gold)', 'FFD100'], ['Highlight', 'FFFFFF'], ['Red', 'FF2020'], ['Green', '20FF20'], ['Gray', '808080'], ['Blizzard blue', '00B4FF'], ['Light yellow', 'FFFF99'], ['Disabled', '7F7F7F']];
export function activate(api) {
  const { h } = api;
  let hex = 'FFD100', text = 'Hello Azeroth';
  const code = () => '|cff' + hex.toLowerCase() + text + '|r';
  let host;
  function render(el) {
    host = el; el.innerHTML = '';
    const prev = h('div', { class: 'cc-prev' }); const out = h('div', { class: 'cc-code' });
    const hexIn = h('input', { type: 'text', value: hex, maxLength: 6 });
    const pick = h('input', { type: 'color', value: '#' + hex });
    const upd = () => { prev.innerHTML = ''; prev.append(h('span', { style: 'color:#' + hex }, text)); out.textContent = code(); hexIn.value = hex; pick.value = '#' + hex; };
    hexIn.oninput = () => { const v = hexIn.value.replace(/[^0-9a-f]/gi, ''); if (v.length === 6) { hex = v.toUpperCase(); upd(); } };
    pick.oninput = () => { hex = pick.value.slice(1).toUpperCase(); upd(); };
    const txt = h('input', { type: 'text', value: text, oninput: e => { text = e.target.value; upd(); } });
    const sw = list => h('div', { class: 'cc-grid' }, list.map(([n, c]) => h('div', { class: 'cc-sw', title: '#' + c, onclick: () => { hex = c; upd(); } }, h('i', { style: 'background:#' + c }), n)));
    el.append(h('div', { class: 'cc-wrap' },
      h('div', { class: 'cc-row' }, pick, hexIn), h('div', { class: 'cc-row' }, txt), prev, out,
      h('div', { class: 'cc-row' },
        h('button', { class: 'cc-b p', onclick: () => { if (!api.editor.insert('"' + code() + '"')) api.toast('Open a Lua file first.', true); } }, 'Insert string'),
        h('button', { class: 'cc-b', onclick: () => { if (!api.editor.insert('|cff' + hex.toLowerCase())) api.toast('Open a file first.', true); } }, 'Insert |cff code'),
        h('button', { class: 'cc-b', onclick: () => { navigator.clipboard.writeText(code()); api.toast('Copied.'); } }, 'Copy')),
      h('div', { class: 'cc-sec' }, 'Class colours'), sw(CLASSES), h('div', { class: 'cc-sec' }, 'Item quality'), sw(QUALITY), h('div', { class: 'cc-sec' }, 'Interface'), sw(UI)));
    upd();
  }
  api.addPanel('main', { title: 'WOW COLOR CODES', icon: ICON, render });
  api.addCommand('wrap', 'Wrap Selection in Colour Code', () => { const s = api.editor.selection(); if (!s) return api.toast('Select some text first.', true); api.editor.insert('|cff' + hex.toLowerCase() + s + '|r'); });
}
