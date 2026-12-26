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
assert.deepEqual(requests.map(r => r.path), ['assets/receiver.webp','assets/iron.webp']);
assert.equal(renderer.ironReady, false);
assert.deepEqual([...uploads[0]], [128,128,128,255]);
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
  console.log(`OK  ${sector.id} : ${textured.length} surfaces d’acier, sans effet sur les autres matériaux.`);
}
assert.deepEqual(requests.slice(2).map(r => r.path), ['assets/sutures.webp','assets/grate.webp']);
assert.equal(uploads.length, 4);
requests[0].image.onload();
requests[3].image.onload();
requests[2].image.onload();
assert.equal(uploads.length, 6);
assert.equal(uploads.at(-1), requests[3].image);
assert.equal(mipmaps, 2);
assert.ok(renderer.ironReady && renderer.receiverReady);
console.log('OK  Secteur : une réponse tardive de la Nef ne remplace jamais l’Ossuaire.');
arena.setSector('sanctum');
lost = true;
requests[4].image.onload();
assert.equal(renderer.ironReady, false);
assert.equal(mipmaps, 2);
assert.equal(uploads.length, 7);
console.log('OK  Acier : chargement tardif ignoré après perte du contexte WebGL.');
