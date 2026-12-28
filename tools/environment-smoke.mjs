import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({ window:{} });
for (const file of ['core/math','core/engine','game/data','game/quarter-arenas','game/ruins','game/arena']) {
  vm.runInContext(fs.readFileSync(new URL(`../src/${file}.js`, import.meta.url), 'utf8'), context);
}
const { Arena, Data, QuarterSectors, Ruins } = context.window.NT;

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

const imprints=new Set();
for(const [id,tag] of Object.entries({sanctum:'censer',nave:'suspender',ossuary:'jaw',chapel:'wicks',
    works:'ingot',gallery:'hoist',heart:'ventricle'})){
  arena.setSector(id);
  assert.equal(arena.sector,Data.SECTORS[id]||QuarterSectors[id]);
  const {colliders,spawnPoints,stations}=arena;
  const snapshot=JSON.stringify([colliders,spawnPoints,stations.map(p=>p.position)]);
  const parts=arena.staticParts, size=parts.length;
  const mask=Ruins.moisture(arena.water), bytes=Buffer.from(mask);
  assert.equal(mask.length,288*288);
  const wet=mask.reduce((n,x)=>n+(x>93),0);
  assert(wet>850&&wet<21000,id+' étendue excessive ou invisible '+wet);
  const seed=bytes.toString('base64');
  assert(!imprints.has(seed));
  imprints.add(seed);
  const n=key=>parts.reduce((sum,p)=>sum+(p.tag===key),0);
  assert(n('chip')>=75&&n('cable')>200&&n('drain')===20&&n(tag)>=12,id+' accessoires');
  const hatches=arena.sector.cover;
  const organic=hatches.filter(c=>c[6]==='fleshDark').length;
  assert.equal(n('cooler'),6*hatches.length-4*organic,id+' deux ou six grilles par abri');
  assert.equal(n('tendon'),2*organic,id+' faces suturées');
  assert.equal(n('inset'),n('cooler'),id+' fonds des évents');
  assert(parts.every(p=>p.material&&p.matrix.every(Number.isFinite)));
  const stable=parts.filter(p=>['chip','cable',tag].includes(p.tag)).map(p=>Array.from(p.matrix));
  arena.setSector(id);
  assert.equal(arena.staticParts.length,size);
  assert.deepEqual(parts.filter(p=>['chip','cable',tag].includes(p.tag)).map(p=>Array.from(p.matrix)),stable);
  assert.deepEqual(Buffer.from(Ruins.moisture(arena.water)),bytes);
  const build=Ruins.dress;
  Ruins.dress=()=>{};
  arena.setSector(id);
  Ruins.dress=build;
  assert.equal(JSON.stringify([colliders,spawnPoints,stations.map(p=>p.position)]),snapshot,id+' trajets de jeu');
  const added=size-arena.staticParts.length;
  assert(added>700&&added<2300,id+' surcharge '+added);
  console.log('OK',id,added,'détails fixes,',wet,'texels humides, parcours inchangés.');
}
