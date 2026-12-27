import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const window={};
let draws=0;
const context=vm.createContext({window,random:()=>((++draws*61)%257)/257});
vm.runInContext('Math.random=random',context);
for(const name of ['core/math','core/engine','game/data','game/quarter-arenas','game/entities','game/weapons']){
  vm.runInContext(readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8'),context,{filename:name});
}
const {Math:{Vec3},Engine:{ParticleSystem},QuarterSectors,WeaponSystem,Data}=window.NT;
const particles=Object.assign(Object.create(ParticleSystem.prototype),{particles:[],maxParticles:32});
const arena={sector:QuarterSectors.works};
const settings={},game={arena,particles,settings,enemies:[],stats:{damage:0},audio:{hit(){}},ui:{hitmarker(){}}};
const weapons=Object.assign(Object.create(WeaponSystem.prototype),{
  game,player:{damageMultiplier:()=>1,modifiers:{penetration:0,chainChance:0}}
});
const origin=new Vec3(0,1.7,2),dir=new Vec3(0,0,-1);
const wall={min:new Vec3(-6,0,-2),max:new Vec3(6,4,-1)};
arena.raycastWorld=()=>({hit:true,distance:3,collider:wall});
const trace=()=>weapons._trace(origin,dir,Data.WEAPONS.rifle);
const cone=(axis,angle)=>{
  assert.ok(particles.particles.length);
  for(const p of particles.particles){
    assert.ok(p.velocity.length()>0);
    assert.ok(p.velocity.clone().normalize().dot(axis)>=Math.cos(angle)-1e-6);
  }
};
const result=trace();
assert.equal(result.hit,false);
assert.equal(result.position.z,-1);
assert.equal(particles.particles.length,5);
cone(new Vec3(0,0,1),.48);
assert.deepEqual(dir,new Vec3(0,0,-1));
const full=particles.particles[0];
const normalCost=draws;
assert.equal(normalCost,25);
particles.clear();
settings.reducedMotion=settings.reducedFlashes=true;
trace();
assert.equal(draws,normalCost*2);
assert.equal(particles.particles.length,2);
assert.ok(particles.particles.every(p=>p.life<=.14&&p.velocity.length()<=1.65&&p.color[3]<.25));
settings.reducedMotion=settings.reducedFlashes=false;
particles.clear();
weapons._impact(new Vec3(0,1,-1),new Vec3(1,0,-.01).normalize(),null,14,wall);
assert.ok(particles.particles.every(p=>p.velocity.z>0),'Un tir rasant ne doit pas traverser la paroi.');
particles.clear();
arena.sector=QuarterSectors.gallery;
const floor=arena.sector.floorHeight;
const slope=new Vec3(0,1,.2).normalize();
weapons._impact(new Vec3(0,floor(0,0),0),slope.clone().scale(-1),null,10,{tag:'floor'});
cone(slope,.48);
const spark=particles.particles[0];
spark.velocity.set(0,-1,0);
particles.update(.01);
assert.ok(spark.position.y>=floor(0,0)&&spark.velocity.y>0);
particles.clear();
particles.burst(origin,{direction:new Vec3(0,1,0),spray:'muzzle',count:10});
cone(new Vec3(0,1,0),.31);
particles.clear();
game.enemies=[{alive:true,spawnTimer:0,raycast:()=>({hit:true,distance:2,zone:'body'}),
  takeDamage:damage=>({damage,killed:false})}];
assert.equal(trace().damage,Data.WEAPONS.rifle.damage);
assert.equal(particles.particles.length,8);
assert.ok(particles.particles[0].color[1]<full.color[1]);
cone(new Vec3(0,0,1),.76);
particles.clear();
settings.gore=false;
trace();
assert.equal(particles.particles.length,3);
assert.ok(particles.particles.every(p=>Math.abs(p.color[0]-p.color[1])<.05));
particles.clear();
game.enemies[0].quarter=true;
trace();
assert.deepEqual(particles.particles[0].color,full.color);
assert.equal(game.stats.damage,Data.WEAPONS.rifle.damage*3);
particles.clear();
game.enemies[0].quarter=false;
game.enemies[0].type='gatekeeper';
trace();
assert.deepEqual(particles.particles[0].color,full.color);
const first=particles.particles[0];
for(let i=0;i<10;i++)trace();
assert.equal(particles.particles.length,particles.maxParticles);
assert.equal(particles.particles[0],first);
particles.update(2);
assert.equal(particles.particles.length,0);
console.log('Projections · impacts, mur rasant, rampe, canon, automates, budget, accessibilité et dégâts vérifiés.');
