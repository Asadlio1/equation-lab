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
/* text for an input box or the parser: the full value, never rounded */
const raw = v => { const q = M.Q(v); return M.terminating(q) ?? `${q.n}/${q.d}`; };
/* build parseable text from coefficients [c,b,a] */
function build(p) {
  let s = '';
  for (let k = p.length-1; k >= 0; k--) {
    const c = M.Q(p[k] || 0), sign = M.sgn(c); if (!sign) continue;
    let m = raw(sign < 0 ? M.neg(c) : c);
    if (k && m === '1') m = ''; else if (k && m.includes('/')) m = `(${m})`;
    s += (s ? (sign < 0 ? ' - ' : ' + ') : (sign < 0 ? '-' : '')) + m + ['', 'x', 'x^2'][k];
  }
  return s || '0';
}
const DEFAULTS = {linear:'y = 2x + 3', quadratic:'y = x^2 - 4x + 3'};
const DEFAULT_X = () => [0,1,2,3].map(v => M.Q(v));
const L = {mode:'linear', e:null, xs:DEFAULT_X(), shown:1, result:null, pins:[], par:false, source:'', sourceE:null, edited:false};
const PIN_STYLES = [['--p1',[9,4]],['--p2',[3,4]],['--p3',[12,4,3,4]],['--p4',[6,6]]];
const eqLabel = e => e.isFunction ? 'y = ' + M.show(e.R) : M.show(e.L) + ' = ' + M.show(e.R);
/* the form the sliders, table and graph work with */
const simplified = e => e.vertical ? `x = ${M.fmt(e.k)}` : e.isFunction ? 'y = ' + M.polyText(e.p) : M.polyText(e.p) + ' = 0';
const graph = new Graph($('graph'), true);

