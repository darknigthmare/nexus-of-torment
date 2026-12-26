(function () {
  'use strict';
  const NT = window.NT, { Vec3 } = NT.Math;
  const sectors = ['chapel','works','gallery','heart'];
  const sectorFor = wave => sectors[Math.floor((wave-1)/3)];
  const missions = [
    ['Une heure de plus','purge','La Régie','La fermeture a été exécutée. Le personnel restant dépend désormais d’un autre centre de coût.'],
    ['Les deux alimentations','rupture','Ilan','Un gant travaille encore, là-dedans. Brise la gaine à trois bagues. Celle qui dépasse.'],
    ['En service détaché','hunt','Maëlle','Deux matricules bougent dans la nef. Je les connais. Leur atelier a brûlé avant ma naissance.'],
    ['Retour expéditeur','divert','Ilan','Passe la manette sur Quai. Et écoute la balance. Elle compte des battements.'],
    ['Interruption de chaîne','rupture','Maëlle','Détruis les deux fixations. Au premier choc, écarte-toi. Le Broyeur va remonter la chaîne.'],
    ['Le chef de ligne','boss','Ilan','C’est le moule qui le protège. Renvoie la fonte avec le levier, puis vise les vérins.'],
    ['Ascenseur de charge','transport','Maëlle','Prends la tête de lecture. En haut, chaque casier porte le numéro d’un absent.'],
    ['La quatrième frappe','counter','Ilan','Trois coups. Un silence. Tiens la commande sur le silence, aux deux pointeuses.'],
    ['Consigne à vide','divert','La Régie','La livraison est prête. Le site destinataire remercie les équipes pour leur disponibilité.'],
    ['Contrôle des doublons','relay','Maëlle','Deux rapports, un seul quart. Tiens les trois relais. Je vais superposer les feuilles.'],
    ['Le temps retranché','counter','Ilan','Il manque une seconde par personne. Ils nous l’ont laissée pour saboter la copie.'],
    ['Fin de validité','boss','Maëlle','Arrête la Pointeuse. Sors le ruban maître. Cette fois, c’est nous qui écrivons la facture.']
  ].map(([title,type,speaker,text],i)=>({title,type,speaker,text,sectorId:sectorFor(i+1),id:'Q'+String(i+1).padStart(2,'0')}));
  const archives = [
    ['glove','Gant de pointage','La paume a traversé le cuir. Le sceau de livraison sur le poignet est intact. Quelqu’un a coché « jamais porté ».'],
    ['rider','Avenant de nuit','03 h 17. Atelier nord. 03 h 17. Chapelle. La même signature tremble deux fois au même endroit.'],
    ['gauge','Gabarit de pesée','Le mécanicien a limé les kilos sur le cadran. Il a gravé une seconde entre deux traits. Sur le dernier, il a écrit « moi ».'],
    ['scrap','Bon de rebut','Lot refusé. Au milieu des pulsations régulières, le contrôleur a entendu quelqu’un retenir son souffle.'],
    ['strap','Sangle à quatre nœuds','Trois nœuds tassés par la charge. Le quatrième est défait. Un pouce noir de graisse indique où tirer.'],
    ['late','Registre des retards','Tous les opérateurs ont signé pour la même seconde manquante. Au bas de la feuille, cent douze croix font une seule ligne.'],
    ['splice','Ruban rabouté','Une bande vierge interrompt la suite de trous. Du fil de blouse la retient. Sous la couture, une instruction minuscule. « Ici, ne rien faire. »'],
    ['transfer','Bordereau de transfert','Le quai est vide. Le trajet est déjà payé, retour compris. Dans la case du destinataire, il reste assez de place pour une ville.']
  ].map(([id,title,text],i)=>({id,title,text,sectorId:sectors[i>>1],radius:2.35}));
  const ending = {id:'quarter',title:'Solde de tout compte',text:'Sur le quai suivant, la première carte sort blanche. Puis l’imprimante débite les heures volées, matricule par matricule. Une femme attend la fin de la liste, arrache son nom et rentre chez elle. Derrière elle, la machine attend. Personne ne pointe.'};
  const defaults = () => ({wave:0, closed:false, archives:Object.fromEntries(archives.map(a=>[a.id,false]))});
  const record = g => g.save.data.quarter ||= defaults();
  const vec = a => new Vec3(...a);
  const bossType = wave => wave===6 ? 'foreman' : 'clock';
  function prepare(g,wave) {
    const mission=missions[wave-1];
    if (!mission) return false;
    const sector=NT.QuarterSectors[mission.sectorId];
    g._enterSector(sector.id);
    if (g.currentStoryChapter?.id!==sector.id || !g.storyArchives.length) {
      g.storyArchives=archives.filter(a=>a.sectorId===sector.id).map((a,i)=>({
        ...a,position:vec(sector.points.archives[i]),collected:record(g).archives[a.id]
      }));
    }
    g.currentStoryMission=mission;
    g.currentStoryChapter={id:sector.id,title:sector.name};
    return true;
  }
  function announce(g) {
    const m=g.currentStoryMission, r=record(g);
    if(r.wave<g.wave){r.wave=g.wave;g.save.save();}
    g.ui.announce(m.id+' · '+g.currentStoryChapter.title,m.title,m.text,4.2);
    g.ui.subtitle(m.speaker+' — '+m.text,6);
    if(g.currentModifier?.id!=='standard')g.ui.toast?.(g.currentModifier.name,g.currentModifier.description);
  }
  function configure(g) {
    const m=g.currentStoryMission,p=NT.QuarterSectors[g.sectorId].points;
    if(m.type==='relay'||m.type==='transport'){
      g._configureStoryObjective({type:m.type,radius:2.1,duration:2.5,speedMultiplier:.81,pickup:p.pickup,delivery:p.delivery,positions:p.relays});
      g.waveObjective.relayIndex=0;
      return;
    }
    const o=g.waveObjective={type:m.type,phase:'active',reinforcementTimer:4,errors:0,cooldown:0,progress:0,radius:2.5,duration:1};
    if(m.type==='hunt') o.remaining=o.target=2;
    if(m.type==='rupture'){
      o.targets=(g.wave===2?p.rupture:p.fixings).map(vec);
      o.live=g.wave===2 ? Math.floor(Math.random()*2) : -1;
      o.broken=[false,false]; o.remaining=g.wave===2?1:2;
      o.position=o.targets[o.live<0?0:o.live];o.radius=1.35;
      return;
    }
    if(m.type==='divert'||g.wave===6){
      o.lever=vec(p.lever);o.position=o.lever;o.diverted=false;
      o.belt=p.belt.map(vec); o.press=vec(p.press); o.dock=vec(p.dock);
      o.crate=o.belt[0].clone(); o.segment=0;o.cycles=0;
    }
    if(m.type==='counter'||g.wave===12){
      o.clocks=p.counter.map(vec);o.position=o.clocks[0];o.index=0;o.beat=0;o.elapsed=0;
    }
    if(o.position)g.arena.setObjectiveZone(o);
  }
  function finish(g) {
    const o=g.waveObjective;
    o.phase='cleanup';g.arena.setObjectiveZone(null);
    g.spawnQueue.length=0;g.spawnsRemaining=0;
    g.objectiveText='CIRCUIT COUPÉ · PURGEZ LES SURVIVANTS';
    g.audio.playAt?.('release',o.position);
    g.ui.announce('QUART FANTÔME','CIRCUIT COUPÉ','Purgez les survivants.',1.8);
  }
  function hud(g,o) {
    if(o.phase==='cleanup')return 'CIRCUIT COUPÉ · PURGEZ LES SURVIVANTS';
    if(o.type==='rupture')return g.wave===2?'BRISEZ LA GAINE À TROIS BAGUES · TIR OU CROSSE':'DÉTRUISEZ LES FIXATIONS · '+o.remaining+'/2';
    if(o.type==='divert')return 'LEVIER · '+(o.diverted?'→ QUAI':'↑ PRESSE')+' · '+(o.route==='press'?'RETOUR EN COURS':'LIVREZ AU QUAI');
    const rhythm=o.clocks && (o.beat===3?'4 · SILENCE':(o.beat+1)+' / 4');
    if(o.type==='counter')return 'POINTEUSE '+(o.index+1)+'/2 · '+rhythm+' · MAINTENEZ L’ACTION';
    if(o.type==='boss'){
      const boss=g.enemies.find(e=>e.alive&&e.boss);
      if(!boss)return 'OUVERTURE · '+NT.QuarterBosses[bossType(g.wave)].name.toUpperCase();
      if(boss.exposureTimer>0)return 'EXPOSÉ · '+Math.ceil(boss.exposureTimer)+' S · TIREZ';
      return (boss.quarterHint||'ABATTEZ LE BOSS')+(o.clocks?' · '+rhythm:o.diverted?' · COULÉE EN COURS':' · LEVIER');
    }
    return '';
  }
  function candidates(g,o,list) {
    if(o?.phase!=='active'||(!o.lever&&!o.clocks))return;
    const label=o.clocks?'POINTER · '+(o.beat===3?'SILENCE':(o.beat+1)+' / 4'):o.diverted?'RÉTABLIR LA PRESSE':g.wave===6?'DÉVERSER LA FONTE':'DÉVIER VERS LE QUAI';
    list.push({type:'machine',position:o.position,radius:o.radius,title:label,description:o.clocks?'Maintenez pour viser le silence':'Basculez avant la bifurcation'});
  }
  function activate(g,target) {
    const o=g.waveObjective;
    if(target.type==='archive'){
      const a=g.storyArchives.find(x=>x.id===target.id);
      if(!a||a.collected)return false;
      a.collected=record(g).archives[a.id]=true;
      g.save.save();g.ui.announce('PIÈCE RETROUVÉE',a.title,a.text,5);
      g.audio.playAt?.('release',a.position);return true;
    }
    if(target.type!=='machine'||o.phase!=='active'||o.cooldown>0||g.player.position.distanceToXZ(o.position)>o.radius)return false;
    if(o.lever){
      o.diverted=!o.diverted;o.cooldown=.18;g.audio.playAt?.('lever',o.position);
    }else if(o.clocks){
      if(o.beat===3)strike(g,o);
      else {o.early=true;g.ui.subtitle('Gardez la commande enfoncée jusqu’au silence.',1.8);}
    }
    g._refreshObjectiveText();return true;
  }
  function strike(g,o){
    if(o.type==='boss'){
      const boss=g.enemies.find(e=>e.boss&&e.alive);
      if(!boss)return;
      boss.expose(6);o.cooldown=8;o.index++;
    }else if(++o.index===o.clocks.length){finish(g);return;}
    else o.cooldown=.5;
    g.audio.playAt?.('release',o.position);
    o.early=false;o.elapsed=0;o.beat=0;
    o.position=o.clocks[o.index%o.clocks.length];
    g.arena.setObjectiveZone(o);
  }
  function belt(g,o,dt){
    const last=o.belt.length-1;
    const to=o.segment<last?o.belt[o.segment+1]:o.segment===last?(o.route==='dock'?o.dock:o.press):o.belt[0];
    const c=o.crate,dx=to.x-c.x,dy=to.y-c.y,dz=to.z-c.z;
    const t=Math.min(1,dt*4.8/Math.max(.001,Math.hypot(dx,dy,dz)));
    c.set(c.x+dx*t,c.y+dy*t,c.z+dz*t);
    if(t<1)return;
    o.segment++;
    if(o.segment===last)o.route=o.diverted?'dock':'press';
    if(o.segment===last+1){
      if(o.route==='dock'&&o.type==='divert'){finish(g);return;}
      if(o.type==='boss'){
        const boss=g.enemies.find(e=>e.alive&&e.boss);
        if(o.route==='dock'){boss?.expose(6);o.diverted=false;}
        else if(o.cycles%3===2)boss?.expose(2);
      }else g.ui.subtitle('Caisse renvoyée. Basculez le levier vers le quai.',3);
      g.audio.playAt?.('lever',o.crate);o.cycles++;
    }
    if(o.segment>last+1){o.segment=0;o.route='';}
  }
  function update(g,o,dt){
    if(o.type==='relay'){
      o.relayIndex=o.index;o.holding=g.player.position.distanceToXZ(o.position)<=o.radius;
      return false;
    }
    if(!o.clocks&&!o.lever&&o.type!=='rupture')return false;
    o.cooldown=Math.max(0,o.cooldown-dt);
    if(o.lever)belt(g,o,dt);
    if(o.clocks){
      o.elapsed+=dt;
      const beat=Math.floor(o.elapsed/.72)%4;
      if(beat!==o.beat){
        o.beat=beat;
        if(beat!==3)g.audio.playAt?.('tick',o.position);
      }
      const held=g.input.key?.('KeyE')&&g.nearestStoryInteraction()?.type==='machine';
      if(o.early&&!held){o.early=false;o.errors++;o.beat=0;o.elapsed=0;}
      if(held&&o.beat===3&&!o.cooldown)strike(g,o);
    }
    g._refreshObjectiveText();return true;
  }
  // Résoudre la première fixation visible avant la première cible ou le décor.
  function hit(g,origin,direction,limit,melee=false){
    const o=g.waveObjective;
    if(o?.type!=='rupture'||o.phase!=='active'||o.cooldown>0)return null;
    let index=-1;
    o.targets.forEach((v,i)=>{
      if(o.broken[i])return;
      const x=v.x-origin.x,y=v.y+1.23-origin.y,z=v.z-origin.z;
      const d=x*direction.x+y*direction.y+z*direction.z;
      if(d<0||d>limit||x*x+y*y+z*z-d*d>(melee?1.26:.73)**2)return;
      limit=d;index=i;
    });
    if(index<0)return null;
    const pos=o.targets[index];o.cooldown=.34;
    if(o.live!==-1&&index!==o.live){
      if(++o.errors<=2)g._spawnObjectiveReinforcement(false);
      g.ui.subtitle(o.errors>=2?'Ilan — L’autre ! Trois bagues sur le tube haut.':'Mauvaise conduite. Une arrivée latérale s’ouvre.',3);
      o.position=o.targets[o.live];
    }else{
      o.broken[index]=true;o.remaining--;g.ui.hitmarker(false,true);
      if(o.remaining===0)finish(g);
      else {o.position=o.targets[1-index];g.spawnEnemy('grinder');}
    }
    g.audio.playAt?.('lever',pos);g.spawnAbilityRing(pos,0xffbc62,2.4,.4);
    return origin.clone().addScaled(direction,limit);
  }
  function draw(g,time){
    const a=g.arena,o=g.waveObjective;
    if(!a.storyArtifactTransform||g.state==='menu')return;
    for(const entry of g.storyArchives)a._drawStoryArtifact(entry.position,entry.collected,false,time);
    if(o?.phase!=='active')return;
    if(o.type==='transport'&&!o.carrying)a._drawStoryArtifact(o.pickupPosition,false,true,time);
    const t=a.storyArtifactTransform,m=a.materials,hot=m.objectiveAmber,cold=m.storyWitness;
    const part=(p,x,y,z,w,h,d,mat,roll=0)=>{
      t.position.set(p.x+x,p.y+y,p.z+z);t.scale.set(w,h,d);t.rotation.set(0,0,roll);t.updateMatrix();
      a.renderer.draw(a.meshes.cube,t.matrix,mat);
    };
    if(o.targets)o.targets.forEach((v,i)=>{
      const live=o.live===-1||o.live===i;
      part(v,0,.2,0,1.3,.4,1.3,m.steel);
      if(o.broken[i])return;
      part(v,0,live?1.24:.8,0,.48,live?2.16:1.55,.48,m.steel);
      for(let j=0;j<(live?3:1);j++)part(v,0,.72+j*.42,0,.83,.16,.83,live?hot:cold);
      part(v,0,live?2.14:1.43,0,.55,.18,.55,live?hot:m.steel);
    });
    if(o.lever){
      const p=o.lever,b=o.diverted?1:-1;
      part(p,0,.46,0,.92,.92,.66,m.steel);
      part(p,.23*b,1.21,0,.125,.86,.125,cold,-.64*b);
      part(p,.47*b,1.57,0,.35,.3,.35,hot);
      part(o.crate,0,.65,0,1.32,1.28,1.32,m.steel);
      for(const x of [-.42,.42])part(o.crate,x,.65,0,.11,1.32,1.38,hot);
      part(o.crate,0,1.35,0,.32,.11,.32,cold);
      for(const s of [-1,1])part(o.dock,s*.22,1.95,0,.12,.76,.14,cold,-s*.72);
    }
    if(o.clocks){
      const p=o.position;
      part(p,0,.83,0,1.8,1.66,.48,m.steel);
      for(let j=0;j<4;j++){
        const active=j===o.beat;
        part(p,(j-1.5)*.4,1.57,0,.23,active?1.1:.48,.59,active?hot:cold);
        if(j===3)part(p,.6,2.25,0,.42,.09,.43,hot);
      }
    }
  }
  NT.Quarter={missions,archives,ending,defaults,record,sectorFor,bossType,prepare,announce,configure,candidates,activate,hud,update,hit,draw};
})();
