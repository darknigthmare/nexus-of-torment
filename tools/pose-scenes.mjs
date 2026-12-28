import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve,join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [source,dir,...filters]=process.argv.slice(2);
assert(source&&dir);
const browser=await chromium.launch({executablePath:process.env.NEXUS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist']});
const errors=[];
try {
  const page=await browser.newPage({offline:true,viewport:{width:1152,height:648}});
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await mkdir(dir,{recursive:true});
  await page.addInitScript(()=>{window.seed=()=>{let n=57;Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)};seed()});
  await page.goto(pathToFileURL(resolve(source)).href);
  await page.waitForFunction(()=>window.nexusGame?.state==='menu',null,{timeout:12000}).catch(err=>{throw Error(errors.join('\n')||err)});
  const ids=await page.evaluate(()=>{
    const g=window.nexusGame;
    g._frame=()=>{};
    Object.assign(g.settings,{volume:0,adaptiveResolution:false,renderScale:1,reducedFlashes:true,enemyContrast:false});
    g.applySettings();
    g.startRun('bulwark','unstable','campaign','sanctum');
    g.input.touchMode=true;
    g.enemies.length=g.rings.length=0;g.particles.clear();
    g.player.position.set(0,0,13);g.time=2.2;
    g.weapons.slots=Object.keys(NT.Data.WEAPONS);
    return {actors:Object.keys({...NT.Data.ENEMIES,...NT.QuarterBosses}),weapons:g.weapons.slots};
  });
  await page.waitForFunction(()=>{const r=nexusGame.renderer;return r.ironReady&&r.receiverReady&&r.membraneReady&&r.ivoryReady&&r.reliefReady});
  const shots=[];
  for(const [kind,list] of Object.entries(ids))for(const id of list){
    if(filters.length&&!filters.includes(kind)&&!filters.includes(id))continue;
    const steps=kind==='actors'?['pas','choc','200','450','850','1400','fondu']:['repos','visee','prise','sortie','recharge','retour'];
    for(const step of steps){
      const {image,...stats}=await page.evaluate(({id,step,kind})=>{
        const g=nexusGame,r=g.renderer,c=g.camera,w=g.weapons,arena=g.arena;
        const Vec=NT.Math.Vec3;
        let points,contact,fade,detail;
        if(kind==='weapons'){
          g.fallen.length=g.enemies.length=arena.decals.length=0;
          c.position.set(0,g.player.eyeHeight,13);
          c.yaw=0;c.pitch=-.138;c.fov=step==='visee'?62:82;c.update(16/9);
          g.player.unlockedWeapons.add(id);
          if(!w.switchTo(id,true))throw Error(id);
          w.ads=step==='visee'?1:0;
          w.switchTimer=w.cooldown=w.weaponKick=w.weaponKickSide=0;
          w.cancelReload();
          const stage={prise:.154,sortie:.317,recharge:.45,retour:.83}[step];
          if(stage){
            w.state().mag=0;
            if(!w.startReload())throw Error(id+' rechargement');
            w.reloadTimer=w.reloadDuration*(1-stage);
          }
          g._configureAtmosphereAndLights();
          r.begin(c,g.time,arena,g.enemies);arena.draw(g.time);
          r.clearDepth();w.drawViewmodel(r,g.time);
        }else{
          if(step==='pas'){
            seed();g.fallen.length=g.enemies.length=arena.decals.length=0;g.time=2.2;
            const e=g.spawnEnemy(id,new Vec(0,0,10),{instant:true});
            g.rings.length=0;g.particles.clear();
            e.age=1.617;e.yaw=0;e.velocity.z=e.speed*.68;
            if(e.config.flying)e.position.y=id==='archdeacon'?2.78:2.17;
            Object.assign(e.gait,{phase:1.04,speed:.92,tracked:true});
            const dist=e.boss?8.21:e.config.flying?4.65:e.height>2.5?4.79:3.64;
            const angle=1.02;
            c.position.set(dist*Math.sin(angle),dist*.62,10+dist*Math.cos(angle));
            c.yaw=-angle;c.pitch=-.309;c.fov=48;c.update(16/9);
          }
          if(step==='choc'){
            const e=g.enemies[0];
            e.takeDamage(e.health*.21,{direction:new Vec(-.577,.03,-.83),zone:'head',weapon:'rifle',source:'weapon'});
            e.reaction.age=.057;
          }
          if(step==='200'){
            const e=g.enemies[0];
            if(!e.takeDamage(e.health*3,{direction:new Vec(-.217,.04,-.94),zone:'head',weapon:'shotgun',source:'weapon'}).killed)throw Error(id);
            g.enemies.length=0;
          }
          const b=g.fallen[0];
          if(b){
            const end=step==='fondu'?b.life-.37:+step/1000;
            while(b.time<end-.00001){
              const dt=Math.min(1/90,end-b.time);
              NT.Fall.update(g,dt);g.time+=dt;
            }
            contact=b.contact;fade=b.fade;points=b.points.length;
            for(const q of b.points)if(q.p.y+1e-4<q.r+arena.floorHeight(q.p.x,q.p.z))throw Error('sol '+id);
          }
          g._configureAtmosphereAndLights();
          r.begin(c,g.time,arena,null);
          NT.Anatomy.select(g);
          r.beginActors();for(const e of g.enemies)e.draw(r,g.time);NT.Fall.draw(g);r._updateFields(arena,g.enemies);r.projectActors();arena.draw(g.time);r.endActors();
          detail=b?b.full:g.enemies[0]?.hero;
        }
        r.finish?.(g.settings,false);
        return {id,step,points,contact,fade,detail,shadows:r.shadow.lampDraws,draws:r.drawCalls,tris:r.triangles,error:r.gl.getError(),image:r.canvas.toDataURL('image/webp',.94)};
      },{id,step,kind});
      assert.equal(stats.error,0);assert(stats.tris>0);
      if(step==='1400')assert(stats.contact>0,id+' premier contact');
      if(step==='fondu')assert(stats.fade>0&&stats.fade<1,id+' fin de vie');
      if(step==='pas')assert(stats.detail&&stats.shadows>0,id+' détail et ombre');
      shots.push(stats);
      await writeFile(join(dir,id+'-'+step+'.webp'),Buffer.from(image.split(',')[1],'base64'));
    }
    console.log(id,steps.length,shots.at(-1).tris,shots.at(-1).contact??'');
  }
  assert.deepEqual(errors,[]);
  await writeFile(join(dir,'poses.json'),JSON.stringify({browser:browser.version(),shots},null,2));
  await page.close();
}finally{await browser.close()}
