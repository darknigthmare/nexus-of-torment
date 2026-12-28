import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve,join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Scène reproductible à partir d'une vraie partie. Seuls le placement de
// la vague, l'horloge, l'orientation de la caméra et la détente sont pilotés.
const [html,output]=process.argv.slice(2);
assert(html && output);
await mkdir(output,{recursive:true});
const browser=await chromium.launch({
  executablePath:process.env.NEXUS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist']
});
const runs=[];
try{
  for(const [touch,reduced,low,switching=false] of [[false,false,false],[true,false,false],[false,false,true],[true,true,false],[false,false,false,true]]){
    const viewport=touch?{width:844,height:390}:{width:1280,height:720};
    const p=await browser.newPage({offline:true,viewport,isMobile:touch,hasTouch:touch,deviceScaleFactor:1});
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    await p.addInitScript(()=>{
      let seed=45921;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    });
    await p.goto(pathToFileURL(resolve(html)).href);
    await p.waitForFunction(()=>window.nexusGame?.state==='menu'&&nexusGame.renderer.reliefReady);
    await p.evaluate(({touch,reduced,low,switching})=>{
      const g=nexusGame;
      g._frame=()=>{};
      Object.assign(g.settings,{volume:0,reducedMotion:reduced,reducedFlashes:true,enemyContrast:false,
        gore:!touch,adaptiveResolution:false,renderScale:low?.7:1});
      g.applySettings();
      g.input.touchMode=true;
      g.startRun('bulwark','unstable','endless','sanctum');
      g.input.touchMode=touch;
      g.input.pointerLocked=!touch;
      g.camera.position.set(0,1.72,13);
      g.camera.yaw=g.camera.pitch=0;
      g.player.position.set(0,0,13);
      g.enemies.length=g.spawnQueue.length=g.rings.length=g.spawnsRemaining=0;
      for(let j=0;j<2;j++)for(let i=-1;i<=1;i++){
        const enemy=g.spawnEnemy('sutured',new NT.Math.Vec3(1.48*i+.23*j,0,8.48-j*2.39),{instant:true});
        enemy.yaw=0;
      }
      g.particles.clear();
      g.rings.length=0;
      g.time=0;g.lastRender=g.lastFrame;
      g.ui.announcementTimer=0;g.ui.subtitleTimer=0;
      g.render();
    },{touch,reduced,low,switching});
    const {images,...run}=await p.evaluate(({touch,reduced,low,switching})=>{
      const g=nexusGame,c=g.camera,r=g.renderer;
      const events=[],contacts=new Set(),images=[];
      const tick=1/60;
      let max=0,ended=false,collision=0;
      let cap=reduced?0:touch||low?2:6;
      for(let step=0;step<450;step++){
        if(switching&&step===50){
          if(g.fallen.length!==4)throw Error('Changement de qualité mal synchronisé');
          g.settings.renderScale=.7;
          g.applySettings();
          cap=2;
          g.render();
          if(g.fallen.length!==cap||r.detailCount)throw Error('Ancien budget toujours actif');
        }
        const target=g.enemies.find(e=>e.alive);
        if(target){
          const m=target.headParts[0].worldMatrix;
          const dx=m[12]-c.position.x,dy=m[13]-c.position.y,dz=m[14]-c.position.z;
          c.yaw=Math.atan2(dx,-dz);c.pitch=Math.atan2(dy,Math.hypot(dx,dz));
        }
        g.input.setVirtualMouse(0,!!target&&step>5);
        const before=g.stats.kills;
        g.time+=tick;g.update(tick);g.input.endFrame();
        if(g.state!=='playing'){
          if(g.enemies.length)throw Error('État inattendu '+g.state);
          g._updateEffects(tick);
        }
        if(!ended&&!g.enemies.length){
          ended=true;
          c.yaw=0;c.pitch=-.351;
        }
        if(!ended||step%10===0||g.stats.kills>before)g.render();
        if(g.stats.kills>before){
          events.push({step,kills:g.stats.kills,score:g.score,falling:g.fallen.length,alive:g.enemies.length});
          if(g.stats.kills===3||g.stats.kills===6)images.push(r.canvas.toDataURL('image/webp',.94));
        }
        max=Math.max(max,g.fallen.length);
        if(g.fallen.length>cap)throw Error('Plafond de dépouilles dépassé');
        for(const b of g.fallen){
          if(b.contact)contacts.add(b);
          if(g.enemies.includes(b.enemy)||b.enemy.raycast(c.position,c.forward).hit)collision++;
          for(const pt of b.points)if(!Number.isFinite(pt.p.x+pt.p.y+pt.p.z))throw Error('Position non finie');
        }
        if(ended&&step%10===0&&images.length===2&&(reduced||contacts.size>=cap)){
          images.push(r.canvas.toDataURL('image/webp',.94));
        }
      }
      return {images,events,cap,max,collision,rest:g.fallen.length,contact:contacts.size,health:g.player.health,
        kills:g.stats.kills,shots:g.stats.shots,hits:g.stats.hits,headshots:g.stats.headshots,
        score:g.score,buffer:[r.canvas.width,r.canvas.height],error:r.gl.getError()};
    },{touch,reduced,low,switching});
    console.log(JSON.stringify({touch,reduced,low,switching,...run}));
    const label=switching?'transition':reduced?'reduit':touch?'tactile':low?'performance':'equilibre';
    for(const [i,image] of images.entries())
      await writeFile(join(output,label+'-'+i+'.webp'),Buffer.from(image.split(',')[1],'base64'));
    assert.equal(run.error,0);
    assert.deepEqual(errors,[]);
    assert.equal(run.kills,6);
    assert.equal(run.rest,0);assert.equal(run.collision,0);assert.equal(run.max,switching?4:run.cap);
    assert(run.contact>=run.cap);
    assert.deepEqual([run.shots,run.hits,run.headshots],[12,12,12]);
    assert.equal(run.score,run.events.at(-1).score);
    assert.equal(run.score,1152.5);
    assert.equal(run.events.at(-1).falling,run.cap);
    assert.equal(images.length,3);
    assert(run.events.every((e,i)=>e.alive===5-i&&e.kills===i+1&&e.score>(i?run.events[i-1].score:0)));
    runs.push({label,touch,reduced,low,switching,...run});
    await p.close();
  }
  await writeFile(join(output,'volley.json'),JSON.stringify({browser:browser.version(),runs},null,2)+'\n');
}finally{await browser.close()}
