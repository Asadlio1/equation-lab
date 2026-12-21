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
  const whole = [a, b, c, b*b, 4*a*c].every(Number.isSafeInteger);
  if (!whole && Math.abs(D) <= 1e-10 * Math.max(b*b, Math.abs(4*a*c))) D = 0;
  let roots = [];
  if (D === 0) roots = [clean(-b / (2*a))];
  else if (D > 0) { const q = -(b + (b < 0 ? -1 : 1) * Math.sqrt(D)) / 2; roots = [clean(q/a), clean(c/q)].sort((x, y) => x - y); }
  const h = clean(-b / (2*a)), k = clean(c - b*b / (4*a));
  return {D: clean(D), roots, h, k};
}

/* ---------- exact values ---------- */
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const minus = n => String(n).replace('-', '−');
function surd(n) { let k = 1; for (let i = Math.floor(Math.sqrt(n)); i > 1; i--) if (n % (i*i) === 0) { k = i; break; } return [k, n / (k*k)]; }
/* whole-number fraction p/q in lowest terms */
function ratio(p, q) {
  const g = gcd(p, q) || 1; p /= g; q /= g; if (q < 0) { p = -p; q = -q; }
  const f = frac(p / q); return f ? fmt(p / q) : `${minus(p)}/${q}`;
}
/* exact square root of a non-negative fraction, e.g. √8 → 2√2 */
function sqrtText(K) {
  const f = frac(K, 100000);
  if (!f || f[0] * f[1] > 1e12) return `√${paren(K)}`;
  const [n, d] = f, [k, m] = surd(n * d);
  if (m <= 1) return fmt(Math.sqrt(K));
  const g = gcd(k, d) || 1;
  return `${k/g > 1 ? k/g : ''}√${m}${d/g > 1 ? '/' + d/g : ''}`;
}
/* roots of ax² + bx + c in ascending order, each with its exact form (when it can be found) */
function exactRoots(a, b, c) {
  const roots = quad(a, b, c).roots;
  let exact = [], radical = false;
  const fs = [a, b, c].map(v => frac(v, 100000));
  if (roots.length && fs.every(Boolean)) {
    const L = fs.reduce((m, f) => m * f[1] / gcd(m, f[1]), 1);
    let [A, B, C] = fs.map(f => f[0] * (L / f[1]));
    const g = gcd(gcd(A, B), C) * (A < 0 ? -1 : 1);
    A /= g; B /= g; C /= g;
    const D = B*B - 4*A*C;
    if (Number.isSafeInteger(B*B) && Number.isSafeInteger(4*A*C) && D >= 0 && D <= 1e12) {
      const [k, m] = D ? surd(D) : [0, 1];
      if (m === 1) exact = D ? [ratio(-B - k, 2*A), ratio(-B + k, 2*A)] : [ratio(-B, 2*A)];
      else {
        radical = true;
        const h = gcd(gcd(B, k), 2*A), p = -B / h, r = k / h, d = 2*A / h, t = (r > 1 ? r : '') + '√' + m;
        exact = ['−', '+'].map(sg => {
          const core = p ? `${minus(p)} ${sg} ${t}` : (sg === '−' ? '−' : '') + t;
          return d > 1 ? (p ? `(${core})/${d}` : `${core}/${d}`) : core;
        });
      }
    }
  }
  return roots.map((x, i) => rootInfo(x, exact[i], radical));
}
function rootInfo(x, exact, radical = false) {
  exact = exact ?? (frac(x) ? fmt(x) : null);
  const rounded = radical || approx(x);
  return {x, exact, radical, rounded, text: exact === null ? `≈ ${dec(x)}` : rounded && (radical || exact.includes('/')) ? `${exact} ≈ ${dec(x)}` : exact};
}
/* one line when every root is simple, otherwise separate exact and approximate lines */
function rootLines(list) {
  const needs = r => r.exact !== null && (r.radical || r.exact.includes('/'));
  if (!list.some(needs)) return [list.map(r => `x ${r.exact === null ? '≈ ' + dec(r.x) : '= ' + r.exact}`).join('   or   ')];
  return ['Exact:  ' + list.map(r => `x = ${r.exact}`).join('   or   '), 'Approximate:  ' + list.map(r => `x ≈ ${dec(r.x)}`).join('   or   ')];
}
/* table working: substitute, multiply out, add */
function working(p, x) {
  const [c = 0, b = 0, a = 0] = p;
  const terms = [[a, `(${fmt(x)})²`, x*x], [b, `(${fmt(x)})`, x], [c, '', 1]].filter(t => t[0]);
  if (!terms.length) return ['y = 0'];
  const join = list => list.map(([neg, body], i) => (i ? (neg ? ' − ' : ' + ') : (neg ? '−' : '')) + body).join('');
  const y = clean(evalP(p, x)), values = terms.map(([k, , v]) => clean(k * v));
  const sign = n => frac(n) ? '=' : '≈';
  const lines = [
    'y = ' + join(terms.map(([k, body]) => [k < 0, body ? fmt(Math.abs(k)) + body : fmt(Math.abs(k))])),
    `y ${values.every(v => frac(v)) ? '=' : '≈'} ` + join(values.map(v => [v < 0, fmt(Math.abs(v))])),
    `y ${sign(y)} ${fmt(y)}`
  ];
  return lines.filter((l, i) => l !== lines[i-1]);
}

