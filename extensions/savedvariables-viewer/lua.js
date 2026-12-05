function parseLua(src) {
  let i = 0; const n = src.length; const out = {};
  const ws = () => { for (;;) { while (i < n && /\s/.test(src[i])) i++; if (src.startsWith('--', i)) { i += 2; const m = /^\[(=*)\[/.exec(src.slice(i, i + 20)); if (m) { const end = src.indexOf(']' + m[1] + ']', i); i = end < 0 ? n : end + m[1].length + 2; } else { while (i < n && src[i] !== '\n') i++; } continue; } break; } };
  const str = () => { const q = src[i++]; let s = ''; while (i < n && src[i] !== q) { if (src[i] === '\\') { const c = src[++i]; const map = { n: '\n', t: '\t', r: '\r', '\\': '\\', '"': '"', "'": "'", a: '\x07', b: '\b', f: '\f', v: '\v', '\n': '\n' }; if (c in map) { s += map[c]; i++; } else if (/\d/.test(c)) { const m = /^\d{1,3}/.exec(src.slice(i, i + 3)); s += String.fromCharCode(+m[0]); i += m[0].length; } else { s += c; i++; } } else s += src[i++]; } i++; return s; };
  const long = () => { const m = /^\[(=*)\[/.exec(src.slice(i, i + 20)); i += m[0].length; if (src[i] === '\n') i++; const end = src.indexOf(']' + m[1] + ']', i); const s = src.slice(i, end); i = end + m[1].length + 2; return s; };
  const ident = () => { const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i, i + 200)); if (!m) throw new Error('Unexpected "' + src.slice(i, i + 10) + '" at ' + i); i += m[0].length; return m[0]; };
  function value() {
    ws(); const c = src[i];
    if (c === '{') return table();
    if (c === '"' || c === "'") return str();
    if (c === '[' && /^\[=*\[/.test(src.slice(i, i + 20))) return long();
    const m = /^-?(?:0x[0-9a-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|inf|nan)/.exec(src.slice(i, i + 64));
    if (m) { i += m[0].length; return Number(m[0]); }
    const id = ident(); if (id === 'true') return true; if (id === 'false') return false; if (id === 'nil') return null; return id;
  }
  function table() {
    i++; const t = { __arr: [], __map: [] };
    for (;;) {
      ws(); if (src[i] === '}') { i++; break; }
      let k = null, hasK = false;
      if (src[i] === '[' && !/^\[=*\[/.test(src.slice(i, i + 20))) { i++; k = value(); ws(); i++; ws(); i++; hasK = true; }
      else { const save = i; const m = /^[A-Za-z_][A-Za-z0-9_]*\s*=(?!=)/.exec(src.slice(i, i + 220)); if (m) { k = ident(); ws(); i++; hasK = true; } else i = save; }
      const v = value();
      if (hasK) t.__map.push([k, v]); else t.__arr.push(v);
      ws(); if (src[i] === ',' || src[i] === ';') i++;
    }
    return t;
  }
  for (;;) { ws(); if (i >= n) break; const name = ident(); ws(); if (src[i] !== '=') throw new Error('Expected = after ' + name); i++; out[name] = value(); }
  return out;
}
function entries(v) { if (!v || typeof v !== 'object') return []; return [...v.__arr.map((x, k) => [k + 1, x]), ...v.__map]; }
export { parseLua, entries };
