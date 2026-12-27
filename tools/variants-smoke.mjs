import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const window={};
const context=vm.createContext({window});
for(const name of ['core/math','core/engine','game/data','game/quarter-arenas','game/quarter','game/arena','game/entities','game/weapons']){
  vm.runInContext(readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8'),context,{filename:name});
}
vm.runInContext('Math.random=()=>.5',context);
const {Math:{Vec3},Arena,Data:D,Entities:{Player,Enemy},WeaponSystem,QuarterSectors}=window.NT;
const all={saw:true,capsule:true,echo:true},noop=()=>{};
const cues=[],shots=[],lines=[];
const pressed=new Set();
let trigger=false;
const g={
  state:'playing',settings:{},difficulty:D.DIFFICULTIES.unstable,wave:1,enemies:[],spawnQueue:[],
  stats:{damage:0,shots:0,hits:0,headshots:0,essenceSpent:0},loadout:D.loadout(all),
  renderer:{meshes:new Proxy({},{get:(_,name)=>({name})})},
  camera:new window.NT.Engine.Camera(),input:{
    pointerLocked:true,mouseDX:0,mouseDY:0,wheel:0,mouse:i=>!i&&trigger,
    consume:key=>pressed.delete(key),consumeMouse:()=>false
  },
  ui:{hitmarker:noop,toast:noop,announce:noop},particles:{burst:noop},spawnAbilityRing:noop,
  audio:{weaponCue:(...args)=>cues.push(args),gun:(...args)=>shots.push(args),
    hit:noop,wave:noop,melee:noop,playAt:noop,reload:noop,ui:noop,pickup:noop},
  spawnTracer:(...args)=>lines.push(args),spawnArc:noop,killEnemy:noop
};
const p=g.player=new Player(g),a=g.arena=new Arena(g),w=g.weapons=new WeaponSystem(g);
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' ≠ '+y);
const equip=id=>{assert.ok(w.switchTo(id,true));w.switchTimer=w.cooldown=0;};
const enemy=(id,x,z)=>new Enemy(g,id,new Vec3(x,0,z),{instant:true});
const forward=new Vec3(0,0,-1),down=new Vec3(0,-1,0);
const wall={min:new Vec3(-2,0,-3.3),max:new Vec3(2,5,-3)};
const trace=(id,start=g.camera.position,dir=forward)=>w._trace(start,dir,D.WEAPONS[id]);

const standard=['rifle','shotgun','smg','nailgun','chainlance','exorcist'];
assert.deepEqual([...D.loadout()],standard);
assert.deepEqual([...D.loadout(Object.create(all))],standard);
assert.deepEqual([...D.loadout({saw:1,capsule:'true',echo:{}})],standard);
const choices=new Set();
for(let mask=0;mask<8;mask++){
  g.loadout=D.loadout({saw:!!(mask&1),capsule:!!(mask&2),echo:!!(mask&4)});
  choices.add(g.loadout.join(','));
  p.reset('bulwark');w.reset();
  assert.deepEqual(Object.keys(w.states),[...g.loadout.slice(0,2)]);
  assert.deepEqual(g.loadout.map(id=>D.WEAPONS[id].slot).join(','),'1,2,3,4,5,6');
  for(const sector of Object.keys({...D.SECTORS,...QuarterSectors})){
    a.setSector(sector);
    const stations=a.stations.filter(s=>s.type==='armory');
    assert.deepEqual(stations.map(s=>s.weapon).sort().join(','),g.loadout.slice(2).sort().join(','));
  }
}
assert.equal(choices.size,8);
p.essence=1180;
for(const id of ['capsule','echo']){
  const station=a.stations.find(s=>s.weapon===id);
  g.wave=station.unlockWave-1;
  assert.equal(a.activateStation(station),false);
  g.wave++;
  assert.equal(a.activateStation(station),true);
  assert.equal(w.currentId,id);
  assert.equal(a.activateStation(station),false);
}
assert.equal(g.stats.essenceSpent,1180);assert.equal(p.essence,0);
assert.equal(w.switchTo('nailgun',true),false);
p.unlockedWeapons.add('shotgun');
assert.equal(w.switchTo('shotgun',true),false);
p.unlockedWeapons.delete('shotgun');
w.cycle(1);assert.equal(w.currentId,'rifle');
w.cycle(-1);assert.equal(w.currentId,'echo');
for(const i of [3,4,1,2]){
  pressed.add('Digit'+i);w.update(.016);
  assert.equal(w.currentId,g.loadout[i-1]);
}
console.log('Atelier · huit équipements, sept secteurs, achats, sélection directe et cycle.');

