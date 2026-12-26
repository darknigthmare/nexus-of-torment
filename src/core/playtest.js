(function () {
  'use strict';
  // Opt-in local. Aucun écouteur ou accès au jeu sur une session ordinaire.
  if (new URLSearchParams(location.search).get('playtest') !== '1') return;

  const commands = { keyboard:0, mouse:0, touch:0, gamepad:0, gamepadConnects:0, gamepadDisconnects:0 };
  const peaks = { enemies:0, projectiles:0, pickups:0 };
  const progress = [], histogram = new Map();
  const round = value => Math.round(value*100)/100;
  let previousTime=null, lastStats, previousState, step, padButtons=0, padMoving=false;
  let runs=0, deaths=0, victories=0, samples=0, elapsed=0, peak=0, droppedSteps=0;
  let over33=0, over50=0, over100=0;
  const playing = () => !document.hidden && window.nexusGame?.state==='playing';
  const listen = (name,fn) => window.addEventListener(name,fn,{passive:true,capture:true});
  listen('keydown',e=>{
    if(playing() && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) commands.keyboard++;
  });
  listen('pointerdown',e=>{
    if(!playing()) return;
    if(e.pointerType==='touch') commands.touch++;
    if(e.pointerType==='mouse') commands.mouse++;
  });
  listen('wheel',()=>{ if(playing()) commands.mouse++; });
  listen('gamepadconnected',()=>{ commands.gamepadConnects++; });
  listen('gamepaddisconnected',()=>{ commands.gamepadDisconnects++; });
  document.addEventListener('visibilitychange',()=>{ previousTime=null; });

  // Le navigateur ne fournit pas d’événements pour les boutons de manette.
  // Lire les fronts déjà filtrés par le jeu, sans interroger le périphérique.
  function padActions(pad) {
    const buttons=pad?.active ? pad.previous & ~pad.blocked : 0;
    const moving=!!(pad?.active && (pad.forward || pad.right || pad.look?.x || pad.look?.y));
    if(moving && !padMoving) commands.gamepad++;
    for(let edge=buttons & ~padButtons;edge;edge &= edge-1) commands.gamepad++;
    padButtons=buttons;
    padMoving=moving;
  }

  function record(ms) {
    if(!(ms>0)) return;
    samples++;
    elapsed+=ms;
    step.durationMs+=ms;
    step.intervals++;
    peak=Math.max(peak,ms);
    if(ms>1000/30) over33++;
    if(ms>50) over50++;
    if(ms>100) over100++;
    // Fréquences au dixième de ms, sans conserver une trace par image.
    const bucket=Math.round(ms*10)/10;
    histogram.set(bucket,(histogram.get(bucket)||0)+1);
  }

  function report() {
    const sorted=[...histogram.keys()].sort((a,b)=>a-b);
    const percentile=q=>{
      let target=Math.ceil(samples*q);
      for(const ms of sorted) if((target-=histogram.get(ms))<=0) return ms;
      return null;
    };
    return {
      version:1, manualSessionDeclared:manual.checked,
      measurement:'requestAnimationFrame en jeu visible, hors pauses et menus. Percentiles au dixième de milliseconde.',
      frames:{intervals:samples,durationMs:round(elapsed),meanFps:elapsed?round(1000*samples/elapsed):null,
        p50Ms:percentile(.5),p95Ms:percentile(.95),maxMs:samples?round(peak):null,
        over30FpsBudget:over33,over50Ms:over50,over100Ms:over100},
      peaks:{...peaks}, commands:{...commands},
      counting:'Pressions clavier, boutons et molette souris, contacts tactiles, boutons et débuts de mouvement manette. Connexions distinctes des actions.',
      runs,deaths,victories,droppedSteps,
      progress:progress.map(p=>({...p,durationMs:round(p.durationMs)}))
    };
  }

  const panel=document.createElement('section');
  panel.className='bindings-help';
  panel.setAttribute('aria-label','Carnet d’essai local');
  const summary=document.createElement('p');
  const label=document.createElement('label');
  const manual=document.createElement('input');
  manual.type='checkbox';
  manual.id='playtest-manual';
  label.append(manual,' Je confirme avoir joué cette session manuellement.');
  const download=document.createElement('button');
  download.type='button';
  download.id='playtest-export';
  download.className='secondary-button';
  download.textContent='EXPORTER LE CARNET JSON';
  download.addEventListener('click',()=>{
    const file=new Blob([JSON.stringify(report(),null,2)],{type:'application/json'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(file);
    link.download='nexus-essai-local.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  });
  panel.append(summary,label,download);

  function display(state) {
    const root=document.querySelector(state==='paused'?'#pause-screen .pause-panel':
      state==='victory'?'#victory-screen .gameover-shell':'#gameover-screen .gameover-shell');
    if(!root) return;
    root.style.maxHeight='calc(100dvh - 48px)';
    root.style.overflowY='auto';
    const {frames:f}=report();
    summary.textContent='Essai local · '+(f.durationMs/1000).toFixed(1)+' s de jeu · '+f.intervals+' intervalles. '+
      (f.intervals?'Médiane '+f.p50Ms+' ms · p95 '+f.p95Ms+' ms · maximum '+f.maxMs+' ms. ':'')+
      deaths+' défaite(s) · '+victories+' victoire(s). Export avant fermeture. Aucun envoi.';
    root.append(panel);
  }

  function sample(now) {
    const g=window.nexusGame;
    if(!g) return;
    const state=g.state;
    const changed=previousState!==state;
    if(playing()) {
      if(changed) manual.checked=false;
      if(g.stats!==lastStats || !step) {
        runs++;
        lastStats=g.stats;
        previousTime=null;
        step=null;
      }
      if(previousTime!==null) record(now-previousTime);
      if(!step || step.sector!==g.sectorId || step.wave!==g.wave || step.mode!==g.modeId) {
        step={run:runs,mode:g.modeId,difficulty:g.difficulty?.id,sector:g.sectorId,wave:g.wave,
          office:g.currentStoryMission?.id ?? null,atMs:round(elapsed),durationMs:0,intervals:0,outcome:null};
        if(progress.length>=512) { progress.shift(); droppedSteps++; }
        progress.push(step);
      }
      previousTime=now;
      padActions(g.input?.pad);
      peaks.enemies=Math.max(peaks.enemies,g.enemies.length);
      peaks.projectiles=Math.max(peaks.projectiles,g.projectiles.length);
      peaks.pickups=Math.max(peaks.pickups,g.pickups.length);
    } else {
      previousTime=null;
      // Une commande maintenue à la reprise n'est pas une nouvelle pression.
      const pad=g.input?.pad;
      padButtons=pad?.active ? pad.previous : 0;
      padMoving=!!(pad?.active && (pad.left?.x || pad.left?.y || pad.look?.x || pad.look?.y));
      if(changed && step && !step.outcome) {
        if(state==='dying' || state==='gameover') { step.outcome='death'; deaths++; }
        else if(state==='victory') { step.outcome='victory'; victories++; }
        else if(state==='menu') step.outcome='menu';
      }
      if(changed && ['paused','victory','gameover'].includes(state)) display(state);
    }
    previousState=state;
    requestAnimationFrame(sample);
  }

  window.NT.Playtest={report};
  const start=()=>requestAnimationFrame(sample);
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
