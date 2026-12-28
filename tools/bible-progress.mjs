import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const url = file => new URL('../' + file, import.meta.url);
const read = file => readFileSync(url(file), 'utf8').replace(/\r\n?/g, '\n');
const context = vm.createContext({window:{},atob});
for (const name of ['core/math','core/engine','game/data','game/story','game/progression','game/entities','game/quarter-arenas','game/quarter-art','game/quarter','game/patina','game/sculpt','game/anatomy',
    'game/armory','game/weapons','game/fall','game/ruins','game/arena','game/showcase']) {
  vm.runInContext(read('src/' + name + '.js'), context, {filename:name});
}
const {Data:D, Story:S, Progression:P, Quarter:Q, QuarterSectors:maps, QuarterBosses:machines, quarterArt} = context.window.NT;
const {version,quarter} = JSON.parse(read('version.json'));
const bible = read('docs/BIBLE_DU_JEU.md');
assert.ok(bible.includes('Édition ' + version), 'Réviser la bible pour cette version.');
const documented = [...bible.matchAll(/^\| (Q\d\d) · ([^|]+?) \|/gm)].map(([,id,title])=>id+' · '+title);
assert.deepEqual(documented,Array.from(Q.missions,m=>m.id+' · '+m.title),'Titres du Quart à synchroniser');
const keys = Object.keys;
const bosses = Object.values(D.ENEMIES).filter(e=>e.boss);
const actions = new Set(S.MISSIONS.map(m=>m.objective.type).filter(type=>type!=='boss'));
const additions = new Set(Q.missions.map(m=>m.type).filter(type=>type!=='boss'&&!actions.has(type)));
assert.deepEqual([...additions].sort(),['counter','divert','rupture']);
const bossIds = [];
for(const [index,m] of Q.missions.entries()){
  assert.equal(m.id,'Q'+String(index+1).padStart(2,'0'));
  assert.ok(m.speaker&&m.text&&maps[m.sectorId]);
  assert.equal(m.sectorId,Q.sectorFor(index+1));
  if(m.type==='boss')bossIds.push(Q.bossType(index+1));
}
assert.deepEqual(bossIds,keys(machines));
assert.ok(Object.values(machines).every(m=>m.boss&&!D.ENEMIES[m.id]&&bible.includes(m.name)));
for(const [id,sector] of Object.entries(maps)){
  assert.ok(!D.SECTORS[id]&&bible.includes(sector.name));
  assert.equal(typeof sector.build,'function');
  assert.equal(Q.missions.filter(m=>m.sectorId===id).length,3);
  assert.equal(Q.archives.filter(a=>a.sectorId===id).length,2);
  assert.equal(sector.points.archives.length,2);
}
for(const entry of [...Q.archives,Q.ending])assert.ok(entry.text&&bible.includes(entry.title),entry.title);
const quarterCounts = {
  sectors:keys(maps).length, missions:Q.missions.length, bosses:bossIds.length,
  archives:Q.archives.length, objectives:additions.size, endings:Q.ending?.id?1:0
};
assert.deepEqual(quarterCounts,quarter,'Synchroniser version.json et les registres du Quart');
const plates = [...keys(maps),...bossIds,...Q.archives.map(a=>a.id),Q.ending.id];
assert.equal(new Set(plates).size,15);
const drawings = plates.map(id=>{
  const svg=quarterArt(id);
  assert.match(svg,/^<svg [^>]+viewBox="0 0 640 360"[^>]*>.*<path .*<\/svg>$/s,id);
  assert.doesNotMatch(svg,/NaN|undefined|<script|<image|Infinity/,id);
  return svg;
});
assert.equal(new Set(drawings).size,plates.length,'Gravures dupliquées');
const targets = [
  ['Secteurs',keys(D.SECTORS).length,quarterCounts.sectors,7],
  ['Offices narratifs',S.MISSIONS.length,quarterCounts.missions,22],
  ['Castes, boss compris',keys(D.ENEMIES).length,bossIds.length,13],
  ['Boss distincts',bosses.length,quarterCounts.bosses,4],
  ['Archives physiques',S.ARCHIVES.length,quarterCounts.archives,14],
  ['Épilogues',keys(S.ENDINGS).length,quarterCounts.endings,4],
  ['Objectifs hors boss et sortie',actions.size,quarterCounts.objectives,8],
  ['Armes partagées',keys(D.WEAPONS).length,0,9]
];
const totals = targets.map(([name,base,added,goal])=>{
  const actual=base+added;
  assert.ok(actual<=goal, 'Cible à revoir pour ' + name);
  return '| '+[name,base,added,actual+' / '+goal,(100*actual/goal).toFixed(1).replace('.',',')+' %',goal-actual].join(' | ')+' |';
});
const css = read('styles.css'), sw = read('sw.js'), html=read('index.html');
for(const id of ['quarter','quarter-arenas','quarter-art','sculpt','anatomy','armory','patina','fall','ruins','showcase']){
  const file='src/game/'+id+'.js';
  assert.ok(html.includes('src="'+file+'"')&&sw.includes("'./"+file+"'"),'Chargement et précache de '+file);
}
const sheets = [
  ['faces',keys(D.CLASSES).length + 3,'Doctrines et interlocuteurs'],
  ['bestiary',keys(D.ENEMIES).length + 1,'Castes et polyèdre'],
  ['weapons',D.loadout().length,'Arsenal initial'],
  ['variants',keys(D.WEAPONS).length-D.loadout().length,'Armes de l’atelier'],
  ['grafts',D.UPGRADES.length,'Greffes de tentative'],
  ['meta',keys(D.META_UPGRADES).length,'Greffes permanentes'],
  ['evidence',S.ARCHIVES.length,'Pièces à conviction'],
  ['chapters',S.CHAPTERS.length,'Paysages de chapitre'],
  ['endings',keys(S.ENDINGS).length,'Épilogues']
];
const surfaces = [
  ['iron',1,'Acier du Sanctuaire'],
  ['sutures',1,'Pierre agrafée de la Nef'],
  ['grate',1,'Grilles de l’Ossuaire'],
  ['receiver',1,'Carcasses des neuf armes'],
  ['membrane',1,'Chairs'],
  ['ivory',1,'Os'],
  ['hide',1,'Cuir des gants et des sangles'],
  ['weave',1,'Lin des voiles et des manches']
];
let bytes = 0, slots = 0;
const art = [...sheets,...surfaces].map(([id,n,label],index)=>{
  const file = 'assets/'+id+'.webp', buf = readFileSync(url(file));
  assert.equal(buf.toString('ascii',8,12), 'WEBP', file);
  assert.ok(sw.includes("'./"+file+"'"), 'Précache absent pour '+id);
  if (index<sheets.length) {
    assert.ok(css.includes(file), 'Image sans règle CSS '+id);
    slots+=n;
  }
  bytes+=buf.length;
  return '| ['+label+'](../'+file+') | '+n+' | '+buf.length+' |';
});
const relief=surfaces.map(([id])=>{
  const file='assets/'+id+'-relief.png';
  assert.ok(sw.includes("'./"+file+"'"));
  return readFileSync(url(file)).length;
});
// Recalculer les volumes à partir des maillages réellement soumis au rendu.
// Les compteurs décrivent une de chaque caste et une arme à la fois.
const NT=context.window.NT;
const {Math:{Vec3},Engine,Entities:{Enemy}}=NT;
vm.runInContext('Math.random=()=>.38',context);
const sectorIds=[...keys(D.SECTORS),...keys(maps)];
const sector=new NT.Arena({renderer:{meshes:{}},settings:{}});
const dressed=NT.Ruins.dress;
const sets=sectorIds.map(id=>{
  sector.setSector(id);
  const parts=sector.staticParts.length;
  const wet=NT.Ruins.moisture(sector.water).some(sample=>sample>93);
  NT.Ruins.dress=()=>{};
  sector.setSector(id);
  NT.Ruins.dress=dressed;
  return {id,wet,detail:parts-sector.staticParts.length};
});
const noop=()=>{};
let count=0,calls=0;
const gl={createVertexArray:()=>({}),createBuffer:()=>({}),bindVertexArray:noop,enableVertexAttribArray:noop,
  vertexAttribPointer:noop,bindBuffer:noop,bufferData:noop};
