/* Core maths: safe parser, exact polynomial arithmetic, solvers. No eval anywhere.
   Coefficients are exact fractions of BigInts. Numbers are used only for drawing,
   and rounding happens only when a value is turned into text. */
const M = (() => {

/* ---------- exact fractions ---------- */
const babs = a => a < 0n ? -a : a;
const bgcd = (a, b) => { a = babs(a); b = babs(b); while (b) [a, b] = [b, a % b]; return a; };
function make(n, d = 1n) {
  if (!d) throw new Error('Division by zero.');
  if (d < 0n) { n = -n; d = -d; }
  const g = bgcd(n, d) || 1n;
  return {n: n / g, d: d / g};
}
/* a decimal string such as "0.999999" or "4e-7", read digit for digit */
function fromString(s) {
  const m = /^(-?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(s);
  if (!m || !(m[2] + (m[3] || ''))) throw new Error(`“${s}” is not a number.`);
  const frac = m[3] || '', e = Number(m[4] || 0) - frac.length;
  const n = BigInt((m[1] || '') + (m[2] || '') + frac);
  return e >= 0 ? make(n * 10n ** BigInt(e)) : make(n, 10n ** BigInt(-e));
}
/* accepts a fraction, a decimal string or a number (15 significant digits removes binary noise) */
function Q(v) {
  if (typeof v === 'object') return v;
  if (typeof v === 'string') return fromString(v.trim().replace('−', '-'));
  if (!Number.isFinite(v)) throw new Error('Not a finite number.');
  return fromString(String(Number(v.toPrecision(15))));
}
const add = (a, b) => make(a.n * b.d + b.n * a.d, a.d * b.d);
const neg = a => ({n: -a.n, d: a.d});
const sub = (a, b) => add(a, neg(b));
const mul = (a, b) => make(a.n * b.n, a.d * b.d);
const div = (a, b) => make(a.n * b.d, a.d * b.n);
const sgn = a => a.n > 0n ? 1 : a.n < 0n ? -1 : 0;
const cmp = (a, b) => sgn(sub(a, b));
const eq = (a, b) => a.n === b.n && a.d === b.d;
const abs = a => a.n < 0n ? neg(a) : a;
const ZERO = make(0n), ONE = make(1n);
function toNumber(v) {
  if (typeof v === 'number') return v;
  const x = Number(v.n) / Number(v.d);
  if (Number.isFinite(x) && Number.isSafeInteger(Number(v.n)) && Number.isSafeInteger(Number(v.d))) return x;
  const shift = 10n ** 30n;                       // very long numerators or denominators
  return Number(v.n * shift / v.d) / 1e30;
}

/* ---------- display (the only place where rounding happens) ---------- */
const minusSign = s => String(s).replace('-', '−');
/* the complete decimal expansion, or null when it does not terminate */
function terminating(q) {
  let d = q.d, two = 0, five = 0;
  while (d % 2n === 0n) { d /= 2n; two++; }
  while (d % 5n === 0n) { d /= 5n; five++; }
  const k = Math.max(two, five);
  if (d !== 1n || k > 400) return null;
  let digits = String(babs(q.n) * 10n ** BigInt(k) / q.d).padStart(k + 1, '0');
  if (k) digits = digits.slice(0, -k) + '.' + digits.slice(-k);
  return (q.n < 0n ? '-' : '') + digits;
}
/* a rounded decimal with at least d places, and more when rounding would hide a small difference */
function near(x, d = 4, other) {
  const gap = Math.min(Math.abs(x - Math.round(x)) || Infinity, Math.abs(x) || Infinity);
  let k = d, s;
  for (;; k++) {
    s = x.toFixed(k);
    const noise = 1e-12 * Math.max(1, Math.abs(x));      // floating-point error, not a real difference
    const hidden = gap > noise && gap < 0.5 * 10 ** -d && Math.abs(Number(s) - x) > gap * 0.001;
    const clash = other !== undefined && other !== x && s === other.toFixed(k);
    if (k >= 15 || (!hidden && !clash)) break;
  }
  if (s.includes('.')) s = s.replace(/\.?0+$/, '');
  return minusSign(s === '-0' ? '0' : s);
}
/* exact text: a decimal when it terminates, otherwise a fraction */
function fmt(v) {
  const q = Q(v), t = terminating(q);
  if (t !== null) return minusSign(t);
  const f = `${minusSign(q.n)}/${q.d}`;
  return f.length <= 40 ? f : '≈ ' + near(toNumber(q), 10);
}
const paren = v => { const s = fmt(v); return s.startsWith('−') || s.includes('/') ? `(${s})` : s; };

/* ---------- parser ---------- */
function tokenize(s) {
  s = s.replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/²/g, '^2').replace(/X/g, 'x');
  const out = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
    if (m) { out.push({t:'num', v: parseFloat(m[0]), s: m[0]}); i += m[0].length; continue; }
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
    if (t.t === 'num') return {op:'num', s:t.s};
    if (t.t === 'x') return {op:'x'};
    if (t.t === '(') { const n = sum(); if (!tk[i] || tk[i].t !== ')') throw new Error('A closing bracket is missing.'); i++; return {op:'grp', l:n}; }
    throw new Error(`Unexpected “${t.t}”.`);
  }
  const tree = sum();
  if (i < tk.length) throw new Error(`Unexpected “${tk[i].t === 'num' ? tk[i].v : tk[i].t}”.`);
  return tree;
}
/* polynomial = [c0, c1, c2, ...] of fractions */
const trim = p => { p = p.slice(); while (p.length > 1 && !p[p.length-1].n) p.pop(); return p; };
const padd = (a, b, s = ONE) => trim(Array.from({length: Math.max(a.length, b.length)}, (_, i) => add(a[i] || ZERO, mul(s, b[i] || ZERO))));
function pmul(a, b) {
  if (a.length + b.length > 10) throw new Error('The degree is too high. Only linear and quadratic are supported.');
  const r = Array(a.length + b.length - 1).fill(ZERO);
  a.forEach((x, i) => b.forEach((y, j) => r[i+j] = add(r[i+j], mul(x, y))));
  return trim(r);
}
function poly(n) {
  switch (n.op) {
    case 'num': return [fromString(n.s)];
    case 'x': return [ZERO, ONE];
    case 'grp': return poly(n.l);
    case 'neg': return pmul([neg(ONE)], poly(n.l));
    case '+': return padd(poly(n.l), poly(n.r));
    case '-': return padd(poly(n.l), poly(n.r), neg(ONE));
    case '*': return pmul(poly(n.l), poly(n.r));
    case '/': { const d = poly(n.r); if (d.length > 1) throw new Error('Dividing by x is not supported.'); if (!d[0].n) throw new Error('Division by zero.'); return trim(poly(n.l).map(v => div(v, d[0]))); }
    case '^': { let r = [ONE]; const b = poly(n.l); for (let k = 0; k < n.e; k++) r = pmul(r, b); return r; }
  }
}
function show(n) {
  switch (n.op) {
    case 'num': return fmt(fromString(n.s));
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
    const c = Q(p[k] || 0); if (!c.n) continue;
    const mag = abs(c), v = k === 0 ? '' : k === 1 ? 'x' : 'x²';
    let m = fmt(mag);
    if (v && eq(mag, ONE)) m = ''; else if (v && m.includes('/')) m = `(${m})`;
    s += s ? (c.n < 0n ? ' − ' : ' + ') : (c.n < 0n ? '−' : '');
    s += m + v;
  }
  return s || '0';
}
/* exact value of the polynomial at x */
const evalQ = (p, x) => { const at = Q(x); return p.reduceRight((acc, c) => add(mul(acc, at), Q(c)), ZERO); };
/* decimal value, for drawing only */
const evalP = (p, x) => p.reduceRight((acc, c) => acc * x + toNumber(c), 0);
const numbers = p => p.map(toNumber);

/* ---------- equation / function ---------- */
function analyse(text) {
  if (!text || !text.trim()) throw new Error('Type an equation first, for example y = 2x + 3.');
  if (text.length > 200) throw new Error('Please keep the equation under 200 characters.');
  const parts = text.split('=');
  if (parts.length > 2) throw new Error('Use only one “=” sign.');
  let [l, r] = parts, isFunction = false;
  if (r === undefined) { r = l; l = 'y'; }
  if (/^\s*(y|[fPh]\s*\(\s*[xX]\s*\))\s*$/.test(l)) isFunction = true;
  const R = parseExpr(r), pr = poly(R);
  const L = isFunction ? null : parseExpr(l), pl = isFunction ? [ZERO] : poly(L);
  if ([...pl, ...pr].some(v => !(Math.abs(toNumber(v)) <= 1e6))) throw new Error('Please use numbers no larger than 1,000,000.');
  if (!isFunction && L.op === 'x' && pr.length === 1) return {vertical: true, k: pr[0], degree: 1, L, R, pl, pr, p: [neg(pr[0]), ONE], isFunction: false};
  const p = isFunction ? pr : padd(pl, pr, neg(ONE));
  if (p.length > 3) throw new Error('That has degree ' + (p.length-1) + '. Only linear and quadratic are supported.');
  return {vertical: false, isFunction, L, R, pl, pr, p, degree: p.length - 1};
}

/* ---------- roots and surds ---------- */
function isqrt(n) {
  if (n < 2n) return n;
  let x = 1n << BigInt((n.toString(2).length >> 1) + 1), y = (x + n / x) >> 1n;
  while (y < x) { x = y; y = (x + n / x) >> 1n; }
  return x;
}
const isSquare = n => n >= 0n && isqrt(n) ** 2n === n;
/* n = k² × m */
function surd(n) {
  let k = 1n, m = n;
  for (let i = 2n; i <= 100000n && i * i <= m; i++) while (m % (i * i) === 0n) { m /= i * i; k *= i; }
  if (m > 1n && isSquare(m)) { k *= isqrt(m); m = 1n; }
  return [k, m];
}
/* exact square root of a non-negative fraction, e.g. √8 → 2√2 */
function sqrtText(v) {
  const q = Q(v); if (!q.n) return '0';
  const [k, m] = surd(q.n * q.d);
  if (m === 1n) return fmt(make(k, q.d));
  const g = bgcd(k, q.d);
  return `${k / g > 1n ? k / g : ''}√${m}${q.d / g > 1n ? '/' + q.d / g : ''}`;
}
function rootInfo(value, radical = false, exactText, x) {
  const q = radical ? null : Q(value);
  x = x ?? toNumber(q);
  const exact = radical ? exactText : fmt(q);
  const rounded = radical || terminating(q) === null;
  const text = rounded && !exact.startsWith('≈') ? `${exact} ≈ ${near(x)}` : exact;
  return {x, q, exact, radical, rounded, text};
}
/* roots of ax² + bx + c in ascending order, exact: fractions, or radicals when irrational */
function exactRoots(a, b, c) {
  [a, b, c] = [Q(a), Q(b), Q(c)];
  const D = sub(mul(b, b), mul(make(4n), mul(a, c)));
  if (D.n < 0n) return [];
  if (!D.n) return [rootInfo(div(neg(b), mul(make(2n), a)))];
  if (isSquare(D.n) && isSquare(D.d)) {
    const rt = make(isqrt(D.n), isqrt(D.d)), den = mul(make(2n), a);
    return [div(sub(neg(b), rt), den), div(add(neg(b), rt), den)].sort(cmp).map(r => rootInfo(r));
  }
  /* irrational: write as (p ± r√m) / d with whole numbers */
  const L = [a, b, c].reduce((m, v) => m * v.d / bgcd(m, v.d), 1n);
  let [A, B, C] = [a, b, c].map(v => v.n * (L / v.d));
  const g = bgcd(bgcd(A, B), C) * (A < 0n ? -1n : 1n);
  A /= g; B /= g; C /= g;
  const [k, m] = surd(B*B - 4n*A*C);
  const h = bgcd(bgcd(B, k), 2n*A), p = -B / h, r = k / h, d = 2n * A / h, t = (r > 1n ? r : '') + '√' + m;
  /* decimal values by the stable form of the formula */
  const an = toNumber(a), bn = toNumber(b), s = -(bn + (bn < 0 ? -1 : 1) * Math.sqrt(toNumber(D))) / 2;
  const xs = [s / an, toNumber(c) / s].sort((u, v) => u - v);
  return ['−', '+'].map((sg, i) => {
    const core = p ? `${minusSign(p)} ${sg} ${t}` : (sg === '−' ? '−' : '') + t;
    return rootInfo(null, true, d > 1n ? (p ? `(${core})/${d}` : `${core}/${d}`) : core, xs[i]);
  });
}
/* D, h and k are exact fractions; roots are decimals for drawing and counting */
function quad(a, b, c) {
  [a, b, c] = [Q(a), Q(b), Q(c)];
  const D = sub(mul(b, b), mul(make(4n), mul(a, c)));
  const h = div(neg(b), mul(make(2n), a)), k = sub(c, div(mul(b, b), mul(make(4n), a)));
  return {D, h, k, roots: exactRoots(a, b, c).map(r => r.x)};
}
/* a decimal, told apart from the other root when the two are close */
const approxOf = (list, r) => near(r.x, 4, list.find(o => o !== r)?.x);
/* one line when every root is simple, otherwise separate exact and approximate lines */
function rootLines(list) {
  if (!list.some(r => r.rounded)) return [list.map(r => `x = ${r.exact}`).join('   or   ')];
  return ['Exact:  ' + list.map(r => `x = ${r.exact}`).join('   or   '), 'Approximate:  ' + list.map(r => `x ≈ ${approxOf(list, r)}`).join('   or   ')];
}
/* table working: substitute, multiply out, add */
function working(p, x) {
  const [c = ZERO, b = ZERO, a = ZERO] = p.map(Q), at = Q(x);
  const terms = [[a, `(${fmt(at)})²`, mul(at, at)], [b, `(${fmt(at)})`, at], [c, '', ONE]].filter(t => t[0].n);
  if (!terms.length) return ['y = 0'];
  const join = list => list.map(([minus, body], i) => (i ? (minus ? ' − ' : ' + ') : (minus ? '−' : '')) + body).join('');
  const values = terms.map(([k, , v]) => mul(k, v));
  const lines = [
    'y = ' + join(terms.map(([k, body]) => [k.n < 0n, body ? fmt(abs(k)) + body : fmt(abs(k))])),
    'y = ' + join(values.map(v => [v.n < 0n, fmt(abs(v))])),
    'y = ' + fmt(evalQ(p, at))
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
    const sub_ = t => t.replace(/(\d)x/g, `$1(${r.exact})`).replace(/x/g, `(${r.exact})`);
    const lt = e.isFunction ? '0' : show(e.L), rt = show(e.R);
    lines.push(`x = ${r.exact}:  ${e.isFunction ? sub_(rt) + ' = 0' : sub_(lt) + ' = ' + sub_(rt)}`);
    let L, R, ok, mark;
    if (r.radical) {                              // radicals can only be checked in decimals
      const l = e.isFunction ? 0 : evalP(e.pl, r.x), v = evalP(e.pr, r.x);
      ok = Math.abs(l - v) <= 1e-9 * Math.max(1, Math.abs(l), Math.abs(v), ...e.p.map(c => Math.abs(toNumber(c)) * r.x * r.x));
      L = near(l); R = near(v); mark = '≈';
    } else {
      const l = e.isFunction ? ZERO : evalQ(e.pl, r.q), v = evalQ(e.pr, r.q);
      ok = eq(l, v); L = fmt(l); R = fmt(v); mark = '=';
    }
    lines.push(e.isFunction ? `output ${mark} ${R}  ${ok ? '✓' : '✗'}` : `left ${mark} ${L},  right ${mark} ${R}  ${ok ? '✓' : '✗'}`);
  });
  return step('Verify by substitution', 'Put each answer back into the original. The two sides should agree. Radical answers are checked with decimals, which can differ very slightly.', lines);
}
function solveLinear(e) {
  const s = opening(e);
  let [b1 = ZERO, a1 = ZERO] = e.isFunction ? e.pr : e.pl, [b2 = ZERO, a2 = ZERO] = e.isFunction ? [ZERO] : e.pr;
  const now = () => `${polyText([b1, a1])} = ${polyText([b2, a2])}`;
  const signed = (n, v) => (n.n < 0n ? 'Add ' : 'Subtract ') + polyText(v ? [ZERO, abs(n)] : [abs(n)]) + (n.n < 0n ? ' to' : ' from') + ' both sides';
  if (a2.n) {
    const t = polyText([ZERO, abs(a2)]), o = a2.n < 0n ? '+' : '−';
    const before = `${polyText([b1,a1])} ${o} ${t} = ${polyText([b2,a2])} ${o} ${t}`;
    const k = a2; a1 = sub(a1, a2); a2 = ZERO;
    s.push(step(signed(k, true), 'This gathers the variable terms on one side. Doing the same to both sides keeps the balance.', [before, now()]));
  }
  if (!a1.n) {
    const same = eq(b1, b2);
    s.push(step(same ? 'Infinitely many solutions' : 'No solution', same ? 'The variable cancels and the statement left is true, so every real x works.' : 'The variable cancels and the statement left is false, so no x can work.', `${fmt(b1)} ${same ? '=' : '≠'} ${fmt(b2)}`));
    return {steps: s, roots: [], exact: [], all: same};
  }
  if (b1.n) {
    const t = fmt(abs(b1)), o = b1.n < 0n ? '+' : '−';
    const before = `${polyText([b1,a1])} ${o} ${t} = ${fmt(b2)} ${o} ${t}`;
    const k = b1; b2 = sub(b2, b1); b1 = ZERO;
    s.push(step(signed(k), 'This undoes the constant beside the variable term and leaves the x term alone.', [before, now()]));
  }
  const x = div(b2, a1);
  if (!eq(a1, ONE)) {
    const inverse = div(ONE, a1);
    if (a1.d > 1n && babs(a1.n) === 1n) s.push(step(`Multiply both sides by ${fmt(inverse)}`, 'x is being divided, so multiplying undoes the division.', [`(${polyText([ZERO,a1])}) × ${paren(inverse)} = ${fmt(b2)} × ${paren(inverse)}`, `x = ${fmt(x)}`]));
    else s.push(step(`Divide both sides by ${fmt(a1)}`, 'x is multiplied by its coefficient, so dividing by it leaves x by itself.', [`${polyText([ZERO,a1])} / ${paren(a1)} = ${fmt(b2)} / ${paren(a1)}`, `x = ${fmt(x)}`]));
  } else if (s[s.length-1].math.at(-1) !== `x = ${fmt(x)}`) s.push(step('Read the solution', 'x is now by itself.', `x = ${fmt(x)}`));
  const info = rootInfo(x);
  if (info.rounded) s.push(step('Exact and approximate value', 'The fraction is the exact answer. The decimal is rounded.', rootLines([info])));
  s.push(verify(e, [info]));
  return {steps: s, roots: [info.x], exact: [info]};
}
/* whole-number form with a positive x² term, used for factoring */
function wholeNumbers(e, s) {
  const [c = ZERO, b = ZERO, a] = e.p;
  const L = [a, b, c].reduce((m, v) => m * v.d / bgcd(m, v.d), 1n);
  let ints = [a, b, c].map(v => v.n * (L / v.d));
  const g = bgcd(bgcd(ints[0], ints[1]), ints[2]) * (ints[0] < 0n ? -1n : 1n);
  ints = ints.map(v => v / g);
  const k = make(L, g);
  if (!eq(k, ONE)) s.push(step(`Multiply both sides by ${fmt(k)}`, 'This makes the coefficients whole numbers with a positive x² term. Multiplying both sides by the same non-zero number does not change the solutions.', `${polyText(ints.map(v => make(v)).reverse())} = 0`));
  return ints;
}
function solveQuadratic(e, method) {
  const s = opening(e);
  const [c = ZERO, b = ZERO, a] = e.p;
  if (!e.isFunction && !(e.pr.length === 1 && !e.pr[0].n))
    s.push(step('Move everything to the left side', 'Subtract the right side from both sides to reach the standard form ax² + bx + c = 0.', [`${polyText(e.pl)} − (${polyText(e.pr)}) = 0`, `${polyText(e.p)} = 0`]));
  const q = quad(a, b, c);
  const X = exactRoots(a, b, c);
  const result = extra => ({steps: s, roots: q.roots, exact: X, ...extra});
  const done = () => { if (q.roots.length) s.push(verify(e, X)); return result(); };
  const none = why => { s.push(step('No real roots', why, 'The graph does not meet the X-axis, so there are no real solutions.')); return result(); };

  if (method === 'factor') {
    if (q.D.n < 0n) return none(`D = b² − 4ac = ${fmt(q.D)} is negative, so there are no real factors.`);
    if (X.some(r => r.radical)) { s.push(step('Factoring does not work neatly here', `D = ${fmt(q.D)} is not the square of a fraction, so the roots are irrational and the expression does not factor using whole numbers. Use the quadratic formula or completing the square.`, `D = ${fmt(q.D)}`)); return result({stuck: true}); }
    const [A, B, C] = wholeNumbers(e, s);
    const whole = v => fmt(make(v));
    if (!C) {
      s.push(step('Take out the common factor x', 'Every term contains x.', `x(${polyText([make(B), make(A)])}) = 0`));
      s.push(step('Use the zero product property', 'If a product is 0, at least one factor is 0.', [`x = 0   or   ${polyText([make(B), make(A)])} = 0`, ...rootLines(X)]));
      return done();
    }
    const root = isqrt(B*B - 4n*A*C), p = (B + root) / 2n, w = (B - root) / 2n;
    const wp = v => paren(make(v));
    s.push(step('Find two numbers', `They must multiply to a × c = ${whole(A*C)} and add to b = ${whole(B)}.`, [`${wp(p)} × ${wp(w)} = ${whole(A*C)}`, `${wp(p)} + ${wp(w)} = ${whole(B)}`]));
    const t = (n, v) => `${n < 0n ? '−' : '+'} ${babs(n) === 1n && v ? '' : whole(babs(n))}${v}`;
    s.push(step('Split the middle term', 'Rewriting bx as two terms allows grouping.', `${polyText([ZERO, ZERO, make(A)])} ${t(p,'x')} ${t(w,'x')} ${t(C,'')} = 0`));
    const g1 = bgcd(A, p), in1 = [make(p / g1), make(A / g1)];
    const g2 = w / (A / g1);
    s.push(step('Factor each pair', 'Both pairs must leave the same bracket.', `${polyText([ZERO, make(g1)])}(${polyText(in1)}) ${t(g2,'')}(${polyText(in1)}) = 0`));
    const f2 = [make(g2), make(g1)];
    s.push(step('Factorization', 'Take out the shared bracket.', `(${polyText(in1)})(${polyText(f2)}) = 0`));
    s.push(step('Use the zero product property', 'If a product is 0, at least one factor is 0.', [`${polyText(in1)} = 0   or   ${polyText(f2)} = 0`, ...rootLines(X)]));
    return done();
  }
  if (method === 'sqrt') {
    const sq = !e.isFunction && e.L.op === '^' && e.L.e === 2 && e.pr.length === 1 && poly(e.L.l).length === 2;
    if (sq) {
      s.length = 1;
      const [m0 = ZERO, m1] = poly(e.L.l), k = e.pr[0];
      if (k.n < 0n) return none('A square is never negative for real numbers.');
      s.push(step('Take the square root of both sides', k.n ? 'A positive number has a positive and a negative square root.' : 'Zero has only one square root.', `${polyText([m0,m1])} = ${k.n ? '±' + sqrtText(k) : '0'}`));
      s.push(step(k.n ? 'Solve both linear equations' : 'Solve the linear equation', k.n ? 'Treat the + and − cases separately.' : 'There is one repeated root.', rootLines(X)));
    } else {
      if (b.n) { s.push(step('The direct square root method does not apply', 'It needs an equation with no x term, or a squared bracket such as (x − 3)² = 16. Choose “Completing the square” to create that form.', `b = ${fmt(b)} ≠ 0`)); return result({stuck: true}); }
      const k = div(neg(c), a);
      if (c.n) s.push(step((c.n < 0n ? 'Add ' : 'Subtract ') + fmt(abs(c)) + (c.n < 0n ? ' to' : ' from') + ' both sides', 'Isolate the x² term.', `${polyText([ZERO,ZERO,a])} = ${fmt(neg(c))}`));
      if (!eq(a, ONE)) s.push(step(`Divide both sides by ${fmt(a)}`, 'Leave x² by itself.', `x² = ${fmt(k)}`));
      if (k.n < 0n) return none('x² cannot be negative for a real number x.');
      s.push(step('Take the square root of both sides', 'Include both signs, because (−n)² = n².', [k.n ? `x = ±${sqrtText(k)}` : 'x = 0', ...rootLines(X)]));
    }
    return done();
  }
  if (method === 'square') {
    const B = div(b, a), C = div(c, a), half = div(B, make(2n)), add2 = mul(half, half), K = sub(add2, C);
    if (!eq(a, ONE)) s.push(step(`Divide every term by ${fmt(a)}`, 'Completing the square is simplest when the coefficient of x² is 1.', `${polyText([C,B,ONE])} = 0`));
    if (C.n) s.push(step('Move the constant to the right', 'This leaves only the x² and x terms on the left.', `${polyText([ZERO,B,ONE])} = ${fmt(neg(C))}`));
    if (B.n) s.push(step(`Add ${fmt(add2)} to both sides`, `Take half of the coefficient of x (half of ${fmt(B)} is ${fmt(half)}) and square it. Adding this makes the left side a perfect square.`, `${polyText([ZERO,B,ONE])} + ${fmt(add2)} = ${fmt(neg(C))} + ${fmt(add2)}`));
    const br = B.n ? `(${polyText([half,ONE])})²` : 'x²';
    s.push(step('Write the left side as a square', 'x² + 2hx + h² equals (x + h)².', `${br} = ${fmt(K)}`));
    if (K.n < 0n) return none('The square would have to equal a negative number.');
    const zero = !K.n, t = sqrtText(K), up = half.n < 0n;
    s.push(step('Take the square root of both sides', zero ? 'Zero has only one square root, so the root is repeated.' : 'Include both the positive and the negative square root.', `${B.n ? polyText([half,ONE]) : 'x'} = ${zero ? '' : '±'}${t}`));
    s.push(step('Solve for x', B.n ? `${up ? 'Add' : 'Subtract'} ${fmt(abs(half))} ${up ? 'to' : 'from'} both sides.` : 'x is already by itself.', [...(zero ? [] : [`x = ${B.n ? fmt(neg(half)) + ' ± ' : '±'}${t}`]), ...rootLines(X)]));
    return done();
  }
  const two = mul(make(2n), a), found = q.D.n > 0n ? 'two distinct real roots' : q.D.n === 0n ? 'one repeated real root' : 'no real roots';
  s.push(step('Identify a, b and c', 'Compare with ax² + bx + c = 0.', `a = ${fmt(a)},  b = ${fmt(b)},  c = ${fmt(c)}`));
  s.push(step('Find the discriminant', 'D tells how many real roots exist before solving.', [`D = b² − 4ac = ${paren(b)}² − 4(${fmt(a)})(${fmt(c)})`, `D = ${fmt(q.D)}  →  ${found}`]));
  if (q.D.n < 0n) return none('√D is not a real number when D is negative.');
  s.push(step('Substitute into the quadratic formula', 'The quadratic formula is derived by completing the square. It provides a general method for solving any quadratic equation.', [`x = (−b ± √D) / 2a`, `x = (${fmt(neg(b))} ± √${paren(q.D)}) / ${paren(two)}`]));
  s.push(step('Simplify', q.D.n ? 'Simplify the square root, then take the + and − cases.' : 'Adding or subtracting 0 gives the same value, so the root is repeated.', [`x = (${fmt(neg(b))} ± ${sqrtText(q.D)}) / ${paren(two)}`, ...rootLines(X)]));
  return done();
}
function solve(e, method = 'formula') {
  if (e.vertical) return {steps: [step('Vertical line', 'x is already by itself. Every point on this line has the same x-value, so its slope is undefined and it is not a function.', `x = ${fmt(e.k)}`)], roots: [toNumber(e.k)], exact: [rootInfo(e.k)]};
  return e.degree === 2 ? solveQuadratic(e, method) : solveLinear(e);
}
return {Q, add, sub, mul, div, neg, sgn, cmp, eq, toNumber, numbers, fmt, near, paren, terminating,
  parseExpr, poly, analyse, quad, solve, evalP, evalQ, polyText, show, exactRoots, rootInfo, sqrtText, working, approxOf};
})();
if (typeof module !== 'undefined') module.exports = M;
