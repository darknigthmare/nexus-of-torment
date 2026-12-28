(function(){
  'use strict';
  const NT=window.NT, {Vec3,mat4}=NT.Math, {modelMatrixBetween}=NT.Engine;
  const {sin,cos,hypot,PI,min,max,abs}=Math, sides=[-1,1];
  // Des pièces déposées ou arrachées côtoient le matériel encore utile. Les
  // distances de couverture et les volumes de collision sont ceux du plan.
  const themes={
    sanctum:{seed:391,drape:'fleshDark',lamp:'ritual',mark:'censer',fluid:.91},
    nave:{seed:752,drape:'bone',lamp:'amber',mark:'suspender',fluid:.79},
    ossuary:{seed:197,drape:'steel',lamp:'cyan',mark:'jaw',fluid:1.04},
    chapel:{seed:611,drape:'flesh',lamp:'ritual',mark:'wicks',fluid:1.18},
    works:{seed:929,drape:'rust',lamp:'amber',mark:'ingot',fluid:.68},
    gallery:{seed:320,drape:'wallDark',lamp:'cyan',mark:'hoist',fluid:1.16},
    heart:{seed:107,drape:'heart',lamp:'cyan',mark:'ventricle',fluid:1.28}
  };
  // Géométries partagées par tous les plans. Les variantes
  // de métal, de chair et d’ivoire restent dans les lots existants.
  function forms(build){
    if(!NT.Sculpt)return {};
    const shapes={};
    const shape=(key,fn)=>{
      const b=new NT.Sculpt();
      fn(b);
      shapes[key]=build(b.mesh(null,key),key);
    };
    shape('castPlate',b=>b.box(0,0,0,1,1,1,.047));
    shape('vaultRib',b=>{
      const profile=[[-.59,.369,.337],[-.562,.427,.445],[-.493,.49,.493],
        [-.462,.513,.517],[-.417,.495,.494],[-.25,.48,.485],[-.051,.473,.489],
        [.186,.491,.496],[.412,.508,.51],[.46,.532,.524],[.516,.513,.493],
        [.555,.457,.451],[.589,.39,.371]];
      b.loft(profile,18,(p,s,c,a,j)=>{
        const knuckle=sin(a*6+.16*j)+.28*sin(a*12-.13*j);
        p[0]*=1.054+.042*knuckle+.063*sin(a*2)**2;
        p[2]*=1.065+.066*sin(a*2)**2+.017*knuckle;
      });
      // Une arête d’os bruni marque la face opposée aux agrafes.
      for(const s of sides)b.tube(profile.map(([y,w,d])=>[s*.192*w,y,-1.051*d]),.039,6);
    });
    shape('staple',b=>{
      b.tube([[-.028,-.242,-.209,.011],[-.02,-.252,-.019,.046],[-.019,-.236,.024,.044],
        [-.017,-.199,.045,.039],[.014,.21,.041,.039],[.012,.259,-.012,.042],[.037,.25,-.218,.014]],0,7);
    });
    shape('meatHook',b=>{
      const hook=[[0,.013,0,.099],[-.027,-.224,0,.077],[-.118,-.382,0,.094],
        [-.228,-.508,0,.12],[-.31,-.681,.018,.14],[-.321,-.825,.022,.149],
        [-.286,-.966,.03,.151],[-.194,-1.081,.029,.147],[-.059,-1.147,.025,.141],
        [.086,-1.161,.019,.13],[.207,-1.141,.007,.109],[.335,-1.068,0,.091],
        [.436,-.941,-.012,.071],[.502,-.785,-.035,.051],[.541,-.59,-.068,.032],[.573,-.398,-.098,0]];
      b.tube(hook,0,12);
      for(const s of sides)b.tube(hook.slice(1,13).map(([x,y,z,r])=>[x,y,z+r*s*.939,r*.106]),0,6);
      b.loft([[-.292,.113],[-.244,.143],[-.151,.147],[-.106,.108],[.066,.118]],14);
    });
    shape('swivel',b=>{
      b.loft([[-.162,0],[-.148,.148],[-.128,.181],[-.089,.245],[-.054,.253],
        [.003,.238],[.083,.192],[.219,.204],[.239,.233],[.268,.228],
        [.317,.136],[.369,.114],[.411,.105],[.427,0]],18);
      for(const [h,r] of [[-.042,.245],[.056,.215],[.182,.203]])
        b.ring(0,h,0,r,r,.021,16,4,'xz');
    });
    // La contreplaque cache l'arrière des brides. La coupe emboutie
    // n'émet que les faces visibles, et les têtes de vis sont ouvertes au dos.
    function shoe(b,x,y,z,width,height,depth){
      b.grid(4,1,(i,j)=>[x+width*[-.5,-.35,0,.35,.5][i],y+(j-.5)*height,
        z+depth*[0,.89,1,.89,0][i]],false);
    }
    function stud(b,x,y,z,w,h,d){
      b.grid(6,1,(i,j)=>{
        const a=tau*i/6,k=j?.58:1;
        return [x+w*cos(a)*k,y+h*sin(a)*k,z+d*j];
      });
      b.grid(6,1,(i,j)=>{
        const a=tau*i/6;
        return [x+w*cos(a)*(j?0:.58),y+h*sin(a)*(j?0:.58),z+d,1,[0,0,1],!!j];
      });
    }
    shape('shutter',b=>{
      for(let j=0;j<6;j++){
        const y=-.404+j*.159,w=.334+(j%3)*.016;
        b.grid(3,3,(i,k)=>{
          const u=i/1.5-1,bevel=Math.max(0,abs(u)-.56);
          return [u*w,y+[-.022,0,.027,.116][k]+bevel*.044,
            [.013,.046,.078,.019][k]-bevel*.041];
        },false);
      }
      for(const s of sides){
        shoe(b,.431*s,0,.021,.097,.988,.05);
        for(const y of [-.358,.358])stud(b,.431*s,y,.059,.028,.021,.027);
        b.grid(1,3,(i,j)=>[.89*(i-.5),s*.468+(j-1.5)*.021,[.021,.067,.067,.021][j]],false);
      }
    });
    shape('clasp',b=>{
      const arc=[[-.47,-.02],[-.437,.072],[-.348,.093],[-.171,.053],
        [.157,.053],[.324,.08],[.424,.076],[.477,-.01]];
      for(const s of sides){
        b.grid(3,7,(i,j)=>[.335*s+[-.079,-.04,.04,.079][i],arc[j][0],
          arc[j][1]+[0,.045,.045,0][i]],false);
        for(const y of [-.36,.346])stud(b,.335*s,y,.122,.102,.049,.043);
      }
      for(const y of [-.281,-.193,.197,.279])
        b.grid(2,3,(i,j)=>[.431*(i-1),y+(j-1.5)*.027,[.026,.082,.082,.026][j]+(i===1?.021:0)],false);
    });
    shape('graft',b=>{
      // Les deux lèvres organiques se referment sous les agrafes du caisson.
      for(const s of sides){
        b.grid(14,5,(i,j)=>{
          const x=i/14,t=j/5;
          const ridge=sin(PI*t),a=x*23.4+t*4.12+s;
          const y=.036+t*(.432+.059*sin(a)+.061*sin(x*12));
          const z=sin(x*PI)*(.02+.057*ridge+.036*sin(a)*ridge+.008*sin(a*3));
          return [x-.5,s*y,z-.011];
        },false,s<0);
        const path=[];
        for(let i=0;i<11;i++){
          const t=i/10,a=t*13+s;
          path.push([t-.5,s*(.184+.08*sin(a)+.036*sin(a*2.15)),.079*sin(PI*t)-.014,
            (.015+.01*sin(a))*sin(PI*t)+.002]);
        }
        b.tube(path,.015,4);
      }
    });
    return shapes;
  }

  function random(seed){
    let state=seed;
    return ()=>((state=Math.imul(state,1664525)+1013904223>>>0) / 4294967296);
  }
  function dress(a){
    const {id,bounds:b,cover,pillars,gate,startPosition}=a.sector;
    const {seed,drape,lamp,mark,fluid}=themes[id];
    const m=a.materials, rng=random(seed), wet=a.water=[];
    const accent=m[lamp],surface=m[drape];
    const part=(type,material,p,s,r,tag)=>a._part(type,material,p,r,s,false,tag);
    const block=(p,s,mat=m.rust,tag=mark,r=null)=>part('cube',mat,p,s,r,tag);
    const pole=(start,end,d,mat,tag,shape='cylinder6')=>{
      const matrix=modelMatrixBetween(mat4(),new Vec3(...start),new Vec3(...end),d);
      a.staticParts.push({mesh:a.meshes[shape],material:mat,matrix,tag});
    };
    const spool=(x,y,z,diameter,length,material,tag=mark,r=null)=>
      part('cylinder8',material,[x,y,z],[diameter,length,diameter],r,tag);
    const stain=(x,z,w,d,k,angle)=>wet.push({x,z,w,d,k:k*fluid,cos:cos(angle),sin:sin(angle)});
    const wire=(points,d,material,tag='cable')=>{
      for(let j=1;j<points.length;j++)pole(points[j-1],points[j],d,material,tag);
    };
    const sling=(a,c,sag,shift,width,mat,tag='cable',steps=10)=>{
      const points=[];
      for(let j=0;j<=steps;j++){
        const t=j/steps,q=4*t*(1-t);
        points.push([a[0]+t*(c[0]-a[0])+shift*sin(PI*t),a[1]+t*(c[1]-a[1])-q*sag,
          a[2]+t*(c[2]-a[2])+shift*sin(PI*t*2)]);
      }
      wire(points,width,mat,tag);
    };
    function debris(x,z,amount){
      for(let i=0;i<amount;i++){
        const angle=rng()*2*PI,dist=rng()**2*1.94+.08;
        const u=x+cos(angle)*dist,v=z+sin(angle)*dist;
        if(abs(u)>b.maxX-.26||abs(v)>b.maxZ-.26)continue;
        const size=.069+.221*rng(),h=size*(.114+.19*rng());
        const mat=[m.rust,m.wallDark,surface,m.steel,m.wallDark][i%5];
        part(i%3?'prism':'cube',mat,[u,a.floorHeight(u,v)+h*.35,v],
          [size,h,size*(.21+.53*rng())],[.1*rng(),angle,.24*rng()-.12],'chip');
      }
    }
    function runOff(x,z,size,angle){
      // La flaque mère et les coulures utilisent le même espace que le sol.
      stain(x,z,size*.88,size*.52,.91,angle);
      for(let j=0;j<4;j++){
        const q=angle+rng()*.775;
        stain(x+cos(q)*size,z+sin(q)*size,size*(.41+rng()),size*(.081+rng()*.29),.43+rng()*.38,q);
      }
    }
    // Tuyauterie sertie et chemins de câble en partie haute, colliers aux
    // jonctions de maçonnerie. Les descentes se confondent avec les piliers.
    for(const s of sides){
      const x=s*(b.maxX-1.08), y=id==='gallery'?10.1:5.09, len=b.maxZ-1.06;
      for(let j=0;j<3;j++){
        const h=y+j*.336,diameter=j===0?.37:.174;
        pole([x,h,-len],[x,h,len],diameter,j===0?surface:j===1?m.rust:m.steel,'main','cylinder8');
        for(let z=-len+2;z<len-1;z+=5.76){
          pole([x,h,z],[x,h,z+.19],diameter+.086,j%2?surface:m.wallDark,'clamp','cylinder8');
          if(j===0)block([x+.124*s,h+.23,z],[.55,.97,.113],m.steel,'clamp');
        }
      }
      for(let z=-len+3;z<len-4;z+=8){
        const toZ=min(len,z+8);
        sling([x,y-.08,z],[x,y+.32,toZ],.6+1.12*rng(),-.84*s,.086,m.wallDark);
        sling([x,y+.19,z],[x,y+.59,toZ],.45+rng()*.54,-.58*s,.048,m.rust);
      }
      // Les faisceaux aériens marquent les travées du plafond.
      for(let j=-1;j<=1;j++){
        const z=j*b.maxZ*.62,side=b.maxX*.81;
        const h=(id==='nave'?12.4:15.81)-rng()*1.41;
        sling([s*.37,h,z],[s*side,h-.4,z+1.11],3.71+rng()*2.2,s*.8,.124,m.wallDark);
        sling([s*.37,h,z],[s*side,h-.4,z+1.11],3.29+rng()*1.25,s*1.18,.073,surface);
        block([.37*s,h,z],[1,.52,.71],m.steel,'junction');
        pole([s*.37,h,z],[s*.37,id==='nave'?16:20,z],.18,m.rust,'junction');
      }
      for(const depth of sides){
        // Évacuations coudées sous les coursives.
        const z=depth*(len-.46),base=a.floorHeight(x,z);
        wire([[x,y+.69,z-depth*1.32],[x,y+.49,z-depth*.32],[x,y+.113,z],[x,base+.5,z],
          [x-s*.32,base+.19,z],[x-s*2.7,base+.19,z]],.344,m.rust,'drain');
        for(let j=0;j<4;j++)spool(x,base+.57+j*.991,z,.481,.124,m.steel,'clamp');
        debris(x-s*2.84,z,14);
        runOff(x-s*2.81,z,3.54,depth<0?.69:-.69);
      }
    }
    for(const [x,z] of pillars||[]){
      const s=x>0?1:-1;
      const base=a.floorHeight(x,z),dx=x-1.032*s;
      wire([[x,base+.26,z],[dx,base+.26,z],[dx,base+3.79,z],[x,base+4.18,z]],.153,m.rust,'riser');
      for(const y of [.68,1.22,2.84,3.65])spool(dx,base+y,z,.201,.116,m.steel,'clamp');
      for(let j=0;j<3;j++)block([dx-s*.072,base+1.392+j*.067,z],[.037,.044,.086],j===2?accent:m.wallDark,'fuse');
      debris(x-s*1.278,z,12);
      runOff(x-s*1.33,z,1.75+rng(),s*.64);
    }
    // Fragments et alimentation juste au pied des couverts. Les câbles
    // intégrés aux faces ne traversent ni les trajets ni les postes d'achat.
    for(const [x,y,z,w,h,d,material] of cover){
      const long=w>d,side=(long?z:x)>0?-1:1;
      const l=max(w,d)*.5,depth=min(w,d)*.5;
      const face=(u,v,t)=>long?[x+u,y+v,z+side*(depth+t)]:[x+side*(depth+t),y+v,z+u];
      const at=(u,v,t)=>long?[x+u,v,z+side*(depth+t)]:[x+side*(depth+t),v,z+u];
      for(const s of sides){
        const [u,,v]=at(s*(l-.16),0,.22);
        debris(u,v,8);
        if(s===1)runOff(u,v,1.81+rng(),long?1.13:0);
        for(let j=0;j<3;j++){
          const q=face((l-.23)*s,(-.295+.381*j)*h,.05);
          pole(q,face((l-.23)*s,(-.295+.381*j)*h,.098),.098,m.steel,'rivet');
        }
      }
      // Chaque face d'extrémité reçoit une grille de refroidissement.
      // L'axe Z de chaque moulage pointe vers l'extérieur. Les attaches ne
      // dépassent jamais les pieds des câbles ni le sommet des collisions.
      const tissue=material==='fleshDark';
      const from=(u,v,t)=>long?[x+u,y+v,z+t]:[x+t,y+v,z+u];
      for(const s of sides){
        part('shutter',tissue?m.rust:m.steel,from(s*(l+.012),.036,0),
          [depth*1.29,h*.57,1],[0,long?s*PI/2:s>0?0:PI,0],'cooler');
        const p=from(s*(l+.014),.036,0);
        block(p,long?[.035,h*.593,depth*1.298]:[depth*1.298,h*.593,.035],m.wallDark,'inset');
        const angle=long?(s>0?0:PI):s*PI/2;
        const panel=(name,mat,u,v,d,width,height,tag)=>part(name,mat,from(u,v,s*(depth+d)),
          [width,height,1],[0,angle,0],tag);
        if(tissue){
          panel('graft',m.flesh,0,.069,0,l*1.772,h*.641,'tendon');
          for(const j of [-2,-1,0,1,2])
            panel('clasp',m.steel,j*l*.25,.06,.021,.143,.486,'staple');
        }else{
          for(const j of sides){
            const u=j*l*.545;
            panel('shutter',material==='steel'?m.rust:m.steel,u,-.25,.007,l*.404,.484,'cooler');
            const p=from(u,-.25,s*(depth+.014));
            block(p,long?[l*.413,.494,.032]:[.032,.494,l*.413],m.wallDark,'inset');
          }
          for(let j=0;j<5;j++){
            const u=(j-2)*.138;
            const size=.225+.087*(j===2?2:j%2);
            const band=from(u,.26,s*(depth+.019));
            block(band,long?[.058,size,.049]:[.049,size,.058],j===2?m.rust:m.steel,'stamp');
          }
        }
        for(const j of sides)
          panel('clasp',material==='steel'?m.rust:m.steel,j*(l-.23),.038,.017,.24,h*.775,'clamp');
      }
      const lift=tissue?.36:.29;
      // Flèche verticale calculée explicitement pour ne pas couper le mur.
      for(let k=0;k<2;k++){
        const path=[];
        for(let j=0;j<=8;j++){
          const t=j/8;
          path.push(face((t*2-1)*(l-.22),-.13-lift*t*(1-t)*4-.075*k,.096+.031*k));
        }
        wire(path,k?.045:.073,k?m.rust:m.wallDark);
      }
      const [u,,v]=at(-l*.6,0,.2);
      const path=[];
      for(let j=0;j<=11;j++){
        const t=j/11;
        const px=u+(long?2.16*t:.54*side*sin(t*PI)),pz=v+(long?.62*side*sin(t*PI):2.22*t);
        path.push([px,a.floorHeight(px,pz)+.036,pz]);
      }
      wire(path,.056,m.wallDark,'conduit');
    }
    // Reflets brefs dans les creux du trajet, irréguliers d'un site à l'autre.
    for(let i=0;i<24;i++){
      const x=(rng()-.5)*b.maxX*1.79,z=(rng()-.5)*b.maxZ*1.68;
      runOff(x,z,1.14+rng()*2.91,PI*rng());
    }
    runOff(startPosition[0]-1.618,startPosition[2]+(startPosition[2]<0?4.6:-4.6),2.43,.67);
    runOff(1.42,gate.position[2]+4.06,4.14,1.19);
    // Signatures de métier. Chaque ensemble est construit autour du décor
    // déjà solide ou suspendu au-dessus de la zone traversable.
    for(const s of sides){
      if(id==='sanctum'){
        // Les brûle-encens d'isolement ont été détournés vers le Nœud.
        for(const z of [-14.45,-1.13,11.67]){
          const x=s*13.9;
          sling([x,7.37,z],[s*7.4,11.4,z+.54],1.61,.51,.069,m.rust);
          spool(x,5.87,z,1.48,1.39,m.wallDark);
          spool(x,6.03,z,1.521,.37,m.flesh);
          for(let j=0;j<10;j++){
            const t=j*PI*.2,dx=cos(t)*.804,dz=sin(t)*.804;
            pole([x+dx,5.39,z+dz],[x+dx,6.862,z+dz],.097,m.steel,mark);
            if(!(j%2))pole([x+dx,6.56,z+dz],[x,7.57,z],.086,m.rust,mark);
          }
          for(const y of [5.26,5.48,6.56,6.82])spool(x,y,z,1.83,.112,m.rust);
          spool(x,5.11,z,.55,.204,m.amber);
          pole([x,7.4,z],[x,13,z],.164,m.steel,mark);
        }
      }else if(id==='nave'){
        // Une nef tendue de fils au-dessus de la ligne des sutures.
        for(let z=-24;z<25;z+=12){
          const x=s*11;
          for(let j=0;j<3;j++){
            const u=x-s*(j*.62+.82);
            sling([x,9.17,z],[u,7.22,z+3.19],1.23,j*.28,.115,m.fleshDark);
            pole([u,7.22,z+3.19],[u,5.26-j*.213,z+3.19],.079,m.rust,mark);
            spool(u,5.328-j*.213,z+3.19,.233,.45,surface);
            part('cone8',m.steel,[u,4.709-j*.213,z+3.19],[.128,.924,.128],[PI,0,0],mark);
          }
          for(let k=0;k<8;k++){
            const y=4.47+k*.361;
            pole([x-s*.47,y,z+.421],[x+s*.21,y+.291,z+.422],.094,m.steel,mark);
          }
        }
      }else if(id==='ossuary'){
        // Les crochets du treuil conservent leurs colliers de contention.
        for(let j=0;j<4;j++){
          const a=.36+j*.69,x=s*15.51*sin(a),z=15.51*cos(a);
          pole([x,7.8,z],[x,19,z],.279,m.rust,mark);
          spool(x,7.411,z,1.109,.832,m.steel);
          for(let k=0;k<7;k++){
            const a=tau*k/7,dx=.687*cos(a),dz=.687*sin(a);
            pole([x+dx*.61,7.33,z+dz*.61],[x+dx,6.21,z+dz],.25,surface,mark);
            pole([x+dx,6.21,z+dz],[x+dx*.75,5.287,z+dz*.75],.182,m.bone,mark);
          }
          spool(x,6.185,z,.54,.162,m.cyan);
        }
      }else if(id==='chapel'){
        // Les cierges sont plantés directement dans le banc de chair.
        const x=s*6;
        for(let i=0;i<26;i++){
          const h=.091+.216*rng(),px=x-1.383+rng()*2.741,pz=6+(rng()-.5)*.753;
          spool(px,2+h*.5,pz,.074,h,m.bone);
          if(i%3===0)part('cone6',m.lantern,[px,h+2.041,pz],[.043,.089,.043],null,mark);
        }
        for(const z of [-15,15]){
          sling([s*6,7.5,z],[s*16,6.3,z],1.36,.71,.37,m.fleshDark);
          wire([[s*6,7.5,z],[s*6.3,8.36,z],[s*11,9,z],[s*11,19,z]],.186,m.steel,mark);
        }
      }else if(id==='works'){
        // Les lingots mal refroidis restent sur les bacs de récupération.
        for(const z of [10,-6]){
          const x=z>0?8*s:16*s,y=z>0?1.817:2.413;
          for(let j=0;j<9;j++){
            const c=(j%3-1)*.551,k=Math.floor(j/3);
            block([x+(z>0?c:0),y+.06+.123*k,z+(z>0?0:c)],[.527,.111,.489],
              j===5?m.rust:m.steel,mark,[0,rng()*.16,0]);
          }
          block([x,y+.42,z],[1,.064,.216],m.rust);
          runOff(x+1.6,z+1.64,1.86,.546);
        }
      }else if(id==='gallery'){
        // Freins et bobines de réserve dans les deux cages d'ascenseur.
        for(const z of [-4.06,4.06]){
          const x=s*8;
          spool(x,7.79,z,1.89,2.081,m.rust,mark,[0,0,PI/2]);
          for(const dx of [-1.17,1.17]){
            spool(x+dx,7.79,z,2.13,.179,m.steel,mark,[0,0,PI/2]);
            spool(x+dx*1.14,7.79,z,.651,.233,m.rust,mark,[0,0,PI/2]);
            pole([x+dx,7.74,z],[x+dx,16,z],.085,m.wallDark,mark);
          }
          for(let i=0;i<8;i++)spool(x-.871+i*.231,7.79,z,1.943,.088,m.wallDark,mark,[0,0,PI/2]);
        }
      }else{
        // Les lignes ombilicales divergent vers le collecteur central.
        for(let j=0;j<5;j++){
          const z=(j-2)*7.77;
          const root=[s*1.6,13.43,z*.13],end=[s*21.73,7.18,z];
          sling(root,end,3.8+j*.393,s*.38,.156,m.fleshDark,mark,13);
          sling([root[0],root[1]-.6,root[2]],[s*21.73,6.58,z],3.09+j*.342,s*.839,.069,m.rust,mark,13);
          pole([s*21.73,7.18,z],[s*21.73,19,z],.191,m.steel,mark);
          spool(s*21.73,6.83,z,.768,.79,m.wallDark);
          spool(s*21.73,6.83,z,.799,.15,m.heart);
        }
      }
    }
  }

  // Empreintes en espace monde. Une carte compacte préparée une seule fois
  // par secteur est partagée avec toutes les variantes de qualité.
  function moisture(patches){
    const mask=new Uint8Array(288*288);
    for(const {x,z,w,d,k,cos:c,sin:s} of patches){
      const size=hypot(w,d),u0=max(0,Math.floor((x+36-size)*4)),u1=min(288,Math.ceil((x+36+size)*4));
      const v0=max(0,Math.floor((z+36-size)*4)),v1=min(288,Math.ceil((z+36+size)*4));
      for(let v=v0;v<v1;v++)for(let u=u0;u<u1;u++){
        const dx=(u+.5)/4-36-x,dz=(v+.5)/4-36-z;
        const t=max(0,1-((dx*c+dz*s)/w)**2-((dz*c-dx*s)/d)**2);
        if(t===0)continue;
        const i=v*288+u;
        mask[i]=min(255,max(mask[i],Math.round(255*Math.sqrt(t)*k)));
      }
    }
    return mask;
  }
  const tau=PI*2;
  function wet(renderer,arena,p){
    const mask=renderer?.moistureMasks?.get(arena?.sector?.id);
    if(!mask)return false;
    const u=Math.floor((p.x+36)*4),v=Math.floor((p.z+36)*4);
    return u>=0&&u<288&&v>=0&&v<288&&mask[v*288+u]>93;
  }
  NT.Ruins={dress,moisture,wet,forms};
})();
