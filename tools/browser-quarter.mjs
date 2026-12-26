import path from 'node:path';

export async function auditQuarter(browser,verify,url,shots,observePage,renderScale=null) {
  for (const mobile of [false,true]) {
    const viewport=mobile?{width:844,height:390}:{width:1280,height:720};
    const context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile,serviceWorkers:'allow'});
    try {
      const page=await context.newPage();
      const platform=mobile?'tactile':'clavier';
      const check=(name,ok,details)=>verify('Quart fantôme · '+platform+' · '+name,ok,details);
      observePage(page,'quarter-'+platform);
      const cmd=async selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
      await page.goto(mobile?url:new URL('?playtest=1',url).href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.nexusGame?.state==='menu');
      if(renderScale===.7){
        await cmd('#settings-button');
        await page.locator('#render-scale').selectOption('0.7');
        await cmd('[data-close="settings-screen"]');
        check('profil Performance actif',await page.evaluate(()=>window.nexusGame.renderer.renderScale===.7));
      }
      await page.locator('#mode').selectOption('quarter');
      check('chargement du secteur imposé',await page.locator('#sector').isDisabled()&&await page.locator('#sector').inputValue()==='chapel'&&await page.locator('#sector-plate svg').count()===1);
      await page.locator('#mode').selectOption('campaign');
      check('retour au sélecteur historique',await page.locator('#sector option').count()===3&&await page.locator('#sector').isEnabled());
      await page.locator('#mode').selectOption('quarter');
      await page.locator('#difficulty').selectOption('containment');
      // Le clic lance une demande de verrouillage asynchrone. Ne pas envoyer
      // d’entrée dans l’intervalle entre l’ouverture du HUD et sa résolution.
      const controlsReady=async()=>{
        await page.waitForFunction(()=>{
          const g=window.nexusGame;
          return g.state==='input-paused'||(g.state==='playing'&&g.input.combatReady()&&!g.input.lockRequestPending);
        });
        if(!mobile&&await page.locator('#pointer-lock-screen').isVisible())await cmd('#pointer-lock-button');
        await page.waitForFunction(touch=>{
          const g=window.nexusGame;
          return g.state==='playing'&&g.input.enabled&&g.input.combatReady()&&!g.input.lockRequestPending&&
            (touch?g.input.touchMode:(g.input.pointerLocked&&document.pointerLockElement===g.input.canvas));
        },mobile);
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      };
      await cmd('#start-button');
      await controlsReady();
      const act=async()=>mobile?cmd('[data-key="KeyE"]'):page.keyboard.press('e',{delay:80});
      const position=async (target,index=0)=>page.evaluate(({target,index})=>{
        const g=window.nexusGame;
        const pos=target==='archive'?g.storyArchives[index].position:g.waveObjective.position;
        g.player.position.copy(pos);g.player.velocity.set(0,0,0);g.player.hitVelocity.set(0,0,0);
        return g.interactionPrompt()?.title;
      },{target,index});
      for (const wave of [1,4,7,10]) {
        if(wave>1)await page.evaluate(n=>{
          const g=window.nexusGame;
          g.wave=n-1;g.enemies.length=0;g.startNextWave();
          g.player.invulnerable=60;
        },wave);
        for(let i=0;i<2;i++){
          const prompt=await position('archive',i);
          await page.waitForFunction(j=>{
            const g=window.nexusGame;
            return g.state==='playing'&&g._interactionTarget()?.id===g.storyArchives[j].id&&g.input.combatReady();
          },i);
          check('Q'+wave+' · pièce '+(i+1),prompt?.startsWith('RECUEILLIR'),prompt);
          await act();
          await page.waitForFunction(j=>{
            const g=window.nexusGame, a=g.storyArchives[j];
            return a.collected&&g.save.data.quarter.archives[a.id];
          },i).catch(async error=>{
            const status=await page.evaluate(()=>{
              const g=window.nexusGame;
              return {state:g.state,locked:g.input.pointerLocked,focus:document.activeElement?.id,
                target:g._interactionTarget()?.id,archives:g.storyArchives.map(a=>[a.id,a.collected]),stored:g.save.data.quarter.archives};
            });
            throw new Error('Collecte Q'+wave+' '+platform+' '+JSON.stringify(status),{cause:error});
          });
        }
      }
      const after=await page.evaluate(()=>{
        const g=window.nexusGame;
        g.wave=7;g.enemies.length=0;g._beginIntermission(18);
        return {key:g.save.data.activeRun?.sectorId,wave:g.save.data.activeRun?.nextWave,count:Object.values(g.save.data.quarter.archives).filter(Boolean).length};
      });
      check('huit pièces et reprise Q08',after.key==='gallery'&&after.wave===8&&after.count===8,after);
      await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
      await page.reload({waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
      await context.setOffline(true);
      await page.reload({waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.nexusGame?.state==='menu');
      await cmd('#continue-button');
      await controlsReady();
      const restored=await page.evaluate(()=>{
        const g=window.nexusGame;
        const ok=g._startWaveFromIntermission();
        g.player.invulnerable=90;
        return {ok,wave:g.wave,id:g.sectorId,archives:g.storyArchives.every(a=>a.collected),controller:!!navigator.serviceWorker.controller};
      });
      check('rechargement et reprise hors ligne',restored.ok&&restored.wave===8&&restored.id==='gallery'&&restored.archives&&restored.controller,restored);
      await controlsReady();
      const cdp=mobile?await context.newCDPSession(page):null;
      for(let i=0;i<2;i++){
        await position('clock');
        await page.evaluate(()=>window.nexusGame.audio.setVolume(0));
        if(mobile){
          const box=await page.locator('[data-key="KeyE"]').boundingBox();
          await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2,id:3,force:1,radiusX:4,radiusY:4}]});
        }else await page.keyboard.down('e');
        await page.waitForFunction(j=>window.nexusGame.waveObjective.index>j,i,{timeout:90000});
        if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        else await page.keyboard.up('e');
      }
      check('contretemps sans audio par maintien',await page.evaluate(()=>window.nexusGame.waveObjective.phase==='cleanup'));
      for(const wave of [6,12]){
        const view=await page.evaluate(n=>{
          const g=window.nexusGame;
          g.wave=n-1;g.enemies.length=0;g.startNextWave();
          g.spawnTimer=0;g._updateWaveDirector(.02);
          const boss=g.enemies.find(e=>e.alive&&e.boss);
          boss.spawnTimer=0;g.player.invulnerable=90;
          const p=g.player.position;
          boss.position.set(p.x,p.y,p.z-9);
          g.camera.yaw=0;g.camera.pitch=.065;g.ui.announce('','','',.01);
          return {id:g.sectorId,type:boss.type,gl:g.renderer.gl.getError(),field:g.audio.field?.length};
        },wave);
        check('boss Q'+wave,view.type===(wave===6?'foreman':'clock')&&!view.gl&&view.field===2,view);
        await page.waitForFunction(()=>!document.getElementById('boss-wrap').classList.contains('hidden'));
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        if(mobile)check('barre de vie dégagée Q'+wave,await page.evaluate(()=>{
          const boss=document.querySelector('#boss-wrap').getBoundingClientRect();
          return [...document.querySelectorAll('.touch-button')].every(b=>{
            const r=b.getBoundingClientRect();
            return !r.width||r.right<=boss.left||r.left>=boss.right||r.bottom<=boss.top||r.top>=boss.bottom;
          });
        }));
        await page.screenshot({path:path.join(shots,'v1.6-'+platform+'-'+view.type+'.png')});
      }
      const result=await page.evaluate(()=>{
        const g=window.nexusGame;
        const boss=g.enemies.find(e=>e.boss);
        boss.takeDamage(1e8,{zone:'head',headMultiplier:1,source:'qa-assisted'});
        g.player.position.copy(g.extractionZone.position);g._updateExtraction(5);
        return {state:g.state,closed:g.save.data.quarter.closed,gl:g.renderer.gl.getError(),save:g.save.data.activeRun};
      });
      check('victoire assistée et extraction',result.state==='victory'&&result.closed&&!result.gl&&!result.save,result);
      if(!mobile){
        await page.waitForSelector('#playtest-export');
        const session=await page.evaluate(()=>window.NT.Playtest.report());
        check('carnet local, jeu visible et victoire sans déclaration manuelle',
          session.frames.intervals>0 && session.commands.keyboard>0 && session.victories===1 && !session.manualSessionDeclared,session.frames);
        const [download]=await Promise.all([page.waitForEvent('download'),cmd('#playtest-export')]);
        const stream=await download.createReadStream();
        let data='';for await(const chunk of stream)data+=chunk.toString();
        check('export JSON local',JSON.parse(data).victories===1);
      }else check('carnet désactivé par défaut',await page.evaluate(()=>!window.NT.Playtest));
      await cmd('#victory-journal');
      await page.waitForSelector('#codex-content svg');
      const journal=await page.evaluate(()=>({plates:document.querySelectorAll('#codex-content svg').length,text:document.querySelector('#codex-content').textContent.includes('Solde de tout compte'),width:document.documentElement.scrollWidth}));
      check('journal et gravures hors ligne',journal.plates===13&&journal.text&&journal.width<=viewport.width+1,journal);
      if(!mobile)await page.screenshot({path:path.join(shots,'v1.6-journal.png')});
      await context.setOffline(false);
    }finally{await context.close();}
  }
}
