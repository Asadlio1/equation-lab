/* Four scenarios. Scene, graph and readout all read the same polynomial at the same x. */
const SIMS = {
  taxi: {name:'Taxi fare', def:[100,200], deg:1, v:'x', y:'y', axis:['Distance (km)','Fare'], xlab:'Distance x (km)',
    story:'x is distance in kilometres and y is the total fare in money units. c is the fixed fee and m is the cost per kilometre.',
    coefs:p => [['m',p[1]||0,0,500,10,'Cost per kilometre'],['c',p[0]||0,0,500,10,'Fixed fee']], from:v => [v.c,v.m],
    check:p => p.length <= 2 && (p[0]||0) >= 0 && (p[1]||0) >= 0 ? '' : 'A fare needs y = mx + c with m and c zero or more.', end:() => 10},
  tank: {name:'Water tank', def:[20,10], deg:1, axis:['Time (min)','Water (L)'], xlab:'Time x (minutes)',
    story:'x is time in minutes and y is water in litres. c is the starting water and m is the filling rate. A negative m drains the tank.',
    coefs:p => [['m',p[1]||0,-10,30,1,'Filling rate (L per minute)'],['c',p[0]||0,0,100,5,'Initial water (L)']], from:v => [v.c,v.m],
    check:p => p.length <= 2 && (p[0]||0) >= 0 ? '' : 'Use y = mx + c with a starting amount c of zero or more.', end:p => (p[1]||0) < 0 && p[0] ? Math.min(12, -p[0]/p[1]) : 12},
  ball: {name:'Ball trajectory', def:[0,20,-5], deg:2, axis:['Time (s)','Height (m)'], xlab:'Time x (seconds)',
    story:'x is time in seconds and y is height in metres: y = −5x² + vx + h. The −5x² term is the effect of gravity: half of 9.8 m/s² is 4.9, rounded here to 5. Air resistance is ignored. v is the launch speed and h the launch height.',
    coefs:p => [['a',p[2]||0,-10,-1,0.5,'Gravity term'],['v',p[1]||0,0,40,1,'Launch speed (m/s)'],['h',p[0]||0,0,30,1,'Launch height (m)']], from:v => [v.h,v.v,v.a],
    check:p => p.length === 3 && p[2] < 0 && (p[0]||0) >= 0 && M.quad(p[2],p[1]||0,p[0]||0).roots.some(r => r > 0) ? '' : 'A thrown ball needs a < 0, a launch height of zero or more, and must spend some time in the air.',
    end:p => Math.max(...M.quad(p[2],p[1]||0,p[0]||0).roots)},
  profit: {name:'Business profit', def:[-16,10,-1], deg:2, axis:['Units (hundreds)','Profit (thousands)'], xlab:'Units sold x (hundreds)',
    story:'x is units sold, in hundreds. y is profit P(x), in thousands of money units. So x = 5 means 500 units, and y = 9 means a profit of 9,000.',
    coefs:p => [['a',p[2]||0,-3,-0.25,0.25,'Curve of the profit'],['b',p[1]||0,0,20,0.5,'b'],['c',p[0]||0,-40,0,1,'c: profit at zero sales']], from:v => [v.c,v.b,v.a],
    check:p => p.length === 3 && p[2] < 0 && -(p[1]||0)/(2*p[2]) > 0 ? '' : 'Use a quadratic with a < 0 whose best profit is at a positive number of units.',
    end:p => { const q = M.quad(p[2],p[1]||0,p[0]||0); return Math.max(2*M.toNumber(q.h), ...q.roots.map(r => r*1.2), 1); }}
};
const S = {key:'taxi', p:{}, t:0, playing:false, last:0};
for (const k in SIMS) S.p[k] = SIMS[k].def.map(v => M.Q(v));
/* decimal copy of the current coefficients, for checks and drawing */
const nums = () => M.numbers(S.p[S.key]);
const sg = new Graph($('simGraph'), false);
const simText = () => 'y = ' + build(S.p[S.key]);
function simSelect(key) {
  S.key = key; S.t = 0; S.playing = false; $('play').textContent = 'Play';
  $('simTabs').innerHTML = Object.entries(SIMS).map(([k,s]) => `<button data-k="${k}" aria-pressed="${k===key}">${s.name}</button>`).join('');
  $('simStory').textContent = SIMS[key].story; $('simErr').textContent = ''; $('scrubLabel').textContent = SIMS[key].xlab;
  simControls(); $('simEq').value = simText(); simSetup();
}
function simControls() {
  sliders($('simCoefs'), 's_', SIMS[S.key].coefs(nums()).map(d => [d[0], S.p[S.key][{m:1, c:0, a:2, b:1, v:1, h:0}[d[0]]] || M.Q(0), ...d.slice(2)]), v => {
    const p = SIMS[S.key].from(v); while (p.length > 1 && !p[p.length-1].n) p.pop();
    const err = SIMS[S.key].check(M.numbers(p)); $('simErr').textContent = err; if (err) return;
    S.p[S.key] = p; $('simEq').value = simText(); simSetup();
  });
}
function simSetup() {
  const s = SIMS[S.key], p = nums(), exact = S.p[S.key], end = s.end(p), fn = x => M.evalP(p,x);
  const ys = [0, fn(0), fn(end)]; if (s.deg === 2) { const h = -(p[1]||0)/(2*p[2]); if (h >= 0 && h <= end) ys.push(fn(h)); }
  let y0 = Math.min(...ys), y1 = Math.max(...ys, 1);
  if (S.key === 'profit') y0 = Math.max(y0, -1.5*y1);
  S.end = end; S.y0 = y0; S.y1 = y1;
  requestAnimationFrame(() => { sg.fit(-end*0.16, end*1.12, y0 - (y1-y0)*0.15, y1 + (y1-y0)*0.18); sg.v.equal = false; simFrame(); });
  const [c = M.Q(0), b = M.Q(0), a = M.Q(0)] = exact;
  $('simCurrent').textContent = (S.key === 'profit' ? 'P(x) = ' : 'y = ') + M.polyText(exact);
  let rows;
  if (S.key === 'taxi') rows = [['Starting Point',`fee ${M.fmt(c)} at 0 km`],['Rate of Change',`${M.fmt(b)} per km`]];
  else if (S.key === 'tank') rows = [['Starting Point',`${M.fmt(c)} L at 0 min`],['Rate of Change',`${M.fmt(b)} L per minute`]];
  else {
    const q = M.quad(a,b,c), X = M.exactRoots(a,b,c), rising = M.sgn(q.h) > 0;
    if (S.key === 'ball') { const land = X.at(-1); rows = [['Vertex',pt(q.h,q.k)],['Maximum',`${M.fmt(rising ? q.k : c)} m at ${M.fmt(rising ? q.h : 0)} s`],['Landing point',`(${land.text}, 0)`],['Domain',`0 ≤ x ≤ ${land.text}`]]; }
    else {
      const gain = M.sgn(q.k) > 0, r = X.map(v => v.exact), first = X.length && X[0].x > 0;
      rows = [['Vertex',pt(q.h,q.k)],['Maximum',`profit ${M.fmt(q.k)} thousand at ${M.fmt(M.mul(q.h, M.Q(100)))} units`],['Break-even points', X.length ? X.map(v => `x = ${v.text}`).join(', ') : 'none'],
        ['Profit region', gain ? `${X[0].x > 0 ? r[0] : 0} < x < ${r[1]}` : 'none'],['Loss region', gain ? `${first ? `x < ${r[0]} or ` : ''}x > ${r[1]}` : X.length ? `every x except ${M.fmt(q.h)}` : 'all sales levels']];
    }
  }
  $('simFacts').innerHTML = dlist(rows);
}
function box(g, x, y, w, h, color) { g.fillStyle = css(color); g.fillRect(x,y,w,h); }
function scene(x, y) {
  const c = $('scene'), g = c.getContext('2d'), W = c.clientWidth, H = c.clientHeight, dpr = window.devicePixelRatio || 1; if (!W) return;
  if (c.width !== Math.round(W*dpr) || c.height !== Math.round(H*dpr)) { c.width = Math.round(W*dpr); c.height = Math.round(H*dpr); }
  g.setTransform(dpr,0,0,dpr,0,0); box(g,0,0,W,H,'--plane');
  const say = (s,px,py,al='center') => { g.fillStyle = css('--ink'); g.font = '600 13px Space Grotesk, sans-serif'; g.textAlign = al; g.fillText(s,px,py); };
  const circle = (px,py,r,col) => { g.beginPath(); g.arc(px,py,r,0,7); g.fillStyle = css(col); g.fill(); };
  const frac = S.end ? x/S.end : 0;
  if (S.key === 'taxi') {
    const road = H*0.68; box(g,0,road,W,34,'--axis');
    for (let i = 0; i < W; i += 36) box(g,i,road+16,18,3,'--plane');
    for (let k = 0; k <= 10; k += 2) { const px = 34 + k/10*(W-68); box(g,px-1,road+34,2,7,'--mute'); say(k+' km',px,road+56); }
    const tx = 34 + frac*(W-68);
    box(g,tx-30,road-24,60,20,'--pt'); box(g,tx-16,road-40,32,16,'--pt'); box(g,tx-12,road-36,11,10,'--plane'); box(g,tx+2,road-36,11,10,'--plane'); box(g,tx-7,road-47,14,7,'--ink');
    [-18,18].forEach(d => { circle(tx+d,road-3,8,'--ink'); g.save(); g.translate(tx+d,road-3); g.rotate(x*14); box(g,-5,-1,10,2,'--plane'); g.restore(); });
    say(`Meter: ${M.near(y,0)}`, W/2, H*0.2); say(`${M.near(x,2)} km travelled`, W/2, H*0.2+22);
  } else if (S.key === 'tank') {
    const tw = Math.min(150, W*0.45), th = H-90, tx = (W-tw)/2, ty = 46, cap = S.y1, level = Math.max(0,y)/cap*th;
    g.globalAlpha = 0.8; box(g,tx,ty+th-level,tw,level,'--lin'); g.globalAlpha = 1;
    g.strokeStyle = css('--axis'); g.lineWidth = 3; g.beginPath(); g.moveTo(tx,ty-10); g.lineTo(tx,ty+th); g.lineTo(tx+tw,ty+th); g.lineTo(tx+tw,ty-10); g.stroke();
    for (let i = 0; i <= 4; i++) { const py = ty+th-i/4*th; box(g,tx+tw,py-1,8,2,'--mute'); say(M.near(cap*i/4,0)+' L', tx+tw+14, py+4, 'left'); }
    const m = M.toNumber(S.p.tank[1] || 0);
    box(g,tx-36,20,70,9,'--axis'); if (S.playing && m > 0) box(g,tx+28,29,7,Math.max(0,ty+th-level-29),'--lin');
    if (S.playing && m < 0) box(g,tx+tw/2-3,ty+th,7,H-ty-th,'--lin');
    say(`${M.near(y,1)} L after ${M.near(x,1)} min`, W/2, H-14);
  } else if (S.key === 'ball') {
    const ground = H-36, top = 48, px = v => 30 + v/S.end*(W-60), py = v => ground - v/S.y1*(ground-top);
    box(g,0,ground,W,H-ground,'--good');
    g.setLineDash([3,6]); g.strokeStyle = css('--mute'); g.lineWidth = 1.5; g.beginPath();
    for (let i = 0; i <= 100; i++) { const t = S.end*i/100; g[i?'lineTo':'moveTo'](px(t), py(M.evalP(S.p.ball,t))-9); } g.stroke(); g.setLineDash([]);
    circle(px(x), py(Math.max(0,y))-9, 9, '--quad');
    say(`Height ${M.near(y,2)} m at ${M.near(x,2)} s`, W/2, 18); g.font = '600 12px Inter, sans-serif'; g.textAlign = 'center'; g.fillStyle = css('--plane'); g.fillText('Side view: the ball drifts right to show its path', W/2, H-13);
  } else {
    const zero = H/2, big = Math.max(Math.abs(S.y0), S.y1), h = Math.max(-1, Math.min(1, y/big))*(H/2-50), col = y > 1e-9 ? '--good' : y < -1e-9 ? '--bad' : '--mute';
    box(g,W/2-35, h > 0 ? zero-h : zero, 70, Math.max(2,Math.abs(h)), col); box(g,30,zero,W-60,2,'--axis'); say('break-even', 32, zero-6, 'left');
    say(y > 1e-9 ? 'PROFIT' : y < -1e-9 ? 'LOSS' : 'BREAK-EVEN', W/2, 24);
    say(`${M.near(x*100,0)} units → ${M.near(y*1000,0)}`, W/2, H-14);
  }
}
function simFrame() {
  const p = nums(), s = SIMS[S.key], x = S.t*S.end, y = M.evalP(p,x), color = s.deg === 2 ? '--quad' : '--lin';
  $('scrub').value = Math.round(S.t*1000);
  const unit = {taxi:'km', tank:'min', ball:'s', profit:'hundred units'}[S.key];
  $('progress').textContent = `Progress: ${Math.round(S.t*100)}% (${M.near(x,2)} of ${M.near(S.end,2)} ${unit})`;
  $('readout').innerHTML = `<div><span>${s.axis[0]}</span><b>${M.near(x,2)}</b></div><div><span>${s.axis[1]}</span><b>${M.near(y,2)}</b></div><div><span>Corresponding graph point</span><b>(${M.near(x,2)}, ${M.near(y,2)})</b></div>`;
  const points = [{x,y,big:true,color:'--pt',label:`(${M.near(x,2)}, ${M.near(y,2)})`}];
  if (s.deg === 2) { const e = S.p[S.key], q = M.quad(e[2], e[1]||0, e[0]||0), h = M.toNumber(q.h); if (h >= 0) points.push({x:h,y:M.toNumber(q.k),color,label:S.key === 'ball' ? 'Vertex' : 'Max profit'}); q.roots.filter(r => S.key === 'ball' ? r > 0 : r >= 0).forEach(r => points.push({x:r,y:0,color:'--ink',label:S.key === 'ball' ? 'Landing' : 'Break-even'})); }
  else points.push({x:0,y:p[0]||0,color,label:'Start'});
  sg.scene = {curves:[{f:v => M.evalP(p,v), color, from:0, ...(S.key === 'profit' ? {} : {to:S.end})}], points, axisNames:s.axis, nameY:S.key === 'profit' ? 1 : -1, shade:S.key === 'profit' ? v => M.evalP(p,v) : null};
  sg.draw(); scene(x,y);
}
function tick(now) {
  if (!S.playing) return;
  const dt = Math.min(0.05, (now - S.last)/1000); S.last = now;
  const secs = S.key === 'ball' ? Math.max(2, Math.min(8, S.end)) : 7;
  S.t = Math.min(1, S.t + dt*(+$('speed').value)/secs);
  if (S.t >= 1) { S.playing = false; $('play').textContent = 'Play again'; }
  simFrame(); if (S.playing) requestAnimationFrame(tick);
}
$('play').onclick = () => {
  S.playing = !S.playing; if (S.playing && S.t >= 1) S.t = 0;
  $('play').textContent = S.playing ? 'Pause' : 'Play'; S.last = performance.now(); if (S.playing) requestAnimationFrame(tick); else simFrame();
};
$('scrub').oninput = () => { S.playing = false; $('play').textContent = 'Play'; S.t = $('scrub').value/1000; simFrame(); };
$('simReset').onclick = () => { S.p[S.key] = SIMS[S.key].def.map(v => M.Q(v)); simSelect(S.key); };
$('simTabs').onclick = e => { const k = e.target.dataset.k; if (k) simSelect(k); };
$('simForm').addEventListener('submit', ev => {
  ev.preventDefault();
  try {
    const e = M.analyse($('simEq').value); if (!e.isFunction) throw new Error('Write the model as y = …');
    const err = SIMS[S.key].check(M.numbers(e.p)); if (err) throw new Error(err);
    S.p[S.key] = e.p; S.t = 0; $('simErr').textContent = ''; simControls(); simSetup();
  } catch (err) { $('simErr').textContent = err.message; }
});
$('toLab').onclick = () => { showView('lab'); setEquation(simText()); };
new ResizeObserver(() => { if (S.end) simFrame(); }).observe($('scene'));
function showView(v) {
  S.playing = false; $('play').textContent = 'Play';
  document.querySelectorAll('[data-view]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.view === v); $('view-'+b.dataset.view).hidden = b.dataset.view !== v; });
  if (v === 'sims') simSetup(); else if (v === 'lab') graph.draw();
}
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => showView(b.dataset.view));