function setEquation(text, {fit = true, keepInput = false} = {}) {
  let e;
  try { e = M.analyse(text); } catch (err) { $('eqError').textContent = err.message; return false; }
  $('eqError').textContent = ''; L.e = e;
  if (e.degree === 2) L.mode = 'quadratic'; else if (!keepInput || L.mode === 'linear') L.mode = 'linear';
  if (!keepInput) { $('eqInput').value = text; L.source = text; L.sourceE = e; }
  L.edited = keepInput;
  L.shown = 1;
  update(); if (!keepInput) coefControls(); if (fit) fitLab();
  return true;
}
const f = x => M.evalP(L.e.p, x);          // decimal, for drawing
const at = x => M.evalQ(L.e.p, x);         // exact, for text
function fitLab() {
  const e = L.e;
  if (e.vertical) { const k = M.toNumber(e.k); return graph.fit(Math.min(-8, k-4), Math.max(8, k+4), -8, 8); }
  const xs = [0], ys = [0, f(0)];
  const [c = 0, b = 0, a = 0] = M.numbers(e.p), given = L.xs.map(M.toNumber);
  if (a) { const q = M.quad(...[2,1,0].map(i => e.p[i] || 0)), h = M.toNumber(q.h), w = Math.max(3, q.roots.length === 2 ? (q.roots[1]-q.roots[0])*0.8 : 3); xs.push(h-w, h+w, ...q.roots); ys.push(M.toNumber(q.k), f(h-w)); }
  else { if (b) xs.push(-c/b); xs.push(...given); ys.push(...given.map(f)); }
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const px = Math.max((x1-x0)*0.2, 2), py = Math.max((y1-y0)*0.2, 2);
  x0 -= px; x1 += px; y0 -= py; y1 += py;
  const mx = (x0+x1)/2, hx = Math.max((x1-x0)/2, 6), my = (y0+y1)/2, hy = Math.max((y1-y0)/2, 6);
  graph.fit(mx-hx, mx+hx, my-hy, my+hy);
}
function drawLab() {
  const e = L.e, color = e.degree === 2 ? '--quad' : '--lin', [c = M.Q(0), b = M.Q(0), a = M.Q(0)] = e.p;
  const curves = L.pins.map(p => ({...p.curve, color:p.color, width:2, dash:p.dash, main:false}));
  const points = [], guides = [];
  const spot = (x, y, label, big) => ({x:M.toNumber(x), y:M.toNumber(y), label:label ?? pt(x, y), big});
  if (e.vertical) { curves.push({vertical:M.toNumber(e.k), color, main:true}); points.push(spot(e.k, 0, `X-intercept ${pt(e.k,0)}`)); L.xs.forEach(y => points.push(spot(e.k, y))); }
  else {
    curves.push({f, color, main:true});
    const par = +$('parK').value;
    if (L.par && !a.n && isFinite(par)) curves.push({f:x => f(x)+par, color:'--quad', dash:[10,6]});
    points.push(spot(0, c, `${a.n ? 'Y-intercept' : 'Start / Y-int'} ${pt(0,c)}`, true));
    if (a.n) {
      const q = M.quad(a,b,c), X = M.exactRoots(a,b,c);
      guides.push({x:M.toNumber(q.h), color:'--mute', label:`Axis of symmetry x = ${M.fmt(q.h)}`});
      points.unshift(spot(q.h, q.k, `Vertex ${pt(q.h,q.k)}`, true));
      X.forEach(r => points.push({x:r.x, y:0, big:true, label:!r.radical && r.exact.length <= 12 ? `Root (${r.exact}, 0)` : `Root ≈ (${M.approxOf(X, r)}, 0)`}));
    } else if (b.n) { const x = M.div(M.neg(c), b); points.push(spot(x, 0, `X-int ${pt(x,0)}`, true)); }
    L.xs.forEach(x => points.push(spot(x, at(x))));
  }
  graph.scene = {curves, points, guides, quadrants:true}; graph.draw();
  drawLegend();
  requestAnimationFrame(() => $('scaleNote').textContent = graph.v.equal ? '' : 'The two axes use different scales so the whole graph fits.');
}
function drawLegend() {
  const key = (color, label, style = 'solid') => `<li><span class="swatch" style="border-top:3px ${style} var(${color})"></span>${label}</li>`;
  const items = [];
  const par = L.par && L.e.degree < 2 && !L.e.vertical;
  if (L.pins.length || par) items.push(key(L.e.degree === 2 ? '--quad' : '--lin', 'Current: ' + eqLabel(L.e)));
  L.pins.forEach((p, i) => items.push(key(p.color, `Pinned ${i+1}: ${p.label}`, 'dashed')));
  if (par) items.push(key('--quad', 'Parallel: y = ' + M.polyText([M.add(L.e.p[0] || M.Q(0), M.Q(+$('parK').value || 0)), L.e.p[1]||0]), 'dashed'));
  $('legend').innerHTML = items.join(''); $('legend').hidden = !items.length;
  const pinned = L.pins.some(p => p.label === eqLabel(L.e));
  $('pin').textContent = pinned ? '✓ This graph is pinned' : 'Pin this graph'; $('pin').disabled = pinned;
  $('unpin').disabled = !L.pins.length;
  $('pinStatus').textContent = L.pins.length ? `${L.pins.length} of 4 pinned.${L.pins.length === 4 ? ' Pinning another replaces the oldest.' : ''}` : 'Nothing pinned yet.';
}
function viewStatus() {
  const flat = !graph.v.yaw && !graph.v.pitch;
  $('flat').setAttribute('aria-pressed', flat); $('tilt3d').setAttribute('aria-pressed', !flat);
  const zoom = graph.base ? Math.round(graph.base / graph.v.hx * 100) : 100;
  $('viewStatus').textContent = `${flat ? '2D (flat)' : '3D (tilted)'} view · Zoom ${zoom}% · Coordinate labels ${graph.labels ? 'on' : 'off'}${L.pins.length ? ` · ${L.pins.length} pinned` : ''}`;
  $('labels').textContent = `Coordinate labels: ${graph.labels ? 'on' : 'off'}`;
}
/* what the sliders control, and how it relates to what was typed */
function sliderNote() {
  const e = L.e, now = simplified(e), typed = eqLabel(L.sourceE);
  const rows = [];
  if (L.edited) rows.push(`You entered <b>${typed}</b>.`, `The sliders have changed it. Now graphing <b>${eqLabel(e)}</b>.`, `<button type="button" id="restore">Restore my equation</button>`);
  else if (!e.vertical && now !== typed) rows.push(`You entered <b>${typed}</b>.`, `Simplified: <b>${now}</b>.`, `The sliders adjust the simplified form. Moving one replaces your equation with the new simplified one.`);
  else rows.push(`The sliders adjust <b>${now}</b>.`);
  if (L.mode === 'quadratic' && e.degree < 2) rows.push(`With a = 0 there is no x² term, so this is not a quadratic. It is solved as a linear case.`);
  $('sliderNote').innerHTML = rows.map(r => `<div>${r}</div>`).join('');
  if ($('restore')) $('restore').onclick = () => setEquation(L.source);
}
const isDefaultX = () => L.xs.map(x => M.fmt(x)).join() === '0,1,2,3';
function xNote() {
  const typed = $('xInput').value.replace(/\s/g, ''), applied = L.xs.map(x => M.fmt(x)).join(', ');
  const pending = typed !== L.appliedX;
  $('xNote').innerHTML = (isDefaultX() ? '' : `<div><b>Custom x-values active:</b> ${applied}. They stay when you change the equation.</div><button type="button" id="xDefault">Use 0, 1, 2, 3</button>`) + (pending ? '<div>Press Calculate to apply the values in the box.</div>' : '');
  if ($('xDefault')) $('xDefault').onclick = () => { L.xs = DEFAULT_X(); $('xInput').value = '0, 1, 2, 3'; L.appliedX = '0,1,2,3'; update(); };
}
function tableHTML() {
  const e = L.e;
  if (e.vertical) return `<p>x is always ${M.fmt(e.k)}, so one input has many outputs. A vertical line is not a ${term('Function')}.</p><div class="scroll"><table><tr><th>x</th><th>y</th><th>Ordered pair</th></tr>${L.xs.map(y => `<tr><td>${M.fmt(e.k)}</td><td>${M.fmt(y)}</td><td>${pt(e.k,y)}</td></tr>`).join('')}</table></div><p class="small">Your x-values are used here as sample y-values.</p>`;
  let note = e.isFunction ? '' : `<p class="small">For an equation the graph shows y = (left side) − (right side), simplified to y = ${M.polyText(e.p)}. Solutions are where y = 0.</p>`;
  if (e.isFunction && M.show(e.R) !== M.polyText(e.p)) note = `<p class="small">The working uses the simplified form y = ${M.polyText(e.p)}.</p>`;
  if (!isDefaultX()) note += `<p class="small"><b>Using your custom x-values.</b></p>`;
  return note + `<div class="scroll"><table><tr><th>x (${term('Input')})</th><th>Calculation</th><th>y (${term('Output')})</th><th>${term('Ordered Pair')}</th></tr>${L.xs.map(x => `<tr><td>${M.fmt(x)}</td><td>${M.working(e.p, x).join('<br>')}</td><td>${M.fmt(at(x))}</td><td>${pt(x,at(x))}</td></tr>`).join('')}</table></div>`;
}
function propsHTML() {
  const e = L.e, [c = M.Q(0), b = M.Q(0), a = M.Q(0)] = e.p;
  let rows, obs = [];
  if (e.vertical) {
    rows = [['Slope','undefined (run = 0)'],['X-intercept',pt(e.k,0)],['Y-intercept', e.k.n ? 'none' : 'the whole Y-axis'],['Domain',`x = ${M.fmt(e.k)}`],['Range','all real numbers']];
    obs = ['Slope is rise ÷ run. Here the run is 0, and division by zero is undefined.'];
  } else if (a.n) {
    const q = M.quad(a,b,c), up = a.n > 0n, r = M.exactRoots(a,b,c), size = M.cmp(up ? a : M.neg(a), M.Q(1));
    const hs = M.sgn(q.h), ks = M.sgn(q.k), absText = v => M.fmt(M.sgn(v) < 0 ? M.neg(v) : v);
    rows = [['Coefficient',`a = ${M.fmt(a)}, b = ${M.fmt(b)}`],['Constant',`c = ${M.fmt(c)}`],['Exponent','highest is 2'],[up?'Opens Upward':'Opens Downward',`because a ${up?'> 0':'< 0'}`],
      ['Vertex',pt(q.h,q.k)],['Axis of Symmetry',`x = ${M.fmt(q.h)}`],[up?'Minimum':'Maximum',`y = ${M.fmt(q.k)} at x = ${M.fmt(q.h)}`],['Discriminant',`D = ${M.fmt(q.D)}`],
      ['Roots', r.length ? r.map(x => `x = ${x.text}`).join('<br>') : 'no real roots'],['X-intercept', r.length ? r.map(x => x.radical ? `(${x.exact}, 0) ≈ (${M.approxOf(r, x)}, 0)` : pt(x.q,0)).join('<br>') : 'none'],['Y-intercept',pt(0,c)],['Domain','all real numbers'],['Range',`y ${up?'≥':'≤'} ${M.fmt(q.k)}`]];
    obs.push(r.length === 2 ? 'D > 0: two distinct real roots, so the parabola crosses the X-axis twice.' : r.length === 1 ? 'D = 0: one repeated real root. The vertex touches the X-axis.' : 'D < 0: no real roots. The parabola never reaches the X-axis.');
    obs.push(size > 0 ? `|a| > 1: narrower than y = x².` : size < 0 ? `|a| < 1: wider than y = x².` : `|a| = 1: same width as y = x².`);
    const inner = hs ? `(x ${hs>0?'−':'+'} ${absText(q.h)})²` : 'x²';
    const lead = M.fmt(a) === '1' ? '' : M.fmt(a) === '−1' ? '−' : M.paren(a);
    obs.push(`Vertex form: y = ${lead}${inner}${ks ? (ks>0?' + ':' − ') + absText(q.k) : ''}`);
    obs.push(`Transformation from y = ax²: ${hs ? `${absText(q.h)} ${hs>0?'right':'left'}` : 'no sideways shift'}, ${ks ? `${absText(q.k)} ${ks>0?'up':'down'}` : 'no vertical shift'}.`);
  } else {
    const m = M.sgn(b), xi = m ? M.div(M.neg(c), b) : null;
    rows = [['Slope',`m = ${M.fmt(b)} (${m>0?'positive':m<0?'negative':'zero'})`],['Gradient',M.fmt(b)],['Rate of Change',`y changes by ${M.fmt(b)} when x rises by 1`],['Constant',`c = ${M.fmt(c)}`],['Starting Point',pt(0,c)],['Y-intercept',pt(0,c)],
      ['X-intercept', m ? pt(xi,0) : c.n ? 'none' : 'every point'],['Roots', m ? `x = ${M.fmt(xi)}` : c.n ? 'none' : 'all real x'],['Domain','all real numbers'],['Range', m ? 'all real numbers' : `y = ${M.fmt(c)}`],['Vertex','none (straight line)']];
    obs.push(m > 0 ? `${term('Positive Slope')}: an increasing function.` : m < 0 ? `${term('Negative Slope')}: a decreasing function.` : 'Zero slope: a constant, horizontal line.');
    if (m) { const steep = M.cmp(m > 0 ? b : M.neg(b), M.Q(1)); obs.push(steep > 0 ? 'Steeper than y = x.' : steep < 0 ? 'Flatter than y = x.' : 'Same steepness as y = x.'); }
  }
  if (!e.vertical) {
    const seen = new Set();
    /* the sign of x and y is fixed between neighbouring critical points */
    const marks = [M.Q(0)];
    if (a.n) { marks.push(M.quad(a,b,c).h); M.exactRoots(a,b,c).forEach(r => marks.push(r.q ?? M.Q(r.x))); } else if (b.n) marks.push(M.div(M.neg(c), b));
    marks.sort(M.cmp);
    const tests = [M.sub(marks[0], M.Q(1)), M.add(marks.at(-1), M.Q(1))];
    marks.slice(1).forEach((v, i) => tests.push(M.div(M.add(v, marks[i]), M.Q(2))));
    tests.forEach(x => { const xs = M.sgn(x), ys = M.sgn(at(x)); if (xs && ys) seen.add(xs > 0 ? (ys > 0 ? 'I' : 'IV') : (ys > 0 ? 'II' : 'III')); });
    rows.push(['Quadrant', ['I','II','III','IV'].filter(q => seen.has(q)).join(', ') || 'none (lies on an axis)']);
    rows.push(['Independent Variable','x'],['Dependent Variable','y']);
  }
  const points = L.xs.map(x => e.vertical ? pt(e.k,x) : pt(x,at(x))).join(', ');
  rows.push(['Coordinate Point', points]);
  return dlist(rows) + `<h3>Observations</h3><ul>${obs.map(o => `<li>${o}</li>`).join('')}</ul><details><summary>All key terms</summary>${Object.entries(TERMS).map(([k,v]) => `<p class="small"><strong>${k}.</strong> ${v}</p>`).join('')}</details>`;
}
function renderStepList() {
  const s = L.result.steps, n = Math.min(L.shown, s.length);
  $('steps').innerHTML = renderSteps(s.slice(0,n));
  $('stepCount').textContent = `Step ${n} of ${s.length}`;
  $('prev').disabled = n <= 1; $('next').disabled = n >= s.length;
  const done = n >= s.length, r = L.result;
  let text = '';
  if (r.all) text = 'All real numbers are solutions';
  else if (!r.roots.length) text = 'No real solution';
  else if (L.e.vertical) text = 'x = ' + M.fmt(L.e.k);
  else {
    const list = r.exact, both = list.some(v => v.rounded);
    const exact = list.map(v => `x = ${v.exact}`).join(', ') + (list.length === 1 && L.e.degree === 2 ? ' (repeated)' : '');
    text = both ? `Exact: ${exact}<br>Approximate: ${list.map(v => `x ≈ ${M.approxOf(list, v)}`).join(', ')}` : 'Solutions: ' + exact;
  }
  $('answer').innerHTML = done && !r.stuck ? `<span class="good">${text}</span>` : '';
}
function update() {
  const e = L.e;
  $('mLin').setAttribute('aria-pressed', L.mode === 'linear'); $('mQuad').setAttribute('aria-pressed', L.mode === 'quadratic');
  const kind = e.vertical ? 'Vertical line (not a function)' : (e.degree === 2 ? 'Quadratic ' : 'Linear ') + (e.isFunction ? 'Function' : 'Equation');
  $('current').innerHTML = `${e.isFunction ? 'y = ' + M.show(e.R) : M.show(e.L) + ' = ' + M.show(e.R)}<div class="small">${TERMS[kind] ? term(kind) : kind}</div>`;
  $('methodRow').hidden = e.degree !== 2;
  $('parBox').hidden = e.degree === 2 || e.vertical;
  $('par').setAttribute('aria-pressed', L.par);
  $('parNote').innerHTML = L.par && e.degree < 2 && !e.vertical ? `${term('Parallel Lines')}: y = ${M.polyText([M.add(e.p[0] || M.Q(0), M.Q(+$('parK').value || 0)), e.p[1]||0])} has the same slope.` : '';
  L.result = M.solve(e, $('method').value);
  renderStepList();
  $('tab-table').innerHTML = tableHTML(); $('tab-props').innerHTML = propsHTML();
  sliderNote(); xNote();
  drawLab();
}
/* coefficient sliders shared by lab and simulations */
function sliders(box, prefix, defs, onChange) {
  box.innerHTML = defs.map(([n,v,min,max,step,label]) => `<div><label class="small" for="${prefix}${n}">${label || ''}</label><div class="coef"><span>${n}</span><input type="range" id="${prefix}${n}r" aria-label="${n} slider" min="${Math.min(min,M.toNumber(M.Q(v)))}" max="${Math.max(max,M.toNumber(M.Q(v)))}" step="${step}" value="${M.toNumber(M.Q(v))}"><input type="number" id="${prefix}${n}" step="any" value="${M.terminating(M.Q(v)) ?? M.toNumber(M.Q(v))}"></div></div>`).join('');
  const values = Object.fromEntries(defs.map(([n, v]) => [n, M.Q(v)]));
  defs.forEach(([n]) => {
    const r = $(prefix+n+'r'), i = $(prefix+n);
    const fire = from => {
      const v = parseFloat(from.value); if (!isFinite(v) || Math.abs(v) > 1e6) return;
      (from === r ? i : r).value = from.value;
      values[n] = M.Q(from.value);               // the typed digits, not a rounded copy
      onChange({...values});
    };
    r.addEventListener('input', () => fire(r)); i.addEventListener('input', () => fire(i));
  });
}
function coefControls() {
  const e = L.e, [c = M.Q(0), b = M.Q(0), a = M.Q(0)] = e.p;
  const apply = text => { $('eqInput').value = text; setEquation(text, {fit:false, keepInput:true}); };
  if (e.vertical) sliders($('coefs'), 'k_', [['k',e.k,-10,10,0.5,'Vertical line x = k']], v => apply(`x = ${raw(v.k)}`));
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
  for (const p of parts) { let v; try { const q = M.poly(M.parseExpr(p)); if (q.length > 1 || !(Math.abs(M.toNumber(q[0])) <= 1e5)) throw 0; v = q[0]; } catch { throw new Error(`“${p}” is not a valid x-value.`); } out.push(v); }
  if (!out.length || out.length > 20) throw new Error('Enter between 1 and 20 x-values.');
  return out;
}
$('eqForm').addEventListener('submit', ev => { ev.preventDefault(); let xs; try { xs = readX(); } catch (err) { $('eqError').textContent = err.message; return; } L.xs = xs; L.appliedX = $('xInput').value.replace(/\s/g, ''); setEquation($('eqInput').value); });
$('xInput').oninput = xNote;
$('reset').onclick = () => { L.pins = []; L.par = false; L.xs = DEFAULT_X(); $('xInput').value = '0, 1, 2, 3'; L.appliedX = '0,1,2,3'; $('parK').value = 4; $('method').value = 'formula'; graph.v.yaw = -0.22; graph.v.pitch = 0.42; graph.labels = true; $('labels').setAttribute('aria-pressed','true'); setEquation(DEFAULTS[L.mode]); };
$('mLin').onclick = () => { L.mode = 'linear'; setEquation(DEFAULTS.linear); };
$('mQuad').onclick = () => { L.mode = 'quadratic'; setEquation(DEFAULTS.quadratic); };
$('chips').onclick = e => { const q = e.target.dataset.q; if (q) setEquation(q); };
$('method').onchange = () => { L.shown = 1; L.result = M.solve(L.e, $('method').value); renderStepList(); };
$('next').onclick = () => { L.shown++; renderStepList(); };
$('prev').onclick = () => { L.shown = Math.min(L.shown, L.result.steps.length) - 1; renderStepList(); };
$('all').onclick = () => { L.shown = 99; renderStepList(); };
$('restart').onclick = () => { L.shown = 1; renderStepList(); };
$('pin').onclick = () => {
  const p = M.numbers(L.e.p), used = L.pins.map(x => x.color), [color, dash] = PIN_STYLES.find(s => !used.includes(s[0])) || PIN_STYLES.find(s => s[0] === L.pins[0].color);
  if (L.pins.length === 4) L.pins.shift();
  L.pins.push({label:eqLabel(L.e), color, dash, curve:L.e.vertical ? {vertical:M.toNumber(L.e.k)} : {f:x => M.evalP(p,x)}}); drawLab();
};
$('unpin').onclick = () => { L.pins = []; drawLab(); };
$('par').onclick = () => { L.par = !L.par; update(); };
$('parK').oninput = () => update();
const view = (yaw, pitch) => { graph.v.yaw = yaw; graph.v.pitch = pitch; graph.draw(); };
graph.onView = viewStatus;
L.appliedX = '0,1,2,3';
$('tilt3d').onclick = () => view(-0.22, 0.42);
$('flat').onclick = () => view(0, 0);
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
