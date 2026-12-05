import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const dir = process.argv[2];
const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://nvse.local/' });
for (const k of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'DOMParser', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'localStorage']) {
  try { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true, writable: true }); } catch {}
}
const calls = [];
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v); else if (v != null && v !== false) el.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(9)) if (c != null && c !== false) el.append(c instanceof dom.window.Node ? c : String(c));
  return el;
}
const fake = name => new Proxy(function () {}, {
  get: (t, k) => k === 'then' ? undefined : k === Symbol.toPrimitive ? () => '' : fake(name + '.' + String(k)),
  apply: (t, self, args) => { calls.push(name); for (const a of args) if (typeof a === 'function' && /render|panel|view/i.test(name)) { try { a(document.createElement('div')); } catch (e) { throw e; } } return fake(name + '()'); }
});
const store = {};
const api = new Proxy({
  h, id: m.id, manifest: m, toast() {}, modal: async () => false, confirm: async () => false, prompt: async () => null, openExternal() {},
  storage: { get: k => store[k], set: (k, v) => { store[k] = v; }, all: () => store },
  github: { account: () => null, signIn: async () => null, api: async () => [] },
  editor: { active: () => null, text: () => null, selection: () => '', insert: () => false, open() {}, save() {}, goto() {} }
}, { get: (t, k) => k in t ? t[k] : fake('api.' + String(k)) });
const mod = await import(pathToFileURL(path.join(dir, m.main || 'main.js')).href);
if (typeof mod.activate !== 'function') { console.error('main file must export function activate(api).'); process.exit(1); }
await mod.activate(api);
if (typeof mod.deactivate === 'function') await mod.deactivate();
console.log('ok', m.id, calls.length, 'api calls');
process.exit(0);
