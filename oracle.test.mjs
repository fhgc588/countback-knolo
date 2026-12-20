// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { solve } from './countback.js';

const run = (n, labels=['100','0','0'], rule='half-up', focus=[1,2]) =>
  solve({total:String(n), labels, rule, focus});

// Independent oracle. Forward rounding by quotient and remainder, never inverse inequalities.
function print(c,n,places,mode) {
  const radix = 10n ** BigInt(places);
  const x = BigInt(c) * 100n * radix;
  const d = BigInt(n);
  const q = x / d;
  const twice = 2n * (x % d);
  const plus = twice > d || (twice === d && (mode === 'half-up' || q % 2n !== 0n));
  const k = q + BigInt(plus);
  return String(k/radix) + (places ? '.' + String(k%radix).padStart(places,'0') : '');
}
function check(w,n,labels,focus) {
  const xs = w.counts.map(BigInt);
  assert.equal(xs.length,labels.length);
  assert.ok(xs.every(x=>x>=0n));
  assert.equal(xs.reduce((a,b)=>a+b),BigInt(n));
  assert.equal(w.focus,String(focus.reduce((a,i)=>a+xs[i],0n)));
  for (const [i,x] of xs.entries()) {
    const precision = (labels[i].split('.')[1] || '').length;
    assert.equal(print(x,n,precision,w.mode),labels[i]);
  }
}
test('an extra check hides one non-pass, never two',()=>{
  assert.equal(run(200).max.focus,'0');
  const r = run(201);
  assert.deepEqual(r.min.counts,['201','0','0']);
  assert.deepEqual(r.max.counts,['200','1','0']);
  assert.equal(run(201,undefined,'half-up',[2]).max.focus,'1');
  assert.equal(run(201,['100.0','0.0','0.0']).max.focus,'0');
});
test('ties use one rule across the whole table',()=>{
  assert.equal(run(200,undefined,'half-even').max.focus,'1');
  assert.equal(run(200,undefined,'either').max.mode,'half-even');
  assert.equal(run(8,['13','87'],'either',[1]).status,'inconsistent');
  assert.equal(run(8,['12','88'],'either',[1]).min.mode,'half-even');
});
test('do not normalize the reported shares',()=>{
  assert.equal(run(3,['33','33','33']).status,'forced');
  assert.equal(run(3,['34','33','33']).trials[0].reason,'unattainable-label');
  assert.deepEqual(run(100,['33','33','33']).trials[0],{mode:'half-up',reason:'shortfall',by:'1'});
  assert.equal(run(100,['34','34','33']).trials[0].reason,'excess');
});
test('large totals and mixed precision retain every digit',()=>{
  const n = '999999999999999999999999999999';
  const labels = ['97.500000','2.5','0'];
  const r = run(n,labels,'either');
  for (const w of [r.min,r.max]) check(w,n,labels,[1,2]);
  assert.equal(run(1,['100'],'either',[0]).min.focus,'1');
});
test('reject lossy and malformed inputs',()=>{
  for (const t of ['0','+12','1e9','09','9.0','1'.repeat(31)]) assert.throws(()=>run(t));
  for (const x of [3,0,'.3','-1','1e2',' 1','100.000001','1.0000000','05',null]) {
    assert.throws(()=>run(100,[x,'0','0']));
  }
  for (const f of [[],[1,1],[1.5],[3],['1']]) assert.throws(()=>run(2,undefined,'either',f));
  assert.throws(()=>run(100,undefined,'truncate'));
  assert.throws(()=>run(10,new Array(3)));
});
test('all triples for 12 denominators, both tie rules and their union', t=>{
  let cases=0, tables=0;
  for (const n of [1,3,7,8,11,16,24,51,100,199,200,201]) {
    const maps = {'half-up':new Map(), 'half-even':new Map(), either:new Map()};
    for (const mode of ['half-up','half-even']) {
      const printed=Array.from({length:n+1},(_,x)=>print(x,n,0,mode));
      for (let a=0;a<=n;a++) for (let b=0;b<=n-a;b++) {
        const c = n-a-b;
        const key = [a,b,c].map(x=>printed[x]).join('/');
        for (const map of [maps[mode],maps.either]) {
          const [lo,hi]=map.get(key) || [Infinity,-Infinity];
          map.set(key,[Math.min(lo,a+c),Math.max(hi,a+c)]);
        }
        tables++;
      }
    }
    for (const [mode,map] of Object.entries(maps)) {
      const keys = new Set(maps.either.keys());
      for (let a=0;a<=100;a+=5) for(let b=0;b<=100-a;b+=5) keys.add([a,b,100-a-b].join('/'));
      for (const key of keys) {
        const labels = key.split('/');
        const result = run(n,labels,mode,[0,2]);
        cases++;
        if (!map.has(key)) { assert.equal(result.status,'inconsistent'); continue; }
        const [lo,hi] = map.get(key);
        assert.equal(result.min.focus,String(lo));
        assert.equal(result.max.focus,String(hi));
        for (const w of [result.min,result.max]) check(w,n,labels,[0,2]);
      }
    }
  }
  t.diagnostic(tables+' forward-rounded tables, '+cases+' report/rule comparisons');
});
