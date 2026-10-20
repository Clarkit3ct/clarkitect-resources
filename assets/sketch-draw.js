/* META: project=claude-system | date=2026-09-26 | status=active | type=component | session=S153
   sketch-draw.js · a pen sketch that draws itself. No libraries, ~8 KB.

   How it works, in one breath: the page never redraws Roger's line. trace.py lifted the
   real ink off the paper and worked out the path a pen took through it. Here a mask
   travels those paths, stroke by stroke, and uncovers the real ink underneath.

   <sketch-draw src="pond-sauna.json" ink="pond-sauna-ink.png"></sketch-draw>
     or, inline:  el.setData(jsonObject, inkUrlOrDataUri)

   mode      play (default) draws once when it scrolls into view
             scroll   follows the scroll through its [data-scroll-track] ancestor (or itself)
             hover    draws on pointer / focus, un-draws on leave
             manual   nothing automatic; call play(), renderAt(ms), reset(), pause(), resume()
   color     ink colour (default #2B2622, Sable ink)
   speed     1 = as traced
   ghost     0..1 · the finished drawing shows faintly underneath (pencil under ink)
   settle    ms · the last touch that fills in the 2-3% of ink no pen path reaches (default 600)
   label     accessible name (falls back to the data's title)

   <sketch-reel hold="2600"> + <sketch-draw> children: draws each in turn, holds, fades, next.
   Reduced motion: every sketch shows finished, the reel steps slowly with no drawing.     */
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  class SketchDraw extends HTMLElement {
    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = '<style>:host{display:block;line-height:0}canvas{display:block;width:100%;height:auto}</style><canvas part="canvas"></canvas>';
      this.canvas = root.querySelector('canvas');
      this._t = -1; this._raf = 0; this._paused = false; this._ready = null;
    }
    get mode() { return this.getAttribute('mode') || 'play'; }
    get color() { return this.getAttribute('color') || '#2B2622'; }
    get ghost() { return +(this.getAttribute('ghost') || 0); }
    get settle() { return this.hasAttribute('settle') ? +this.getAttribute('settle') : 600; }
    get duration() { return this.data ? this.data.duration : 0; }

    setData(data, ink) {
      this._data = data; this._inkSrc = ink; this._ready = null;
      if (this._wake) { const w = this._wake; this._wake = null; w(); }
      if (this.isConnected) this._boot();
    }

    connectedCallback() { this._boot(); }
    disconnectedCallback() { cancelAnimationFrame(this._raf); this._io && this._io.disconnect(); this._ro && this._ro.disconnect(); this._off && this._off(); }

    _boot() {
      if (this._booted || (!this._data && !this.getAttribute('src'))) return;
      this._booted = true;
      this.load().then(() => {
        const m = this.mode;
        if (RM.matches && m !== 'manual') return this._finish();
        if (m === 'play') {
          this._io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { this._io.disconnect(); this.play(); } }, { threshold: 0.3 });
          this._io.observe(this);
        } else if (m === 'scroll') this._bindScroll();
        else if (m === 'hover') this._bindHover();
      });
    }

    load() {
      if (this._ready) return this._ready;
      if (!this._data && !this.getAttribute('src')) // data arrives later via setData()
        return this._waiting || (this._waiting = new Promise(r => { this._wake = r; }).then(() => { this._waiting = null; return this.load(); }));
      this._ready = (async () => {
        const data = this._data || await (await fetch(this.getAttribute('src'))).json();
        const img = new Image();
        img.src = this._inkSrc || this.getAttribute('ink');
        await img.decode();
        this.data = data; this.img = img;
        this.setAttribute('role', 'img');
        this.setAttribute('aria-label', this.getAttribute('label') || data.title || 'Sketch');
        this._build();
        this._ro = new ResizeObserver(() => { const k = this._fitK(); if (Math.abs(k - this.k) / this.k > 0.25) { const t = this._clock || 0; this._build(); this.renderAt(t); } });
        this._ro.observe(this);
      })();
      return this._ready;
    }

    _fitK() {
      const d = this.data, css = this.getBoundingClientRect().width || d.w;
      return clamp(css * Math.min(2, devicePixelRatio || 1) / d.w, 0.35, 1);
    }

    _build() {
      const d = this.data, k = this.k = this._fitK();
      const W = Math.round(d.w * k), H = Math.round(d.h * k);
      this.canvas.width = W; this.canvas.height = H;
      this.ctx = this.canvas.getContext('2d');
      // the lifted ink, recoloured to the page's ink
      this.ink = canvas(W, H);
      const ic = this.ink.getContext('2d');
      ic.drawImage(this.img, 0, 0, W, H);
      ic.globalCompositeOperation = 'source-in'; ic.fillStyle = this.color; ic.fillRect(0, 0, W, H);
      this.mask = canvas(W, H); this.comp = canvas(W, H); this.miss = null;
      this.mctx = this.mask.getContext('2d');
      this.mctx.lineCap = 'round'; this.mctx.lineJoin = 'round'; this.mctx.strokeStyle = '#000';
      // strokes, pre-scaled to this canvas
      this.S = d.strokes.map(r => {
        const pts = new Float32Array(r.length - 3);
        for (let i = 3; i < r.length; i++) pts[i - 3] = r[i] * k;
        const n = pts.length / 2, cum = new Float32Array(n);
        for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(pts[2 * i] - pts[2 * i - 2], pts[2 * i + 1] - pts[2 * i - 1]);
        return { t0: r[0], t1: r[1], w: r[2] * k, pts, cum, L: cum[n - 1], drawn: 0, seg: 0 };
      });
      this._reset();
    }

    _reset() {
      this.mctx.clearRect(0, 0, this.mask.width, this.mask.height);
      for (const s of this.S) { s.drawn = 0; s.seg = 0; }
      this._next = 0; this._active = []; this._t = -1; this.miss = null;
    }

    _at(s, i, len) {
      const { pts, cum } = s;
      if (i >= cum.length - 1) return [pts[2 * i], pts[2 * i + 1]];
      const f = (len - cum[i]) / ((cum[i + 1] - cum[i]) || 1);
      return [pts[2 * i] + (pts[2 * i + 2] - pts[2 * i]) * f, pts[2 * i + 1] + (pts[2 * i + 3] - pts[2 * i + 1]) * f];
    }

    _advance(s, to) {
      if (to <= s.drawn) return;
      const { pts, cum } = s, mc = this.mctx, last = cum.length - 1;
      let i = s.seg;
      while (i < last && cum[i + 1] < s.drawn) i++;
      mc.lineWidth = s.w;
      mc.beginPath();
      const a = this._at(s, i, s.drawn); mc.moveTo(a[0], a[1]);
      let j = i;
      while (j < last && cum[j + 1] <= to) { j++; mc.lineTo(pts[2 * j], pts[2 * j + 1]); }
      if (j < last) { const b = this._at(s, j, to); mc.lineTo(b[0], b[1]); }
      if (s.drawn === 0 && to >= s.L && s.L < 1) mc.lineTo(a[0] + 0.01, a[1]);
      mc.stroke();
      s.drawn = to; s.seg = j;
    }

    _seek(t) {
      if (t < this._t) this._reset();
      const S = this.S;
      while (this._next < S.length && S[this._next].t0 <= t) this._active.push(this._next++);
      const keep = [];
      for (const idx of this._active) {
        const s = S[idx], f = s.t1 > s.t0 ? clamp((t - s.t0) / (s.t1 - s.t0), 0, 1) : 1;
        this._advance(s, f * s.L);
        if (f < 1) keep.push(idx);
      }
      this._active = keep; this._t = t;
    }

    _paint(settle) {
      const { ctx } = this, W = this.canvas.width, H = this.canvas.height, cc = this.comp.getContext('2d');
      ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H);
      if (this.ghost > 0) { ctx.globalAlpha = this.ghost; ctx.drawImage(this.ink, 0, 0); ctx.globalAlpha = 1; }
      cc.globalCompositeOperation = 'copy'; cc.drawImage(this.mask, 0, 0);
      cc.globalCompositeOperation = 'source-in'; cc.drawImage(this.ink, 0, 0);
      ctx.drawImage(this.comp, 0, 0);
      if (settle > 0) {
        if (!this.miss) { // the ink no pen path reached, computed once at the end
          this.miss = canvas(W, H); const x = this.miss.getContext('2d');
          x.drawImage(this.ink, 0, 0); x.globalCompositeOperation = 'destination-out'; x.drawImage(this.mask, 0, 0);
        }
        ctx.globalAlpha = settle; ctx.drawImage(this.miss, 0, 0); ctx.globalAlpha = 1;
      }
    }

    /** draw the sketch as it stands at `ms` into the drawing (scrubbable both ways) */
    renderAt(ms) {
      if (!this.S) return;
      const D = this.duration, t = clamp(ms, 0, D + this.settle);
      this._clock = t;
      this._seek(Math.min(t, D));
      this._paint(this.settle > 0 ? clamp((t - D) / this.settle, 0, 1) : (t >= D ? 1 : 0));
    }

    reset() { if (this.S) { this.stop(); this._reset(); this._paint(0); } }
    /** stop the clock where it is (the drawing stays as it stands) */
    stop() { cancelAnimationFrame(this._raf); if (this._cancel) { const c = this._cancel; this._cancel = null; c(); } }
    pause() { this._paused = true; }
    resume() { this._paused = false; }

    _finish() {
      this.load().then(() => { this._seek(this.duration); this._paint(1); this._clock = this.duration + this.settle; });
    }

    /** run the clock from `from` to `to` (ms of drawing) at `rate` */
    _run(from, to, rate = 1) {
      cancelAnimationFrame(this._raf);
      if (this._cancel) this._cancel();
      return new Promise(res => {
        this._cancel = res;
        let t = from, last = null;
        const dir = Math.sign(to - from) || 1;
        const tick = now => {
          if (last !== null && !this._paused) t += (now - last) * rate * dir;
          last = now;
          const done = dir > 0 ? t >= to : t <= to;
          this.renderAt(done ? to : t);
          if (done) { this._cancel = null; this.dispatchEvent(new CustomEvent('sketch:done', { bubbles: true })); res(); }
          else this._raf = requestAnimationFrame(tick);
        };
        this._raf = requestAnimationFrame(tick);
      });
    }

    /** draw from a blank page to the finished sketch */
    play() {
      return this.load().then(() => {
        if (RM.matches) { this._finish(); return; }
        this._reset(); this._paint(0);
        const speed = +(this.getAttribute('speed') || 1);
        return this._run(0, this.duration + this.settle, speed);
      });
    }

    _bindHover() {
      const on = () => this._run(this._clock || 0, this.duration + this.settle, +(this.getAttribute('speed') || 1));
      const off = () => this._run(this._clock || 0, 0, 3);
      const host = this.closest('[data-hover-host]') || this;
      host.addEventListener('pointerenter', on); host.addEventListener('pointerleave', off);
      host.addEventListener('focusin', on); host.addEventListener('focusout', off);
      this._paint(0);
    }

    _bindScroll() {
      const track = this.closest('[data-scroll-track]') || this;
      const sticky = track.getAttribute('data-scroll-track') === 'sticky';
      let queued = false;
      const update = () => {
        queued = false;
        const r = track.getBoundingClientRect(), vh = innerHeight;
        const p = sticky ? clamp(-r.top / Math.max(1, r.height - vh), 0, 1)
                         : clamp((vh * 0.9 - r.top) / (r.height + vh * 0.4), 0, 1);
        const range = +(this.getAttribute('scroll-end') || 1);  // finish the drawing by this fraction of the track
        this.renderAt(clamp(p / range, 0, 1) * (this.duration + this.settle));
      };
      const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
      addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);
      this._off = () => { removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); };
      update();
    }
  }

  const REEL_CSS = `sketch-reel [data-reel-stage]{position:relative}
    sketch-reel sketch-draw{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);opacity:0;transition:opacity .9s ease;pointer-events:none}
    sketch-reel sketch-draw.on{opacity:1}`;

  class SketchReel extends HTMLElement {
    connectedCallback() {
      if (this._on) return; this._on = true;
      if (!document.getElementById('sketch-reel-css')) {
        const st = document.createElement('style'); st.id = 'sketch-reel-css'; st.textContent = REEL_CSS; document.head.prepend(st);
      }
      this.items = [...this.querySelectorAll('sketch-draw')];
      this.items.forEach(el => el.setAttribute('mode', 'manual'));
      this.stage = this.querySelector('[data-reel-stage]') || this;
      const fit = () => {
        const r = this.stage.getBoundingClientRect(), pw = r.width * 0.9, ph = r.height * 0.86;
        for (const el of this.items) {
          const d = el.data || el._data; if (!d) continue;
          let w = pw, h = w * d.h / d.w; if (h > ph) { h = ph; w = h * d.w / d.h; }
          el.style.width = Math.round(w) + 'px';
        }
      };
      Promise.all(this.items.map(el => el.load())).then(fit);
      new ResizeObserver(fit).observe(this.stage);
      this.hold = +(this.getAttribute('hold') || 2600);
      this.i = -1; this.token = 0; this.paused = false; this.visible = false;
      this.cap = this.querySelector('[data-reel-caption]');
      this.marks = this.querySelector('[data-reel-marks]');
      if (this.marks) {
        this.marks.innerHTML = this.items.map((el, k) => `<button type="button" aria-label="Show ${el.getAttribute('label') || 'sketch ' + (k + 1)}"></button>`).join('');
        [...this.marks.children].forEach((b, k) => b.addEventListener('click', () => this.show(k)));
      }
      const pb = this.querySelector('[data-reel-pause]');
      if (pb) pb.addEventListener('click', () => {
        this.paused = !this.paused; pb.setAttribute('aria-pressed', this.paused);
        pb.textContent = this.paused ? 'Play' : 'Pause';
        const cur = this.items[this.i]; if (cur) this.paused ? cur.pause() : cur.resume();
      });
      new IntersectionObserver(es => {
        this.visible = es.some(e => e.isIntersecting);
        if (this.visible && this.i < 0) this.show(0);
      }, { threshold: 0.35 }).observe(this);
    }
    _wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    async show(k) {
      const token = ++this.token;
      const prev = this.items[this.i];
      if (prev && prev !== this.items[k]) prev.stop();
      this.i = k;
      const cur = this.items[k];
      this.items.forEach((el, j) => el.classList.toggle('on', j === k));
      if (this.marks) [...this.marks.children].forEach((b, j) => b.setAttribute('aria-current', j === k));
      if (this.cap) {
        const d = cur.data || {};
        await cur.load();
        this.cap.innerHTML = `<b>${cur.getAttribute('label') || cur.data.title}</b><span>${cur.getAttribute('caption') || cur.data.caption || ''}</span><i>${String(k + 1).padStart(2, '0')} / ${String(this.items.length).padStart(2, '0')}</i>`;
      }
      if (RM.matches) { await cur.load(); cur._finish(); await this._wait(this.hold * 2); }
      else { await cur.play(); if (token !== this.token) return; await this._wait(this.hold); }
      while ((this.paused || !this.visible) && token === this.token) await this._wait(300);
      if (token !== this.token) return;
      this.show((k + 1) % this.items.length);
    }
  }

  if (!customElements.get('sketch-draw')) customElements.define('sketch-draw', SketchDraw);
  if (!customElements.get('sketch-reel')) customElements.define('sketch-reel', SketchReel);
})();
