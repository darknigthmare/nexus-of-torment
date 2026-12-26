import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const window = {};
const context = vm.createContext({ window, console });
for (const filename of ['src/core/math.js', 'src/core/engine.js', 'src/game/data.js', 'src/game/entities.js']) {
  vm.runInContext(readFileSync(new URL('../' + filename, import.meta.url), 'utf8'), context, { filename });
}
vm.runInContext('Math.random=()=>.41', context);
const { Data, QuarterBosses, Math: { Vec3 }, Entities: { Enemy }, Engine: { Geometry } } = window.NT;
assert.equal(Object.keys(Data.ENEMIES).length,11);
assert.deepEqual(Object.keys(QuarterBosses),['foreman','clock']);
const meshes={cube:Geometry.cube(),sphere6:Geometry.sphere(5,7),sphere12:Geometry.sphere(10,16),torusLow:Geometry.torus(12,5)};
const noop=()=>{};
function setup(type,difficulty='unstable'){
  const calls=[],damage=[],sounds=[],messages=[];
  const game={
    wave:type==='foreman'?6:12, difficulty:Data.DIFFICULTIES[difficulty], time:1.75,
    renderer:{meshes,draw:(mesh,matrix,material)=>calls.push({mesh,matrix:Array.from(matrix),material})},
    settings:{reducedMotion:true,reducedFlashes:true,enemyContrast:true},
    camera:{yaw:0,position:new Vec3(0,1.7,3)}, player:{position:new Vec3(0,0,13),radius:.42,addCorruption:noop},
    ui:{subtitle:text=>messages.push(text)}, audio:{enemy:noop,playAt:name=>sounds.push(name)},
    arena:{resolvePosition:noop,lineBlocked:()=>false,_positionClear:()=>true},
    damagePlayer:amount=>damage.push(amount),spawnAbilityRing:noop,killEnemy:noop
  };
  const enemy=new Enemy(game,type,new Vec3(),{instant:true});
  enemy.yaw=0;
  enemy.abilityTimer=0;
  function draw(){
    calls.length=0;
    enemy.draw(game.renderer,game.time);
    assert.ok(calls.every(call=>call.matrix.every(Number.isFinite)),type+' matrices de rendu');
    return calls.slice();
  }
  return {game,enemy,damage,sounds,messages,draw};
}

// Near detail must preserve instancing and distant budgets per archetype.
const checked=new Set();
for(const type of [...Object.keys(Data.ENEMIES),...Object.keys(QuarterBosses)]){
  const {game,enemy,draw}=setup(type);
  const other=setup(type).enemy;
  enemy.velocity.x=enemy.speed;
  const near=draw(),head=enemy.headParts[0];
  assert.equal(near.length,enemy.parts.length);
  assert.notEqual(enemy.rig.spine,other.rig.spine);
  assert.equal(enemy.rig.spine.parent,enemy.rig.pelvis);
  if(enemy.rig.neck)assert.equal(enemy.rig.neck.parent,enemy.rig.spine);
  if(enemy.rig.chain)assert.equal(enemy.rig.chain.parent,enemy.rig.armR);
  if(enemy.quarter){
    const center=new Vec3(...head.worldMatrix.slice(12,15));
    assert.equal(enemy.raycast(center.clone().add(new Vec3(0,0,10)),new Vec3(0,0,-1)).zone,'head');
  }
  game.camera.position.z=40;
  const far=draw();
  game.camera.position.z=3;
  game.settings.renderScale=.65;
  const low=draw();
  let fine=0,coarse=0;
  for(const [index,part] of enemy.parts.entries()){
    const mesh=near[index].mesh;
    assert.equal(far[index].mesh,part.mesh);
    assert.equal(low[index].mesh,part.mesh);
    assert.equal(mesh,other.parts[index].mesh.close||other.parts[index].mesh);
    assert.deepEqual(near[index].matrix,far[index].matrix);
    fine+=mesh.indices.length/3;
    coarse+=part.mesh.indices.length/3;
    if(checked.has(mesh))continue;
    checked.add(mesh);
    const {vertices,indices}=mesh;
    assert.ok(vertices.every(Number.isFinite),type+' sommets');
    assert.ok(indices.length&&indices.every(i=>i<vertices.length/8),type+' indices');
    for(let i=0;i<vertices.length;i+=8)
      assert.ok(Math.abs(Math.hypot(vertices[i+3],vertices[i+4],vertices[i+5])-1)<.01,mesh.name+' normales');
  }
  console.log(type,coarse,'→',fine,'triangles,',near.length,'pièces');
  assert.ok(coarse<=(enemy.boss?3600:2200));
  assert.ok(fine>coarse&&fine<=(enemy.boss?16000:9500));
}

