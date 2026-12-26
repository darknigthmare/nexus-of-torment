import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

let roll = .5;
const context = vm.createContext({ window:{}, draw:() => roll });
for (const name of ['core/math','core/engine','game/data','game/entities','game/game']) {
  vm.runInContext(fs.readFileSync(new URL('../src/'+name+'.js', import.meta.url),'utf8'), context);
}
vm.runInContext('Math.random = draw', context);
const { Data, NexusGame, Entities:{ Enemy, Player }, Math:{ Vec3 } } = context.window.NT;
const noop = () => {};
const meshes = new Proxy({}, { get:(target,key) => target[key] ||= {name:String(key)} });
const game = Object.assign(Object.create(NexusGame.prototype), {
  wave:8, modeId:'endless', waveActive:true, difficulty:Data.DIFFICULTIES.unstable,
  renderer:{meshes}, camera:{forward:new Vec3(0,0,-1),yaw:0}, settings:{gore:false},
  arena:{resolvePosition:noop, addBloodDecal:noop}, particles:{burst:noop},
  audio:{enemy:noop}, projectiles:[], stats:NexusGame.prototype._newStats(),
  save:{data:{codex:{enemyKills:{}}}}, score:0, killStreak:0
});
game.player = new Player(game);
game.player.position.set(0,0,0);
const modifier = id => Data.WAVE_MODIFIERS.find(entry => entry.id === id);
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-8, a+' ≠ '+b);
const use = id => { game.currentModifier=modifier(id); assert.ok(game.currentModifier,id); };

// Chaque intervalle pondéré doit pouvoir être tiré, aussi après le dixième office.
for (const [id,first] of [['vigil',4],['responsory',6],['penance',8]]) {
  assert.equal(modifier(id)?.minWave,first);
  for (const wave of [first,9,101]) {
    game.wave=wave;
    use('standard');
    const active = Data.WAVE_MODIFIERS.filter(m => m.id !== 'standard' && m.minWave <= wave);
    const sum = entries => entries.reduce((acc,m) => acc+m.weight,0);
    roll=(sum(active.slice(0,active.indexOf(modifier(id))))+modifier(id).weight/2)/sum(active);
    assert.equal(game._pickModifier().id,id);
    use(id);
    assert.notEqual(game._pickModifier().id,id);
  }
  for (const wave of [1,2,5,10,100]) {
    game.wave=wave;
    assert.equal(game._pickModifier().id,'standard');
  }
}
roll=.5;
game.wave=8;
console.log('OK  Éligibilité, non-répétition, protection des ouvertures et des boss.');

function stride(id, type, x, z, charging=false) {
  use(id);
  const foe=new Enemy(game,type,new Vec3(x,0,z),{instant:true});
  if (charging) {
    foe.state='charge';
    foe.stateTimer=1;
    foe.chargeDirection.set(0,0,1);
  }
  const start=foe.position.clone();
  foe.update(1/30);
  return start.distanceToXZ(foe.position);
}
const ratio = (...args) => stride('vigil',...args)/stride('standard',...args);
near(ratio('sutured',0,-12),.65);
near(ratio('sutured',12,0),1);
near(ratio('sutured',0,12),1.24);
near(ratio('grinder',0,-12,true),1);
near(ratio('cherub',0,-12),1);
console.log('OK  Veille agit de face et de dos, sans accélérer charges ou volants.');

function volley(id,type,boss=false) {
  use(id);
  const owner={height:2,position:new Vec3(0,0,-10),boss};
  game.projectiles.length=0;
  game.spawnEnemyProjectile(owner,type,new Vec3(0,1.12,0),20,12);
  return game.projectiles.slice();
}
const [normal]=volley('standard','sentence');
const split=volley('responsory','sentence');
assert.equal(split.length,2);
near(split[0].velocity.x,-split[1].velocity.x);
for (const shot of split) {
  near(shot.velocity.length(),16.4);
  near(shot.damage,9);
  near(shot.corruption,normal.corruption*.75);
  const clearance=Math.abs(shot.velocity.x/shot.velocity.z)*10;
  assert.ok(clearance > shot.radius+.55);
}
assert.equal(volley('responsory','hook').length,1);
assert.equal(volley('responsory','sentence',true).length,1);
assert.equal(volley('standard','sentence').length,1);
console.log('OK  Répons laisse un passage central et préserve crochets et tirs de boss.');

function finish(source,zone,initial=.4,id='penance') {
  use(id);
  game.player.corruption=initial;
  const foe=new Enemy(game,'sutured',new Vec3(0,0,-5),{instant:true});
  assert.equal(foe.takeDamage(1,{source,zone}).killed,false);
  near(game.player.corruption,initial);
  assert.equal(foe.takeDamage(10000,{source,zone}).killed,true);
  const after=game.player.corruption;
  assert.equal(foe.takeDamage(10000,{source,zone}).killed,false);
  near(game.player.corruption,after);
  return after;
}
near(finish('weapon','head'),.34);
near(finish('melee','body',.01),0);
near(finish('weapon','body'),.4+.015*(1-game.player.classData.corruptionResist)*game.difficulty.corruption);
near(finish('weapon','body',1),1);
near(finish('weapon','body',.4,'standard'),.4);
for (const source of ['grenade','purifier_burn','shock','rupture','chain']) near(finish(source,'body'),.4);
console.log('OK  Pénitence tient compte du coup fatal, des résistances et des bornes.');
