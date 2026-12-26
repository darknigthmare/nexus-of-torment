import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({ window:{} });
for (const file of ['core/math','core/engine','game/data','game/arena']) {
  vm.runInContext(fs.readFileSync(new URL(`../src/${file}.js`, import.meta.url), 'utf8'), context);
}
const { Arena, Data } = context.window.NT;

const game = { renderer:{meshes:{}}, settings:{reducedMotion:false} };
const arena = new Arena(game);
for (const [id,lamps,signature] of [['sanctum',8,'polyhedron'],['nave',10,'rib'],['ossuary',12,'meat-hook']]) {
  const sector = Data.SECTORS[id];
  arena.setSector(id);
  assert.equal(arena.lamps.length, lamps);
  for(const light of arena.lamps) {
    assert.ok(light.position.every(Number.isFinite));
    assert.ok(Number.isInteger(light.color) && light.power > 0);
  }
  assert.ok(arena.staticParts.some(p => p.tag === signature));
  assert.ok(arena.staticParts.every(p => p.matrix.every(Number.isFinite)));
  const expected = sector.geometry.filter(row=>row[8]).length + sector.cover.length + sector.pillars.length + sector.stations.length;
  assert.equal(arena.colliders.filter(c => !['buttress','outer-wall'].includes(c.tag)).length, expected);
  game.settings.reducedMotion = false;
  for (const t of [0,5,21]) {
    arena.update(1/60,t);
    for(const part of arena.dynamicParts) {
      // Même à pleine vitesse les anneaux du portail restent dans le plan vertical.
      const m = part.transform.matrix;
      assert.ok(Math.abs(m[2]) + Math.abs(m[10]) < 1e-5);
      assert.equal(m[14].toFixed(2), part.transform.position.z.toFixed(2));
    }
  }
  game.settings.reducedMotion = true;
  arena.update(1/60,30);
  const matrices = () => [...arena.dynamicParts, ...arena.stations].map(p=>Array.from(p.transform.matrix));
  const first = matrices();
  arena.update(1/60,45);
  assert.deepEqual(matrices(), first);
  console.log(`OK  ${id} : ${lamps} sources, collisions, alignement du portail et mouvement réduit.`);
}
