/* Perspective view of the flat X-Y plane. The maths stays 2D; only the camera is 3D. */
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function niceStep(raw) { const p = 10 ** Math.floor(Math.log10(raw)), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
class Graph {
  constructor(canvas, interactive) {
    this.c = canvas; this.g = canvas.getContext('2d');
    this.v = {cx:0, cy:0, hx:10, hy:10, equal:true, yaw: interactive ? -0.22 : 0, pitch: interactive ? 0.42 : 0};
    this.scene = null; this.labels = true; this.rotate = false; this.hover = null;
    new ResizeObserver(() => this.draw()).observe(canvas);
    if (interactive) this.bind();
  }
  fit(x0, x1, y0, y1) {
    const v = this.v; v.cx = (x0+x1)/2; v.cy = (y0+y1)/2; v.hx = (x1-x0)/2; v.hy = (y1-y0)/2;
    const W = this.c.clientWidth || 600, H = this.c.clientHeight || 400, ratio = (v.hy/H) / (v.hx/W);
    v.equal = ratio > 0.4 && ratio < 2.5; this.base = v.hx; this.draw();
  }
  scales() { let sx = this.W/(2*this.v.hx), sy = this.H/(2*this.v.hy); if (this.v.equal) sx = sy = Math.min(sx, sy); return [sx, sy]; }
  P(x, y) {
    const v = this.v, u = (x-v.cx)*this.sx, w = (y-v.cy)*this.sy, f = 2.6*Math.max(this.W, this.H);
    const x1 = u*Math.cos(v.yaw), z1 = u*Math.sin(v.yaw);
    const y2 = w*Math.cos(v.pitch) - z1*Math.sin(v.pitch), z2 = w*Math.sin(v.pitch) + z1*Math.cos(v.pitch);
    const k = f / (f + z2);
    return [this.W/2 + x1*k, this.H/2 - y2*k];
  }
  line(a, b, color, width = 1, dash = []) {
    const g = this.g; g.beginPath(); g.setLineDash(dash); g.strokeStyle = color; g.lineWidth = width;
    g.moveTo(...this.P(...a)); g.lineTo(...this.P(...b)); g.stroke(); g.setLineDash([]);
  }
  text(s, x, y, color, dx = 0, dy = 0, align = 'center', font = '11px IBM Plex Mono, monospace') {
    const g = this.g, p = this.P(x, y); g.font = font; g.textAlign = align; g.textBaseline = 'middle';
    const w = g.measureText(s).width, left = align === 'left' ? 0 : align === 'right' ? w : w/2;
    const px = Math.max(left+2, Math.min(this.W - w + left - 2, p[0]+dx)), py = Math.max(8, Math.min(this.H-8, p[1]+dy));
    g.lineWidth = 3; g.strokeStyle = css('--plane'); g.strokeText(s, px, py); g.fillStyle = color; g.fillText(s, px, py);
  }
  draw() {
    const c = this.c, g = this.g, s = this.scene, dpr = window.devicePixelRatio || 1;
    const W = c.clientWidth, H = c.clientHeight; if (!W || !H || !s) return;
    if (c.width !== Math.round(W*dpr) || c.height !== Math.round(H*dpr)) { c.width = Math.round(W*dpr); c.height = Math.round(H*dpr); }
    g.setTransform(dpr,0,0,dpr,0,0); this.W = W; this.H = H; [this.sx, this.sy] = this.scales();
    const v = this.v, tilted = v.yaw || v.pitch;
    const rx = tilted ? 0.68*Math.max(W,H)/this.sx : W/2/this.sx, ry = tilted ? 0.68*Math.max(W,H)/this.sy : H/2/this.sy;
    const x0 = v.cx-rx, x1 = v.cx+rx, y0 = v.cy-ry, y1 = v.cy+ry;
    g.fillStyle = css('--bg'); g.fillRect(0,0,W,H);
    g.beginPath(); [[x0,y0],[x1,y0],[x1,y1],[x0,y1]].forEach((p,i) => g[i?'lineTo':'moveTo'](...this.P(...p))); g.closePath(); g.fillStyle = css('--plane'); g.fill();
    const stx = niceStep(46/this.sx), sty = niceStep(38/this.sy), grid = css('--grid'), axis = css('--axis'), mute = css('--mute');
    const ticks = (a,b,st) => { const r = []; for (let i = Math.ceil(a/st); i*st <= b && r.length < 200; i++) r.push(+(i*st).toPrecision(12)); return r; };
    ticks(x0,x1,stx).forEach(x => this.line([x,y0],[x,y1],grid));
    ticks(y0,y1,sty).forEach(y => this.line([x0,y],[x1,y],grid));
    if (s.shade) {
      const n = 240, dx = (x1-x0)/n;
      for (let i = 0; i < n; i++) {
        const a = x0+i*dx, b = a+dx, fa = s.shade(a), fb = s.shade(b); if (a < 0) continue;
        g.beginPath(); [[a,0],[a,fa],[b,fb],[b,0]].forEach((p,j) => g[j?'lineTo':'moveTo'](...this.P(p[0], Math.max(y0, Math.min(y1, p[1])))));
        g.fillStyle = css(fa+fb >= 0 ? '--good' : '--bad'); g.globalAlpha = 0.2; g.fill(); g.globalAlpha = 1;
      }
    }
    this.line([x0,0],[x1,0],axis,1.8); this.line([0,y0],[0,y1],axis,1.8);
    const ax = Math.max(v.cx - W/2/this.sx*0.9, Math.min(v.cx + W/2/this.sx*0.9, 0)), ay = Math.max(v.cy - H/2/this.sy*0.88, Math.min(v.cy + H/2/this.sy*0.88, 0));
    const on = (x,y) => { const p = this.P(x,y); return p[0] > 12 && p[0] < W-12 && p[1] > 8 && p[1] < H-8; };
    if (this.labels) {
      ticks(x0,x1,stx).forEach(x => x && on(x,ay) && this.text(M.near(x,6), x, ay, mute, 0, 11));
      ticks(y0,y1,sty).forEach(y => y && on(ax,y) && this.text(M.near(y,6), ax, y, mute, -6, 0, 'right'));
      if (on(0,0)) this.text('Origin (0,0)', 0, 0, axis, -6, 22, 'right');
    }
    const [xn, yn] = s.axisNames || ['X-axis', 'Y-axis'];
    const bold = '600 12px Space Grotesk, sans-serif';
    this.text(xn, v.cx + W/2/this.sx*0.97, s.nameY ? v.cy + s.nameY*H/2/this.sy*0.93 : ay, axis, -4, s.nameY ? 0 : -12, 'right', bold);
    this.text(yn, ax, v.cy + H/2/this.sy*0.95, axis, 8, 0, 'left', bold);
    if (s.quadrants && this.labels) [['I',1,1],['II',-1,1],['III',-1,-1],['IV',1,-1]].forEach(([q,a,b]) => {
      const x = v.cx + a*W/2/this.sx*0.68, y = v.cy + b*H/2/this.sy*0.7;
      if (Math.sign(x) === a && Math.sign(y) === b && Math.abs(y)*this.sy > 36 && Math.abs(x)*this.sx > 50) this.text('Quadrant '+q, x, y, mute, 0, 0, 'center', bold);
    });
    (s.guides || []).forEach(q => { this.line([q.x,y0],[q.x,y1],css(q.color),1.4,[5,5]); if (this.labels) this.text(q.label, q.x, v.cy + H/2/this.sy*0.82, css(q.color), 6, 0, 'left'); });
    s.curves.forEach(cv => {
      const color = css(cv.color);
      if (cv.vertical !== undefined) return this.line([cv.vertical,y0],[cv.vertical,y1],color,3,cv.dash);
      const lo = cv.from ?? x0, hi = cv.to ?? x1, a = Math.max(x0,lo), b = Math.min(x1,hi), n = 600;
      g.beginPath(); g.strokeStyle = color; g.lineWidth = cv.width || 3; g.setLineDash(cv.dash || []); g.lineJoin = 'round';
      let pen = false;
      for (let i = 0; i < n && b > a; i++) {
        let p = a+(b-a)*i/n, q = a+(b-a)*(i+1)/n, fp = cv.f(p), fq = cv.f(q), t0 = 0, t1 = 1;
        const d = fq-fp;
        if (d === 0) { if (fp < y0 || fp > y1) t1 = -1; }
        else { const u = (y0-fp)/d, w = (y1-fp)/d; t0 = Math.max(0, Math.min(u,w)); t1 = Math.min(1, Math.max(u,w)); }
        if (t0 > t1) { pen = false; continue; }
        const s0 = this.P(p+(q-p)*t0, fp+d*t0), s1 = this.P(p+(q-p)*t1, fp+d*t1);
        if (!pen || t0 > 0) g.moveTo(...s0);
        g.lineTo(...s1); pen = t1 === 1;
      }
      g.stroke(); g.setLineDash([]);
    });
    const placed = [];
    (s.points || []).forEach(p => {
      const q = this.P(p.x, p.y); g.beginPath(); g.arc(q[0], q[1], p.big ? 7 : 4.5, 0, 7); g.fillStyle = css(p.color || '--pt'); g.fill(); g.lineWidth = 1.5; g.strokeStyle = css('--plane'); g.stroke();
      if (this.labels && p.label !== false && !placed.some(o => Math.abs(o[0]-q[0]) < 60 && Math.abs(o[1]-q[1]) < 14)) {
        placed.push(q); this.text(p.label || `(${M.fmt(p.x)}, ${M.fmt(p.y)})`, p.x, p.y, css('--ink'), 9, -11, 'left');
      }
    });
    if (this.hover) { const h = this.hover, q = this.P(h.x,h.y); g.beginPath(); g.arc(q[0],q[1],6,0,7); g.strokeStyle = css('--ink'); g.lineWidth = 2; g.stroke(); this.text(`(≈${M.near(h.x,2)}, ${M.near(h.y,2)})`, h.x, h.y, css('--ink'), 0, -18); }
    this.onView?.();
  }
  zoom(k) { const v = this.v; if ((k < 1 && v.hx < 0.05) || (k > 1 && v.hx > 1e5)) return; v.hx *= k; v.hy *= k; this.draw(); }
  pan(dx, dy) { this.v.cx -= dx/this.sx; this.v.cy += dy/this.sy; this.draw(); }
  turn(dx, dy) { const v = this.v, cl = a => Math.max(-0.85, Math.min(0.85, a)); v.yaw = cl(v.yaw + dx*0.006); v.pitch = cl(v.pitch + dy*0.006); this.draw(); }
  bind() {
    const c = this.c, ptr = new Map(); let pinch = 0;
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX,e.clientY]); });
    const up = e => { ptr.delete(e.pointerId); pinch = 0; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('pointermove', e => {
      const old = ptr.get(e.pointerId);
      if (!old) {
        const r = c.getBoundingClientRect(), mx = e.clientX-r.left, my = e.clientY-r.top; let best = null, bd = 18;
        const cv = this.scene?.curves.find(k => k.main && k.f);
        if (cv) for (let i = 0; i <= 1200; i++) { const x = this.v.cx + (i/600-1)*this.v.hx*2.5, y = cv.f(x), p = this.P(x,y), d = Math.hypot(p[0]-mx,p[1]-my); if (d < bd) { bd = d; best = {x,y}; } }
        this.hover = best; return this.draw();
      }
      ptr.set(e.pointerId, [e.clientX,e.clientY]); this.hover = null;
      if (ptr.size === 2) { const [a,b] = [...ptr.values()], d = Math.hypot(a[0]-b[0],a[1]-b[1]); if (pinch && d) this.zoom(pinch/d); pinch = d; return; }
      const dx = e.clientX-old[0], dy = e.clientY-old[1];
      (this.rotate || e.shiftKey || e.buttons === 2) ? this.turn(dx,dy) : this.pan(dx,dy);
    });
    c.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(e.deltaY*0.0012)); }, {passive:false});
    c.addEventListener('keydown', e => {
      const k = {ArrowLeft:() => this.pan(30,0), ArrowRight:() => this.pan(-30,0), ArrowUp:() => this.pan(0,30), ArrowDown:() => this.pan(0,-30), '+':() => this.zoom(0.83), '=':() => this.zoom(0.83), '-':() => this.zoom(1.2)}[e.key];
      if (k) { e.preventDefault(); k(); }
    });
  }
}
