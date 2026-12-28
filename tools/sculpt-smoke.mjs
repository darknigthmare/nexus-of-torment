import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import vm from 'node:vm';
const context=vm.createContext({window:{},atob});
for(const f of ['core/math','core/engine','game/data','game/patina','game/sculpt','game/anatomy','game/entities']){
  vm.runInContext(readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8'),context,{filename:f});
}
vm.runInContext('Math.random=()=>.27',context);
const {Math:{Vec3},Engine:{Geometry},Data,QuarterBosses,Entities:{Enemy},Anatomy}=context.window.NT;
const meshes={sphere6:Geometry.sphere(5,7),sphere12:Geometry.sphere(10,16)};
const calls=[];
const renderer={meshes,draw:(mesh,matrix,mat,joint)=>calls.push({mesh,matrix,mat,joint})};
const game={wave:8,time:1.55,difficulty:Data.DIFFICULTIES.red,settings:{renderScale:1},renderer,
  camera:{position:new Vec3(0,1.72,3),forward:new Vec3(0,0,-1)},input:{},enemies:[]};
const types=Object.keys({...Data.ENEMIES,...QuarterBosses});
const checked=new Set(), finishes=new Set(), silhouettes=new Set();
let bytes=0, total=0, extra=0;
function inspect(mesh){
  if(checked.has(mesh))return;
  checked.add(mesh);
  const {name,vertices:v,indices,weights,colors}=mesh;
  assert.equal(colors.length*2,v.length,name);
  assert(v.every(Number.isFinite),name);
  assert(indices.every(i=>i*8<v.length),name);
  assert.equal(indices.length%3,0);
  assert(!indices.some((k,i)=>colors[k*4+3]!==colors[indices[3*Math.floor(i/3)]*4+3]),name+' finition mixte');
  bytes+=v.byteLength+indices.byteLength+colors.byteLength+(weights?.byteLength||0);
  let loose=0;
  for(let i=0;i<v.length;i+=8){
    const norm=Math.hypot(v[i+3],v[i+4],v[i+5]);
    assert(Math.abs(norm-1)<.001,name+' normale');
    assert(Math.max(Math.abs(v[i]),Math.abs(v[i+1]),Math.abs(v[i+2]))<6,name+' échelle');
    finishes.add(colors[i/2+3]);
  }
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*8,b=indices[i+1]*8,c=indices[i+2]*8;
    const dx=v[b]-v[a],dy=v[b+1]-v[a+1],dz=v[b+2]-v[a+2];
    const ex=v[c]-v[a],ey=v[c+1]-v[a+1],ez=v[c+2]-v[a+2];
    if(Math.hypot(dy*ez-dz*ey,dz*ex-dx*ez,dx*ey-dy*ex)<1e-10)loose++;
  }
  assert(loose===0,name+' triangles nuls '+loose);
  if(weights){
    assert(weights.length===v.length/8&&weights.includes(0)&&weights.includes(255),name+' pivots');
    assert(weights.some(w=>w>0&&w<255),name+' pondération');
    const locations=new Map();
    for(let i=0;i<weights.length;i++){
      const key=v[i*8]+','+v[i*8+1]+','+v[i*8+2];
      if(locations.has(key))assert.equal(locations.get(key),weights[i],name+' couture');
      locations.set(key,weights[i]);
    }
  }
}
function draw(e){
  calls.length=0;
  e.draw(renderer,game.time);
  const boots=calls.filter(c=>c.mesh.name?.startsWith('boot/'));
  assert.equal(boots.length,e.rig.ankleL&&(e.hero!==false||e.intermediate)?2:0,e.type+' chevilles');
  const cords=calls.filter(c=>c.mesh.name?.startsWith('choir/larynx'));
  assert.equal(cords.length,e.type==='choir'&&(e.hero!==false||e.intermediate)?6:0,e.type+' trachées');
  const digits=calls.filter(c=>c.mesh.name?.includes('/doigts'));
  const arms=e.parts.filter(p=>p.mesh?.name?.startsWith('forearm-'));
  assert.equal(digits.length,e.hero!==false||e.intermediate?arms.length:0,e.type+' phalanges');
  assert.equal(calls.length,e.parts.length+boots.length+cords.length+digits.length);
  assert(calls.every(c=>c.matrix.every(Number.isFinite)&&(!c.joint||c.joint.every(Number.isFinite))),e.type);
  return calls.reduce((sum,c)=>sum+c.mesh.indices.length/3,0);
}
for(const type of types){
  const e=new Enemy(game,type,new Vec3(),{instant:true});
  e.yaw=0;e.velocity.z=e.speed*.75;e.age=.94;e.attackPulse=.43;
  const near=draw(e);
  const head=calls.find(c=>c.matrix===e.headParts[0].worldMatrix).mesh;
  assert(head.colors,type);
  silhouettes.add(head);
  const bound=calls.map(c=>c.mesh);
  for(const {mesh,joint} of calls){
    assert(mesh.colors,type+' sans finition '+mesh.name);
    inspect(mesh);
    assert.equal(!!joint,!!mesh.weights,mesh.name);
  }
  total+=near;
  assert(near>=9000&&near<=56000,type+' budget '+near);
  const copy=new Enemy(game,type,new Vec3(),{instant:true});
  draw(copy);
  assert(calls.every((c,i)=>bound[i]===c.mesh),type+' moules partagés');
  game.settings.enemyContrast=true;
  assert.equal(draw(e),near);
  assert(calls.every(c=>c.mat.pattern===0),type+' contraste');
  game.settings.enemyContrast=false;
  e.hero=false;e.intermediate=true;
  const medium=draw(e);
  const heavySize=bytes;
  for(const [i,{mesh,joint}] of calls.entries()){
    assert.equal(bound[i].mid,mesh,type+' niveau partagé');
    assert(mesh.midrange&&mesh.colors&&!!joint===!!mesh.weights);
    inspect(mesh);
  }
  extra+=bytes-heavySize;
  bytes=heavySize;
  assert(medium<18000&&medium<near*.5,type+' silhouette intermédiaire '+medium);
  e.intermediate=false;
  const legacy=draw(e);
  renderer.scaled=.74;
  const far=draw(e);
  renderer.scaled=1;
  assert(near>medium&&medium>far,type+' niveaux de détail');
  console.log(type,near,medium,legacy,far);
}
assert.equal(silhouettes.size,13);
assert(checked.size>=222&&finishes.size>=8&&bytes<15*1024*1024&&extra<6*1024*1024);
assert(finishes.has(10)&&finishes.has(11),'Deux types de lentilles');
assert(finishes.has(12),'Sclérotique distincte de l’iris et de la pupille');
// Un clignement déplace uniquement le bord libre de la paupière. La
// chronologie est indépendante du sens de lecture et du nombre d'images.
for(const type of ['archdeacon','cherub','twin']){
  const e=new Enemy(game,type,new Vec3(),{instant:true,exhibit:true});
  for(const near of [true,false]){
    e.hero=near;
    e.intermediate=!near;
    const deflection=(age,reaction=1,calm=false)=>{
      e.age=age;
      e.reaction.age=reaction;
      e.reaction.head=true;
      game.settings.reducedMotion=calm;
      draw(e);
      const lids=calls.filter(c=>c.mesh.anchor==='blink');
      assert.equal(lids.length,1,type+' une seule visière articulée');
      const {mesh,matrix,joint}=lids[0];
      // Le joint n'affecte ni les chaînes des joues ni les défenses.
      for(let i=0;i<mesh.weights.length;i++){
        if(mesh.vertices[i*8+1]<-.04)assert.equal(mesh.weights[i],0,type+' mandibule libre');
      }
      return Math.hypot(joint[12]-matrix[12],joint[13]-matrix[13],joint[14]-matrix[14]);
    };
    assert(deflection(1.2)<1e-6);
    const closed=deflection(2.15);
    assert(closed>.01,type+' clignement');
    const partial=deflection(2.109);
    assert(partial>0&&partial<closed);
    assert(deflection(2.15,1,true)<1e-6);
    assert(deflection(1.2,.06,true)<1e-6);
    assert(deflection(1.2,.06)>.01);
    assert(deflection(2.15)===closed);
    assert(deflection(2.32)<1e-6);
  }
}
game.settings.reducedMotion=false;
console.log('OK  Paupières, impacts, lecture inversée, immobilité et deux distances.');
const bearer=new Enemy(game,'flayed',new Vec3(),{instant:true});
draw(bearer);
const torso=bearer.parts.find(p=>p.mesh.name==='thorax');
const pectoral=torso.detail;
bearer.stripped=true;
for(const full of [true,false]){
  bearer.hero=full;bearer.intermediate=!full;
  calls.length=0;bearer.draw(renderer,1.7);
  const piece=full?pectoral:pectoral.mid;
  assert(calls.some(c=>c.mesh===piece));
  assert(!calls.some(c=>/reliquary|lancets|seal/.test(c.mesh.name)));
  for(const s of [-1,1])assert(piece.vertices.some((x,i)=>i%8===0&&x*torso.baseScale.x*s>.9),
    'Épaulière solidaire du dos sans le reliquaire');
}
console.log(checked.size,'moules,',bytes+extra,'octets de données,',total,'triangles sur les treize modèles');
for(let j=0;j<46;j++){
  const p=new Vec3(0,0,j===45?4.7:2-j*.11);
  game.enemies.push(new Enemy(game,'sutured',p,{instant:true}));
}
const order=game.enemies.slice();
Anatomy.select(game);
assert.deepEqual(order,game.enemies);
assert.equal(renderer.detailCount,4);
assert.equal(renderer.intermediateCount,7);
assert(game.enemies.every((e,i)=>e.hero===(i<4)));
game.enemies[4].position.z=1.69;
Anatomy.select(game);
assert(game.enemies[3].hero&&!game.enemies[4].hero);
game.input.touchMode=true;
Anatomy.select(game);
assert.equal(renderer.detailCount,2);
assert(game.enemies[0].hero&&game.enemies[1].hero);
renderer.scaled=.79;
Anatomy.select(game);
assert.equal(renderer.detailCount,0);
assert.equal(renderer.intermediateCount,2);
assert(game.enemies[0].intermediate&&game.enemies[1].intermediate);
assert(game.enemies.every(e=>!e.hero));
renderer.effectiveScale=1;
game.camera.seesSphere=p=>p.z<1.53;
Anatomy.select(game);
assert.equal(renderer.detailCount,2);
assert(game.enemies.every(e=>e.position.z<1.53||!e.hero&&!e.intermediate));
assert.deepEqual(order,game.enemies);
console.log('OK  Priorité au champ de vision, hystérésis, budgets de horde et de résolution.');
