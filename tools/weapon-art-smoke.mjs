import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({ window:{} });
for (const file of ['core/math', 'core/engine', 'game/data', 'game/entities', 'game/sculpt', 'game/armory', 'game/weapons']) {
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
  const left=visual.parts.find(p=>p.tag==='handL'),right=visual.parts.find(p=>p.tag==='handR');
  assert.ok(left.mesh.weightBuffer&&right.mesh.weightBuffer&&left.mesh.paintBuffer&&right.mesh.paintBuffer);
  assert.ok(visual.parts.some(p=>p.tag==='engraving'&&p.mesh.paintBuffer));
  assert.ok(visual.parts.some(p=>p.tag==='inlay'&&p.joint==='feed'&&p.mesh.paintBuffer));
  assert.ok(triangles(draws)>10000&&triangles(draws)<45000,id+' budget '+triangles(draws));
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
  const group=name=>visual.groups.find(g=>g.name===name);
  const local=(origin,target)=>M.mat4Multiply(M.mat4(),M.mat4Invert(M.mat4(),origin),target);
  const grip=[];
  for(const time of [.22,.32,.45,.58,.705,.737]){
    weapons.reloadTimer=1-time;
    render();
    const relative=local(group('feed').world,left.world);
    assert(relative.every(Number.isFinite));
    grip.push(relative.slice(12,15));
    if(id==='shotgun'){
      const pump=local(weapons.rootMatrix,group('pump').world);
      assert(Math.abs(pump[14])<1e-5,'La pompe ne doit pas suivre les cartouches');
    }
  }
  for(const pos of grip.slice(1))assert(pos.every((x,j)=>Math.abs(grip[0][j]-x)<1e-5),id+' contact mécanisme');
  weapons.reloading = false;
  if(id==='shotgun'){
    weapons.cooldown=.64/weapons.current().fireRate;
    render();
    const shift=local(weapons.rootMatrix,group('pump').world);
    const hand=local(group('pump').world,left.world);
    assert(shift[14]>.11&&Math.abs(hand[14]-visual.support)<1e-5,'La pompe et la main ont la même course');
    weapons.cooldown=0;
  }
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

// Les repères de l’outil mobile restent solidaires de la carcasse en visée.
for (const id of ['saw','capsule','echo']) {
  weapons.currentId = id;
  const { parts, groups } = weapons.visuals[id];
  const tagged = tag => parts.filter(p => p.tag === tag);
  const witness = weapons.materials[{saw:'bladeHeat',capsule:'charge',echo:'resonance'}[id]];
  const rest = render(), initial = [...witness.emissive];
  if (id === 'saw') {
    assert.equal(tagged('tooth').length,18);
    const wheel = groups.find(g => g.name === 'wheel');
    const origin = wheel.world.slice(12,15);
    weapons.sawAngle = .7;
    weapons.jam = 1;
    assert.notDeepEqual(render(),rest);
    assert.deepEqual(wheel.world.slice(12,15),origin);
  } else if (id === 'capsule') {
    assert.equal(tagged('primer').length,Data.WEAPONS.capsule.magazine);
    const feed = groups.find(g => g.name === 'feed');
    const origin = feed.world.slice(12,15);
    weapons.trap = {delay:0};
    weapons.cooldown = .88/Data.WEAPONS.capsule.fireRate;
    assert.notDeepEqual(render(),rest);
    assert.deepEqual(feed.world.slice(12,15),origin);
  } else {
    assert.equal(tagged('aperture').length,2);
    for (const ring of tagged('aperture')) {
      const centered = M.mat4Multiply(M.mat4(),weapons.rootMatrix,ring.matrix);
      assert.ok(Math.hypot(centered[12],centered[13]) < 1e-6);
    }
    weapons.axis = {life:1};
    assert.deepEqual(render(),rest);
  }
  assert.notDeepEqual([...witness.emissive],initial);
  game.settings.reducedMotion = true;
  assert.deepEqual(render(),rest);
  game.settings.reducedMotion = false;
  weapons.cooldown = 0;
  weapons.clearVariants();
  assert.deepEqual(render(),rest);
  assert.deepEqual([...witness.emissive],initial);
  assert.equal(allocations,startup);
  console.log(`OK ${id} · témoin, pose, mouvement réduit et retour au repos`);
}

for(const [id,visual] of Object.entries(weapons.visuals)){
  const {Armory}=context.window.NT;
  const before=visual.parts.map(p=>[...p.matrix]);
  const first=Armory.hologram(renderer,visual);
  const once=allocations;
  assert.equal(Armory.hologram(renderer,visual),first);
  assert.equal(once,allocations);
  assert.equal(first.triangles,triangles(visual.parts.filter(p=>!['handL','handR'].includes(p.tag))),id+' silhouette seule');
  assert.deepEqual(visual.parts.map(p=>[...p.matrix]),before,id+' aucune dérive de pose');
}
console.log('OK Neuf vitrines d’armurerie liées aux poses réelles, sans les mains et en cache.');