function waitFor(enemy,condition,frames=500){
  for(let i=0;i<frames&&!condition();i++)enemy.update(1/60);
  assert.ok(condition(),enemy.type+' état attendu après '+frames+' pas');
}

for(const type of Object.keys(QuarterBosses))for(const difficulty of Object.keys(Data.DIFFICULTIES)){
  const {enemy,game,damage,sounds,messages,draw}=setup(type,difficulty);
  const press=type==='foreman';
  for(let phase=1;phase<=3;phase++){
    enemy.health=enemy.maxHealth*[0,.92,.55,.3][phase];
    waitFor(enemy,()=>enemy.warnings.length>0);
    assert.equal(enemy.bossPhase,phase);
    const base=damage.length;
    const count=press?(phase===3?2:1):3;
    for(let i=0;i<count;i++){
      const mark=enemy.warnings[0];
      assert.ok(mark&&enemy._hasExit());
      assert.equal(enemy.beat,i);
      const echo=!press&&phase===3;
      assert.equal(enemy.warnings.length,echo?2:1);
      const warnings=draw().slice(enemy.parts.length);
      assert.ok(warnings.length>0&&warnings.every(call=>call.material.pulse===0));
      assert.equal(warnings.some(call=>call.material===enemy.warningMaterials.memory),echo);
      assert.ok(messages.at(-1).length>0);
      if(press){
        assert.equal(enemy.pressSide,(phase+i)%2===1?1:-1);
        assert.equal(warnings.length,6);
      }
      enemy.update(.35);
      assert.equal(damage.length,base+i);
      if(press){
        draw();
        const raised=enemy.pressSide>0?enemy.rig.armR:enemy.rig.armL;
        assert.ok(raised.pitch<-.1);
      }
      waitFor(enemy,()=>enemy.beat>i);
      assert.equal(damage.length,base+i+1,'un impact au maximum par temps');
      assert.equal(damage.at(-1),enemy.damage);
    }
    assert.ok(enemy.exposureTimer>0&&enemy.warnings.length===0);
    if(press){
      for(const x of [-.65,.65])for(const sign of [-1,1]){
        const hit=enemy.raycast(new Vec3(x,.6,sign*10),new Vec3(0,0,-sign));
        assert.equal(hit.zone,'head','vérin exposé');
      }
    }else{
      draw();
      const last=enemy.parts.find(part=>part.tag==='punch'&&part.phase===3);
      assert.ok(last.position.y>last.basePosition.y);
    }
    assert.equal(enemy.takeDamage(10,{zone:'head',headMultiplier:2}).damage,40);
    const remaining=enemy.exposureTimer;
    assert.equal(enemy.expose(6),true);
    assert.equal(enemy.exposureTimer,remaining+6);
    enemy.update(enemy.exposureTimer+.01);
    assert.equal(enemy.exposureTimer,0);
    assert.equal(enemy.takeDamage(10,{zone:'body'}).damage,10);
    enemy.abilityTimer=0;
  }
  assert.ok(sounds.includes(press?'explosion':'bell'));
  enemy.update(.01);
  assert.ok(enemy.warnings.length>0);
  assert.equal(enemy.expose(),true);
  assert.equal(enemy.warnings.length,0);
  const before=damage.length;
  enemy.update(4);
  assert.equal(damage.length,before);
  assert.equal(enemy.expose(Infinity),false);
  assert.equal(enemy.expose(-1),false);
  enemy.update(3);
  assert.equal(enemy.takeDamage(enemy.health,{zone:'body'}).killed,true);
  assert.equal(enemy.expose(),false);
  console.log(type,difficulty,'3 phases, tirs, intervention et élimination');
}

for(const type of Object.keys(QuarterBosses)){
  const {enemy,game,damage}=setup(type);
  enemy.update(.01);
  const mark=enemy.warnings[0];
  game.player.position.x=mark.x+(mark.rx||mark.radius)+.01;
  waitFor(enemy,()=>enemy.beat===1);
  assert.equal(damage.length,0,'aucun dégât hors du tracé');
  const corner=setup(type);
  corner.game.arena._positionClear=()=>false;
  corner.enemy.update(.01);
  assert.equal(corner.enemy.state,'exposed','zone sans sortie annulée');
  assert.equal(corner.damage.length,0);
}
console.log('Deux niveaux de détail, squelettes et automates du quart vérifiés.');
