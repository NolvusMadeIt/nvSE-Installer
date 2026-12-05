const ICON = '<path fill="currentColor" d="M8.6 16.6 4 12l4.6-4.6L10 8.8 6.8 12l3.2 3.2zm6.8 0L14 15.2l3.2-3.2L14 8.8l1.4-1.4L20 12z"/>';
const BUILTIN = [
  ['Addon namespace', 'Get the addon name and private table', 'local addonName, ns = ...\n'],
  ['Event frame', 'Frame that dispatches events to handlers', 'local f = CreateFrame("Frame")\nf:SetScript("OnEvent", function(self, event, ...)\n\tif self[event] then self[event](self, ...) end\nend)\nf:RegisterEvent("ADDON_LOADED")\n\nfunction f:ADDON_LOADED(name)\n\tif name ~= addonName then return end\n\tself:UnregisterEvent("ADDON_LOADED")\nend\n'],
  ['SavedVariables defaults', 'Create the saved table and fill missing defaults', 'local defaults = {\n\tenabled = true,\n\tscale = 1,\n}\n\nlocal function InitDB()\n\tMyAddonDB = MyAddonDB or {}\n\tfor k, v in pairs(defaults) do\n\t\tif MyAddonDB[k] == nil then MyAddonDB[k] = v end\n\tend\nend\n'],
  ['Slash command', 'Register /myaddon with subcommands', 'SLASH_MYADDON1 = "/myaddon"\nSlashCmdList.MYADDON = function(msg)\n\tlocal cmd, rest = msg:match("^(%S*)%s*(.-)$")\n\tcmd = cmd:lower()\n\tif cmd == "" or cmd == "help" then\n\t\tprint("|cffffd100MyAddon|r commands: help")\n\tend\nend\n'],
  ['Timer', 'Run code after a delay or repeatedly', 'C_Timer.After(1, function()\n\t-- runs once after 1 second\nend)\n\nlocal ticker = C_Timer.NewTicker(5, function()\n\t-- runs every 5 seconds\nend)\n-- ticker:Cancel()\n'],
  ['Secure hook', 'Run after a Blizzard function without tainting it', 'hooksecurefunc("FunctionName", function(...)\n\t\nend)\n'],
  ['Tooltip line', 'Add a line to item tooltips', 'TooltipDataProcessor.AddTooltipPostCall(Enum.TooltipDataType.Item, function(tooltip, data)\n\tif tooltip ~= GameTooltip then return end\n\ttooltip:AddLine("Hello", 1, 0.82, 0)\nend)\n'],
  ['Combat lockdown check', 'Delay protected changes until combat ends', 'local function Apply()\n\tif InCombatLockdown() then\n\t\tlocal f = CreateFrame("Frame")\n\t\tf:RegisterEvent("PLAYER_REGEN_ENABLED")\n\t\tf:SetScript("OnEvent", function(self)\n\t\t\tself:UnregisterAllEvents()\n\t\t\tApply()\n\t\tend)\n\t\treturn\n\tend\n\t-- protected changes here\nend\n'],
  ['Movable frame', 'Drag a frame with the left mouse button', 'frame:SetMovable(true)\nframe:EnableMouse(true)\nframe:RegisterForDrag("LeftButton")\nframe:SetScript("OnDragStart", frame.StartMoving)\nframe:SetScript("OnDragStop", frame.StopMovingOrSizing)\nframe:SetClampedToScreen(true)\n'],
  ['Colored print', 'Print a message with the addon name', 'local function Print(...)\n\tprint("|cffffd100" .. addonName .. ":|r", ...)\nend\n'],
  ['Spell info', 'Read a spell name and icon', 'local info = C_Spell.GetSpellInfo(spellID)\nif info then\n\tlocal name, icon = info.name, info.iconID\nend\n'],
  ['Unit aura loop', 'Go through the player\'s buffs', 'for i = 1, 40 do\n\tlocal aura = C_UnitAuras.GetAuraDataByIndex("player", i, "HELPFUL")\n\tif not aura then break end\n\t-- aura.name, aura.spellId, aura.expirationTime\nend\n'],
  ['Settings panel', 'Register a panel in the game\'s Options', 'local panel = CreateFrame("Frame")\nlocal category = Settings.RegisterCanvasLayoutCategory(panel, addonName)\nSettings.RegisterAddOnCategory(category)\n'],
];
export function activate(api) {
  const { h } = api;
  const st = { q: '', open: null, mine: null };
  let host;
  async function mine() { if (!st.mine) st.mine = await api.storage.get('snippets', []); return st.mine; }
  async function saveSel() {
    const code = api.editor.selection(); if (!code) return api.toast('Select the code to save first.', true);
    const name = await api.ask('Save Snippet', 'Snippet name', ''); if (!name) return;
    const m = await mine(); m.push([name, 'Your snippet', code]); await api.storage.set('snippets', m); api.toast('Snippet saved.'); draw();
  }
  async function remove(i) { const m = await mine(); m.splice(i, 1); await api.storage.set('snippets', m); draw(); }
  async function draw() {
    if (!host || !host.isConnected) return;
    const list = host.querySelector('.ls-list'); list.innerHTML = '';
    const q = st.q.toLowerCase();
    const match = s => !q || (s[0] + ' ' + s[1] + ' ' + s[2]).toLowerCase().includes(q);
    const item = (s, key, onDel) => {
      const el = h('div', {}, h('div', { class: 'ls-it', onclick: () => { st.open = st.open === key ? null : key; draw(); } }, h('div', { class: 'ls-n' }, s[0]), h('div', { class: 'ls-d' }, s[1])));
      if (st.open === key) el.append(h('div', { class: 'ls-pre' }, s[2]), h('div', { class: 'ls-acts' }, h('button', { class: 'ls-b p', onclick: () => api.editor.insert(s[2]) || api.toast('Open a file first.', true) }, 'Insert'), h('button', { class: 'ls-b', onclick: () => { navigator.clipboard.writeText(s[2]); api.toast('Copied.'); } }, 'Copy'), onDel ? h('button', { class: 'ls-b', onclick: onDel }, 'Delete') : null));
      return el;
    };
    const m = await mine();
    if (m.some(match)) { list.append(h('div', { class: 'ls-sec' }, 'My snippets')); m.forEach((s, i) => { if (match(s)) list.append(item(s, 'm' + i, () => remove(i))); }); }
    list.append(h('div', { class: 'ls-sec' }, 'WoW snippets'));
    BUILTIN.forEach((s, i) => { if (match(s)) list.append(item(s, 'b' + i)); });
  }
  function render(el) {
    host = el; el.innerHTML = '';
    el.append(h('div', { class: 'ls-top' }, h('input', { placeholder: 'Search snippets', value: st.q, oninput: e => { st.q = e.target.value; draw(); } }), h('button', { class: 'ls-b', onclick: saveSel, title: 'Save the selected code as a snippet' }, 'Save selection')), h('div', { class: 'ls-list' }));
    draw();
  }
  api.addPanel('main', { title: 'LUA SNIPPETS', icon: ICON, render });
  api.addCommand('save', 'Save Selection as Snippet', saveSel);
}
