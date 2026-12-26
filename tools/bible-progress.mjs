import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const url = file => new URL('../' + file, import.meta.url);
const read = file => readFileSync(url(file), 'utf8').replace(/\r\n?/g, '\n');
const context = vm.createContext({window:{}});
for (const name of ['data','story','progression']) {
  vm.runInContext(read('src/game/' + name + '.js'), context);
}
const {Data:D, Story:S, Progression:P} = context.window.NT;
const {version} = JSON.parse(read('version.json'));
const bible = read('docs/BIBLE_DU_JEU.md');
assert.ok(bible.includes('Édition ' + version), 'Réviser la bible pour cette version.');
const proposed = [...bible.matchAll(/^\| (Q\d\d) ·/gm)].map(match=>match[1]);
assert.deepEqual(proposed, Array.from({length:12},(_,i)=>'Q'+String(i+1).padStart(2,'0')));
const keys = Object.keys;
const bosses = Object.values(D.ENEMIES).filter(e=>e.boss);
const targets = [
  ['Secteurs',keys(D.SECTORS).length,3,7,'4 lieux, de la Chapelle au Cœur'],
  ['Offices narratifs',S.MISSIONS.length,10,22,'Q01 à Q12'],
  ['Boss distincts',bosses.length,2,4,'Contremaître de fonte et Pointeuse'],
  ['Archives physiques',S.ARCHIVES.length,6,14,'Deux pièces par nouveau secteur'],
  ['Armes',keys(D.WEAPONS).length,6,9,'Scie, lance-grenades et Lunette d’écho'],
  ['Objectifs hors boss et sortie',new Set(S.MISSIONS.map(m=>m.objective.type).filter(t=>t!=='boss')).size,5,8,'Rupture sélective, Dérivation et Contretemps']
];
const totals = targets.map(([name,actual,base,goal,next])=>{
  assert.ok(actual>=base && actual<=goal, 'Cible à revoir pour ' + name);
  return '| '+[name,actual+' / '+base,actual+' / '+goal,(100*actual/goal).toFixed(1).replace('.',',')+' %',goal-actual,next].join(' | ')+' |';
});
const css = read('styles.css'), sw = read('sw.js');
const groups = [
  ['faces',keys(D.CLASSES).length + 3,'Doctrines et interlocuteurs'],
  ['bestiary',keys(D.ENEMIES).length + 1,'Castes et polyèdre'],
  ['weapons',keys(D.WEAPONS).length,'Arsenal'],
  ['grafts',D.UPGRADES.length,'Greffes de tentative'],
  ['meta',keys(D.META_UPGRADES).length,'Greffes permanentes'],
  ['evidence',S.ARCHIVES.length,'Pièces à conviction'],
  ['chapters',S.CHAPTERS.length,'Paysages de chapitre'],
  ['endings',keys(S.ENDINGS).length,'Épilogues'],
  ['iron',1,'Acier du Sanctuaire'],
  ['sutures',1,'Plaques de la Nef'],
  ['grate',1,'Grilles de l’Ossuaire'],
  ['receiver',1,'Carcasses des six armes']
];
let bytes = 0, slots = 0;
const art = groups.map(([id,n,label],index)=>{
  const file = 'assets/'+id+'.webp', buf = readFileSync(url(file));
  assert.equal(buf.toString('ascii',8,12), 'WEBP', file);
  assert.ok(sw.includes("'./"+file+"'"), 'Précache absent pour '+id);
  if (index<8) {
    assert.ok(css.includes(file), 'Image sans règle CSS '+id);
    slots+=n;
  }
  bytes+=buf.length;
  return '| ['+label+'](../'+file+') | '+n+' | '+buf.length+' |';
});
const result = `# État de production · Nexus of Torment ${version}

[Lire la bible du jeu](BIBLE_DU_JEU.md) · [Voir la QA](QA_REPORT.md) · [Consulter les créations originales](ASSET_PROVENANCE.md)

## Ce que couvre le jeu

**Les voix du Nœud** possède sa campagne entière. **Le quart fantôme** reste une proposition de la section 8 de la bible. Les pourcentages comparent les unités présentes dans les registres du jeu aux cibles des deux campagnes réunies. Ces ratios mesurent le volume de contenu, sans estimer les coûts, le temps restant ni une certification commerciale.

| Famille | Présent / cible initiale | Présent / cible élargie | Couverture élargie | Écart | À produire pour la suite |
|---|---:|---:|---:|---:|---|
${totals.join('\n')}

Les ${bosses.length} boss font partie des ${keys(D.ENEMIES).length} castes. Les mêmes offices rejoués en ${keys(D.DIFFICULTIES).length} difficultés restent dix offices. Le mode sectoriel et la survie prolongent la boucle sans créer de chapitre narratif.

## Réalisation de la 1.5

Les ${keys(D.ENEMIES).length} silhouettes de combat et les ${keys(D.WEAPONS).length} armes de vue ont été reconstruites en 3D. Les ${keys(D.SECTORS).length} secteurs disposent chacun d’une architecture et d’une implantation lumineuse propres. Ces refontes conservent les mêmes identifiants de sauvegarde. Le directeur dispose de ${D.WAVE_MODIFIERS.length - 1} anomalies en plus de Standard, dont Veille, Répons et Pénitence. La navigation à la manette couvre l’entrée, les menus et le combat. Le contrôle automatisé utilise une manette simulée.

Le détail des essais se trouve dans [le rapport](QA_REPORT.md). La validation sur appareil mobile, avec une manette physique et par des joueurs découvrant la campagne reste ouverte.

## De la version 1.3 à la version ${version}

La 1.3 avait déjà les trois modes, ${S.CHOICES.length} décisions et ${keys(S.ENDINGS).length} fins. Les deux variantes mixtes partagent une entrée. La 1.4 a ajouté les planches et les matières suivantes. Les combats restent en 3D. Les portraits du Codex ne remplacent ni les modèles ni leurs zones de collision.

| Nouveaux supports | Cases ou matières | Octets WebP |
|---|---:|---:|
${art.join('\n')}

**${slots} cases sur 8 planches et 4 matières 3D** dans ${groups.length} fichiers, soit ${bytes} octets ajoutés avant compression HTTP. L’affiche de la 1.3 est conservée à part. Les dossiers masqués se débloquent par les actions du joueur. Les surfaces sont vérifiées dans les tests de rendu et de cache. Le tableau seul ne valide pas leur qualité artistique.

## Progression personnelle

Ouvrir **Codex & greffes**, puis **Accomplissements**. Le pourcentage principal dépend des ${P.ACHIEVEMENTS.length} accomplissements. Les six jauges détaillent séparément le plus haut office atteint, les pièces, les issues, les castes abattues, les doctrines ayant réussi une extraction et le cap des vingt offices terminés en Sans fin. Un portrait de boss visible ne compte pas comme un boss vaincu. La jauge de campagne peut atteindre 10 avant l’extraction. L’épilogue confirme la sortie.

## Prochaines décisions

1. Observer des parties sans assistance au premier boss, puis pendant le transport. Relever les réserves, les achats, les causes de décès et les erreurs de lecture de la borne.
2. Tester Q02 dans la Chapelle. La gaine doit indiquer la fixation active sans texte. Une erreur laisse une deuxième tentative sans munitions obligatoires.
3. Vérifier la lisibilité et la stabilité sur téléphone physique, puis étudier le doublage des trois voix avec sous-titres synchronisés.

## Reproduire les chiffres

Lancer **npm run progress** après une modification des registres, des images ou des cibles. **npm test** vérifie que ce fichier reste à jour. La couverture fonctionnelle relève des scénarios de **npm run qa:release**. Les limites des parcours assistés sont consignées dans le [rapport QA](QA_REPORT.md).
`;
if (process.argv.includes('--check')) assert.equal(read('docs/PROGRESSION.md'),result,'Relancer npm run progress');
else writeFileSync(url('docs/PROGRESSION.md'),result);
console.log(totals.join('\n'), '\nPlanches :',slots,'cases et 4 matières,',bytes,'octets.');
