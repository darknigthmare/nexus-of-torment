import { chromium } from 'playwright-core';
import { readFile,writeFile } from 'node:fs/promises';
import { strict as assert } from 'node:assert';

// Atlas du Codex à partir des pièces et des articulations utilisées en jeu.
const browser=await chromium.launch({
  executablePath:process.env.NEXUS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist']
});
try {
  const page=await browser.newPage({offline:true});
  const resource=path=>new URL('../'+path,import.meta.url);
  await page.goto(resource('version.json').href);
  await page.evaluate(()=>document.body.innerHTML='<canvas width="2440" height="1000"></canvas>');
  for(const name of ['core/math','core/engine','game/data','game/patina','game/sculpt','game/entities','game/armory','game/weapons'])
    await page.addScriptTag({content:await readFile(resource('src/'+name+'.js'),'utf8')});
  const textures={};
  for(const name of ['iron','receiver','membrane','ivory','hide','weave']){
    textures[name]='data:image/webp;base64,'+(await readFile(resource('assets/'+name+'.webp'))).toString('base64');
    textures[name+'-relief']='data:image/png;base64,'+(await readFile(resource('assets/'+name+'-relief.png'))).toString('base64');
  }
  await page.evaluate(textures=>{
    const nt=window.NT;
    nt.portableTextures=textures;
    window.r=new nt.Engine.Renderer(document.querySelector('canvas'));
    r.batchStatic=null;
  },textures);
  await page.waitForFunction(()=>r.receiverReady&&r.ironReady&&r.membraneReady&&r.ivoryReady&&r.reliefReady);
  const image=await page.evaluate(()=>{
    const {Math:M,WeaponSystem}=window.NT;
    const w=new WeaponSystem({renderer:r,settings:{},player:{modifiers:{magazineMul:1}}});
    // Vue du flanc gauche, retournée pour suivre la convention de l’atlas original.
    r.gl.frontFace(r.gl.CW);
    const atlas=document.createElement('canvas');
    atlas.width=1220;atlas.height=1500;
    const c=atlas.getContext('2d',{alpha:false,willReadFrequently:true});
    c.imageSmoothingQuality='high';
    r.setAtmosphere({clearColor:[0,0,0,1],ambient:[.11,.095,.086]});
    r.setLight(0,new M.Vec3(-1,1.9,-1),0xffead3,1.3);
    r.setLight(1,new M.Vec3(.2,.8,.2),0xff9a5e,1.6);
    r.setLight(2,new M.Vec3(-.9,-.6,.6),0x92acdf,.22);
    r.setLight(3,new M.Vec3(-.1,-.3,-1.7),0xffe6bc,.6);
    w._buildViewRoot=()=>M.mat4Identity(w.rootMatrix);
    for(const [row,id] of ['saw','capsule','echo'].entries()){
      w.currentId=id;
      w.ensureWeapon(id);
      const parts=[],handTags=new Set(['armL','cuff','seam','buckle','handL','thumb','finger','tip','knuckle','clasp','armR','handR']);
      const x=new M.Vec3(-.23,0,-1).normalize();
      const z=new M.Vec3(1,-.12,-.23).normalize();
      const y=M.Vec3.cross(z,x);
      const hidden=new Set(w.visuals[id].parts.filter(p=>handTags.has(p.tag)).map(p=>p.world));
      let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
      w.drawViewmodel({draw(mesh,matrix,material){
        if(hidden.has(matrix))return;
        parts.push({mesh,matrix,material});
        const v=mesh.vertices;
        for(let i=0;i<v.length;i+=8){
          const p=M.transformPointMat4(new M.Vec3(),new M.Vec3(v[i],v[i+1],v[i+2]),matrix);
          left=Math.min(left,x.dot(p));right=Math.max(right,x.dot(p));
          bottom=Math.min(bottom,y.dot(p));top=Math.max(top,y.dot(p));
        }
      }},0);
      const scale=1.84/Math.max((right-left)/2.44,top-bottom);
      const projection=new Float32Array([
        x.x*scale/2.44,y.x*scale,z.x,0,
        x.y*scale/2.44,y.y*scale,z.y,0,
        x.z*scale/2.44,y.z*scale,z.z,0,
        -(right+left)*scale/(2*2.44),-(top+bottom)*scale*.5,0,1
      ]);
      r.begin({update(){},eye:new M.Vec3(-1.5,.18,.04),viewProjection:projection},0);
      r.clearDepth();
      for(const p of parts)r.draw(p.mesh,p.matrix,p.material);
      if(r.gl.getError())throw Error('Erreur WebGL sur '+id);
      c.drawImage(r.canvas,0,row*500,1220,500);
      // Résoudre la copie avant que le framebuffer WebGL soit réutilisé.
      c.getImageData(0,row*500,1220,500);
    }
    return atlas.toDataURL('image/webp',.94);
  });
  assert.match(image,/^data:image\/webp;base64,/);
  const body=Buffer.from(image.split(',')[1],'base64');
  await writeFile(resource('assets/variants.webp'),body);
  console.log('Scie, confinement et écho, WebP 1220 × 1500',body.length);
} finally { await browser.close(); }
