(function(){
  'use strict';
  const NT=window.NT, M=NT.Math;
  const {Vec3,clamp,smoothstep,mat4,mat4Copy,mat4Multiply,mat4Invert,transformPointMat4,resolveCircleAabb}=M;
  const {abs,sin,cos,min,max,sqrt,hypot}=Math;
  const h=1/90;
  const u=new Vec3(),v=new Vec3(),w=new Vec3(),axis=new Vec3(),basis=new Vec3();
  const turn=mat4(),inverse=mat4(),frame=mat4();
  const place=(point,m)=>transformPointMat4(new Vec3(),point,m);

  // La matrice passe du repère de la cage thoracique au monde. L'écartement
  // des épaules fixe le roulis, même lorsque le personnage tombe à plat.
  function trunk(out,hip,chest,left,right){
    const y=Vec3.sub(chest,hip,u).normalize();
    const z=Vec3.sub(right,left,v).cross(y).normalize();
    const x=Vec3.cross(y,z,w);
    if(x.lengthSq()<.5)return false;
    out[0]=x.x;out[1]=x.y;out[2]=x.z;
    out[4]=y.x;out[5]=y.y;out[6]=y.z;
    out[8]=z.x;out[9]=z.y;out[10]=z.z;
    out[12]=hip.x;out[13]=hip.y;out[14]=hip.z;
    return true;
  }
  // Rotation minimale de la direction d'origine vers l'os simulé. Le
  // pivot est imposé exactement pour empêcher toute dislocation au coude.
  function follow(link){
    const {bone,root,end,bind,local}=link, m=bone.world;
    const a=transformPointMat4(u,local,bind),b=transformPointMat4(v,link.tip,bind);
    b.sub(a).normalize();
    const c=Vec3.sub(end.p,root.p,w).normalize();
    const dot=clamp(b.dot(c),-1,1);
    let r=1+dot;
    Vec3.cross(b,c,axis);
    if(r<1e-6){
      basis.set(abs(b.x)<.92?1:0,abs(b.x)<.92?0:1,0);
      Vec3.cross(b,basis,axis);r=0;
    }
    const l=1/hypot(axis.x,axis.y,axis.z,r);
    const x=axis.x*l,y=axis.y*l,z=axis.z*l,q=r*l;
    const R=turn;
    R[0]=1-2*(y*y+z*z);R[1]=2*(x*y+z*q);R[2]=2*(x*z-y*q);
    R[4]=2*(x*y-z*q);R[5]=1-2*(x*x+z*z);R[6]=2*(y*z+x*q);
    R[8]=2*(x*z+y*q);R[9]=2*(y*z-x*q);R[10]=1-2*(x*x+y*y);
    mat4Multiply(m,R,bind);
    const pivot=transformPointMat4(u,local,m);
    m[12]+=root.p.x-pivot.x;m[13]+=root.p.y-pivot.y;m[14]+=root.p.z-pivot.z;
  }
  function constrain(edge){
    const {a,b,lo,hi,stiff}=edge;
    const d=Vec3.sub(b.p,a.p,u), dist=sqrt(d.lengthSq());
    if(dist<1e-6||dist>=lo&&dist<=hi)return;
    const error=(dist-(dist>hi?hi:lo))*stiff/(dist*(a.inv+b.inv));
    a.p.addScaled(d,error*a.inv);b.p.addScaled(d,-error*b.inv);
  }
  // Projection sur le sol et les AABB du secteur. Les membres posés sur
  // un couvert restent dessus. L'ouverture de la porte reste effective.
  function resolve(p,arena,boxes){
    const {p:x,r,prev}=p,bounds=arena.bounds;
    if(bounds){
      x.x=clamp(x.x,bounds.minX+r,bounds.maxX-r);
      x.z=clamp(x.z,bounds.minZ+r,bounds.maxZ-r);
    }
    let y=(arena.floorHeight?.(x.x,x.z)||0)+r;
    for(const box of boxes){
      const {min:a,max:b}=box;
      if(x.x<a.x-r||x.x>b.x+r||x.z<a.z-r||x.z>b.z+r||x.y>b.y+r||x.y<a.y-r||
         box.tag==='shortcut'&&arena.shortcutOpen)continue;
      if(prev.y>b.y+r-.091||box.tag==='dais')y=max(y,b.y+r);
      else resolveCircleAabb(x,r,a,b);
    }
    if(x.y>y+.0001)return false;
    x.y=y;
    return true;
  }
  class Body {
    constructor(enemy,hit){
      this.enemy=enemy;
      this.time=0;this.bank=0;this.contact=0;this.fade=0;
      this.life=enemy.boss?6.6:enemy.game.input?.touchMode?2.45:3.86;
      this.sector=enemy.game.arena.sector;
      this.attached=[];this.links=[];this.edges=[];this.points=[];
      enemy._pose();
      const {rig,position,visualScale:scale,type,config}=enemy;
      const flying=config.flying;
      const source=hit.direction||Vec3.sub(position,enemy.game.player.position);
      const dir=source.clone?source.clone():new Vec3(source.x,source.y||0,source.z);
      if(dir.lengthXZ()<.01)dir.set(-sin(enemy.yaw),0,-cos(enemy.yaw));
      dir.y=clamp(dir.y,-.35,.31);dir.normalize();
      this.elapsed=enemy.game.time||0;
      const explosive=['grenade','rupture','explosion'].includes(hit.source);
      const heft=enemy.boss?.72:enemy.type==='grinder'?.82:1;
      const force=heft*(explosive?5.36:hit.weapon==='shotgun'?4.18:hit.source==='melee'?3.19:2.28);
      const right=new Vec3(cos(enemy.yaw),0,-sin(enemy.yaw));
      const spin=sin(.7+enemy.age*8.46+position.z*.46);
      const velocity=enemy.velocity.clone().scale(.27);
      if(velocity.length()>2.2)velocity.normalize().scale(2.2);
      const point=(p,r,inv=1,impulse=.65,side=0)=>{
        const dv=velocity.clone().addScaled(dir,force*impulse)
          .addScaled(right,heft*(spin*.236+side*.48));
        dv.y+=explosive?3.15*impulse:(flying?-.44:.55)*impulse;
        const obj={p,prev:p.clone().addScaled(dv,-h),r:r*scale,inv,
          next:new Vec3(),grounded:false};
        this.points.push(obj);
        return obj;
      };
      const tie=(a,b,lo=1,hi=lo,stiff=1)=>{
        const len=a.p.distanceTo(b.p);
        if(len>.001)this.edges.push({a,b,lo:lo*len,hi:hi*len,stiff});
      };
      const link=(bone,local,tip,root,end)=>{
        this.links.push({bone,root,end,bind:mat4Copy(mat4(),bone.world),local,tip});
        tie(root,end);
      };
      // Noyau rigide et deux ceintures d'articulation. Le Chœur, la Cloche
      // et les machines gardent une enveloppe adaptée à leur masse.
      const narrow=type==='cherub', choir=type==='choir', clock=type==='clock';
      const waist=flying?(narrow?-.19:choir?-.42:-.52):rig.legL?.y||enemy.height*.24;
      const high=rig.armL?.y||(narrow?.16:choir?.421:type==='bell'?1.91:enemy.height*.72);
      const chestY=max(waist+.35,high);
      const width=rig.armR?.x||(narrow?.221:choir?.383:clock?.897:enemy.radius*.7);
      const thick=clamp(enemy.radius*(flying?.56:.69),.149,.899);
      this.hip=point(place(new Vec3(0,waist,0),rig.pelvis.world),thick*.92,.66,.145);
      this.chest=point(place(new Vec3(0,chestY,0),rig.spine.world),thick,.51,1.15);
      this.hubs=[this.hip,this.chest];
      const shoulders=[], hips=[];
      for(let i=0;i<2;i++){
        const s=i?1:-1,arm=i?rig.armR:rig.armL,leg=i?rig.legR:rig.legL;
        const shoulder=point(place(arm||new Vec3(s*width,chestY,0),rig.spine.world),
          max(.083,thick*.601),.69,.99+s*spin*.27,s);
        this.hubs.push(shoulder);shoulders.push(shoulder);
        if(leg){
          const thigh=point(place(leg,rig.pelvis.world),thick*.57,.81,.092,-s);
          hips.push(thigh);this.hubs.push(thigh);
        }
      }
      this.shoulders=shoulders;
      if(rig.neck){
        const face=enemy.headParts[0];
        const node=point(place(rig.neck,rig.spine.world),max(.16,face.baseScale.z*.51),.83,
          hit.zone==='head'?2.23:1.41,.4*spin);
        this.head=node;this.hubs.push(node);
      }
      const footY=type==='archdeacon'?-1.31:flying?-.51:max(.15,thick*.81);
      if(!rig.legL){
        // Appui sous le bourdon, l'aube ou le cylindre de la Pointeuse.
        const sole=point(place(new Vec3(0,footY,0),rig.pelvis.world),
          max(.15,thick*.81),1,.073);
        this.hubs.push(sole);
      }
      for(let i=0;i<this.hubs.length;i++){
        for(let j=0;j<i;j++)tie(this.hubs[i],this.hubs[j],1,1,.884);
      }
      trunk(frame,this.hip.p,this.chest.p,shoulders[0].p,shoulders[1].p);
      mat4Invert(inverse,frame);
      for(const bone of rig.bones){
        if(bone===rig.armL||bone===rig.armR||bone===rig.elbowL||bone===rig.elbowR||
          bone===rig.kneeL||bone===rig.kneeR||bone===rig.legL||bone===rig.legR||bone===rig.chain)continue;
        this.attached.push({bone,relative:mat4Multiply(mat4(),inverse,bone.world)});
      }
      for(let i=0;i<2;i++){
        const s=i?1:-1;
        for(const arm of [true,false]){
          const a=arm?i?rig.armR:rig.armL:i?rig.legR:rig.legL;
          const b=arm?i?rig.elbowR:rig.elbowL:i?rig.kneeR:rig.kneeL;
          if(!a)continue;
          const root=arm?shoulders[i]:hips[i];
          const tag=(arm?'arm':'leg')+(i?'R':'L');
          const piece=enemy.parts.find(p=>p.tag===tag);
          const size=piece.baseScale;
          const ankle=arm?null:piece.ankle;
          const tip=ankle||new Vec3(a.x+(arm?-.091*s*size.x:0),arm?
            piece.basePosition.y-size.y*(b?.51:.43):b?.073:.178,arm?size.z*(b?.51:.32):.104*size.z);
          const end=point(place(tip,(b||a).world),ankle?.height||size.x*(b?arm?.26:.315:.44),
            1.22,hit.part===tag?1.683:arm?.81:-.14,s*(arm?1.66:.73));
          if(b){
            const elbow=point(place(b,a.world),size.x*(arm?.336:.381),1.1,hit.part===tag?1.297:arm?.75:-.042,s);
            link(a,a,b,root,elbow);
            link(b,b,tip,elbow,end);
            if(ankle){
              // Le bout de la semelle a son propre appui. Sa liaison avec le
              // genou limite l'extension et évite la rotation libre du pied.
              const toe=new Vec3(ankle.x,ankle.y-size.y*.033,ankle.z+size.z*.731);
              const foot=point(place(toe,ankle.world),size.y*.068,1.3,-.08,s*.4);
              link(ankle,ankle,toe,end,foot);
              tie(elbow,foot,.81,1.21,.87);
              tie(root,foot,.45,1.139,.69);
            }
            // Limite la fermeture excessive et la torsion entre les deux segments.
            tie(root,end,.56,1.092,.76);
            tie(elbow,arm?this.hip:this.chest,.72,1.24,.74);
          }else link(a,a,tip,root,end);
          tie(end,arm?this.hip:this.chest,.626,1.49,.57);
        }
      }
      this.chain=rig.chain?mat4Multiply(mat4(),mat4Invert(inverse,rig.armR.world),rig.chain.world):null;
      this.boxes=(enemy.game.arena.colliders||[]).filter(box=>box.max.x>position.x-10&&box.min.x<position.x+10&&
        box.max.z>position.z-10&&box.min.z<position.z+10);
      // Supprimer les recouvrements de la pose animée avant le premier
      // pas de Verlet. Une botte enfouie ne doit jamais propulser le corps.
      for(const q of this.points)q.next.copy(q.prev).sub(q.p);
      for(let iteration=0;iteration<10;iteration++){
        for(const edge of this.edges)constrain(edge);
        for(const q of this.points)resolve(q,enemy.game.arena,this.boxes);
      }
      for(const q of this.points)q.prev.copy(q.p).add(q.next);
    }
    step(arena){
      let impact=0,contact=this.hip;
      for(const q of this.points){
        const {p,prev,next}=q;
        next.copy(p);
        const vx=p.x-prev.x,vy=p.y-prev.y,vz=p.z-prev.z;
        const drag=q.grounded?.71:.995;
        p.x+=vx*drag;p.y+=vy*.995-12.72*h*h;p.z+=vz*drag;
        prev.copy(next);
        q.drop=-vy/h;
        q.grounded=false;
      }
      for(let i=0;i<5;i++){
        for(const edge of this.edges)constrain(edge);
        for(const q of this.points){
          if(resolve(q,arena,this.boxes))q.grounded=true;
        }
      }
      let energy=0;
      for(const q of this.points){
        const {p,prev}=q;
        if(q.grounded){
          if((q===this.hip||q===this.chest||q===this.head||this.shoulders.includes(q))&&q.drop>impact){
            impact=q.drop;
            contact=q;
          }
          prev.y=p.y-(q.drop>1.3?q.drop*.126*h:0);
          prev.x+=.23*(p.x-prev.x);prev.z+=.23*(p.z-prev.z);
        }
        energy=max(energy,(p.x-prev.x)**2+(p.y-prev.y)**2+(p.z-prev.z)**2);
      }
      if(impact>1.45&&!this.contact){
        this.contact=this.time;
        this.impact(impact,arena,contact.p);
      }
      // Le corps au repos conserve sa dernière pose. Le plafond de durée
      // couvre aussi un bras coincé entre une colonne et le plan incliné.
      if(this.time>2.65||this.contact&&this.time-this.contact>.34&&energy<.00000032)this.sleeping=true;
    }
    impact(speed,arena,point){
      const game=this.enemy.game,player=game.player?.position;
      const heavy=this.enemy.boss||this.enemy.type==='grinder'||this.enemy.type==='bell';
      const floor=arena.floorHeight?.(point.x,point.z)||0;
      const wet=NT.Ruins?.wet(game.renderer,arena,point)??false;
      if(player&&point.distanceToXZ(player)<19){
        game.audio?.foley?.('land',point,player,game.camera?.yaw,heavy,wet,clamp(speed/4,.5,1.3));
      }
      if(!game.particles?.spawn||game.settings?.reducedMotion||game.settings?.reducedFlashes)return;
      const count=wet?9:heavy?7:4;
      for(let i=0;i<count;i++){
        const angle=i*2.39+this.enemy.age;
        const radial=(wet?1.13:.719)+.644*sin(i*.88);
        const up=(wet?1.741:.74)+.446*cos(i*3);
        game.particles.spawn({
          position:new Vec3(point.x,floor+.052,point.z),velocity:new Vec3(cos(angle)*radial,up,sin(angle)*radial),
          life:.169+.106*(i%3),color:wet?0x83a4ab:0x9a8b7b,size:wet?.036:.082,
          gravity:wet?9.8:3.72,drag:1.55,alpha:wet?.393:.209,floorHeight:arena.sector?.floorHeight,shrink:.62,floorBounce:.14
        });
      }
    }
    update(dt,arena){
      this.time+=dt;
      if(this.time>this.life||arena.sector!==this.sector)return false;
      this.bank+=min(dt,.1);
      while(this.bank>=h&&!this.sleeping){
        this.step(arena);
        this.bank-=h;
      }
      this.fade=smoothstep(this.life-.76,this.life,this.time);
      return true;
    }
    pose(){
      const e=this.enemy,rig=e.rig;
      if(!trunk(frame,this.hip.p,this.chest.p,this.shoulders[0].p,this.shoulders[1].p))return;
      for(const {bone,relative} of this.attached)mat4Multiply(bone.world,frame,relative);
      for(const link of this.links)follow(link);
      if(this.chain)mat4Multiply(rig.chain.world,rig.armR.world,this.chain);
    }
    material(source){
      this.palette??=new Map();
      let mat=this.palette.get(source);
      if(!mat){
        const color=Array.from(source.color,n=>n*.68);
        mat=source.clone({color:new Float32Array(color),emissive:0x080304,
          translucency:0,pulse:0});
        this.palette.set(source,mat);
      }
      // La plage négative code la dissolution dans l'emplacement de
      // pulsation existant. Les témoins cessent d'émettre dès la mort.
      mat.pulse=-1-this.fade;
      return mat;
    }
  }

  // Les dépouilles sont purement visuelles. Aucun accès aux files de
  // combat, de progression ou de sauvegarde depuis la simulation de chute.
  function scaleOf(game){
    return game.renderer.effectiveScale??game.renderer.scaled??game.settings.renderScale??1;
  }
  function trim(game,space=0){
    const list=game.fallen, cap=(game.input?.touchMode||scaleOf(game)<.8?2:6)-space;
    while(list.length>cap){
      const oldest=list.findIndex(f=>!f.enemy.boss);
      list.splice(max(0,oldest),1);
    }
  }
  function add(game,enemy,hit){
    if(game.settings.reducedMotion||!enemy.rig||enemy.spawnTimer>0||enemy.teleportAlpha<=.01)return;
    const touch=game.input?.touchMode, far=enemy.position.distanceToXZ(game.player.position);
    if(!enemy.boss&&far>(touch?13:24))return;
    const list=game.fallen??=[];
    if(list.some(f=>f.enemy===enemy))return;
    trim(game,1);
    list.push(new Body(enemy,hit));
  }
  function update(game,dt){
    const list=game.fallen;
    if(!list?.length)return;
    if(game.settings.reducedMotion){list.length=0;return;}
    for(let i=list.length-1;i>=0;i--)if(!list[i].update(dt,game.arena))list.splice(i,1);
    trim(game);
  }
  function draw(game){
    const list=game.fallen;
    if(!list?.length||game.settings.reducedMotion)return;
    const camera=game.camera, renderer=game.renderer;
    trim(game);
    const scale=scaleOf(game),touch=game.input.touchMode;
    const available=(touch||scale<.9?2:4)-(renderer.detailCount??0);
    let budget=scale<.8?0:Math.min(touch?1:2,available);
    for(let i=list.length-1;i>=0;i--){
      const body=list[i],e=body.enemy;
      if(!camera.seesSphere(body.hip.p,e.height+1.6))continue;
      const distance=body.hip.p.distanceToXZ(camera.position);
      body.full=budget>0&&e.hero!==false&&distance<(e.boss?12:6.43);
      body.intermediate=!body.full&&(e.hero||e.intermediate)&&distance<(e.boss?19:11);
      if(body.full)budget--;
      e.draw(renderer,body.elapsed,body);
    }
  }
  NT.Fall={add,update,draw};
})();
