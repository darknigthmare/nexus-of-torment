import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context=vm.createContext({window:{}});
for(const f of ['core/math','core/engine','game/data','game/quarter-arenas','game/sculpt','game/ruins','game/arena','game/entities']){
  vm.runInContext(fs.readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8'),context,{filename:f});
}
const {Data,QuarterSectors,Arena,Engine,Entities,Math:{Vec3}}=context.window.NT;
assert.deepEqual(Object.keys(Data.SECTORS),['sanctum','nave','ossuary']);
assert.deepEqual(Object.keys(QuarterSectors),['chapel','works','gallery','heart']);
// Résoudre les décors dans les mêmes moules que ceux transmis à WebGL.
const forms=context.window.NT.Ruins.forms(mesh=>mesh);
assert(forms.castPlate.triangles>12);
const game={
  renderer:{meshes:new Proxy({},{get:(_,key)=>key}),draw(){}},
  camera:new Engine.Camera(),input:{mouseDX:0,mouseDY:0,keyAny:()=>false,consume:()=>false,pad:{}},
  settings:{sensitivity:1},audio:{},particles:{spawn(){}},wave:10,difficulty:Data.DIFFICULTIES.unstable
};
const arena=game.arena=new Arena(game);
const player=game.player=new Entities.Player(game);
const signatures={chapel:'ventricle',works:'crosshead',gallery:'ramp',heart:'registry'};
const vector=([x,y,z])=>new Vec3(x,y,z);
const close=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' ≠ '+b);
for(const [id,sector] of Object.entries(QuarterSectors)){
  arena.setSector(id);
  assert.equal(arena.sector,sector);
  assert.equal(arena.stations.length,7);
  assert.equal(arena.spawnPoints.length,20);
  assert.equal(sector.lighting.length,3);
  assert.equal(sector.points.archives.length,2);
  assert.ok(arena.lamps.length>=6);
  assert.ok(arena.staticParts.some(p=>p.tag===signatures[id]));
  assert.ok(arena.staticParts.every(p=>p.matrix.every(Number.isFinite)));
  assert.ok(arena.dynamicParts.length<=12);
  for(const p of [...arena.staticParts,...arena.dynamicParts]) {
    assert.ok(Object.hasOwn(forms,p.mesh)||Object.hasOwn(Engine.Geometry,p.mesh.replace(/\d+$/,'')) || ['torusLow','cone8','cone6'].includes(p.mesh),p.mesh);
    assert.ok(p.material,p.tag);
  }
  for(const option of [false,true]){
    game.settings.reducedMotion=option;
    const frame=t=>{
      arena.update(1/60,t);
      arena.draw(t);
      return arena.dynamicParts.map(p=>Array.from(p.transform.matrix));
    };
    const before=frame(2),after=frame(4);
    assert.ok(before.flat().every(Number.isFinite));
    if(option) assert.deepEqual(before,after);
    else assert.notDeepEqual(before,after);
  }

  // Propagation sur la grille à rayon majoré, portes encore fermées.
  const queue=[],visited=new Set();
  function visit(x,z){
    const key=x+','+z;
    if(visited.has(key) || !arena._positionClear({x,z},.57)) return;
    visited.add(key);
    queue.push([x,z]);
  }
  const [sx,,sz]=sector.startPosition;
  visit(sx,sz);
  for(const [x,z] of queue){
    visit(x-.5,z); visit(x+.5,z); visit(x,z-.5); visit(x,z+.5);
  }
  function check(name,[x,y,z],radius=.52){
    const label=[id,name,x,y,z].join(' ');
    assert.ok(arena._positionClear({x,z},radius),'collision '+label);
    close(arena.floorHeight(x,z),y);
    assert.ok(queue.some(([u,v])=>(x-u)**2+(z-v)**2<1),'inaccessible '+label);
  }
  for(const [name,value] of Object.entries({...sector.objectiveAnchors,...sector.points,start:sector.startPosition})){
    for(const point of Array.isArray(value[0])?value:[value]) check(name,point);
  }
  for(const {position:{x,y,z}} of arena.spawnPoints) check('spawn',[x,y,z],1.2);
  if(sector.points.belt){
    const {belt:[a,b,c],press,dock,lever}=sector.points;
    const eye=vector(lever).add(new Vec3(0,1.72,0));
    for(const [from,to] of [[a,b],[b,c],[c,dock],[c,press],[press,a]]){
      for(let i=0;i<=40;i++){
        const load=vector(from).scale(1-i/40).addScaled(vector(to),i/40);
        assert.ok(arena._positionClear(load,.72),'caisse en collision');
        assert.ok(!arena.lineBlocked(eye,load.add(new Vec3(0,1,0))),'convoyeur masqué');
      }
    }
  }
  for(const station of arena.stations){
    const {x,y,z}=station.position;
    close(y,arena.floorHeight(x,z));
    assert.ok(queue.some(([u,v])=>(x-u)**2+(z-v)**2<2.4**2),station.id);
  }
  console.log('OK',sector.name,queue.length,'points accessibles, 7 stations, 20 entrées,',arena.dynamicParts.length,'pièces animées.');
}

