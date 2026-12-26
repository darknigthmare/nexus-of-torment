import { readFileSync,writeFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const context=vm.createContext({window:{}});
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8').replace(/\r\n?/g,'\n');
for(const f of ['core/math','game/story','game/quarter'])vm.runInContext(read('src/'+f+'.js'),context);
const {Story,Quarter}=context.window.NT;
const directions=[
  ['Régie 07',/régie/i,'Ton administratif régulier, sans intention menaçante. La fermeture et la perte d’une équipe ont pour elle la même valeur comptable. Marquer chaque fin de constat.'],
  ['Ilan Sere',/ilan/i,'Voix proche, légèrement essoufflée. Donner les instructions comme à un collègue dont la vue est obstruée. Ralentir sur les mots qui guident une action.'],
  ['Dr Maëlle Vey',/maëlle/i,'Parole nette de praticienne. La reconnaissance des noms interrompt son débit. Garder la voix posée quand elle donne une consigne urgente.']
];
const cues=[...Story.MISSIONS,...Story.CHOICES,...Quarter.missions];
const id=cue=>cue.id.replace('office_','N').replace('protocol','N03-B').replace('testimony','N06-B');
assert.equal(new Set(cues.map(id)).size,24);
const lines=['# Direction de voix · Liturgie nerveuse','','Feuille de prise française pour les deux campagnes. Ces 24 répliques sont les ouvertures des offices et les deux décisions de la première histoire. Les épilogues et documents restent destinés à la lecture. Cette feuille ne contient aucun enregistrement.','',
'Prises séparées par rôle et par identifiant, sans musique ni réverbération. Garder les respirations naturelles et laisser un court silence avant et après chaque prise. Le temps indicatif sert au planning. Le calage définitif devra partir du son enregistré.','',
'Prononcer « Nœud zéro sept » et « vingt-deux pour cent ». Sur Q08, faire entendre le vide après « trois coups ». Le quatrième temps reste muet.',''];
let count=0;
for(const [actor,re,note] of directions){
  const role=cues.filter(cue=>re.test(cue.speaker)).sort((a,b)=>id(a).localeCompare(id(b)));
  lines.push('## '+actor+' · '+role.length+' prises','',note,'','| Prise | Fenêtre indicative | Réplique |','|---|---:|---|');
  for(const cue of role){
    const secs=Math.max(4,Math.ceil(cue.text.trim().split(/\s+/).length/2.5)+1);
    lines.push('| '+id(cue)+' | '+secs+' s | '+cue.text.replaceAll('|','\\|')+' |');
    count++;
  }
  lines.push('');
}
assert.equal(count,24);
const output=lines.join('\n');
if(process.argv.includes('--check'))assert.equal(read('docs/DIRECTION_VOIX.md'),output);
else writeFileSync(new URL('../docs/DIRECTION_VOIX.md',import.meta.url),output);
console.log(count+' répliques et trois rôles vérifiés sur les textes du jeu.');
