// Runs Icarus Verilog 12 inside a web worker: preprocess, compile, simulate. Nothing leaves the browser.
let mods = null;
const MAXLINES = 400;
self.onmessage = async e => {
  const m = e.data;
  try {
    if (m.load) {
      if (m.mods) mods = m.mods;
      else mods = Object.fromEntries(await Promise.all(['ivlpp', 'ivl', 'vvp'].map(async n => {
        const r = await fetch(n + '.wasm'); if (!r.ok) throw new Error(n + '.wasm: HTTP ' + r.status);
        return [n, await WebAssembly.compile(await r.arrayBuffer())];
      })));
      importScripts('ivlpp.js', 'ivl.js', 'vvp.js');
      return self.postMessage({ ready: true, mods });
    }
    self.postMessage({ id: m.id, result: await run(m.job) });
  } catch (err) { self.postMessage({ id: m.id, error: String(err && err.message || err) }); }
};
async function stage(make, mod, files, args, keep) {
  const out = [], err = []; let code = 0;
  const M = await make({
    print: s => { if (out.length < MAXLINES) out.push(s); }, printErr: s => { if (err.length < 60) err.push(s); },
    instantiateWasm: (imp, ok) => { WebAssembly.instantiate(mod, imp).then(i => ok(i)); return {}; },
    onExit: c => { code = c; }, quit: (c) => { code = c; throw { exit: c }; }, stdin: () => null
  });
  M.FS.mkdir('/m'); for (const f in files) M.FS.writeFile(f, files[f]);
  try { M.ccall('app_run', null, ['string'], [args.join('\n')]); }
  catch (x) { if (x && x.exit === undefined && x.name !== 'ExitStatus') throw x; if (x && x.status !== undefined) code = x.status; }
  const got = {}; for (const f of keep) { try { got[f] = M.FS.readFile(f, { encoding: 'utf8' }); } catch { got[f] = ''; } }
  return { out, err, code, got };
}
async function run(job) {   // {files:[[name,text]], tops:[..], wave:bool}
  const names = job.files.map(f => f[0]), src = Object.fromEntries(job.files);
  const a = await stage(IvlPP, mods.ivlpp, { ...src, '/m/g': 'D:__ICARUS__=1\nI:/m\nrelative include:false\n', '/m/f': names.join('\n') + '\n', '/m/i': '' },
    ['-L', '-F/m/g', '-f/m/f', '-p/m/i', '-o/m/pp.v'], ['/m/pp.v']);
  if (a.code) return { ok: false, err: a.err, out: [] };
  const vpi = ['system', 'v2005_math', 'va_math', 'v2009'], dummy = Object.fromEntries(vpi.map(v => ['/m/' + v + '.vpi', '-']));
  const b = await stage(IvlCore, mods.ivl, { ...dummy, '/m/pp.v': a.got['/m/pp.v'], '/m/h': ['relative include:false', ...job.tops.map(t => 'root:' + t), 'basedir:/m', ...vpi.map(v => `module:/m/${v}.vpi`),
    'generation:2012', 'generation:no-specify', 'generation:assertions', 'generation:xtypes', 'generation:io-range-error', 'generation:no-strict-ca-eval', 'generation:no-strict-expr-width', 'generation:shared-loop-index', 'generation:no-verilog-ams', 'generation:icarus-misc',
    'warnings:n', 'ignore_missing_modules:false', 'out:/m/out.vvp', 'iwidth:32', 'widthcap:65536', 'functor:cprop', 'functor:nodangle', 'flag:DLL=vvp.tgt', 'flag:VVP_EXECUTABLE=vvp', ''].join('\n') },
    ['-C/m/h', '--', '/m/pp.v'], ['/m/out.vvp']);
  if (b.code) return { ok: false, err: b.err.concat(b.out), out: [] };
  const c = await stage(IvlVvp, mods.vvp, { ...dummy, '/m/out.vvp': b.got['/m/out.vvp'] }, ['-n', '-M', '/m', '/m/out.vvp', ...(job.args || [])], job.wave ? ['w.vcd'] : []);
  const text = c.out.concat(c.err);
  const r = { ok: true, code: c.code, out: text, warn: b.err, failed: c.code > 0 || text.some(l => /^\s*(FAIL|ERROR|FATAL)/.test(l)) };
  if (job.wave) r.wave = vcd(c.got['w.vcd'] || '');
  return r;
}
function vcd(t) {   // keeps only the signals of the test bench itself
  const w = { unit: '', vars: [], end: 0 }, by = {}; let depth = 0, now = 0, body = false; const lines = t.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i].trim(); if (!s) continue;
    if (!body) {
      if (s.startsWith('$timescale')) w.unit = (s.replace(/\$\w+/g, '').trim() || lines[i + 1] || '').trim();
      else if (s.startsWith('$scope')) depth++; else if (s.startsWith('$upscope')) depth--;
      else if (s.startsWith('$var') && depth === 1) {
        const p = s.split(/\s+/); if (/integer|real|parameter|int$/.test(p[1]) || +p[2] > 64) continue;
        const v = { n: p[4], w: +p[2], k: p[1], c: [] }; w.vars.push(v); (by[p[3]] ||= []).push(v);
      } else if (s.startsWith('$enddefinitions')) body = true;
      continue;
    }
    const c = s[0]; let id, val;
    if (c === '#') { now = +s.slice(1); w.end = now; continue; }
    if (c === 'b') { const k = s.indexOf(' '); val = s.slice(1, k); id = s.slice(k + 1); } else if ('01xzXZ'.includes(c)) { val = c; id = s.slice(1); } else continue;
    const vs = by[id]; if (vs) for (const v of vs) { if (v.c.length > 20000) continue; const L = v.c[v.c.length - 1]; const full = val.length < v.w ? (/[xz]/.test(val[0]) ? val[0] : '0').repeat(v.w - val.length) + val : val; if (L && L[0] === now) L[1] = full; else if (!L || L[1] !== full) v.c.push([now, full]); }
  }
  return w;
}
