const $ = id => document.getElementById(id);
const TERMS = {
  'Equation':'A statement that two expressions are equal.','Variable':'A letter standing for a number that can change, such as x.','Constant':'A fixed number on its own, such as 3 in 2x + 3.',
  'Coefficient':'The number multiplying a variable, such as 2 in 2x.','Exponent':'The small raised number showing repeated multiplication: x² = x × x.','Input':'The value you put in (x).','Output':'The value you get out (y).',
  'Function':'A rule giving exactly one output for each input.','Domain':'All inputs the function accepts.','Range':'All outputs the function can produce.','Independent Variable':'The variable you choose freely (x).','Dependent Variable':'The variable that depends on the input (y).',
  'Cartesian Coordinate System':'A flat plane where two number lines at right angles locate every point.','X-axis':'The horizontal number line.','Y-axis':'The vertical number line.','Origin':'The point (0,0) where the axes cross.','Coordinate Point':'A location given by (x, y).','Ordered Pair':'Two numbers in a set order: x first, then y.','Quadrant':'One of four regions: I (+,+), II (−,+), III (−,−), IV (+,−).',
  'Linear Equation':'An equation whose highest exponent of the variable is 1.','Linear Function':'y = mx + c. Its graph is a straight line.','Slope':'Change in y divided by change in x.','Gradient':'Another name for slope.','Rate of Change':'How much the output changes for each 1 added to the input.','Y-intercept':'Where the graph crosses the Y-axis (x = 0).','X-intercept':'Where the graph crosses the X-axis (y = 0).','Starting Point':'The output when the input is zero.','Positive Slope':'The line rises from left to right.','Negative Slope':'The line falls from left to right.','Parallel Lines':'Different lines with the same slope. They never meet.',
  'Quadratic Equation':'ax² + bx + c = 0 with a ≠ 0.','Quadratic Function':'y = ax² + bx + c with a ≠ 0.','Parabola':'The U-shaped graph of a quadratic function.','Vertex':'The turning point of a parabola.','Axis of Symmetry':'The vertical line through the vertex that mirrors the two halves.','Roots':'Inputs where the function equals zero.','Solutions':'Values that make the equation true.','Discriminant':'D = b² − 4ac. Its sign gives the number of real roots.','Maximum':'The greatest output (parabola opens downward).','Minimum':'The least output (parabola opens upward).','Opens Upward':'a > 0: the parabola is U-shaped.','Opens Downward':'a < 0: the parabola is an upside-down U.','Factorization':'Rewriting an expression as a product of factors.'
};
const term = (t, label = t) => `<span class="term" data-term="${t}">${label}</span>`;
const dlist = rows => '<dl>' + rows.map(([k,v]) => `<dt>${TERMS[k] ? term(k) : k}</dt><dd>${v}</dd>`).join('') + '</dl>';
const renderSteps = steps => steps.map(s => `<li><strong>${s.title}</strong><p>${s.why}</p>${s.math.map(m => `<div class="m">${m}</div>`).join('')}</li>`).join('');
const pt = (x,y) => `(${M.fmt(x)}, ${M.fmt(y)})`;
const num = v => String(+(+v).toFixed(6));
/* build parseable text from coefficients [c,b,a] */
function build(p) {
  let s = '';
  for (let k = p.length-1; k >= 0; k--) {
    const c = +num(p[k] || 0); if (!c) continue;
    const m = k && Math.abs(c) === 1 ? '' : num(Math.abs(c));
    s += (s ? (c < 0 ? ' - ' : ' + ') : (c < 0 ? '-' : '')) + m + ['', 'x', 'x^2'][k];
  }
  return s || '0';
}
const DEFAULTS = {linear:'y = 2x + 3', quadratic:'y = x^2 - 4x + 3'};
const L = {mode:'linear', e:null, xs:[0,1,2,3], shown:1, result:null, pins:[], par:false};
const graph = new Graph($('graph'), true);

