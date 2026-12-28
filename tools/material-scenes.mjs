import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const [portable, target, ...filter] = process.argv.slice(2);
assert.ok(portable && target,'node tools/material-scenes.mjs portable.html .qa/repertoire [scene...]');
const out=resolve(target);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({
  executablePath:process.env.NEXUS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist']
});
const scenes=[
  ['01-fer','sanctum','rifle',[1.7,12.65,-.13,-.39],[['grinder',-1,4],['sutured',4,4.6]]],
  ['02-nef','nave','echo',[-1.95,-10,.155,-.15],[['grinder',1.8,-17],['sutured',-3.95,-15],['confessor',-.5,-20]]],
  ['03-grilles','ossuary','shotgun',[-4.5,-9.6,.24,-.275],[['flayed',-5.3,-15.9],['bell',-1.6,-17.1]]],
  ['04-ecorche','sanctum','saw',[0,13,0,-.17],[['flayed',-.69,10.96],['grinder',2.45,7],['sutured',-3,6.4]]],
  ['05-portrait','nave','capsule',[0,12,0,.045],[['sutured',-.49,8.35],['flayed',.7,6.55]],true],
  ['06-suture','ossuary','rifle',[-4.2,20,.14,-.28],[['sutured',-4.64,18.48],['grinder',-1.1,14.4]]]
];
const report={chrome:browser.version(),offline:true,frames:[]};
try{
  for(const [name,sector,weapon,pose,actors,touch=false] of scenes){
    if(filter.length&&!filter.includes(name)) continue;
    const viewport=touch?{width:390,height:844}:{width:1440,height:810};
    const page=await browser.newPage({offline:true,viewport,isMobile:touch,hasTouch:touch,deviceScaleFactor:1});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.addInitScript(()=>{
      window.resetSeed=()=>{let seed=20261227;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)};
      resetSeed();
    });
    await page.goto(pathToFileURL(resolve(portable)).href);
    await page.waitForFunction(()=>window.nexusGame?.state==='menu');
    await page.locator('#mode').selectOption('campaign');
    await page.locator('#sector').selectOption(sector);
    await page.locator('#difficulty').selectOption('unstable');
    await page.evaluate(weapon=>{
      const g=window.nexusGame;
      g._frame=()=>{};
      Object.assign(g.settings,{volume:0,adaptiveResolution:false,renderScale:1,workshop:{saw:weapon==='saw',capsule:weapon==='capsule',echo:weapon==='echo'}});
      g.applySettings();
      resetSeed();
      g.time=2.2;
    },weapon);
    if(touch)await page.locator('#start-button').tap();
    else await page.locator('#start-button').click();
    await page.waitForFunction(()=>{const g=window.nexusGame,r=g.renderer;return g.state==='playing'&&g.input.combatReady()&&r.ironReady&&r.receiverReady&&r.membraneReady!==false&&r.ivoryReady!==false&&r.reliefReady!==false});
    await page.evaluate(({pose,weapon,actors})=>{
      const g=window.nexusGame,w=g.weapons,[x,z,yaw,pitch]=pose;
      resetSeed();
      g.time=2.2;g.wave=5;g.enemies.length=0;
      g.player.position.set(x,0,z);
      g.camera.position.set(x,g.player.eyeHeight,z);
      g.camera.yaw=yaw;g.camera.pitch=pitch;g.camera.update(innerWidth/innerHeight);
      g.player.unlockedWeapons.add(weapon);
      if(!w.switchTo(weapon,true))throw Error('Arme indisponible '+weapon);
      w.switchTimer=w.cooldown=w.weaponKick=w.weaponKickSide=0;
      for(const [id,ex,ez] of actors){
        const e=g.spawnEnemy(id,new NT.Math.Vec3(ex,0,ez),{instant:true});
        e.yaw=Math.atan2(x-ex,z-ez);e.age=1.2;
      }
      g.rings.length=0;g.particles.clear();
      g.arena.update(2.2,g.time);
      g.ui.announcementTimer=0;g.ui.subtitleTimer=0;g.ui.update(.1);
      g.render();
    },{pose,weapon,actors});
    await page.waitForFunction(()=>!document.querySelector('.toast'));
    await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished.catch(()=>{}))));
    const snapshot=await page.evaluate(async()=>{
      await document.fonts.ready;
      const g=window.nexusGame,r=g.renderer;
      g.ui.updateHUD();g.render();
      const p=g.camera.position;
      return {sector:g.sectorId,surface:r.sectorSurface,membrane:r.membraneReady,ivory:r.ivoryReady,relief:r.reliefReady,weapon:g.weapons.currentId,
        canvas:[r.canvas.width,r.canvas.height],pose:[p.x,p.z,g.camera.yaw,g.camera.pitch],height:p.y,fov:g.camera.fov,
        actors:g.enemies.map(e=>[e.type,e.position.x,e.position.z]),
        touch:g.input.touchMode,hud:!!document.querySelector('#hud').getClientRects().length,
        time:g.time,error:r.gl.getError(),draws:r.drawCalls,instances:r.instanceCount};
    });
    const data=await page.screenshot({path:join(out,name+'.png'),animations:'disabled'});
    assert.deepEqual(errors,[]);
    assert.equal(snapshot.touch,touch);
    assert.equal(snapshot.hud,true);assert.equal(snapshot.error,0);assert.equal(snapshot.weapon,weapon);
    assert.equal(snapshot.sector,sector);assert.deepEqual(snapshot.pose,pose);assert.deepEqual(snapshot.actors,actors);
    const sha256=createHash('sha256').update(data).digest('hex');
    report.frames.push({name,viewport,...snapshot,sha256});
    console.log(name,snapshot,sha256);
    await page.close();
  }
  await writeFile(join(out,'scenes.json'),JSON.stringify(report,null,2));
}finally{await browser.close()}
