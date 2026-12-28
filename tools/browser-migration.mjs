import { chromium } from 'playwright-core';
import { readBuildFiles, shellRevision, shellIntegrity, stampServiceWorker, canonicalFileBytes } from './build.mjs';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { extname } from 'node:path';

// Rejoue l’installation différée sur un serveur local, sans puis avec coupure.
// Utiliser un dépôt non superficiel contenant la version publique de référence.
const oldCommit='6080422e9a49c5d90ebdd94ef21216ec0679108e';
const git=(...args)=>execFileSync('git',args,{maxBuffer:12e6});
await mkdir('.qa',{recursive:true});
const names=git('ls-tree','-r','--name-only',oldCommit,'--','index.html','styles.css','manifest.webmanifest','sw.js','version.json','LICENSE','src','icons','assets').toString().trim().split(/\r?\n/);
const entries=names.map(relative=>({relative,bytes:canonicalFileBytes(relative,git('show',oldCommit+':'+relative))}));
const previous='nexus-of-torment-build-'+shellRevision(entries);
assert.equal(previous,'nexus-of-torment-build-c660ae81feefd0ab42640fa9e964e81835e6da5b737c64a461578e5d9e249d54');
const worker=entries.find(e=>e.relative==='sw.js');
worker.bytes=Buffer.from(stampServiceWorker(worker.bytes.toString(),previous,shellIntegrity(entries)));
const old=new Map(entries.map(e=>[e.relative,e.bytes])),fresh=new Map((await readBuildFiles('dist')).map(e=>[e.relative,e.bytes]));
const current=fresh.get('sw.js').toString().match(/nexus-of-torment-build-[0-9a-f]{64}/)[0];
const release=JSON.parse(fresh.get('version.json')).version;
assert.notEqual(current,previous);
assert.equal(release,'2.0.0');
console.log('Version publique reproduite', previous,old.size, fresh.size);
const types={'.html':'text/html;charset=utf-8','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.js':'application/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json'};
let files=old, interrupt=false, unavailable=0, served=0;
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 const bytes=files.get(path);
 if(!bytes){res.writeHead(404).end();return}
 if(interrupt && path==='assets/ivory-relief.png'){unavailable++; res.writeHead(503).end();return}
 served++;
 res.writeHead(200,{'Content-Type':types[extname(path)]||'text/plain','Cache-Control':'no-store','Content-Length':bytes.length});res.end(bytes)
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const root='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({executablePath:process.env.NEXUS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist']}).catch(error=>{server.close();throw error});
const report={oldCommit,previous,current,release,chrome:browser.version(),checks:[]};
try{
for(const incomplete of [false,true]){
 files=old;interrupt=false;unavailable=0;
 const ctx=await browser.newContext({viewport:incomplete?{width:390,height:844}:{width:1280,height:720},isMobile:incomplete,hasTouch:incomplete});
 const errors=[];
 ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
 const p=await ctx.newPage();await p.goto(root);await p.waitForFunction(()=>window.nexusGame?.state==='menu');
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await p.reload();await p.waitForFunction(()=>navigator.serviceWorker.controller&&window.nexusGame?.state==='menu');
 const saved=await p.evaluate(async()=>{
    const g=window.nexusGame;g.startRun('occultist','nexus','campaign','ossuary');g.input.touchMode=true;
    g.wave=3;g.score=4321;g.runTime=87.5;g.player.health=61;g.player.essence=777;g.stats.kills=19;
    const ok=g._checkpointActiveRun(4);g.pause();
    return {ok,next:g.save.data.activeRun?.nextWave,version:(await (await fetch('version.json')).json()).version};
 });
 assert.deepEqual(saved,{ok:true,next:4,version:'1.6.0'});console.log('checkpoint',saved,incomplete);
 files=fresh;interrupt=incomplete;
 const update=()=>p.evaluate(async()=>{
  const r=await navigator.serviceWorker.getRegistration();
  await r.update();
  const w=r.installing||r.waiting;
  if(!w)return 'aucun';
  if(w.state==='installed'||w.state==='redundant')return w.state;
  return new Promise(resolve=>{const t=setTimeout(()=>resolve('trop long'),20000);w.onstatechange=()=>{if(['installed','redundant'].includes(w.state)){clearTimeout(t);resolve(w.state)}}});
 });
 const version=()=>p.evaluate(async()=>(await (await fetch('/version.json')).json()).version);
 if(incomplete){
  const failed=await update();console.log('Installation interrompue',failed,unavailable);assert.equal(failed,'redundant');assert(unavailable>0);
  assert.equal(await version(),'1.6.0');
  await ctx.setOffline(true);await p.reload();await p.waitForFunction(()=>window.nexusGame?.state==='menu');
  assert.equal(await version(),'1.6.0');assert(await p.locator('#continue-button').isVisible());
  await ctx.setOffline(false);interrupt=false;
 }
 const status=await update();console.log('Mise à jour',status);assert.equal(status,'installed');
 assert.equal(await version(),'1.6.0');
 const waiting=await p.evaluate(async()=>(await navigator.serviceWorker.getRegistration()).waiting?.state==='installed');
 assert(waiting);
 await p.close();
 const q=await ctx.newPage();await q.goto(root);await q.waitForFunction(()=>window.nexusGame?.state==='menu');
 await q.waitForFunction(async key=>(await caches.keys()).length===1&&(await caches.keys())[0]===key,current);
 await ctx.setOffline(true);
 const requests=served;await q.reload();await q.waitForFunction(()=>window.nexusGame?.state==='menu');
 const cache=await q.evaluate(async()=>{
  const keys=await caches.keys(),cache=await caches.open(keys[0]);
  const textures=(await cache.keys()).filter(q=>q.url.endsWith('.webp')).length;
  const relief=(await cache.keys()).filter(q=>q.url.endsWith("-relief.png")).length;
  return {relief,version:(await (await fetch('version.json')).json()).version,keys,textures,next:window.nexusGame.save.data.activeRun?.nextWave};
 });
 console.log('Cache hors ligne',cache);assert.deepEqual(cache,{version:release,keys:[current],textures:17,relief:8,next:4});
 await q.evaluate(()=>{window.nexusGame.input.touchMode=true});
 if(incomplete)await q.locator('#continue-button').tap();else await q.locator('#continue-button').click();
 await q.waitForFunction(()=>{const g=window.nexusGame,r=g.renderer;return g.state==='playing'&&r.membraneReady&&r.ivoryReady&&r.receiverReady&&r.ironReady&&r.reliefReady});
 const resumed=await q.evaluate(()=>{const g=window.nexusGame;return {state:g.state,wave:g.wave,sector:g.sectorId,difficulty:g.lastDifficultyId,score:g.score,health:g.player.health,essence:g.player.essence,kills:g.stats.kills,intermission:g.intermissionActive,webgl:g.renderer.gl.getError()}});
 assert.deepEqual(resumed,{state:'playing',wave:3,sector:'ossuary',difficulty:'nexus',score:4321,health:61,essence:777,kills:19,intermission:true,webgl:0});
 assert.deepEqual(errors,[]);assert.equal(served,requests);
 report.checks.push({incomplete,unavailable,saved,waiting,cache,resumed,errors,offlineRequests:served-requests});
 console.log('Reprise',resumed);await ctx.close()
}
await writeFile('.qa/mat-upgrade.json',JSON.stringify(report,null,2))
}finally{await browser.close();server.close()}
