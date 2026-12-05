const ICON = '<path fill="currentColor" d="M3 5h8v6H3zm10 0h8v3h-8zm0 5h8v9h-8zM3 13h8v6H3z"/>';
const PACKS = [
  { id: 'settings', name: 'Settings panel', desc: 'Adds a page in Options, AddOns with a checkbox and a slider saved in SavedVariables.', sv: 'DB', files: { 'Settings.lua': (A) =>
`local addonName, ns = ...

local defaults = { enabled = true, scale = 1 }

local function OnLoad()
\t${A}DB = ${A}DB or {}
\tfor k, v in pairs(defaults) do
\t\tif ${A}DB[k] == nil then ${A}DB[k] = v end
\tend

\tlocal category = Settings.RegisterVerticalLayoutCategory(addonName)

\tlocal enabled = Settings.RegisterAddOnSetting(category, addonName .. "_Enabled", "enabled", ${A}DB, Settings.VarType.Boolean, "Enabled", defaults.enabled)
\tSettings.CreateCheckbox(category, enabled, "Turn the addon on or off.")

\tlocal scale = Settings.RegisterAddOnSetting(category, addonName .. "_Scale", "scale", ${A}DB, Settings.VarType.Number, "Scale", defaults.scale)
\tlocal opts = Settings.CreateSliderOptions(0.5, 2, 0.05)
\topts:SetLabelFormatter(MinimalSliderWithSteppersMixin.Label.Right, function(v) return string.format("%.2f", v) end)
\tSettings.CreateSlider(category, scale, opts, "Window scale.")

\tSettings.RegisterAddOnCategory(category)
\tns.settingsCategory = category
end

local f = CreateFrame("Frame")
f:RegisterEvent("ADDON_LOADED")
f:SetScript("OnEvent", function(self, event, name)
\tif name ~= addonName then return end
\tself:UnregisterEvent("ADDON_LOADED")
\tOnLoad()
end)
` } },
  { id: 'minimap', name: 'Minimap button', desc: 'A draggable round minimap button that remembers its angle. Left-click runs your code.', sv: 'MinimapDB', files: { 'MinimapButton.lua': (A) =>
`local addonName, ns = ...

local b = CreateFrame("Button", addonName .. "MinimapButton", Minimap)
b:SetSize(31, 31)
b:SetFrameStrata("MEDIUM")
b:SetFrameLevel(8)
b:RegisterForClicks("AnyUp")
b:RegisterForDrag("LeftButton")
b:SetHighlightTexture("Interface\\\\Minimap\\\\UI-Minimap-ZoomButton-Highlight")

local icon = b:CreateTexture(nil, "BACKGROUND")
icon:SetSize(20, 20)
icon:SetPoint("TOPLEFT", 7, -5)
icon:SetTexture("Interface\\\\Icons\\\\INV_Misc_QuestionMark")

local border = b:CreateTexture(nil, "OVERLAY")
border:SetSize(53, 53)
border:SetPoint("TOPLEFT")
border:SetTexture("Interface\\\\Minimap\\\\MiniMap-TrackingBorder")

local function Place()
\tlocal a = math.rad(${A}MinimapDB.angle or 225)
\tb:SetPoint("CENTER", Minimap, "CENTER", math.cos(a) * 105, math.sin(a) * 105)
end

b:SetScript("OnDragStart", function(self)
\tself:SetScript("OnUpdate", function()
\t\tlocal mx, my = Minimap:GetCenter()
\t\tlocal cx, cy = GetCursorPosition()
\t\tlocal s = Minimap:GetEffectiveScale()
\t\t${A}MinimapDB.angle = math.deg(math.atan2(cy / s - my, cx / s - mx))
\t\tself:ClearAllPoints()
\t\tPlace()
\tend)
end)
b:SetScript("OnDragStop", function(self) self:SetScript("OnUpdate", nil) end)
b:SetScript("OnClick", function(self, button)
\tprint(addonName .. ": minimap button clicked with " .. button)
end)
b:SetScript("OnEnter", function(self)
\tGameTooltip:SetOwner(self, "ANCHOR_LEFT")
\tGameTooltip:AddLine(addonName)
\tGameTooltip:AddLine("Left-click to open. Drag to move.", 1, 1, 1)
\tGameTooltip:Show()
end)
b:SetScript("OnLeave", GameTooltip_Hide)

local f = CreateFrame("Frame")
f:RegisterEvent("PLAYER_LOGIN")
f:SetScript("OnEvent", function()
\t${A}MinimapDB = ${A}MinimapDB or {}
\tPlace()
end)
` } },
  { id: 'window', name: 'Movable window', desc: 'A ButtonFrameTemplate window with a close button, drag to move, position saved, and a /command to toggle it.', sv: 'WindowDB', files: { 'MainWindow.lua': (A) =>
`local addonName, ns = ...

local w = CreateFrame("Frame", addonName .. "MainWindow", UIParent, "ButtonFrameTemplate")
w:SetSize(420, 360)
w:SetPoint("CENTER")
w:Hide()
w:SetMovable(true)
w:EnableMouse(true)
w:RegisterForDrag("LeftButton")
w:SetClampedToScreen(true)
w:SetTitle(addonName)
ButtonFrameTemplate_HidePortrait(w)
w:SetScript("OnDragStart", w.StartMoving)
w:SetScript("OnDragStop", function(self)
\tself:StopMovingOrSizing()
\tlocal p, _, rp, x, y = self:GetPoint()
\t${A}WindowDB.pos = { p, rp, x, y }
end)
tinsert(UISpecialFrames, w:GetName())
ns.mainWindow = w

local f = CreateFrame("Frame")
f:RegisterEvent("PLAYER_LOGIN")
f:SetScript("OnEvent", function()
\t${A}WindowDB = ${A}WindowDB or {}
\tlocal pos = ${A}WindowDB.pos
\tif pos then w:ClearAllPoints() w:SetPoint(pos[1], UIParent, pos[2], pos[3], pos[4]) end
end)

SLASH_${A.toUpperCase()}WINDOW1 = "/${A.toLowerCase()}"
SlashCmdList.${A.toUpperCase()}WINDOW = function() w:SetShown(not w:IsShown()) end
` } },
  { id: 'tooltip', name: 'Tooltip info', desc: 'Adds item ID and spell ID lines to tooltips.', files: { 'TooltipInfo.lua': () =>
`local addonName, ns = ...

TooltipDataProcessor.AddTooltipPostCall(Enum.TooltipDataType.Item, function(tooltip, data)
\tif data and data.id then tooltip:AddDoubleLine("Item ID", data.id, 1, 0.82, 0, 1, 1, 1) end
end)

TooltipDataProcessor.AddTooltipPostCall(Enum.TooltipDataType.Spell, function(tooltip, data)
\tif data and data.id then tooltip:AddDoubleLine("Spell ID", data.id, 1, 0.82, 0, 1, 1, 1) end
end)
` } },
  { id: 'events', name: 'Event dispatcher', desc: 'A core file that routes every registered event to a method of the same name.', files: { 'Core.lua': () =>
`local addonName, ns = ...

local core = CreateFrame("Frame")
ns.core = core

core:SetScript("OnEvent", function(self, event, ...)
\tlocal fn = self[event]
\tif fn then fn(self, ...) end
end)

function core:ADDON_LOADED(name)
\tif name ~= addonName then return end
\tself:UnregisterEvent("ADDON_LOADED")
end

function core:PLAYER_ENTERING_WORLD(isLogin, isReload)
end

core:RegisterEvent("ADDON_LOADED")
core:RegisterEvent("PLAYER_ENTERING_WORLD")
` } },
  { id: 'locale', name: 'Localization', desc: 'Locales folder with enUS and deDE files and a shared L table.', files: { 'Locales\\\\enUS.lua': () =>
`local addonName, ns = ...
local L = setmetatable({}, { __index = function(t, k) return k end })
ns.L = L

L["Hello"] = "Hello"
`, 'Locales\\\\deDE.lua': () =>
`if GetLocale() ~= "deDE" then return end
local addonName, ns = ...
local L = ns.L

L["Hello"] = "Hallo"
` } },
];
export function activate(api) {
  const { h } = api;
  let host, msg = '';
  const findToc = () => { const t = api.project.tree(); return t && (t.children || []).find(n => !n.dir && /\.toc$/i.test(n.name)); };
  const sep = d => d.includes('\\') ? '\\' : '/';
  async function add(pack) {
    const dir = api.project.dir(); if (!dir) return api.toast('Open an addon project first.', true);
    const toc = findToc(); const A = (dir.split(/[\\/]/).pop() || 'MyAddon').replace(/[^A-Za-z0-9_]/g, '');
    const s = sep(dir); const made = [];
    for (const [rel, fn] of Object.entries(pack.files)) {
      const r = rel.replace(/\\\\/g, '\\'); const full = dir + s + r.replace(/\\/g, s);
      if (await api.fs.exists(full)) { if (!await api.confirm(r + ' already exists. Replace it?')) continue; }
      const text = fn(A);
      await api.fs.write(full, text); made.push(r);
    }
    if (toc && made.length) {
      let t = await api.fs.read(toc.path); const nl = t.includes('\r\n') ? '\r\n' : '\n';
      if (pack.sv) { const v = A + pack.sv; const m = /^##\s*SavedVariables:\s*(.*)$/mi.exec(t); if (!m) { const ls = t.split(/\r?\n/); let i = -1; ls.forEach((l, k) => { if (/^##/.test(l)) i = k; }); ls.splice(i + 1, 0, '## SavedVariables: ' + v); t = ls.join(nl); } else if (!m[1].split(',').map(x => x.trim()).includes(v)) t = t.replace(m[0], m[0].trimEnd() + (m[1].trim() ? ', ' : '') + v); }
      for (const r of made) if (!t.split(/\r?\n/).some(l => l.trim().toLowerCase() === r.toLowerCase())) t = t.replace(/\s*$/, '') + nl + r + nl;
      await api.fs.write(toc.path, t);
    }
    await api.project.refresh();
    msg = made.length ? 'Added ' + made.join(', ') + (toc ? ' and listed in ' + toc.name : '') + '.' : 'Nothing added.';
    api.toast(msg); if (made[0]) api.editor.open(dir + s + made[0].replace(/\\/g, s)); draw();
  }
  function draw() {
    if (!host || !host.isConnected) return; host.innerHTML = '';
    if (!api.project.dir()) host.append(h('div', { class: 'tp-m' }, 'Open an addon project to add templates to it.'));
    else if (msg) host.append(h('div', { class: 'tp-m' }, msg));
    for (const p of PACKS) host.append(h('div', { class: 'tp-c' }, h('div', { class: 'tp-n' }, p.name), h('div', { class: 'tp-d' }, p.desc), h('div', { class: 'tp-f' }, Object.keys(p.files).map(f => f.replace(/\\\\/g, '\\')).join(', ')), h('button', { class: 'tp-b', onclick: () => add(p) }, 'Add to project')));
  }
  api.addPanel('main', { title: 'TEMPLATE PACKS', icon: ICON, render: el => { host = el; draw(); } });
}
