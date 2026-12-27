import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({window:{}});
for(const f of ['math','audio'])
  vm.runInContext(readFileSync(new URL('../src/core/'+f+'.js', import.meta.url),'utf8'),context);
const {AudioManager,Math:{Vec3}}=context.window.NT;
const shots=['saw','capsule','echo'];
const cues=['sawStrip','sawJam','sawReady','capsuleOpen','capsuleEnd','echoMark','echoHit'];
const sounds=[...shots,...cues];
const audio=new AudioManager();
const play=(id,p)=>shots.includes(id) ? audio.gun(id,0,p) : audio.weaponCue(id,p);
for(const id of sounds)play(id);
assert.equal(audio.context,null);
audio.unavailable=false;

// Enveloppes réellement programmées, y compris les délais Web Audio.
const nodes=[];
const param=()=>({
  setTargetAtTime(v){this.value=v;},
  setValueAtTime(v){this.value=v;},
  linearRampToValueAtTime(v,t){this.peak=v;this.attack=t;},
  exponentialRampToValueAtTime(v,t){this.end=v;this.until=t;}
});
const node=()=>({gain:param(),pan:param(),frequency:param(),detune:param(),Q:param(),
  connect(n){this.next=n;},start(t,offset){this.t=t;this.offset=offset;},stop(t){this.stopTime=t;}});
const source=()=>{const n=node();nodes.push(n);return n;};
const ctx=audio.context={currentTime:0,state:'running',createOscillator:source,createBufferSource:source,
  createGain:node,createBiquadFilter:node,createStereoPanner:node};
audio.noiseBuffer={duration:2};audio.sfx=node();audio.master=node();
audio.listenerPosition=new Vec3();audio.listenerYaw=0;
vm.runInContext('Math.random=()=>{throw Error("aléa du combat modifié")}',context);
function render(id,p){
  ctx.currentTime++;
  nodes.length=0;
  play(id,p);
  const count=nodes.length;
  for(let i=0;i<50;i++) play(id,p);
  assert.equal(nodes.length,count);
  return nodes.map(n=>{
    const filter=n.buffer?n.next:null;
    const envelope=filter?filter.next:n.next;
    const pan=envelope.next;
    assert.equal(pan.next,audio.sfx);
    if(filter){
      assert.equal(n.buffer,audio.noiseBuffer);
      assert.ok(n.offset>=0 && n.offset+n.stopTime-n.t<2);
    }
    const gain=envelope.gain;
    assert.ok(gain.peak>0 && gain.peak<=.32);
    assert.ok(n.t>=ctx.currentTime && n.t<gain.attack && gain.attack<gain.until);
    assert.ok(gain.end<=.0001 && gain.until<n.stopTime && n.stopTime<ctx.currentTime+.5);
    return {type:filter?.type||n.type,hz:(filter||n).frequency.value,end:n.frequency.end,peak:gain.peak,pan:pan.pan.value};
  });
}
const signatures=new Set();
for(const id of sounds){
  const layers=render(id);
  assert.ok(layers.length>=1 && layers.length<=(shots.includes(id)?3:2),id);
  signatures.add(JSON.stringify(layers));
}
assert.equal(signatures.size,sounds.length);
const cold=render('saw',0), hot=render('saw',1);
assert.ok(hot.every((layer,i)=>layer.hz>cold[i].hz));
assert.deepEqual(render('saw',2),hot);
for(const id of ['capsuleOpen','capsuleEnd']){
  const near=render(id,new Vec3(2,0,0)),far=render(id,new Vec3(-12,0,0));
  assert.ok(far.every((layer,i)=>layer.pan<-.99 && near[i].pan>.99 && layer.peak<near[i].peak));
  audio.spatialEnabled=false;
  assert.ok(render(id,new Vec3(2,0,0)).every(layer=>layer.pan===0));
  audio.spatialEnabled=true;
}
audio.setVolume(0);
assert.equal(audio.master.gain.value,0);
for(const id of sounds)assert.equal(render(id).length,0);
audio.setVolume(.6);
assert.equal(audio.master.gain.value,.6);
assert.equal(render('echo').length,3);
assert.equal(render('inconnu').length,0);
assert.equal(audio.weaponTimers.size,sounds.length);
ctx.state='closed';
assert.equal(render('saw').length,0);
console.log('Audio · 3 tirs, 7 retours de mécanisme, chauffe, position, silence et plafond de sources vérifiés.');
