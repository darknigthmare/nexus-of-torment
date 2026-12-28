import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({ window:{} });
for (const file of ['core/math','core/engine','game/data','game/sculpt','game/ruins','game/arena']) {
  vm.runInContext(fs.readFileSync(new URL(`../src/${file}.js`, import.meta.url), 'utf8'), context);
}
const { Arena, Data, Engine, Math:M } = context.window.NT;
// Capture les buffers soumis au GPU, sans simuler la rasterisation.
const live = new Set(), bound = new Map(), draws = [];
function allocate() { const handle = {}; live.add(handle); return handle; }
function release(handle) { assert.ok(live.delete(handle)); }
const noop = () => {};
const gl = {
  ARRAY_BUFFER:1, ELEMENT_ARRAY_BUFFER:2, UNSIGNED_INT:3, UNSIGNED_SHORT:4,
  createVertexArray:allocate, createBuffer:allocate, deleteVertexArray:release, deleteBuffer:release,
  bindVertexArray:noop, vertexAttribPointer:noop, enableVertexAttribArray:noop,
  bindBuffer(target,handle) { bound.set(target,handle); },
  bufferData(target,data) { bound.get(target).data = data; }
};
const renderer = Object.assign(Object.create(Engine.Renderer.prototype), { gl, setSectorSurface:null, draw:mesh => draws.push(mesh) });
renderer.meshes = renderer._createMeshes();
const shared = live.size;
for(const name of ['castPlate','vaultRib','staple','meatHook','swivel','shutter','clasp','graft']){
  const mesh=renderer.meshes[name];
  assert(mesh.triangles>35&&mesh.triangles<900&&mesh.vertices.every(Number.isFinite),name);
}
const arena = new Arena({ renderer });
const reference = new Arena({ renderer:{ meshes:renderer.meshes } });
const triangles = parts => parts.reduce((total,part) => total + part.mesh.triangles, 0);

for (const id of Object.keys(Data.SECTORS)) {
  const previous = arena.staticDraws.filter(p => p.batched);
  arena.setSector(id);
  reference.setSector(id);
  for (const { mesh } of previous) {
    assert.ok(!live.has(mesh.vao) && !live.has(mesh.ibo) && !live.has(mesh.vbo));
  }
  const batches = arena.staticDraws.filter(p => p.batched);
  assert.equal(live.size, shared + 3 * batches.length);
  assert.deepEqual(arena.colliders, reference.colliders);
  assert.equal(triangles(arena.staticDraws), triangles(arena.staticParts));
  assert.ok(arena.staticDraws.length <= arena.staticParts.length / 5);
  draws.length = 0;
  arena.draw(0);
  assert.deepEqual(draws.slice(0, arena.staticDraws.length), Array.from(arena.staticDraws,p => p.mesh));
  for (const batch of batches) {
    assert.deepEqual(batch.matrix, M.mat4());
    const v = batch.mesh.vbo.data, indices = batch.mesh.ibo.data;
    let vertex = 0, index = 0;
    for (const source of arena.staticParts.filter(p => p.material === batch.material)) {
      const { mesh, matrix } = source;
      const n = M.mat3NormalFromMat4(new Float32Array(9), matrix);
      for (const i of mesh.indices) assert.equal(indices[index++], vertex / 8 + i);
      for (let i=0; i<mesh.vertices.length; i+=8, vertex+=8) {
        const [x,y,z,nx,ny,nz,u,w] = mesh.vertices.subarray(i,i+8);
        const p = M.transformPointMat4(new M.Vec3(), {x,y,z}, matrix);
        const expected = new M.Vec3(n[0]*nx+n[3]*ny+n[6]*nz,n[1]*nx+n[4]*ny+n[7]*nz,n[2]*nx+n[5]*ny+n[8]*nz).normalize();
        const normal = new M.Vec3(...v.subarray(vertex+3,vertex+6)).normalize();
        assert.ok(normal.sub(expected).length() < 1e-5);
        assert.deepEqual([...v.subarray(vertex,vertex+3)], [p.x,p.y,p.z].map(Math.fround));
        assert.equal(v[vertex+6], u);
        assert.equal(v[vertex+7], w);
      }
    }
    assert.equal(vertex, v.length);
    assert.equal(index, indices.length);
  }
  console.log(`OK  ${id} : ${arena.staticParts.length} → ${arena.staticDraws.length} appels statiques, ${triangles(arena.staticParts)} triangles préservés.`);
}

const solid = arena.staticParts[0];
for (const options of [{alpha:.6}, {additive:true}, {depthWrite:false}]) {
  const layer = { ...solid, material:new Engine.Material(options) };
  const mixed = renderer.batchStatic([solid, solid, layer, solid, solid]);
  assert.equal(mixed.length, 3);
  assert.equal(mixed[1], layer);
  for (const part of [mixed[0], mixed[2]]) {
    assert.ok(part.batched);
    part.mesh.dispose();
  }
}
console.log('OK  Ordre conservé autour des transparences et des couches sans écriture de profondeur.');

const large = Engine.Mesh.merge(gl, Array(2800).fill(solid));
assert.equal(large.indexType, gl.UNSIGNED_INT);
assert.ok(large.ibo.data.at(-2) > 65535);
large.dispose();
console.log('OK  Plus de 65 535 sommets sans troncature des indices.');

const eye = new Engine.Camera();
eye.position.set(0,0,0);
eye.fov = 90;
eye.update(1);
assert.ok(eye.seesSphere(new M.Vec3(0,0,-10), 1));
assert.ok(eye.seesSphere(new M.Vec3(11,0,-10), 1));
assert.ok(eye.seesSphere(new M.Vec3(0,0,0), 1));
assert.ok(!eye.seesSphere(new M.Vec3(0,0,10), 1));
assert.ok(!eye.seesSphere(new M.Vec3(0,12,-10), 1));
assert.ok(!eye.seesSphere(new M.Vec3(-12,0,-10), 1));
eye.shake.set(1,0,0);
eye.update(2);
assert.ok(eye.seesSphere(new M.Vec3(21,0,-10), .1));
eye.yaw = Math.PI;
eye.update(1);
assert.ok(eye.seesSphere(new M.Vec3(0,0,10), 1));
console.log('OK  Visibilité aux bords du champ, en rotation et avec secousse.');
