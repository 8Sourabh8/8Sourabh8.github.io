// Marks a test bench: it must pass the good design, then it is run against every planted bug.
export const WAVE = `module purja_wave; initial begin $dumplimit(3000000); $dumpfile("w.vcd"); $dumpvars(1, tb); end endmodule\n`;
export const unpack = s => { const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i) ^ (91 + i * 7 & 255); return new TextDecoder().decode(o); };
export class Sim {
  constructor(base, n = Math.min(2, Math.max(1, (navigator.hardwareConcurrency || 2) - 1))) { this.base = base; this.q = []; this.id = 0; this.mods = null; this.size = n; this.ready = this.start().then(async w => { this.free = [w]; for (let i = 1; i < n; i++) this.free.push(await this.start()); this.pump(); }); }
  start() { return new Promise((ok, no) => { const w = new Worker(new URL('sim/worker.js', this.base)); w.onmessage = e => { if (e.data.ready) { this.mods = e.data.mods; ok(w); } else if (e.data.error) no(new Error(e.data.error)); }; w.onerror = e => no(new Error(e.message || 'The simulator could not start')); w.postMessage({ load: true, mods: this.mods }); }); }
  run(job, ms = 12000) { return new Promise((ok, no) => { this.q.push({ job, ms, ok, no }); this.pump(); }); }
  pump() {
    while (this.free && this.free.length && this.q.length) {
      const w = this.free.pop(), t = this.q.shift(), id = ++this.id;
      const back = n => { this.free.push(n); this.pump(); };
      const timer = setTimeout(() => { w.terminate(); t.ok({ ok: true, hung: true, out: [], failed: false }); this.start().then(back); }, t.ms);
      w.onmessage = e => { if (e.data.id !== id) return; clearTimeout(timer); e.data.error ? t.no(new Error(e.data.error)) : t.ok(e.data.result); back(w); };
      w.postMessage({ id, job: t.job });
    }
  }
}
const job = (dut, tb) => ({ files: [['design.sv', dut], ['tb.sv', tb], ['wave.sv', WAVE]], tops: ['tb', 'purja_wave'], wave: true });
export const sameWave = (a, b) => a.vars.length === b.vars.length && a.vars.every((v, i) => { const u = b.vars[i]; return v.c.length === u.c.length && v.c.every((c, j) => c[0] === u.c[j][0] && c[1] === u.c[j][1]); });
export async function grade(sim, lab, tb, onBug = () => {}) {
  const clean = await sim.run(job(unpack(lab.good), tb));
  if (!clean.ok) return { state: 'compile', lines: clean.err };
  if (clean.hung) return { state: 'hung' };
  if (clean.failed) return { state: 'falsefail', lines: clean.out, clean };
  const bugs = await Promise.all(lab.bugs.map(async (b, i) => {
    const r = await sim.run(job(unpack(b.src), tb));
    const v = r.failed ? 'caught' : r.hung ? 'hung' : r.ok && r.wave && !sameWave(clean.wave, r.wave) ? 'seen' : 'missed';
    const g = { v, wave: r.wave, line: (r.out || []).find(l => /^\s*(FAIL|ERROR|FATAL)/.test(l)) || '' }; onBug(i, g); return g;
  }));
  return { state: 'done', clean, bugs, score: bugs.filter(b => b.v === 'caught').length };
}
