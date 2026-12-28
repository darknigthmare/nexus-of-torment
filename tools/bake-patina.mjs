import { readFileSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

// Occlusion par sommet, en pose neutre. La profondeur de chaque morceau
// est testée contre tout le personnage depuis des directions réparties sur
// la sphère. Le résultat ne retient ni lumière, ni couleur, ni animation.
const dest=new URL('../src/game/patina.js',import.meta.url);
const check=process.argv.includes('--check');
const context=vm.createContext({window:{},atob});
const read=f=>readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8').replaceAll('\r','');
for(const f of ['core/math','core/engine','game/data','game/sculpt','game/anatomy',
    'game/entities','game/armory','game/weapons'])
  vm.runInContext(read(f),context,{filename:f});
vm.runInContext('Math.random=()=>.38',context);
const {Math:M,Engine,Entities:{Enemy},Data,QuarterBosses,WeaponSystem,Anatomy}=context.window.NT;
const {Vec3}=M;
let next=0;
const noop=()=>{};
const gl={createVertexArray:()=>++next,createBuffer:()=>++next,bindVertexArray:noop,
  enableVertexAttribArray:noop,vertexAttribPointer:noop,bindBuffer:noop,bufferData:noop};
const renderer=Object.assign(Object.create(Engine.Renderer.prototype),{gl,batchStatic:null});
renderer.meshes=renderer._createMeshes();
const game={wave:8,time:1.55,difficulty:Data.DIFFICULTIES.red,settings:{renderScale:1},renderer,
  camera:{position:new Vec3(),yaw:0,pitch:0},player:{modifiers:{magazineMul:1}}};
const inventory=new Map();
const geometry=createHash('sha256');
const {min,max,sqrt,abs,floor,ceil,round}=Math;

// Le premier tampon contient les 3 positions et 3 normales en mètres,
// le second les indices d'origine décalés vers le début de la pièce.
function collect(parts){
  const count=parts.reduce((sum,p)=>sum+p.mesh.vertices.length/8,0);
  const pos=new Float32Array(count*6),ids=new Uint32Array(parts.reduce((sum,p)=>sum+p.mesh.indices.length,0));
  const n=new Float32Array(9);
  let length=0,index=0;
  let left=Infinity,low=Infinity,back=Infinity,right=-Infinity,high=-Infinity,front=-Infinity;
  for(const p of parts){
    const {mesh,matrix:m}=p,v=mesh.vertices;
    M.mat3NormalFromMat4(n,m);
    const start=p.start=length;
    for(const i of mesh.indices)ids[index++]=start+i;
    for(let i=0;i<v.length;i+=8){
      const offset=length++*6;
      for(let j=0;j<3;j++){
        pos[offset+j]=m[j]*v[i]+m[j+4]*v[i+1]+m[j+8]*v[i+2]+m[j+12];
        pos[offset+3+j]=n[j]*v[i+3]+n[j+3]*v[i+4]+n[j+6]*v[i+5];
      }
      const x=pos[offset],y=pos[offset+1],z=pos[offset+2];
      left=min(left,x);low=min(low,y);back=min(back,z);
      right=max(right,x);high=max(high,y);front=max(front,z);
      const inv=1/Math.hypot(pos[offset+3],pos[offset+4],pos[offset+5]);
      for(let k=3;k<6;k++)pos[offset+k]*=inv;
    }
    const name=mesh.name;
    p.collect=!!mesh.colors&&!inventory.has(name)&&!['weapon/milled','weapon/cast','weapon/valve','weapon/barrel'].includes(name);
    if(p.collect)inventory.set(name,{size:length-start});
    geometry.update(name+'|'+(length-start)+'|');
    geometry.update(Buffer.from(Uint32Array.from(mesh.indices).buffer));
  }
  // Les fonctions trigonométriques peuvent différer d'un ULP entre systèmes.
  // Une empreinte du centre des cellules évite un test lié à une architecture.
  geometry.update(Buffer.from(Int32Array.from(pos,x=>round(x*10000)).buffer));
  const extent=Math.hypot(right-left,high-low,front-back);
  const cx=.5*(left+right),cy=.5*(low+high),cz=.5*(back+front);
  for(let i=0;i<pos.length;i+=6){pos[i]-=cx;pos[i+1]-=cy;pos[i+2]-=cz;}
  return {count,pos,ids,extent};
}

function bake(id,parts,weapon=false){
  const {count,pos:v,ids,extent}=collect(parts);
  if(check)return;
  const samples=88,side=896,scale=(side-6)/extent;
  const ao=new Float32Array(count),weight=new Float32Array(count);
  const projected=new Float32Array(count*3),depth=new Float32Array(side*side);
  for(let t=0;t<samples;t++){
    const a=2.399963229728653*t,cy=(t+.5)*2/samples-1;
    const h=sqrt(1-cy*cy),ux=Math.cos(a),uz=-Math.sin(a),cx=-uz*h,cz=ux*h;
    const vx=-cy*uz,vy=-h,vz=cy*ux;
    for(let i=0,j=0;i<v.length;i+=6,j+=3){
      projected[j]=(v[i]*ux+v[i+2]*uz)*scale+side*.5;
      projected[j+1]=(v[i]*vx+v[i+1]*vy+v[i+2]*vz)*scale+side*.5;
      projected[j+2]=(v[i]*cx+v[i+1]*cy+v[i+2]*cz)*scale;
    }
    depth.fill(-1e8);
    for(let i=0;i<ids.length;i+=3){
      const a=ids[i]*3,b=ids[i+1]*3,c=ids[i+2]*3;
      const x=projected[a],y=projected[a+1],z=projected[a+2];
      const x1=projected[b],y1=projected[b+1],x2=projected[c],y2=projected[c+1];
      const u1=x1-x,u2=y1-y,v1=x2-x,v2=y2-y;
      const det=u1*v2-u2*v1;
      if(abs(det)<1e-7)continue;
      const w1=projected[b+2]-z,w2=projected[c+2]-z;
      const xmin=ceil(min(x,x1,x2)),xmax=floor(max(x,x1,x2));
      const ymin=ceil(min(y,y1,y2)),ymax=floor(max(y,y1,y2));
      for(let py=ymin;py<=ymax;py++){
        const d=py-y;
        for(let px=xmin;px<=xmax;px++){
          const e=px-x;
          const s=(e*v2-d*v1)/det, r=(u1*d-u2*e)/det;
          if(s<0||r<0||s+r>1)continue;
          const k=py*side+px;
          depth[k]=max(depth[k],z+w1*s+w2*r);
        }
      }
    }
    for(let k=0,i=0,j=0;k<count;k++,i+=6,j+=3){
      const dot=cx*v[i+3]+cy*v[i+4]+cz*v[i+5];
      if(dot<=0)continue;
      weight[k]+=dot;
      // Deux profondeurs voisines compensent la pente des surfaces rasantes.
      const x=projected[j],y=projected[j+1],z=projected[j+2];
      const ix=floor(x),iy=floor(y),index=iy*side+ix;
      const limit=z+.41+.47/max(.105,dot);
      const A=depth[index]>limit?1:0,B=depth[index+1]>limit?1:0;
      const C=depth[index+side]>limit?1:0,D=depth[index+side+1]>limit?1:0;
      const u=x-ix,f=y-iy;
      ao[k]+=dot*((A+(B-A)*u)*(1-f)+(C+(D-C)*u)*f);
    }
  }
  let dark=0,all=0;
  for(const p of parts){
    if(!p.collect)continue;
    const item=inventory.get(p.mesh.name);
    const buf=Buffer.alloc(ceil(item.size/2));
    // Les pièces communes ne reçoivent qu'une fraction de l'ombre du
    // voisinage. La différence de pose ne crée pas de tache permanente.
    const soft=/^(vif|lourd|boot)\/|weapon\/(support|grip|bolt)/.test(p.mesh.name);
    for(let k=0;k<item.size;k++){
      const n=k+p.start;
      const coverage=ao[n]/max(.001,weight[n]);
      const cavity=max(0,(coverage-.036)/.964);
      const value=min(15,round(cavity*(soft?12:weapon?14:16)));
      if(value>=6)dark++;
      all++;
      buf[k>>1]|=value<<((k&1)*4);
    }
    item.data=buf.toString('base64');
  }
  console.log(id,all,'sommets uniques,',dark,'occlus');
}
for(const type of Object.keys({...Data.ENEMIES,...QuarterBosses})){
  const actor=new Enemy(game,type,new Vec3(),{instant:true});
  // Pose de liaison, indépendante du mouvement et du tirage du jeu.
  const parts=[];
  for(const p of actor.parts){
    if(!p.material.depthWrite)continue;
    const mesh=Anatomy.model(renderer,actor,p);
    assert(mesh,type+' '+p.tag);
    const matrix=M.mat4FromTransform(M.mat4(),p.basePosition,p.baseRotation,p.baseScale);
    parts.push({mesh,matrix});
    if(mesh.throat){
      const offset=p.basePosition.clone();
      offset.y=0;
      parts.push({mesh:mesh.throat,matrix:M.mat4FromTransform(M.mat4(),offset,p.baseRotation,new Vec3(1,1,1))});
    }
    if(mesh.fingers)parts.push({mesh:mesh.fingers,matrix});
    if(mesh.boot)parts.push({mesh:mesh.boot,matrix});
  }
  bake(type,parts);
}
const system=new WeaponSystem(game);
system._buildViewRoot=()=>M.mat4Identity(system.rootMatrix);
for(const id of Object.keys(Data.WEAPONS)){
  system.currentId=id;
  system.ensureWeapon(id);
  const parts=[];
  system.drawViewmodel({draw(mesh,matrix,mat){if(mat.depthWrite)parts.push({mesh,matrix});}},0);
  bake('weapon/'+id,parts,true);
}
const hash=geometry.digest('hex');
const name='// Occlusion par sommet. Régénérer avec npm run bake:patina.\n';
if(!check){
  const lines=Array.from(inventory,([id,p])=>'  '+JSON.stringify(id)+':"'+p.data+'"');
  writeFileSync(dest,name+'// '+hash+'\nwindow.NT.Patina={\n'+lines.join(',\n')+'\n};\n');
}
const generated=readFileSync(dest,'utf8').replaceAll('\r','');
assert(generated.startsWith(name+'// '+hash+'\n'),'Moules modifiés, relancer npm run bake:patina');
vm.runInContext(generated,context,{filename:'patina.js'});
const table=context.window.NT.Patina;
assert.equal(inventory.size,Object.keys(table).length);
let total=0;
for(const [id,p] of inventory){
  const data=Buffer.from(table[id],'base64');
  assert.equal(data.length,ceil(p.size/2),id);
  total+=p.size;
}
console.log('OK',inventory.size,'pièces,',total,'sommets avec occlusion en pose de liaison',hash);