/* ---------- step-by-step ---------- */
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
    s.push(step('Set y = 0', 'The roots are the inputs that give an output of zero. Real roots are the x-intercepts of the graph.', `${show(e.R)} = 0`));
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
  roots.forEach(r => {
    const x = r.x, L = e.isFunction ? 0 : evalP(e.pl, x), R = evalP(e.pr, x), ap = r.rounded;
    const value = r.exact ?? '≈' + dec(x);
    const sub = t => t.replace(/(\d)x/g, `$1(${value})`).replace(/x/g, `(${value})`);
    const lt = e.isFunction ? '0' : show(e.L), rt = show(e.R);
    lines.push(`x = ${value}:  ${e.isFunction ? sub(rt) + ' = 0' : sub(lt) + ' = ' + sub(rt)}`);
    lines.push(e.isFunction ? `output ${ap?'≈':'='} ${dec(R)}  ✓` : `left ${ap?'≈':'='} ${dec(L)},  right ${ap?'≈':'='} ${dec(R)}  ✓`);
  });
  return step('Verify by substitution', 'Put each answer back into the original. The two sides should agree (decimal checks may differ very slightly because of rounding).', lines);
}
function solveLinear(e) {
  const s = opening(e);
  let [b1 = 0, a1 = 0] = e.isFunction ? e.pr : e.pl, [b2 = 0, a2 = 0] = e.isFunction ? [0] : e.pr;
  const eq = () => `${polyText([b1, a1])} = ${polyText([b2, a2])}`;
  const signed = (n, v = '') => (n < 0 ? 'Add ' : 'Subtract ') + polyText(v ? [0, Math.abs(n)] : [Math.abs(n)]) + (n < 0 ? ' to' : ' from') + ' both sides';
  if (a2) {
    const t = polyText([0, Math.abs(a2)]), o = a2 < 0 ? '+' : '−';
    const before = `${polyText([b1,a1])} ${o} ${t} = ${polyText([b2,a2])} ${o} ${t}`;
    a1 = clean(a1 - a2); const k = a2; a2 = 0;
    s.push(step(signed(k, 'x'), 'This gathers the variable terms on one side. Doing the same to both sides keeps the balance.', [before, eq()]));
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
    s.push(step(signed(k), 'This undoes the constant beside the variable term and leaves the x term alone.', [before, eq()]));
  }
  const x = clean(b2 / a1);
  if (a1 !== 1) {
    const f = frac(a1);
    if (f && Math.abs(f[0]) === 1) s.push(step(`Multiply both sides by ${fmt(1/a1)}`, 'x is being divided, so multiplying undoes the division.', [`(${polyText([0,a1])}) × ${paren(clean(1/a1))} = ${fmt(b2)} × ${paren(clean(1/a1))}`, `x = ${fmt(x)}`]));
    else s.push(step(`Divide both sides by ${fmt(a1)}`, 'x is multiplied by its coefficient, so dividing by it leaves x by itself.', [`${polyText([0,a1])} / ${paren(a1)} = ${fmt(b2)} / ${paren(a1)}`, `x = ${fmt(x)}`]));
  } else if (s[s.length-1].math.at(-1) !== `x = ${fmt(x)}`) s.push(step('Read the solution', 'x is now by itself.', `x = ${fmt(x)}`));
  const info = rootInfo(x);
  if (info.exact !== null && info.exact.includes('/')) s.push(step('Exact and approximate value', 'The fraction is the exact answer. The decimal is rounded.', rootLines([info])));
  s.push(verify(e, [info]));
  return {steps: s, roots: [x], exact: [info]};
}
const isSq = n => n >= 0 && Math.abs(Math.sqrt(n) - Math.round(Math.sqrt(n))) < 1e-9;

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
      s.push(step(`Multiply both sides by ${fmt(k)}`, 'This makes the coefficients whole numbers with a positive x² term. Multiplying both sides by the same non-zero number does not change the solutions.', std()));
    }
  }
  return {s, a, b, c};
}
function solveQuadratic(e, method) {
  const {s, a, b, c} = standardise(e);
  const q = quad(a, b, c);
  const X = exactRoots(a, b, c);
  const result = extra => ({steps: s, roots: q.roots, exact: X, ...extra});
  const done = () => { if (q.roots.length) s.push(verify(e, X)); return result(); };
  const none = why => { s.push(step('No real roots', why, 'The graph does not meet the X-axis, so there are no real solutions.')); return result(); };
  const ints = [a,b,c].every(Number.isInteger);

  if (method === 'factor') {
    if (q.D < 0) return none(`D = b² − 4ac = ${fmt(q.D)} is negative, so there are no real factors.`);
    if (!ints || !isSq(q.D)) { s.push(step('Factoring does not work neatly here', ints ? `D = ${fmt(q.D)} is not a perfect square, so the roots are irrational and the expression does not factor using whole numbers. Use the quadratic formula or completing the square.` : 'These coefficients cannot be written as small whole numbers, so use the quadratic formula.', `D = ${fmt(q.D)}`)); return result({stuck: true}); }
    if (!c) {
      s.push(step('Take out the common factor x', 'Every term contains x.', `x(${polyText([b,a])}) = 0`));
      s.push(step('Use the zero product property', 'If a product is 0, at least one factor is 0.', [`x = 0   or   ${polyText([b,a])} = 0`, ...rootLines(X)]));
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
    s.push(step('Use the zero product property', 'If a product is 0, at least one factor is 0.', [`${polyText(in1)} = 0   or   ${polyText(f2)} = 0`, ...rootLines(X)]));
    return done();
  }
  if (method === 'sqrt') {
    const sq = !e.isFunction && e.L.op === '^' && e.L.e === 2 && e.pr.length === 1 && poly(e.L.l).length === 2;
    if (sq) {
      s.length = 1;
      const [m0 = 0, m1] = poly(e.L.l), k = e.pr[0];
      if (k < 0) return none('A square is never negative for real numbers.');
      s.push(step('Take the square root of both sides', k ? 'A positive number has a positive and a negative square root.' : 'Zero has only one square root.', `${polyText([m0,m1])} = ${k ? '±' + sqrtText(k) : '0'}`));
      s.push(step(k ? 'Solve both linear equations' : 'Solve the linear equation', k ? 'Treat the + and − cases separately.' : 'There is one repeated root.', rootLines(X)));
    } else {
      if (b) { s.push(step('The direct square root method does not apply', 'It needs an equation with no x term, or a squared bracket such as (x − 3)² = 16. Choose “Completing the square” to create that form.', `b = ${fmt(b)} ≠ 0`)); return result({stuck: true}); }
      const k = clean(-c / a);
      if (c) s.push(step((c < 0 ? 'Add ' : 'Subtract ') + fmt(Math.abs(c)) + (c < 0 ? ' to' : ' from') + ' both sides', 'Isolate the x² term.', `${polyText([0,0,a])} = ${fmt(-c)}`));
      if (a !== 1) s.push(step(`Divide both sides by ${fmt(a)}`, 'Leave x² by itself.', `x² = ${fmt(k)}`));
      if (k < 0) return none('x² cannot be negative for a real number x.');
      s.push(step('Take the square root of both sides', 'Include both signs, because (−n)² = n².', [k ? `x = ±${sqrtText(k)}` : 'x = 0', ...rootLines(X)]));
    }
    return done();
  }
  if (method === 'square') {
    const B = clean(b/a), C = clean(c/a), half = clean(B/2), add2 = clean(half*half), K = clean(add2 - C);
    if (a !== 1) s.push(step(`Divide every term by ${fmt(a)}`, 'Completing the square is simplest when the coefficient of x² is 1.', `${polyText([C,B,1])} = 0`));
    if (C) s.push(step('Move the constant to the right', 'This leaves only the x² and x terms on the left.', `${polyText([0,B,1])} = ${fmt(-C)}`));
    if (B) s.push(step(`Add ${fmt(add2)} to both sides`, `Take half of the coefficient of x (half of ${fmt(B)} is ${fmt(half)}) and square it. Adding this makes the left side a perfect square.`, `${polyText([0,B,1])} + ${fmt(add2)} = ${fmt(-C)} + ${fmt(add2)}`));
    const br = B ? `(${polyText([half,1])})²` : 'x²';
    s.push(step('Write the left side as a square', 'x² + 2hx + h² equals (x + h)².', `${br} = ${fmt(K)}`));
    if (K < 0 && q.D !== 0) return none('The square would have to equal a negative number.');
    const zero = q.D === 0, t = zero ? '0' : sqrtText(K);
    s.push(step('Take the square root of both sides', zero ? 'Zero has only one square root, so the root is repeated.' : 'Include both the positive and the negative square root.', `${B ? polyText([half,1]) : 'x'} = ${zero ? '' : '±'}${t}`));
    s.push(step('Solve for x', B ? `${half < 0 ? 'Add' : 'Subtract'} ${fmt(Math.abs(half))} ${half < 0 ? 'to' : 'from'} both sides.` : 'x is already by itself.', [...(zero ? [] : [`x = ${B ? fmt(-half) + ' ± ' : '±'}${t}`]), ...rootLines(X)]));
    return done();
  }
  s.push(step('Identify a, b and c', 'Compare with ax² + bx + c = 0.', `a = ${fmt(a)},  b = ${fmt(b)},  c = ${fmt(c)}`));
  s.push(step('Find the discriminant', 'D tells how many real roots exist before solving.', [`D = b² − 4ac = ${paren(b)}² − 4(${fmt(a)})(${fmt(c)})`, `D = ${fmt(q.D)}  →  ${q.D > 0 ? 'two distinct real roots' : q.D === 0 ? 'one repeated real root' : 'no real roots'}`]));
  if (q.D < 0) return none('√D is not a real number when D is negative.');
  s.push(step('Substitute into the quadratic formula', 'The quadratic formula is derived by completing the square. It provides a general method for solving any quadratic equation.', [`x = (−b ± √D) / 2a`, `x = (${fmt(-b)} ± √${fmt(q.D)}) / ${fmt(2*a)}`]));
  const rt = Math.sqrt(q.D);
  let mid;
  if (frac(rt)) mid = `x = (${fmt(-b)} ± ${fmt(rt)}) / ${fmt(2*a)}`;
  else if (Number.isInteger(q.D)) { const [k, m] = surd(q.D); mid = `x = (${fmt(-b)} ± ${k > 1 ? k : ''}√${m}) / ${fmt(2*a)}`; }
  else mid = `√D ≈ ${dec(rt)}`;
  s.push(step('Simplify', q.D ? 'Simplify the square root, then take the + and − cases.' : 'Adding or subtracting 0 gives the same value, so the root is repeated.', [mid, ...rootLines(X)]));
  return done();
}
function solve(e, method = 'formula') {
  if (e.vertical) return {steps: [step('Vertical line', 'x is already by itself. Every point on this line has the same x-value, so its slope is undefined and it is not a function.', `x = ${fmt(e.k)}`)], roots: [e.k]};
  return e.degree === 2 ? solveQuadratic(e, method) : solveLinear(e);
}
return {parseExpr, poly, analyse, quad, solve, exactRoots, rootInfo, sqrtText, working, show, evalP, polyText, fmt, dec, frac, clean, paren, approx};
})();
if (typeof module !== 'undefined') module.exports = M;
