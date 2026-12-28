import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import vm from 'node:vm';
const context=vm.createContext({window:{}});
for(const f of ['core/math','core/engine','game/data','game/sculpt','game/armory','game/entities']){
  vm.runInContext(readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8'),context,{filename:f});
}
const {Armory,Entities:{Pickup,Projectile},Math:{Vec3}}=context.window.NT;
const renderer={
  meshes:{plane:{},sphere8:{},cube:{},cylinder8:{},cylinder6:{}},
  effectiveScale:1,camera:{position:new Vec3(0,0,2)},
  draw(mesh,matrix,mat){
    assert(mesh&&mat&&matrix.every(Number.isFinite));
    draws.push({mesh,matrix:[...matrix],mat});
  }
};
let seen=0,total=0,compact=0;
const draws=[];
const slant=(x,z)=>.16*x+.27*z;
const game={settings:{},arena:{floorHeight:slant,sector:{floorHeight:slant}},
  player:{position:new Vec3(-4,0,0),heal:n=>seen+=n,addArmor:n=>seen+=n,essence:0},
  weapons:{refillReserves:f=>seen+=100*f},particles:{burst(){}},audio:{pickup(){}},ui:{toast(){}}
};
const origin=new Vec3(1,0,1);
const pickups=['health','armor','ammo','essence'];
const projectiles=['hook','bone','sentence','bolt','corruption','grenade'];
const velocity=new Vec3(-3.74,2,-1.1);
for(const id of [...pickups,...projectiles]){
  const supply=pickups.includes(id);
  const a=supply?new Pickup(game,id,origin):new Projectile(game,{type:id,position:origin,velocity});
  const first=Armory.prop(renderer,id);
  assert.equal(first,Armory.prop(renderer,id));
  assert.equal(first.name,'item/'+id);
  for(const mesh of [first,first.mid]){
    const {vertices,indices,colors}=mesh;
    assert(vertices.every(Number.isFinite)&&vertices.length/2===colors.length);
    assert(indices.every(i=>i<vertices.length/8));
    assert(mesh.triangles>=48&&mesh.triangles<2100);
    assert(colors.some((k,i)=>i%4===3&&k===8),'témoin absent sur '+mesh.name);
    for(let i=0;i<vertices.length;i+=8){
      assert(Math.hypot(vertices[i],vertices[i+1],vertices[i+2])<=.779);
    }
  }
  assert(first.mid.triangles<first.triangles*.6);
  total+=first.triangles;compact+=first.mid.triangles;
  const draw=(z=2,t=1)=>{
    renderer.camera.position.z=z;
    draws.length=0;
    a.draw(renderer,t);
    assert.equal(draws.length,supply?2:1);
    return draws[0];
  };
  const full=draw();
  assert.equal(full.mesh,first);
  assert.equal(draw(10).mesh,first.mid);
  assert(draw(25).mat.additive);
  renderer.effectiveScale=.7;
  assert.equal(draw().mesh,first.mid);
  renderer.effectiveScale=1;
  game.settings.reducedMotion=true;
  const initial=draw().matrix;
  if(supply){
    const stamp=draws[1];
    assert.equal(stamp.mesh,renderer.meshes.plane);
    assert.equal(stamp.mat.pattern,16);
    assert.equal(stamp.mat.pulse,1);
    assert(Math.abs(stamp.matrix[1]/stamp.matrix[0]-.16)<1e-6);
    assert(Math.abs(stamp.matrix[9]/stamp.matrix[10]-.27)<1e-6);
    a.update(11);
    assert.deepEqual(draw(2,12).matrix,initial);
    assert.equal(draws[1].mat.pulse,.45);
    game.player.position.copy(a.position);
    a.update(.01);
    assert(!a.alive);
    game.player.position.set(-4,0,0);
    const expired=new Pickup(game,id,origin);
    expired.update(20);
    assert(!expired.alive);
  }else{
    assert.deepEqual(draw(2,6).matrix,initial);
    if(id!=='grenade'){
      const y=new Vec3(...initial.slice(4,7)).normalize();
      assert(y.distanceTo(velocity.clone().normalize())<1e-5);
      a.velocity.set(0,0,0);
      assert(draw().matrix.every(Number.isFinite));
    }
    game.settings.enemyContrast=true;
    assert(draw().mat.additive);
    game.settings.enemyContrast=false;
    assert.equal(a.position.distanceTo(origin),0);
  }
  game.settings.reducedMotion=false;
}
assert.equal(seen,24+22+24);
assert.equal(game.player.essence,35);
assert.equal(Armory.prop(renderer,'toString'),null);
console.log('OK 4 réserves, 6 projectiles, '+total+' triangles de proximité, '+compact+' à distance. Trajectoires, pente, expiration, mouvement réduit et récupération.');

const stations=['shock','archive','witness','seal','stationRing','pedestal'];
let near=0,far=0;
for(const id of stations){
  const first=Armory.prop(renderer,id);
  assert.equal(first,Armory.prop(renderer,id));
  for(const mesh of [first,first.mid]){
    const {vertices,indices,colors}=mesh;
    assert(vertices.every(Number.isFinite)&&vertices.length/2===colors.length);
    assert(indices.every(i=>i<vertices.length/8));
    assert(mesh.triangles>=70&&mesh.triangles<=5500);
    for(let i=0;i<vertices.length;i+=8)
      assert(Math.hypot(vertices[i],vertices[i+1],vertices[i+2])<=.82);
  }
  assert(first.mid.triangles<first.triangles*.7);
  near+=first.triangles;far+=first.mid.triangles;
}
console.log('OK Six pièces des stations et archives, '+near+' triangles de proximité, '+far+' à distance.');