a.setSector('sanctum');a.colliders.length=0;
g.camera.position.set(0,1.1,0);g.camera.yaw=g.camera.pitch=0;
g.wave=2;equip('saw');
const plate=enemy('flayed',0,-2),other=enemy('flayed',0,-2.1);
plate.yaw=other.yaw=0;g.enemies=[plate,other];p.modifiers.penetration=2;
a.colliders.push({min:new Vec3(-2,0,-1),max:new Vec3(2,5,-.85)});
for(let i=0;i<4;i++)assert.equal(trace('saw').hit,false);
assert.equal(plate.health,plate.maxHealth);assert.equal(w.chain,0);
a.colliders.pop();
trigger=true;w.update(.01);
near(w.chain,.25);assert.equal(w.hud().signal,'DÉPOSE 1/4');
trigger=false;w.update(.25);
assert.equal(w.chain,0);assert.equal(w.heat,0);
trigger=true;
for(let i=0;i<4;i++)w.update(.12);
assert.ok(plate.stripped);assert.equal(plate.config.frontalArmor,0);
near(other.config.frontalArmor,.58);assert.equal(other.health,other.maxHealth);
near(plate.maxHealth-plate.health,36*(4*.42+1));
assert.equal(w.hud().signal,'DÉPOSÉ');assert.equal(lines.length,1);
assert.ok(w.sawAngle>0);assert.equal(w.muzzleFlash,0);
g.enemies=[enemy('gatekeeper',0,-2)];
for(let i=0;i<8;i++)w.update(.12);
assert.equal(w.jam,1.4);assert.ok(w.hud().alert);
assert.equal(shots.at(-1)[2],1);assert.equal(g.enemies[0].stunTimer,0);
assert.ok(g.enemies[0].health<g.enemies[0].maxHealth);
const charge=w.state().mag;w.update(.8);assert.equal(w.state().mag,charge);
trigger=false;w.update(.61);assert.equal(w.jam,0);assert.equal(w.heat,0);
assert.ok(w.startReload());w.update(2);assert.equal(w.state().reserve,180-13);
assert.equal(w.state().mag,36);
g.enemies=[];g.modeId='quarter';w.state().mag=w.state().reserve=0;
g.waveObjective={type:'rupture',phase:'active',remaining:1,targets:[new Vec3(0,0,-1.7)],live:0,broken:[false]};
assert.ok(w.melee());assert.equal(g.waveObjective.phase,'cleanup');assert.equal(w.state().mag,0);
g.modeId='campaign';g.waveObjective=null;
console.log('Scie · maintien, rupture du contact, blindage individuel, blocage, boss et Q02 sans munitions.');

equip('capsule');a.colliders.push(wall);
assert.ok(w.fire());assert.equal(w.state().mag,3);near(w.trap.position.z,-2.96);
const first=w.trap;
const captive=enemy('sutured',0,-2),hidden=enemy('sutured',0,-4),far=enemy('sutured',5,-3);
const bosses=['gatekeeper','archdeacon','foreman','clock'].map(id=>enemy(id,1,-2));
g.enemies=[captive,hidden,far,...bosses];
w.update(.31);assert.equal(w.captured,0);assert.equal(w.hud().signal,'AMORÇAGE');
w.update(.02);assert.equal(w.captured,1);assert.ok(w.confines(captive));assert.ok(w.hud().bonus);
const free=enemy('sutured',0,-2);
captive.update(.02);free.update(.02);
near(captive.velocity.z/free.velocity.z,.42);
assert.equal(captive.health,captive.maxHealth);assert.equal(captive.slowTimer,0);
captive.position.x=8;w.update(.01);assert.equal(w.captured,0);
captive.position.x=0;g.enemies=[captive,hidden,bosses[0]];
bosses[0].position.x=3;
w._chainArc(captive,30);
assert.equal(hidden.health,hidden.maxHealth);
assert.ok(bosses[0].health<bosses[0].maxHealth);assert.equal(bosses[0].stunTimer,0);
g.enemies=[];trace('capsule',new Vec3(8,2,0),down);
assert.notEqual(first,w.trap);near(w.trap.position.y,.04);
w.update(.32);assert.equal(w.trap.life,3.2);
equip('rifle');w.update(3.21);assert.equal(w.trap,null);
a.setSector('gallery');a.colliders.length=0;trace('capsule',new Vec3(0,4,0),down);
const {x,y,z}=w.trap.position;near(y-a.floorHeight(x,z),.04*Math.sqrt(1.04));
console.log('Capsule · fixation au décor, piste inclinée, délai, sortie, boss, couvert et remplacement unique.');

w.clearVariants();equip('echo');a.setSector('sanctum');a.colliders=[wall];
p.modifiers.penetration=0;
assert.ok(w.fire());near(w.axis.end.z,-3);assert.equal(w.hud().signal,'AXE 4,0 s');
const moving=enemy('grinder',0,-2);
g.enemies=[moving];w.cooldown=0;
assert.ok(w.fire());near(moving.maxHealth-moving.health,96*2.5);
assert.ok(w.hud().bonus);assert.equal(w.axis,null);
g.enemies=[];trace('echo');g.enemies=[enemy('grinder',0,-5)];
const side=new Vec3(3,1.1,-5),left=new Vec3(-1,0,0);
near(trace('echo',side,left).damage,96);assert.equal(w.hud().bonus,false);
trace('echo');w.update(4.01);assert.equal(w.axis,null);
trace('echo');trace('echo');assert.equal(w.axis,null);
trace('echo');w.clearVariants();
assert.equal(w.axis,null);assert.equal(w.hud().signal,'');
assert.deepEqual([...new Set(cues.map(([name])=>name))].sort(),
  ['capsuleEnd','capsuleOpen','echoHit','echoMark','sawJam','sawReady','sawStrip']);
assert.ok(cues.filter(([name])=>name.startsWith('capsule')).every(([,point])=>point instanceof Vec3));
console.log('Écho · première paroi, cible sur l’axe, flanc couvert, expiration et sept signaux sonores.');
