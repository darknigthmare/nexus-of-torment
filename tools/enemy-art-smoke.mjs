import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const windowObject = {};
windowObject.window = windowObject;
const context = vm.createContext({ window: windowObject, console });
for (const relative of ['src/core/math.js', 'src/core/engine.js', 'src/game/data.js', 'src/game/entities.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, relative), 'utf8'), context, { filename: relative });
}
vm.runInContext('Math.random = () => 0.5', context);

const NT = windowObject.NT;
const { Vec3 } = NT.Math;
const { Enemy } = NT.Entities;
const meshes={sphere6: NT.Engine.Geometry.sphere(5,7),sphere12: NT.Engine.Geometry.sphere(10,16)};
const renderer={meshes,draw(){}};
const game={renderer,wave:10,difficulty:NT.Data.DIFFICULTIES.unstable,settings:{}};
const spawn=(type,elite=false)=>new Enemy(game,type,new Vec3(),{instant:true,elite});
const checked=new Set();
let total=0;
for(const type of Object.keys(NT.Data.ENEMIES)){
  const enemy=spawn(type), other=spawn(type), elite=spawn(type,true);
  assert.equal(enemy.materials,other.materials);
  assert.notEqual(enemy.materials,elite.materials);
  assert.equal(enemy.headParts.length,type==='choir'?6:1);
  assert.ok(enemy.parts.length<=(enemy.boss?16:11),type+' pièces');
  total+=enemy.parts.length;
  let triangles=0;
  for(const [index,part] of enemy.parts.entries()){
    const mesh=part.mesh;
    assert.equal(mesh,other.parts[index].mesh,type+' moule partagé');
    assert.equal(mesh,elite.parts[index].mesh,type+' moule partagé élite');
    assert.notEqual(part.worldMatrix,other.parts[index].worldMatrix,type+' pose individuelle');
    const {vertices,indices}=mesh;
    triangles+=indices.length/3;
    if(checked.has(mesh))continue;
    checked.add(mesh);
    assert.ok(vertices.length>0&&vertices.length%8===0&&vertices.every(Number.isFinite),type+' sommets');
    assert.ok(indices.length>0&&indices.length%3===0&&indices.every(i=>i<vertices.length/8),type+' indices');
    for(let i=0;i<vertices.length;i+=8){
      assert.ok(Math.abs(Math.hypot(vertices[i+3],vertices[i+4],vertices[i+5])-1)<.01,mesh.name+' normales');
    }
  }
  assert.ok(triangles<=(enemy.boss?3600:2200),type+' budget de triangles');
  console.log(type,enemy.parts.length,'pièces,',triangles,'triangles');
}
// Budget cumulé de l’ancien bestiaire, avant regroupement par instance.
assert.ok(total<=126,'budget de pièces');
for(const [type,state,tag] of [
  ['grinder','windup','wheel'],['flayed','lungeWindup','armL'],
  ['gatekeeper','slamWindup','armL'],['archdeacon','seek','nerve']
]){
  const enemy=spawn(type),part=enemy.parts.find(p=>p.tag===tag);
  game.settings={reducedFlashes:true,reducedMotion:true};
  enemy.draw(renderer,3);
  const rest=Array.from(part.worldMatrix);
  enemy.state=state;
  enemy.abilityTimer=.1;
  enemy.stateTimer=.1;
  enemy.draw(renderer,3);
  assert.notDeepEqual(Array.from(part.worldMatrix),rest,type+' anticipation lisible sans flash');
}
console.log('Bestiaire vérifié,',total,'pièces et',checked.size,'maillages distincts.');
