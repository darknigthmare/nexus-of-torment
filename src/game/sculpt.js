(function () {
  'use strict';
  const NT=window.NT, {Mesh}=NT.Engine;
  const {hypot, cos, sin, PI, abs}=Math;
  const tau=2*PI;
  const unit=(x,y,z)=>{
    const l=hypot(x,y,z)||1;
    return [x/l,y/l,z/l];
  };
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const perp=(t,u)=>{
    let v=cross(t,u);
    if(hypot(...v)<1e-5)v=cross(t,abs(t[0])<.9?[1,0,0]:[0,1,0]);
    return unit(...v);
  };

  // Quatre octets par sommet. Le dernier désigne une finition ou laisse
  // passer le matériau du jeu. Les aplats d'accessibilité ont la priorité.
  const finish={
    iron:1, brass:2, bone:3, skin:4, cord:5, pit:6, cloth:7, glass:8, ash:9, iris:10, optic:11, sclera:12
  };
  class Sculpt {
    constructor(withRange=false){
      this.lo=withRange?[]:null;
      this.v=[];this.i=[];this.paint=[];
      this.ink();
    }
    ink(id='',color=0xffffff){
      this.surface=finish[id]||0;
      this.red=color>>16&255;
      this.green=color>>8&255;
      this.blue=color&255;
      return this;
    }
    vertex(x,y,z,nx,ny,nz,u,v,shade=1){
      this.v.push(x,y,z,nx,ny,nz,u,v);
      this.paint.push(Math.min(255,this.red*shade),Math.min(255,this.green*shade),Math.min(255,this.blue*shade),this.surface);
    }
    // Surface paramétrique. La couture UV est derrière la tête. Les anneaux
    // d'un même point partagent la tangente, même au raccord d'une manche.
    grid(nx,ny,sample,closed=true,reverse=false,st=null){
      const start=this.v.length/8, stride=nx+1;
      if(this.lo)this.coarseGrid(start,nx,ny,closed,reverse);
      const p=new Array(stride*(ny+1));
      for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)
        p[j*stride+i]=sample(closed&&i===nx?0:i,j);
      for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
        const k=j*stride+i, a=p[k];
        const left=p[i?k-1:closed?k+nx-1:k],right=p[i<nx?k+1:closed?k-nx+1:k];
        const lo=p[j?k-stride:k],hi=p[j<ny?k+stride:k];
        const dx=right[0]-left[0],dy=right[1]-left[1],dz=right[2]-left[2];
        const ex=hi[0]-lo[0],ey=hi[1]-lo[1],ez=hi[2]-lo[2];
        let normal=unit(dy*ez-dz*ey,dz*ex-dx*ez,dx*ey-dy*ex);
        if(!normal[0]&&!normal[1]&&!normal[2])normal=a[4]||[0,j?1:-1,0];
        const s=reverse?-1:1;
        this.vertex(a[0],a[1],a[2],s*normal[0],s*normal[1],s*normal[2],
          st?st.u+st.w*i/nx:i/nx,st?st.v+st.h*st.length[j]:j/ny,a[3]);
        if(i===nx||j===ny)continue;
        const b=start+k, r=b+1,t=b+stride;
        if(!a[5])this.i.push(b,reverse?t:r,reverse?r:t);
        if(!p[k+stride][5])this.i.push(r,reverse?t:t+1,reverse?t+1:t);
      }
    }
    // [hauteur, demi-largeur, profondeur, déport X, déport Z, occlusion].
    // deform() déplace la peau elle-même, avant le calcul des normales.
    loft(rows,segments=16,deform){
      const circle=Array.from({length:segments},(_,i)=>{
        const a=tau*(i/segments-.5);
        return [sin(a),cos(a),a];
      });
      this.grid(segments,rows.length-1,(i,j)=>{
        const [y,rx,rz=rx,x=0,z=0,ao=1]=rows[j], [s,c,a]=circle[i];
        const p=[x+rx*s,y,z+rz*c,ao];
        if(!rx&&!rz){p[5]=true;return p;}
        if(deform)deform(p,s,c,a,j);
        return p;
      });
    }
    oval(x,y,z,w,h,d,n=10,bands=6){
      const rows=[[y-h,0,0,x,z,.72]];
      for(let j=1;j<bands;j++){
        const a=PI*j/bands,t=sin(a);
        rows.push([y-h*cos(a),w*t,d*t,x,z,.9-.1*cos(a)]);
      }
      rows.push([y+h,0,0,x,z]);
      this.loft(rows,n);
    }
    // Repère transporté le long du tendon, sans inversion aux coudes.
    tube(path,r=.02,n=7){
      // Mesurer le chemin et son diamètre moyen, au lieu d’attribuer
      // autant de matière à un coude court qu’à toute la sangle du dos.
      let st=null;
      if(this.surface>0&&this.surface<8){
        const length=[0];
        let run=0,area=0;
        for(let i=1;i<path.length;i++){
          const a=path[i-1],z=path[i];
          const d=hypot(z[0]-a[0],z[1]-a[1],z[2]-a[2]);
          run+=d;
          length.push(run);
          area+=d*((z[3]??r)+(a[3]??r))*PI;
        }
        const perimeter=area/Math.max(.0001,run);
        const ratio=1/Math.max(.141,run,perimeter);
        const w=Math.min(.91,.093+perimeter*ratio*.83), h=Math.min(.91,.082+run*ratio*.84);
        st={length,u:.5-w*.5,v:.5-h*.5,w,h:h/Math.max(.0001,run)};
      }
      let axis=[0,0,1];
      const frames=path.map((point,j)=>{
        const a=path[Math.max(0,j-1)],b=path[Math.min(path.length-1,j+1)];
        const t=unit(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
        const v=perp(t,axis);axis=cross(v,t);
        return [axis,v,t];
      });
      this.grid(n,path.length-1,(i,j)=>{
        const [x,y,z,k=r,ao=1]=path[j], [u,v,t]=frames[j];
        if(k===0)return [x,y,z,ao,j?t:t.map(a=>-a),true];
        const a=tau*i/n,rx=k*cos(a),ry=k*sin(a);
        return [x+rx*u[0]+ry*v[0],y+rx*u[1]+ry*v[1],z+rx*u[2]+ry*v[2],ao];
      },true,false,st);
    }
    ring(x,y,z,rx,ry,r,n=18,m=6,plane='xy'){
      const path=[];
      for(let i=0;i<=n;i++){
        const a=tau*i/n,u=rx*cos(a),v=ry*sin(a);
        path.push(plane==='xy'?[x+u,y+v,z]:plane==='xz'?[x+u,y,z+v]:[x,y+u,z+v]);
      }
      this.tube(path,r,m);
    }
    box(x,y,z,w,h,d,bevel=.012,rz=0,ry=0){
      const half=[w*.5,h*.5,d*.5];
      const b=Math.min(bevel,...half.map(x=>x*.72));
      const ca=cos(rz),sa=sin(rz),cy=cos(ry),sy=sin(ry);
      for(let side=0;side<6;side++){
        const axis=side%3,dir=side<3?1:-1,u=(axis+1)%3,v=(axis+2)%3;
        const base=this.v.length/8;
        if(this.lo)this.coarseGrid(base,3,3,false,dir<0);
        for(let j=0;j<4;j++)for(let i=0;i<4;i++){
          const p=[0,0,0],n=[0,0,0];
          p[axis]=dir*(half[axis]-b);n[axis]=dir;
          p[u]=(i>=2?1:-1)*(half[u]-b);
          p[v]=(j>=2?1:-1)*(half[v]-b);
          n[u]=i===0?-1:i===3?1:0;
          n[v]=j===0?-1:j===3?1:0;
          const f=1/hypot(...n);
          const ax=p[0]+b*n[0]*f,ay=p[1]+b*n[1]*f,az=p[2]+b*n[2]*f;
          const q=ax*ca-ay*sa,nq=n[0]*ca-n[1]*sa;
          this.vertex(x+q*cy+az*sy,y+ax*sa+ay*ca,z+az*cy-q*sy,
            (nq*cy+n[2]*sy)*f,(n[0]*sa+n[1]*ca)*f,(n[2]*cy-nq*sy)*f,
            .5+(p[u]+b*n[u]*f)/(2*half[u]),.5+(p[v]+b*n[v]*f)/(2*half[v]));
          if(i<3&&j<3){
            const a=base+4*j+i;
            if(dir>0)this.i.push(a,a+1,a+4,a+1,a+5,a+4);
            else this.i.push(a,a+4,a+1,a+1,a+4,a+5);
          }
        }
      }
    }
    // L'anneau simplifié reprend les sommets du modèle maître, coutures,
    // pigment et poids compris. Il ne faut ni fusionner deux finitions,
    // ni recalculer la pose des poignets à la limite du gros plan.
    coarseGrid(start,nx,ny,closed,reverse){
      const w=nx+1;
      const count=Math.max(closed?4:1,Math.round(nx*.458));
      const rows=Math.max(ny>1?2:1,Math.round(ny*.452));
      const n=Math.min(count,nx);
      for(let j=0;j<rows;j++){
        const a=start+Math.round(j*ny/rows)*w,b=start+Math.round((j+1)*ny/rows)*w;
        let x=0;
        for(let i=1;i<=n;i++){
          const y=Math.round(i*nx/n);
          if(reverse)this.lo.push(a+x,b+x,a+y,a+y,b+x,b+y);
          else this.lo.push(a+x,a+y,b+x,a+y,b+y,b+x);
          x=y;
        }
      }
    }
    compact(gl,source,weights){
      const v=source.vertices, c=source.colors;
      const map=new Uint32Array(c.length/4);
      const points=[], colors=[], indices=[], bones=weights?[]:null;
      for(const src of this.lo){
        if(!map[src]){
          for(let k=src*8;k<src*8+8;k++)points.push(v[k]);
          for(let k=src*4;k<src*4+4;k++)colors.push(c[k]);
          if(bones)bones.push(weights[src]);
          map[src]=points.length/8;
        }
        indices.push(map[src]-1);
      }
      const vertex=new Float32Array(points), name=source.name+'@mid';
      this.removeEmpty(vertex,indices);
      const index=new Uint16Array(indices),paint=new Uint8Array(colors);
      const bone=bones?new Uint8Array(bones):null;
      const mesh=gl?.createVertexArray?new Mesh(gl,vertex,index,name,true,bone,paint):
        {name,vertices:vertex,indices:index,weights:bone,colors:paint,triangles:index.length/3};
      mesh.anchor=source.anchor;
      mesh.midrange=true;
      return mesh;
    }
    removeEmpty(v,index){
      // Une pointe et les coins de l'orbite réunissent plusieurs UV en
      // un seul point. Ignorer ces faces après arrondi à la précision GPU.
      let write=0;
      for(let j=0;j<index.length;j+=3){
        const a=index[j]*8,b=index[j+1]*8,c=index[j+2]*8;
        const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2];
        const u=v[c]-v[a],w=v[c+1]-v[a+1],h=v[c+2]-v[a+2];
        if((y*h-z*w)**2+(z*u-x*h)**2+(x*w-y*u)**2<1e-20)continue;
        index[write++]=index[j];index[write++]=index[j+1];index[write++]=index[j+2];
      }
      index.length=write;
    }
    mesh(gl,name,anchor,weight){
      const vertices=new Float32Array(this.v),colors=new Uint8Array(this.paint);
      const index=this.i;
      this.removeEmpty(vertices,index);
      const indices=vertices.length/8>65535?new Uint32Array(index):new Uint16Array(index);
      let weights=null;
      if(weight){
        weights=new Uint8Array(vertices.length/8);
        for(let i=0;i<weights.length;i++)
          weights[i]=Math.round(255*weight(vertices[i*8],vertices[i*8+1],vertices[i*8+2],i));
      }
      // Pré-calculé hors ligne contre l'ensemble des pièces, y compris
      // les renforts et les câbles. Les diodes gardent leur flux d'origine.
      const packed=NT.Patina?.[name];
      if(packed){
        const ao=atob(packed);
        if(ao.length===Math.ceil(colors.length/8)){
          for(let k=0;k<colors.length;k+=4){
            if(colors[k+3]===8||colors[k+3]>=10)continue;
            const shade=1.-.048*((ao.charCodeAt(k>>3)>>(k&4))&15);
            for(let c=k;c<k+3;c++)colors[c]=Math.round(colors[c]*shade);
          }
        }
      }
      const mesh=gl?.createVertexArray?new Mesh(gl,vertices,indices,name,true,weights,colors):
        {name,vertices,indices,weights,colors,triangles:indices.length/3};
      mesh.anchor=anchor;
      if(this.lo?.length)mesh.mid=this.compact(gl,mesh,weights);
      return mesh;
    }
  }
  NT.Sculpt=Sculpt;
})();
