import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
// Seule l'API Gamepad est remplacée. Le focus initial est placé sur la fiche,
// puis tous les gestes de l'examen passent par le lecteur de manette du jeu.
const browser=await chromium.launch({executablePath:process.env.NEXUS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist']});
const context=await browser.newContext({offline:true,viewport:{width:1366,height:768}});
const url=pathToFileURL(resolve(process.argv[2])).href;
const records=[];
try{
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      const pad = window.testPad = {
        index:0, connected:true, mapping:'standard', axes:[0,0,0,0],
        buttons:Array.from({ length:16 }, () => ({ pressed:false }))
      };
      navigator.getGamepads = () => {
        // Une impulsion de menu occupe exactement une lecture de la manette.
        // Un aller-retour Playwright lent ne doit pas simuler un bouton maintenu.
        if (pad.pulse !== undefined) {
          pad.buttons.forEach((button,i) => button.pressed = i === pad.pulse);
          if (pad.pulse === -1) delete pad.pulse;
          else pad.pulse = -1;
        }
        return [pad];
      };
    });
    await page.goto(url, { waitUntil:'domcontentloaded' });
    await page.waitForFunction(() => window.nexusGame?.input.pad?.armed);

    async function press(index) {
      await page.evaluate(index => {
        window.testPad.axes = [0,0,0,0];
        window.testPad.pulse = index;
      }, index);
      await page.waitForFunction(() => window.testPad.pulse === undefined &&
        window.nexusGame.input.pad.previous === 0);
    }
    const saved=()=>page.evaluate(()=>{
      const g=nexusGame;
      return JSON.stringify([localStorage.getItem(g.save.key),g.weapons.currentId,g.weapons.states,g.camera.position,g.camera.yaw,g.camera.pitch]);
    });
    const check=async(step,test)=>{
      const state=await page.evaluate(()=>{
        const g=nexusGame,v=g.ui.showcase;
        return {active:v.active,focus:document.activeElement?.id,card:document.activeElement?.dataset?.inspect,modal:g.ui.activeModal?.id,angle:v.angle,tilt:v.tilt,zoom:v.zoom,cycle:v.cycle.valueAsNumber,moving:v.moving,light:v.angled,pad:g.input.pad.active,error:g.renderer.gl.getError()};
      });
      console.log(step,state.focus,state.card||'',state.angle,state.zoom,state.cycle,state.light);
      assert(test(state)&&!state.error,step+' '+JSON.stringify(state));
      records.push({step,...state});
      return state;
    };
    await page.locator('#codex-button').click();
    for(const id of ['gatekeeper','capsule']){
      if(id==='capsule')await page.locator('[data-tab=arsenal]').click();
      await page.locator('[data-inspect="'+id+'"]').focus();
      const before=await saved();
      await page.waitForFunction(()=>nexusGame.input.pad.armed);
      await press(0);
      const start=await check('Entrée '+id,s=>s.active&&s.pad&&s.focus==='study-back'&&s.zoom===1);
      await page.evaluate(()=>window.testPad.axes=[0,0,.92,-.82]);
      await page.waitForFunction(a=>nexusGame.ui.showcase.angle>a+.09,start.angle);
      await press(5);await check('Stick et RB',s=>s.angle>start.angle&&s.tilt<start.tilt&&s.zoom>1.2);
      await press(4);await check('LB',s=>Math.abs(s.zoom-1)<.01);
      await press(13);await press(15);await check('Croix',s=>s.focus==='study-cycle'&&s.cycle===3);
      await press(13);await press(0);await check('Animation',s=>s.moving);
      await press(13);await press(0);await check('Éclairage',s=>s.light);
      await press(1);await check('Retour B',s=>!s.active&&s.card===id&&s.modal==='codex-screen');
      assert.equal(await saved(),before);
    }
    await press(1);await check('Fermer B',s=>!s.active&&!s.modal);
    assert.deepEqual(errors,[]);
    await writeFile('.qa/pad-study.json',JSON.stringify({chrome:browser.version(),records,errors},null,2));
}finally{await browser.close()}
