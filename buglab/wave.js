// Draws the test bench signals. Red marks every place where the buggy chip differs from the good one.
const at = (v, t) => { let a = 0, b = v.c.length - 1, r = null; while (a <= b) { const m = a + b >> 1; if (v.c[m][0] <= t) { r = v.c[m][1]; a = m + 1; } else b = m - 1; } return r; };
const show = (v, s) => s == null ? '' : v.w === 1 ? s : /[xz]/.test(s) ? 'x' : BigInt('0b' + s).toString(16).toUpperCase().padStart(Math.ceil(v.w / 4), '0');
export function diffs(good, bad) {
  const out = []; if (!good || !bad) return out; const end = Math.max(good.end, bad.end);
  bad.vars.forEach((v, i) => { const u = good.vars[i]; if (!u) return; const ts = [...new Set([...v.c, ...u.c].map(c => c[0]))].sort((a, b) => a - b); let on = -1; const seg = []; for (const t of ts) { const d = at(v, t) !== at(u, t); if (d && on < 0) on = t; if (!d && on >= 0) { if (t > on) seg.push([on, t]); on = -1; } } if (on >= 0) seg.push([on, Math.max(end, on + 1)]); out[i] = seg; });
  return out;
}
export class Wave {
  constructor(box) { this.box = box; box.innerHTML = '<div class="wbar"><button type="button" data-z="in">Zoom in</button><button type="button" data-z="out">Zoom out</button><button type="button" data-z="d">Next difference</button><span class="wv" aria-live="polite"></span></div><canvas tabindex="0" role="img" aria-label="Waveform"></canvas><input type="range" min="0" max="1000" value="0" aria-label="Move along the time axis"><i hidden style="color:var(--price)"></i><i hidden style="color:var(--soft)"></i>';
    this.cv = box.querySelector('canvas'); this.sl = box.querySelector('input'); this.tx = box.querySelector('.wv'); this.cur = null;
    box.querySelector('.wbar').addEventListener('click', e => { const z = e.target.dataset.z; if (!z || !this.w) return; if (z === 'd') this.next(); else { const c = this.cur ?? this.t0 + this.span / 2; this.span = Math.min(this.w.end || 1, Math.max(this.min, this.span * (z === 'in' ? .5 : 2))); this.t0 = c - this.span / 2; } this.clamp(); this.draw(); });
    this.sl.addEventListener('input', () => { if (!this.w) return; this.t0 = this.sl.value / 1000 * Math.max(0, this.w.end - this.span); this.draw(); });
    const pick = e => { if (!this.w) return; const r = this.cv.getBoundingClientRect(); const x = e.clientX - r.left; if (x < this.nx) return; this.cur = this.t0 + (x - this.nx) / (r.width - this.nx) * this.span; this.draw(); };
    this.cv.addEventListener('pointerdown', pick); this.cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) pick(e); });
    this.cv.addEventListener('keydown', e => { if (!this.w || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); this.t0 += (e.key === 'ArrowRight' ? .15 : -.15) * this.span; this.clamp(); this.draw(); });
    new ResizeObserver(() => this.draw()).observe(box); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => this.draw()); }
  set(w, good, title) { this.w = w; this.good = good; this.title = title; this.d = good ? diffs(good, w) : []; const s = w.vars.flatMap(v => v.c.map(c => c[0])).filter(t => t > 0).sort((a, b) => a - b); const step = s.length > 1 ? Math.max(1, (w.end || 1) / Math.max(1, new Set(s).size)) : w.end || 1; this.min = step * 4; this.span = Math.min(w.end || 1, step * 36); this.t0 = 0; this.cur = null; this.box.querySelector('[data-z=d]').hidden = !this.d.some(x => x && x.length); if (this.d.some(x => x && x.length)) this.next(true); this.clamp(); this.draw(); }
  next(first) { const a = this.d.flat().map(s => s[0]).sort((x, y) => x - y); const c = first ? -1 : this.cur ?? this.t0; const t = a.find(x => x > c + this.min * .02) ?? a[0]; if (t == null) return; this.cur = t; this.t0 = t - this.span * .35; }
  clamp() { this.t0 = Math.max(0, Math.min(this.t0, Math.max(0, this.w.end - this.span))); this.sl.value = this.w.end > this.span ? this.t0 / (this.w.end - this.span) * 1000 : 0; this.sl.disabled = this.w.end <= this.span; }
  draw() {
    if (!this.w || !this.box.offsetWidth) return; const vs = this.w.vars, W = this.box.clientWidth, H = vs.length * 30 + 26, k = devicePixelRatio || 1, cv = this.cv, g = cv.getContext('2d'); cv.width = W * k; cv.height = H * k; cv.style.height = H + 'px'; g.setTransform(k, 0, 0, k, 0, 0);
    const st = getComputedStyle(this.box), ink = st.color, [bad, soft] = [...this.box.querySelectorAll('i')].map(e => getComputedStyle(e).color); const nx = this.nx = Math.min(128, W * .3), X = t => nx + (t - this.t0) / this.span * (W - nx), t1 = this.t0 + this.span; g.font = '14px ui-monospace,Consolas,Menlo,monospace'; g.textBaseline = 'middle';
    vs.forEach((v, i) => { const y = i * 30 + 4, h = 21;
      for (const [a, b] of this.d[i] || []) { if (b < this.t0 || a > t1) continue; g.fillStyle = 'rgba(209,37,28,.24)'; const x = Math.max(nx, X(a)); g.fillRect(x, y - 2, Math.max(2, Math.min(W, X(b)) - x), h + 4); }
      g.fillStyle = (this.d[i] || []).length ? bad : ink; g.fillText(v.n.length > 15 ? v.n.slice(0, 14) + '…' : v.n, 0, y + h / 2, nx - 8);
      g.save(); g.beginPath(); g.rect(nx, 0, W - nx, H); g.clip(); g.strokeStyle = ink; g.lineWidth = 1.5; g.beginPath(); let n = 0;
      let s = 0; while (s + 1 < v.c.length && v.c[s + 1][0] <= this.t0) s++;
      for (let j = s; j < v.c.length && n < 4000; j++, n++) { const [t, val] = v.c[j]; if (t > t1) break; const e = j + 1 < v.c.length ? v.c[j + 1][0] : this.w.end, x0 = X(t), x1 = X(Math.min(e, t1 + this.span)); if (e === t) continue;
        if (v.w === 1) { const yy = val === '1' ? y : val === '0' ? y + h : y + h / 2, pv = j ? v.c[j - 1][1] : null, py = pv === '1' ? y : pv === '0' ? y + h : y + h / 2; if (j) { g.moveTo(x0, py); g.lineTo(x0, yy); } else g.moveTo(x0, yy); g.lineTo(x1, yy); }
        else { const q = Math.min(4, (x1 - x0) / 2); g.moveTo(x0, y + h / 2); g.lineTo(x0 + q, y); g.lineTo(x1 - q, y); g.lineTo(x1, y + h / 2); g.lineTo(x1 - q, y + h); g.lineTo(x0 + q, y + h); g.lineTo(x0, y + h / 2); const tt = show(v, val), a = Math.max(x0, nx), b = Math.min(x1, W); if (b - a > g.measureText(tt).width + 8) { g.fillStyle = ink; g.textAlign = 'center'; g.fillText(tt, (a + b) / 2, y + h / 2 + 1); g.textAlign = 'left'; } } }
      g.stroke(); g.restore(); });
    g.fillStyle = soft; const st2 = this.span / Math.max(2, Math.floor((W - nx) / 110)); for (let i = 0; i * st2 < this.span; i++) g.fillText(String(Math.round(this.t0 + i * st2)), nx + i * st2 / this.span * (W - nx) + 2, H - 10);
    if (this.cur != null && this.cur >= this.t0 && this.cur <= t1) { g.strokeStyle = '#3f7bff'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(this.cur), 0); g.lineTo(X(this.cur), H - 20); g.stroke(); const df = this.good ? vs.map((v, i) => [v, this.good.vars[i]]).filter(([v, u]) => u && at(v, this.cur) !== at(u, this.cur)) : []; this.tx.textContent = `Time ${Math.round(this.cur)}. ` + (df.length ? df.slice(0, 3).map(([v, u]) => `${v.n}: ${show(v, at(v, this.cur))}, should be ${show(u, at(u, this.cur))}`).join('. ') : this.good ? 'No difference here.' : ''); } else this.tx.textContent = this.title || '';
  }
}
