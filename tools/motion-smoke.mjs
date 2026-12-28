import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import vm from 'node:vm';
const context=vm.createContext({window:{}});
for(const f of ['core/math','core/engine','core/audio','game/data','game/quarter-arenas','game/arena',
  'game/sculpt','game/anatomy','game/fall','game/entities']){
  vm.runInContext(readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8'),context,{filename:f});
}
const {Math:M,Engine:{Geometry},Data,QuarterBosses,Entities:{Enemy},Fall,AudioManager,Arena}=context.window.NT;
const {Vec3}=M;
let stamp=0;
context.random=()=>{stamp++;return .29};
vm.runInContext('Math.random=random',context);
const meshes={sphere6:Geometry.sphere(5,7),sphere12:Geometry.sphere(10,16),torusLow:Geometry.torus(12,5)};
const calls=[],sounds=[],particles=[];
const renderer={meshes,draw:(mesh,matrix,mat,joint,scar)=>calls.push({mesh,matrix,mat,joint,scar})};
const game={wave:8,time:1.55,difficulty:Data.DIFFICULTIES.red,settings:{renderScale:1},renderer,
  camera:{position:new Vec3(0,1.72,3),forward:new Vec3(0,0,-1),seesSphere(){return true}},
  input:{},enemies:[],fallen:[],player:{position:new Vec3(0,0,3)},audio:{foley:(...p)=>sounds.push(p)},
  particles:{spawn:p=>particles.push(p)},kills:0,
  killEnemy(enemy,hit){this.kills++;Fall.add(this,enemy,hit)}
};
const arena=game.arena=new Arena(game);
const types=Object.keys({...Data.ENEMIES,...QuarterBosses});
const randomStart=stamp;
for(let i=0;i<200;i++)context.window.NT.Anatomy.prime(game);
assert.equal(renderer.preparation.index,types.length);
assert.equal(renderer.preparation.actor,null);
assert.equal(stamp,randomStart,'Les moules du menu ne touchent pas aux tirages du jeu');
assert.equal(game.enemies.length,0);
function create(id,x=0,z=0){
  const e=new Enemy(game,id,new Vec3(x,0,z),{instant:true});
  e.age=1.6;e.yaw=0;e.velocity.z=e.speed*.75;e.hero=true;
  return e;
}
const headshot=(e,d=new Vec3(.48,.04,-1).normalize())=>e.takeDamage(e.health*2,
  {direction:d,zone:'head',weapon:'shotgun',source:'weapon'});
function snapshot(){
  return calls.flatMap(c=>[...c.matrix,...(c.joint||[])]);
}
function draw(e,body=false){
  calls.length=0;
  if(body)Fall.draw(game);else e.draw(renderer,game.time);
  const cords=calls.filter(c=>c.mesh.name?.startsWith('choir/larynx'));
  const digits=calls.filter(c=>c.mesh.name?.includes('/doigts'));
  assert(digits.every(c=>c.joint&&c.joint.every(Number.isFinite)));
  assert(calls.length>0&&calls.length<=e.parts.length+(e.rig.ankleL?2:0)+cords.length+digits.length,e.type+' corps sans signaux');
  if(cords.length){
    assert.equal(e.type,'choir');
    assert.equal(cords.length,6);
    // Chaque passage d'air suit la tête en orbite sans emporter le tronc.
    for(const [index,c] of cords.entries()){
      const face=e.headParts[index];
      const root=M.transformPointMat4(new Vec3(),new Vec3(0,0,-.78),c.matrix);
      const base=M.transformPointMat4(new Vec3(),new Vec3(),e.rig.spine.world);
      assert(root.distanceTo(base)<.00001);
      assert(c.joint&&face.worldMatrix.slice(12,15).every((v,k)=>Math.abs(v-c.joint[12+k])<.00001));
    }
  }
  const pose=snapshot();
  assert(pose.every(Number.isFinite),e.type+' matrice');
  if(body)assert(calls.every(c=>c.mat.pulse<=-1&&c.mat!==e.materials.flash&&c.mat!==e.warningMaterials?.exposed));
  return pose;
}
function tick(s,n=1){for(let i=0;i<n;i++)Fall.update(game,s/n)}
for(const id of ['sanctum','gallery']){
  arena.setSector(id);
  for(const type of types){
    game.fallen.length=0;sounds.length=0;particles.length=0;
    const e=create(type,0,id==='gallery'?1:10);
    const count=game.kills;
    const start=draw(e);
    const mats=e.parts.map(p=>JSON.stringify(p.material));
    headshot(e);
    assert.equal(game.kills,count+1);
    assert(!e.alive);
    assert.equal(game.fallen.length,1);
    assert(!e.raycast(new Vec3(0,2,8),new Vec3(0,0,-1)).hit);
    const orig=e.position.clone();
    const body=game.fallen[0], age=stamp;
    let worst=0;
    for(let i=0;i<164;i++){
      tick(1/60);
      for(const q of body.points){
        assert(Number.isFinite(q.p.length()));
        assert(q.p.y>=arena.floorHeight(q.p.x,q.p.z)+q.r-.009,type+' sol');
      }
      for(const link of body.links){
        const d=link.root.p.distanceTo(link.end.p);
        const size=M.transformPointMat4(new Vec3(),link.local,link.bind).distanceTo(
          M.transformPointMat4(new Vec3(),link.tip,link.bind));
        worst=Math.max(worst,Math.abs(1-d/size));
      }
      if(i%11===2){
        const pose=draw(e,true);
        assert.notDeepEqual(pose,start);
        assert.deepEqual(pose,draw(e,true));
        for(const link of body.links){
          const p=M.transformPointMat4(new Vec3(),link.local,link.bone.world);
          assert(p.distanceTo(link.root.p)<.00001,type+' pivot de chute');
        }
      }
    }
    const gap=body.chest.p.y-arena.floorHeight(body.chest.p.x,body.chest.p.z);
    console.log(id,type,body.points.length,'points',Math.round(gap*100),'cm',
      Math.round(body.contact*1000),'ms',Math.round(worst*100)+' % d’écart maximal');
    assert(worst<.16,type+' os trop distendu '+worst);
    assert(gap<e.radius*1.65+.31,type+' torse suspendu');
    assert(body.contact>0&&body.sleeping);
    assert.equal(sounds.filter(([kind])=>kind==='land').length,1);
    assert(particles.length>=4);
    assert.equal(stamp,age,'aucun tirage de combat');
    assert(e.position.equals(orig));
    assert.deepEqual(e.parts.map(p=>JSON.stringify(p.material)),mats);
    assert(!headshot(e).killed);
    assert.equal(game.kills,count+1);
    tick(body.life-2.95,23);
    draw(e,true);
    assert(calls.every(c=>c.mat.pulse<-1&&c.mat.pulse>-2));
    tick(.49,20);
    assert.equal(game.fallen.length,0);
  }
}
for(const type of ['archdeacon','twin','confessor','sutured']){
  const e=create(type);
  draw(e);
  const piece=e.parts.find(p=>p.detail?.anchor==='hem');
  assert(piece&&e.rig.hem?.parent===(type==='sutured'?e.rig.spine:e.rig.pelvis),type+' ourlet');
  const start=[...piece.jointMatrix];
  e.age+=.18;
  draw(e);
  assert.notDeepEqual(start,[...piece.jointMatrix]);
  assert.deepEqual(draw(e),draw(e));
  if(type==='confessor'){
    const left=e.rig.armL,hand=e.parts.find(p=>p.tag==='armR');
    const before=[...hand.jointMatrix];
    e.attackPulse=1;
    draw(e);
    assert.notDeepEqual(before,[...hand.jointMatrix]);
    assert(e.rig.armR.pitch<left.pitch-.36,'La Sentence part du bras droit');
  }
}
let grips=0;
for(const type of types){
  const actor=create(type);
  actor.velocity.set(0,0,0);
  draw(actor);
  for(const part of actor.parts){
    if(!part.detail?.fingers&&part.detail?.anchor!=='jaw')continue;
    const finger=!!part.detail?.fingers;
    const bone=finger?part.fingerMatrix:part.jointMatrix;
    const parent=finger?part.jointMatrix:part.worldMatrix;
    const relative=()=>M.mat4Multiply(M.mat4(),M.mat4Invert(M.mat4(),parent),bone);
    actor.attackPulse=0;draw(actor);
    const rest=relative();
    actor.attackPulse=1;draw(actor);
    const grip=relative();
    assert(Math.abs(rest[6]-grip[6])>.09,type+' articulation sans effet');
    if(!finger)continue;
    // Le centre d'articulation reste fixe dans le repère du poignet.
    const s=part.tag==='armR'?1:-1;
    const pivot=new Vec3(-s*.108,-.431,.427);
    assert(M.transformPointMat4(new Vec3(),pivot,grip).equals(pivot,.00001));
    assert.deepEqual(draw(actor),draw(actor));
    grips++;
  }
}
assert.equal(grips,14);
console.log('OK',grips,'mains articulées, mandibules du Chérubin et des six voix.');
let contacts=0,soles=0,worstGap=0;
for(const sector of ['sanctum','gallery']){
  arena.setSector(sector);
  for(const id of types){
    const actor=create(id,0,1.25);
    if(!actor.rig.ankleL)continue;
    for(const yaw of [0,.71,Math.PI*.5,Math.PI]){
      actor.yaw=yaw;
      for(let j=0;j<24;j++){
        Object.assign(actor.gait,{phase:j*Math.PI/12,tracked:true,speed:1,forward:1});
        draw(actor);
        for(const p of actor.parts){
          if(!p.ankle)continue;
          const boot=p.detail.boot;
          const surface=boot.vertices;
          const world=new Vec3(),sample=new Vec3();
          let gap=Infinity;
          for(let k=0;k<surface.length;k+=8){
            if(surface[k+1]>-.489)continue;
            sample.set(surface[k],surface[k+1],surface[k+2]);
            M.transformPointMat4(world,sample,p.shoeMatrix);
            gap=Math.min(gap,world.y-arena.floorHeight(world.x,world.z));
          }
          soles++;
          assert(gap>=-.001,id+' pointe sous le sol '+gap);
          if(p.ankle.lift<.00001){
            contacts++;
            worstGap=Math.max(Math.abs(gap),worstGap);
            assert(Math.abs(gap)<.001,id+' talon suspendu '+gap);
          }
          const heel=M.transformPointMat4(world,p.ankle,p.ankle.world);
          M.transformPointMat4(sample,p.ankle,p.ankle.knee.world);
          assert(heel.distanceTo(sample)<.00001,id+' tendon détaché');
        }
      }
    }
  }
}
assert.equal(soles,2304);
console.log(contacts,'appuis sur',soles,'semelles, écart maximal',worstGap*1000,'mm');
arena.setSector('sanctum');
for(const id of types){
  const e=create(id);
  for(const yaw of [0,.49,-.71]){
    e.yaw=yaw;
    e.gait.phase=1.27;
    e._advanceStride(.05,.074,.061);
    e.takeDamage(1,{direction:new Vec3(.4,.1,-.8),zone:'head'});
    e.reaction.age=.049;
    draw(e);
    for(const part of e.headParts){
      const eye=new Vec3(...part.worldMatrix.slice(12,15));
      const d=new Vec3(-Math.sin(yaw),0,-Math.cos(yaw));
      if(id==='choir')d.copy(e.position).sub(eye).normalize();
      const p=eye.clone().addScaled(d,-8);
      const hit=e.raycast(p,d,11);
      assert.equal(hit.zone,'head',id+' tête en mouvement '+yaw);
      assert(hit.distance<8&&hit.distance>7);
      assert(!e.raycast(p,d,2).hit);
    }
  }
}

// Une marque par pièce de vêtement ou de peau. L'impact utilise un
// barycentre de la géométrie vue, indépendamment de la sphère du combat.
game.settings.gore=true;
let tagged=0;
for(const type of types){
  const victim=create(type);
  victim.velocity.set(0,0,0);draw(victim);
  const piece=victim.headParts[0]||victim.bodyParts[0];
  const aim=M.transformPointMat4(new Vec3(),new Vec3(.088,.037,.054),piece.worldMatrix);
  const d=type==='choir'?new Vec3(-aim.x,0,-aim.z).normalize():new Vec3(0,0,-1);
  const origin=aim.clone().addScaled(d,-7);
  const hit=victim.raycast(origin,d,11);
  assert(hit.hit,type+' absent');
  const projectile={position:origin.clone().addScaled(d,hit.distance),direction:d,zone:hit.zone,part:hit.part,weapon:'rifle'};
  const before=stamp;
  victim.takeDamage(3,projectile);
  victim.hitFlash=0;
  draw(victim);
  const marked=calls.filter(c=>c.scar);
  assert(marked.length<=1,type+' marque dupliquée');
  if(marked.length){
    const {scar,matrix}=marked[0];
    tagged++;
    const local=scar.clone();
    const center=M.transformPointMat4(new Vec3(),local,matrix);
    if(!marked[0].joint)assert(M.segmentPointDistanceSq(origin,aim.clone().addScaled(d,3),center)<.00001,type+' trace hors axe');
    victim.age+=.29;victim.yaw=1.231;
    draw(victim);
    assert(calls.some(c=>c.scar===scar&&c.scar.equals(local)),type+' glissement en rotation');
    victim.hero=false;victim.intermediate=true;
    draw(victim);
    assert(calls.some(c=>c.scar===scar),type+' changement de LOD');
    game.settings.gore=false;draw(victim);
    assert(!calls.some(c=>c.scar));
    game.settings.gore=true;game.settings.enemyContrast=true;draw(victim);
    assert(!calls.some(c=>c.scar));
    game.settings.enemyContrast=false;
  }
  assert.equal(stamp,before);
}
assert(tagged>=11,'trop peu de points sur la surface visible '+tagged);
console.log(tagged,'impacts ancrés, rotation, articulation, distance, contraste et retrait du sang.');
game.settings.gore=false;
// Profils et faces. Les repères de visée viennent des matrices de peau
// projetées par le moteur, sans réutiliser les capsules de collision.
let probes=0,isolated=0;
for(const type of ['sutured','hookbearer','flayed','grinder','gatekeeper','twin','confessor','archdeacon']){
  for(const yaw of [0,.67,-1.23])for(const speed of [0,.8]){
    const target=create(type,1,-1.6);
    target.yaw=yaw;
    target.velocity.set(0,0,0);
    target.gait.tracked=true;
    target.gait.speed=speed;target.gait.phase=1.023;
    target.attackPulse=speed*.32;
    const run=()=>{
      draw(target);
      const project=(local,m)=>M.transformPointMat4(new Vec3(),local,m);
      const fireAt=(center,side=0)=>{
        const d=new Vec3(-Math.sin(yaw+side),0,-Math.cos(yaw+side));
        const start=center.clone().addScaled(d,-11);
        assert(!target.raycast(start,d,4).hit,type+' derrière le mur');
        const impact=target.raycast(start,d,13);
        assert(impact.hit,type+' contact '+yaw+' '+side+' '+JSON.stringify(center));
        assert(impact.distance<11.001&&impact.distance>7);
        probes++;
        return impact.part;
      };
      for(const p of target.parts){
        const arm=p.mesh.name?.startsWith('forearm-')||p.mesh.name?.startsWith('confessor-sleeve');
        if(!arm&&!p.ankle)continue;
        const s=p.tag.endsWith('R')?1:-1;
        const front=new Vec3(0,arm?.214:.286,0);
        const mid=project(front,p.worldMatrix);
        const pt=project(new Vec3(0,-.196,arm?.172:-.061),p.jointMatrix);
        const limb=fireAt(pt,.38*s);
        if(limb===p.tag)isolated++;
        fireAt(mid,1.3*s);
        if(p.ankle)fireAt(project(new Vec3(0,-.442,.662),p.shoeMatrix),-.21*s);
      }
      const chest=target.parts.find(p=>p.tag==='torso');
      const skull=target.headParts[0];
      const top=project(new Vec3(0,.307,0),chest.worldMatrix);
      const socket=project(new Vec3(),skull.worldMatrix);
      for(let i=0;i<9;i++){
        const p=top.clone().scale(1-i/9).addScaled(socket,i/9);
        fireAt(p);
      }
    };
    run();
    target.alive=false;
  }
}
assert(isolated>=130,'peu de coups périphériques '+isolated);
console.log(probes,'impacts et autant de couverts,',isolated,'touches périphériques au bras ou à la jambe.');
const exposed=create('flayed');
exposed.velocity.set(0,0,0);draw(exposed);
const plateOrigin=new Vec3(0,1.21,6),axis=new Vec3(0,0,-1);
const twin=create('twin');
twin.velocity.set(0,0,0);
const center=new Vec3(0,twin.height*.48,6);
assert(twin.raycast(center,axis).hit);
for(const alpha of [0,.02,.18]){
  twin.teleportAlpha=alpha;
  assert(!twin.raycast(center,axis).hit,'Tir dans le vide pendant la disparition du Jumeau');
}
twin.teleportAlpha=1;
assert(twin.raycast(center,axis).hit);
const plate=exposed.raycast(plateOrigin,axis);
assert.equal(plate.part,'reliquary');
exposed.stripped=true;
const bare=exposed.raycast(plateOrigin,axis);
assert.equal(bare.part,'body');
assert(bare.distance>plate.distance+.05);
const stumble=create('sutured');
stumble.velocity.set(0,0,0);
const react=label=>{
  stumble.takeDamage(3,{direction:axis,zone:'body',part:label});
  stumble.reaction.age=.038;
  stumble.velocity.set(0,0,0);
  draw(stumble);
  return [stumble.rig.ankleL.lift,stumble.rig.ankleR.lift,stumble.rig.elbowL.pitch,stumble.rig.elbowR.pitch];
};
const basic=react('body'),right=react('armR'),left=react('legL');
assert.equal(right[2],basic[2]);assert(right[3]<basic[3]);
assert(left[0]>0);assert.equal(left[1],0);
game.settings.reducedMotion=true;
assert.deepEqual(react('legL'),react('armR'));
game.settings.reducedMotion=false;
stumble.alive=false;
console.log('OK Recul local, appui opposé, bouclier déposé et mouvement réduit.');

const e=create('sutured');
game.player.position.set(0,0,3);
e.gait.phase=0;
const duration=1/60;
let distance=0;
for(let i=0;i<60;i++){
  e._advanceStride(duration,0,duration*1.7);
  const old=distance;
  distance=e.gait.phase;
  if(i>0)assert.notEqual(old,distance);
}
const phase=e.gait.phase;
for(let i=0;i<25;i++)e._advanceStride(duration,0,0);
assert.equal(e.gait.speed,0);assert.equal(e.gait.phase,phase);
e._advanceStride(duration,16,-14);assert.equal(e.gait.phase,phase,'aucune foulée en téléportation');
assert(sounds.some(([kind])=>kind==='step'));
const before=draw(e);
e.takeDamage(e.health*.21,{direction:new Vec3(.7,0,-.7),zone:'head'});
e.reaction.age=.06;
assert.notDeepEqual(draw(e),before);
e.reaction.age=.7;assert.deepEqual(draw(e),before);
game.settings.reducedMotion=true;
const calm=draw(e);
e.reaction.age=.04;
assert.deepEqual(draw(e),calm);
headshot(e);
assert.equal(game.fallen.length,0);
game.settings.reducedMotion=false;
game.settings.reducedFlashes=true;
particles.length=0;
for(const touch of [false,true]){
  game.input.touchMode=touch;
  for(let i=0;i<12;i++)headshot(create('sutured',i*.36,-3));
  assert.equal(game.fallen.length,touch?2:6);
  tick(1.7,120);
  assert.equal(particles.length,0);
  arena.reset();
  arena.setSector('gallery');
  assert.equal(game.fallen.length,0);
}
game.input.touchMode=false;
headshot(create('gatekeeper'));
for(let i=0;i<5;i++)headshot(create('sutured',.25*i,-1.2));
assert.equal(game.fallen.length,6);
renderer.detailCount=3;
Fall.draw(game);
assert.equal(game.fallen.filter(e=>e.full).length,1);
renderer.effectiveScale=.7;
Fall.draw(game);
assert.equal(game.fallen.length,2);
assert.equal(game.fallen.filter(e=>e.full).length,0);
assert(game.fallen[0].enemy.boss);
delete renderer.effectiveScale;
delete renderer.detailCount;
const simulate=fps=>{
  game.fallen.length=0;
  const e=create('sutured');
  headshot(e);tick(1.16,Math.round(fps*1.16));
  return game.fallen[0].points.map(q=>q.p);
};
assert.deepEqual(simulate(24),simulate(144));
const wall=arena.colliders.find(p=>p.tag==='lift'&&p.min.x>0);
const e2=create('sutured',wall.min.x-.76,1);
headshot(e2,new Vec3(1,0,0));tick(.9,69);
assert(game.fallen.at(-1).points.every(q=>q.p.x<=wall.min.x-.01));
game.settings.reducedMotion=true;tick(.03);
assert.equal(game.fallen.length,0);
console.log('OK appuis, impact, ralentissement, pente, obstacle, tir animé, fréquences, saturation et mouvement réduit.');
const layers=[];
const audio=Object.assign(new AudioManager(),{context:{currentTime:1,state:'running'},volume:.8,started:true,
  _tone:params=>layers.push(params),_noise:params=>layers.push(params)});
const emit=kind=>audio.foley(kind,new Vec3(4,0,-1),new Vec3(),0,true,true,1);
for(let i=0;i<12;i++)emit('step');
assert.equal(layers.length,3);
emit('land');
assert.equal(layers.length,6);
assert(layers.every(q=>q.gain>0&&q.pan>.45));
audio.spatialEnabled=false;
audio.context.currentTime=2;
emit('land');
assert(layers.slice(6).every(q=>q.pan===0));
audio.volume=0;
audio.context.currentTime=3;
emit('land');
assert.equal(layers.length,9);
console.log('OK bruitages de pas et contacts, eau, priorité séparée, spatialisation, mode muet.');
