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
  const page=await browser.newPage({offline:true,viewport:{width:1200,height:960}});
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await mkdir(dir,{recursive:true});
  await page.addInitScript(()=>{window.seed=()=>{let n=57;Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)};seed()});
  await page.goto(pathToFileURL(resolve(source)).href);
  await page.waitForFunction(()=>window.nexusGame?.state==='menu',null,{timeout:12000}).catch(err=>{throw Error(errors.join('\n')||err)});
  const types=await page.evaluate(()=>{
    const g=window.nexusGame;
    g._frame=()=>{};g.settings.volume=0;g.applySettings();
    g.startRun('bulwark','unstable','campaign','ossuary');g.input.touchMode=true;g.enemies.length=0;
    g.settings.gateShadows=false;g.settings.volumetricLight=false;
    const r=g.renderer;g.camera.fov=39;
    r.setAtmosphere({clearColor:[.044,.039,.037,1],ambient:[.15,.115,.115]});
    return Object.keys({...NT.Data.ENEMIES,...NT.QuarterBosses});
  });
  await page.waitForFunction(()=>{const r=nexusGame.renderer;return r.ironReady&&r.receiverReady&&r.membraneReady&&r.ivoryReady&&r.reliefReady!==false});
  const shots=[];
  for(const name of (filters.length?filters:types)) {
    const {image,...stats}=await page.evaluate(name=>{
      seed();
      const [id,angle='0',zoom='0',stride='0',contrast='0',lod='0',stripped='0',age='1.2']=name.split('_');
      const g=window.nexusGame,r=g.renderer,c=g.camera;
      g.enemies.length=0;g.settings.enemyContrast=!!+contrast;
      const item=NT.Armory?.prop?.(r,id);
      if(item){
        // Clichés d'identification, dans le vrai moteur et le même contexte.
        const {Vec3}=NT.Math;
        const center=.6, az=+angle;
        const supplies=['ammo','armor','essence','health'].includes(id);
        const mounted=['shock','witness','archive','seal','stationRing','pedestal'].includes(id);
        const pos=new Vec3(0,0,0);
        const p=mounted?{
          position:pos,
          draw(){
            const matrix=NT.Math.mat4();
            const scale=id==='stationRing'?1.06:.68;
            matrix[0]=matrix[5]=matrix[10]=scale;
            matrix[13]=center;
            const mat=g.arena.materials;
            r.draw(+lod?item.mid:item,matrix,id==='stationRing'?mat.amber:id==='witness'?mat.storyWitness:mat.storyArchive);
          }
        }:supplies?new NT.Entities.Pickup(g,id,pos):new NT.Entities.Projectile(g,{
          type:id,position:pos,velocity:new Vec3(.626,.925,.38)
        });
        p.position.y=center;p.age=0;
        if(supplies)p.ring.matrix[13]=center-.319;
        c.position.set(Math.sin(az)*1.047,center+.391,Math.cos(az)*1.047);
        c.pitch=-.357;c.yaw=-az;c.update(1.25);
        r.setLight(0,new Vec3(-1,1.3,1),0xffcf96,2);
        r.setLight(1,new Vec3(1,1.5,-1),0x92c9fc,2);
        r.begin(c,.3);
        r.beginRelief?.(g.settings,false);
        const scale=r.scaled;
        if(+lod)r.scaled=.7;
        p.draw(r,.12);
        r.scaled=scale;
        const draws=r.drawCalls,tris=r.triangles;
        r.finish(g.settings,false);
        return {id,name,error:r.gl.getError(),tris,draws,finish:r.finishPasses,image:r.canvas.toDataURL('image/webp',.94)};
      }
      const e=g.spawnEnemy(id,new NT.Math.Vec3(),{instant:true});
      if(+stripped&&id==='flayed')e.stripped=true;
      if(+lod){e.hero=false;e.intermediate=+lod===1;}
      e.yaw=+angle;e.age=+age;e.position.y=0;e.velocity.z=+stride*e.speed;
      const [y,d]=({
        sutured:[1.045,3.8],flayed:[1.266,4.4],hookbearer:[1.46,4.92],cherub:[.06,3.91],
        twin:[1.12,4.27],clock:[2.25,7.4],foreman:[2.29,7.9],bell:[1.35,4.72],confessor:[1.55,5.25],
        grinder:[1.54,5.4],choir:[-.07,3.94],gatekeeper:[2.59,8.85],archdeacon:[.87,9.82]
      })[id];
      const focus=+zoom?e.headParts[0].basePosition.y:y;
      const z=+zoom?Math.max(1.45,e.headParts[0].baseScale.y*2)+e.headParts[0].basePosition.z:d+(id==='hookbearer'?1.09*Math.max(0,Math.sin(+angle)):0);
      c.position.set(0,focus,z);c.pitch=0;c.yaw=0;c.update(1.25);
      g.time=2.2;
      for(const [i,x,y,z,color,power] of [[0,-1.7,3.8,2.4,0xffddb4,3.3],[1,1.8,3.2,-2.1,0x85e6ed,4.9],[2,-1,.3,-1.6,0xff7443,1.8],[3,.8,.2,3.2,0xaabbd0,.62]])
        r.setLight(i,new NT.Math.Vec3(x,y,z),color,power);
      r.begin(c,g.time);
      r.beginActors();e.draw(r,g.time);r.endActors();
      const draws=r.drawCalls,tris=r.triangles;
      r.finish?.(g.settings,false);
      return {id,name,error:r.gl.getError(),tris,draws,finish:r.finishPasses??0,image:r.canvas.toDataURL('image/webp',.94)};
    },name);
    assert.equal(stats.error,0);assert(stats.tris>0);shots.push(stats);
    await writeFile(join(dir,name+'.webp'),Buffer.from(image.split(',')[1],'base64'));console.log(stats.name,stats.tris,stats.draws);
  }
  assert.deepEqual(errors,[]);await writeFile(join(dir,'inspection.json'),JSON.stringify(shots,null,2))
}finally{await browser.close()}
