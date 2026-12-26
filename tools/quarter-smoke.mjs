import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const disk = new Map(); let blockedStorage = false;
// Snapshot equality tests compare gameplay state, not wall-clock scheduling.
// Keep the persisted savedAt field intact under a deterministic VM clock.
const fixedNow = Date.UTC(2026,7,31,12);
class FixtureDate extends Date {
  constructor(...args) { super(...(args.length ? args : [fixedNow])); }
  static now() { return fixedNow; }
}
const context = vm.createContext({
  window:{}, console, setTimeout, clearTimeout, structuredClone, Date:FixtureDate, performance:{now:() => 0},
  document:{dispatchEvent() {},body:{classList:{toggle() {}}}},
  CustomEvent:class { constructor(type, options) {this.type=type;this.detail=options?.detail;} },
  localStorage:{getItem:key => disk.get(key) ?? null,setItem(key,value) {if (blockedStorage) throw new Error('QuotaExceededError');disk.set(key,value);}}
});
for (const relative of ['src/core/math.js','src/core/engine.js','src/game/data.js','src/game/story.js','src/game/quarter-arenas.js','src/game/quarter.js','src/game/progression.js','src/game/arena.js','src/game/entities.js','src/game/weapons.js','src/game/game.js']) {
  vm.runInContext(fs.readFileSync(path.join(root,relative),'utf8'),context,{filename:relative});
}
vm.runInContext('Math.random = () => .5',context);
const NT = context.window.NT, {Vec3} = NT.Math;
const noop = () => {};
const meshes = new Proxy({}, {get:(target,id) => target[id] || (target[id]={name:String(id)})});
let passed = 0, failed = 0, serial = 0;
function test(label, run) {
  try {run(); passed++; console.log('OK  '+label);}
  catch (error) {failed++;console.error('FAIL '+label+' : '+error.stack);}
}
const json = value => JSON.stringify(value);
function defaults() {
  return {
    version:3,settings:{sensitivity:1,volume:.72,fov:82,renderScale:1,hudScale:1,shakeIntensity:1,headBob:true,reducedFlashes:false,reducedMotion:false,gore:false,invertY:false,uiContrast:false,enemyContrast:false,subtitles:true,guidedHints:true,timedUpgrades:false,bindings:NT.Engine.Input.defaultBindings()},
    shards:0,meta:Object.fromEntries(Object.keys(NT.Data.META_UPGRADES).map(id => [id,0])),codex:{enemyKills:{}},
    records:{bestWave:0,bestScore:0,lifetimeKills:0,bossKills:0,headshots:0,damage:0,runs:0,playTime:0},
    quarter:NT.Quarter.defaults(),activeRun:null,progression:NT.Progression.create()
  };
}
function fixture(key = 'story-fixture-'+serial++) {
  const game = Object.create(NT.NexusGame.prototype), pressed = new Set(), held = new Set();
  Object.assign(game,{
    state:'menu',previousState:'menu',modeId:'campaign',sectorId:'sanctum',wave:0,waveActive:false,
    story:null,pendingStoryChoice:null,storyArchives:[],currentStoryMission:null,currentStoryChapter:null,
    settings:defaults().settings,time:0,runTime:0,score:0,killStreak:0,killStreakTimer:0,
    intermissionDuration:20,intermissionReadyDelay:0,pendingUpgrade:false,intermissionActive:false,
    extractionActive:false,extractionDuration:3.2,runFinalized:true,
    enemies:[],projectiles:[],pickups:[],tracers:[],arcs:[],rings:[],hallucinations:[],spawnQueue:[],
    camera:new NT.Engine.Camera(),renderer:{meshes,draw:noop},particles:{clear:noop,burst:noop,spawn:noop},
    spawnAbilityRing:noop,spawnArc:noop,spawnTracer:noop,
    audio:new Proxy({}, {get:() => noop}),
    ui:{hitmarker:noop,enterGame:noop,showMainMenu:noop,announce:noop,subtitle:noop,toast:noop,update:noop,damageFlash:noop,hideStoryChoice:noop,
      showStoryChoice(choice,callback) {game.presentedChoice=choice;game.choiceCallback=callback;},
      showUpgrades(options) {game.upgradeOptions=options;},showVictory(result) {game.result=result;},showGameOver(result) {game.result=result;}},
    input:{pointerLocked:true,mouseDX:0,mouseDY:0,wheel:0,combatReady:() => true,requestLock:noop,exitLock:noop,
      key:code=>held.has(code),keyAny:(...codes) => codes.some(code => held.has(code)),consume:code => pressed.delete(code),mouse:() => false,consumeMouse:() => false,
      clearPhysicalInputs() {pressed.clear();held.clear();},clearVirtualInputs:noop},
    save:new NT.Engine.SaveStore(key,defaults()),pressed,held
  });
  game.player = new NT.Entities.Player(game);
  game.arena = new NT.Arena(game);
  game.weapons = new NT.WeaponSystem(game);
  return game;
}

