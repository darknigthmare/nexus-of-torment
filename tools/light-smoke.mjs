import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Sur le HTML autonome, images figées et sans HUD. Le même test fonctionne sans réseau.
const {version}=JSON.parse(await readFile(new URL('../version.json',import.meta.url)));
const folder=new URL('../.qa/lumiere-'+version+'/',import.meta.url);
await mkdir(folder,{recursive:true});
const browser=await chromium.launch({
  executablePath:process.env.NEXUS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist']
});
try {
  const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const html=new URL('../.qa/portable/Nexus-of-Torment-'+version+'.html',import.meta.url);
  await page.goto(html.href);
  await page.waitForFunction(()=>window.nexusGame?.state==='menu');
  await page.evaluate(()=>{
    const g=window.nexusGame;
    g._frame=()=>{};
    g.startRun('bulwark','unstable','campaign','sanctum');
    g.time=2.2;
    // Un cliché figé ne doit pas facturer à chaque rendu le même délai du menu.
    g.lastRender=g.lastFrame;
    g.enemies.length=0;
    g.particles.clear();
    g.settings.reducedMotion=true;
    const r=g.renderer, gl=r.gl;
    window.capture=()=>{
      g._configureAtmosphereAndLights();
      r.begin(g.camera,0,g.arena,g.enemies);
      g.arena.draw(g.time);
      r.beginActors();
      for (const e of g.enemies) e.draw(r,g.time);
      r.endActors();
      const {width:w,height:h}=r.canvas;
      const pixels=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return pixels;
    };
    window.delta=(a,b)=>{
      let changed=0,brighter=0,darker=0,max=0;
      for(let i=0;i<a.length;i+=4){
        const d=a[i]+a[i+1]+a[i+2]-b[i]-b[i+1]-b[i+2];
        if(Math.abs(d)<3)continue;
        changed++;if(d>0)brighter++;else darker++;
        max=Math.max(max,Math.abs(d));
      }
      return {changed,brighter,darker,max};
    };
  });
  const sectors=[];
  for(const id of ['sanctum','nave','ossuary','chapel','works','gallery','heart']){
    await page.evaluate(id=>{
      const g=window.nexusGame;
      g.arena.setSector(id);
      g.arena.update(0,2.2);
      const [x,y,z]=g.arena.sector.startPosition;
      g.camera.position.set(x,y+1.72,z);
      g.camera.yaw=z<0?Math.PI:0;
      g.camera.pitch=-.1;
      g.camera.update(16/9);
    },id);
    await page.waitForFunction(()=>{
      const r=window.nexusGame.renderer;
      return r.ironReady && r.receiverReady && r.membraneReady && r.ivoryReady && r.reliefReady;
    });
    const {images,...result}=await page.evaluate(()=>{
      const g=window.nexusGame,r=g.renderer,s=r.shadow,gl=r.gl;
      const start=s.builds, budget=r.shaftBudget;
      const lit=capture(),cost=s.draws,beams=r.shaftCount;
      const images=[r.canvas.toDataURL()];
      const stable=delta(lit,capture()),reuse=s.draws===0&&s.builds===start+1;
      // Même image avec les rectangles de rejet désactivés.
      const bound=r._boundShaft;
      r._boundShaft=(_,j)=>r.shaftRects.set([0,0,r.canvas.width,r.canvas.height],j);
      const unbounded=delta(lit,capture());
      r._boundShaft=bound;
      g.settings.gateShadows=false;
      const shadows=delta(lit,capture());
      images.push(r.canvas.toDataURL());
      g.settings.gateShadows=true;
      g.settings.volumetricLight=false;
      const haze=delta(lit,capture());
      const off=r.shaftCount;
      g.settings.volumetricLight=true;
      const shortcut=g.arena.openShortcut();
      if(shortcut)capture();
      const refreshed=s.builds===start+(shortcut?2:1);
      const screen=gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&!gl.isEnabled(gl.POLYGON_OFFSET_FILL);
      return {images,unbounded,stable,shadows,haze,reuse,cost,beams,off,refreshed,shortcut,screen,size:s.size,error:gl.getError(),budgetStable:budget===r.shaftBudget};
    });
    for(const [i,image] of images.entries())
      await writeFile(new URL(id+(i?'-sans-ombres':'')+'.png',folder),Buffer.from(image.split(',')[1],'base64'));
    console.log(id,result);
    sectors.push({id,...result});
    assert.ok(result.screen&&result.error===0&&result.cost>0&&result.reuse&&result.refreshed);
    assert.equal(result.budgetStable,true);
    assert.equal(result.stable.changed,0);
    assert.equal(result.unbounded.changed,0);
    assert.equal(result.shortcut,id==='chapel');
    assert.ok(result.size===1024&&result.beams>=2&&result.off===0);
    assert.ok(result.haze.changed>1000&&result.shadows.darker>100);
  }
  const {image,...probe}=await page.evaluate(()=>{
    const g=window.nexusGame,r=g.renderer;
    const e=g.spawnEnemy('sutured',new window.NT.Math.Vec3(0,0,16),{instant:true});
    e.age=1.6;e.velocity.x=e.speed;
    const lit=capture();
    const image=r.canvas.toDataURL();
    const materials=new Set(e.parts.map(p=>p.material));
    for(const mat of materials)mat.translucency=0;
    const tissue=delta(lit,capture());
    const sizes=[];
    for(const scale of [.7,1]){
      r.renderScale=scale;r.scaled=scale;
      capture();sizes.push([r.canvas.width,r.canvas.height,r.shadow.size]);
    }
    return {image,tissue,sizes,error:r.gl.getError()};
  });
  console.log(probe,errors);
  await writeFile(new URL('tissu.png',folder),Buffer.from(image.split(',')[1],'base64'));
  assert.ok(probe.tissue.brighter>25);
  assert.deepEqual(probe.sizes,[[672,378,512],[960,540,1024]]);
  assert.equal(probe.error,0);
  assert.deepEqual(errors,[]);
  const report={version,chrome:browser.version(),viewport:'960x540',sectors,probe,errors};
  await writeFile(new URL('report.json',folder),JSON.stringify(report,null,2)+'\n');
  console.log('Rapport',fileURLToPath(folder));
} finally { await browser.close(); }
