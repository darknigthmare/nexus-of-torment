import path from 'node:path';

// Les entrées passent par Chrome. On avance avec un pas fixe pour que la durée
// des signaux soit la même sur GPU matériel et sur le moteur logiciel de la CI.
export async function auditWorkshop(browser,verify,url,shots,observePage,renderScale) {
  for (const mobile of [false,true]) {
    const viewport=mobile?{width:390,height:844}:{width:1440,height:940};
    const context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile,serviceWorkers:'allow'});
    try {
      const page=await context.newPage();
      const device=mobile?'tactile':'clavier';
      const check=(name,ok,details)=>verify('Atelier · '+device+' · '+name,ok,details);
      const cmd=selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
      const photo=name=>page.screenshot({path:path.join(shots,'v1.9-'+name+'.png')});
      const choose=id=>cmd('.kit-choice[data-weapon="'+id+'"]');
      const close='[data-close="codex-screen"]';
      observePage(page,'atelier-'+device);
      await page.goto(url,{waitUntil:'domcontentloaded'});
      const ready=()=>page.waitForFunction(()=>window.nexusGame?.state==='menu');
      await ready();
      if(renderScale===.7){
        await cmd('#settings-button');
        await page.locator('#render-scale').selectOption('0.7');
        await cmd('[data-close="settings-screen"]');
      }
      await cmd('#loadout-button');
      const layout=async()=>page.evaluate(()=>{
        const buttons=[...document.querySelectorAll('.kit-choice')];
        return buttons.length===6 && buttons.every(b=>{
          const r=b.getBoundingClientRect();
          return r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth+.5;
        })&&document.querySelectorAll('.kit-card').length===9 &&
        [...document.querySelectorAll('.kit-card,.codex-shell')].every(e=>e.scrollWidth<=e.clientWidth+1);
      });
      check('neuf armes sans débordement',await layout());
      if(mobile){
        await page.setViewportSize({width:320,height:568});
        await page.waitForFunction(()=>innerWidth===320);
        const overflow=await page.locator('.kit-card,.codex-shell,.kit-card h3,.modal-header h2').evaluateAll(nodes=>
          nodes.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>[e.tagName,e.className,e.scrollWidth,e.clientWidth]));
        check('choix accessibles à 320 pixels',await layout()&&!overflow.length,overflow);
        await page.setViewportSize(viewport);
      }
      for(const id of ['saw','capsule','echo'])await choose(id);
      const equipped=await page.locator('.kit-choice[aria-pressed=true]').evaluateAll(list=>list.map(el=>el.dataset.weapon));
      check('trois variantes choisies',equipped.join(',')==='saw,capsule,echo',equipped);
      await page.locator('[data-kit="saw"]').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await photo(mobile?'portrait':'arsenal');
      await cmd(close);
      // Le premier document reste sur sa révision. La navigation suivante est contrôlée.
      await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
      await page.reload({waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
      const touch=mobile?await context.newCDPSession(page):null;
      await context.setOffline(true);
      // Mesurer le réseau du worker lui-même. navigator.onLine peut rester vrai en émulation mobile.
      const boot=await page.reload({waitUntil:'domcontentloaded'});
      check('démarrage depuis le cache',boot.ok()&&boot.fromServiceWorker());
      await ready();
      check('sélection persistante',await page.locator('#loadout-total').textContent()==='3');
      if(mobile)await page.setViewportSize({width:844,height:390});
      await page.locator('#mode').selectOption('campaign');
      await page.locator('#sector').selectOption('sanctum');
      await cmd('#start-button');
      await page.waitForFunction(()=>{const g=window.nexusGame;return g.state==='input-paused'||(g.state==='playing'&&g.input.combatReady()&&!g.input.lockRequestPending);});
      if(!mobile&&await page.locator('#pointer-lock-screen').isVisible())await cmd('#pointer-lock-button');
      await page.waitForFunction(()=>{const g=window.nexusGame;return g.state==='playing'&&g.input.enabled&&g.input.combatReady()&&!g.input.lockRequestPending&&g.renderer.receiverReady;});
      // Préparer les achats de l’office 5. Les stations, le coût et les verrous
      // sont ceux du jeu. La suite utilise ses contrôles, ses munitions et sa visée.
      const preparation=await page.evaluate(()=>{
        const g=window.nexusGame;
        g._frame=()=>{};
        g.wave=5;g.player.essence=1180;g.player.invulnerable=60;
        g.enemies.length=0;g.spawnTimer=45;
        g.ui.announcementTimer=0;g.ui.subtitleTimer=0;
        const stations=g.arena.stations.filter(s=>s.type==='armory');
        const ok=['capsule','echo'].every(id=>g.arena.activateStation(stations.find(s=>s.weapon===id)));
        g.weapons.switchTo('rifle');
        return {ok,remaining:g.player.essence,slots:g.loadout,initial:[...g.player.unlockedWeapons]};
      });
      check('achats aux deux stations',preparation.ok&&preparation.remaining===0&&preparation.initial.join(',')==='rifle,saw,capsule,echo',preparation);
      const step=frames=>page.evaluate(n=>{
        const g=window.nexusGame;
        for(let i=0;i<n;i++){g.time+=1/60;g.update(1/60);g.input.endFrame();}
        g.ui.updateHUD();g.render();
      },frames);
      const fire=async down=>{
        if(!mobile)return down?page.mouse.down():page.mouse.up();
        const b=await page.locator('#touch-fire').boundingBox();
        await touch.send('Input.dispatchTouchEvent',{type:down?'touchStart':'touchEnd',
          touchPoints:down?[{x:b.x+b.width/2,y:b.y+b.height/2,id:7}]:[]});
      };
      const signals=[];
      for(const [id,key] of [['saw',2],['capsule',3],['echo',4]]){
        if(mobile)await cmd('[data-wheel="1"]');
        else await page.keyboard.press('Digit'+key);
        await page.evaluate(id=>{const g=window.nexusGame;g.camera.pitch=id==='capsule'?-.26:-.045;},id);
        await step(52);
        check('sélection '+id,await page.evaluate(id=>window.nexusGame.weapons.currentId===id,id));
        await fire(true);
        await step(id==='saw'?51:1);
        await fire(false);
        if(id==='capsule')await step(28);
        if(id==='echo'){
          await page.evaluate(()=>{window.nexusGame.player.position.x+=1.2;});
          await step(12);
        }
        const hud=await page.evaluate(()=>{
          const g=window.nexusGame,el=document.getElementById('weapon-feedback');
          const r=el.getBoundingClientRect();
          const panel=document.querySelector('.hud-bottom-right').getBoundingClientRect();
          const wallet=document.querySelector('.hud-top-right').getBoundingClientRect();
          const clear=wallet.bottom<=panel.top&&[...document.querySelectorAll('#touch-controls button')].every(b=>{
            const t=b.getBoundingClientRect();
            return !t.width||r.right<=t.left||r.left>=t.right||r.bottom<=t.top||r.top>=t.bottom;
          });
          return {text:el.textContent.trim(),clear,gl:g.renderer.gl.getError(),mag:g.weapons.state().mag,
            visible:r.width>0&&r.x>=0&&r.right<=innerWidth+.5&&r.y>=0&&r.bottom<=innerHeight+.5,
            slots:document.querySelectorAll('#weapon-slots .weapon-slot').length};
        });
        signals.push(hud);
        if(!mobile||id==='capsule')await photo(mobile?'tactile':id);
      }
      check('trois signaux de combat',signals.every((s,i)=>s.visible&&s.clear&&s.slots===6&&!s.gl&&
        s.text.startsWith(['CHALEUR','ENTRAVE','AXE'][i])&&s.mag<[36,4,8][i]),signals);
      const saved=await page.evaluate(()=>{
        const g=window.nexusGame;
        const ok=g._checkpointActiveRun(6);
        const invalid=structuredClone(g.save.data.activeRun);
        invalid.weapons.loadout[3]='saw';
        g.pause();
        return ok&&!g._validateActiveRun(invalid);
      });
      check('rejet d’un équipement incohérent',saved);
      const response=await page.reload({waitUntil:'domcontentloaded'});
      check('page de reprise fournie par le cache',response.ok()&&response.fromServiceWorker());
      await ready();
      await cmd('#loadout-button');
      await choose('shotgun');
      await cmd(close);
      await cmd('#continue-button');
      await page.waitForFunction(()=>window.nexusGame.intermissionActive);
      const [worker]=context.serviceWorkers();
      const cut=await worker.evaluate(async()=>{
        try {await fetch('./version.json?atelier-probe',{cache:'no-store',signal:AbortSignal.timeout(7000)});return false;}
        catch(e){return e.name==='TypeError';}
      });
      check('réseau coupé dans le service worker',cut);
      const resumed=await page.evaluate(()=>{
        const g=window.nexusGame;
        return {controlled:!!navigator.serviceWorker.controller,slots:g.loadout,next:g.settings.workshop.saw,
          current:g.weapons.currentId,mags:['saw','capsule','echo'].map(id=>g.weapons.states[id]?.mag),
          fields:!!(g.weapons.axis||g.weapons.trap||g.weapons.heat),wave:g.wave};
      });
      check('équipement restauré hors ligne',cut&&resumed.controlled&&!resumed.next&&resumed.wave===5&&!resumed.fields&&
        resumed.slots.join(',')===preparation.slots.join(',')&&resumed.current==='echo'&&
        resumed.mags.every((mag,i)=>mag===signals[i].mag),resumed);
    } finally {await context.close();}
  }
}
