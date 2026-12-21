const M=require('../src/math.js');
const cases=['y = 2x + 3','3x - 7 = 11','5x + 2 = 2x - 10','-4x + 9 = 1','x/3 + 2 = 5','3(x-2) = 2x+1','2x+1=2x+5','2(x+1)=2x+2','x^2-5x+6=0','2x^2+7x+3=0','x^2-9=0','x^2+2x+5=0','x^2-4x+4=0','x^2+x-1=0','(x-3)^2=16','-x^2+10x-16=0','0.5x^2-2=0','y=x^2-4x','x = 4'];
for(const c of cases){const e=M.analyse(c);for(const m of (e.degree==2?['factor','sqrt','square','formula']:['formula'])){const r=M.solve(e,m);console.log('\n##',c,m,'->',r.roots,r.stuck?'stuck':'');if(m==='factor'||m==='formula'&&e.degree<2||c.includes('(x-3)'))r.steps.forEach(s=>console.log('  ',s.title,'|',s.math.join(' ;; ')))}}
for(const bad of ['x^3=1','y=2z','2x=','alert(1)','1/x=2','y=x^9']){try{M.analyse(bad);console.log('ACCEPTED',bad)}catch(e){console.log(bad,':',e.message)}}
// random property test
let fail=0;for(let i=0;i<4000;i++){const r=()=>Math.floor(Math.random()*21)-10;let a=r()||1,b=r(),c=r();const e=M.analyse(`${a}x^2 + (${b})x + (${c}) = 0`);
for(const m of ['factor','sqrt','square','formula']){const s=M.solve(e,m);for(const x of s.roots)if(Math.abs(a*x*x+b*x+c)>1e-6)fail++;if(JSON.stringify(s).match(/NaN|undefined|Infinity/))fail++;
if(m==='factor'&&!s.stuck&&s.roots.length&&c){const f=s.steps.find(t=>t.title==='Factorization');const z=f.math[0].replace(' = 0','');const fs=z.match(/\(([^()]*)\)\(([^()]*)\)/);const ev=(t,x)=>M.evalP(M.poly(M.parseExpr(t)),x);const k=(a*49+b*7+c)/(ev(fs[1],7)*ev(fs[2],7));const k2=(a*121+b*11+c)/(ev(fs[1],11)*ev(fs[2],11));if(isFinite(k)&&isFinite(k2)&&Math.abs(k-k2)>1e-6)fail++;}}}
console.log('failures',fail);process.exitCode=fail?1:0;
