import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { writeFile,readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.NEXUS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist']});

// Deux mesures indépendantes dans Chrome. La partie assistée (défaut) simule
// les entrées. Le comparatif fixe la disposition et neutralise seulement l'IA.
const live=process.argv[2]!=='--compare';
const adaptive=process.argv[2]==='--adaptive';
const versions=live?['2.0.0']:['1.9.1','2.0.0','2.0.0','1.9.1'];
const report={chrome:browser.version(),started:new Date().toISOString(),scenes:[],files:{},adaptive,method:live?
 'Vague 100 avec IA active, 46 ennemis au départ. Joueur invulnérable, commandes de déplacement et de tir simulées. Quatre créneaux de 8 s, contraste classique puis renforcé.':
 'Rendu de la Nef avec 46 ennemis et caméra oscillante à pas de temps fixe, hors ligne, sans simulation IA. 80 images de chauffe puis 300 images par passage. Ordre ABBA.'};
try{
for(const version of versions){
 const file=resolve('.qa/portable/Nexus-of-Torment-'+version+'.html');
 report.files[version]=createHash('sha256').update(await readFile(file)).digest('hex');
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:720},deviceScaleFactor:1});
 const errors=[];p.on('pageerror',err=>errors.push(err.message));
 await p.addInitScript(()=>{window.reseed=()=>{let seed=20261227;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)};reseed()});
 await p.goto(pathToFileURL(file).href);
 await p.waitForFunction(()=>window.nexusGame?.state==='menu');
 const loaded=await p.evaluate(({live,adaptive})=>{
   const g=window.nexusGame,r=g.renderer;
   if(!live)g._frame=()=>{};
   Object.assign(g.settings,{volume:0,adaptiveResolution:adaptive,renderScale:1});g.applySettings();
   reseed();g.time=2.2;
   g.startRun('bulwark','nexus','endless','nave');g.input.touchMode=live;g.wave=99;g.enemies.length=0;g.startNextWave();
   for(let i=0;i<60;i++){g.spawnTimer=0;g._updateWaveDirector(.016)}
   if(live){
     g.player.invulnerable=240; g.render();
   }else{
     for(let i=0;i<g.enemies.length;i++){const e=g.enemies[i],x=(i%8-3.5)*1.48,z=5-3*Math.floor(i/8);e.position.set(x,0,z);e.yaw=Math.atan2(-x,12-z);e.age=2.2;e.spawnTimer=0}
     g.camera.position.set(0,1.8,12);g.camera.yaw=0;g.camera.pitch=-.09;g.camera.update(1280/720);g.render();
   }
   return [g.enemies.length,g.enemies.find(e=>e.boss)?.type,r.litSector,r.canvas.width,r.canvas.height];
 },{live,adaptive});
 assert.deepEqual(loaded,[46,'archdeacon','nave',1280,720]);
 await p.waitForFunction(v=>{const r=window.nexusGame.renderer;return r.ironReady&&r.receiverReady&&r.membraneReady&&r.ivoryReady&&(v==='1.9.1'||r.reliefReady)},version);
 if(live){
  const stats=await p.evaluate(async()=>{
     const g=window.nexusGame,r=g.renderer,gl=r.gl;
     const debug=gl.getExtension('WEBGL_debug_renderer_info');
     const renderer=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
     const next=()=>new Promise(requestAnimationFrame);const periods=[];
     let motion=0,lastX=g.player.position.x,lastZ=g.player.position.z;
     for(let i=0;i<4;i++){
        g.settings.enemyContrast=!!(i%2);g.applySettings();
        const start=await next(),frames=[];let last=start,quantities=[];
        const initial=g.runTime;
        while(last-start<8000){
           const elapsed=last-start;
           const cmd=['KeyW','KeyD','KeyS','KeyA'][Math.floor(elapsed/2000)%4];
           for(const k of ['KeyW','KeyD','KeyS','KeyA'])g.input.setVirtualKey(k,k===cmd);
           g.input.setVirtualMouse(0,elapsed%2000<850);
           g.input.mouseDX+=1.2;
           const t=await next();
           const x=g.player.position.x,z=g.player.position.z;
           motion+=Math.hypot(x-lastX,z-lastZ);lastX=x;lastZ=z;
           frames.push(t-last);last=t;
           quantities.push(g.enemies.length);
           if(g.state!=='playing')throw Error(g.state);
        }
        frames.sort((a,b)=>a-b);
        const mats=g.enemies.filter(e=>!!e.contrastMaterials).flatMap(e=>[...e.contrastMaterials.byMaterial.values(),e.contrastMaterials.head]);
        const m=g.settings.enemyContrast?{materials:mats.length,patterns:[...new Set(mats.map(m=>m.pattern))]}:null;
        periods.push({contrast:g.settings.enemyContrast,scale:r.effectiveScale,buffer:[r.canvas.width,r.canvas.height],palette:m,frames:frames.length,fps:+(1000*frames.length/(last-start)).toFixed(2),simulatedTime:+(g.runTime-initial).toFixed(2),enemies:[Math.min(...quantities),Math.max(...quantities)],near:r.detailCount,intermediate:r.intermediateCount,casters:r.shadow.lampDraws,fallen:g.fallen?.length,p95Ms:+frames[Math.floor(frames.length*.95)].toFixed(2),gl:gl.getError(),time:g.time});
     }
     g.input.clearVirtualInputs();
     return {periods,renderer,distance:+motion.toFixed(2),shots:g.stats.shotsFired??g.stats.shots,score:g.score,kills:g.stats.kills,error:gl.getError(),state:g.state,buffer:[r.canvas.width,r.canvas.height]};
  });
  console.log(JSON.stringify(stats,null,1));assert.deepEqual(errors,[]);assert.equal(stats.error,0);assert.equal(stats.state,'playing');assert(stats.distance>5);assert(stats.shots>0);
  for(const period of stats.periods){
    assert(period.scale>=(adaptive?.65:1)&&period.scale<=1);
    assert.deepEqual(period.buffer,[Math.round(1280*period.scale),Math.round(720*period.scale)]);
  }
  for(const p of stats.periods){assert.equal(p.gl,0);if(p.contrast){assert(p.palette.materials>0);assert.deepEqual(p.palette.patterns,[0])}}

  report.scenes.push({version,loaded,...stats});
 }else{
  const stats=await p.evaluate(async()=>{
     const g=window.nexusGame,r=g.renderer,gl=r.gl;
     const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),debug=gl.getExtension('WEBGL_debug_renderer_info');
     const renderer=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
     const gpu=[],cost=[],intervals=[],queue=[];
     const drain=()=>{if(!ext)return;const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);while(queue.length&&gl.getQueryParameter(queue[0],gl.QUERY_RESULT_AVAILABLE)){
       const q=queue.shift(),value=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;
       gl.deleteQuery(q);if(!disjoint&&value>0)gpu.push(value);
     }};
     const next=()=>new Promise(requestAnimationFrame);const draw=i=>{g.time=5+i/60;g.camera.yaw=.22*Math.sin(2*Math.PI*i/150);g.camera.update(1280/720);g.render()};
     for(let i=0;i<80;i++){await next();draw(i)}
     let start=await next(),last=start;
     for(let i=0;i<300;i++){
        drain();
        if(ext){const query=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,query);queue.push(query)}
        const t=performance.now();draw(i);cost.push(performance.now()-t);
        if(ext)gl.endQuery(ext.TIME_ELAPSED_EXT);
        const now=await next();intervals.push(now-last);last=now;
     }
     for(let i=0;queue.length&&i<12;i++){await next();drain()}
     const summary=arr=>{if(!arr.length)return null;const xs=arr.slice().sort((a,b)=>a-b);return {samples:xs.length,medianMs:+xs[Math.floor(xs.length*.5)].toFixed(3),p95Ms:+xs[Math.floor(xs.length*.95)].toFixed(3)}};
     return {renderer,frames:intervals.length,fps:+(300000/(last-start)).toFixed(2),frametime:summary(intervals),submit:summary(cost),gpu:summary(gpu),enemies:g.enemies.map(e=>e.type),near:r.detailCount,intermediate:r.intermediateCount,casters:r.shadow.lampDraws,shadowTriangles:r.shadow.lampTriangles,instances:r.instanceCount,drawCalls:r.drawCalls,shadow:r.shadow.size,error:gl.getError(),state:g.state,buffer:[r.canvas.width,r.canvas.height]};
  });
  assert.deepEqual(errors,[]);assert.equal(stats.error,0);assert.equal(stats.state,'playing');assert.deepEqual(stats.buffer,[1280,720]);
  if(report.scenes.length)assert.deepEqual(stats.enemies,report.scenes[0].enemies);
  report.scenes.push({version,loaded,...stats});
  console.log(version,stats.fps,stats.frametime,stats.submit,stats.gpu,stats.instances,stats.drawCalls,stats.near,stats.intermediate,stats.casters,stats.shadowTriangles);
 }
 await p.close();
}
await writeFile(adaptive?'.qa/mat-adaptive.json':live?'.qa/mat-combat.json':'.qa/mat-perf.json',JSON.stringify(report,null,2)+'\n');
}finally{await browser.close()}