const renderer=Object.assign(Object.create(Engine.Renderer.prototype),{
  gl,canvas:{width:1280,height:720},draw(mesh){count+=mesh.triangles;calls++;}
});
renderer.meshes=renderer._createMeshes();
sector.setSector('sanctum');
const game={renderer,arena:sector,input:{touchMode:false},settings:{renderScale:1},wave:4,difficulty:D.DIFFICULTIES.red,
  camera:{position:new Vec3(0,1.72,3),yaw:0,pitch:0},player:{position:new Vec3(0,0,3),modifiers:{magazineMul:1}}};
const cast=Object.values({...D.ENEMIES,...machines}).map(info=>{
  const e=new Enemy(game,info.id,new Vec3(),{exhibit:true,instant:true});
  e.hero=true;count=calls=0;
  e.draw(renderer,1);
  const close=count,draws=calls;
  e.hero=false;e.intermediate=true;count=calls=0;
  e.draw(renderer,1);
  const mid=count;
  assert(close>mid&&mid>0&&e.parts.every(p=>p.detail?.colors&&p.detail?.mid),info.id);
  game.fallen=[];
  NT.Fall.add(game,e,{direction:new Vec3(0,0,-1),zone:'head'});
  return {name:info.name,close,mid,draws,fallen:game.fallen.length===1};
});
const w=new NT.WeaponSystem(game);
const weapons=Object.values(D.WEAPONS).map(weapon=>{
  const id=weapon.id,parts=w.visuals[id].parts;
  w.currentId=id;
  w.ensureWeapon(id);
  count=calls=0;
  w.drawViewmodel(renderer,1);
  assert(count>10000&&['handL','handR','inlay'].every(tag=>parts.some(p=>p.tag===tag&&p.mesh.paintBuffer)),id);
  return {count,calls};
});
const percent=(n,cap)=>(n*100/cap).toFixed(1).replace('.',',')+' %';
const inventory=[
  ['Castes en gros plan et à mi-distance',cast.length,13,'sculpt-smoke'],
  ['Matières avec normale, rugosité et occlusion',relief.length,8,'relief-smoke'],
  ['Armes avec deux mains et mécanisme lié',weapons.length,9,'weapon-art-smoke'],
  ['Secteurs habillés avec masque d’humidité',sets.filter(t=>t.wet&&t.detail>0).length,7,'environment-smoke'],
  ['Castes avec simulation de chute',cast.filter(c=>c.fallen).length,13,'motion-smoke']
];
const result = `# État de production · Nexus of Torment ${version}

[Lire la bible du jeu](BIBLE_DU_JEU.md) · [Voir la QA](QA_REPORT.md) · [Consulter les créations originales](ASSET_PROVENANCE.md)

## Ce que couvre le jeu

**Les voix du Nœud** et **Le Quart fantôme** sont deux campagnes jouables. Le tableau distingue le socle initial et les ajouts du Quart. Les neuf armes sont communes aux deux parcours. Les choix des emplacements 2, 3 et 4 donnent huit équipements possibles. Les ratios comparent les registres aux cibles de la bible. Ils ne mesurent ni la durée des parties ni la qualité commerciale.

| Famille | Socle initial | Ajouts du Quart | Total / cible | Couverture | Écart |
|---|---:|---:|---:|---:|---|
${totals.join('\n')}

Les ${bosses.length+bossIds.length} boss font partie des ${keys(D.ENEMIES).length+bossIds.length} castes. Rejouer les offices dans les ${keys(D.DIFFICULTIES).length} difficultés ne change pas leur nombre. Les quatre modes réunissent deux histoires, l’intervention sectorielle et la survie sans fin.

## Les cinq chantiers de la 2.0

| Élément contrôlé | Présent / prévu | Couverture | Vérifier |
|---|---:|---:|---|
${inventory.map(([label,n,cap,test])=>'| '+label+' | '+n+' / '+cap+' | '+percent(n,cap)+' | [Test](../tools/'+test+'.mjs) |').join('\n')}

La géométrie se mesure en triangles par individu. Le décompte des pièces précède le regroupement des maillages identiques en un seul appel au GPU. Le moteur partage les maillages entre individus et privilégie ceux qui approchent le viseur. La [vue 3D du Codex](../src/game/showcase.js) présente les mêmes pièces sur un fond neutre.

| Caste | Gros plan | Mi-distance | Pièces soumises |
|---|---:|---:|---:|
${cast.map(c=>'| '+[c.name,c.close,c.mid,c.draws].join(' | ')+' |').join('\n')}

Les ${cast.length} gros plans réunissent ${cast.reduce((s,c)=>s+c.close,0)} triangles. Avec les mains, une arme au premier plan emploie de ${Math.min(...weapons.map(w=>w.count))} à ${Math.max(...weapons.map(w=>w.count))} triangles. Les sept décors comportent ${sets.reduce((s,t)=>s+t.detail,0)} pièces fixes supplémentaires. Le test de mouvement vérifie aussi les impacts, le sol en pente et le mode de mouvement réduit. Ces ratios mesurent le contenu implémenté. Le photoréalisme, le confort sur appareil physique et l’équilibre en première partie nécessitent un jugement humain.

## Du premier pointage à l’extraction

| Secteur du Quart | Offices | Pièces | Dernier office du secteur |
|---|---|---|---|
${Object.values(maps).map(sector=>{
  const missions=Q.missions.filter(m=>m.sectorId===sector.id);
  const archives=Q.archives.filter(a=>a.sectorId===sector.id);
  return '| '+[sector.name,missions[0].id+' à '+missions.at(-1).id,archives.map(a=>a.title).join(' · '),missions.at(-1).title].join(' | ')+' |';
}).join('\n')}

La Rupture sélective, la Dérivation et le Contretemps s’ajoutent aux cinq gestes de la première campagne. Les boss du Quart disposent de trois phases chacun. Le levier et la console prolongent l’ouverture des points faibles. Le joueur peut aussi gagner au tir seul.

Les ${plates.length} [gravures SVG originales](../src/game/quarter-art.js) représentent ${keys(maps).length} secteurs, ${bossIds.length} boss, ${Q.archives.length} archives et l’épilogue **${Q.ending.title}**. Le générateur vérifie les titres, le rattachement des offices aux cartes, les entrées de version.json, le caractère distinct des SVG et l’inscription des scripts dans le précache. Chaque caste dispose de pièces de proximité déformées par deux os. La diffusion sous-cutanée est réservée aux tissus de dix castes. Les sept cartes utilisent les ombres projetées du portail et la brume lumineuse, désactivables séparément. Les modèles lointains utilisent la silhouette légère. Les sept secteurs disposent de machines audibles avec le son spatial. Les transmissions restent écrites et consultables en pause.

Le [rapport de QA](QA_REPORT.md) précise les scénarios exécutés. La validation sur téléphone physique, avec une manette réelle, au casque et par des joueurs découvrant la campagne reste ouverte.

## De la version 1.3 à la version ${version}

La 1.3 avait déjà les trois modes, ${S.CHOICES.length} décisions et ${keys(S.ENDINGS).length} fins. Les deux variantes mixtes partagent une entrée. Le tableau réunit les planches du Codex et les matières des secteurs, des armes et des créatures. Les combats restent en 3D. Les portraits du Codex ne remplacent ni les modèles ni leurs zones de collision.

Les ${relief.length} cartes de relief occupent ${relief.reduce((a,b)=>a+b,0)} octets supplémentaires. Leurs canaux séparent la normale de surface, la rugosité et l’occlusion.

| Supports WebP | Cases ou matières | Octets WebP |
|---|---:|---:|
${art.join('\n')}

**${slots} cases sur ${sheets.length} planches et ${surfaces.length} matières 3D** dans ${art.length} fichiers, soit ${bytes} octets avant compression HTTP. L’affiche de la 1.3 est conservée à part. Les dossiers masqués se débloquent par les actions du joueur. Les surfaces sont vérifiées dans les tests de rendu et de cache. Le tableau seul ne valide pas leur qualité artistique.

## Progression personnelle

Ouvrir **Codex & greffes**, puis **Accomplissements** pour consulter les ${P.ACHIEVEMENTS.length} accomplissements du socle initial. Les six jauges détaillent séparément le plus haut office atteint, les pièces, les issues, les castes abattues, les doctrines ayant réussi une extraction et le cap des vingt offices terminés en Sans fin.

L’onglet **Quart fantôme** indique séparément le plus haut des ${Q.missions.length} offices atteints, les ${Q.archives.length} pièces retrouvées et l’état du ruban. Atteindre Q12 ouvre la dernière transmission. Seule l’extraction déverrouille le dénouement.

## Prochaines décisions

1. Sur un téléphone après vingt minutes de combat, relever les changements de niveau de détail, la précision des appuis et les pertes d’entrée pendant une horde.
2. Observer des premières parties en Q02 puis Q08 avec l’audio coupé. Repérer l’indice qui fait reconnaître la bonne conduite et le quatrième temps.
3. Mesurer la marge d’esquive en Q06 et Q12 sur téléphone et avec une manette physique. Comparer les tentatives avec et sans usage des machines.
4. Comparer les huit équipements en Q06 et Q12. Relever les blocages de lame, les entraves utiles et les seconds tirs d’écho réussis par difficulté.

## Reproduire les chiffres

Lancer **npm run progress** après une modification des registres, des images ou des cibles. **npm test** vérifie que ce fichier reste à jour. La couverture fonctionnelle relève des scénarios de **npm run qa:release**. Les limites des parcours assistés sont consignées dans le [rapport QA](QA_REPORT.md).
`;
if (process.argv.includes('--check')) assert.equal(read('docs/PROGRESSION.md'),result,'Relancer npm run progress');
else writeFileSync(url('docs/PROGRESSION.md'),result);
console.log(totals.join('\n'), '\n',slots,'cases WebP et',surfaces.length,'matières,',bytes,'octets.',plates.length,'gravures SVG distinctes.');
