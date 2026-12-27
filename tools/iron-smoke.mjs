import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const requests = [], uploads = [];
class TestImage {
  set src(path) { requests.push({ path, image:this }); }
}
const context = vm.createContext({ window:{}, Image:TestImage });
for (const file of ['core/math', 'core/engine', 'game/data', 'game/arena']) {
  vm.runInContext(fs.readFileSync(new URL(`../src/${file}.js`, import.meta.url), 'utf8'), context);
}
const { Arena, Data, Engine } = context.window.NT;
const noop = () => {};
let lost = false, mipmaps = 0;
const gl = {
  createTexture:() => ({}), isTexture:() => true, isContextLost:() => lost,
  useProgram:noop, uniform1i:noop, getUniformLocation:noop, activeTexture:noop,
  bindTexture:noop, texParameteri:noop, texImage2D:(...args) => uploads.push(args.at(-1)),
  generateMipmap:() => mipmaps++
};
const renderer = Object.assign(Object.create(Engine.Renderer.prototype), { gl, meshes:{}, batchStatic:null });
Engine.Renderer.prototype._initIron.call(renderer);
assert.deepEqual(requests.map(r => r.path), ['assets/receiver.webp','assets/membrane.webp','assets/ivory.webp','assets/iron.webp']);
assert.equal(renderer.ironReady, false);
assert.deepEqual(uploads.map(pixel=>[...pixel]), [[95,95,95,255],[87,87,87,255],[180,180,180,255],[112,112,112,255]]);
assert.equal(renderer.membraneReady, false);
assert.equal(new Set([renderer.ironTexture,renderer.receiverTexture,renderer.membraneTexture,renderer.ivoryTexture]).size,4);
console.log('OK  Acier : pixel neutre dès le chargement, sans dépendance au réseau.');

const arena = new Arena({ renderer });
for (const sector of Object.values(Data.SECTORS)) {
  arena.setSector(sector.id);
  const textured = arena.staticParts.filter(part => part.material.pattern === 5);
  const covers = arena.staticParts.filter(part => part.tag === 'cover');
  const expected = sector.cover.map(row => ['steel', 'rust'].includes(row[6]));
  assert.deepEqual(Array.from(covers, part => part.material.pattern === 5), [...expected]);
  assert.equal(textured.filter(part => part.tag === 'floor').length, 1);
  assert.equal(textured.filter(part => part.tag === 'outer-wall').length, 4);
  assert.equal(textured.length, 5 + expected.filter(Boolean).length);
  console.log(`OK  ${sector.id} : ${textured.length} surfaces de secteur, sans effet sur les autres matériaux.`);
}
assert.deepEqual(requests.slice(4).map(r => r.path), ['assets/sutures.webp','assets/grate.webp']);
assert.equal(uploads.length, 6);
const [receiver,membrane,ivory,iron,sutures,grate] = requests;
receiver.image.onload();
grate.image.onload();
sutures.image.onload();
iron.image.onload();
assert.equal(uploads.length, 8);
assert.equal(uploads.at(-1), grate.image);
assert.equal(mipmaps, 2);
assert.ok(renderer.ironReady && renderer.receiverReady);
assert.equal(renderer.membraneReady, false);
membrane.image.onload();
assert.equal(renderer.membraneReady, true);
assert.equal(uploads.at(-1), membrane.image);
assert.equal(mipmaps, 3);
assert.equal(renderer.ivoryReady, false);
ivory.image.onload();
assert.equal(renderer.ivoryReady, true);
assert.equal(uploads.at(-1), ivory.image);
assert.equal(mipmaps, 4);
console.log('OK  Secteur : une réponse tardive de la Nef ne remplace jamais l’Ossuaire.');
arena.setSector('sanctum');
lost = true;
requests[6].image.onload();
assert.equal(renderer.ironReady, false);
assert.equal(mipmaps, 4);
assert.equal(uploads.length, 11);
console.log('OK  Acier : chargement tardif ignoré après perte du contexte WebGL.');
