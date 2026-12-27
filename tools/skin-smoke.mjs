import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const window={};
const context=vm.createContext({window});
for(const filename of ['src/core/math.js','src/core/engine.js','src/game/data.js','src/game/entities.js']){
  vm.runInContext(readFileSync(new URL('../'+filename,import.meta.url),'utf8'),context,{filename});
}
const {Data,QuarterBosses,Entities:{Enemy},Math:{Vec3,mat4},Engine}=window.NT;
const {Geometry}=Engine;
const meshes={sphere6:Geometry.sphere(5,7),sphere12:Geometry.sphere(10,16)};
const settings={renderScale:1};
const calls=[];
const renderer={meshes,draw:(mesh,model,mat,joint)=>calls.push({mesh,model,joint})};
const game={wave:8,renderer,difficulty:Data.DIFFICULTIES.unstable,settings,camera:{position:new Vec3(0,1.7,3)}};
const checked=new Set();
for(const type of [...Object.keys(Data.ENEMIES),...Object.keys(QuarterBosses)]){
  const enemy=new Enemy(game,type,new Vec3(),{instant:true});
  enemy.velocity.x=enemy.speed;
  enemy.age=1.6;
  enemy.attackPulse=.75;
  enemy.beat=1;
  calls.length=0;
  settings.renderScale=1;
  enemy.draw(renderer,3);
  assert.equal(calls.length,enemy.parts.length);
  let deformed=false;
  for(const {mesh,model,joint} of calls){
    if(!mesh.weights){assert.equal(joint,null);continue;}
    assert.ok(joint.every(Number.isFinite));
    const {vertices,weights}=mesh;
    assert.equal(weights.length*8,vertices.length);
    if(!checked.has(mesh)){
      checked.add(mesh);
      const positions=new Map();
      for(const [index,w] of weights.entries()){
        const key=vertices.slice(index*8,index*8+3).join();
        if(positions.has(key))assert.equal(w,positions.get(key),mesh.name+' couture');
        positions.set(key,w);
      }
      assert.ok(weights.includes(0)&&weights.includes(255),mesh.name+' ancrages');
    }
    const mid=weights.findIndex(w=>w>0&&w<255);
    assert.ok(mid>=0,mesh.name+' transition');
    const t=weights[mid]/255;
    const mixed=model.map((v,i)=>v*(1-t)+joint[i]*t);
    assert.ok(mixed.every(Number.isFinite));
    if(mixed.some((v,i)=>Math.abs(v-model[i])>.0001)&&mixed.some((v,i)=>Math.abs(v-joint[i])>.0001))deformed=true;
  }
  assert.ok(deformed,type+' pose intermédiaire');
  calls.length=0;
  settings.renderScale=.7;
  enemy.draw(renderer,3);
  assert.ok(calls.every(({mesh,joint})=>!mesh.weights&&joint===null),type+' silhouette lointaine');
  calls.length=0;
  settings.renderScale=1;
  renderer.scaled=.74;
  enemy.draw(renderer,3);
  assert.ok(calls.every(({mesh,joint})=>!mesh.weights&&joint===null),type+' silhouette adaptative');
  delete renderer.scaled;
}
console.log('Peau pondérée des 13 castes ·',checked.size,'moules, coutures et LOD de secours.');

const uploads=[],attributes=[],deleted=[];
let next=0;
const gl=new Proxy({
  createBuffer:()=>++next,createVertexArray:()=>++next,
  vertexAttribPointer:(...args)=>attributes.push(args),
  bufferSubData:(_,offset,data,start,length)=>uploads.push(data.slice(start,start+length)),
  deleteBuffer:id=>deleted.push(id),deleteVertexArray:id=>deleted.push(id)
},{get:(target,key)=>target[key]??(()=>{})});
const gpu=Object.create(Engine.Renderer.prototype);
Object.assign(gpu,{gl,uniforms:{},batches:[],overlays:[],normalMatrix:new Float32Array(9),drawCalls:0,triangles:0});
const {vertices,indices,weights}=checked.values().next().value;
const mesh=new Engine.Mesh(gl,vertices,indices,'tissu',true,weights);
const a=mat4(),b=mat4(),material=new Engine.Material();
gpu.beginActors();
for(let i=0;i<32;i++){
  a[12]=i;b[12]=i+.9;
  material.translucency=i/32;
  gpu.draw(mesh,a,material,b);
}
gpu.endActors();
assert.equal(gpu.instanceDraws,1);
assert.equal(uploads[0].length,43*32);
for(let i=0;i<32;i++){
  assert.equal(uploads[0][i*43+12],i);
  assert.equal(uploads[0][i*43+26],i/32);
  assert.equal(uploads[0][i*43+27+12],Math.fround(i+.9));
}
assert.equal(attributes.filter(([id,size,,norm])=>id===10&&size===1&&norm).length,2);
assert.equal(attributes.filter(([id,size,,,step])=>id>=11&&id<=14&&size===4&&step===172).length,4);
mesh.dispose();
assert.equal(new Set(deleted).size,6);
console.log('Trente-deux paires de matrices indépendantes, un lot et six objets GPU libérés.');
