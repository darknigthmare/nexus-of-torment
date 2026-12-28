// Projette les sommets pondérés aux dates critiques du Codex, hors de la boucle de jeu.
// Le viewport ci-dessous varie sans changer le zoom choisi par le joueur.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [source,output]=process.argv.slice(2);
assert(source&&output);
const browser=await chromium.launch({executablePath:process.env.NEXUS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,
  args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist']});
try {
  const page=await browser.newPage({offline:true,viewport:{width:1366,height:768}});
  await page.goto(pathToFileURL(resolve(source)).href);
  await page.waitForFunction(()=>window.nexusGame?.state==='menu'&&nexusGame.renderer.reliefReady,null,{timeout:30000});
  const result=await page.evaluate(()=>{
    const g=nexusGame,r=g.renderer,v=g.ui.showcase,gl=r.gl,M=NT.Math;
    g._frame=()=>{};g.settings.volume=0;
    for(const entry of Object.values(NT.Data.ENEMIES))g.save.data.codex.enemyKills[entry.id]=1;
    g.ui.openModal(g.ui.codexScreen,false);
    const weights=new Map(),table=[],poses=[];
    let counts=0;
    // Récupérer les poids identiques à ceux convertis en flottants par le GPU.
    function getWeights(mesh){
      if(!mesh.weightBuffer)return null;
      if(weights.has(mesh))return weights.get(mesh);
      const data=new Uint8Array(mesh.vertices.length/8);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.weightBuffer);
      gl.getBufferSubData(gl.ARRAY_BUFFER,0,data);
      weights.set(mesh,data);
      return data;
    }
    const a=M.mat4(),b=M.mat4();
    let x,y,whenX,whenY;
    function project(mesh,model,mat,joint){
      // Les pièces d’arme fusionnées libèrent la copie CPU après l’envoi.
      if(!mesh.vertices?.length){
        gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vbo);
        const size=gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE);
        if(!size||size%32)throw Error('Sommets absents '+mesh.name);
        mesh.vertices=new Float32Array(size/4);
        gl.getBufferSubData(gl.ARRAY_BUFFER,0,mesh.vertices);
      }
      const data=mesh.vertices,bones=getWeights(mesh);
      M.mat4Multiply(a,v.camera.viewProjection,model);
      if(bones)M.mat4Multiply(b,v.camera.viewProjection,joint||model);
      for(let j=0;j<data.length;j+=8){
        const u=data[j],f=data[j+1],h=data[j+2];
        const w=bones?bones[j>>3]/255:0;
        const px=(a[0]*u+a[4]*f+a[8]*h+a[12])*(1-w)+(b[0]*u+b[4]*f+b[8]*h+b[12])*w;
        const py=(a[1]*u+a[5]*f+a[9]*h+a[13])*(1-w)+(b[1]*u+b[5]*f+b[9]*h+b[13])*w;
        const pz=(a[3]*u+a[7]*f+a[11]*h+a[15])*(1-w)+(b[3]*u+b[7]*f+b[11]*h+b[15])*w;
        if(!Number.isFinite(px+py+pz)||pz<=0)throw Error('Hors champ '+mesh.name);
        if(Math.abs(px/pz)>x){x=Math.abs(px/pz);whenX=v.time;}
        if(Math.abs(py/pz)>y){y=Math.abs(py/pz);whenY=v.time;}
      }
      counts+=data.length/8;
    }
    // Les matrices des acteurs sont fournies avant le réglage de la caméra.
    // Les dupliquer comme le ferait le tampon d’instances, puis projeter en fin de vue.
    r.begin=()=>{r.exhibit=true;poses.length=0;};
    r.beginActors=r.projectActors=r.endActors=()=>{};
    r.draw=(mesh,m,mat,j)=>poses.push([mesh,m.slice(),mat,j?.slice()]);
    r.finish=()=>{for(const draw of poses)project(...draw);};
    for(const tab of ['bestiary','arsenal']){
      g.ui.renderCodex(tab);
      for(const button of document.querySelectorAll('#codex-content [data-inspect]')){
        v.open(button);
        if(!v.active)throw Error('Fiche inaccessible '+button.dataset.inspect);
        for(const aspect of [.52,.71,.815,.9,1,1.17,1.35,1.86,2.42]){
          v.bounds={width:500*aspect,height:500,left:0,bottom:500};
          x=y=0;
          for(let tick=0;tick<=180;tick+=2){
            v.time=tick*v.duration/180;
            v.render();
          }
          table.push({id:v.id,aspect,x,y,whenX,whenY});
        }
        v.close();
      }
    }
    return {views:table,vertices:counts,error:gl.getError()};
  });
  const models=[...new Set(result.views.map(x=>x.id))];
  for(const id of models)console.log(id,result.views.filter(x=>x.id===id).map(m=>[m.x,m.y].map(n=>n.toFixed(2)).join('/')).join(' '));
  console.log(result.vertices,'sommets projetés');
  await writeFile(output,JSON.stringify(result,null,2));
  assert.equal(result.error,0);assert.equal(models.length,22);
  assert(result.views.every(v=>v.x>0&&v.y>0&&Math.max(v.x,v.y)<.989),'Un modèle est trop près du bord');
}finally{await browser.close();}
