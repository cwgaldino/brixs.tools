'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {parseXY,evaluate,pythonCode,TYPES}=require('./app.js');
const raw=fs.readFileSync(__dirname+'/test.txt','utf8');
const {x,y}=parseXY(raw);
assert.equal(x.length,500);assert.equal(y.length,500);
assert.equal(x[0],-4);assert.equal(x.at(-1),10);
assert.deepEqual(parseXY('# header\n2, 3\n1 4\n'),{x:[1,2],y:[4,3]});
assert.throws(()=>parseXY('bad, row\n1,2'),/Line 1/);
for(const kind of Object.keys(TYPES)){
  const p={amp:2,center:0,fwhm:2,eta:.5,value:3};
  assert.ok(Number.isFinite(evaluate({kind,p},0)));
}
assert.equal(evaluate({kind:'gaussian',p:{amp:2,center:0,fwhm:2}},1),1);
const e={kind:'gaussian',p:{amp:2,center:0,fwhm:2},bounds:{amp:[0,Infinity],center:[-Infinity,Infinity],fwhm:[Number.EPSILON,Infinity]}};
const code=pythonCode([e],[-2,5]);
assert.match(code,/model = Model\(\)\n\nmodel\.gaussian\.add/);
assert.match(code,/result = model\.fit\(x=s\.x, y=s\.y, limits=\(-2, 5\)\)/);
console.log('All browser model numerical and sample-file tests passed.');
