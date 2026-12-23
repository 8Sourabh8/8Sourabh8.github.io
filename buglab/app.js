import { LABS } from './labs.js'; import { Sim, grade, unpack } from './engine.js'; import { footprint } from './bug.js'; import { Wave } from './wave.js';
const $ = i => document.getElementById(i), esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const keep = { get(k) { try { return localStorage.getItem('buglab.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('buglab.' + k, v); } catch {} }, del(k) { try { localStorage.removeItem('buglab.' + k); } catch {} } };
let lab = LABS.find(l => l.id === keep.get('lab')) || LABS[0], res = null, sel = -1, busy = false, ready = false, hints = new Set(); const best = {}; LABS.forEach(l => best[l.id] = +(keep.get('best.' + l.id) || 0));
const code = $('code'), wave = new Wave($('wave')), n = () => lab.bugs.length;
const KW = 'module endmodule input output inout logic wire reg int integer bit byte real time string initial always always_ff always_comb always_latch begin end if else for while repeat forever do case casez casex endcase default task endtask function endfunction automatic static return assign parameter localparam posedge negedge or and not fork join join_any join_none wait disable class endclass new rand randc constraint covergroup endgroup coverpoint bins assert property endproperty sequence endsequence typedef enum struct packed unsigned signed genvar generate endgenerate void break continue import package endpackage interface endinterface modport program endprogram foreach'.split(' ');
const re = new RegExp('(//[^\\n]*|/\\*[\\s\\S]*?\\*/)|("(?:[^"\\\\\\n]|\\\\.)*")|(\\d*\'[sS]?[bodhBODH][0-9a-fA-FxXzZ_?]+|\\b\\d[\\d_.]*\\b)|(\\$\\w+|`\\w+)|\\b(' + KW.join('|') + ')\\b', 'g');
function paint() { const t = code.value; let o = '', i = 0; for (const m of t.matchAll(re)) { o += esc(t.slice(i, m.index)); const c = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : m[4] ? 'y' : 'k'; o += `<span class="${c}">${esc(m[0])}</span>`; i = m.index + m[0].length; } $('hl').innerHTML = o + esc(t.slice(i)) + '\n'; $('no').textContent = t.split('\n').map((_, i) => i + 1).join('\n') + '\n\n'; sync(); }
const sync = () => { $('hl').scrollTop = code.scrollTop; $('hl').scrollLeft = code.scrollLeft; $('no').scrollTop = code.scrollTop; };
code.addEventListener('scroll', sync); code.addEventListener('input', () => { keep.set('code.' + lab.id, code.value); paint(); });
code.addEventListener('keydown', e => { if (e.key === 'Tab' && !e.shiftKey && !code.dataset.out) { e.preventDefault(); document.execCommand('insertText', false, '  '); } code.dataset.out = e.key === 'Escape' ? '1' : ''; if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); } });
function tabs() { $('pick').innerHTML = LABS.map(l => `<button data-l="${l.id}" aria-pressed="${l === lab}"><b>${l.title}</b><small>${best[l.id] ? `Best: ${best[l.id]} of ${l.bugs.length}` : `${l.level}, ${l.bugs.length} bugs`}</small></button>`).join(''); }
function slots(run) { $('slots').innerHTML = lab.bugs.map((b, i) => { const g = res && res.bugs && res.bugs[i], v = g ? g.v : ''; const word = { caught: 'caught', seen: 'not noticed', missed: 'escaped', hung: 'never ended' }[v] || (run ? 'running' : 'hidden'); return `<li><button class="${v || (run ? 'run' : '')}" data-b="${i}" aria-pressed="${i === sel}" aria-label="Bug ${i + 1}, ${word}">${footprint(i, v === 'caught')}<span>Bug ${i + 1}<br>${word}</span></button></li>`; }).join(''); }
function about() {
  const g = res && res.bugs && res.bugs[sel], b = lab.bugs[sel]; let h = '', btn = '';
  if (!b) h = '<p>Each empty place on the board is a copy of the chip with one bug in it. Your test runs on every copy. When it prints a line that starts with FAIL, or calls $error, the bug is caught.</p>';
  else if (!g) h = `<p><b>Bug ${sel + 1} is still hidden</b>Run your test to see if it catches this one.</p>`;
  else {
    if (g.v === 'caught') { h = `<p><b>${esc(unpack(b.name))}</b>Your test said: ${esc(g.line || 'the simulation stopped with an error')}</p>`; }
    else h = g.v === 'seen' ? `<p><b>Your test woke this bug, but no check noticed it</b>The chip behaved wrongly while your test was running. Add a check at that moment.</p>` : g.v === 'hung' ? '<p><b>The test never ended on this copy</b>Add a time limit that prints FAIL and calls $finish.</p>' : `<p><b>Your test never woke this bug</b>Nothing in your test makes this copy behave differently. Try a new situation.</p>`;
    if (g.v !== 'caught') { if (hints.has(lab.id + sel)) h = h.replace('</p>', `<br>Hint: ${esc(b.hint)}</p>`); else btn += '<button id="hint">Give me a hint</button>'; }
    if (g.wave && (g.v === 'caught' || g.v === 'seen')) btn += '<button id="see">See it in the waveform</button>';
  }
  $('about').innerHTML = h + `<div class="btns">${btn}</div>`;
  $('hint')?.addEventListener('click', () => { hints.add(lab.id + sel); about(); }); $('see')?.addEventListener('click', () => { $('wave').hidden = false; wave.set(g.wave, res.clean.wave, ''); $('wave').scrollIntoView({ block: 'center' }); });
}
function head() {
  const s = $('score'), l = $('lead'); l.textContent = '';
  if (!ready) return; if (busy) { s.textContent = 'Running your test'; return; }
  if (!res) { s.textContent = `${n()} bugs are hiding in this chip`; l.textContent = 'Press “Run my test” to start with the sample test.'; return; }
  if (res.state !== 'done') { s.textContent = { compile: 'The code did not compile', hung: 'Your test never ends', falsefail: 'Your test fails on the good chip' }[res.state]; l.textContent = { compile: 'The messages under the editor give the line numbers.', hung: 'Call $finish when the test is done.', falsefail: 'A useful test passes when nothing is wrong. Fix this first.' }[res.state]; return; }
  s.textContent = res.score === n() ? `You caught all ${n()} bugs` : `You caught ${res.score} of ${n()} bugs`; l.innerHTML = '<button id="copy">Copy my score</button>';
  $('copy').addEventListener('click', async e => { const t = `My test bench caught ${res.score} of ${n()} hidden bugs in the ${lab.title}. Try it: https://8sourabh8.github.io/buglab/`; try { await navigator.clipboard.writeText(t); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Copy did not work'; } });
}
function open(l) { lab = l; keep.set('lab', l.id); res = null; sel = -1; $('wave').hidden = true; $('msg').textContent = ''; code.value = keep.get('code.' + l.id) || l.start; code.scrollTop = 0; paint(); tabs(); slots(); about(); head();
  $('spec').innerHTML = `<h2>What the good chip does</h2><p>${l.about}</p><ul>${l.rules.map(r => `<li>${r}</li>`).join('')}</ul><table><tbody>${l.ports.map(p => `<tr><td class="mono">${p[0]}</td><td>${p[1]}</td><td>${p[2]}</td></tr>`).join('')}</tbody></table>`; }
async function run() {
  if (busy || !ready) return; busy = true; sel = -1; res = null; const mine = lab; $('run').disabled = true; $('run').textContent = 'Running'; $('msg').textContent = ''; $('wave').hidden = true; slots(true); about(); head(); const part = [];
  let r; try { r = await grade(sim, lab, code.value, (i, g) => { part[i] = g; if (mine === lab) { res = { bugs: part }; slots(true); res = null; } }); } catch (e) { r = { state: 'compile', lines: ['The simulator stopped: ' + e.message] }; }
  busy = false; $('run').disabled = false; $('run').textContent = 'Run my test'; if (mine !== lab) return; res = r;
  if (r.state === 'done') { if (r.score > best[lab.id]) { best[lab.id] = r.score; keep.set('best.' + lab.id, r.score); } sel = r.bugs.findIndex(b => b.v === 'seen'); if (sel < 0) sel = r.bugs.findIndex(b => b.v !== 'caught'); if (sel < 0) sel = 0; $('msg').textContent = ''; const o = r.clean.out.filter(l => !/^VCD info|\$finish called/.test(l)); if (o.length) $('msg').textContent = 'Printed on the good chip:\n' + o.slice(0, 40).join('\n'); }
  else if (r.lines) $('msg').textContent = r.lines.filter(l => !/^VCD info|\$finish called/.test(l)).slice(0, 14).join('\n').replace(/design\.sv/g, 'chip');
  if (r.state === 'falsefail') { $('wave').hidden = false; wave.set(r.clean.wave, null, 'These are the signals on the good chip.'); }
  tabs(); slots(); about(); head(); { const t = document.querySelector('.tray').getBoundingClientRect(); if (r.state === 'done' ? t.top < 0 || t.bottom > innerHeight : false) document.querySelector('.tray').scrollIntoView({ block: 'start' }); } window.done = (window.done || 0) + 1;
}
$('pick').addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (b && !busy) open(LABS.find(l => l.id === b.dataset.l)); });
$('slots').addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (!b || busy) return; sel = +b.dataset.b; const s = $('slots').querySelectorAll('button'); s.forEach((x, i) => x.setAttribute('aria-pressed', i === sel)); about(); });
$('run').addEventListener('click', run);
$('reset').addEventListener('click', e => { const b = e.target; if (b.dataset.sure) { keep.del('code.' + lab.id); open(lab); b.textContent = 'Start again'; b.dataset.sure = ''; } else { b.dataset.sure = 1; b.textContent = 'Delete my code?'; setTimeout(() => { b.textContent = 'Start again'; b.dataset.sure = ''; }, 3500); } });
$('save').addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([code.value], { type: 'text/plain' })); a.download = lab.id + '_tb.sv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
open(lab); const sim = new Sim(document.baseURI);
sim.ready.then(() => { ready = true; $('run').disabled = false; head(); window.ready = true; }).catch(e => { $('score').textContent = 'The simulator could not start'; $('lead').textContent = 'Check the internet connection and load the page again. (' + e.message + ')'; });