function setEquation(text, {fit = true, keepInput = false} = {}) {
  let e;
  try { e = M.analyse(text); } catch (err) { $('eqError').textContent = err.message; return false; }
  $('eqError').textContent = ''; L.e = e;
  if (e.degree === 2) L.mode = 'quadratic'; else if (!keepInput || L.mode === 'linear') L.mode = 'linear';
  if (!keepInput) $('eqInput').value = text;
  L.shown = 1;
  update(); if (!keepInput) coefControls(); if (fit) fitLab();
  return true;
}
const f = x => M.evalP(L.e.p, x);
function fitLab() {
  const e = L.e;
  if (e.vertical) return graph.fit(Math.min(-8, e.k-4), Math.max(8, e.k+4), -8, 8);
  const xs = [0], ys = [0, f(0)];
  const [c = 0, b = 0, a = 0] = e.p;
  if (a) { const q = M.quad(a,b,c), w = Math.max(3, q.roots.length === 2 ? (q.roots[1]-q.roots[0])*0.8 : 3); xs.push(q.h-w, q.h+w, ...q.roots); ys.push(q.k, f(q.h-w)); }
  else { if (b) xs.push(-c/b); xs.push(...L.xs); ys.push(...L.xs.map(f)); }
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const px = Math.max((x1-x0)*0.2, 2), py = Math.max((y1-y0)*0.2, 2);
  x0 -= px; x1 += px; y0 -= py; y1 += py;
  const mx = (x0+x1)/2, hx = Math.max((x1-x0)/2, 6), my = (y0+y1)/2, hy = Math.max((y1-y0)/2, 6);
  graph.fit(mx-hx, mx+hx, my-hy, my+hy);
}
function drawLab() {
  const e = L.e, color = e.degree === 2 ? '--quad' : '--lin', [c = 0, b = 0, a = 0] = e.p;
  const curves = L.pins.map(p => ({...p, color:'--mute', width:2, dash:[7,5], main:false}));
  const points = [], guides = [];
  if (e.vertical) { curves.push({vertical:e.k, color, main:true}); points.push({x:e.k,y:0,label:`X-intercept ${pt(e.k,0)}`}); L.xs.forEach(y => points.push({x:e.k,y})); }
  else {
    curves.push({f, color, main:true});
    const par = +$('parK').value;
    if (L.par && !a && isFinite(par)) curves.push({f:x => f(x)+par, color:'--quad', dash:[10,6]});
    points.push({x:0, y:c, label:`${a ? 'Y-intercept' : 'Start / Y-int'} ${pt(0,c)}`, big:true});
    if (a) { const q = M.quad(a,b,c); guides.push({x:q.h, color:'--mute', label:`Axis of symmetry x = ${M.fmt(q.h)}`}); points.unshift({x:q.h,y:q.k,label:`Vertex ${pt(q.h,q.k)}`,big:true}); q.roots.forEach(r => points.push({x:r,y:0,label:`Root ${pt(r,0)}`,big:true})); }
    else if (b) points.push({x:M.clean(-c/b), y:0, label:`X-int ${pt(M.clean(-c/b),0)}`, big:true});
    L.xs.forEach(x => points.push({x, y:M.clean(f(x))}));
  }
  graph.scene = {curves, points, guides, quadrants:true}; graph.draw();
  requestAnimationFrame(() => $('scaleNote').textContent = graph.v.equal ? '' : 'The two axes use different scales so the whole graph fits.');
}
function calcString(x) {
  const [c = 0, b = 0, a = 0] = L.e.p; let s = '';
  [[a,'²'],[b,''],[c,null]].forEach(([k,sup]) => {
    if (!k) return;
    const m = sup === null ? M.fmt(Math.abs(k)) : (Math.abs(k) === 1 ? '' : M.fmt(Math.abs(k))) + `(${M.fmt(x)})${sup}`;
    s += s ? (k < 0 ? ' − ' : ' + ') + m : (k < 0 ? '−' : '') + m;
  });
  return s || '0';
}
function tableHTML() {
  const e = L.e;
  if (e.vertical) return `<p>x is always ${M.fmt(e.k)}, so one input has many outputs. A vertical line is not a ${term('Function')}.</p><div class="scroll"><table><tr><th>x</th><th>y</th><th>Ordered pair</th></tr>${L.xs.map(y => `<tr><td>${M.fmt(e.k)}</td><td>${M.fmt(y)}</td><td>${pt(e.k,y)}</td></tr>`).join('')}</table></div><p class="small">Your x-values are used here as sample y-values.</p>`;
  const note = e.isFunction ? '' : `<p class="small">For an equation the graph shows y = (left side) − (right side). Solutions are where y = 0.</p>`;
  return note + `<div class="scroll"><table><tr><th>x (${term('Input')})</th><th>Calculation</th><th>y (${term('Output')})</th><th>${term('Ordered Pair')}</th></tr>${L.xs.map(x => `<tr><td>${M.fmt(x)}</td><td>${calcString(x)}</td><td>${M.fmt(f(x))}</td><td>${pt(x,f(x))}</td></tr>`).join('')}</table></div>`;
}
function propsHTML() {
  const e = L.e, [c = 0, b = 0, a = 0] = e.p;
  let rows, obs = [];
  if (e.vertical) {
    rows = [['Slope','undefined (run = 0)'],['X-intercept',pt(e.k,0)],['Y-intercept', e.k ? 'none' : 'the whole Y-axis'],['Domain',`x = ${M.fmt(e.k)}`],['Range','all real numbers']];
    obs = ['Slope is rise ÷ run. Here the run is 0, and division by zero is undefined.'];
  } else if (a) {
    const q = M.quad(a,b,c), up = a > 0, r = q.roots;
    rows = [['Coefficient',`a = ${M.fmt(a)}, b = ${M.fmt(b)}`],['Constant',`c = ${M.fmt(c)}`],['Exponent','highest is 2'],[up?'Opens Upward':'Opens Downward',`because a ${up?'> 0':'< 0'}`],
      ['Vertex',pt(q.h,q.k)],['Axis of Symmetry',`x = ${M.fmt(q.h)}`],[up?'Minimum':'Maximum',`y = ${M.fmt(q.k)} at x = ${M.fmt(q.h)}`],['Discriminant',`D = ${M.fmt(q.D)}`],
      ['Roots', r.length ? r.map(x => `x = ${M.fmt(x)}`).join(', ') : 'no real roots'],['X-intercept', r.length ? r.map(x => pt(x,0)).join(', ') : 'none'],['Y-intercept',pt(0,c)],['Domain','all real numbers'],['Range',`y ${up?'≥':'≤'} ${M.fmt(q.k)}`]];
    obs.push(r.length === 2 ? 'D > 0: two distinct real roots, so the parabola crosses the X-axis twice.' : r.length === 1 ? 'D = 0: one repeated real root. The vertex touches the X-axis.' : 'D < 0: no real roots. The parabola never reaches the X-axis.');
    obs.push(Math.abs(a) > 1 ? `|a| > 1: narrower than y = x².` : Math.abs(a) < 1 ? `|a| < 1: wider than y = x².` : `|a| = 1: same width as y = x².`);
    const inner = q.h ? `(x ${q.h>0?'−':'+'} ${M.fmt(Math.abs(q.h))})²` : 'x²';
    obs.push(`Vertex form: y = ${a === 1 ? '' : a === -1 ? '−' : M.paren(a)}${inner}${q.k ? (q.k>0?' + ':' − ')+M.fmt(Math.abs(q.k)) : ''}`);
    obs.push(`Transformation from y = ax²: ${q.h ? `${M.fmt(Math.abs(q.h))} ${q.h>0?'right':'left'}` : 'no sideways shift'}, ${q.k ? `${M.fmt(Math.abs(q.k))} ${q.k>0?'up':'down'}` : 'no vertical shift'}.`);
  } else {
    const xi = b ? M.clean(-c/b) : null;
    rows = [['Slope',`m = ${M.fmt(b)} (${b>0?'positive':b<0?'negative':'zero'})`],['Gradient',M.fmt(b)],['Rate of Change',`y changes by ${M.fmt(b)} when x rises by 1`],['Constant',`c = ${M.fmt(c)}`],['Starting Point',pt(0,c)],['Y-intercept',pt(0,c)],
      ['X-intercept', b ? pt(xi,0) : c ? 'none' : 'every point'],['Roots', b ? `x = ${M.fmt(xi)}` : c ? 'none' : 'all real x'],['Domain','all real numbers'],['Range', b ? 'all real numbers' : `y = ${M.fmt(c)}`],['Vertex','none (straight line)']];
    obs.push(b > 0 ? `${term('Positive Slope')}: an increasing function.` : b < 0 ? `${term('Negative Slope')}: a decreasing function.` : 'Zero slope: a constant, horizontal line.');
    if (b) obs.push(Math.abs(b) > 1 ? 'Steeper than y = x.' : Math.abs(b) < 1 ? 'Flatter than y = x.' : 'Same steepness as y = x.');
  }
  if (!e.vertical) {
    const seen = new Set();
    const xs = [-1e7,1e7]; for (let i = -4000; i <= 4000; i++) xs.push(i/20);
    xs.forEach(x => { const y = f(x); if (Math.abs(x) > 1e-9 && Math.abs(y) > 1e-9) seen.add(x > 0 ? (y > 0 ? 'I' : 'IV') : (y > 0 ? 'II' : 'III')); });
    rows.push(['Quadrant', ['I','II','III','IV'].filter(q => seen.has(q)).join(', ') || 'none (lies on an axis)']);
    rows.push(['Independent Variable','x'],['Dependent Variable','y']);
  }
  const points = L.xs.map(x => e.vertical ? pt(e.k,x) : pt(x,f(x))).join(', ');
  rows.push(['Coordinate Point', points]);
  return dlist(rows) + `<h3>Observations</h3><ul>${obs.map(o => `<li>${o}</li>`).join('')}</ul><details><summary>All key terms</summary>${Object.entries(TERMS).map(([k,v]) => `<p class="small"><strong>${k}.</strong> ${v}</p>`).join('')}</details>`;
}
function renderStepList() {
  const s = L.result.steps, n = Math.min(L.shown, s.length);
  $('steps').innerHTML = renderSteps(s.slice(0,n));
  $('stepCount').textContent = `Step ${n} of ${s.length}`;
  $('prev').disabled = n <= 1; $('next').disabled = n >= s.length;
  const done = n >= s.length, r = L.result;
  $('answer').innerHTML = done && !r.stuck ? `<span class="good">${r.all ? 'All real numbers are solutions' : r.roots.length ? (L.e.vertical ? 'x = '+M.fmt(L.e.k) : 'Solutions: ' + r.roots.map(x => `x = ${M.approx(x)?'≈ ':''}${M.approx(x)?M.dec(x):M.fmt(x)}`).join(', ')) : 'No real solution'}</span>` : '';
}
function update() {
  const e = L.e;
  $('mLin').setAttribute('aria-pressed', L.mode === 'linear'); $('mQuad').setAttribute('aria-pressed', L.mode === 'quadratic');
  const kind = e.vertical ? 'Vertical line (not a function)' : (e.degree === 2 ? 'Quadratic ' : 'Linear ') + (e.isFunction ? 'Function' : 'Equation');
  $('current').innerHTML = `${e.isFunction ? 'y = ' + M.show(e.R) : M.show(e.L) + ' = ' + M.show(e.R)}<div class="small">${TERMS[kind] ? term(kind) : kind}</div>`;
  $('methodRow').hidden = e.degree !== 2;
  $('parBox').hidden = e.degree === 2 || e.vertical;
  $('par').setAttribute('aria-pressed', L.par);
  $('parNote').innerHTML = L.par && e.degree < 2 && !e.vertical ? `${term('Parallel Lines')}: y = ${M.polyText([(e.p[0]||0) + +$('parK').value, e.p[1]||0])} has the same slope.` : '';
  L.result = M.solve(e, $('method').value);
  renderStepList();
  $('tab-table').innerHTML = tableHTML(); $('tab-props').innerHTML = propsHTML();
  drawLab();
}
/* coefficient sliders shared by lab and simulations */
function sliders(box, prefix, defs, onChange) {
  box.innerHTML = defs.map(([n,v,min,max,step,label]) => `<div><label class="small" for="${prefix}${n}">${label || ''}</label><div class="coef"><span>${n}</span><input type="range" id="${prefix}${n}r" aria-label="${n} slider" min="${Math.min(min,v)}" max="${Math.max(max,v)}" step="${step}" value="${v}"><input type="number" id="${prefix}${n}" step="any" value="${num(v)}"></div></div>`).join('');
  defs.forEach(([n]) => {
    const r = $(prefix+n+'r'), i = $(prefix+n);
    const fire = from => { const v = parseFloat(from.value); if (!isFinite(v) || Math.abs(v) > 1e6) return; (from === r ? i : r).value = from.value; onChange(Object.fromEntries(defs.map(([k]) => [k, parseFloat($(prefix+k).value) || 0]))); };
    r.addEventListener('input', () => fire(r)); i.addEventListener('input', () => fire(i));
  });
}
function coefControls() {
  const e = L.e, [c = 0, b = 0, a = 0] = e.p;
  const apply = text => { $('eqInput').value = text; setEquation(text, {fit:false, keepInput:true}); };
  if (e.vertical) sliders($('coefs'), 'k_', [['k',e.k,-10,10,0.5,'Vertical line x = k']], v => apply(`x = ${num(v.k)}`));
  else if (L.mode === 'quadratic') sliders($('coefs'), 'k_', [['a',a,-5,5,0.5,'a: opening and width'],['b',b,-10,10,0.5,'b'],['c',c,-10,10,0.5,'c: Y-intercept']], v => apply(e.isFunction ? 'y = ' + build([v.c,v.b,v.a]) : build([v.c,v.b,v.a]) + ' = 0'));
  else if (e.isFunction) sliders($('coefs'), 'k_', [['m',b,-10,10,0.5,'m: slope'],['c',c,-10,10,0.5,'c: Y-intercept']], v => apply('y = ' + build([v.c,v.m])));
  else sliders($('coefs'), 'k_', [['a',b,-10,10,0.5,'a, in ax + b = 0'],['b',c,-10,10,0.5,'b']], v => apply(build([v.b,v.a]) + ' = 0'));
  const list = L.mode === 'quadratic'
    ? [['Opens upward','y = x^2 - 4x + 3'],['Opens downward','y = -x^2 + 4x'],['Narrow','y = 4x^2'],['Wide','y = 0.25x^2'],['Two roots','x^2 - 5x + 6 = 0'],['One repeated root','x^2 - 4x + 4 = 0'],['No real roots','x^2 + 2x + 5 = 0'],['Square root method','(x - 3)^2 = 16'],['Irrational roots','x^2 + x - 1 = 0']]
    : [['Positive slope','y = 2x + 3'],['Negative slope','y = -2x + 4'],['Zero slope','y = 3'],['Undefined slope','x = 4'],['Steep','y = 6x'],['Gentle','y = 0.25x'],['Solve ax + b = 0','3x - 12 = 0'],['Both sides','5x + 2 = 2x - 10'],['Brackets','3(x - 2) = 2x + 1'],['Fraction','x/4 - 2 = 1']];
  $('chips').innerHTML = list.map(([n,q]) => `<button type="button" data-q="${q}">${n}</button>`).join('');
}
function readX() {
  const parts = $('xInput').value.split(',').map(s => s.trim()).filter(Boolean), out = [];
  for (const p of parts) { let v; try { const q = M.poly(M.parseExpr(p)); if (q.length > 1 || !isFinite(q[0]) || Math.abs(q[0]) > 1e5) throw 0; v = q[0]; } catch { throw new Error(`“${p}” is not a valid x-value.`); } out.push(v); }
  if (!out.length || out.length > 20) throw new Error('Enter between 1 and 20 x-values.');
  return out;
}
$('eqForm').addEventListener('submit', ev => { ev.preventDefault(); let xs; try { xs = readX(); } catch (err) { $('eqError').textContent = err.message; return; } L.xs = xs; setEquation($('eqInput').value); });
$('reset').onclick = () => { L.pins = []; L.par = false; L.xs = [0,1,2,3]; $('xInput').value = '0, 1, 2, 3'; $('parK').value = 4; $('method').value = 'formula'; graph.v.yaw = -0.22; graph.v.pitch = 0.42; $('tilt3d').setAttribute('aria-pressed','true'); $('flat').setAttribute('aria-pressed','false'); setEquation(DEFAULTS[L.mode]); };
$('mLin').onclick = () => { L.mode = 'linear'; setEquation(DEFAULTS.linear); };
$('mQuad').onclick = () => { L.mode = 'quadratic'; setEquation(DEFAULTS.quadratic); };
$('chips').onclick = e => { const q = e.target.dataset.q; if (q) setEquation(q); };
$('method').onchange = () => { L.shown = 1; L.result = M.solve(L.e, $('method').value); renderStepList(); };
$('next').onclick = () => { L.shown++; renderStepList(); };
$('prev').onclick = () => { L.shown = Math.min(L.shown, L.result.steps.length) - 1; renderStepList(); };
$('all').onclick = () => { L.shown = 99; renderStepList(); };
$('restart').onclick = () => { L.shown = 1; renderStepList(); };
$('pin').onclick = () => { const p = [...L.e.p]; L.pins.push(L.e.vertical ? {vertical:L.e.k} : {f:x => M.evalP(p,x)}); if (L.pins.length > 4) L.pins.shift(); drawLab(); };
$('unpin').onclick = () => { L.pins = []; drawLab(); };
$('par').onclick = () => { L.par = !L.par; update(); };
$('parK').oninput = () => update();
const view = (yaw, pitch, id) => { graph.v.yaw = yaw; graph.v.pitch = pitch; ['tilt3d','flat'].forEach(k => $(k).setAttribute('aria-pressed', k === id)); graph.draw(); };
$('tilt3d').onclick = () => view(-0.22, 0.42, 'tilt3d');
$('flat').onclick = () => view(0, 0, 'flat');
$('rot').onclick = () => { graph.rotate = !graph.rotate; $('rot').setAttribute('aria-pressed', graph.rotate); };
$('zin').onclick = () => graph.zoom(0.8); $('zout').onclick = () => graph.zoom(1.25); $('fit').onclick = fitLab;
$('labels').onclick = () => { graph.labels = !graph.labels; $('labels').setAttribute('aria-pressed', graph.labels); graph.draw(); };
document.querySelectorAll('[data-tab]').forEach(btn => btn.onclick = () => document.querySelectorAll('[data-tab]').forEach(o => { o.setAttribute('aria-pressed', o === btn); $('tab-'+o.dataset.tab).hidden = o !== btn; }));
/* tooltips */
const tip = $('tip');
function showTip(ev) {
  const t = ev.target.closest?.('.term'); if (!t) { tip.hidden = true; return; }
  const key = t.dataset.term || t.textContent; if (!TERMS[key]) return;
  tip.textContent = TERMS[key]; tip.hidden = false;
  const r = t.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left)) + 'px'; tip.style.top = (r.bottom + tip.offsetHeight + 12 > innerHeight ? r.top - tip.offsetHeight - 6 : r.bottom + 6) + 'px';
}
document.addEventListener('pointerover', showTip); document.addEventListener('click', showTip); document.addEventListener('scroll', () => tip.hidden = true, true);
