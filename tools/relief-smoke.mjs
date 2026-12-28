import { strict as assert } from 'node:assert';
import { inflateSync,crc32 } from 'node:zlib';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const sw=read('sw.js').toString();
let total=0;
for(const name of ['iron','sutures','grate','receiver','membrane','ivory','hide','weave']){
  const file='assets/'+name+'-relief.png';
  assert(sw.includes("'./"+file+"'"));
  const bytes=read(file);
  assert.equal(bytes.subarray(1,4).toString(),'PNG');
  const width=bytes.readUInt32BE(16);
  assert.equal(width,name==='weave'||name==='hide'?384:512);
  assert.equal(bytes.readUInt32BE(20),width);
  assert.equal(bytes.readUInt16BE(24),0x0806);
  const chunks=[];
  for(let i=8;i<bytes.length;){
    const len=bytes.readUInt32BE(i),type=bytes.toString('ascii',i+4,i+8),end=i+8+len;
    assert.equal(crc32(bytes.subarray(i+4,end)),bytes.readUInt32BE(end),file+' CRC '+type);
    if(type==='IDAT')chunks.push(bytes.subarray(i+8,end));
    else assert(['IHDR','IEND'].includes(type));
    i=end+4;
  }
  const pixels=inflateSync(Buffer.concat(chunks));
  assert.equal(pixels.length,width*(1+4*width));
  const min=[255,255,255,255],max=[0,0,0,0];
  let normals=0,recess=0;
  for(let y=0;y<width;y++){
    let i=y*(4*width+1);
    assert.equal(pixels[i++],0);
    for(let x=0;x<width;x++,i+=4){
      const xy=(pixels[i]-128)**2+(pixels[i+1]-128)**2;
      if(xy>9)normals++;
      if(pixels[i+3]<249)recess++;
      assert(xy<=128*128);
      for(let k=0;k<4;k++){
        min[k]=Math.min(min[k],pixels[i+k]);max[k]=Math.max(max[k],pixels[i+k]);
      }
    }
  }
  assert(normals>width*width*.09&&recess>width*width*.045,file+' relief');
  assert(min.every((v,k)=>max[k]-v>20),file+' canaux constants '+min+' '+max);
  assert.notDeepEqual(min.slice(0,2),min.slice(2));
  total+=bytes.length;
}
assert(total<5*1024*1024);
console.log('OK  Huit cartes RGBA, coordonnées des normales, rugosité et occlusion ·',total,'octets');

const loads=[],uploads=[];
class Image{set src(url){loads.push([url,this]);}}
let next=0,lost=false,unit=-1;
const noop=()=>{};
const gl={TEXTURE0:0,uniform1i:noop,getUniformLocation:noop,
  createTexture:()=>++next,isTexture:()=>true,isContextLost:()=>lost,
  useProgram:noop,activeTexture:u=>unit=u,bindTexture:noop,texParameteri:noop,
  generateMipmap:noop,texImage2D:(...a)=>uploads.push([unit,a.at(-1)])};
const context=vm.createContext({window:{},Image});
for(const f of ['math','engine'])vm.runInContext(read('src/core/'+f+'.js').toString(),context);
const r=Object.assign(Object.create(context.window.NT.Engine.Renderer.prototype),{gl});
r._initIron();r._initRelief();
assert.equal(next,12);
assert.equal(loads.length,12);
assert.equal(r.reliefReady,false);
assert.equal(new Set(uploads.map(([i])=>i)).size,12);
const late=loads.find(([url])=>url.endsWith('iron-relief.png'))[1];
for(const [,img] of loads)if(img!==late)await img.onload();
r.setSectorSurface('nave');
const nave=loads.at(-1)[1];
r.setSectorSurface('ossuary');
const grate=loads.at(-1)[1];
r.setSectorSurface('sanctum');
const iron=loads.at(-1)[1];
const length=uploads.length;
for(const stale of [late,nave,grate])await stale.onload();
assert.equal(uploads.length,length);
assert.equal(r.reliefReady,false);
await iron.onload();
assert.deepEqual(uploads.at(-1),[7,iron]);
assert.equal(r.reliefReady,true);
assert.equal(unit,0);
r.setSectorSurface('nave');
lost=true;
const count=uploads.length;
await loads.at(-1)[1].onload();
assert.equal(uploads.length,count);
assert.equal(r.reliefReady,false);
console.log('OK  Rétablissement du pixel neutre, rechargements A/B/C/A et perte du contexte WebGL.');
