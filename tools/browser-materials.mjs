import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFile } from 'node:fs/promises';

// Désactiver une contribution à la fois sur deux rendus de la même pose.
// On mesure les pixels lus dans le tampon WebGL, avant toute superposition DOM.
export async function auditMaterials(browser,verify,url,observe=()=>{}){
  const ctx=await browser.newContext({viewport:{width:864,height:486},offline:url.startsWith('file:'),serviceWorkers:'block'});
  const p=await ctx.newPage();
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  observe(p,'matières');
  const results={};
  try{
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.nexusGame?.state==='menu');
    await p.evaluate(()=>{
      const g=nexusGame;
      g._frame=()=>{};
      Object.assign(g.settings,{adaptiveResolution:false,renderScale:1,reducedMotion:true,
        enemyContrast:false,gateShadows:true,volume:0});
      g.applySettings();
      g.startRun('bulwark','unstable','campaign','sanctum');
      g.time=2.2;
      g.lastRender=g.lastFrame;
      g.enemies.length=g.rings.length=0;
      g.particles.clear();
      g.player.position.set(0,0,13);
      g.camera.position.set(0,g.player.eyeHeight,13);
      g.camera.yaw=0;g.camera.pitch=-.31;
      const e=g.spawnEnemy('sutured',new NT.Math.Vec3(-.5,0,11.06),{instant:true});
      e.yaw=.19;e.age=1.6;
      const r=g.renderer,gl=r.gl;
      function capture(){
        g.render();
        const {width:w,height:h}=r.canvas, image=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,image);
        return image;
      }
      function change(a,b){
        if(a.length!==b.length)throw Error('Changement de dimensions pendant la comparaison');
        let changed=0,darker=0,max=0;
        for(let i=0;i<a.length;i+=4){
          const d=a[i]+a[i+1]+a[i+2]-b[i]-b[i+1]-b[i+2];
          if(Math.abs(d)<3)continue;
          changed++;if(d<0)darker++;
          max=Math.max(max,Math.abs(d));
        }
        return {changed,darker,max};
      }
      function isolate(unit,original){
        gl.activeTexture(gl.TEXTURE0+unit);
        const binding=gl.getParameter(gl.TEXTURE_BINDING_2D);
        const test=gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D,test);
        const data=unit===15?[0,0,0,255]:[128,128,130,255];
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(data));
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
        gl.activeTexture(gl.TEXTURE0);
        const delta=change(original,capture());
        gl.activeTexture(gl.TEXTURE0+unit);
        gl.bindTexture(gl.TEXTURE_2D,binding);
        gl.deleteTexture(test);
        gl.activeTexture(gl.TEXTURE0);
        return delta;
      }
      window.probe={capture,change,isolate};
    });
    const relief={},wet={};
    for(const sector of ['sanctum','nave','ossuary','chapel','works','gallery','heart']){
      await p.evaluate(id=>{
        const g=nexusGame;
        g.arena.setSector(id);
        g.arena.update(0,g.time);
        if(id!=='sanctum'){
          g.enemies.length=0;
          const [x,y,z]=g.arena.sector.startPosition;
          g.camera.position.set(x,y+1.72,z);
          g.camera.yaw=z<0?Math.PI:0;
          g.camera.pitch=-.33;
        }
      },sector);
      await p.waitForFunction(()=>{
        const r=nexusGame.renderer;
        return r.reliefReady&&r.ironReady&&r.receiverReady&&r.ivoryReady&&r.membraneReady;
      });
      const test=await p.evaluate(id=>{
        const {capture,change,isolate}=window.probe;
        const g=nexusGame,r=g.renderer,s=r.shadow,gl=r.gl;
        capture();
        const lit=capture(),stable=change(lit,capture());
        const surface=r.sectorSurface;
        const maps={};
        if(['sanctum','nave','ossuary'].includes(id))maps[surface]=isolate(7,lit);
        const water=isolate(15,lit);
        const out={maps,water,stable};
        if(id==='sanctum'){
          for(const [key,slot] of [['receiver',8],['membrane',9],['ivory',10],['hide',11],['weave',12]]){
            maps[key]=isolate(slot,lit);
          }
          const optics={full:r.finishPasses,contact:r.contactApplied};
          const target=g.enemies[0],head=target.headParts[0];
          const origin=g.camera.position;
          const direction=new NT.Math.Vec3(...head.worldMatrix.slice(12,15)).addScaled(g.camera.right,.052).sub(origin).normalize();
          const hit=target.raycast(origin,direction,5);
          const position=origin.clone().addScaled(direction,hit.distance);
          const count=r.instanceDraws,totalFaces=r.triangles;
          const patina=target.patina;
          target.patina=patina<.45?.932:.082;
          const worn=change(lit,capture());
          target.patina=patina;
          const scar=NT.Anatomy.scar(target,{direction,position,weapon:'rifle'});
          const marked=capture();
          const impact={worn,anchor:scar?[scar.x,scar.y,scar.z]:null,zone:hit.zone,loss:change(marked,lit),
            repeat:change(marked,capture()),same:r.instanceDraws===count&&r.triangles===totalFaces};
          g.settings.gore=false;
          impact.off=change(lit,capture());
          g.settings.gore=true;
          impact.renew=change(marked,capture());
          for(const part of target.parts)part.scar=part.throatScar=part.bootScar=null;
          impact.clean=change(lit,capture());
          out.impact=impact;
          // Mesurer le filtre avec le même tampon 24 bits. La conversion
          // du tampon opaque natif en RGBA peut varier selon le pilote.
          const contactLocation=r.optics.edges.contact;
          r.optics.edges.contact=null;
          gl.useProgram(r.optics.edges.p);
          gl.uniform1i(contactLocation,0);
          gl.useProgram(r.program);
          const unshaded=capture();
          optics.valleys=change(lit,unshaded);
          r.optics.edges.contact=contactLocation;
          g.settings.contactShading=false;
          optics.targets=change(unshaded,capture());
          optics.flat=r.contactApplied;
          g.settings.contactShading=true;
          const mobile=g.input.touchMode;
          g.input.touchMode=true;
          capture();
          optics.touch=r.contactApplied;
          g.input.touchMode=mobile;
          optics.reset=change(lit,capture());
          gl.activeTexture(gl.TEXTURE2);
          optics.restored=gl.getParameter(gl.TEXTURE_BINDING_2D)===r.fieldTexture&&
            String(gl.getParameter(gl.DEPTH_RANGE))==='0,1';
          gl.activeTexture(gl.TEXTURE0);
          // Conserver l'atmosphère du monde et ne changer qu'une passe.
          const complete=r.finish;
          r.finish=function(settings){complete.call(this,{...settings,reducedFlashes:true});};
          const edge=capture();
          optics.noFlash=r.finishPasses;
          optics.halo=change(edge,lit);
          g.settings.edgeSmoothing=false;
          const plain=capture();
          optics.off=r.finishPasses;
          optics.edge=change(plain,edge);
          r.finish=complete;
          g.settings.edgeSmoothing=true;
          capture();
          optics.reused=r.optics?.fbo&&gl.isFramebuffer(r.optics.fbo);
          const isBound=gl.getParameter(gl.TEXTURE_BINDING_2D)===r.ironTexture;
          gl.activeTexture(gl.TEXTURE1);
          optics.ready=isBound&&gl.getParameter(gl.TEXTURE_BINDING_2D)===r.receiverTexture&&
            !gl.getParameter(gl.FRAMEBUFFER_BINDING)&&gl.getParameter(gl.CURRENT_PROGRAM)===r.program&&
            gl.isEnabled(gl.DEPTH_TEST)&&!gl.isEnabled(gl.BLEND)&&!r.finishFailure;
          gl.activeTexture(gl.TEXTURE0);
          const casts=s.lampDraws,faces=s.lampTriangles;
          const project=r.projectActors;
          r.projectActors=function(){
            this.shadow.enabled=false;
            project.call(this);
          };
          const lamp=change(lit,capture());
          r.projectActors=project;
          g.settings.enemyContrast=true;
          const contrast=change(lit,capture()),contrastDraws=s.lampDraws;
          optics.high=r.contactApplied;
          optics.contrast=r.finishPasses;
          g.settings.enemyContrast=false;
          g.settings.gateShadows=false;
          capture();
          const disabled=s.lampDraws;
          g.settings.gateShadows=true;
          r.scaled=r.renderScale=.7;
          capture();
          optics.economy=r.contactApplied;
          optics.performance=r.finishPasses;
          const low={calls:s.lampDraws,detail:r.detailCount,intermediate:r.intermediateCount,
            relief:Boolean(gl.getUniform(r.program,r.reliefUniform)),shadow:s.size};
          r.scaled=r.renderScale=1;
          const restored=change(lit,capture());
          const full={calls:s.lampDraws,detail:r.detailCount,relief:Boolean(gl.getUniform(r.program,r.reliefUniform)),shadow:s.size};
          g.enemies.length=0;
          capture();
          out.actors={optics,casts,faces,lamp,contrast,contrastDraws,disabled,empty:s.lampDraws,low,full,restored};
        }
        out.error=gl.getError();
        return out;
      },sector);
      assert.equal(test.stable.changed,0,'pose instable dans '+sector);
      assert.equal(test.error,0,'WebGL '+sector);
      Object.assign(relief,test.maps);
      wet[sector]=test.water;
      if(test.impact)results.impact=test.impact;
      if(test.actors)results.actors=test.actors;
    }
    const impact=results.impact;
    verify('Patine individuelle sous éclairage identique',impact.worn.changed>125&&impact.worn.max>33,impact.worn);
    verify('Impact ancré dans la pose, retrait sans trace et sans appel supplémentaire',impact.same&&impact.anchor&&
      impact.zone==='head'&&impact.loss.changed>20&&impact.loss.darker>8&&impact.repeat.changed===0&&
      impact.off.changed===0&&impact.renew.changed===0&&impact.clean.changed===0,impact);
    const a=results.actors;
    results.relief=relief;results.wet=wet;
    const fx=a.optics;
    verify('Optique · ombres de proximité et retour au tampon écran',fx.contact&&fx.restored&&!fx.flat&&!fx.touch&&
      !fx.high&&!fx.economy&&fx.reset.changed===0&&fx.valleys.darker>500&&fx.valleys.darker===fx.valleys.changed,fx);
    verify('Optique · lissage, halo et état WebGL',fx.reused&&fx.ready&&fx.full===2&&fx.noFlash===1&&fx.off===0&&
      fx.contrast===1&&fx.performance===0&&fx.halo.changed>0&&fx.edge.changed>1000,fx);
    verify('Reliefs · huit matériaux à l’image',Object.keys(relief).length===8&&Object.values(relief).every(v=>v.changed>=20&&v.max>5),relief);
    verify('Reliefs · humidité des secteurs',Object.values(wet).every(v=>v.changed>50),wet);
    verify('Reliefs · ombres mobiles et contraste',a.casts>0&&a.faces>5000&&a.lamp.darker>60&&a.contrast.changed>1000&&
      a.contrastDraws===0&&a.disabled===0&&a.empty===0,a);
    verify('Reliefs · budget réduit et récupération',!a.low.relief&&!a.low.detail&&!a.low.calls&&a.low.intermediate===1&&a.low.shadow===512&&
      a.full.detail===1&&a.full.calls===a.casts&&a.full.relief&&a.full.shadow===1024&&a.restored.changed===0,a);
    assert.deepEqual(errors,[]);
    return results;
  }finally{await ctx.close();}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const browser=await chromium.launch({
    executablePath:process.env.NEXUS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless:true,args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist']
  });
  const errors=[];
  try{
    const report=await auditMaterials(browser,(name,ok,details)=>{
      console.log(ok?'OK':'ÉCHEC',name,JSON.stringify(details));
      if(!ok)errors.push(name);
    },pathToFileURL(resolve(process.argv[2])).href);
    if(process.argv[3])await writeFile(resolve(process.argv[3]),JSON.stringify(report,null,2)+'\n');
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
