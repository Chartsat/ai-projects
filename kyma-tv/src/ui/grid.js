// Εικονική λίστα/πλέγμα: στην οθόνη υπάρχουν μόνο όσα φαίνονται, όσες χιλιάδες κι αν είναι.
import { clamp, wake } from '../util.js';
export class VGrid {
  constructor(o) {
    this.o = { cols: 1, gapX: 0, gapY: 0, pad: 0, over: 1, mid: false, ...o };
    this.n = 0; this.i = 0; this.top = 0; this.active = false; this.nodes = new Map();
    this.el = document.createElement('div'); this.el.className = 'vg ' + (o.cls || ''); this.el.style.height = o.height + 'px'; if (o.width) this.el.style.width = o.width + 'px';
    this.in = document.createElement('div'); this.in.className = 'vg-in'; this.el.appendChild(this.in);
    this.bar = document.createElement('div'); this.bar.className = 'vg-bar'; this.el.appendChild(this.bar);
    this.el.addEventListener('click', (e) => { const t = e.target.closest('[data-i]'); if (!t) return; const i = +t.dataset.i; if (this.o.onClaim) this.o.onClaim(); this.focus(i); if (this.o.onPick) this.o.onPick(i); });
    this.el.addEventListener('wheel', (e) => { this.move(e.deltaY > 0 ? 'down' : 'up'); }, { passive: true });
  }
  get rowH() { return this.o.itemH + this.o.gapY; } get rows() { return Math.ceil(this.n / this.o.cols); }
  set(n, i) { this.n = n; this.nodes.forEach((x) => x.remove()); this.nodes.clear(); this.i = clamp(i === undefined ? this.i : i, 0, Math.max(0, n - 1)); this.scroll(true); }
  grow(n) { this.n = n; this.paint(); }
  refresh() { this.nodes.forEach((x, k) => { const t = this.o.render(k); if (x._h !== t) { x.innerHTML = t; x._h = t; wake(x); } this.mark(x, k); }); }
  setActive(a) { this.active = a; this.el.classList.toggle('on', a); this.nodes.forEach((x, k) => this.mark(x, k)); if (a && this.n && this.o.onFocus) this.o.onFocus(this.i); }
  mark(x, k) { x.classList.toggle('foc', this.active && k === this.i); x.classList.toggle('cur', k === this.i); if (this.o.cls2) { const c = this.o.cls2(k); x.classList.toggle('sel', c === 'sel'); x.classList.toggle('mv', c === 'mv'); } }
  focus(i) { if (!this.n) return; this.i = clamp(i, 0, this.n - 1); this.scroll(); if (this.o.onFocus) this.o.onFocus(this.i); if (this.o.onEnd && this.n - this.i <= this.o.cols * 3) this.o.onEnd(); }
  move(d) {
    const c = this.o.cols; let i = this.i;
    if (d === 'up') { if (i - c < 0) return false; i -= c; } else if (d === 'down') { const r = Math.floor(i / c); if (r >= this.rows - 1) { if (this.o.onEnd) this.o.onEnd(); return false; } i = Math.min(this.n - 1, i + c); } else if (d === 'left') { if (i % c === 0) return false; i--; } else if (d === 'right') { if (i % c === c - 1 || i >= this.n - 1) return false; i++; } else return false;
    this.focus(i); return true;
  }
  page(d) { const k = Math.max(1, Math.floor(this.o.height / this.rowH) - 1) * this.o.cols; this.focus(this.i + d * k); }
  scroll(jump) {
    const r = Math.floor(this.i / this.o.cols); const H = this.o.height; const max = Math.max(0, this.rows * this.rowH - this.o.gapY + this.o.pad * 2 - H); let t = this.top;
    const y = r * this.rowH;
    if (this.o.mid) t = y - Math.floor((H / this.rowH - 1) / 2) * this.rowH; else if (y < t) t = y; else if (y + this.o.itemH + this.o.pad * 2 > t + H) t = y + this.o.itemH + this.o.pad * 2 - H + (r < this.rows - 1 ? this.o.peek || 0 : 0);
    this.top = clamp(t, 0, max);
    if (jump) this.in.style.transition = 'none';
    this.in.style.transform = `translate3d(0,${-this.top}px,0)`;
    if (jump) { void this.in.offsetHeight; this.in.style.transition = ''; }
    const tot = this.rows * this.rowH; this.bar.style.display = tot > H + this.rowH && !this.o.nobar ? '' : 'none';
    const bh = Math.max(40, H * H / tot); this.bar.style.height = bh + 'px'; this.bar.style.transform = `translateY(${max ? (this.top / max) * (H - bh) : 0}px)`;
    this.paint();
  }
  paint() {
    const { cols, itemW, itemH, gapX, pad, over, render, height } = this.o;
    const a = Math.max(0, Math.floor(this.top / this.rowH) - over) * cols; const b = Math.min(this.n, (Math.ceil((this.top + height) / this.rowH) + over) * cols);
    this.nodes.forEach((x, k) => { if (k < a || k >= b) { x.remove(); this.nodes.delete(k); } });
    for (let k = a; k < b; k++) {
      let x = this.nodes.get(k);
      if (!x) {
        x = document.createElement('div'); x.className = 'vi'; x.dataset.i = k; const c = k % cols;
        x.style.cssText = `top:${pad + Math.floor(k / cols) * this.rowH}px;height:${itemH}px;` + (itemW ? `left:${pad + c * (itemW + gapX)}px;width:${itemW}px` : 'left:0;right:0');
        const t = render(k); x.innerHTML = t; x._h = t; this.in.appendChild(x); this.nodes.set(k, x);
      }
      this.mark(x, k);
    }
    clearTimeout(this.wT); this.wT = setTimeout(() => wake(this.in), 110);
    if (this.o.onRange) this.o.onRange(Math.min(a + over * cols, this.n), b);
  }
}
