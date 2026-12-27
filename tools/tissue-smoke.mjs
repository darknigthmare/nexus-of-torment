import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const window={};
const context=vm.createContext({window});
for(const name of ['core/math','core/engine','game/data','game/entities']){
  const file=new URL('../src/'+name+'.js',import.meta.url);
  vm.runInContext(readFileSync(file,'utf8'),context,{filename:name});
}
const {Data,QuarterBosses,Engine:{Material,Geometry},Math:{Vec3},Entities:{Enemy}}=window.NT;
const body=new Material({translucency:.62});
assert.equal(body.clone().translucency,.62);
assert.equal(body.clone({translucency:0}).translucency,0);
assert.equal(new Material().translucency,0);

const meshes={sphere6:Geometry.sphere(5,7),sphere12:Geometry.sphere(10,16)};
const calls=[];
const renderer={meshes,draw:(mesh,model,mat)=>calls.push(mat)};
const game={wave:8,renderer,difficulty:Data.DIFFICULTIES.unstable,settings:{},camera:{position:new Vec3(0,1.7,3)}};
const tissues={sutured:3,hookbearer:3,cherub:3,confessor:1,grinder:3,flayed:3,bell:1,twin:3,choir:3,
  gatekeeper:0,archdeacon:5,foreman:0,clock:0};
for(const type of [...Object.keys(Data.ENEMIES),...Object.keys(QuarterBosses)]){
  for(const elite of [false,true]){
    const enemy=new Enemy(game,type,new Vec3(),{instant:true,elite});
    const render=contrast=>{
      calls.length=0;
      game.settings.enemyContrast=contrast;
      enemy.draw(renderer,3);
      assert.equal(calls.length,enemy.parts.length+Number(elite));
      return calls.filter(m=>m.translucency>0);
    };
    const lit=render(false);
    assert.equal(lit.length,tissues[type],type);
    for(const [i,material] of calls.entries()){
      const tag=enemy.parts[i]?.tag;
      assert.ok(material.translucency>=0&&material.translucency<=1);
      if(material.translucency){
        assert.ok(material===enemy.materials.flesh||material===enemy.materials.fleshDark);
        assert.ok(!['robe','mitre','veil'].includes(tag));
        assert.equal(material.alpha,1);
        assert.ok(!material.additive&&material.depthWrite);
      }
    }
    assert.equal(render(true).length,0,type+' · contraste renforcé');
    enemy.hitFlash=1;
    assert.equal(render(false).length,0,type+' · impact');
    game.settings.reducedFlashes=true;
    assert.equal(render(false).length,tissues[type],type+' · flash désactivé');
    game.settings.reducedFlashes=false;
  }
}
console.log('Diffusion · dix castes organiques, trois coques dures, variantes élites et accessibilité.');
