import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { resolve,join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';

export async function auditShowcase(browser,verify,url,shots,observe=()=>{},exhaustive=false){
  const evidence=[];
  await mkdir(shots,{recursive:true});
  for(const mobile of [false,true]){
    const label=mobile?'tactile':'clavier';
    const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1366,height:768},
      serviceWorkers:'block',isMobile:mobile,hasTouch:mobile,offline:url.startsWith('file:'),deviceScaleFactor:1});
    try{
      const p=await context.newPage();
      const errors=[];p.on('pageerror',err=>errors.push(err.message));
      observe(p,'codex-'+label);
      await p.goto(url,{waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>window.nexusGame?.state==='menu'&&nexusGame.renderer.reliefReady,null,{timeout:30000})
        .catch(err=>{throw Error(errors.join('\n')||err)});
      const click=async selector=>mobile?p.locator(selector).tap():p.locator(selector).click();
      const take=async name=>{
        // Après la rotation du téléphone, attendre le viewport réellement rendu
        // et les proportions de la caméra avant de conserver le plan.
        await p.waitForFunction(()=>{
          const v=nexusGame.ui.showcase,c=nexusGame.renderer.canvas;
          const rect=v.stage.getBoundingClientRect();
          return v.bounds&&Math.abs(v.bounds.width-rect.width)<.5&&Math.abs(v.bounds.height-rect.height)<.5&&
            Math.abs(c.width/c.height-c.clientWidth/c.clientHeight)<.01;
        });
        await p.screenshot({path:join(shots,'v2.0-'+name+'.png')});
      };
      const saved=()=>p.evaluate(()=>{
        const g=nexusGame,w=g.weapons;
        return JSON.stringify([localStorage.getItem(g.save.key),w.currentId,w.states,w.heat,w.sawAngle,w.cooldown,
          w.reloading,w.muzzleFlash,w.materials.charge.emissive,w.materials.bladeHeat.emissive,w.materials.resonance.emissive,g.runTime,g.state,g.wave,g.score]);
      });
      const inspect=id=>click('[data-inspect="'+id+'"]');
      const current=()=>p.evaluate(()=>{
        const view=nexusGame.ui.showcase,r=nexusGame.renderer,stage=view.stage.getBoundingClientRect();
        const content=document.querySelector('.study-dossier');
        const name=document.querySelector('#study-title').firstChild;
        const splitWords=[...name.data.matchAll(/[^\s-]+/g)].filter(m=>{
          const range=document.createRange();
          range.setStart(name,m.index);range.setEnd(name,m.index+m[0].length);
          return range.getClientRects().length>1;
        }).map(m=>m[0]);
        return {id:view.id,active:view.active,angle:view.angle,tilt:view.tilt,zoom:view.zoom,played:view.time,animated:view.moving,
          name:document.querySelector('#study-title').textContent,triangles:r.triangles,
          note:document.querySelector('#study-note').textContent.length,
          width:Math.round(stage.width),height:Math.round(stage.height),error:r.gl.getError(),focus:document.activeElement.id,
          splitWords,overflow:splitWords.length>0||[...document.querySelectorAll('#ui-root > :not(#inspection-screen)')].some(s=>s.getClientRects().length)||
            content.scrollWidth>content.clientWidth+2||view.screen.scrollWidth>window.innerWidth+1||
            view.screen.scrollHeight>window.innerHeight+1||[...view.screen.querySelectorAll('button')].some(b=>b.getBoundingClientRect().right>innerWidth+1)
        };
      });
      await click('#codex-button');
      const availability=await p.evaluate(()=>[document.querySelectorAll('.locked .inspect-button').length,
        document.querySelectorAll('#codex-content [data-inspect]').length]);
      verify('Inspection · '+label+' · quatre boss et dossiers verrouillés',availability[0]===0&&availability[1]===4,availability);
      const before=await saved();
      await inspect('gatekeeper');
      await p.waitForFunction(()=>nexusGame.ui.showcase?.active&&nexusGame.renderer.camera===nexusGame.ui.showcase.camera);
      const view=await current();
      verify('Inspection · '+label+' · Gardien 3D',view.active&&!view.overflow&&view.focus==='study-back'&&view.width>180&&view.height>148&&
        view.triangles>=47000&&view.error===0,view);
      await take(mobile?'mobile-garde':'gardien');
      if(!mobile){
        await p.keyboard.press('ArrowRight');await p.keyboard.press('=');
        await p.keyboard.press('ArrowUp');
      }else{
        const bounds=await p.locator('#study-stage').boundingBox();
        const x=bounds.x+bounds.width*.34,y=bounds.y+bounds.height*.54;
        const client=await context.newCDPSession(p);
        const point=(id,x,y)=>({id,x,y,radiusX:2,radiusY:2,force:.5});
        const finger=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
        await finger('touchStart',point(0,x,y));
        await finger('touchMove',point(0,x+68,y-14));await finger('touchEnd');
        await finger('touchStart',point(1,x,y),point(2,x+65,y));
        await finger('touchMove',point(1,x-22,y),point(2,x+91,y));await finger('touchEnd');
        await client.detach();
      }
      const moved=await current();
      verify('Inspection · '+label+' · rotation, inclinaison et zoom',moved.angle!==view.angle&&moved.tilt!==view.tilt&&moved.zoom>1,moved);
      await click('[data-study=light]');await click('#study-motion');
      await p.waitForFunction(()=>nexusGame.ui.showcase?.time>.115);
      await click('#study-motion');
      const pause=await current();
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      verify('Inspection · '+label+' · pose et lumière',!pause.animated&&pause.played===(await current()).played&&
        await p.getByText('Lumière rasante',{exact:true}).getAttribute('aria-pressed')==='true',pause);
      await click('[data-study=reset]');
      const range=p.locator('#study-cycle');
      if(!mobile){
        await range.focus();
        await p.keyboard.press('Home');
        for(let i=0;i<4;i++)await p.keyboard.press('PageUp');
        await p.keyboard.press('ArrowRight');
      }else{
        const rect=await range.boundingBox();
        await range.tap({position:{x:Math.round(rect.width*.428),y:Math.round(rect.height*.5)}});
      }
      await p.waitForFunction(()=>nexusGame.ui.showcase.actor.slamPose>.28);
      const frozen=await p.evaluate(()=>{
        const v=nexusGame.ui.showcase;
        return {position:v.cycle.valueAsNumber,phase:v.phase.textContent,state:v.actor.state,pose:v.actor.slamPose,
          tilt:v.tilt,angle:v.angle,paused:!v.moving,value:v.cycle.getAttribute('aria-valuetext')};
      });
      verify('Inspection · '+label+' · arrêt sur une frappe',frozen.paused&&frozen.state==='slamWindup'&&
        frozen.position>64&&frozen.position<91&&frozen.value.includes(frozen.phase)&&
        frozen.pose>.28&&frozen.tilt===view.tilt&&frozen.angle===view.angle,frozen);
      await take(mobile?'mobile-frappe':'frappe');
      await p.evaluate(()=>{
        const v=nexusGame.ui.showcase;
        v.cycle.value='0';v.cycle.dispatchEvent(new Event('input',{bubbles:true}));
      });
      await p.waitForFunction(()=>nexusGame.ui.showcase.actor.slamPose===0);
      if(mobile){
        await p.setViewportSize({width:844,height:390});
        const landscape=await current();verify('Inspection · tactile · paysage',landscape.width>240&&landscape.height>148&&!landscape.overflow,landscape);
        await take('paysage');await p.setViewportSize({width:390,height:844});
        await click('#study-back');
      }else await p.keyboard.press('Escape');
      await p.waitForFunction(()=>document.activeElement?.dataset.inspect==='gatekeeper',null,{timeout:3500});
      verify('Inspection · '+label+' · retour au même dossier',await p.evaluate(()=>nexusGame.ui.activeModal===nexusGame.ui.codexScreen&&
        document.activeElement?.dataset.inspect==='gatekeeper'&&!document.body.classList.contains('viewing-specimen')));
      if(exhaustive&&!mobile){
        await p.evaluate(()=>{
          const g=nexusGame;
          for(const data of Object.values(NT.Data.ENEMIES))g.save.data.codex.enemyKills[data.id]=1;
          g.ui.renderCodex('bestiary');
        });
      }
      for(const tab of ['bestiary','arsenal']){
        if(tab==='arsenal')await click('[data-tab=arsenal]');
        const all=await p.locator('#codex-content [data-inspect]').evaluateAll(list=>list.map(b=>b.dataset.inspect));
        assert.equal(all.length,tab==='arsenal'?9:exhaustive&&!mobile?13:4);
        const ids=exhaustive&&!mobile?all:tab==='arsenal'?['saw','capsule','echo']:['archdeacon'];
        for(const id of ids){
          await inspect(id);
          await p.waitForFunction(id=>nexusGame.ui.showcase?.id===id&&nexusGame.ui.showcase.active&&
            nexusGame.renderer.camera===nexusGame.ui.showcase.camera,id);
          await p.evaluate(()=>nexusGame.render());
          const stats=await current();
          assert(!stats.overflow&&stats.width>145&&stats.height>148&&stats.triangles>6000&&stats.note>35&&!stats.error,JSON.stringify(stats));
          evidence.push({label,...stats});
          if(id==='archdeacon'&&!mobile)await take('archidiacre');
          if(id==='capsule'&&mobile)await take('mobile-capsule');
          if(exhaustive&&!mobile)await take('examen-'+id);
          const animation=await p.evaluate(()=>{
            const g=nexusGame,v=g.ui.showcase;
            const prev=Math.random;
            let calls=0;
            Math.random=()=>{calls++;return .5;};
            try{
              const states=new Set(),poses=new Set();
              for(const t of [0,.48,1.66,2.43,2.79,3.54,4.2,0]){
                v.time=Math.min(t,v.duration);v.angle+=.552;v.zoom=1.3;
                g.render();
                states.add(v.phase.textContent);
                if(v.actor){
                  const a=v.actor;
                  poses.add([a.state,a.beat,a.exposureTimer,a.attackPulse,a.castPose].join('/'));
                }else poses.add([v.weapon.reloading,v.weapon.state().mag,v.weapon.muzzleFlash,v.weapon.sawAngle].join('/'));
                if(g.renderer.gl.getError())throw Error('WebGL '+v.id);
              }
              if(states.size<3||poses.size<3||v.cycle.valueAsNumber!==0||v.phase.textContent!=='Repos')
                throw Error('Décomposition incohérente '+v.id+' '+[...states]+' '+[...poses]);
            }finally{Math.random=prev;}
            return calls;
          });
          assert.equal(animation,0,'tirage de simulation durant le rendu de '+id);
          await click('#study-back');
        }
      }
      await click('[data-close=codex-screen]');
      verify('Inspection · '+label+' · arsenal et sauvegarde intacts',before===await saved()&&errors.length===0,errors);
      if(!mobile){
        await p.evaluate(()=>{const g=nexusGame;g.input.touchMode=true;g.startRun('bulwark','unstable','campaign','sanctum');g.pause();});
        await click('#pause-journal');await click('[data-tab=arsenal]');
        const freeze=()=>p.evaluate(()=>[nexusGame.time,nexusGame.runTime,nexusGame.state].join('/'));
        const checkpoint=await saved(),atRest=await freeze();
        await inspect('rifle');await click('#study-motion');
        await p.waitForFunction(()=>nexusGame.ui.showcase.time>.105);
        await p.keyboard.press('Escape');await p.keyboard.press('Escape');
        verify('Inspection · partie suspendue préservée',checkpoint===await saved()&&atRest===await freeze()&&await p.isVisible('#pause-screen'));
      }
      assert.deepEqual(errors,[]);
    }finally{await context.close();}
  }
  return evidence;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const [file,shots,...flags]=process.argv.slice(2);
  assert(file&&shots);
  const target=file.startsWith('http')?file:pathToFileURL(resolve(file)).href;
  const browser=await chromium.launch({executablePath:process.env.NEXUS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,
    args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist']});
  const checks=[];
  try{
    const models=await auditShowcase(browser,(name,pass,details)=>{
      checks.push({name,pass,details});console.log(pass?'OK':'ERR',name);
      assert(pass,name+' '+JSON.stringify(details));
    },target,shots,undefined,!flags.includes('--quick'));
    await writeFile(join(shots,'examens.json'),JSON.stringify({browser:browser.version(),checks,models},null,2));
    console.log('OK',models.length,'vues contrôlées');
  }finally{await browser.close();}
}