arena.setSector('chapel');
const left=new Vec3(-15,1,0),right=new Vec3(15,1,0);
assert.ok(arena.lineBlocked(left,right));
assert.ok(arena.openShortcut());
assert.ok(!arena.lineBlocked(left,right));
assert.ok(arena._positionClear({x:11,z:0},.8));
arena.reset();
assert.ok(arena.lineBlocked(left,right));
assert.ok(!arena._positionClear({x:-11,z:0},.8));
console.log('OK raccourci des deux galeries et remise à zéro.');

arena.setSector('heart');
for(let z=-20;z<=23;z+=.25) assert.ok(arena._positionClear({x:0,z},2.4));
game.settings.reducedMotion=false;
game.waveObjective={relayIndex:1,holding:false};
const plates=()=>arena.dynamicParts.filter(p=>p.tag==='relay-plate').map(p=>p.transform.rotation.y);
const before=plates();
arena.update(.1,2);
assert.deepEqual(plates().slice(0,2),before.slice(0,2));
assert.notDeepEqual(plates().slice(2),before.slice(2));
game.waveObjective.holding=true;
const held=plates();
arena.update(.1,3);
assert.deepEqual(plates(),held);
console.log('OK couronnes, stabilisation, axe d’évacuation de 4,8 m.');

arena.setSector('gallery');
for(const [x,direction] of [[-13,1],[0,-1],[13,1]]){
  player.position.set(x,direction>0?0:2.4,direction*8);
  player.velocity.set(0,0,0);
  game.input.pad.forward=direction;
  for(let i=0;i<300;i++){
    player.update(1/60);
    close(player.position.y,arena.floorHeight(x,player.position.z));
    assert.equal(player.grounded,true);
    if(player.position.z*direction<-7) break;
  }
  assert.ok(player.position.z*direction<-7);
}
game.input.pad.forward=0;
game.input.consume=key=>key==='Space';
player.update(1/60);
assert.equal(player.grounded,false);
game.input.consume=()=>false;
for(let i=0;i<100;i++) player.update(1/60);
close(player.position.y,2.4);
const pos=new Vec3(0,0,-12);
const pickup=new Entities.Pickup(game,'ammo',pos);
const grunt=new Entities.Enemy(game,'sutured',pos);
close(pickup.position.y,2.75);
close(grunt.position.y,2.4);
const grenade=new Entities.Projectile(game,{position:new Vec3(0,2.53,-10),velocity:new Vec3(0,-2,0),type:'grenade',bounces:1});
grenade.update(.02);
close(grenade.position.y,2.52);
assert.ok(grenade.velocity.y>0);
const rampHit=arena.raycastWorld(new Vec3(0,1.2,12),new Vec3(0,0,-1));
assert.equal(rampHit.collider.tag,'floor');
close(rampHit.distance,12);
assert.equal(arena.lineBlocked(new Vec3(0,1.6,8),new Vec3(0,4,-8)),false);
console.log('OK trois rampes, saut, butin, ennemi, rebond et interception des tirs.');
arena.setSector('sanctum');
assert.equal(arena.floorHeight(0,-15),0);
assert.equal(arena.openShortcut(),false);
