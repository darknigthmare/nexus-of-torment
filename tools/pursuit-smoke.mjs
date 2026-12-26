import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context=vm.createContext({window:{}});
for(const f of ['core/math','core/engine','game/data','game/quarter-arenas','game/arena','game/entities','game/game']){
  vm.runInContext(fs.readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8'),context,{filename:f});
}
const {NexusGame,Arena,Engine,Math:{Vec3}}=context.window.NT;
const game=Object.assign(Object.create(NexusGame.prototype),{
  renderer:{meshes:new Proxy({},{get:(_,key)=>key})},camera:new Engine.Camera(),
  settings:{guidedHints:true},player:{position:new Vec3(),radius:.42},modeId:'quarter',
  wave:10,waveActive:true,waveObjective:{type:'relay',phase:'cleanup'},stats:{kills:0},
  enemies:[],spawnQueue:[],spawnsRemaining:0
});
const arena=game.arena=new Arena(game);
function place(x,z){
  const y=arena.floorHeight(x,z);
  game.player.position.set(x,y,z);
  game.camera.position.set(x,y+1.72,z);
}
function enemy(x,z,height){
  return {alive:true,state:'seek',config:{flying:height!==undefined},height:2,spawnTimer:0,
    position:new Vec3(x,height??arena.floorHeight(x,z),z)};
}
const hint=dt=>{game._updatePursuit(dt);return game.pursuitHint?.label};
arena.setSector('heart');
place(-7,13);
const behindCover=enemy(-7,5), exposed=enemy(-7,25);
game.enemies=[behindCover,exposed];
assert.equal(hint(7.99),undefined);
assert.equal(hint(.02),'CIBLE');
assert.equal(game.pursuitHint.position,exposed.position);
exposed.state='vanish';
assert.equal(hint(.01),undefined);
exposed.state='appear';
assert.equal(hint(.25),'PISTE');
game.enemies.pop();
game.stats.kills++;
assert.equal(hint(.25),undefined);
assert.equal(hint(7.5),undefined);
assert.equal(hint(.3),'PISTE');
assert.equal(game.pursuitHint.phase,'active');
assert.equal(game.pursuitHint.type,'pursuit');
assert.notEqual(game.pursuitHint.position,behindCover.position);
console.log('OK · Q10, délai de huit secondes, priorité à la cible visible, disparition et réarmement.');

for(const type of ['relay','counter','hunt','rupture','divert','hold','transport','boss']){
  game.waveObjective={type,phase:'active'};
  assert.equal(hint(20),undefined);
}
game.waveObjective={type:'purge',phase:'active'};
assert.equal(hint(8),'PISTE');
for(const [obj,key,value] of [
  [game,'waveActive',false],[game,'extractionActive',true],[game,'intermissionActive',true],
  [game.settings,'guidedHints',false],[game,'spawnQueue',[{}]],[game,'spawnsRemaining',1],
  [behindCover,'boss',true],[game,'enemies',[]],[game,'enemies',Array.from({length:4},()=>enemy(0,0))]
]){
  const old=obj[key];obj[key]=value;
  assert.equal(hint(20),undefined,key);
  obj[key]=old;
}
behindCover.spawnTimer=.7;
assert.equal(hint(20),undefined);
behindCover.spawnTimer=0;
assert.equal(hint(1),undefined);
assert.equal(hint(7),'PISTE');
console.log('OK · suppression pendant objectifs, renforts, boss, intermission, extraction ou désactivation.');

function follow(){
  const target=game.enemies[0].position,origin=game.player.position;
  const before=target.clone();
  for(let i=0;i<20;i++){
    const label=hint(.3);
    if(label==='CIBLE'){
      assert.ok(i>0);
      assert.deepEqual(target,before);
      return;
    }
    assert.equal(label,'PISTE');
    const p=game.pursuitHint.position;
    assert.ok(p.distanceToXZ(origin)>.1 && p.distanceToXZ(origin)<=9);
    assert.equal(p.y,arena.floorHeight(p.x,p.z));
    for(let n=1;n<=100;n++){
      const v=origin.clone().scale(1-n/100).addScaled(p,n/100);
      assert.ok(arena._positionClear(v,game.player.radius),'Le passage doit laisser passer le joueur.');
    }
    place(p.x,p.z);
  }
  assert.fail('La piste doit ouvrir une ligne de tir.');
}
follow();
arena.setSector('chapel');place(7,0);game.enemies=[enemy(15,0)];
assert.equal(hint(.3),'PISTE');
arena.openShortcut();
assert.equal(hint(.3),'CIBLE');
arena.reset();
follow();
arena.setSector('gallery');place(0,10);game.enemies=[enemy(0,-10)];
assert.equal(hint(.3),'CIBLE EN HAUT');
place(0,-10);game.enemies=[enemy(0,10)];
assert.equal(hint(.3),'CIBLE EN BAS');
place(0,10);game.enemies=[enemy(1,10,3.8)];
assert.equal(hint(.3),'CIBLE EN HAUT');
console.log('OK · détour praticable du Cœur et de la Chapelle, raccourci, deux paliers et cible volante.');

let count=0;
for(const id of ['sanctum','nave','ossuary','chapel','works','gallery','heart']){
  arena.setSector(id);
  for(const entry of arena.spawnPoints){
    assert.ok(arena._positionClear(entry.position,1.2),id+' · point '+entry.index);
    count++;
  }
}
assert.equal(count,144);
console.log('OK · 144 points d’apparition hors collision, marge de 1,20 m sur les sept secteurs.');

const noop=()=>{};
Object.assign(game,{wave:6,killStreak:0,save:{data:{codex:{enemyKills:{}}}},particles:{burst:noop},
  stats:{kills:0,bossKills:0},audio:{enemy:noop},_progressEvent:noop,ui:{announce:noop,subtitle:noop},
  spawnAbilityRing:noop,difficulty:{reward:1},waveObjective:{type:'boss',phase:'active'}});
Object.assign(game.player,{essence:0,modifiers:{essenceMul:1,ruptureChance:0}});
const boss={...enemy(0,0),boss:true,type:'foreman',radius:1,dropChance:0,config:{name:'Contremaître',reward:0,score:0}};
game.killEnemy(boss);
assert.equal(game.waveObjective.phase,'cleanup');
assert.match(game.objectiveText,/PURGEZ LES SURVIVANTS/);
game.wave=12;
game.waveObjective={type:'boss',phase:'active'};
game.killEnemy({...boss,type:'clock'});
assert.equal(game.waveObjective.type,'extraction');
assert.equal(hint(9),undefined);
console.log('OK · Q06 passe au nettoyage à la mort du boss, Q12 préserve l’extraction.');
