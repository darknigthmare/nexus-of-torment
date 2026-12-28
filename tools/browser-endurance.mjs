import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Banc d'endurance hors ligne. La partie avance à la cadence réelle du navigateur.
// Visée, dégâts, réserves et renforts sont assistés. Le stick et le
// bouton de tir passent par les contacts de Chromium, avec deux doigts simultanés.
const [html,minutes='20']=process.argv.slice(2);
assert(html && Number(minutes)>0 && Number(minutes)<=60);
const duration=Number(minutes)*60;
const browser=await chromium.launch({
  executablePath:process.env.NEXUS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist']
});
const report={
  started:new Date().toISOString(),browser:browser.version(),
  portableHash:createHash('sha256').update(await readFile(html)).digest('hex'),
  screen:{width:844,height:390},pixelRatio:2,duration,
  method:'Tactile simulé, deux contacts, mode sans fin à la vague 20. Dégâts ×4, invulnérabilité, renforts, armes, réserves et visée assistés.',
  errors:[],networkRequests:0,minutes:[]
};
try{
  await mkdir('.qa',{recursive:true});
  const p=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:report.screen,deviceScaleFactor:report.pixelRatio});
  p.on('pageerror',e=>report.errors.push(e.message));
  p.on('request',req=>{if(/^https?:/.test(req.url()))report.networkRequests++});
  const cdp=await p.context().newCDPSession(p);
  // Une session DevTools supplémentaire peut rétablir l’état réseau par défaut.
  // Couper cette cible à son tour et contrôler le signal pendant tout le parcours.
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  // Compter les allocations explicites sans garder de références WebGL vivantes.
  await p.addInitScript(()=>{
    const api=WebGL2RenderingContext.prototype;
    const counters=window.graphicsCounters={};
    for(const kind of ['Texture','Buffer','VertexArray','Framebuffer','Renderbuffer','Program','Shader']){
      const counter=counters[kind]={created:0,deleted:0};
      const make=api['create'+kind],free=api['delete'+kind];
      api['create'+kind]=function(...args){
        const object=make.apply(this,args);
        if(object)counter.created++;
        return object;
      };
      api['delete'+kind]=function(...args){
        if(args[0])counter.deleted++;
        return free.apply(this,args);
      };
    }
  });
  await p.goto(pathToFileURL(resolve(html)).href);
  await p.waitForFunction(()=>window.nexusGame?.state==='menu'&&nexusGame.renderer.reliefReady);
  assert.equal(await p.evaluate(()=>navigator.onLine),false,'Isolation réseau de Chrome');
  await p.locator('#difficulty').selectOption('nexus');
  await p.locator('#mode').selectOption('endless');
  await p.locator('#sector').selectOption('nave');
  await p.locator('#start-button').tap();
  await p.waitForFunction(()=>nexusGame.state==='playing'&&nexusGame.input.touchMode);
  report.renderer=await p.evaluate(seconds=>{
    const g=nexusGame,r=g.renderer,c=g.camera,gl=r.gl;
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    Object.assign(g.settings,{volume:0,adaptiveResolution:true,renderScale:1});
    g.applySettings();
    g.wave=19;
    g.enemies.length=0;
    g.startNextWave();
    const types=Object.keys(NT.Data.ENEMIES).filter(k=>!NT.Data.ENEMIES[k].boss);
    let next=0;
    function reinforce(){
      while(g.spawnQueue.length<60)g.spawnQueue.push({type:types[next++%types.length]});
      g.spawnsRemaining=g.spawnQueue.length;
    }
    reinforce();
    for(let i=0;i<60;i++){g.spawnTimer=0;g._updateWaveDirector(.016);}
    g.player.invulnerable=seconds+100;
    // Accélérer la rotation pour éprouver les changements de cible et de corps.
    g.player.modifiers.damageMul*=4;
    for(const id of g.loadout)g.player.unlockedWeapons.add(id);
    const since=performance.now();
    if(g.enemies.length!==46||g.wave!==20)throw Error('Effectif de départ incorrect');
    const data=window.bench={since,shots:g.stats.shots,kills:g.stats.kills,
      ticks:0,gaps:[],scales:new Set(),near:0,medium:0,peakFall:0,peakFX:0,peakEnemies:0,
      steps:0,distance:0,byWeapon:{},runTime:g.runTime};
    let last=since,x=g.player.position.x,z=g.player.position.z,previous=-1,aim=null,shots=g.stats.shots;
    data.frame=requestAnimationFrame(function follow(now){
      if(now<last){data.frame=requestAnimationFrame(follow);return;}
      const elapsed=(now-since)/1000;
      if(g.state!=='playing')return;
      data.ticks++;
      data.gaps.push(now-last);last=now;
      // Plusieurs cycles complets d'armes avec rechargements réels.
      const item=g.weapons.currentId;
      data.byWeapon[item]=(data.byWeapon[item]||0)+(g.stats.shots-shots);
      shots=g.stats.shots;
      const slot=Math.floor(elapsed/20)%g.loadout.length;
      if(slot!==previous){g.weapons.switchTo(g.loadout[slot],true);previous=slot;}
      g.weapons.state().reserve=g.weapons.state().maxReserve;
      if(g.spawnQueue.length<30)reinforce();
      let closest=null,min=Infinity,target=null;
      for(const enemy of g.enemies){
        if(!enemy.alive||enemy.spawnTimer>.6||!enemy.headParts.length)continue;
        const m=enemy.headParts[0].worldMatrix;
        const d=Math.hypot(m[12]-c.position.x,m[14]-c.position.z);
        if(d>.33&&d<min){min=d;closest=m;target=enemy;}
        if(enemy===aim&&d>.33&&d<4){min=d;closest=m;target=enemy;break;}
      }
      aim=target;
      if(closest){
        c.yaw=Math.atan2(closest[12]-c.position.x,c.position.z-closest[14]);
        c.pitch=Math.atan2(closest[13]-c.position.y,min);
      }
      data.scales.add(+r.effectiveScale.toFixed(2));
      data.near=Math.max(data.near,r.detailCount||0);
      data.medium=Math.max(data.medium,r.intermediateCount||0);
      data.peakFall=Math.max(data.peakFall,g.fallen.length);
      data.peakFX=Math.max(data.peakFX,g.projectiles.length);
      data.peakEnemies=Math.max(data.peakEnemies,g.enemies.length);
      if(g.input.virtualKeys.size&&g.input.virtualMouseButtons.has(0))data.steps++;
      data.distance+=Math.hypot(g.player.position.x-x,g.player.position.z-z);
      x=g.player.position.x;z=g.player.position.z;
      data.frame=requestAnimationFrame(follow);
    });
    return debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  },duration);
  const position=async selector=>{
    const box=await p.locator(selector).boundingBox();
    assert(box&&box.width>=44&&box.height>=44);
    return {x:box.x+box.width/2,y:box.y+box.height/2};
  };
  const stick=await position('#touch-move'),fire=await position('#touch-fire');
  const input=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const sample=async()=>{
    const row=await p.evaluate(()=>{
      const g=nexusGame,r=g.renderer,b=window.bench;
      const times=b.gaps.sort((a,b)=>a-b);
      const ms=times.reduce((a,b)=>a+b,0);
      const result={
        sec:+((performance.now()-b.since)/1000).toFixed(2),simulated:+(g.runTime-b.runTime).toFixed(2),wave:g.wave,
        state:g.state,online:navigator.onLine,frames:times.length,fps:+(times.length*1000/ms).toFixed(2),
        p95Ms:+times[Math.floor(times.length*.95)].toFixed(2),scales:[...b.scales].sort(),
        near:b.near,mid:b.medium,peakFall:b.peakFall,peakProjectiles:b.peakFX,
        peakEnemies:b.peakEnemies,alive:g.enemies.length,buffer:[r.canvas.width,r.canvas.height],
        shots:g.stats.shots-b.shots,kills:g.stats.kills-b.kills,hits:g.stats.hits,headshots:g.stats.headshots,
        byWeapon:{...b.byWeapon},metres:+b.distance.toFixed(2),twoContactFrames:b.steps,
        gpu:Object.fromEntries(Object.entries(window.graphicsCounters).map(([k,v])=>[k,v.created-v.deleted])),
        gl:r.gl.getError(),contextLost:r.gl.isContextLost()
      };
      b.gaps=[];b.scales.clear();b.near=b.medium=b.peakFX=b.peakFall=b.peakEnemies=0;
      return result;
    });
    const usage=await cdp.send('Runtime.getHeapUsage');
    row.usedMiB=+(usage.usedSize/1048576).toFixed(2);
    row.dom=await cdp.send('Memory.getDOMCounters');
    report.minutes.push(row);
    await writeFile('.qa/endurance-'+minutes+'.json',JSON.stringify(report,null,2)+'\n');
    console.log(Math.round(row.sec),'s',row.fps,'i/s',row.kills,'éliminations',row.peakFall,'corps',row.usedMiB,'Mio JS');
    assert(!row.online);assert.equal(report.networkRequests,0);
    assert.equal(row.state,'playing');assert.equal(row.wave,20);assert.equal(row.gl,0);assert(!row.contextLost);
    assert(row.peakFall<=2&&row.peakEnemies<=46&&row.alive>0);
    assert(row.near<=2&&row.fps>0&&row.scales.every(v=>v>=.65&&v<=1));
    return row;
  };
  const start=Date.now();
  let elapsed=0,steps=0,next=60;
  const finger=(position,id)=>({...position,id,force:1,radiusX:4,radiusY:4});
  while(elapsed<duration){
    const n=steps%4,dir=[['KeyW',0,-1],['KeyD',1,0],['KeyS',0,1],['KeyA',-1,0]][n];
    await input('touchStart',[finger(stick,1),finger(fire,2)]);
    await input('touchMove',[finger({x:stick.x+dir[1]*36,y:stick.y+dir[2]*36},1),finger(fire,2)]);
    await p.waitForFunction(k=>nexusGame.input.virtualKeys.has(k)&&nexusGame.input.virtualMouseButtons.has(0),dir[0],{timeout:5000});
    await p.waitForTimeout(810);
    await input(steps%13===12?'touchCancel':'touchEnd');
    await p.waitForFunction(()=>!nexusGame.input.virtualKeys.size&&!nexusGame.input.virtualMouseButtons.size,null,{timeout:5000});
    await p.waitForTimeout(130);
    steps++;
    elapsed=(Date.now()-start)/1000;
    if(elapsed>=duration||elapsed>=next&&duration-next>3){await sample();next+=60;}
  }
  report.finished=new Date().toISOString();
  report.cycles=steps;report.cancellations=Math.floor(steps/13);
  report.stop=await p.evaluate(()=>{
    cancelAnimationFrame(window.bench.frame);
    const g=nexusGame;
    return {graphics:window.graphicsCounters,ticks:window.bench.ticks,pressed:g.input.virtualKeys.size+g.input.virtualMouseButtons.size,
      awake:g.state==='playing',touch:g.input.touchMode,activeBodies:g.fallen.length};
  });
  assert.equal(report.networkRequests,0);
  assert.equal(report.stop.pressed,0);
  assert(report.stop.awake&&report.stop.touch);
  assert.deepEqual(report.errors,[]);
  const end=report.minutes.at(-1);
  assert(end.sec>=duration&&end.metres>1&&end.shots>0&&end.twoContactFrames>0);
  if(duration>=120){
    assert(end.kills>0&&Object.values(end.byWeapon).filter(n=>n>0).length===6);
    assert(report.minutes.some(r=>r.peakFall>0));
    assert(report.minutes.every((r,i,a)=>!i||r.shots>a[i-1].shots&&r.twoContactFrames>a[i-1].twoContactFrames));
  }
}finally{
  await writeFile('.qa/endurance-'+minutes+'.json',JSON.stringify(report,null,2)+'\n');
  await browser.close();
}
