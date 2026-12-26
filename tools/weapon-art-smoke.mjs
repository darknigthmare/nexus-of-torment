import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({ window:{} });
for (const file of ['core/math', 'core/engine', 'game/data', 'game/entities', 'game/weapons']) {
  vm.runInContext(fs.readFileSync(new URL(`../src/${file}.js`, import.meta.url), 'utf8'), context);
}
const { Engine, Math:M, WeaponSystem, Data } = context.window.NT;

// Le vrai regroupement des maillages utilise ces poignées factices. Le rendu est contrôlé à part dans Chrome.
let allocations = 0;
const noop = () => {};
const gl = {
  createVertexArray:() => ++allocations, createBuffer:() => ++allocations,
  bindVertexArray:noop, vertexAttribPointer:noop, enableVertexAttribArray:noop, bindBuffer:noop, bufferData:noop
};
const draws = [];
const renderer = Object.assign(Object.create(Engine.Renderer.prototype), {
  gl, canvas:{ width:1280, height:720 },
  draw(mesh, matrix, material) {
    assert.ok(matrix.every(Number.isFinite));
    draws.push({ mesh, matrix:[...matrix], material });
  }
});
renderer.meshes = renderer._createMeshes();
const game = {
  renderer, settings:{}, player:{ modifiers:{ magazineMul:1 } },
  camera:{ position:new M.Vec3(), yaw:0, pitch:0 }
};
const weapons = new WeaponSystem(game);
const startup = allocations;
const triangles = parts => parts.reduce((total, p) => total + p.mesh.triangles, 0);
function render() {
  draws.length = 0;
  weapons.drawViewmodel(renderer, 1);
  return draws.map(p => p.matrix);
}
for (const id of Object.keys(Data.WEAPONS)) {
  const visual = weapons.visuals[id];
  weapons.currentId = id;
  const state = weapons.ensureWeapon(id);
  weapons.ads = 1;
  const rest = render();
  assert.ok(rest.length <= 16);
  assert.equal(triangles(draws), triangles(visual.parts));
  const sight = visual.parts.find(p => p.tag === 'frontSight');
  const aligned = M.mat4Multiply(M.mat4(), weapons.rootMatrix, sight.matrix);
  assert.ok(Math.abs(aligned[12]) < 1e-6 && aligned[13] < 0 && aligned[13] > -.02);

  const full = state.mag;
  state.mag = 0;
  assert.equal(render().length, rest.length - 1);
  state.mag = full;
  game.camera.yaw = 1.37;
  game.camera.pitch = -.64;
  weapons.reloading = true;
  weapons.reloadDuration = 1;
  for (const remaining of [1, .77, .5, .15, 0]) {
    weapons.reloadTimer = remaining;
    render();
    const tip = M.transformPointMat4(new M.Vec3(), visual.muzzle, weapons.rootMatrix);
    assert.deepEqual(weapons.getMuzzleWorldPosition(), tip);
  }
  weapons.reloading = false;
  game.camera.yaw = game.camera.pitch = 0;
  game.settings.reducedMotion = true;
  game.player.bobAmount = 1;
  game.player.bobTime = .35;
  assert.deepEqual(render(), rest);
  game.settings.reducedMotion = false;
  assert.notDeepEqual(render(), rest);
  game.player.bobAmount = 0;
  assert.deepEqual(render(), rest);
  assert.equal(allocations, startup);
  console.log(`OK ${id} · ${visual.parts.length} pièces · ${rest.length} appels · ${triangles(draws)} triangles`);
}
