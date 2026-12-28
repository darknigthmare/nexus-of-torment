(function(){
  'use strict';
  const NT=window.NT, {Math:M,Data:D,Engine:E}=NT;
  const {Vec3,clamp,smoothstep}=M, {cos,sin,PI}=Math;
  const actors={...D.ENEMIES,...NT.QuarterBosses};
  // Centre vertical, recul de plein pied et largeur minimale à réserver
  // au déploiement des ailes ou de la chape, dans le repère du jeu.
  const framing={
    sutured:[1.045,3.8,1.63],flayed:[1.266,4.53,2.22],hookbearer:[1.46,4.92,2.9],
    cherub:[.06,3.91,2.81],twin:[1.12,4.27,2.52],clock:[2.25,7.8,4.8],
    foreman:[2.29,8.48,5.6],bell:[1.35,4.72,2.51],confessor:[1.55,5.25,2.25],
    grinder:[1.54,5.4,3.61],choir:[-.07,3.94,2.49],gatekeeper:[2.59,9.19,6.82],
    archdeacon:[.87,10.48,6.45]
  };
  const observations={
    sutured:'Le fil de cuivre traverse le masque de part en part. Il a servi deux fois. Les anciens trous suivent encore la ligne des lèvres.',
    flayed:'Sous le reliquaire, des entailles par groupes de quatre. Un opérateur a laissé le mode d’emploi de la scie.',
    hookbearer:'Les deux crochets portent le même matricule. Celui du dos a gardé son plomb de contrôle.',
    cherub:'Le rotor ne tourne plus. Les ailes se tendent pourtant en cadence, comme si la courroie passait sous les côtes.',
    twin:'Le voile a été découpé dans une tenue de relève. On distingue à l’envers les initiales de deux sœurs.',
    clock:'Le quatrième poinçon est émoussé. Quelqu’un a tenté de rendre sa propre sortie illisible.',
    foreman:'Les flexibles vibrent avant que le bras monte. Le contremaître annonce encore la coulée, à sa façon.',
    bell:'Sur le bronze, au ras des dents, une consigne de maintenance. « Ne jamais répondre au premier appel. »',
    confessor:'Le voyant se trouve derrière une fente sans charnière. La dernière fois qu’il s’est éteint, la Régie a perdu un étage.',
    grinder:'Les dents du disque sont numérotées à la main. Chaque arrêt de chaîne a laissé une marque de lime différente.',
    choir:'Le registre compte six voix. En isolant les respirations, Ilan n’en trouve qu’une.',
    gatekeeper:'La paupière est un verrou. Les plaques du torse gardent la trace de doigts qui ont essayé de le fermer de l’intérieur.',
    archdeacon:'Le réseau disparaît dans la nuque. Chaque câble tressé contient un fil de la première ligne téléphonique du site.',
    rifle:'Les cinq fenêtres du boîtier partagent un même volet solidaire du chargeur. On peut le lire même dans le noir.',
    smg:'Le flanc de la culasse est strié à la lime. Les opérateurs identifiaient l’arme au toucher pendant les coupures.',
    shotgun:'Quatre cartouches témoins maintenues au flanc gauche. La pompe coulisse sur le tube inférieur.',
    nailgun:'Une attache par pieu sur la face du tambour. Le premier modèle servait à fixer les grilles aux passerelles.',
    saw:'Le carter en laiton intercepte les éclats au retour de la lame. La bande de contrôle rougit à mesure que le moteur chauffe.',
    capsule:'Quatre chambres autour d’un axe décentré. Le témoin vert signale que le piège est armé.',
    echo:'Les deux résonateurs sont vissés sur le même rail. Entre les anneaux de visée, le trait le plus fin donne l’axe du second tir.',
    chainlance:'Le treuil de Vesper porte encore les anneaux du monte-charge. Une chaîne neuve briserait les dents du mécanisme.',
    exorcist:'Les ampoules latérales viennent du poste de décontamination. Les bouchons portent une seconde série de sertissages.'
  };
  const counter=n=>String(n).padStart(2,'0');
  // Seuls les maillages GPU sont partagés. Ni les témoins, ni les matrices
  // mobiles, ni les réserves de la partie suspendue ne sont utilisés en écriture.
  function specimenWeapon(game,id){
    const sample=Object.create(NT.WeaponSystem.prototype);
    const original=game.weapons.visuals[id],materials=new Map();
    const duplicate=material=>{
      if(!materials.has(material))materials.set(material,material.clone());
      return materials.get(material);
    };
    const groups=original.groups.map(group=>({
      name:group.name,transform:new E.Transform(),world:M.mat4(),
      draws:group.draws.filter(p=>p.tag!=='handL'&&p.tag!=='handR').map(p=>({
        ...p,world:M.mat4(),material:duplicate(p.material)
      }))
    }));
    const visual={...original,groups};
    const palette=Object.fromEntries(Object.entries(game.weapons.materials).map(([k,v])=>[k,duplicate(v)]));
    Object.assign(sample,{
      inspection:true,game:{settings:game.settings},player:{modifiers:{magazineMul:1}},materials:palette,
      visuals:{[id]:visual},currentId:id,states:{},metaReserveMul:1,rootMatrix:M.mat4(),
      reloading:false,reloadTimer:0,reloadDuration:1,cooldown:0,muzzleFlash:0,
      _buildViewRoot(){M.mat4Identity(this.rootMatrix);}
    });
    sample.ensureWeapon(id);
    return sample;
  }
  // Une planche est une pose à une date donnée, jamais une seconde simulation.
  // Le temps peut reculer au doigt sans conserver le résultat de la pose précédente.
  const attacks={
    sutured:'Griffe',hookbearer:'Crochet',cherub:'Trait',confessor:'Sentence',
    twin:'Entaille',bell:'Tocsin',choir:'Chant',grinder:'Charge',flayed:'Bond',
    gatekeeper:'Frappe',archdeacon:'Invocation'
  };
  function poseActor(actor,t){
    const type=actor.type, wind=2.79, recoil=4.12;
    const step=smoothstep(.04,.44,t)*(1-smoothstep(1.13,1.76,t));
    actor.age=1.2+t;
    actor.velocity.z=actor.speed*.82*step;
    actor.attackPulse=smoothstep(wind-.38,wind,t)*(1-smoothstep(wind,wind+.48,t));
    actor.state='seek';actor.stateTimer=0;actor.abilityTimer=2;
    const q=actor.reaction;
    q.age=t>=recoil?t-recoil:1;q.head=true;q.forward=-.74;q.side=.63;q.power=actor.boss?.53:1.04;
    let label=t<.07?'Repos':t<1.53?(actor.config.flying?'Vol':'Marche'):
      t<wind-.32?'Préparation':t<3.41?attacks[type]:'Repli';
    if(actor.quarter){
      const press=type==='foreman',count=press?2:3;
      const elapsed=t-1.11;
      const span=press?1.32:.88;
      const index=Math.max(0,Math.floor(elapsed/span));
      const progress=elapsed/span-index;
      actor.beat=Math.min(index,count);actor.exposureTimer=0;
      actor.attackPulse=elapsed>=span&&index<=count?1-smoothstep(0,.35,elapsed-index*span):0;
      if(elapsed>=0&&index<count){
        actor.velocity.z=0;
        actor.state=press?'pressWindup':'punchWindup';
        actor.pressSide=press?(index?-1:1):0;
        actor.windupDuration=press?(index?1.18:1.55):1.13;
        actor.stateTimer=actor.windupDuration*(1-progress);
        label=press?(index?'Presse G':'Presse D'):'Poinçon '+(index+1);
      }else if(elapsed>=span*count&&t<4.96){
        actor.state='exposed';actor.exposureTimer=4.96-t;label='Ouverture';
      }
    }else if(type==='grinder'||type==='flayed'){
      const jump=type==='flayed';
      if(t>=1.72&&t<wind){
        actor.state=jump?'lungeWindup':'windup';
        actor.stateTimer=(jump?.48:.85)*(1-smoothstep(1.72,wind,t));
      }else if(t>=wind&&t<3.41){
        actor.state=jump?'lunge':'charge';actor.velocity.z=actor.speed;
      }
    }else if(type==='gatekeeper'&&t>=1.58&&t<wind){
      actor.state='slamWindup';actor.stateTimer=.9*(1-smoothstep(1.58,wind,t));
      label=t<2.58?'Armement':'Frappe';
    }else if(type==='archdeacon'){
      actor.abilityTimer=.95*(1-smoothstep(1.56,wind,t)*(1-smoothstep(wind,3.55,t)));
      actor.attackPulse*=.37;
    }
    return q.age<.42&&!actor.game.settings.reducedMotion?'Impact':t>=5?'Repos':label;
  }
  function poseWeapon(w,t){
    const saw=w.currentId==='saw',action=clamp((t-.41)/.91,0,1);
    const reload=clamp((t-1.36)/2.19,0,1);
    w.heat=smoothstep(0,.75,action)*(1-smoothstep(.94,2.1,t));
    w.axis=t>.41&&t<1.56;
    w.trap=w.axis?{delay:0}:null;
    w.sawAngle=action*4*PI;
    w.muzzleFlash=saw?0:smoothstep(.34,.44,t)*(1-smoothstep(.44,.67,t));
    w.reloading=reload>0&&reload<1;
    w.reloadTimer=1-reload;
    w.cooldown=t<.41?0:(1-action)/w.current().fireRate;
    w.state().mag=w.magazineSize(w.currentId)-(t>.41&&reload<.73?1:0);
    return t<.34?'Repos':t<1.36?(saw?'Découpe':t<.67?'Tir':'Recul'):
      reload<.42?'Extraction':reload<.56?'Retrait':reload<.96?'Insertion':'Repos';
  }
  class Showcase {
    constructor(ui){
      this.ui=ui;
      this.screen=ui.$('inspection-screen');
      this.stage=ui.$('study-stage');
      this.active=false;
      this.camera=new E.Camera();
      this.focus=new Vec3();
      this.lights=Array.from({length:4},()=>new Vec3());
      this.pointers=new Map();
      this.motion=ui.$('study-motion');
      this.phase=ui.$('study-phase');
      this.cycle=ui.$('study-cycle');
      this.track=ui.$('study-track');
      this.cycle.addEventListener('input',()=>{
        if(!this.active)return;
        if(this.moving)this.action('animate');
        this.time=this.duration*this.cycle.valueAsNumber/Number(this.cycle.max);
        this.refresh();
      });
      this.lamp=this.screen.querySelector('[data-study=light]');
      ui.codexScreen.addEventListener('click',event=>{
        const trigger=event.target.closest('[data-inspect]');
        if(trigger)this.open(trigger);
      });
      this.screen.addEventListener('click',event=>{
        const control=event.target.closest('[data-study]');
        if(control)this.action(control.dataset.study);
      });
      this.screen.addEventListener('keydown',event=>{
        if(event.ctrlKey||event.metaKey||event.altKey||event.target===this.cycle)return;
        const key=event.key;
        const action={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',
          Home:'reset','+':'near','=':'near','-':'away'}[key];
        if(action){event.preventDefault();this.action(action);}
      });
      this.stage.addEventListener('wheel',e=>{
        if(e.ctrlKey||e.metaKey||this.track.contains(e.target))return;
        e.preventDefault();this.zoomBy(Math.sign(-e.deltaY)*.132);
      },{passive:false});
      this.stage.addEventListener('pointerdown',e=>{
        if(this.track.contains(e.target)){
          if(e.target===this.cycle&&this.moving)this.action('animate');
          return;
        }
        if(e.button!==0||this.pointers.size>=2)return;
        this.stage.setPointerCapture(e.pointerId);
        this.pointers.set(e.pointerId,[e.clientX,e.clientY]);
      });
      this.stage.addEventListener('pointermove',e=>{
        const last=this.pointers.get(e.pointerId);
        if(!last)return;
        const dx=e.clientX-last[0],dy=e.clientY-last[1];
        if(this.pointers.size===2){
          const other=[...this.pointers.values()].find(p=>p!==last);
          const before=Math.hypot(last[0]-other[0],last[1]-other[1]);
          const now=Math.hypot(e.clientX-other[0],e.clientY-other[1]);
          if(before>8&&now>8)this.zoomBy(Math.log(now/before));
        }else this.rotate(dx*.011,dy*.007);
        last[0]=e.clientX;last[1]=e.clientY;
      });
      for(const type of ['pointerup','pointercancel','lostpointercapture'])
        this.stage.addEventListener(type,e=>this.pointers.delete(e.pointerId));
      window.addEventListener('blur',()=>this.pointers.clear());
      this.observer=new ResizeObserver(()=>{
        this.bounds=null;
        if(this.active)this.ui.game.lastRender=-Infinity;
      });
      this.observer.observe(this.stage);
    }
    button(id,name){
      return '<button class="secondary-button inspect-button" aria-label="Examiner en 3D · '+name+
        '" aria-haspopup="dialog" aria-controls="inspection-screen" data-inspect="'+id+'">Examiner en 3D<span aria-hidden="true">⌖</span></button>';
    }
    open(trigger){
      const ui=this.ui,g=ui.game,id=trigger.dataset.inspect;
      if(ui.activeModal!==ui.codexScreen||g.graphicsUnavailable||g.state==='playing')return;
      const actor=Object.hasOwn(actors,id)?actors[id]:null;
      const kills=actor?g.save.data.codex?.enemyKills?.[id]||0:0;
      if(actor ? !actor.boss&&!kills : !Object.hasOwn(D.WEAPONS,id))return;
      const data=actor||D.WEAPONS[id];
      this.actor=actor?new NT.Entities.Enemy({
        renderer:g.renderer,camera:this.camera,wave:1,difficulty:D.DIFFICULTIES.unstable,settings:g.settings
      },id,new Vec3(),{exhibit:true,instant:true}):null;
      this.weapon=actor?null:specimenWeapon(g,id);
      if(this.actor)this.actor.hero=true;
      this.id=id;
      this.trigger=trigger;
      const list=Object.keys(actor?actors:D.WEAPONS);
      ui.$('study-series').textContent=actor?'Bestiaire  /  Étude':'Arsenal  /  Étude';
      ui.$('study-index').textContent=counter(list.indexOf(id)+1)+' / '+counter(list.length);
      const title=ui.$('study-title');
      title.textContent=data.name;
      title.dataset.fit=id==='exorcist'?'longest':id==='capsule'||id==='shotgun'?'long':'normal';
      this.screen.querySelector('.study-dossier').scrollTop=0;
      ui.$('study-kind').textContent=actor?data.role:data.subtitle;
      ui.$('study-note').textContent=observations[id];
      ui.$('study-record').textContent=actor?(kills?kills+' élimination'+(kills>1?'s':'')+' consignée'+(kills>1?'s':''):'Aucune élimination consignée'):
        data.magazine+' en charge  ·  '+data.reserve+' en réserve';
      this.motion.textContent=actor?'Mouvement':'Mécanisme';
      this.angled=this.moving=false;
      this.motion.setAttribute('aria-pressed','false');
      this.lamp.setAttribute('aria-pressed','false');
      this.scroll=ui.codexScreen.querySelector('.codex-shell').scrollTop;
      this.active=true;
      this.bounds=null;
      ui.activeModal=this.screen;
      this.screen.classList.remove('hidden');
      this.screen.setAttribute('aria-hidden','false');
      document.body.classList.add('viewing-specimen');
      ui.$('study-back').focus({preventScroll:true});
      ui.codexScreen.setAttribute('aria-hidden','true');
      ui.codexScreen.classList.add('hidden');
      this.time=0;
      this.duration=actor?5.4:3.8;
      this.cycle.value='0';
      this.action('reset');
      g.audio.ui('select');
    }
    close(restore=true){
      if(!this.active)return;
      const ui=this.ui;
      this.active=false;
      this.pointers.clear();
      this.actor=this.weapon=null;
      document.body.classList.remove('viewing-specimen');
      this.screen.classList.add('hidden');
      if(restore){
        ui.codexScreen.classList.remove('hidden');
        ui.activeModal=ui.codexScreen;
        ui.codexScreen.setAttribute('aria-hidden','false');
        ui.codexScreen.querySelector('.codex-shell').scrollTop=this.scroll;
        const target=this.trigger.isConnected?this.trigger:ui.codexScreen.querySelector('.close-button');
        target.focus({preventScroll:true});
        if(document.activeElement!==target)requestAnimationFrame(()=>{
          if(ui.activeModal===ui.codexScreen&&document.activeElement===document.body)target.focus({preventScroll:true});
        });
        ui.game.audio.ui('select');
      }else{
        ui.activeModal=null;
        ui.codexScreen.classList.add('hidden');
      }
      this.screen.setAttribute('aria-hidden','true');
      ui.game.lastRender=-Infinity;
    }
    get animating(){return this.active&&(this.moving||this.pointers.size>0);}
    update(dt){if(this.moving)this.time=(this.time+dt)%this.duration;}
    readout(label){
      const ratio=this.time/this.duration, tick=Math.round(ratio*Number(this.cycle.max));
      if(this.phase.textContent!==label)this.phase.textContent=label;
      if(this.cycle.valueAsNumber!==tick)this.cycle.valueAsNumber=tick;
      const value=label+' · '+Math.round(ratio*100)+' %';
      if(this.cycle.getAttribute('aria-valuetext')!==value)this.cycle.setAttribute('aria-valuetext',value);
    }
    action(key){
      if(!this.active)return;
      switch(key){
        case 'back':return this.close();
        case 'left':return this.rotate(-PI/8,0);
        case 'right':return this.rotate(PI/8,0);
        case 'up':return this.rotate(0,-.116);
        case 'down':return this.rotate(0,.116);
        case 'away':return this.zoomBy(-.222);
        case 'near':return this.zoomBy(.222);
        case 'animate':
          this.moving=!this.moving;this.motion.setAttribute('aria-pressed',String(this.moving));break;
        case 'light':
          this.angled=!this.angled;this.lamp.setAttribute('aria-pressed',String(this.angled));break;
        case 'reset':
          this.angle=this.actor?.type==='hookbearer'?-.06:this.actor?.type==='choir'?0:this.actor?-.18:-1.295;
          this.tilt=this.actor?-.057:-.167;this.zoom=1;break;
      }
      this.refresh();
    }
    rotate(dx,dy){
      this.angle=(this.angle+dx)%(PI*2);
      this.tilt=clamp(this.tilt+dy,-1.15,.935);
      this.refresh();
    }
    zoomBy(factor){
      this.zoom=clamp(this.zoom*Math.exp(factor),.79,this.actor?3.61:2.48);
      this.refresh();
    }
    refresh(){
      this.ui.game.lastRender=-Infinity;
      this.ui.$('study-angle').textContent=(360+Math.round(this.angle*180/PI))%360+'°   /   ×'+this.zoom.toFixed(2).replace('.',',');
    }
    render(){
      const g=this.ui.game,r=g.renderer,gl=r.gl,c=this.camera,actor=this.actor,t=this.time;
      const rect=this.bounds??=this.stage.getBoundingClientRect();
      if(rect.width<=0||rect.height<=0)return;
      const aspect=rect.width/rect.height;
      const weapon=this.weapon;
      const [y,d,w]=actor?framing[this.id]:[0,1.56,Math.max(1.33,-weapon.visuals[this.id].muzzle.z+.55)];
      const target=this.focus;
      const offset=actor?0:(weapon.visuals[this.id].muzzle.z+.25)*.5;
      const aim=actor&&this.id!=='choir'?actor.headParts[0].basePosition.y*(actor.boss?1.06:1):y;
      const focus=smoothstep(1.12,2.52,this.zoom);
      target.set(0,M.lerp(y,aim,focus),offset);
      // Zoom optique. Même en portrait et au grossissement maximal,
      // la caméra ne passe jamais dans le crâne ou dans la culasse.
      // De profil, la potence passe à l'avant de l'axe du buste.
      const support=actor&&this.id==='hookbearer'?1.09*Math.max(0,-Math.sin(this.angle)):0;
      // Les griffes du Gardien avancent vers l’objectif en s’écartant.
      // Laisser de la place avant la frappe, sans pompage à chaque pas.
      // En mouvement réduit on garde l’enveloppe maximale pendant tout le cycle.
      const fixed=g.settings.reducedMotion;
      const frame=(a,b,c,h)=>fixed?1:smoothstep(a,b,t)*(1-smoothstep(c,h,t));
      const slam=this.id==='gatekeeper'?frame(1.05,2.11,2.89,4.32):0;
      const lunge=this.id==='flayed'?frame(1.35,2.47,3.56,4.67):0;
      const press=this.id==='foreman'?frame(1.51,2.25,3.995,5.18):0;
      const punch=this.id==='clock'?frame(1.11,1.79,4.99,5.4):0;
      const feed=weapon?frame(.68,2.23,2.56,3.74):0;
      const widest=w+1.04*slam+.86*lunge+.72*press;
      const tall=d+support+2.35*slam+.38*press+1.76*punch+.23*lunge;
      const distance=actor?Math.max(tall,widest*1.75/aspect):
        Math.max(1.68+.415*feed,w*1.67/aspect);
      c.fov=360/PI*Math.atan(Math.tan(39*PI/360)/this.zoom);
      c.yaw=-this.angle;c.pitch=this.tilt;
      M.cameraBasis(c.yaw,c.pitch,c.forward,c.right,c.up);
      c.position.copy(target).addScaled(c.forward,-distance);
      // Deux tailles d'objets, avec une lumière de remplissage plus
      // large sur les boîtiers noirs et la poignée tournée vers le bas.
      r.setAtmosphere({clearColor:[.046,.042,.044,1],ambient:actor?[.132,.112,.123]:[.176,.161,.176],
        fogNear:distance+7,fogFar:distance+29,fogColor:[.04,.037,.04]});
      // La source principale et les deux contre-jours suivent le rail optique.
      const h=actor?d/3.91:.46;
      const lamp=(i,x,y,z,color,power)=>{
        const p=this.lights[i].copy(target).addScaled(c.right,x*h).addScaled(c.up,y*h).addScaled(c.forward,-z*h);
        r.setLight(i,p,color,power*(.52+.48*h*h));
      };
      lamp(0,this.angled?-3.43:-2.42,2.54,this.angled?.26:2.86,0xffddb5,actor?4.35:5.27);
      lamp(1,2.08,1.74,-2.27,0x95e3f7,4.76);
      lamp(2,-1.89,-.39,-1.8,0xff6844,1.63);
      lamp(3,1.22,-.72,2.6,0xcacddf,this.angled?.48:actor?.73:1.75);
      r.begin(c,t,null,null,true);
      if(actor){
        this.readout(poseActor(actor,t));
        // Une seule instance ne dépend pas du budget de la horde.
        r.beginActors();
        actor.draw(r,t);
        const s=r.shadow;
        s.enabled=s.size>0&&!s.failed&&g.settings.gateShadows!==false&&!g.settings.enemyContrast;
        r.projectActors(target);
      }
      const x=r.canvas.width/r.canvas.clientWidth,z=r.canvas.height/r.canvas.clientHeight;
      gl.viewport(Math.round(rect.left*x),Math.round((r.canvas.clientHeight-rect.bottom)*z),
        Math.round(rect.width*x),Math.round(rect.height*z));
      c.update(aspect);
      gl.uniformMatrix4fv(r.uniforms.uViewProj,false,c.viewProjection);
      if(actor)r.endActors();
      else {
        this.readout(poseWeapon(weapon,t));
        weapon.drawViewmodel(r,t);
      }
      gl.viewport(0,0,r.canvas.width,r.canvas.height);
      r.finish(g.settings,g.input.touchMode);
    }
  }
  NT.Showcase=Showcase;
})();
