import { chromium } from 'playwright-core';
import { readFile,writeFile } from 'node:fs/promises';
import { crc32,deflateSync } from 'node:zlib';
import { strict as assert } from 'node:assert';

// Données de matériau en espace linéaire. Les reliefs sont une interprétation
// des albédo originaux, calibrée par matière, sans géométrie photographiée.
// Les PNG sont livrés dans le build. Cette étape ne s'exécute jamais en jeu.
const fromAssets=name=>new URL('../assets/'+name,import.meta.url);
const browser=await chromium.launch({
  executablePath:process.env.NEXUS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,args:['--disable-gpu','--disable-background-networking','--disable-component-update','--disable-sync']
});
const profiles={
  // résolution, micrograin, relief moyen, relief large, cavités, rugosité
  iron:     [512,2.4,3.8,4.2,1.36,.52],
  sutures:  [512,2.7,4.4,6.1,1.65,.72],
  grate:    [512,2.1,3.5,4.7,1.42,.41],
  receiver: [512,1.9,1.6,.64,1.2,.39],
  ivory:    [512,2.1,2.2,1.24,1.14,.47],
  membrane: [512,2.6,4.7,3.59,1.45,.31],
  hide:     [384,2.8,2.7,.86,1.59,.66],
  weave:    [384,3.9,1.2,.69,1.22,.84]
};
const {abs,min,max,round}=Math;
const sat=x=>min(1,max(0,x));
const chunk=(code,body)=>{
  const buf=Buffer.alloc(body.length+12);
  buf.writeUInt32BE(body.length);
  buf.write(code,4);body.copy(buf,8);
  buf.writeUInt32BE(crc32(buf.subarray(4,-4)),buf.length-4);
  return buf;
};
function png(n,bytes){
  const header=Buffer.alloc(13);
  header.writeUInt32BE(n);header.writeUInt32BE(n,4);header[8]=8;header[9]=6;
  // Aucune courbe de gamma ni profil colorimétrique sur les données du shader.
  const scan=Buffer.alloc((n*4+1)*n);
  for(let y=0;y<n;y++)bytes.copy(scan,y*(n*4+1)+1,y*n*4,(y+1)*n*4);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),
    chunk('IDAT',deflateSync(scan,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
async function bake(page,id){
  const [n,micro,medium,large,depth,rough]=profiles[id];
  const rgba=Buffer.from(await page.evaluate(async ({n,source})=>{
    const img=new Image();
    img.src='data:image/webp;base64,'+source;
    await img.decode();
    const c=document.createElement('canvas');
    c.width=c.height=n;
    const ctx=c.getContext('2d',{alpha:false,willReadFrequently:true});
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(img,0,0,n,n);
    const data=ctx.getImageData(0,0,n,n).data;
    let s='';
    for(let i=0;i<data.length;i+=16384)s+=String.fromCharCode(...data.subarray(i,i+16384));
    return btoa(s);
  },{n,source:(await readFile(fromAssets(id+'.webp'))).toString('base64')}),'base64');
  const grid=()=>new Float32Array(n*n);
  const height=grid(),raw=grid(),rust=grid(),voids=grid();
  const mirror=x=>x<0?-x-1:x>=n?2*n-x-1:x;
  const at=(x,y)=>mirror(x)+n*mirror(y);
  const blur=(data,radius)=>{
    const row=grid(),out=grid(),k=1/(radius*2+1);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      let total=0;
      for(let o=-radius;o<=radius;o++)total+=data[at(x+o,y)];
      row[y*n+x]=total*k;
    }
    for(let x=0;x<n;x++)for(let y=0;y<n;y++){
      let total=0;
      for(let o=-radius;o<=radius;o++)total+=row[at(x,y+o)];
      out[y*n+x]=total*k;
    }
    return out;
  };
  const hard=['iron','grate','sutures'].includes(id),metal=hard||id==='receiver';
  for(let i=0;i<raw.length;i++){
    const r=rgba[i*4]/255,g=rgba[i*4+1]/255,b=rgba[i*4+2]/255;
    const l=id==='membrane'?.48*r+.36*g+.16*b:.27*r+.61*g+.12*b;
    rust[i]=metal?sat(4*(r-b)-.13):0;
    voids[i]=hard?sat((.166-l)*8.6):id==='ivory'?sat((.533-l)*3.2):0;
    raw[i]=l-.084*voids[i]+.032*rust[i];
  }
  const short=blur(raw,1),mid=blur(raw,4),long=blur(raw,13);
  for(let i=0;i<raw.length;i++){
    height[i]=micro*(raw[i]-short[i])+medium*(short[i]-mid[i])+large*(mid[i]-long[i])
      +.22*long[i]-.33*voids[i];
  }
  const out=Buffer.alloc(n*n*4);
  const axes=[[1,0],[1,1],[-1,0],[-1,1],[0,1],[1,-1],[0,-1],[-1,-1]];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,h=height[i];
    const dx=(height[at(x-1,y)]-height[at(x+1,y)])*.56;
    const dy=(height[at(x,y-1)]-height[at(x,y+1)])*.56;
    const k=1/Math.sqrt(1+dx*dx+dy*dy);
    // Occlusion locale sur huit horizons indépendants de la lumière.
    let occlusion=0;
    for(const [u,v] of axes){
      let horizon=0;
      for(const d of [1,2,4,8,16]){
        horizon=max(horizon,(height[at(x+u*d,y+v*d)]-h)/(d+.3));
      }
      occlusion+=min(.65,horizon*(u&&v?.707:1));
    }
    const cavity=sat(occlusion*depth/8+.212*voids[i]);
    const wear=abs(raw[i]-mid[i])+.52*abs(short[i]-long[i]);
    const polish=(metal?.78:id==='ivory'?.48:.29)*(raw[i]-long[i]);
    const r=rough+.26*rust[i]+.24*cavity+.29*wear-polish+.144*voids[i]
      +(id==='membrane'?-.21*(mid[i]-.19):0);
    // RG = XY de la normale, B = rugosité, A = visibilité ambiante.
    // Quantifier les écarts imperceptibles facilite la compression sans perte.
    out[i*4]=128+round(dx*k*63)*2;
    out[i*4+1]=128+round(dy*k*63)*2;
    out[i*4+2]=round(max(.16,min(.95,r))*63)*4;
    out[i*4+3]=255-round(.8*cavity*63)*4;
  }
  const bytes=png(n,out);
  const path=fromAssets(id+'-relief.png');
  if(process.argv.includes('--check'))assert.deepEqual(bytes,await readFile(path),id);
  else await writeFile(path,bytes);
  console.log(id,n,bytes.length);
}
try{
  const page=await browser.newPage({offline:true});
  for(const name of Object.keys(profiles))await bake(page,name);
  await page.close();
}finally{await browser.close();}