function interact(g,position){
  g.player.position.copy(position);
  g.pressed.add('KeyE');g._handleInteraction();
}
function fire(g,i){
  const o=g.waveObjective,p=o.targets[i];
  g.player.position.copy(p);g.player.position.z+=1.65;
  g.camera.position.set(p.x,p.y+1.23,p.z+1.65);
  g.camera.yaw=g.camera.pitch=0;
  g.weapons.meleeCooldown=0;g.weapons.switchTimer=0;
  assert.ok(g.weapons.melee());
  g._updateWaveObjective(.45);
}
for (const difficulty of Object.keys(NT.Data.DIFFICULTIES)) test('Q01–Q12 assistés · 11 rechargements · '+difficulty,()=>{
  const key='quarter-'+difficulty;
  let g=fixture(key);
  g.startRun('bulwark',difficulty,'quarter','ossuary');
  for(let n=1;n<=12;n++){
    assert.equal(g.wave,n);assert.equal(g.sectorId,NT.Quarter.sectorFor(n));
    const o=g.waveObjective;
    NT.Quarter.draw(g,1);
    assert.equal(g.save.data.quarter.wave,n);
    assert.equal(g.save.data.progression.storyWave,0);
    if(difficulty!=='nexus')for(const a of g.storyArchives){
      if(a.collected)continue;
      interact(g,a.position);assert.ok(a.collected,a.title);
      assert.equal(g._activateStoryInteraction({type:'archive',id:a.id}),false);
    }
    if(o.type==='rupture'){
      assert.ok(!g._canCompleteWave());
      if(n===2){
        for(let i=0;i<3;i++)fire(g,1-o.live);
        assert.equal(o.errors,3);assert.equal(g.enemies.length,2);
        if (difficulty==='red') {
          const t=o.targets[o.live], dir=new Vec3(0,0,-1);
          const result=g.weapons._trace(new Vec3(t.x,t.y+1.23,t.z+1.6),dir,NT.Data.WEAPONS.rifle);
          assert.equal(result.hit,true);
        } else fire(g,o.live);
      }else{
        fire(g,0);assert.ok(g.enemies.some(e=>e.type==='grinder'));fire(g,1);
      }
      assert.equal(o.phase,'cleanup');
    }
    if(o.type==='divert'){
      for(let j=0;j<800&&!o.cycles;j++)g._updateWaveObjective(.05);
      assert.equal(o.cycles,1);
      interact(g,o.lever);assert.ok(o.diverted);
      for(let j=0;j<800&&o.phase==='active';j++)g._updateWaveObjective(.05);
      assert.equal(o.phase,'cleanup');
    }
    if(o.type==='counter'){
      for(let i=0;i<2;i++){
        interact(g,o.position);
        g._updateWaveObjective(.05);
        assert.equal(o.index,i);
        g.held.add('KeyE');
        for(let j=0;j<80&&o.index===i;j++)g._updateWaveObjective(.05);
        g.held.clear();assert.equal(o.index,i+1);
      }
      assert.equal(o.phase,'cleanup');
    }
    if(o.type==='boss'){
      assert.equal(g.spawnQueue[0].type,n===6?'foreman':'clock');
      g._updateWaveDirector(1);
      const boss=g.enemies.find(e=>e.boss);
      assert.ok(boss);
      interact(g,o.position);g.held.add('KeyE');
      for(let j=0;j<800&&boss.exposureTimer===0;j++)g._updateWaveObjective(.05);
      g.held.clear();assert.ok(boss.exposureTimer>0);
    }
    if(o.type==='transport'){
      interact(g,o.pickupPosition);assert.ok(o.carrying);assert.ok(g.storyMoveSpeedMultiplier()<1);
      g.player.position.copy(o.deliveryPosition);g._updateWaveObjective(3);
      assert.equal(o.phase,'cleanup');
    }
    if(o.type==='relay'){
      for(let i=0;i<3;i++){
        g.player.position.copy(o.position);g._updateWaveObjective(3);assert.equal(o.index,i+1);
      }
      assert.equal(o.phase,'cleanup');
    }
    let steps=0;
    while(g.waveActive&&!g.extractionActive&&steps++<150){
      g._updateWaveDirector(1);
      for(const e of [...g.enemies])if(e.alive){e.spawnTimer=0;e.takeDamage(1e8,{zone:'head',headMultiplier:1,source:'qa-assisted'});}
      g.enemies=g.enemies.filter(e=>e.alive);
      g._updateWaveObjective(.1);g._updateWaveDirector(.1);
    }
    assert.ok(steps<150,'Office '+n);
    if(n===12)break;
    assert.ok(g.pendingUpgrade);g._presentUpgrades();g.applyUpgrade(g.upgradeOptions[0]);
    assert.ok(g.intermissionActive);assert.equal(g.save.status.dirty,false);
    const raw=JSON.parse(g.save.exportJSON());
    assert.equal(raw.activeRun.nextWave,n+1);
    raw.activeRun.sectorId='sanctum';
    assert.equal(g.save.importJSON(JSON.stringify(raw)).ok,false);
    const restored=fixture(key);
    assert.ok(restored.resumeSavedRun(),'Reprise Q'+(n+1));
    assert.equal(restored.sectorId,g.sectorId);assert.equal(restored.player.essence,g.player.essence);
    g=restored;assert.ok(g._startWaveFromIntermission());
  }
  assert.ok(g.extractionActive);g.player.position.copy(g.extractionZone.position);g._updateExtraction(4);
  assert.equal(g.state,'victory');assert.equal(g.result.storyEnding.id,'quarter');assert.equal(g.result.sectors,4);
  const data=fixture(key).save.data;
  assert.equal(data.quarter.closed,true);assert.equal(data.activeRun,null);
  assert.equal(Object.values(data.quarter.archives).filter(Boolean).length,difficulty==='nexus'?0:8);
  assert.equal(data.codex.enemyKills.clock,1);assert.equal(data.codex.enemyKills.foreman,1);
  assert.ok(g.continueEndless());assert.equal(g.sectorId,'sanctum');assert.ok(g._validateActiveRun(g.save.data.activeRun));
});
test('Mort, réinitialisation et bornes du dossier du Quart',()=>{
  const g=fixture();g.startRun('bulwark','red','quarter');g._finalizeRun('death',true);
  assert.equal(g.save.data.activeRun,null);assert.equal(g.save.data.quarter.closed,false);
  const raw=JSON.parse(g.save.exportJSON());raw.quarter.wave=13;
  assert.equal(g.save.importJSON(JSON.stringify(raw)).ok,false);
  g.startRun('bulwark','containment','story');assert.equal(g.sectorId,'sanctum');
  assert.equal(g.save.data.quarter.wave,1);
});
console.log('Quart fantôme · '+passed+' réussis, '+failed+' échoués.');
if(failed)process.exitCode=1;
