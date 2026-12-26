import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({window:{}});
for (const name of ['math','engine']) {
  vm.runInContext(fs.readFileSync(new URL('../src/core/'+name+'.js',import.meta.url),'utf8'),context);
}
const {Engine} = context.window.NT;
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot = (a,b) => a.reduce((r,n,i)=>r+n*b[i],0);
for (const [name,create] of Object.entries(Engine.Geometry)) {
  const {vertices:v,indices:t} = create();
  let active=0;
  for (let i=0;i<t.length;i+=3) {
    const [a,b,c]=Array.from(t.slice(i,i+3),index=>index*8);
    const edge = end=>[0,1,2].map(j=>v[end+j]-v[a+j]);
    const n=cross(edge(b),edge(c));
    if (dot(n,n)<1e-14) continue; // Pôles d’une sphère.
    const expected = [3,4,5].map(j=>v[a+j]+v[b+j]+v[c+j]);
    assert.ok(dot(n,expected)>0,name+' triangle '+i/3+' retourné');
    active++;
  }
  assert.ok(active);
  console.log('OK  Faces extérieures',name,active);
}
for (const [x,y,z] of [[1,2,3],[0,-1,0],[0,0,1]]) {
  const m=Engine.modelMatrixBetween(new Float32Array(16),{x:0,y:0,z:0},{x,y,z},.12);
  assert.ok(dot(cross(m.slice(0,3),m.slice(4,7)),m.slice(8,11))>0);
}
const renderer=Object.create(Engine.Renderer.prototype);
const bytes=renderer._bakeField({lamps:[{position:[0,4,0],power:2,color:0xff5500}],
  colliders:[{min:{x:-1,y:0,z:-1},max:{x:1,y:5,z:1}}]});
const mid=(144*288+144)*4;
assert.equal(bytes.length,288*288*4);
assert.ok(bytes[mid]>bytes[mid+1] && bytes[mid+1]>bytes[mid+2]);
assert.ok(bytes[mid+3]<100 && bytes[3]===255);
console.log('OK  Orientation des segments et champ indirect au pied des solides.');
const uploads=[], submitted=[],deleted=[];
let allocated=0;
const noop=()=>{};
const gl = new Proxy({
  createBuffer:()=>++allocated,createVertexArray:()=>++allocated,
  deleteBuffer:id=>deleted.push(id),deleteVertexArray:id=>deleted.push(id),
  bufferSubData(target,offset,data,start,length){uploads.push(data.slice(start,start+length));},
  drawElementsInstanced(mode,count,type,offset,n){submitted.push(n);},
  drawElements(){submitted.push('overlay');}
},{get:(target,key)=>target[key]??noop});
const {vertices,indices}=Engine.Geometry.cube();
const mesh=new Engine.Mesh(gl,vertices,indices);
Object.assign(renderer,{gl,uniforms:{},batches:[],overlays:[],normalMatrix:new Float32Array(9),drawCalls:0,triangles:0});
const matrix=new Float32Array(16);
matrix[0]=matrix[5]=matrix[10]=matrix[15]=1;
for(let pass=0;pass<2;pass++){
  renderer.beginActors();
  renderer.draw(mesh,matrix,new Engine.Material({alpha:.4}));
  for(let i=0;i<46;i++){
    matrix[12]=i;
    renderer.draw(mesh,matrix,new Engine.Material({pattern:i%3,metallic:.5}));
  }
  renderer.endActors();
  assert.equal(allocated,5);
  assert.equal(renderer.instanceCount,46);
  assert.equal(renderer.instanceDraws,1);
  assert.equal(uploads[pass].length,26*46);
  for(let i=0;i<46;i++){
    assert.equal(uploads[pass][26*i+12],i);
    assert.equal(uploads[pass][26*i+23],i%3);
  }
}
assert.deepEqual(submitted,[46,'overlay',46,'overlay']);
assert.equal(renderer.triangles,2*47*12);
mesh.dispose();
assert.equal(new Set(deleted).size,5);
console.log('OK  Instanciation de 46 solides, ordre des transparences, réutilisation et libération GPU.');
