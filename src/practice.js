const ri = (a,b) => a + Math.floor(Math.random()*(b-a+1));
const nz = (a,b) => ri(a,b) || 1;
const pick = a => a[ri(0,a.length-1)];
const solveQ = (text, kind, hint) => {
  const e = M.analyse(text), r = M.solve(e, e.degree === 2 ? 'factor' : 'formula'), res = r.stuck ? M.solve(e,'formula') : r;
  return {prompt:`Solve the ${kind}.`, eq:M.show(e.L) + ' = ' + M.show(e.R), answer:res.roots, steps:res.steps, hint,
    format: e.degree === 2 ? 'Enter all real roots separated by commas, or “none”.' : 'Enter the value of x.'};
};
const fromRoots = (r, s, a = 1) => build([a*r*s, -a*(r+s), a]);
const GEN = {
  lin:[
    [() => { const a = ri(2,9), x = ri(-8,9), b = nz(-12,12); return solveQ(`${build([b,a])} = ${a*x+b}`, 'linear equation', 'Undo the constant first, then the coefficient.'); },
     () => { const m = nz(-6,6), c = ri(-9,9), x = ri(-5,6); return {prompt:`Find the output y when x = ${M.fmt(x)}.`, eq:'y = ' + M.polyText([c,m]), answer:[m*x+c], format:'Enter the value of y.', hint:'Replace x with the number, in brackets.', steps:[{title:'Substitute',why:'Put the input into the function.',math:[`y = ${M.fmt(m)}(${M.fmt(x)}) + ${M.paren(c)}`,`y = ${M.fmt(m*x+c)}`]}]}; }],
    [() => { const x = ri(-7,8), a = nz(-8,8); let c = nz(-6,6); if (c === a) c = a+2; const b = ri(-10,10); return solveQ(`${build([b,a])} = ${build([(a-c)*x+b,c])}`, 'linear equation', 'Gather the x terms on one side first.'); },
     () => { const x = ri(-6,8), k = pick([2,3,4,5,-2,-3]), h = nz(-6,6); return solveQ(`${k}(${build([h,1])}) = ${k*(x+h)}`, 'linear equation', 'Expand the bracket, or divide both sides by the number outside it.'); },
     () => { const x1 = ri(-4,2), x2 = x1+ri(1,4), m = nz(-5,5), y1 = ri(-6,6), y2 = y1+m*(x2-x1); return {prompt:'Find the slope of the line through these two points.', eq:`(${M.fmt(x1)}, ${M.fmt(y1)}) and (${M.fmt(x2)}, ${M.fmt(y2)})`, answer:[m], format:'Enter the slope.', hint:'Slope = change in y ÷ change in x.', steps:[{title:'Slope formula',why:'Divide rise by run.',math:[`m = (${M.fmt(y2)} − ${M.paren(y1)}) / (${M.fmt(x2)} − ${M.paren(x1)})`,`m = ${M.fmt(m)}`]}]}; }],
    [() => { const x = pick([-3.5,-1.5,0.5,2.5,4.5,-0.25,0.75]), a = pick([4,8,-4]), c = pick([-8,-4,12]), b = ri(-9,9); return solveQ(`${build([b,a])} = ${build([(a-c)*x+b,c])}`, 'linear equation', 'The answer need not be a whole number. Collect x terms, then divide.'); },
     () => { const x = ri(-6,8), a = ri(2,5), b = nz(-6,6), c = ri(6,8), d = nz(-6,6); return solveQ(`${a}(${build([b,1])}) - ${c}(${build([d,1])}) = ${a*(x+b)-c*(x+d)}`, 'linear equation', 'Expand both brackets. Watch the sign of every term after the minus.'); }]
  ],
  quad:[
    [() => { const k = ri(2,12); return solveQ(`x^2 - ${k*k} = 0`, 'quadratic equation', 'Isolate x², then take both square roots.'); },
     () => { return solveQ(fromRoots(0,nz(-9,9)) + ' = 0', 'quadratic equation', 'Every term contains x.'); }],
    [() => { let r = nz(-8,8), s = nz(-8,8); if (r+s === 0) s++; return solveQ(fromRoots(r,s) + ' = 0', 'quadratic equation', 'Find two numbers that multiply to c and add to b.'); },
     () => { const a = pick([1,-1,2]), h = ri(-5,5), k = ri(-8,8), b = -2*a*h, c = a*h*h+k; return {prompt:'Find the vertex of the parabola.', eq:'y = ' + M.polyText([c,b,a]), answer:[h,k], ordered:true, format:'Enter the vertex as h, k.', hint:'The x-coordinate is −b / 2a. Substitute it to get y.', steps:[{title:'x-coordinate',why:'The axis of symmetry is x = −b / 2a.',math:[`x = ${M.fmt(-b)} / ${M.fmt(2*a)} = ${M.fmt(h)}`]},{title:'y-coordinate',why:'Substitute x into the function.',math:[`y = ${M.fmt(k)}`,`Vertex (${M.fmt(h)}, ${M.fmt(k)})`]}]}; }],
    [() => { const a = pick([2,3,4,5]), r = nz(-7,7), q = nz(-7,7), p = [r*q, -(a*r+q), a]; return solveQ(build(p) + ' = 0', 'quadratic equation', 'Multiply a × c, then split the middle term.'); },
     () => { const b = pick([3,5,7,-3,-5]), c = pick([1,-1,-3]); const q = solveQ(build([c,b,1]) + ' = 0', 'quadratic equation', 'The roots are not whole numbers. Use the quadratic formula.'); q.format = 'Enter both roots to 2 decimal places, separated by a comma.'; return q; },
     () => { const h = nz(-4,4), k = ri(1,9); return solveQ(build([h*h+k,-2*h,1]) + ' = 0', 'quadratic equation', 'Check the sign of the discriminant before solving.'); },
     () => { const a = nz(-4,4), b = ri(-9,9), c = ri(-9,9), D = b*b-4*a*c; return {prompt:'Calculate the discriminant.', eq:M.polyText([c,b,a]) + ' = 0', answer:[D], format:'Enter D.', hint:'D = b² − 4ac. Keep the signs of a, b and c.', steps:[{title:'Substitute',why:'Use the signed coefficients.',math:[`D = ${M.paren(b)}² − 4(${M.fmt(a)})(${M.fmt(c)})`,`D = ${M.fmt(D)}`]}]}; }]
  ]
};
const P = {q:null, tries:0, right:0, total:0, counted:false, last:''};
function newQuestion() {
  const topic = $('pTopic').value === 'mix' ? pick(['lin','quad']) : $('pTopic').value;
  let q, n = 0; do q = pick(GEN[topic][+$('pLevel').value])(); while (q.eq === P.last && n++ < 8);
  P.q = q; P.last = q.eq; P.counted = false;
  $('pPrompt').textContent = q.prompt; $('pEq').textContent = q.eq; $('pFormat').textContent = q.format;
  retry();
}
function retry() {
  $('pAns').value = ''; $('pAns').disabled = false; $('pCheck').disabled = false; $('pRetry').hidden = true; $('pExplain').hidden = true;
  $('pFeedback').textContent = ''; $('pSolution').innerHTML = ''; $('pHintText').textContent = '';
}
function parseAnswer(s) {
  s = s.trim().toLowerCase(); if (/^(none|no real (roots|solutions?))$/.test(s)) return [];
  const parts = s.replace(/^\((.*)\)$/, '$1').split(/,|;|\bor\b|\band\b/).map(t => t.replace(/^\s*[a-z]\s*=/, '').trim()).filter(Boolean);
  if (!parts.length) return null;
  try { return parts.map(t => { const q = M.poly(M.parseExpr(t)); if (q.length > 1) throw 0; return M.toNumber(q[0]); }); } catch { return null; }
}
function isRight(given, q) {
  const near = (a,b) => Math.abs(a-b) < (Math.abs(b*100 - Math.round(b*100)) < 1e-9 ? 1e-6 : 0.006);   // short decimals must match
  if (q.ordered) return given.length === q.answer.length && given.every((v,i) => near(v,q.answer[i]));
  const uniq = [...given].sort((a,b) => a-b).filter((v,i,a) => !i || Math.abs(v-a[i-1]) > 1e-6), want = [...q.answer].sort((a,b) => a-b);
  return uniq.length === want.length && uniq.every((v,i) => near(v,want[i]));
}
const explain = () => { $('pSolution').innerHTML = `<h3>Explanation</h3><ol class="steps">${renderSteps(P.q.steps)}</ol>`; $('pExplain').hidden = true; };
$('pForm').addEventListener('submit', ev => {
  ev.preventDefault(); if ($('pCheck').disabled) return;
  const given = parseAnswer($('pAns').value);
  if (!given) { $('pFeedback').innerHTML = '<span class="err">Enter numbers such as 4, −2.5, 1/3 or “2, 3”.</span>'; return; }
  const ok = isRight(given, P.q);
  if (!P.counted) { P.counted = true; P.total++; if (ok) P.right++; }
  $('pFeedback').innerHTML = ok ? '<span class="good">Correct.</span>' : '<span class="err">Incorrect.</span> Retry, or open the explanation.';
  $('pAns').disabled = true; $('pCheck').disabled = true; $('pRetry').hidden = ok; $('pExplain').hidden = ok; $('pSolution').innerHTML = '';
  if (ok) explain();
  showScore();
});
const showScore = () => { $('pScore').textContent = `First-try score, all topics and levels: ${P.right} of ${P.total}`; };
$('pReset').onclick = () => { P.right = 0; P.total = 0; showScore(); };
$('pRetry').onclick = () => { retry(); $('pAns').focus(); };
$('pExplain').onclick = explain;
$('pHint').onclick = () => $('pHintText').textContent = P.q.hint;
$('pNew').onclick = newQuestion; $('pTopic').onchange = newQuestion; $('pLevel').onchange = newQuestion;

/* start */
showScore(); newQuestion(); simSelect('taxi'); setEquation(DEFAULTS.linear); L.shown = 1;
new MutationObserver(() => { graph.draw(); if (S.end) simFrame(); }).observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { graph.draw(); if (S.end) simFrame(); });
document.fonts?.ready.then(() => graph.draw());
