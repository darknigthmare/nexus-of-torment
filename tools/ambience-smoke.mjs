import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const context=vm.createContext({window:{}});
for(const f of ['core/math','core/audio','game/data','game/quarter-arenas'])
  vm.runInContext(readFileSync(new URL('../src/'+f+'.js', import.meta.url),'utf8'),context);
const NT=context.window.NT;
const sectors={...NT.Data.SECTORS,...NT.QuarterSectors};
const param=()=>({
  points:[], setTargetAtTime(v){this.value=v;},
  linearRampToValueAtTime(v,t){this.points.push([v,t]);},
  cancelScheduledValues(t){this.cancelledAt=t;}
});
const node=()=>({
  gain:param(),pan:param(),frequency:param(),Q:param(),
  connect(n){this.next=n;},disconnect(){this.next=null;},
  start(t,offset){this.startTime=t;this.offset=offset;},stop(t){this.endTime=t;}
});
const audio=new NT.AudioManager(), sources=[];
const ctx=audio.context={currentTime:0,state:'running',createGain:node,createBiquadFilter:node,
  createStereoPanner:node,createBufferSource(){const n=node();sources.push(n);return n;}};
audio.started=true;
audio.ambient=node();
audio.noiseBuffer={duration:2};
audio.ambientNoise={gain:node()};
audio.drones=[{gain:node()}];
const g={settings:{},player:{corruption:0},enemies:[],arena:{lineBlocked:()=>false},
  camera:{position:new NT.Math.Vec3(),yaw:0},waveObjective:{type:'purge'}};
const tick=(dt=.1)=>{ctx.currentTime+=dt;audio.scene(g,dt);};
const enter=id=>{g.sectorId=id;g.arena.sector=sectors[id];tick();};
const signatures=new Set();
for(const id of Object.keys(sectors)){
  const start=sources.length;
  enter(id);
  assert.equal(audio.field.length,2);
  assert.ok(!audio.machine);
  tick(1.7);
  assert.equal(sources.length,start);
  tick(.5);
  for(const anchor of [0,1]){
    const {gain,source}=audio.machine;
    const filter=source.next;
    assert.equal(source.buffer,audio.noiseBuffer);
    assert.ok(source.offset>=0 && source.endTime-source.startTime+source.offset<audio.noiseBuffer.duration);
    assert.equal(filter.type,'bandpass');
    assert.equal(filter.next,gain);
    assert.equal(gain.next,audio.field[anchor].filter);
    assert.equal(gain.gain.points[0][0],0);
    assert.equal(gain.gain.points.at(-1)[0],0);
    assert.ok(gain.gain.points.some(([v])=>v>0));
    assert.ok(gain.gain.points.every(([v,t],i,p)=>v>=0 && v<.55 && (!i||t>p[i-1][1])));
    if(!anchor)signatures.add(JSON.stringify(filter.frequency.points.map(([hz])=>hz)));
    tick(10);
    assert.equal(audio.machine.source,source);
    source.onended();
    assert.equal(audio.machine,null);
    assert.equal(gain.next,null);
    if(!anchor)tick();
  }
  assert.equal(sources.length,start+2);
}
assert.equal(signatures.size,7);

enter('chapel');
tick(2.1);
const old=audio.machine;
enter('works');
assert.ok(old.source.endTime<=ctx.currentTime+.05);
assert.equal(old.gain.gain.cancelledAt,ctx.currentTime);
tick(2.1);
const current=audio.machine;
old.source.onended();
assert.equal(audio.machine,current);
g.settings.spatialAudio=false;
tick(.01);
assert.ok(!audio.machine);
g.settings.spatialAudio=true;
for(const [target,key,value] of [
  [g.waveObjective,'type','counter'],[g.waveObjective,'type','boss'],
  [g,'extractionActive',true],[g.player,'corruption',.7],[audio,'volume',0],[ctx,'state','suspended']
]){
  const original=target[key];
  target[key]=value;
  tick(12);
  assert.ok(!audio.machine);
  target[key]=original;
}
enter('heart');
tick(2.1);
assert.ok(audio.machine);
const quietPeak=Math.max(...audio.machine.gain.gain.points.map(([v])=>v));
enter('works');
g.enemies=Array(46);
enter('heart');
tick(2.1);
assert.equal(Math.max(...audio.machine.gain.gain.points.map(([v])=>v)),quietPeak/2);
assert.equal(audio.field.length,2);
audio.setVolume(0);
assert.ok(!audio.machine);
audio.setVolume(.7);
tick(12);
assert.ok(audio.machine);
await audio.suspend();
assert.ok(!audio.machine);
console.log('Audio · sept gestes, deux ancrages, alternance, enveloppes, priorité des signaux et transitions validés.');
