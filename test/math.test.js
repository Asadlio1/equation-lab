/* Maths checks: node test/math.test.js */
const M = require('../src/math.js');
const assert = require('assert');
let count = 0;
const check = (name, got, want) => { count++; assert.deepStrictEqual(got, want, `${name}: ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`); };
const solve = (text, m = 'formula') => M.solve(M.analyse(text), m);
const exact = (text, m) => (solve(text, m).exact || []).map(r => r.exact);
const METHODS = ['factor', 'sqrt', 'square', 'formula'];

/* exact and approximate roots, identical for every method */
const roots = {
  'x^2 - 2 = 0': ['−√2', '√2'], 'x^2 + x - 1 = 0': ['(−1 − √5)/2', '(−1 + √5)/2'],
  '(x - 3)^2 = 2': ['3 − √2', '3 + √2'], '2x^2 - 1 = 0': ['−√2/2', '√2/2'], '-x^2 + 8 = 0': ['−2√2', '2√2'],
  '0.5x^2 - x - 0.25 = 0': ['(2 − √6)/2', '(2 + √6)/2'], 'x^2 - 5x + 6 = 0': ['2', '3'],
  '9x^2 - 1 = 0': ['−1/3', '1/3'], 'x^2 - 4x + 4 = 0': ['2'], 'x^2 + 2x + 5 = 0': [], 'x^2 = 0': ['0']
};
for (const [text, want] of Object.entries(roots)) if (want) for (const m of METHODS) check(`${text} (${m})`, exact(text, m), want);
check('approximations', solve('x^2 - 2 = 0').roots.map(x => x.toFixed(4)), ['-1.4142', '1.4142']);
check('exact and approximate lines', solve('x^2 - 2 = 0').steps.find(s => s.title === 'Simplify').math.slice(1), ['Exact:  x = −√2   or   x = √2', 'Approximate:  x ≈ −1.4142   or   x ≈ 1.4142']);
check('large coefficients are not mistaken for a repeated root', M.quad(1, -2000000, 999999999999).roots, [999999, 1000001]);
check('fraction from a linear equation', exact('3x = 1'), ['1/3']);
check('formula wording', solve('x^2 - 2 = 0').steps.some(s => s.why === 'The quadratic formula is derived by completing the square. It provides a general method for solving any quadratic equation.'), true);

/* zero quadratic coefficient, and special linear cases */
for (const t of ['0x^2 + 2x - 4 = 0', 'x^2 + 2x = x^2 + 4']) { check(t + ' degree', M.analyse(t).degree, 1); check(t + ' root', solve(t).roots, [2]); }
check('identity', solve('2(x+1) = 2x+2').all, true);
check('contradiction', solve('2x+1 = 2x+5').roots, []);
check('vertical line', solve('x = 4').roots, [4]);

/* table working */
check('x − 7 at −2', M.working([-7, 1], -2), ['y = 1(−2) − 7', 'y = −2 − 7', 'y = −9']);
check('negative slope', M.working([3, -1], -2), ['y = −1(−2) + 3', 'y = 2 + 3', 'y = 5']);
check('quadratic', M.working([3, -4, 1], -2), ['y = 1(−2)² − 4(−2) + 3', 'y = 4 + 8 + 3', 'y = 15']);
check('constant', M.working([3], 5), ['y = 3']);

/* random quadratics: every root satisfies the equation, exact form matches the decimal */
const value = s => { const m = s.replace(/−/g, '-').replace(/(\d)√/g, '$1*√').replace(/√(\d+)/g, 'Math.sqrt($1)'); return Function('return ' + m)(); };
const r = () => Math.floor(Math.random() * 21) - 10;
for (let i = 0; i < 3000; i++) {
  const a = r() || 1, b = r(), c = r();
  for (const m of METHODS) {
    const res = solve(`${a}x^2 + (${b})x + (${c}) = 0`, m);
    assert(!/NaN|undefined|Infinity/.test(JSON.stringify(res.steps)), `${a},${b},${c} ${m}`);
    for (const x of res.roots) assert(Math.abs(a*x*x + b*x + c) < 1e-6, `${a},${b},${c}`);
    for (const x of res.exact) assert(Math.abs(value(x.exact) - x.x) < 1e-9, `${a},${b},${c}: ${x.exact} vs ${x.x}`);
  }
  count++;
}
/* random linear equations */
for (let i = 0; i < 1000; i++) { const a = r() || 1, b = r(), c = r(), d = r(); if (a === c) continue; const x = solve(`${a}x + (${b}) = ${c}x + (${d})`).roots[0]; assert(Math.abs(a*x + b - c*x - d) < 1e-6); count++; }
console.log(`All ${count} checks passed.`);
