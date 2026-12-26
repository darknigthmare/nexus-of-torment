import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({window:{}});
for (const name of ['core/math','core/engine','game/data','game/quarter-arenas','game/arena']) {
  vm.runInContext(fs.readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8'),context);
}
const {Arena,Engine,Data,QuarterSectors} = context.window.NT;
const camera = new Engine.Camera();
const game = {renderer:{meshes:{}},settings:{},lastFrame:0,lastRender:0,state:'playing'};
const arena = new Arena(game);
const renderer = Object.assign(Object.create(Engine.Renderer.prototype),{
  shafts:new Float32Array(16),slopes:new Float32Array(16),dust:new Float32Array(16),
  shaftDetail:1,shaftBudget:0,renderScale:1
});
const draw = (time=3) => renderer._lightShafts(arena,camera,time);
for(const id of Object.keys({...Data.SECTORS,...QuarterSectors})) {
  arena.setSector(id);
  assert.equal(arena.sector.id,id);
  const [x,y,z] = arena.sector.startPosition;
  camera.position.set(x,y+1.72,z);
  camera.shake.set(.02,-.04,.01);
  camera.update(16/9);
  const count = draw();
  assert.ok(count>=2 && count<=4);
  assert.ok(renderer.shaftLamps.every(l=>arena.lamps.includes(l)));
  assert.ok(renderer.slopes.every(Number.isFinite));
  for (let j=0; j<4*count; j+=4) {
    const [lx,lz,h,inv] = renderer.shafts.subarray(j,j+4);
    const [sx,sz,px,pz] = renderer.slopes.subarray(j,j+4);
    assert.ok(Math.abs((x+.02-lx-sx*(y+1.68-h))*inv-px)<1e-5);
    assert.ok(Math.abs((z+.01-lz-sz*(y+1.68-h))*inv-pz)<1e-5);
    assert.ok(renderer.dust[j]>0 && renderer.dust[j+3]>0);
  }
  console.log('OK  Faisceaux liés aux lampes de',id,count);
}

arena.setSector('sanctum');
assert.equal(draw(),4);
const red=renderer.dust[0];
game.settings.reducedMotion=true;
draw(3);
const frozen=renderer.dust.slice();
draw(49);
assert.deepEqual(renderer.dust,frozen);
assert.equal(renderer.dust[3],0);
game.settings.reducedMotion=false;
game.settings.reducedFlashes=true;
draw();
assert.equal(renderer.dust[3],0);
assert.equal(renderer.dust[0],red/2);
game.settings.reducedFlashes=false;
game.currentModifier={id:'blackout'};
draw();
assert.ok(renderer.dust[0]<red*.15);
game.settings.volumetricLight=false;
assert.equal(draw(),0);
game.settings.volumetricLight=true;

game.state='paused';
game.lastFrame=100;
for(let i=0;i<50;i++) assert.equal(draw(),4);
game.state='playing';
game.lastFrame=40;
for(let i=0;i<80;i++) draw();
assert.equal(draw(),2);
game.lastFrame=16;
for(let i=0;i<300;i++) draw();
assert.equal(draw(),4);
assert.equal(renderer.shaftDetail,1);
assert.equal(renderer.renderScale,1);
console.log('OK  Mouvement et flashs réduits, extinction, pause, baisse et retour des détails sans redimensionnement.');
