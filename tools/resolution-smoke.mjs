import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({window:{devicePixelRatio:1}});
for(const name of ['math','engine'])vm.runInContext(fs.readFileSync(new URL('../src/core/'+name+'.js',import.meta.url),'utf8'),context);
const renderer=Object.assign(Object.create(context.window.NT.Engine.Renderer.prototype),{
  gl:{viewport(){}},canvas:{clientWidth:1280,clientHeight:720},maxPixelRatio:1.75,renderScale:1
});
function frames(n,ms,active=true,on=true){
  for(let i=0;i<n;++i)renderer.adaptResolution(on,active,ms);
  renderer.resize();
  return [renderer.canvas.width,renderer.canvas.height];
}
assert.deepEqual(frames(100,16.7),[1280,720]);
assert.deepEqual(frames(30,34),[1280,720]);
assert.deepEqual(frames(40,34),[1088,612]);
assert.deepEqual(frames(200,40),[832,468]);
assert.deepEqual(frames(150,16),[832,468]);
assert.deepEqual(frames(250,16),[909,511]);
assert.deepEqual(frames(20,500),[909,511]);
assert.deepEqual(frames(10,100,false),[1280,720]);
assert.deepEqual(frames(100,60,true,false),[1280,720]);
renderer.renderScale=.7;
assert.equal(renderer.effectiveScale,.7);
renderer.resize();
assert.equal(renderer.canvas.width,896);
assert.deepEqual(frames(10,16),[896,504]);
assert.deepEqual(frames(70,50),[832,468]);
assert.equal(renderer.effectiveScale,.65);
assert.deepEqual(frames(950,16),[896,504]);
assert.equal(renderer.renderScale,.7);
renderer.renderScale=.55;
assert.deepEqual(frames(190,40),[704,396]);
console.log('Résolution · seuils, plafond, pause, reprise, réglages, pixels et stabilité validés.');
