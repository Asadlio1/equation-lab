/* Core maths: safe parser, polynomials, solvers. No eval anywhere. */
const M = (() => {
const EPS = 1e-10;
const clean = n => Math.abs(n) < EPS ? 0 : (Math.abs(n - Math.round(n)) < 1e-9 ? Math.round(n) : n);
function frac(n, maxD = 1000) {
  for (let q = 1; q <= maxD; q++) { const p = Math.round(n * q); if (Math.abs(n - p / q) < 1e-11 * Math.max(1, Math.abs(n))) return [p, q]; }
  return null;
}
const dec = (n, d = 4) => { const v = +(+n).toFixed(d); return String(Object.is(v, -0) ? 0 : v).replace(/^-/, '−'); };
function fmt(n) {
  n = clean(n);
  const f = frac(n, 1000);
  if (!f) return dec(n);
  const [p, q] = f;
  if (q === 1) return String(p).replace('-', '−');
  if ([2,4,5,8,10,20,25,50,100].includes(q)) return dec(n);
  return (p < 0 ? '−' : '') + Math.abs(p) + '/' + q;
}
const approx = n => Math.abs(n - +n.toFixed(4)) > 1e-9;
const paren = n => n < 0 || fmt(n).includes('/') ? `(${fmt(n)})` : fmt(n);

/* ---------- parser ---------- */
function tokenize(s) {
  s = s.replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/²/g, '^2').replace(/X/g, 'x');
  const out = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
    if (m) { out.push({t:'num', v: parseFloat(m[0])}); i += m[0].length; continue; }
    if (c === 'x') out.push({t:'x'});
    else if ('+-*/^()'.includes(c)) out.push({t:c});
    else throw new Error(`“${c}” is not allowed. Use numbers, x, + − * / ^ and brackets.`);
    i++;
  }
  return out;
}
function parseExpr(src) {
  const tk = tokenize(src); let i = 0, depth = 0;
  if (!tk.length) throw new Error('One side of the equation is empty.');
  const peek = () => tk[i] && tk[i].t;
  function sum() {
    let n = product();
    while (peek() === '+' || peek() === '-') { const op = tk[i++].t; n = {op, l:n, r:product()}; }
    return n;
  }
  function product() {
    let n = unary();
    for (;;) {
      const p = peek();
      if (p === '*' || p === '/') { i++; n = {op:p, l:n, r:unary()}; }
      else if (p === 'num' || p === 'x' || p === '(') {
        if (p === 'num' && tk[i-1].t === 'num') throw new Error('Two numbers in a row. Add an operator between them.');
        n = {op:'*', l:n, r:power()};
      } else return n;
    }
  }
  function unary() {
    if (++depth > 60) throw new Error('That expression is too deeply nested.');
    let n;
    if (peek() === '-') { i++; n = {op:'neg', l:unary()}; }
    else if (peek() === '+') { i++; n = unary(); }
    else n = power();
    depth--; return n;
  }
  function power() {
    let n = atom();
    if (peek() === '^') {
      i++;
      const e = tk[i++];
      if (!e || e.t !== 'num' || !Number.isInteger(e.v) || e.v > 4) throw new Error('Exponents must be whole numbers, such as x^2.');
      n = {op:'^', l:n, e:e.v};
    }
    return n;
  }
  function atom() {
    const t = tk[i++];
    if (!t) throw new Error('The expression ends too soon.');
    if (t.t === 'num') return {op:'num', v:t.v};
    if (t.t === 'x') return {op:'x'};
    if (t.t === '(') { const n = sum(); if (!tk[i] || tk[i].t !== ')') throw new Error('A closing bracket is missing.'); i++; return {op:'grp', l:n}; }
    throw new Error(`Unexpected “${t.t}”.`);
  }
  const tree = sum();
  if (i < tk.length) throw new Error(`Unexpected “${tk[i].t === 'num' ? tk[i].v : tk[i].t}”.`);
  return tree;
}
/* polynomial = [c0, c1, c2, ...] */
const trim = p => { p = p.map(v => Math.abs(v) < EPS ? 0 : v); while (p.length > 1 && !p[p.length-1]) p.pop(); return p; };
const add = (a, b, s = 1) => trim(Array.from({length: Math.max(a.length, b.length)}, (_, i) => (a[i]||0) + s*(b[i]||0)));
function mul(a, b) {
  if (a.length + b.length > 10) throw new Error('The degree is too high. Only linear and quadratic are supported.');
  const r = Array(a.length + b.length - 1).fill(0);
  a.forEach((x, i) => b.forEach((y, j) => r[i+j] += x*y));
  return trim(r);
}
function poly(n) {
  switch (n.op) {
    case 'num': return [n.v];
    case 'x': return [0, 1];
    case 'grp': return poly(n.l);
    case 'neg': return mul([-1], poly(n.l));
    case '+': return add(poly(n.l), poly(n.r));
    case '-': return add(poly(n.l), poly(n.r), -1);
    case '*': return mul(poly(n.l), poly(n.r));
    case '/': { const d = poly(n.r); if (d.length > 1) throw new Error('Dividing by x is not supported.'); if (!d[0]) throw new Error('Division by zero.'); return trim(poly(n.l).map(v => v / d[0])); }
    case '^': { let r = [1]; const b = poly(n.l); for (let k = 0; k < n.e; k++) r = mul(r, b); return r; }
  }
}
function show(n) {
  switch (n.op) {
    case 'num': return dec(n.v, 8);
    case 'x': return 'x';
    case 'grp': return `(${show(n.l)})`;
    case 'neg': return '−' + show(n.l);
    case '+': return `${show(n.l)} + ${show(n.r)}`;
    case '-': return `${show(n.l)} − ${show(n.r)}`;
    case '*': { const a = show(n.l), b = show(n.r); return /^[x(]/.test(b) ? a + b : `${a} × ${b}`; }
    case '/': return `${show(n.l)} / ${show(n.r)}`;
    case '^': return show(n.l) + (n.e === 2 ? '²' : '^' + n.e);
  }
}
/* text of a polynomial, highest power first */
function polyText(p) {
  let s = '';
  for (let k = p.length - 1; k >= 0; k--) {
    const c = clean(p[k] || 0); if (!c) continue;
    const mag = Math.abs(c), v = k === 0 ? '' : k === 1 ? 'x' : 'x²';
    let m = fmt(mag);
    if (v && mag === 1) m = ''; else if (v && m.includes('/')) m = `(${m})`;
    s += s ? (c < 0 ? ' − ' : ' + ') : (c < 0 ? '−' : '');
    s += m + v;
  }
  return s || '0';
}
const evalP = (p, x) => p.reduceRight((acc, c) => acc * x + c, 0);

/* ---------- equation / function ---------- */
function analyse(text) {
  if (!text || !text.trim()) throw new Error('Type an equation first, for example y = 2x + 3.');
  if (text.length > 100) throw new Error('Please keep the equation under 100 characters.');
  const parts = text.split('=');
  if (parts.length > 2) throw new Error('Use only one “=” sign.');
  let [l, r] = parts, isFunction = false;
  if (r === undefined) { r = l; l = 'y'; }
  if (/^\s*(y|[fPh]\s*\(\s*[xX]\s*\))\s*$/.test(l)) isFunction = true;
  const R = parseExpr(r), pr = poly(R);
  const L = isFunction ? null : parseExpr(l), pl = isFunction ? [0] : poly(L);
  if (!isFunction && L.op === 'x' && pr.length === 1) return {vertical: true, k: pr[0], degree: 1, L, R, pl, pr, p: [-pr[0], 1], isFunction: false};
  const p = isFunction ? pr : add(pl, pr, -1);
  if ([...pl, ...pr].some(v => !isFinite(v) || Math.abs(v) > 1e6)) throw new Error('Please use numbers no larger than 1,000,000.');
  if (p.length > 3) throw new Error('That has degree ' + (p.length-1) + '. Only linear and quadratic are supported.');
  return {vertical: false, isFunction, L, R, pl, pr, p, degree: p.length - 1};
}
function quad(a, b, c) {
  let D = b*b - 4*a*c;
  if (Math.abs(D) <= 1e-10 * Math.max(b*b, Math.abs(4*a*c))) D = 0;
  let roots = [];
  if (D === 0) roots = [clean(-b / (2*a))];
  else if (D > 0) { const q = -(b + (b < 0 ? -1 : 1) * Math.sqrt(D)) / 2; roots = [clean(q/a), clean(c/q)].sort((x, y) => x - y); }
  const h = clean(-b / (2*a)), k = clean(c - b*b / (4*a));
  return {D: clean(D), roots, h, k};
}

/* ---------- step-by-step ---------- */
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const step = (title, why, math) => ({title, why, math: [].concat(math)});
function expansions(n, out = []) {
  if (!n) return out;
  if (n.op === '*' || n.op === 'neg' || n.op === '^') {
    const hasSum = m => m && m.op === 'grp' && poly(m).length > 1;
    if (hasSum(n.l) || hasSum(n.r)) out.push(`${show(n)} = ${polyText(poly(n))}`);
  }
  expansions(n.l, out); expansions(n.r, out); return out;
}
function opening(e) {
  const orig = e.isFunction ? `y = ${show(e.R)}` : `${show(e.L)} = ${show(e.R)}`;
  const s = [step('Original ' + (e.isFunction ? 'function' : 'equation'),
    e.degree === 0 ? (e.isFunction ? 'A constant linear function: the output never changes, so the slope is zero.' : 'After simplifying, x cancels out. Watch what statement is left.') : `This is a ${e.degree === 2 ? 'quadratic' : 'linear'} ${e.isFunction ? 'function' : 'equation'}: the highest exponent of x (after simplifying) is ${e.degree}.`, orig)];
  if (e.isFunction) {
    s.push(step('Set y = 0', 'The x-intercepts (roots) are the inputs that give an output of zero.', `${show(e.R)} = 0`));
    const ex = expansions(e.R);
    if (ex.length) s.push(step('Expand the brackets', 'Multiply out so that like terms can be combined.', ex));
    if (show(e.R) !== polyText(e.pr)) s.push(step('Collect like terms', 'Adding terms with the same power of x gives a simpler, equal expression.', `${polyText(e.pr)} = 0`));
  } else {
    const ex = expansions(e.L).concat(expansions(e.R));
    if (ex.length) s.push(step('Expand the brackets', 'The distributive property multiplies every term inside a bracket.', ex));
    const simple = `${polyText(e.pl)} = ${polyText(e.pr)}`;
    if (simple !== orig) s.push(step('Simplify each side', 'Combine like terms on the left and on the right separately.', simple));
  }
  return s;
}
function verify(e, roots) {
  const lines = [];
  roots.forEach(x => {
    const L = e.isFunction ? 0 : evalP(e.pl, x), R = evalP(e.pr, x), ap = approx(x);
    const sub = t => t.replace(/(\d)x/g, `$1(${fmt(x)})`).replace(/x/g, `(${ap ? '≈' + dec(x) : fmt(x)})`);
    const lt = e.isFunction ? '0' : show(e.L), rt = show(e.R);
    lines.push(`x = ${ap ? '≈ ' + dec(x) : fmt(x)}:  ${e.isFunction ? sub(rt) + ' = 0' : sub(lt) + ' = ' + sub(rt)}`);
    lines.push(e.isFunction ? `output ${ap?'≈':'='} ${dec(R,4)}  ✓` : `left ${ap?'≈':'='} ${dec(L)},  right ${ap?'≈':'='} ${dec(R)}  ✓`);
  });
  return step('Verify by substitution', 'Put each answer back into the original. Both sides must match.', lines);
}
function solveLinear(e) {
  const s = opening(e);
  let [b1 = 0, a1 = 0] = e.isFunction ? e.pr : e.pl, [b2 = 0, a2 = 0] = e.isFunction ? [0] : e.pr;
  const eq = () => `${polyText([b1, a1])} = ${polyText([b2, a2])}`;
  const signed = (n, v = '') => (n < 0 ? 'Add ' : 'Subtract ') + polyText(v ? [0, Math.abs(n)] : [Math.abs(n)]);
  if (a2) {
    const t = polyText([0, Math.abs(a2)]), o = a2 < 0 ? '+' : '−';
    const before = `${polyText([b1,a1])} ${o} ${t} = ${polyText([b2,a2])} ${o} ${t}`;
    a1 = clean(a1 - a2); const k = a2; a2 = 0;
    s.push(step(signed(k, 'x') + ' on both sides', 'This gathers the variable terms on one side. Doing the same to both sides keeps the balance.', [before, eq()]));
  }
  if (!a1) {
    const same = Math.abs(b1 - b2) < EPS;
    s.push(step(same ? 'Infinitely many solutions' : 'No solution', same ? 'The variable cancels and the statement left is true, so every real x works.' : 'The variable cancels and the statement left is false, so no x can work.', `${fmt(b1)} ${same ? '=' : '≠'} ${fmt(b2)}`));
    return {steps: s, roots: [], all: same};
  }
  if (b1) {
    const t = fmt(Math.abs(b1)), o = b1 < 0 ? '+' : '−';
    const before = `${polyText([b1,a1])} ${o} ${t} = ${fmt(b2)} ${o} ${t}`;
    const k = b1; b2 = clean(b2 - b1); b1 = 0;
    s.push(step(signed(k) + ' on both sides', 'This undoes the constant beside the variable term and leaves the x term alone.', [before, eq()]));
  }
  const x = clean(b2 / a1);
  if (a1 !== 1) {
    const f = frac(a1);
    if (f && Math.abs(f[0]) === 1) s.push(step(`Multiply both sides by ${fmt(1/a1)}`, 'x is being divided, so multiplying undoes the division.', [`(${polyText([0,a1])}) × ${paren(clean(1/a1))} = ${fmt(b2)} × ${paren(clean(1/a1))}`, `x = ${fmt(x)}`]));
    else s.push(step(`Divide both sides by ${fmt(a1)}`, 'x is multiplied by its coefficient, so dividing by it leaves x by itself.', [`${polyText([0,a1])} / ${paren(a1)} = ${fmt(b2)} / ${paren(a1)}`, `x = ${fmt(x)}`]));
  } else if (s[s.length-1].math.at(-1) !== `x = ${fmt(x)}`) s.push(step('Read the solution', 'x is now by itself.', `x = ${fmt(x)}`));
  s.push(verify(e, [x]));
  return {steps: s, roots: [x]};
}
function surd(n) { let k = 1; for (let i = Math.floor(Math.sqrt(n)); i > 1; i--) if (n % (i*i) === 0) { k = i; break; } return [k, n / (k*k)]; }
const isSq = n => n >= 0 && Math.abs(Math.sqrt(n) - Math.round(Math.sqrt(n))) < 1e-9;
const rootsText = r => r.map(x => `x = ${approx(x) ? '≈ ' + dec(x) : fmt(x)}`).join('   or   ');

function standardise(e) {
  const s = opening(e);
  let [c = 0, b = 0, a] = e.p;
  const std = () => `${polyText([c,b,a])} = 0`;
  if (!e.isFunction && !(e.pr.length === 1 && !e.pr[0]))
    s.push(step('Move everything to the left side', 'Subtract the right side from both sides to reach the standard form ax² + bx + c = 0.', [`${polyText(e.pl)} − (${polyText(e.pr)}) = 0`, std()]));
  const fs = [a,b,c].map(v => frac(v));
  if (fs.every(Boolean)) {
    const L = fs.reduce((m, f) => m * f[1] / gcd(m, f[1]), 1);
    let ints = [a,b,c].map(v => Math.round(v * L));
    const g = ints.reduce((m, v) => gcd(m, v), 0) || 1;
    const k = (ints[0] < 0 ? -1 : 1) * L / g;
    if (k !== 1 && L <= 1e6) {
      [a,b,c] = ints.map(v => clean(v / g * (ints[0] < 0 ? -1 : 1)));
      s.push(step(`Multiply both sides by ${fmt(k)}`, 'This makes the coefficients small whole numbers with a positive x². Zero times any number is still zero, so the solutions do not change.', std()));
    }
  }
  return {s, a, b, c};
}
function solveQuadratic(e, method) {
  const {s, a, b, c} = standardise(e);
  const q = quad(a, b, c);
  const done = () => { if (q.roots.length) s.push(verify(e, q.roots)); return {steps: s, roots: q.roots}; };
  const none = why => { s.push(step('No real roots', why, 'The parabola does not cross the x-axis.')); return {steps: s, roots: []}; };
  const ints = [a,b,c].every(Number.isInteger);

  if (method === 'factor') {
    if (q.D < 0) return none(`D = b² − 4ac = ${fmt(q.D)} is negative, so there are no real factors.`);
    if (!ints || !isSq(q.D)) { s.push(step('Factoring does not work neatly here', `D = ${fmt(q.D)} is not a perfect square, so there are no whole-number factors. Use the quadratic formula or completing the square.`, `D = ${fmt(q.D)}`)); return {steps: s, roots: q.roots, stuck: true}; }
    if (!c) {
      s.push(step('Take out the common factor x', 'Every term contains x.', `x(${polyText([b,a])}) = 0`));
      s.push(step('Use the zero product property', 'If a product is 0, at least one factor is 0.', [`x = 0   or   ${polyText([b,a])} = 0`, rootsText(q.roots)]));
      return done();
    }
    const r = Math.round(Math.sqrt(q.D)), p = (b + r) / 2, w = (b - r) / 2;
    s.push(step('Find two numbers', `They must multiply to a × c = ${fmt(a*c)} and add to b = ${fmt(b)}.`, [`${paren(p)} × ${paren(w)} = ${fmt(a*c)}`, `${paren(p)} + ${paren(w)} = ${fmt(b)}`]));
    const t = (n, v) => `${n < 0 ? '−' : '+'} ${Math.abs(n) === 1 && v ? '' : fmt(Math.abs(n))}${v}`;
    s.push(step('Split the middle term', 'Rewriting bx as two terms allows grouping.', `${polyText([0,0,a])} ${t(p,'x')} ${t(w,'x')} ${t(c,'')} = 0`));
    const g1 = gcd(a, p), in1 = [p/g1, a/g1];
    const g2 = w / in1[1];
    s.push(step('Factor each pair', 'Both pairs must leave the same bracket.', `${polyText([0,g1])}(${polyText(in1)}) ${t(g2,'')}(${polyText(in1)}) = 0`));
    const f2 = [g2, g1];
    s.push(step('Factorization', 'Take out the shared bracket.', `(${polyText(in1)})(${polyText(f2)}) = 0`));
    s.push(step('Use the zero product property', 'If a product is 0, at least one factor is 0.', [`${polyText(in1)} = 0   or   ${polyText(f2)} = 0`, rootsText(q.roots)]));
    return done();
  }
  if (method === 'sqrt') {
    const sq = !e.isFunction && e.L.op === '^' && e.L.e === 2 && e.pr.length === 1 && poly(e.L.l).length === 2;
    if (sq) {
      s.length = 1;
      const [m0 = 0, m1] = poly(e.L.l), k = e.pr[0];
      if (k < 0) return none('A square is never negative for real numbers.');
      const rt = Math.sqrt(k), t = approx(rt) ? `√${fmt(k)}` : fmt(rt);
      s.push(step('Take the square root of both sides', 'A positive number has a positive and a negative square root.', `${polyText([m0,m1])} = ±${t}`));
      const xs = [...new Set([clean((-rt-m0)/m1), clean((rt-m0)/m1)])].sort((x,y)=>x-y);
      s.push(step('Solve both linear equations', 'Treat the + and − cases separately.', rootsText(xs)));
    } else {
      if (b) { s.push(step('The direct square root method does not apply', 'It needs an equation with no x term, or a squared bracket such as (x − 3)² = 16. Choose “Completing the square” to create that form.', `b = ${fmt(b)} ≠ 0`)); return {steps: s, roots: q.roots, stuck: true}; }
      const k = clean(-c / a);
      if (c) s.push(step((c < 0 ? 'Add ' : 'Subtract ') + fmt(Math.abs(c)) + ' on both sides', 'Isolate the x² term.', `${polyText([0,0,a])} = ${fmt(-c)}`));
      if (a !== 1) s.push(step(`Divide both sides by ${fmt(a)}`, 'Leave x² by itself.', `x² = ${fmt(k)}`));
      if (k < 0) return none('x² cannot be negative for a real number x.');
      s.push(step('Take the square root of both sides', 'Include both signs, because (−n)² = n².', [`x = ±√${paren(k)}`, rootsText(q.roots)]));
    }
    return done();
  }
  if (method === 'square') {
    const B = clean(b/a), C = clean(c/a), half = clean(B/2), add2 = clean(half*half), K = clean(add2 - C);
    if (a !== 1) s.push(step(`Divide every term by ${fmt(a)}`, 'Completing the square is simplest when the coefficient of x² is 1.', `${polyText([C,B,1])} = 0`));
    if (C) s.push(step('Move the constant to the right', 'This makes room for the new term.', `${polyText([0,B,1])} = ${fmt(-C)}`));
    if (B) s.push(step(`Add (b/2)² = ${fmt(add2)} to both sides`, `Half of ${fmt(B)} is ${fmt(half)}. Its square completes a perfect square.`, `${polyText([0,B,1])} + ${fmt(add2)} = ${fmt(-C)} + ${fmt(add2)}`));
    const br = B ? `(${polyText([half,1])})²` : 'x²';
    s.push(step('Write the left side as a square', 'x² + 2hx + h² equals (x + h)².', `${br} = ${fmt(K)}`));
    if (K < 0 && q.D !== 0) return none('The square would have to equal a negative number.');
    const rt = Math.sqrt(Math.max(K,0)), t = approx(rt) || !frac(rt) ? `√${paren(K)}` : fmt(rt);
    s.push(step('Take the square root of both sides', 'Both the positive and negative roots work.', `${B ? polyText([half,1]) : 'x'} = ±${t}`));
    s.push(step('Solve for x', B ? `${half < 0 ? 'Add' : 'Subtract'} ${fmt(Math.abs(half))} on both sides.` : 'x is already by itself.', [`x = ${B ? fmt(-half) + ' ± ' : '±'}${t}`, rootsText(q.roots)]));
    return done();
  }
  s.push(step('Identify a, b and c', 'Compare with ax² + bx + c = 0.', `a = ${fmt(a)},  b = ${fmt(b)},  c = ${fmt(c)}`));
  s.push(step('Find the discriminant', 'D tells how many real roots exist before solving.', [`D = b² − 4ac = ${paren(b)}² − 4(${fmt(a)})(${fmt(c)})`, `D = ${fmt(q.D)}  →  ${q.D > 0 ? 'two distinct real roots' : q.D === 0 ? 'one repeated real root' : 'no real roots'}`]));
  if (q.D < 0) return none('√D is not a real number when D is negative.');
  s.push(step('Substitute into the quadratic formula', 'The formula is completing the square done once for every quadratic.', [`x = (−b ± √D) / 2a`, `x = (${fmt(-b)} ± √${fmt(q.D)}) / ${fmt(2*a)}`]));
  const rt = Math.sqrt(q.D);
  let mid;
  if (frac(rt)) mid = `x = (${fmt(-b)} ± ${fmt(rt)}) / ${fmt(2*a)}`;
  else if (Number.isInteger(q.D)) { const [k, m] = surd(q.D); mid = `x = (${fmt(-b)} ± ${k > 1 ? k : ''}√${m}) / ${fmt(2*a)}`; }
  else mid = `√D ≈ ${dec(rt)}`;
  s.push(step('Simplify', q.D ? 'Evaluate the + and − cases.' : '± 0 gives the same value twice, a repeated root.', [mid, rootsText(q.roots)]));
  return done();
}
function solve(e, method = 'formula') {
  if (e.vertical) return {steps: [step('Vertical line', 'x is already by itself. Every point on this line has the same x-value, so its slope is undefined and it is not a function.', `x = ${fmt(e.k)}`)], roots: [e.k]};
  return e.degree === 2 ? solveQuadratic(e, method) : solveLinear(e);
}
return {parseExpr, poly, analyse, quad, solve, evalP, polyText, fmt, dec, frac, clean, paren, show, approx};
})();
if (typeof module !== 'undefined') module.exports = M;
