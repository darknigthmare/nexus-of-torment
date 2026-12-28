(function () {
  'use strict';
  const NT=window.NT, {sin,cos,abs,exp,sqrt,max,min,PI,pow}=Math;
  const {smoothstep,clamp}=NT.Math;
  const both=[-1,1], tau=PI*2;
  const oxide=0x5c4336, copper=0xb67649, coal=0x15141a, soot=0x252326, bone=0xccae87;
  const bell=(a,width)=>exp(-((a/width)**2));
  function section(rows,y){
    for(let i=1;i<rows.length;i++){
      const lo=rows[i-1],hi=rows[i];
      if(y<=hi[0]){
        const t=clamp((y-lo[0])/(hi[0]-lo[0]),0,1);
        return lo.map((v,k)=>v+(hi[k]-v)*t);
      }
    }
    return rows.at(-1);
  }
  function rivet(b,x,y,z,r,metal=copper){
    b.ink('pit',0x130f10).oval(x,y,z,r*1.35,r*1.35,r*.47,8,4);
    b.ink('brass',metal).oval(x,y,z+r*.23,r,r,r*.75,8,4);
  }
  function conduit(b,path,r,n=13){
    b.ink('cord',0x37201c).tube(path,r,9);
    for(let j=1;j<path.length;j++){
      const a=path[j-1],d=path[j];
      const count=max(1,Math.round(Math.hypot(d[0]-a[0],d[1]-a[1],d[2]-a[2])*n));
      const at=t=>[a[0]+(d[0]-a[0])*t,a[1]+(d[1]-a[1])*t,a[2]+(d[2]-a[2])*t];
      for(let i=0;i<count;i++){
        b.ink('brass',i%5===1?0x62402f:0x93492d).tube([at((i+.16)/count),at((i+.65)/count)],r*1.1,8);
      }
    }
  }

  // Les deux valves du Suturé ont une vraie séparation longitudinale.
  // Les rivets et chaque point de fil sont inscrits sur le même profil.
  const porcelain=[
    [-.49,.018,.05,.31],[-.44,.144,.158,.27],[-.36,.231,.267,.175],
    [-.29,.307,.33,.13],[-.19,.379,.391,.089],[-.07,.433,.443,.053],
    [.07,.458,.478,.02],[.2,.434,.467,.008],[.31,.378,.419,-.006],
    [.393,.299,.346,-.01],[.454,.201,.244,-.015],[.491,.094,.131,-.016],[.504,0,0,0]
  ];
  const seam=y=>.014*sin(y*13)+.008*sin(y*39)+.012*y;
  function shellZ(x,y){
    const [,w,d,z]=section(porcelain,y),s=clamp((x-seam(y))/max(.001,w),-1,1);
    return z+d*sqrt(max(0,1-s*s))-.022*bell(abs(x)-.21,.145)*bell(y-.025,.1);
  }
  function porcelainMask(b,flat){
    const rows=flat?
      [[-.47,.04,.05,.39],[-.36,.25,.2,.26],[-.29,.365,.36,.1],[.15,.42,.467,.014],[.31,.4,.42,-.01],[.39,.31,.32,0],[.44,.05,.08,0]]:
      porcelain;
    b.ink('pit',0x201617).loft([[-.498,.055,.05,0,.295],[-.4,.206,.28,0,.108],
      [-.23,.331,.377,0,.049],[.04,.43,.439],[.23,.41,.42],[.4,.252,.283],[.48,0]],28);
    for(const side of both){
      const shape=(y,t,depth=0)=>{
        const [,w,d,z]=section(rows,y);
        const a=t*PI;
        const lip=.008+.005*bell(y+.15,.08);
        let x=side*(lip+(w-depth)*sin(a))+(flat?0:seam(y))*cos(a);
        let h=y;
        if(flat)h+=.12*abs(sin(a))*smoothstep(-.24,-.48,y);
        let f=z+(d-depth)*cos(a);
        if(!flat)f-=.022*bell(abs(x)-.21,.145)*bell(y-.025,.1)*max(0,cos(a));
        const ao=.52+.48*smoothstep(0,.068,t);
        return [x,h,f,ao];
      };
      const count=flat?23:36, n=flat?20:28;
      b.ink('bone',flat?0xc0ad8e:0xd9c4a0);
      b.grid(n,count,(i,j)=>shape(rows[0][0]+(rows.at(-1)[0]-rows[0][0])*j/count,i/n),false,side<0);
      b.ink('bone',0x8e674b);
      b.grid(1,count,(i,j)=>shape(rows[0][0]+(rows.at(-1)[0]-rows[0][0])*j/count,0,i*.029),false,side>0);
      // Cerclage et pivots ancrés aux tempes.
      b.ink('iron',soot).tube([[side*.392,.048,0],[side*.481,.048,0]],.112,15);
      b.ink('brass',oxide).ring(side*.481,.048,0,.099,.098,.021,18,6,'yz');
      b.ink('iron',0x413935).oval(side*.485,.048,0,.039,.096,.096);
      b.ink('brass',copper).oval(side*.521,.048,0,.017,.041,.041);
      const strap=[];
      for(let j=0;j<=19;j++){
        const a=PI*j/19;
        strap.push([side*(.015+.437*sin(a)),.154+.351*cos(a),-.06+.046*sin(a)]);
      }
      b.ink('iron',oxide).tube(strap,.021);
      if(flat){
        b.ink('iron',0x392b27).tube([[side*.036,-.461,.449],[side*.252,-.33,.372],[side*.4,-.23,.17],[side*.454,.29,.12],[side*.24,.439,.205],[0,.46,.217]],.026);
      }else{
        for(let i=0;i<5;i++){
          const a=(i+.28)*.53;
          const [,w,d,z]=section(rows,.18+.18*cos(a));
          rivet(b,side*w*.84,.18+.18*cos(a),z+d*.55,.017,oxide);
        }
        // Fêlures courtes et irrégulières, ancrées à la courbure de la joue.
        for(let i=0;i<7;i++){
          const line=[];
          for(let j=0;j<=9;j++){
            const y=-.34+i*.113+j*.011+.008*sin(i*7+j*3);
            const x=side*(.068+j*.021+.01*sin(j*4+i));
            line.push([x,y,shellZ(x,y)+.001,.0035*(1-j/10)]);
          }
          b.ink('pit',0x44291d).tube(line,0,4);
        }
      }
    }
  }
  function lacing(b,flat){
    const profile=y=>flat?.467+.017*cos(y*8):shellZ(0,y);
    const line=[];
    for(let i=0;i<=36;i++){
      const y=-.453+i*.0246;
      line.push([flat?0:seam(y),y,profile(y)-.005,.014]);
    }
    b.ink('pit',0x240807).tube(line,.01);
    for(let i=0;i<(flat?5:9);i++){
      const y=-.366+i*(flat?.17:.096);
      const offset=flat?0:seam(y),k=(flat?.075:.068)+.007*cos(i*3);
      const wire=[];
      for(const s of both){
        const x=offset+s*k, h=y+s*(.014+.014*sin(i*5));
        const z=flat?profile(h)-.007:shellZ(x,h);
        b.ink('pit',0x1f0f09).oval(x,h,z,.031,.028,.011);
        b.ink('brass',oxide).ring(x,h,z+.007,.023,.022,.006,11,5);
        const anchor=[[x,h,z-.021],[x,h,z+.012],[offset+s*.042,y+s*.012,profile(y)+.026]];
        if(s<0)wire.push(...anchor,[offset,y+.009,profile(y)+.034]);
        else wire.push(...anchor.reverse());
      }
      b.ink('cord',flat?0x492f20:0x421111).tube(wire,flat?.0135:.0098,9);
      if(!flat){
        for(let j=0;j<2;j++){
          const path=[];
          for(let k=0;k<=25;k++){
            const t=k/25,x=offset+(t-.5)*.084;
            const a=t*24.6+j*PI;
            path.push([x,y+.012*(2*t-1)+.009*sin(PI*t)+.009*sin(a),
              profile(y)+.026+.008*sin(PI*t)+.009*cos(a),.0029]);
          }
          b.ink(j?'brass':'iron',j?0xa6693e:0x481314).tube(path,.003,4);
        }
      }
      if(i===2||i===6){
        b.ink('cord',0x360f0c).tube([[offset,y,profile(y)+.03],[offset+.043,y-.035,profile(y)+.054],[offset+.06,y-.122,profile(y)+.073,.003]],.008);
      }
    }
  }

  // Les orbites, les joues, la bouche et les fosses nasales sont modelées
  // sur la surface du crâne. Chaque arcade se retourne vers le creux.
  // Réseau radial. Le bord rejoint la paupière ou la douille. L'UV
  // vertical mesure la distance à la pupille, y compris à mi-distance.
  function lens(b,x,y,z,w,h,d,color,optic=false,slope=0,n=20){
    const steps=n<14?4:6;
    b.ink(optic?'optic':'iris',color).grid(n,steps,(i,j)=>{
      const t=j/steps,a=-tau*i/n;
      const r=sin(t*1.41),u=r*cos(a),v=r*sin(a);
      if(!j)return [x,y,z+d,1,[0,0,1],true];
      return [x+w*u,y+h*v,z+slope*u+d*cos(t*1.41)];
    });
  }
  // Les trois surfaces se rencontrent aux mêmes coordonnées anatomiques.
  // Le dôme est inscrit dans le globe. Les plis des paupières passent devant
  // sa périphérie au lieu de porter le disque de l'iris en applique.
  function orbit(id,s){
    const prelate=id==='archdeacon',fanged=id==='cherub',twin=id==='twin';
    const center=twin?.196:prelate?.179:fanged?.183:.181;
    const hx=twin?.098:prelate?.105:.11;
    const slope=twin?.14:prelate?.067:fanged?.194:.146;
    const y0=(twin?.083:prelate?.082:fanged?.074:.068)+s*.002;
    const radius=twin?.021:prelate?.043:fanged?.048:.036;
    const irisX=center-(twin?0:.007);
    const globe=(x,y)=>{
      const u=(x-center)/hx,v=(y-y0)/hx;
      return (twin?.394:prelate?.369:.376)-.049*u-.054*u*u-.051*v*v;
    };
    const rim=(u,d)=>{
      const x=center+hx*u;
      const weight=pow(max(0,1-u*u),.69);
      const width=d>0?(twin?.014:prelate?.03:fanged?.044:.032):(twin?.019:prelate?.036:fanged?.048:.038);
      const arch=width*weight*(d>0?1.-.18*u:1.+.21*u);
      const y=y0+slope*hx*u+d*arch-.005*u*u-.0025*weight;
      return [s*x,y,globe(x,y),weight];
    };
    return {y0,radius,irisX,globe,rim};
  }
  function cornea(b,id,s,color){
    const {irisX,y0,radius,globe}=orbit(id,s);
    const n=id==='choir'?12:24,m=id==='choir'?4:6;
    b.ink('iris',color).grid(n,m,(i,j)=>{
      const angle=-tau*i/n,q=j/m,r=sin(1.47*q);
      const x=irisX+radius*r*cos(angle),y=y0+radius*r*sin(angle)*.925;
      const z=globe(x,y)+.0018+.0082*(1-r*r);
      return [s*x,y,z,1,[0,0,1],!j];
    },true,s<0);
  }
  function skull(b,id,lidsOnly=false){
    const singing=id==='choir', fanged=id==='cherub', twin=id==='twin', prelate=id==='archdeacon';
    const rows=[
      [-.505,.018,.036,.275],[-.47,.128,.145,.213],[-.411,.184,.236,.149],
      [-.324,.274,.32,.076],[-.247,.303,.366,.036],[-.14,.31,.392,.018],
      [-.057,.37,.407,.006],[.046,.39,.441,0],[.174,.392,.457,-.01],
      [.257,.391,.438,-.017],[.348,.342,.397,-.037],[.417,.256,.324,-.049],
      [.476,.153,.213,-.04],[.51,.031,.048,-.034],[.514,0,0,-.026]
    ];
    // Chaque accessoire utilise la même fonction de profondeur que le visage.
    // Les cavités orbitaires et les sillons sont des creux de la peau.
    const cheekWidth=y=>(twin?.58*max(.016,y+.5)+.52:fanged?1.062:singing?1.017:.989);
    const profile=y=>{
      const [,w,d,z]=section(rows,y);
      return [y,w*cheekWidth(y),d,0,z];
    };
    const eyeLine=x=>twin?.056+.14*x:prelate?.074+.044*x:fanged?.027+.225*x:.039+.16*x;
    const eyeWidth=twin?.027:prelate?.051:fanged?.067:.053;
    const relief=(x,y)=>{
      const u=abs(x),o=y-eyeLine(u),eyelid=bell(u-.186,.113);
      const eye=eyelid*bell(o,eyeWidth), brow=eyelid*bell(o-.074,.056);
      const temple=bell(u-.342,.066)*bell(y-.113,.114);
      const malar=bell(u-.253,.09)*bell(y+.061+u*.098,.078);
      const jaw=bell(u-.202,.113)*bell(y+.226,.085);
      const browBone=bell(y-.17+.18*u,.063)*bell(u-.154,.162);
      const root=bell(u,.058)*bell(y-.055,.113);
      const nostril=bell(u-.041,.024)*bell(y+.084,.038);
      const arch=bell(y+.056,.086)*bell(u,.071);
      const chin=bell(u,.093)*bell(y+.39,.079);
      const fold=bell(u-.091+.46*(y+.123),.016)*bell(y+.174,.113);
      const crack=bell(u-.171+.42*(y+.09),.008)*bell(y+.087,.116);
      const wound=bell(u,.118)*bell(y+.275,.124);
      const pout=bell(u,.125)*bell(y+.207,.079);
      const mouth=bell(y+.227+.19*u,.018)*bell(x,.128);
      const seam=twin?bell(u,.016+.013*cos(y*14))*bell(y+.04,.418):0;
      const cranium=.004*sin(19*x+17*y)*cos(16*y)+.0023*sin(46*x-16*y);
      let z=.056*browBone+.04*brow+.059*malar-.072*temple-.089*jaw+.04*chin-.19*eye-.012*crack+cranium;
      if(twin)z+=.129*bell(u,.077)-.137*seam-.071*pout;
      else{
        z+=.064*root+.097*arch-.049*nostril-.021*fold;
        if(prelate)z+=.048*pout-.025*mouth+.023*chin+.019*bell(u,.022)*bell(y+.073,.058)+
            .014*bell(u-.068,.027)*bell(y+.089,.031)+.008*bell(u-.021,.011)*bell(y+.16,.038);
        else z-=wound*.279;
      }
      const darkness=.83*eye+.37*jaw+.41*temple+.26*fold+.32*crack+.38*seam+
        (twin?0:.73*nostril+(prelate?.86*mouth:.85*wound));
      return [z,clamp(.895-darkness+.12*y+.13*malar,.043,1)];
    };
    const front=(x,y)=>{
      const [,w,d,,z]=profile(y),c=sqrt(max(0,1-(x/max(.002,w))**2));
      return z+d*c+relief(x,y)[0]*smoothstep(0,.68,c);
    };
    function eyelid(s,dir){
      // Bord mucocutané, épaisseur de la paupière et sillon de l'orbite.
      const {globe,rim}=orbit(id,s);
      const side=dir*s<0;
      const base=b.v.length/8;
      b.ink('bone',dir>0?0xc0a384:0xac8867).grid(22,6,(i,j)=>{
        const u=i/11-1,[x,y,z,t]=rim(u,dir);
        const q=j/6;
        const X=x+s*.017*u*q,H=y+dir*(.009+(dir>0?.066:.044)*t)*q;
        const root=front(X,H);
        const pad=dir>0?.021:.014;
        const top=max(z+.008+t*.006,front(x,y)-.003);
        const skin=top*(1-q)+(root-.009)*q;
        const lid=max(globe(abs(X),H)+.009,root-.004,skin);
        const depth=q===1?root-.01:lid+t*pad*sin(q*PI*1.26);
        const shade=[.37,.79,.915,.852,.63,.52,.76][j];
        return [X,H,depth,shade*(.69+.31*t)];
      },false,side);
      const edge=[];
      for(let i=0;i<=18;i++){
        const [x,y,z,t]=rim(i/9-1,dir);
        edge.push([x,y,max(z+.008+t*.006,front(x,y)-.003),.003+.003*t]);
      }
      b.ink(dir>0?'pit':'skin',dir>0?0x291716:0x793f30).tube(edge,.004,5);
      // Uniquement les sommets de la paupière supérieure de la visière.
      // Le pli et les deux canthus restent solidaires du crâne.
      if(dir<0)return;
      const hem=base+23*7;
      upper.push([base,hem,b.v.length/8]);
    }
    const upper=[];
    if(lidsOnly){
      for(const s of both)eyelid(s,1);
      return (x,y,z,k)=>{
        for(const [first,hem,end] of upper){
          if(k<first||k>=end)continue;
          const i=k<hem?(k-first)%23:Math.floor((k-hem)/6);
          const u=k<hem?i/11-1:i/9-1;
          const v=k<hem?Math.floor((k-first)/23)/6:0;
          return pow(max(0,1-u*u),.69)*(1-smoothstep(0,.969,v));
        }
        return 0;
      };
    }
    // Concentrer les anneaux sur les traits du visage.
    const height=singing?33:prelate?49:51;
    const loft=Array.from({length:height+1},(_,i)=>profile(i===height?.514:-.505+i/height*1.019));
    b.ink('bone',fanged?0xc1a586:twin?0xdcc8b0:0xc2ac93);
    b.loft(loft,singing?40:prelate?74:76,(p,s,c)=>{
      const [z,shade]=relief(p[0],p[1]),f=smoothstep(0,.68,c);
      p[2]+=z*f;
      p[3]=(.78+.18*c)*(1-f)+shade*f;
    });
    for(const s of both){
      // Amande dissymétrique, bordure de l'orbite et rainures maxillaires.
      const {globe,rim}=orbit(id,s);
      const vitreous=prelate?0xb7a58d:fanged?0x966d52:singing?0x421f14:0x2d0e08;
      b.ink('sclera',vitreous).grid(singing?12:20,6,(i,j)=>{
        const u=(singing?i/6:i/10)-1;
        const [x,y]=rim(u,-1),h=y+(rim(u,1)[1]-y)*j/6;
        return [x,h,globe(abs(x),h)];
      },false,s<0);
      if(!singing){
        eyelid(s,-1);
        // Plis malaires, plus courts à la tempe.
        for(let k=0;k<2;k++){
          const fold=[];
          for(let j=0;j<=13;j++){
            const t=j/13,[x,y]=rim(-.89+1.86*t,-1);
            const X=x+s*(.004+.019*k)*t,H=y-(.045+.023*k)*(.51+.49*sin(PI*t))-.003*cos(9*t+s);
            fold.push([X,H,front(X,H)-.003,(.008-.0015*k)*sin(PI*t)+.002,.57+.31*t]);
          }
          b.ink('bone',k?0x8e6e52:0xb09273).tube(fold,.009,5);
        }
        for(let i=0;i<4;i++){
          const path=[];
          for(let j=0;j<=8;j++){
            const y=-.049-i*.034-j*.012+.004*cos(9*j+s+i);
            const x=s*(.166+.012*i+.011*j+.004*sin(4*i+j));
            path.push([x,y,front(x,y)+.001,.0035*(1-j/9)]);
          }
          b.ink('pit',0x592f1f).tube(path,.003,4);
        }
      }
      if(!prelate)cornea(b,id,s,twin?0xff8621:singing?0xff4314:0xc5531e);
      if(!twin){
        // Ailes ajourées autour de la cloison du masque.
        const nostril=(t,h)=>{
          const x=s*(.043-.024*t+.021*h*sin(PI*t)),y=-.109+.059*t-.009*h;
          return [x,y,front(x,y)+.003+.008*abs(h),.73+.16*h];
        };
        b.ink('pit',0x200f08).grid(5,9,(i,j)=>nostril(j/9,(i-2.5)*.4),false,s===-1);
        if(!singing){
          const line=[];
          for(let i=0;i<=10;i++)line.push([...nostril(i*.1,1).slice(0,3),.002+.008*sin(PI*i/10)]);
          b.ink('bone',0x926845).tube(line,.011,5);
        }
      }
      if(singing){
        b.ink('brass',oxide).tube([[s*.29,.064,0],[s*.454,.051,-.01]],.085,10);
        b.ink('iron',0x473326).tube([[s*.376,.01,-.012],[s*.391,-.031,-.23],[s*.213,-.086,-.319],
          [0,-.052,-.217]],.047,7);
        continue;
      }
      // Plaques latérales, attaches et câbles occipitaux.
      b.ink('iron',soot).tube([[s*.312,.022,-.079],[s*.421,.037,-.063]],.091,16);
      b.ink('brass',oxide).ring(s*.416,.035,-.063,.089,.092,.017,16,6,'yz');
      b.ink('brass',copper).oval(s*.436,.035,-.063,.019,.057,.048);
      const edge=[];
      for(let j=0;j<=18;j++){
        const a=PI*j/18;
        edge.push([s*(.026+.382*sin(a)),.026+.479*cos(a),-.061-.116*sin(a)]);
      }
      b.ink('iron',soot).tube(edge,.02,6);
    }
    if(twin){
      const crack=[];
      for(let i=0;i<36;i++){
        const y=-.495+i*.028;
        crack.push([.004*sin(25*y),y,front(0,y)+.071,.009+.019*bell(y-.171,.161)]);
      }
      b.ink('pit',0x130809).tube(crack,.012,8);
      return;
    }
    if(!prelate){
      b.ink('pit',0x120605).oval(0,-.262,.273,.144,.139,.064,16,10);
      // Marges alvéolaires. Chaque racine est enfoncée dans la gencive
      // correspondante, pondérée sur le palais ou sur la mandibule.
      for(const s of both){
        const edge=[];
        for(let i=-7;i<=7;i++){
          const x=i*.025,z=(s>0?.396:.38)-.00137*i*i;
          const y=s>0?-.149+.006*cos(i*1.7):-.392+.006*cos(i*.53)+.00085*i*i;
          edge.push([x,y,z,.029-.008*abs(i/7),.76+.174*cos(i*4)]);
        }
        b.ink('skin',s>0?0x542019:0x471817).tube(edge,.027,singing?5:9);
      }
    }
    for(let i=-5;i<=5;i++){
      const x=.026*i+.0017*cos(2*i+1),z=.407-.0016*i*i;
      if(prelate)continue;
      const upper=-.162+.008*cos(i*1.7);
      const h=.057+.013*cos(i*3)+.011*bell(abs(i)-3,.81);
      b.ink('bone',i%2?0xa38a63:0xd1b091);
      b.tube([[x,upper+.021,z-.014,.014],[x,upper-.003,z+.007,.012],
        [x,upper-.71*h,z+.014,.013],[x+.003*sin(24*i),upper-h,z+.018,.006],
        [x+.003*sin(24*i),upper-h-.003,z+.017,0]],.02,7);
      b.tube([[x,-.391,z-.029,.017],[x,-.362,z-.017,.014],
        [x,-.345+.009*cos(i),z,.011],[x,-.314+.011*cos(3*i),z+.004,0]],.015,6);
    }
    if(prelate){
      const mouth=i=>{
        const u=(i-16)/16,x=.143*u,t=1-u*u;
        const y=-.223-.02*u*u-.002*bell(x,.026)+.003*bell(abs(x)-.039,.02)+.005*u;
        return [x,y,front(x,y)+.029*t,t];
      };
      // Lèvres de porcelaine rabotées. Le sillon et les commissures
      // s'enfoncent dans le visage au lieu de flotter devant la mâchoire.
      b.ink('pit',0x160b0a).grid(32,3,(i,j)=>{
        const [x,y,z,t]=mouth(i),v=(j-1.5)*.007;
        return [x,y+v*t,max(z,front(x,y+v*t))+.004];
      },false);
      for(const s of both){
        b.ink('bone',s<0?0xb69b77:0xad8460).grid(32,5,(i,j)=>{
          const [x,y,z,t]=mouth(i),q=j/5,h=y+s*(.006+.026*q)*sqrt(t);
          const volume=(.008-.006*q+.013*sin(PI*q)+.0016*cos(138*x)*sin(PI*q))*t;
          return [x,h,max(front(x,h)-.004,z*(1-q)+front(x,h)*q)+volume-.008*q,.64+.34*sin(q*PI)];
        },false,s<0);
        b.ink('brass',oxide).tube([[s*.317,.076,.235,.011],[s*.343,.227,.163,.021],
          [s*.272,.394,.153,.022],[s*.126,.499,.075,.016],[s*.03,.528,.086,0]],.02,9);
        // Les incrustations suivent les arcades, épousent la tempe et
        // se terminent en pointe avant le bord intérieur de l'orbite.
        const inlay=[];
        for(let j=0;j<20;j++){
          const t=j/19,x=s*(.038+.291*t);
          const y=.171+.052*sin(PI*t)+.011*t-.055*t*t;
          const width=.004+.012*sin(PI*t)**.62;
          inlay.push([x,y,front(x,y)-.005,width,.83+.14*t]);
        }
        b.ink('brass',0x8f6039).tube(inlay,.014,7);
      }
      const mitre=[];
      for(let j=0;j<16;j++){
        const y=.161+.021*j;
        mitre.push([0,y,front(0,y)+.002,.007+.018*sin(j*PI/15)+.014*bell(y-.294,.053)]);
      }
      mitre.push([0,.508,.095,.023],[0,.512,-.067,.023],[0,.415,-.286,.021]);
      b.ink('brass',copper).tube(mitre,.02,8);
      const gem=front(0,.29)+.041;
      b.ink('brass',oxide).ring(0,.29,gem,.024,.036,.009,14,5);
      b.ink('glass',0x105567).oval(0,.29,gem+.008,.017,.028,.016);
    }
  }
  // Le Contremaître a la tête d'une poche de coulée. Les évents
  // suivent la pente du bec, devant les poulies du portique.
  function foundry(b){
    const rows=[[-.484,0,0,0,.24],[-.441,.246,.332,0,.151],[-.399,.324,.391,0,.114],
      [-.232,.373,.459,0,.068],[-.185,.392,.454,0,.059],[.056,.424,.457,0,.038],
      [.317,.475,.436],[.396,.494,.459],[.437,.456,.415],[.455,.384,.339],[.445,0]];
    const square=t=>Math.sign(t)*pow(abs(t),.67);
    b.ink('iron',0x59473b).loft(rows,32,(p,s,c,a,k)=>{
      const [,x,z,,d=0]=rows[k];
      p[0]=x*square(s);
      p[2]=z*square(c)+d;
      p[3]=.81+.057*sin(14*a)-.23*bell(p[1]+.021,.17);
    });
    for(const side of both){
      const x=side*.428;
      b.ink('brass',oxide).tube([[x,.238,-.172],[side*.541,.251,-.179],[side*.547,.272,.116]],.066,12);
      b.ink('iron',soot).ring(side*.522,.171,.067,.12,.143,.032,20,7,'yz');
      b.ink('iron',0x433730).box(side*.462,.108,-.14,.11,.44,.468,.033,side*-.15);
      for(let j=0;j<4;j++)b.ink('brass',0x885437).box(side*.511,.253-j*.062,-.117,.076,.031,.321,.008,side*-.15);
      b.ink('bone',0xa38361).grid(7,11,(i,j)=>{
        const u=i/7,v=j/11;
        const radius=.133+.081*v+.034*bell(v-.336,.157);
        const x=(.221+.033*v+radius*u)*side;
        const y=-.391+.778*v-.11*(1-u)*pow(1-v,4);
        const z=.535-.212*u*u+.035*v-.086*bell(v-.591,.315);
        return [x,y,z,.73+.22*v-.183*bell(v-.437,.037)];
      },false,side<0);
      b.ink('brass',0xb87840).tube([[side*.227,-.46,.528],[side*.245,-.183,.494],
        [side*.258,.245,.512],[side*.279,.396,.543]],.021,8);
      for(const j of [0,1,2,3,4]){
        const v=j/4,y=-.365+.682*v;
        rivet(b,side*(.292+.062*v),y,.493-.061*bell(v-.589,.321),.022,0x966434);
      }
    }
    b.ink('iron',0x302a25).box(0,.348,.159,.966,.119,.791,.05);
    b.ink('brass',0x996342).box(0,.375,.541,.889,.087,.078,.016);
    for(let i=-5;i<=5;i++)rivet(b,.075*i,.376,.586,.014);
    for(let i=0;i<5;i++){
      const y=-.371+.044*i,z=.535+i*.011;
      b.ink('pit',0x130c0a).box(0,y,z-.013,.454,.047,.046,.006);
      b.ink('iron',i%2?0x594139:0x735033).box(.014*sin(3*i),y,z,.42-.012*i,.022,.053,.008);
    }
    b.ink('brass',oxide).ring(0,.064,.514,.264,.26,.042,32,8);
  }
  function helm(b,id){
    const guardian=id==='gatekeeper', press=id==='foreman', oracle=id==='confessor', dial=id==='clock';
    if(press)return foundry(b);
    b.ink('pit',0x0c090a).loft([[-.47,0],[-.4,.31,.29],[.03,.403,.392],[.28,.4,.35],[.47,0]],24);
    if(oracle){
      b.ink('iron',0x60271c).loft([[-.49,.04,.047,0,.403],[-.33,.29,.37,0,.084],[.013,.42,.458,0,.012],[.074,.44,.47],[.16,.414,.429],[.4,.25,.36],[.48,0]],26);
      b.ink('pit',coal).oval(0,.089,.455,.293,.074,.06,22);
      return;
    }
    if(dial){
      b.ink('brass',oxide).tube([[0,0,-.25],[0,0,.32]],.473,32);
      b.ink('bone',bone).oval(0,0,.28,.454,.45,.186,34,10);
      b.ink('brass',copper).ring(0,0,.376,.435,.436,.034,44);
      for(let i=0;i<48;i++){
        const a=tau*i/48,dx=sin(a),dy=cos(a);
        b.ink('pit',coal).tube([[dx*(i%4?.33:.275),dy*(i%4?.33:.275),.429],[dx*.378,dy*.378,.406]],i%4?.006:.014,5);
      }
      return;
    }
    const metal=guardian?0x392e2b:id==='grinder'?0x584841:0x715946;
    b.ink('iron',metal).loft([[.235,.443,.438],[.27,.469,.476],[.35,.405,.41],[.45,.255,.314],[.49,.11,.14],[.5,0]],28);
    const surround=[];
    for(let i=0;i<=24;i++){
      const a=PI*i/24;
      surround.push([.441*cos(a),.218+.167*sin(a),.175+.31*sin(a)]);
    }
    b.ink('brass',oxide).tube(surround,.052);
    for(const s of both){
      b.ink('iron',metal);
      b.grid(14,9,(i,j)=>{
        const a=.87+i*.157;
        return [s*.475*sin(a),-.444+j*.081+.048*cos(a),.471*cos(a),.64+.35*sin(j*.32)];
      },false,s<0);
      b.ink('brass',oxide).tube([[s*.343,-.435,.339],[s*.392,.206,.315],[s*.32,.314,.32]],.052);
      for(let i=0;i<5;i++)rivet(b,s*(.347+.009*i),-.354+.13*i,.358,.023);
      b.ink('iron',metal).tube([[s*.378,.19,.09],[s*.48,.194,.1],[s*.497,.153,.127]],.063);
      b.ink('brass',copper).ring(s*.48,.192,.11,.072,.076,.027,12,6,'yz');
    }
    b.ink('iron',oxide).loft([[-.461,.415,.418],[-.44,.475,.48],[-.398,.473,.469],[-.386,.409,.414]],28);
    if(!guardian)for(const s of both)
      b.ink('pit',0x090708).oval(s*.168,.067,.381,.097,.083,.05);
  }
  const armour=new Set(['hookbearer','grinder','gatekeeper','foreman','clock','confessor']);
  function head(b,id){
    if(id==='sutured'||id==='flayed')porcelainMask(b,id==='flayed');
    else if(armour.has(id))helm(b,id);
    else if(id==='bell'){
      b.ink('iron',0x443832).loft([[-.5,0],[-.41,.4,.42],[.13,.45,.44],[.26,.445,.425],[.35,.39,.39],[.48,0]],32);
      for(let i=0;i<14;i++){
        const a=i*tau/14;
        b.ink('brass',0x96673b).tube([[.38*sin(a),-.39,.39*cos(a)],[.47*sin(a),.16,.46*cos(a)],[.29*sin(a),.37,.31*cos(a)]],.027);
      }
      b.ink('brass',copper).ring(0,.146,0,.451,.45,.028,30,6,'xz');
    }else skull(b,id);
  }

  function thorax(b,id){
    const brute=id==='grinder'||id==='gatekeeper'||id==='foreman', thin=['hookbearer','twin','archdeacon'].includes(id);
    const base=[[-.448,.04,.12,.02],[-.38,.288,.318,0],[-.287,.358,.407,-.025],
      [-.205,.305,.338,-.021],[-.083,.317,.36,0],[.045,.382,.445,.012],
      [.19,.469,.487,.018],[.28,.49,.468,.025],[.348,.485,.403,.012],
      [.402,.392,.344,-.025],[.462,.206,.243,-.006],[.529,.161,.207,.037],[.59,.131,.149,.112],[.62,0,0,.148]];
    const rings=[];
    for(let i=0;i<42;i++){
      const y=-.448+i*.026,[,rx,rz,z]=section(base,y);
      const taper=thin?.86:brute?1.06:.93;
      rings.push([y,rx*taper,rz*(thin?.85:1),0,z]);
    }
    const plated=['foreman','gatekeeper','confessor'].includes(id);
    b.ink(plated?'iron':'skin',plated?0x393536:thin?0x5a2525:brute?0x794435:0x652726);
    b.loft(rings,42,(p,s,c,a)=>{
      const x=abs(p[0]),y=p[1],front=max(0,c),back=max(0,-c),t=bell(y-.215,.119);
      const muscle=bell(x-.214,.195)*t*(1+.35*sin(y*13+1.5));
      const groove=bell(x,.027)*bell(y-.18,.29);
      const cut=bell(y-.085-x*.131,.019)*bell(x-.162,.145);
      const ribs=sin(86*y-12*x)*bell(y,.172)*bell(x-.271,.095);
      const ab=bell(x-.081,.067)*(1+cos(72*y))*bell(y+.043,.167);
      const collar=bell(y-.316-.13*x,.024)*bell(x-.21,.19);
      const spine=bell(x,.034)*bell(y-.03,.3);
      p[2]+=front*(muscle*.08-groove*.047-cut*.04+ribs*.018+ab*.022+collar*.026);
      p[2]-=back*(.052*bell(x-.206,.136)*t-.043*spine);
      p[0]+=s*.013*ribs;
      p[3]=clamp(.79+.12*sin(y*6)-front*(.47*groove+.45*cut-.1*ribs-.13*ab)+back*(.1-.48*spine),.23,1);
    });
    for(const s of both){
      // Plaques superposées autour du sternum, brides et gaines d'épaule.
      if(plated||brute){
        for(let i=0;i<5;i++){
          const y=-.24+i*.091,dx=.25+i*.042;
          b.ink('iron',i%2?0x423e38:0x393632).tube([[s*.024,y-.023,.359,.038],
            [s*dx*.67,y,.36+i*.026,.057],[s*dx,y+.035,.12,.059],[s*dx*.91,y+.028,-.135,.041]],.024,8);
          rivet(b,s*.128,y,.394+i*.015,.017);
        }
      }
      b.ink('skin',0x542523).tube([[s*.291,.346,.161,.046],[s*.159,.433,.15,.035],
        [s*.146,.52,.139,.028],[s*.225,.62,.03,.021]],.033,8);
      for(let j=0;j<3;j++){
        const a=j*.053;
        b.ink('cord',j===1?coal:0x56352c);
        b.tube([[s*(.154+a),.354,.252],[s*(.21+a),.418,.149],
          [s*(.166+a),.532,.035],[s*.129,.613,-.09]],.023);
      }
      b.ink('iron',oxide).tube([[s*.08,.45,-.199],[s*.25,.31,-.362],
        [s*.291,.135,-.38],[s*.167,-.147,-.32]],.036);
      // Rainure des caissons du dos.
      for(let j=0;j<7;j++){
        const y=.306-j*.069,[,w,d,z]=section(base,y);
        b.ink('iron',0x494138).box(s*.078,y,z-d*(thin?.85:1),.124,.053,.077,.012,s*.17);
      }
    }
    b.ink('cord',0x281914).loft([[-.293,.338,.41],[-.255,.345,.406],[-.206,.318,.363]],24);
    b.ink('iron',0x544238).box(0,-.256,.399,.146,.094,.048,.012);
    b.ink('brass',copper).box(0,-.255,.427,.036,.055,.021,.005);
    for(let j=0;j<6;j++){
      const a=j*.069;
      b.ink('iron',0x3e3732).tube([[0,-.144+a,-.42],[0,-.103+a,-.425]],.055,8);
    }
  }

  function arm(b,s,heavy){
    const profile=[
      [-.464,.122,.123,-.13,.442],[-.421,.218,.193,-.111,.4],[-.348,.219,.171,-.061,.355],
      [-.306,.171,.171,-.029,.30],[-.28,.183,.199,-.011,.257],
      [-.234,.23,.23,.014,.187],[-.179,.315,.321,.054,.121],
      [-.115,.362,.353,.068,.025],[-.068,.357,.338,.065,-.047],
      [-.02,.261,.289,.047,-.092],[.023,.265,.321,.031,-.055],
      [.076,.302,.327,.019,-.027],[.139,.34,.387,.019,.018],
      [.197,.35,.406,.008,.018],[.26,.322,.371,0,.017],
      [.295,.393,.403,-.003,.009],[.35,.446,.423,-.052,-.015],
      [.414,.456,.446,-.111,-.037],[.463,.419,.371,-.147,-.051],
      [.496,.295,.277,-.164,-.062],[.523,.161,.165,-.161,-.065],[.536,0,0,-.162,-.066]
    ];
    const size=heavy?1.11:.93;
    b.ink(heavy?'iron':'skin',heavy?0x544942:0x743733);
    b.loft(profile.map(([y,w,d,x,z])=>[y,w*size,d*size,s*x,z]),24,(p,sn,c,a)=>{
      const y=p[1];
      const bicep=bell(y-.16,.105)*max(0,c),ulna=bell(y+.132,.09);
      const fiber=sin(a*5+y*8)*ulna;
      p[2]+=.068*bicep+.024*fiber;
      p[0]+=sn*.052*bell(y-.177,.111)*max(0,-c)+.014*fiber;
      p[3]=clamp(.81+.14*sin(y*20)-.34*bell(y-.004,.03)-.23*bell(y+.283,.032)+.12*fiber,.25,1);
    });
    for(let i=-1;i<=1;i++){
      const x=i*.105;
      b.ink('skin',i===1?0x763933:0x994438).tube([[s*.056+x,.21,.401,0],
        [s*.022+x,.107,.345,.023],[x,.026,.26,.016],[x,-.079,.265,.025],
        [s*.05+x,-.145,.39,.025],[x,-.231,.406,.016],[x-s*.119,-.363,.515,.01]]);
    }
    // Demi-gantelet et jonction au poignet.
    b.ink('cord',0x352421).loft([[-.31,.215,.225,0,.28],[-.292,.232,.235,0,.265],[-.255,.24,.254,0,.224]],16);
    for(const [y,r,z] of [[-.31,.221,.28],[-.257,.254,.224]])b.ink('brass',oxide).ring(0,y,z,r,r,.016,17,5,'xz');
    b.ink('iron',soot).loft([[.341,.494,.492,-s*.05,-.015],[.383,.513,.488,-s*.077,-.035],
      [.442,.478,.459,-s*.102,-.049],[.505,.351,.322,-s*.146,-.044],[.533,.23,.228,-s*.16,-.042],[.547,0,0,-s*.16,-.04]],20);
    b.ink('brass',oxide).ring(-s*.055,.352,-.014,.494,.494,.026,22,6,'xz');
    for(let i=-2;i<=2;i++){
      const x=s*(.496*sin(.48*i)-.065),z=.49*cos(.48*i)-.028;
      rivet(b,x,.389,z,.035);
    }
    // Le talon de la main est solidaire de l’avant-bras. Les phalanges
    // partent dans la paume et suivent leur propre flexion sous la garde.
    b.ink(heavy?'iron':'skin',heavy?0x4f4641:0x5c2721).loft([
      [-.461,.084,.093,-s*.105,.454],[-.437,.211,.119,-s*.117,.434],
      [-.402,.237,.147,-s*.114,.414],[-.376,.224,.165,-s*.109,.378],
      [-.343,.157,.132,-s*.068,.353],[-.324,0,0,-s*.051,.318]],15);
    b.ink(heavy?'iron':'skin',heavy?0x42362e:0x793130).tube([[-s*.16,-.37,.342,.102],
      [-s*.28,-.401,.41,.091],[-s*.357,-.46,.574,.07],[-s*.318,-.495,.686,.043],[-s*.255,-.515,.706,0]],.09,9);
  }
  function fingers(b,s,heavy){
    // Quatre rayons digitaux, deux articulations et une griffe par doigt.
    for(let i=0;i<4;i++){
      const k=(i-1.5),x=s*(k*.103-.114),z=.405+.012*k-.008*k*k;
      const length=[.132,.157,.148,.116][i]*(heavy?1.17:1);
      const grip=heavy?.23:.12;
      const x2=x+s*(k*.017-.011);
      const x3=x2-s*grip*.34;
      const y=-.426-length,z2=z+.127+.011*i;
      b.ink(heavy?'iron':'skin',heavy?0x655346:0x793731);
      b.tube([[x,-.392,z,.062],[x,-.435,z+.028,.066],[x2,y+.077,z+.065,.049],
        [x2,y+.053,z+.074,.055],[x3,y+.018,z2,.045],[x3-s*.029,y,z2+.063,.026]],.044,8);
      b.ink('bone',heavy?0x685044:0xb28964).tube([[x3,y+.031,z2-.015,.039],
        [x3-s*.026,y,z2+.071,.03],[x3-s*(grip*.67),y-.016,z2+.127,.017],
        [x3-s*grip,y-.012,z2+.175,0]],.04,6);
      b.ink('cord',0x462422).tube([[x,-.323,z+.076,0],[x-.013*s,-.389,z+.154,.017],[x,-.438,z+.096,.009]]);
    }
  }
  // Une mitaine reliquaire laisse deux doigts en signe d’admonition.
  // Les trois autres retiennent le cordon. Le coude emporte le poignet
  // et les perles, tandis que le haut de manche coulisse sous la spalière.
  function sleeve(b,s){
    const row=[
      [-.323,.28,.33,.111,.285],[-.313,.417,.391,.113,.291],[-.29,.437,.415,.103,.288],
      [-.244,.393,.387,.096,.266],[-.199,.391,.376,.098,.253],[-.165,.408,.434,.084,.201],
      [-.132,.427,.437,.091,.168],[-.104,.451,.445,.087,.113],[-.044,.437,.439,.052,.095],
      [.012,.426,.433,.056,.053],[.073,.458,.414,.034,.067],[.119,.447,.441,.037,.061],
      [.178,.421,.389,.021,.032],[.23,.425,.447,.009,.018],[.29,.432,.442,.003,.026],
      [.358,.376,.434,-.013,.003],[.429,.297,.334,-.057,0],[.47,.137,.187,-.104,0],[.483,0,0,-.139,0]
    ];
    b.ink('cloth',0x501d22);
    b.loft(row.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),28,(p,x,z,a)=>{
      const y=p[1],t=bell(y+.043,.175);
      const pleat=.041*sin(a*8+y*6)+t*(.018*sin(y*59+a*4)+.034*sin(y*53-a*2));
      p[0]+=x*pleat;p[2]+=z*pleat;p[1]+=t*.021*sin(a*2);
      p[3]=.745+.24*pleat/.083-.094*t;
    });
    for(const [y,m] of [[-.315,0x96673b],[-.295,0x372124],[-.28,0x7f593b],[.252,0x64412f],[.273,0xb5784a]]){
      const x=y<0?.111:.008,z=y<0?.29:.027;
      b.ink('brass',m).ring(s*x,y,z,.439,.436,.017,24,5,'xz');
    }
    const palm=s*.112;
    b.ink('pit',0x1e1110).oval(palm,-.294,.282,.404,.048,.399,19,6);
    b.ink('cord',0x56372a).loft([[-.467,.099,.098,palm,.413],[-.434,.245,.144,palm,.402],
      [-.389,.268,.171,palm,.38],[-.321,.209,.179,palm,.319],[-.256,.191,.179,palm,.211]],18);
    for(let i=0;i<4;i++){
      const k=i-1.5,x=palm+s*k*.112,curl=i>=2||s<0;
      const end=curl?-.506+.008*i:-.621+.017*i,z=curl?.614:.553;
      const tip=x-s*(curl?.027:.09);
      b.ink('bone',i%2?0xa28767:0xae936b).tube([
        [x,-.418,.39,.069],[x,-.462,.424,.062],[x-s*.004,end+.04,.463,.044],
        [tip+s*.024,end+.027,.527,.046],[tip,end,z,.031],
        [tip-s*.013,end+(curl?.04:-.007),z+.069,0]],0,10);
      b.ink('brass',0x624125).ring(x,-.461,.425,.067,.067,.012,12,5,'xz');
      b.ink('brass',0x92603e).tube([[x-s*.033,-.354,.484,0],[x,-.398,.535,.022],[x,-.43,.524,.014]]);
    }
    b.ink('bone',0xa58661).tube([[palm-s*.13,-.354,.369,.115],[palm-s*.267,-.397,.447,.104],
      [palm-s*.291,-.431,.582,.068],[palm-s*.181,-.457,.655,.049],[palm-s*.085,-.453,.656,0]],0,10);
    if(s<0){
      const cord=[];
      for(let j=0;j<=32;j++){
        const a=tau*j/32,y=-.617+.179*cos(a);
        const x=palm+.167*sin(a),z=.618+.049*sin(2*a);
        cord.push([x,y,z]);
        if(j%2===0)b.ink('bone',j%4===0?0xc7a065:0x796246).oval(x,y,z,.052,.022,.049,8,5);
      }
      b.ink('cord',0x4c271b).tube(cord,.014,5);
      b.ink('brass',copper).loft([[-.886,0,0,palm,.619],[-.826,.091,.085,palm,.62],
        [-.797,.028,.021,palm,.618]],9);
    }
  }

  function leg(b,s,heavy){
    const rows=[[-.427,0,0,0,0],[-.397,.24,.253,0,.004],[-.37,.28,.293,.002,-.026],
      [-.31,.252,.272,.017,-.057],[-.228,.31,.361,.036,-.104],[-.155,.401,.423,.034,-.087],
      [-.087,.371,.416,.02,-.04],[-.043,.327,.335,.014,.04],
      [.013,.36,.442,0,.072],[.061,.384,.415,0,.033],[.097,.359,.383,0,-.015],
      [.145,.387,.437,.01,-.035],[.233,.436,.481,.019,-.052],[.35,.465,.52,0,-.07],
      [.46,.439,.467,-.045,-.081],[.515,.293,.312,-.056,-.08],[.552,0,0,0,-.064]];
    b.ink('cord',0x392824).loft(rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),22,(p,a,c,t)=>{
      const y=p[1],crease=sin(y*96+sin(t*3)*1.3)*bell(y-.18,.158);
      p[2]+=c*.013*crease;p[3]=.71+.12*crease+.2*bell(y-.29,.069);
    });
    b.ink('iron',heavy?0x625246:0x433d38).loft([[-.359,.301,.311,0,-.026],[-.302,.316,.329,.017*s,-.06],
      [-.155,.428,.461,.034*s,-.084],[-.079,.41,.46,.02*s,-.037],[-.073,.358,.409,.02*s,-.037]],20);
    b.ink('iron',0x423832).oval(0,.022,.343,.337,.104,.261,17,8);
    b.ink('brass',oxide).tube([[0,-.341,.286,.033],[0,-.186,.371,.067],[0,-.048,.514,.046]],.03,7);
    for(const a of both){
      rivet(b,a*.219,.032,.529,.042);
      b.ink('iron',0x302a29).tube([[a*.27,.019,.213],[a*.438,.018,.213]],.102);
    }
    for(const [y,w,z] of [[-.298,.328,-.051],[-.099,.409,-.048],[.197,.427,-.048],[.365,.475,-.067]]){
      b.ink('iron',0x201d1b).loft([[y-.015,w+.021,w+.041,0,z],[y+.015,w+.018,w+.052,0,z]],18);
      b.ink('brass',oxide).ring(0,y+.016,z,w+.021,w+.052,.015,18,5,'xz');
    }
  }
  // Le pied pivote au-dessus du contrefort. Les deux tailles partagent
  // ce moule, seule la proportion jambe / pied dépend de la caste.
  function boot(b,s){
    b.ink('cord',0x2d211b).oval(0,-.368,.017,.302,.073,.345,17,9);
    b.ink('iron',soot).loft([[-.49,.394,.69,0,.266],[-.44,.391,.69,0,.27],
      [-.409,.353,.632,0,.255],[-.377,.327,.55,0,.169],[-.339,.297,.357,0,.032],[-.321,.28,.285]],19,
      (p,x,z)=>{p[0]+=.058*x*abs(z)+s*.05*max(0,z);});
    b.ink('iron',0x55493e).oval(s*.036,-.432,.636,.333,.053,.355,16,6);
    b.ink('pit',0x161415).loft([
      [-.491,0,0,0,.26],[-.491,.404,.711,0,.266],[-.486,.429,.744,0,.266],
      [-.462,.42,.731,0,.273],[-.456,.381,.689,0,.264]
    ],22,(p,x,z)=>{p[0]+=.058*x*abs(z)+s*.05*max(0,z);});
    for(let i=0;i<8;i++){
      const r=[.42,.61,.695,.71,.769,.788,.663,.433][i];
      b.ink('cord',0x201c1a).box(i>3?s*.031:0,-.493,-.294+i*.16,r,.014,.105,.004);
    }
    for(const a of both){
      b.ink('cord',0x382a23).tube([[a*.311,-.411,.096],[a*.241,-.342,-.072],
        [a*.09,-.359,-.247]],.023,8);
      b.ink('brass',oxide).oval(a*.324,-.407,.096,.039,.011,.036,10,5);
    }
    for(let i=0;i<5;i++)b.ink('iron',0x5a4939).tube([[-.267,-.443+i*.019,.798-i*.097],[0,-.443+i*.019,.879-i*.091],[.267,-.443+i*.019,.798-i*.097]],.014);
  }

  function harness(b,id){
    const brute=id==='grinder', keeper=id==='gatekeeper', hook=id==='hookbearer', flayed=id==='flayed';
    const scale=keeper?2.45:brute?1.84:hook?1.16:1;
    const y=keeper?3.46:brute?2.171:hook?1.854:1.482;
    for(const s of both){
      const offset=keeper?1.52:brute?1.03:hook?.52:.389;
      const armY=keeper?3.228:brute?2.061:hook?1.856:1.478;
      const size=keeper?.568:brute?.409:hook?.19:.142;
      // Coque d'épaule martelée et jonc inversé sur son bord.
      b.ink('iron',brute?0x4a3731:0x413b36);
      b.loft([[-.62,1.14],[-.49,1.13],[-.32,1.11],[-.03,1.01],[.22,.84],[.41,.63],[.52,.38],[.59,0]]
        .map(([h,r])=>[armY+h*size,size*r,size*r*1.1,s*(offset-h*size*.31),-.009]),
        26,(p,x,z,a)=>{p[1]-=size*(s*x*.31+.086*cos(4*a));p[3]=.82-.149*cos(4*a);});
      const edge=[];
      for(let i=0;i<=26;i++){
        const a=tau*i/26, h=-.604;
        const x=s*(offset-h*size*.31)+1.14*size*sin(a);
        const yy=armY+size*(h-s*.31*sin(a)-.086*cos(4*a));
        const z=1.254*size*cos(a)-.009;
        edge.push([x,yy,z]);
        if(i%3===0)rivet(b,x,yy+.156*size,z,size*.073);
      }
      b.ink('brass',oxide).tube(edge,.059*size);
      const strap=[
        [s*.215*scale,y-.751*scale,.147*scale,.039*scale],
        [s*.249*scale,y-.451*scale,.246*scale,.055*scale],
        [s*.286*scale,y-.25*scale,.259*scale,.056*scale],
        [s*.342*scale,y-.068*scale,.185*scale,.063*scale],
        [s*.309*scale,y+.045*scale,.087*scale,.067*scale],
        [s*.283*scale,y+.065*scale,-.108*scale,.073*scale],
        [s*.242*scale,y-.15*scale,-.251*scale,.063*scale],
        [s*.161*scale,y-.593*scale,-.189*scale,.045*scale]
      ];
      if(hook||brute){
        // Tablier riveté ouvert au milieu sur le Broyeur.
        const panel=(u,v)=>{
          const w=(hook?.28:.304)-.056*pow(1-v,2),x=w*u,z=(hook?.311:.374)-.108*u*u;
          const hole=brute?.145*bell(v-.49,.21):0;
          return [scale*s*(.002+x+hole*(1-u)),y-scale*(.72-.541*v)+.031*sin(4*u),
            scale*(z-.077*pow(1-v,2)),.59+.23*v+.067*sin(6*u)];
        };
        b.ink('iron',0x563832).grid(14,14,(i,j)=>panel(i/14,j/14),false,s===-1);
        for(const v of [.024,.943]) {
          const points=[];
          for(let j=0;j<=12;j++){
            const [x,h,z]=panel(j/12,v);
            points.push([x,h,z]);
            if(j%3===1)rivet(b,x,h,z+.009*scale,.012*scale);
          }
          b.ink('brass',oxide).tube(points,.008*scale);
        }
      }
      b.ink('cord',0x351e15).tube(strap,.052*scale,11);
      if(!keeper){
        // Surpiqûre en lin et bord roulé de chaque bretelle.
        for(const side of both){
          const fold=[];
          for(let i=1;i<strap.length;i++){
            const a=strap[i-1],z=strap[i];
            const at=(t,j)=>{
              const r=NT.Math.lerp(a[3],z[3],t);
              const arc=PI*min(1,max(0,(i+t-4.1)*.52));
              return [NT.Math.lerp(a[0],z[0],t)+r*side*.546,
                NT.Math.lerp(a[1],z[1],t)+r*.831*sin(arc),NT.Math.lerp(a[2],z[2],t)+r*.831*cos(arc),j*scale];
            };
            for(let k=0;k<4;k++){
              const pt=at(k/4,.003);
              fold.push(pt);
              b.ink('cloth',0xa88c61).tube([at((k+.1)/4,.0024),at((k+.68)/4,.0022)],.0024,4);
            }
          }
          b.ink('cord',0x704838).tube(fold,.003,4);
        }
      }
      for(const row of strap.slice(0,4))
        rivet(b,row[0],row[1],row[2]+row[3],.014*scale,copper);
      const buckle=strap[2];
      b.ink('brass',0x905837).ring(buckle[0],buckle[1],buckle[2]+.051*scale,.069*scale,.047*scale,.01*scale,14);
      b.ink('iron',0x382a23).tube([[s*.274*scale,y-.245*scale,.324*scale],
        [s*.2*scale,y-.334*scale,.303*scale],[s*.056*scale,y-.376*scale,.278*scale]],.029*scale);
      b.ink('iron',0x564738).tube([[s*.329*scale,y-.375*scale,.12*scale],
        [s*.387*scale,y-.182*scale,.071*scale],[s*.392*scale,y,.047*scale]],.03*scale);
      const h=keeper?3.54:brute?2.39:hook?2.1:1.72;
      conduit(b,[[s*offset,y-.06*scale,.079*scale],[s*.387*scale,h-.147*scale,-.026],
        [s*.312*scale,h-.058*scale,-.107],[s*.245*scale,h,-.072],
        [s*.135*scale,h+.084*scale,-.029]],scale*.032,24/scale);
      if(keeper||brute){
        for(let i=0;i<3;i++){
          const root=.036+i*.337;
          const h=.313-root*.586;
          const at=(t,r)=>[s*(offset+size*(root+t*(.21+.256*root))),armY+size*(h+t),.08+t*.052,size*r];
          // L'embase du croc traverse la coque, jusqu'à la doublure.
          b.ink('iron',soot).tube([at(-.47,.157),at(-.082,.221),at(.16,.178),at(.212,.108)],.07,10);
          b.ink('brass',oxide).tube([at(.074,.21),at(.137,.213)],.05,10);
          b.ink('iron',0x706151).tube([at(.046,.174),at(.241,.148),at(.573,.084),at(.971+.074*sin(i*7),0)],.04,9);
        }
      }
    }
    const d=.31*scale;
    b.ink('iron',0x3e322b).ring(0,y-.376*scale,d,.075*scale,.094*scale,.016*scale);
    b.ink('brass',copper).tube([[0,y-.319*scale,d],[0,y-.417*scale,d+.023*scale],[0,y-.498*scale,d-.026*scale,0]],.02*scale);
    if(hook){
      // Le bras de potence reste sur le harnais pendant le lancer.
      b.ink('iron',0x392a22).box(-.497,2.184,-.117,.179,1.018,.23,.023,.24);
      b.ink('iron',0x57382b).box(-.912,2.701,-.061,.841,.159,.217,.024,-.363,-.11);
      rivet(b,-.621,2.587,.083,.086);
      rivet(b,-1.221,2.812,.082,.043);
      b.ink('brass',oxide).ring(-1.22,2.654,.059,.093,.11,.027,16);
      b.ink('cord',0x291e1b).tube([[-1.252,2.761,.024],[-1.322,2.626,.061],[-1.39,2.62,.065],[-1.409,2.52,.092]],.013,5);
      b.ink('iron',0x514b44).box(-1.41,2.489,.098,.076,.113,.039,.012,-.067);
      for(let j=0;j<3;j++)b.ink('brass',0x8d6741).box(-1.413,2.509-j*.024,.12,.038,.007,.006,.003);
      b.ink('iron',0x674739).tube([[-1.222,2.601,.091,.064],[-1.248,2.462,.09,.079],
        [-1.322,2.332,.098,.096],[-1.338,2.181,.119,.1],[-1.254,2.062,.156,.085],
        [-1.124,2.021,.18,.067],[-1.018,2.056,.191,.054],[-.952,2.158,.193,.041],[-.928,2.307,.188,0]],.08,13);
    }
    if(!brute&&!keeper&&!hook&&!flayed){
      for(const s of both){
        const edge=[];
        for(let i=0;i<13;i++)edge.push([s*(.113+.075*sin(i*.27)),.81+i*.046,.204+.068*sin(i*.19)]);
        b.ink('cord',0x482621).tube(edge,.017);
        b.ink('cloth',0x4b2e22).grid(7,11,(i,j)=>{
          const u=i/7,v=j/11;
          return [s*(.163+u*.056+.061*v-.049*(1-v)),.752+.586*v-.063*sin(u*3)*(1-v),
            .178+.013*sin(u*8+v*2)+.091*v,.56+.33*sin(u*7+v)**2];
        },false,s<0);
      }
    }
  }
  function shield(b){
    b.ink('iron',0x342921).box(0,1.215,.495,1.24,1.355,.285,.054);
    b.ink('brass',0x755132).box(0,1.212,.64,1.136,1.239,.041,.016);
    for(let i=-1;i<=1;i++){
      const x=i*.346;
      b.ink('iron',0x3b342b).box(x,1.19,.666,.317,1.099,.033,.014);
      for(const s of both){
        const r=x+s*.129,y=i===0?1.782:1.62;
        b.ink('brass',copper).tube([[r,.706,.691],[r,y-.211,.691],[r,y-.116,.691],[x+s*.085,y-.061,.691],[x,y,.691]],.019);
        b.ink('iron',0x211c18).tube([[x+s*.054,.761,.695],[x+s*.054,y-.161,.695],[x,y-.091,.695]],.012);
        for(let j=0;j<7;j++)rivet(b,r,.741+.119*j,.706,.013);
      }
    }
    for(const s of both){
      b.ink('iron',oxide).box(s*.563,1.213,.707,.077,1.272,.056,.013);
      for(let i=0;i<6;i++)rivet(b,s*.559,.665+i*.223,.739,.024);
      // Bras de force qui se détachent avec le fond du reliquaire.
      for(const h of [1.12,1.69]){
        b.ink('iron',0x3c302c).tube([[s*.317,h-.064,.167],[s*.421,h,.328],[s*.411,h,.428]],.054,11);
        b.ink('brass',oxide).box(s*.418,h,.343,.211,.204,.062,.012);
        rivet(b,s*.417,h,.314,.021,copper);
      }
    }
    for(let i=0;i<2;i++){
      const y=.601+1.231*i;
      b.ink('brass',oxide).box(0,y,.7,1.18,.065,.08,.008);
      for(let j=0;j<9;j++)rivet(b,-.521+.13*j,y,.743,.018);
      if(!i)for(const s of both)for(let k=0;k<4;k++){
        const x=s*(.159+.027*k);
        b.ink('pit',0x180d08).tube([[x,y-.024,.741],[x+s*.021,y+.021,.741]],.005,5);
      }
    }
  }
  function wings(b,s){
    const needles=[[.02,.216],[.373,.492],[.73,.46],[1.016,.826],[1.177,.346],[1.179,-.173],[1.07,-.632],[.697,-.396],[.38,-.228],[.103,-.261]];
    const vein=(i,f)=>{
      const [x,y]=needles[i];
      return [s*(.037+f*(x-.037)),.047+f*(y-.047),.122*sin(f*PI)-f*x*.126];
    };
    for(let i=0;i<needles.length-1;i++){
      const patch=(u,v)=>{
        const a=vein(i,v),d=vein(i+1,v),arc=sin(PI*u);
        return [a[0]*(1-u)+d[0]*u-.05*s*arc*v*v,a[1]*(1-u)+d[1]*u+arc*v*v*(i>=6?.111:-.049),a[2]*(1-u)+d[2]*u-.086*arc*v+.011*sin(25*u+v*4)*v,.69+.26*arc];
      };
      for(const reverse of [false,true])b.ink().grid(7,6,(x,y)=>patch(x/7,.014+.986*y/6),false,reverse);
      if(i!==1){
        const path=[];
        for(let j=0;j<=7;j++)path.push([...vein(i,j/7),.051-j*.006]);
        b.ink('skin',0x51241d).tube(path,.025,7);
      }
      for(const f of [.19,.61,.8]){
        b.ink('cord',0x442018).tube([patch(.02,f*.73),patch(.34,f),patch(.47,f*1.1)].map(p=>p.slice(0,3)),.005,4);
      }
    }
  }
  function vestment(b,wide){
    const n=wide?24:12;
    for(let i=0;i<n;i++){
      const phase=tau*i/n, cut=wide?.34*sin(4*phase)+.17*cos(7*phase):.024*sin(i*7);
      const f=(t,u)=>{
        const r=wide?.338+1.374*pow(1-u,1.95):.37+.256*(1-u)**1.39;
        const a=phase+(t-.5)*7.08/n+.161*(1-u)+.043*sin(6*u+2*phase)*(1-u);
        const fold=.827*sin(t*8+u*1.7+i*.5)+.154*sin(t*21-u*8+3*phase);
        const l=r+fold*(.025+.027*(1-u))+.1*max(0,u-.88)+.027*sin(23*u+phase*5)*u;
        const y=wide?1.31*u+(-1.35+cut+.116*sin(t*4.9))*(1-u):.052+1.856*u+cut;
        return [l*sin(a),y,l*cos(a)*(wide?.611:.785)-.073,.72+.25*fold];
      };
      b.ink('cloth',wide?(i%4===0?0x411b1e:0x927c5d):i%3===0?0x72392d:0x401a1d);
      b.grid(8,13,(x,y)=>f(x/8,y/13),false);
      // Galon usé et ourlet irrégulier, traversés par un fil de cuivre.
      for(const height of [.035,.06]){
        const hem=[];
        for(let j=0;j<=8;j++){
          const [x,y,z]=f(j/8,height);
          hem.push([x*1.006,y,z*1.008]);
        }
        b.ink(height<.04?'cloth':'brass',height<.04?0x2d1919:0xba8452).tube(hem,height<.04?.014:.006,5);
      }
      if(wide&&i%4===0){
        const strand=[];
        for(let j=0;j<=19;j++){
          const [x,y,z]=f(.61+.147*sin(j*1.661),.06+j*.047);
          strand.push([x*1.015,y,z*1.023]);
        }
        b.ink('brass',copper).tube(strand,.009,5);
      }
      const edge=[];
      for(let j=0;j<=9;j++)edge.push(f(.03,j/9).slice(0,3));
      b.ink('brass',0x805034).tube(edge,.011,4);
    }
  }
  function gorget(b){
    // L'étole repose sur le col et les chaînes disparaissent sous le voile.
    for(const s of both){
      const line=[];
      const f=t=>[s*(.406*t+.038),.243+.56*t*t,.372-.216*t*t];
      for(let i=0;i<=15;i++)line.push(f(i/15));
      b.ink('brass',oxide).tube(line,.029,7);
      for(let i=1;i<10;i++){
        const [x,y,z]=f(i*.1);
        b.ink(i%2?'bone':'brass',i%2?0xb89c68:oxide).oval(x,y,z+.016,.041,.045,.037,8,4);
      }
      b.ink('cloth',0x472027).tube([[s*.399,.716,.157,.109],[s*.342,.89,.181,.106],
        [s*.233,.998,.199,.082],[s*.116,1.108,.152,.066],[0,1.107,-.113,.049]],.074,9);
    }
    b.ink('iron',0x4f3125).ring(0,.227,.403,.108,.122,.021,19,6);
    b.ink('bone',0xbca485).oval(0,.21,.391,.089,.111,.032,11,6);
  }
  function mechanism(b,id){
    if(id==='clock'){
      const y=2.31;
      for(let i=0;i<72;i++){
        const a=tau*i/72;
        b.ink(i%6?'iron':'brass',i%6?0x704128:0xe9a962).box(sin(a)*1.782,y+cos(a)*1.827,.054,
          .073,i%6?.118:.277,.29,.012,-a);
        if(i%6===0){
          rivet(b,sin(a)*1.767,y+cos(a)*1.815,.204,.049);
          b.ink('iron',oxide).tube([[sin(a)*.59,y+cos(a)*.59,-.112],[sin(a)*1.693,y+cos(a)*1.741,.007]],.036);
        }
      }
      for(const r of [1.731,1.801])b.ink('brass',0xac7945).ring(0,y,.157,r,r+.046,.034,62);
      for(const s of both)conduit(b,[[s*.39,.64,.641],[s*.783,.44,.45],[s*1.214,.75,.286],[s*1.171,1.263,.169],[s*.833,1.869,.44]],.069,8);
    }else{
      for(const s of both){
        // L'étrier passe derrière l'omoplate des presses.
        b.ink('iron',0x443630).tube([[s*.168,2.833,-.587,.108],[s*.465,3.015,-.521,.096],
          [s*.844,3.665,-.614,.11],[s*.875,4.087,-.572,.083],[s*.778,4.193,-.469,.086],
          [s*.315,4.197,-.421,.089],[s*.178,3.553,-.306,.083]],.09,12);
        b.ink('brass',oxide).ring(s*.866,3.993,-.578,.116,.11,.022,18,6,'xz');
        for(let i=0;i<5;i++){
          const y=3.302+.098*i;
          b.ink('iron',0x594238).box(s*1.26,y,-.237,.584,.068,.282,.016, .381*s);
        }
        b.ink('iron',0x5b463a).box(s*1.474,3.407,-.277,.538,.618,.71,.097);
        b.ink('brass',oxide).ring(s*1.474,3.407,.102,.214,.215,.041);
        rivet(b,s*1.474,3.407,.136,.127);
        for(let i=0;i<4;i++)conduit(b,[[s*.319,3.028,.721-.197*i],[s*.909,3.413,.31-.13*i],
          [s*1.219,3.573,.126-.157*i],[s*1.486,3.547,.022-.146*i]],.05,9);
        for(let i=0;i<6;i++)rivet(b,.708*s,1.424+i*.293,.747,.063);
      }
    }
  }
  function appendage(b,id,side){
    const s=id==='punch'?(side<2?-1:1):side;
    if(id==='jack'){
      for(const z of [-.54,.54]){
        b.ink('iron',soot).loft([[-.7,.386,.421,0,z],[-.62,.428,.431,0,z],[-.559,.417,.407,0,z],[-.51,.349,.364,0,z]],14);
        for(let k=0;k<8;k++)b.ink('brass',oxide).ring(0,.137+.079*k,z,.342,.342,.023,16,5,'xz');
        conduit(b,[[s*.311,.713,z],[s*.531,.436,z],[s*.523,-.127,z],[s*.25,-.53,z]],.041,12);
      }
    }else if(id==='hammer'){
      for(let i=0;i<7;i++){
        const y=-.213+.05*i;
        b.ink('iron',i%2?0x473b32:0x73371e).ring(0,y,.161-i*.026,.299,.289,.036,17,5,'xz');
      }
      for(const dir of both){
        b.ink('iron',oxide).box(dir*.364,-.419,.409,.293,.165,1.049,.03);
        for(let k=0;k<3;k++)rivet(b,dir*.413,-.439+.046*k,.934,.029);
      }
    }else{
      for(let i=0;i<6;i++){
        b.ink('brass',i%2?0x814326:0x864723).ring(0,-.288+i*.097,0,.272,.272,.021,18,6,'xz');
      }
      b.ink('iron',soot).tube([[s*.158,-.729,.227],[s*.158,.268,.227]],.039);
      rivet(b,0,-.19,.269,.042);
    }
  }

  function regalia(b,id,name){
    if(name==='grinder-saw'){
      for(const r of [.372,.557])b.ink('iron',oxide).ring(0,0,.011,r,r,.048,44);
      for(let i=0;i<24;i++){
        const a=tau*i/24;
        b.ink('iron',i%3?0x695143:0x594138).box(.474*sin(a),.474*cos(a),0,.136,.208,.082,.021,-a);
        b.ink('iron',0x654b39).tube([[.539*sin(a),.539*cos(a),0,.083],[.64*sin(a-.058),.64*cos(a-.058),0,.048],
          [.691*sin(a-.172),.691*cos(a-.172),0,0]],.02,6);
        if(i%2===0)rivet(b,.443*sin(a),.443*cos(a),.056,.023);
      }
    }else if(name==='confessor-mitre'){
      // La pointe fendue découvre l'œil au niveau de la visière.
      for(const s of both){
        const edge=[];
        for(let i=0;i<=12;i++)edge.push([s*(.147-.147*i/12),2.27+.817*i/12,.231*(1-i/12)]);
        b.ink('brass',oxide).tube(edge,.012);
        for(let i=0;i<4;i++)rivet(b,s*(.138-.032*i),2.359+i*.17,.229-.049*i,.015);
      }
      b.ink('iron',0x712a21).loft([[2.364,.247,.245],[2.484,.224,.239],[2.752,.142,.135],[3.1,0]],17);
      b.ink('brass',0x734328).ring(0,2.394,0,.244,.24,.014,21,6,'xz');
    }else if(name==='bell-bell'){
      b.ink('iron',0x4f3121).loft([[.16,.676,.477],[.327,.617,.469],[.611,.499,.417],[.88,.419,.319],[1.09,.384,.315],
        [1.209,.769,.756],[1.28,.815,.8],[1.337,.778,.751],[1.492,.602,.613],[1.714,.526,.523],[1.984,.462,.442],[2.091,.352,.351],[2.146,0]],36);
      // Trois filets tournés à la base du bronze et petites têtes de clavette.
      for(const [y,r] of [[1.168,.723],[1.317,.796],[1.383,.739],[1.81,.507],[1.951,.473]])
        b.ink('brass',y>1.41?0x7d5238:0x9d6943).ring(0,y,0,r,r*.995,.013,46,5,'xz');
      for(let i=0;i<16;i++){
        const t=tau*i/16;
        const path=[];
        for(let j=0;j<=12;j++){
          const a=t+(j/12-.5)*.352,y=1.414+.519*sin(j*PI/12);
          const r=.686-(y-1.414)*.374;
          path.push([r*sin(a),y,r*cos(a)]);
        }
        b.ink('brass',0x8c5a35).tube(path,.02);
        b.ink('brass',0x89654c).oval(.686*sin(t),1.41,.686*cos(t),.037,.036,.038,9,5);
        // Une nervure relie le dais au cerclage supérieur.
        for(let j=0;j<=4;j++){
          const a=t-.115+j*.0575;
          b.ink('pit',0x271510).tube([[.82*sin(a),1.272,.811*cos(a)],
            [.81*sin(a+.011),1.302+(i%3)*.008,.799*cos(a+.011)]],.006,5);
        }
      }
    }else if(name==='twin-veil'){
      for(const s of both)for(let i=0;i<7;i++){
        const fold=(u,v)=>{
          const a=i*.341+(u-.5)*.58;
          const d=.332-.104*v+.293*(1-v)*(1-v);
          return [s*(.258+d*sin(a))*(1-pow(v,9)*1.042),
            2.26*v+(1-v)*(.25+.49*sin(4*i)+.071*sin(14*u)),.053+d*cos(a)-.615*(1-v)+.026*sin(9*u+3*v),
            .712+.22*sin(8*u+v)];
        };
        b.ink('cloth',i%2?0x542131:0x72374a);
        for(const rev of [false,true])b.grid(8,19,(x,y)=>fold(x/8,y/19),false,rev);
        const dart=[];
        for(let j=0;j<=18;j++)dart.push(fold(.02,j/19).slice(0,3));
        b.ink('cloth',i%2?0x904950:0x64313d).tube(dart,.006,5);
        // Quelques brins arrachés au bord de la tenue, pas de découpe alpha.
        for(let k=0;k<4;k++){
          const u=.085+.246*k+.037*sin(i*7+k*19);
          const [x,y,z]=fold(u,0);
          const h=.025+.048*(1+sin(k*11+i*17+s));
          b.ink('cloth',k%2?0x78504d:0x65262b).tube([[x,y+.018,z,.005],
            [x+.014*s,y-.39*h,z-.013,.003],[x+.013*s,y-h,z-.019,0]],.01,4);
        }
      }
    }
  }

  // Traitement des accessoires proches dans le repère du masque. L'iris
  // reste une pièce indépendante pour garder le signal d'attaque de sa caste.
  // Une mâchoire en V protège le nez du Broyeur. Le treuil du
  // Porte-Crochet garde une grille plus ouverte et ses deux longues joues.
  function respirator(b){
    b.ink('iron',0x493932).loft([[-.495,.056,.084,0,.336],[-.452,.241,.179,0,.311],
      [-.316,.371,.181,0,.294],[-.184,.357,.206,0,.315],[-.061,.312,.124,0,.346],
      [.012,.071,.11,0,.412],[.072,0,0,0,.436]],24);
    for(const side of both){
      const rim=[];
      for(let i=0;i<=10;i++){
        const t=i*.1;
        rim.push([side*(.016+.432*t),.186-.039*sin(t*PI)+.123*t*t,.477-.206*t*t]);
      }
      b.ink('iron',0x463c36).tube(rim,.061,10);
      b.ink('brass',oxide).tube([[side*.014,-.032,.503],[side*.231,-.123,.43],[side*.364,-.076,.273],
        [side*.419,.232,.264],[side*.334,.355,.258]],.032,8);
      for(let i=0;i<3;i++)rivet(b,side*(.088+.087*i),.161+.014*i,.523-.016*i*i,.018);
      // Filtres jumelés et grilles superposées.
      const x=.238*side,y=-.271;
      b.ink('iron',0x3c3937).tube([[x,y,.294],[x,y,.519]],.171,22);
      b.ink('pit',0x0d0a09).oval(x,y,.514,.15,.15,.035,16,6);
      for(const z of [.457,.488,.548])
        b.ink('brass',z===.548?0x907451:0x533824).ring(x,y,z,.164,.164,.017,24,6);
      for(let i=-3;i<=3;i++){
        const u=i*.039,w=sqrt(.021-u*u);
        b.ink('iron',i%2?0x574236:0x625754).tube([[x-w,y+u,.54],[x,y+u,.567],[x+w,y+u,.54]],.012,7);
      }
      b.ink('cord',0x2d1f1b).tube([[side*.235,-.334,.329],[side*.365,-.445,.171],
        [side*.461,-.406,-.068],[side*.448,-.253,-.164],[side*.41,-.134,-.088]],.053,9);
    }
    b.ink('iron',soot).tube([[0,-.441,.448,.041],[0,-.232,.524,.048],
      [0,-.032,.5,.054],[0,.164,.497,.034],[0,.287,.387,.058],[0,.431,.184,.023]],.04,9);
    for(let i=0;i<4;i++)rivet(b,0,-.27+.11*i,.569,.012);
  }
  function visor(b,type,lit){
    if(type==='confessor'){
      if(lit){
        lens(b,0,.082,.541,.041,.061,.027,0xff9f3c,true);
        b.ink('brass',oxide).ring(0,.082,.538,.048,.067,.012,21,6);
        b.ink();
        for(const s of both)b.tube([[s*.025,.083,.517,.02],[s*.105,.084,.519,.027],[s*.293,.091,.484,0]],.02,8);
      }else{
        for(const s of both)for(const edge of both){
          b.ink('brass',oxide).tube([[0,.087+edge*.075,.486],[s*.137,.086+edge*.064,.456],
            [s*.313,.086+edge*.023,.349],[s*.452,.08,.008]],.023,8);
        }
        for(let i=0;i<5;i++){
          const y=-.126-i*.052,z=.485+.038*y;
          b.ink('pit',0x130807).oval(0,y,z,.014,.016,.009);
          b.ink('brass',oxide).ring(0,y,z+.003,.017,.016,.004,10,5);
        }
      }
      return;
    }
    const hollow=type==='archdeacon'||type==='cherub'||type==='twin';
    if(hollow){
      for(const s of both){
        if(lit){
          cornea(b,type,s,0x68ecea);
          continue;
        }
        if(type==='cherub'){
          // Une défense usée sort de la joue et contourne le maxillaire.
          b.ink('bone',0xa8865d).tube([[s*.221,-.137,.32,.05],[s*.195,-.202,.383,.044],
            [s*.17,-.287,.422,.022],[s*.185,-.333,.473,0]],.037,11);
        }else if(type==='twin'){
          b.ink('iron',0x362322).tube([[s*.238,.367,.214,0],[s*.186,.305,.421,.009],
            [s*.014,.272,.469,.014],[s*.069,.186,.48,.012],[s*.21,.161,.381,0]]);
        }else{
          // Chaînettes à la base du maxillaire du prélat.
          for(let j=0;j<4;j++){
            const t=j/4;
            b.ink('brass',oxide).ring(s*(.299-.068*t),-.14-.159*t,.273+.042*t,.021,.031,.008,10,5,j%2?'yz':'xy');
          }
        }
      }
      return;
    }
    const wheel=type==='gatekeeper'||type==='foreman';
    if(lit){
      if(wheel){
        const radius=type==='gatekeeper'?.149:.182;
        b.ink().ring(0,.056,.572,radius,radius,.016,34,8);
        if(type==='gatekeeper'){
          for(let j=0;j<12;j++){
            const a=tau*j/12;
            b.ink('iron',j%2?0x5c4836:0x383531).tube([[.214*sin(a),.056+.214*cos(a),.566,.026],
              [.189*sin(a+.13),.056+.189*cos(a+.13),.59,.019],
              [.134*sin(a+.311),.056+.134*cos(a+.311),.594,.006]],.017,6);
          }
          b.ink();
        }
        lens(b,0,.056,.574,radius*.765,radius*.824,.06,0xf84a28,true,0,26);
        b.ink('brass',oxide).ring(0,.056,.576,radius*.808,radius*.871,.012,21,5);
        b.ink();
        for(let i=0;i<8;i++){
          const a=tau*i/8;
          b.tube([[radius*.83*cos(a),.056+radius*.83*sin(a),.567,.011],[radius*1.1*cos(a),.056+radius*1.1*sin(a),.563,0]]);
        }
      } else for(const s of both){
        lens(b,s*.15,.063,.435,.048,.037,.023,0xd73121,true);
        b.ink('iron',soot).ring(s*.15,.063,.427,.074,.057,.006,17,5);
        b.ink('brass',0x864939).ring(s*.15,.063,.428,.059,.047,.012,16,6);
        for(const v of both)rivet(b,s*.15+.063*v,.063,.44,.009,0xd09c73);
      }
      return;
    }
    if(type==='grinder')return respirator(b);
    if(type==='foreman'){
      b.ink('pit',0x19120d).oval(0,.056,.503,.261,.254,.05,30,10);
      for(let j=0;j<16;j++){
        const a=tau*j/16,x=sin(a),y=cos(a);
        b.ink('brass',j%4===0?0xc1894e:0x7a5032)
          .box(.223*x,.056+.223*y,.562,.057,j%4===0?.077:.042,.033,.005,-a);
      }
      return;
    }
    for(let i=-3;i<=3;i++){
      const x=.102*i,z=.524-.091*i*i/9;
      const path=[[x,-.423,z-.152],[x,-.311,z-.041],[x,-.153,z],[x*.944,.153,z+.003],[x*.84,.263,z-.05],[x*.59,.334,z-.132]];
      b.ink('iron',i%2===0?0x493729:0x5c483f).tube(path,.027,9);
      for(const j of [1,4])rivet(b,path[j][0],path[j][1],path[j][2]+.025,.012);
    }
    for(const y of [-.314,.219]){
      const path=[];
      for(let j=-10;j<=10;j++){
        const a=j*.114;
        path.push([.495*sin(a),y-.048*cos(a),.54*cos(a)]);
      }
      b.ink('iron',0x4c3b32).tube(path,.031,9);
    }
    if(wheel){
      b.ink('pit',0x100d0b).oval(0,.056,.538,.24,.24,.026,26,10);
      b.ink('brass',0x916342).ring(0,.056,.565,.233,.233,.031,32);
    }
  }

  function clockwork(b){
    b.ink('iron',0x27201f).loft([[-.501,0],[-.487,.379],[-.44,.465],[-.403,.509],[-.371,.51],
      [-.349,.413],[-.24,.404],[.04,.412],[.307,.406],[.327,.501],[.378,.524],[.41,.481],[.433,.443],[.49,0]],36);
    for(const y of [-.46,-.409,-.365,-.273,.105,.169,.31,.397,.43]){
      const r=y<-.425?.438:y<-.35?.513:y>.41?.461:y>.3?.498:.419;
      b.ink('brass',y<-.33||y>.3?oxide:0x522e18).ring(0,y,0,r,r,.013,36,6,'xz');
    }
    for(let i=0;i<20;i++){
      const a=i*tau/20,x=sin(a),z=cos(a);
      for(const y of [-.392,.38])rivet(b,x*.516,y,z*.514,.016);
      if(z>.62)continue;
      b.ink('brass',i%2?0x614123:0x513228).tube([[x*.45,-.368,z*.45],[x*.431,-.314,z*.431],
        [x*.432,.262,z*.432],[x*.47,.344,z*.47]],.022,8);
      for(let j=0;j<5;j++){
        const y=-.201+j*.041;
        b.ink('iron',oxide).tube([[x*.442,y,z*.442],[x*.442,y+.017,z*.442]],.028);
      }
    }
    for(const s of both){
      b.ink('brass',oxide).box(s*.158,-.074,.402,.051,.451,.059,.011);
      for(let i=0;i<7;i++)rivet(b,s*.159,-.263+.059*i,.43,.01);
    }
  }

  function horns(b){
    for(const s of both){
      const shape=t=>[s*(.164+1.116*sin(2.093*t)),3.906+t*t*1.173,.044-.243*sin(3.88*t)+.132*t];
      const width=t=>.014+.238*clamp(1.63-t*1.67,0,1)*(.89+.048*cos(58*t)+.016*sin(91*t));
      const path=[];
      for(let i=0;i<37;i++)path.push([...shape(i/36),i===36?0:width(i/36)]);
      b.ink('bone',0x997d54).tube(path,.187,18);
      for(const t of [.093,.107,.179,.415,.453,.501,.542]){
        b.ink('brass',t<.12?0xbf8750:0x6e4b33).tube([[...shape(t),width(t)+.014],[...shape(t+.018),width(t+.018)+.022]],.2,17);
      }
      b.ink('iron',0x4f3930).tube([[s*.48,3.124,.043,.125],[s*.526,3.551,.032,.119],[s*.407,4.157,.054,0]]);
    }
    b.ink('brass',0x93633d).tube([[0,3.073,.602,.025],[0,3.344,.604,.044],[0,3.474,.587,.045],
      [0,3.49,.534,0]],.05);
    b.tube([[0,3.886,.545,.064],[0,4.073,.545,.047],[0,4.423,.49,0]],.05);
  }
  function shackle(b,s){
    // Gantelet du Gardien. Le soufflet est solidaire de l'avant-bras.
    b.ink('iron',0x46423c).loft([[-.467,.373,.459,0,.39],[-.435,.526,.634,0,.403],[-.391,.598,.66,0,.382],
      [-.298,.632,.644,0,.327],[-.23,.613,.561,0,.255],[-.192,.485,.433,0,.203],[-.173,.367,.401,0,.173]],24);
    for(const y of [-.409,-.389,-.236,-.215]){
      b.ink('brass',oxide).ring(0,y,y<-.28?.384:.273,.619,y<-.28?.675:.582,.026,22,6,'xz');
    }
    for(let i=-2;i<=2;i++){
      const a=i*.443;
      b.ink('iron',0x514138).box(.598*sin(a),-.314,.356+.638*cos(a),.262,.12,.171,.031,0,a);
      rivet(b,.64*sin(a),-.314,.4+.674*cos(a),.03);
    }
    for(let i=-1;i<=1;i++){
      b.ink('iron',0x5a4a37).tube([[s*.316,-.292,.333+i*.359,.197],[s*.598,-.289,.407+i*.381,.191],
        [s*.838,-.356,.451+i*.431,.154],[s*1.096,-.49,.512+i*.486,.079],[s*1.26,-.565,.511+i*.49,0]],.144,11);
    }
  }
  function reliquary(b,name){
    if(name==='cherub-relic'){
      b.ink('iron',0x584737).ring(0,.419,-.133,.49,.517,.028,40);
      b.ink('brass',oxide).ring(0,.419,-.133,.551,.574,.012,40);
      for(let i=0;i<20;i++){
        const a=i*tau/20,x=sin(a),y=cos(a);
        b.ink('brass',i%2===0?0xab7247:oxide).tube([[.47*x,.419+.493*y,-.133,.028],[.544*x,.419+.56*y,-.133,.027],
          [.64*x,.419+.659*y,-.133,0]],.02,6);
      }
      b.ink('skin',0x773630).loft([[-.711,0,0,.027,-.03],[-.592,.066,.094,.035,.038],
        [-.391,.11,.129,-.014,.078],[-.283,.228,.201,-.033,.082],[-.161,.247,.231,0,.036],
        [.018,.286,.28,0,.054],[.096,.269,.307,0,.046],[.211,.231,.237],[.351,.121,.113,0,.091]],20);
      for(const s of both){
        for(let i=0;i<5;i++){
          const y=.171-i*.091;
          b.ink('bone',0xa48261).tube([[s*.217,y+.086,-.156,.027],[s*.322,y+.032,.006,.034],
            [s*.231,y+.013,.232,.028],[s*.091,y-.05,.328-i*.012,.025],[s*.026,y-.051,.295-i*.012,0]],.034);
        }
        b.ink('cord',0x571e20).tube([[s*.11,.287,.173,.051],[s*.283,.084,.144,.069],[s*.171,-.251,.146,.039],[s*.03,-.39,.102,0]]);
      }
      // Chevilles et ressort d'assemblage sous la cage thoracique.
      for(let j=0;j<7;j++){
        const r=.221-.017*j;
        b.ink('iron',j%3===0?oxide:0x201c1a).ring(0,-.331-.031*j,.053,r,r,.021,19,6,'xz');
      }
    }else if(name==='hookbearer-chain'){
      // La menotte suit la paume et les deux premiers maillons s’entrecroisent.
      b.ink('brass',oxide).ring(.469,.793,.118,.077,.079,.023,16,6,'xz');
      b.ink('iron',0x635043).ring(.504,.757,.121,.047,.079,.022,14,7);
      b.ink('iron',0x413b32).ring(.545,.688,.134,.045,.076,.022,14,7,'yz');
      for(let i=0;i<5;i++)b.ink('iron',0x42322b).ring(.566,.62-i*.094,.14,.054,.084,.021,14,7,i%2?'yz':'xy');
      b.ink('brass',oxide).ring(.566,.236,.142,.048,.052,.026,14,7);
      b.ink('iron',0x715242).tube([[.565,.208,.142,.044],[.585,.126,.159,.059],
        [.622,.089,.2,.063],[.702,.082,.251,.061],[.79,.124,.296,.057],
        [.84,.196,.306,.042],[.861,.28,.299,.025],[.843,.374,.279,0]],.06,12);
    }else if(name==='confessor-oblation'){
      for(const s of both){
        // Étole du Confesseur et deux chapelets en os.
        b.ink('cloth',0x5d1f1b);
        for(const rev of [false,true])b.grid(9,15,(i,j)=>{
          const u=i/9,v=j/15;
          return [s*(.211+.149*u-.08*v+.031*sin(v*5)),.081+1.853*v+.024*cos(u*5),
            .45-.202*v-.036*u+.041*sin(u*6+v*3)+.179*pow(v,5)-.14*pow(v,12),.72+.236*sin(u*6+v)];
        },false,rev);
        // L’étole passe sous la boucle du gorgerin et se perd dans la chape.
        const knotX=s*.183;
        b.ink('brass',oxide).box(knotX,1.899,.362,.155,.132,.068,.015,-.085*s);
        b.ink('iron',0x433425).box(knotX,1.899,.396,.132,.112,.02,.006,-.085*s);
        rivet(b,knotX,1.899,.409,.032,copper);
        b.ink('iron',0x413837).loft([[1.588,.196,.21,s*.48,0],[1.723,.239,.237,s*.496,0],
          [1.874,.27,.25,s*.478,0],[2.013,.217,.217,s*.401,0],[2.122,.096,.126,s*.31,0],[2.153,0,0,s*.276,0]],20);
        for(let i=0;i<3;i++){
          const y=1.521+i*.146;
          b.ink('brass',0x795034).ring(s*(.512-.01*i),y,0,.234+i*.026,.248+i*.013,.017,20,6,'xz');
        }
        const beads=[];
        for(let j=0;j<=13;j++){
          const t=j/13;
          const p=[s*.619*t,1.312+.485*t*t,.431-.172*t];
          beads.push(p);
          if(j||s<0)b.ink('bone',j%3===0?0xc2a675:0x907454).oval(...p,.034,.042,.037,9,6);
        }
        b.ink('cord',0x5d3631).tube(beads,.014,7);
        for(let i=0;i<6;i++)rivet(b,s*(.314-.025*i),.247+i*.285,.417-.023*i,.015);
      }
      b.ink('brass',copper).ring(0,1.235,.417,.093,.106,.017);
      b.ink('bone',bone).tube([[0,1.241,.417,.022],[0,1.17,.449,.039],[0,.91,.449,0]]);
    }else if(name==='archdeacon-diadem'){
      for(const [r,m] of [[.562,.045],[.629,.013],[1.144,.023],[1.226,.016]])
        b.ink('brass',m>.019?0xa5743b:0xc49151).ring(0,1.55,-.176,r,r,m,54,6);
      for(let i=0;i<24;i++){
        const a=i*tau/24;
        if(cos(a)<-.46)continue;
        const p=(r,z,w)=>[sin(a)*r,1.55+cos(a)*r,z,w];
        b.ink('brass',oxide).tube([p(.542,-.154,.035),p(.775,-.167,.018),
          p(1.116,-.153,.024),p(1.226,-.17,.021),p(i%2?1.31:1.518,-.255,0)],.034);
        b.ink('bone',bone).oval(...p(1.177,-.15,.048),.05,.05,8,4);
      }
      b.ink('brass',0xc28b47).ring(0,1.114,.355,.141,.174,.017,26,7);
      b.ink('brass',oxide).tube([[0,1.122,.35,.019],[0,.853,.424,.032],[0,.541,.513,.046],[.041,-.34,.672,.013],[.126,-1.152,.831,0]]);
    }else if(name==='bell-maw'){
      b.ink('pit',0x150909).oval(0,.91,.402,.369,.322,.127,24,16);
      b.ink('skin',0x562322).ring(0,.91,.453,.354,.294,.048,30,9);
      b.ink('skin',0x712d26).tube([[0,.476,.106,.059],[0,.621,.502,.061],
        [.014,.742,.547,.053],[-.064,.835,.56,.05],[-.026,.976,.55,0]],.041,9);
      b.ink('brass',copper).oval(.03,.286,.147,.124,.158,.138,12,9);
    }else if(name==='bell-fangs'){
      for(let i=-5;i<=5;i++){
        const x=i*.061,z=.613-.004*i*i,k=abs(x)*.48;
        b.ink('bone',i%2===0?0xc7ab85:0xa69277);
        for(const dir of both){
          const y=dir===1?.585+k:1.216-k;
          const h=dir*(.133+.032*sin(1.6*i+dir));
          b.tube([[x,y,z-.013,.038],[x-.006*i,y+.32*h,z,.031],
            [x-.005*i,y+.72*h,z+.03,.02],[x+.009*sin(i),y+h,z+.067,0]],.031,9);
        }
      }
    }
  }

  // Les pièces de gros plan sont partagées par contexte et par fonction.
  // Les bandes suivent les saillies de la clavicule et les articulations
  // des têtes. Sous chaque bord clair, un pli plus sombre marque l'épaisseur.
  function reliquaryYoke(b){
    // L'épaulière reste sur le porteur quand la scie libère le coffre.
    for(const s of both){
      const section=[
        [1.597,.471,.106,.133],[1.68,.481,.212,.21],[1.752,.495,.249,.234],
        [1.81,.507,.212,.227],[1.879,.46,.172,.158],[1.937,.362,.151,.117],
        [1.991,.239,.05,.058],[2.013,.185,0,0]
      ];
      b.ink('skin',0x612b22).loft(section.map(([y,x,w,d])=>[y,w,d,s*x,.016]),17,
        (p,u,v,a)=>{p[1]+=.024*cos(a*3);p[3]=.81+.17*sin(a*7+p[1]*8);});
      b.ink('iron',0x373432).tube([[s*.269,1.816,-.086],[s*.627,1.799,-.027],[s*.706,1.761,.027]],.119,12);
      b.ink('iron',0x514539).loft([[1.595,.191,.216,s*.729,-.024],[1.658,.269,.298,s*.717,-.021],
        [1.706,.296,.302,s*.712,-.017],[1.739,.301,.331,s*.694,-.012],
        [1.812,.281,.314,s*.663,-.027],[1.89,.242,.262,s*.629,-.013],
        [1.947,.18,.176,s*.563,-.016],[1.978,0,0,s*.532,-.017]],24,
        (p,x,z,a)=>{p[1]-=.053*x*s+.017*sin(a*3);p[3]=.832+.084*sin(6*a);});
      for(let j=0;j<2;j++){
        const edge=[];
        for(let i=0;i<=24;i++){
          const a=tau*i/24;
          const x=s*.712+(.283+j*.017)*sin(a),z=-.013+(.31+j*.02)*cos(a);
          const y=1.682+.057*j-.053*s*sin(a)-.017*sin(a*3);
          edge.push([x,y,z]);
          if(j&&i%3===0&&i!==24)rivet(b,x,y+.048,z,.019);
        }
        b.ink('brass',j?0x92633e:oxide).tube(edge,.015,6);
      }
      const path=[[s*.611,1.803,.027],[s*.565,2.021,.053],[s*.406,2.212,.007],[s*.191,2.183,-.094]];
      conduit(b,path,.054,17);
      b.ink('cord',0x301c19).tube([[s*.242,1.218,-.244],[s*.249,1.591,-.32],
        [s*.321,1.838,-.256],[s*.379,1.941,-.087],[s*.321,1.831,.221],[s*.307,1.302,.269]],.051,9);
      b.ink('brass',0x7d4d2e).ring(s*.267,1.592,-.361,.065,.044,.014,14,5);
      b.ink('iron',0x382e2b).tube([[s*.236,1.054,-.252],[s*.242,1.244,-.372],[s*.282,1.592,-.36]],.039,6);
      for(const h of [1.503,1.688,1.824])
        b.ink('cord',0x341e19).tube([[s*.32,h,-.14],[s*.473,h+.023,.028],[s*.671,h+.108,.125]],.022,7);
    }
  }
  function wrappings(b,kind) {
    const hook=kind==='hookbearer', thin=kind==='twin', brute=kind==='grinder';
    const y=hook?1.903:brute?2.049:thin?1.663:1.552;
    const rx=hook?.169:brute?.269:thin?.138:.132;
    const prelate=kind==='archdeacon';
    if(kind==='flayed')reliquaryYoke(b);
    if(prelate||kind==='flayed'){
      const low=prelate?1.11:1.85;
      b.ink('cloth',0x40171c).loft([[low-.19,.34,.263],[low-.086,.27,.198],
        [low+.057,.161,.156],[low+.155,.149,.143],[low+.259,.173,.162]],18);
      for(const s of both){
        for(let i=0;i<4;i++)b.ink(i%2?'skin':'brass',i%2?0x42281b:0x9d6943)
          .tube([[s*(.164+i*.033),low-.094,.173],[s*(.128+i*.024),low+.032,.107],
            [s*(.103+i*.014),low+.172,.107],[s*.166,low+.271,.086]],.011);
      }
      return;
    }
    const scale=rx/.156;
    b.ink('cloth',0x251517).loft([[-.268,1.67],[-.124,1.51],[-.066,1.19],[.036,1],
      [.159,1.03],[.234,.82],[.254,0]].map(([h,r])=>[y+scale*h,rx*r,rx*r*.84,0,.033]),22);
    for(let i=0;i<6;i++){
      const dir=i%2?1:-1;
      const p=(u,v)=>{
        const a=tau*(u-.5),h=-.139+i*.042+.053*v+.086*dir*sin(a+.41*i)+.013*sin(i+a*5);
        const r=rx*(1.271-.45*h+.066*cos(5*v+i)+.013*i+.052*sin(4*a+i)-.066*v);
        const lip=hook?1.976:brute?2.108:thin?1.714:1.639;
        const height=min(lip+.04*abs(sin(a)),y+scale*h)-.018*max(0,cos(a));
        return [r*sin(a),height,.027+r*.84*cos(a),.44+.42*sin(v*PI)+.12*cos(3*a+i)];
      };
      b.ink('cloth',i===4?0x693331:i%2?0x55272a:0x391617);
      // Les pans de l'étoffe se chevauchent sous le masque. Une arête
      // enroulée arrête la lumière sur chacun des replis de l'écharpe.
      b.grid(27,4,(j,k)=>p(j/27,k/4));
      if(!brute){
        const edge=[];
        for(let j=0;j<=21;j++)edge.push(p(.213+.574*j/21,.904).slice(0,3));
        b.ink('cord',i%2?0x512021:0x432222).tube(edge,.0061,5);
      }
    }
    if(brute)return;
    if(!thin){
      const cross=hook?1.945:1.591;
      const at=(u,v)=>{
        const a=u*2-1;
        const w=hook?.382:.283;
        const z=hook?.253:.196;
        return [a*w,cross-.057-.14*(1-a*a)-.101*v+.018*sin(a*7+v),
          .052+z*sqrt(max(.01,1.-a*a))+.057*v+.012*sin(18*u+11*v),
          .619+.2*sin(17*u+13*v)+.12*sin(37*u)];
      };
      for(const rev of [false,true])b.ink('cloth',0x591e23).grid(24,7,(j,i)=>at(j/24,i/7),false,rev);
      for(const t of [.165,.88]){
        b.ink('cord',0x733231).tube(Array.from({length:27},(_,j)=>at(j/26,t).slice(0,3)),.008,6);
      }
    }
    for(const s of both){
      const offset=thin?.216:hook?.32:.236;
      // Franges verticales déchirées et doublure au sommet du bras.
      for(let i=0;i<4;i++){
        const w=i*.035, top=y+.003-i*.017;
        for(const rev of [false,true]){
          b.ink('cloth',i%2?(thin?0x64243a:0xa08866):hook?0xbca888:0x581b21);
          b.grid(5,9,(j,k)=>{
            const u=j/5,v=k/9;
            const fold=sin(u*7.11+i*.56+v*1.72);
            const x=offset+w+.071*u+.067*v*v+.016*fold-.042*(1-v)**3;
            const t=top-.18*v-(.282+.104*sin(43*i+s)+.061*abs(sin(u*6+i)))*v*v;
            return [s*x,t,(hook?.168:.122)+.057*sin(2.77*v)+.022*fold-.013*i-.081*pow(1-v,4),.56+.22*fold+.16*(1-v)];
          },false,rev);
        }
      }
    }
    if(thin)return;
    for(const s of both){
      const h=hook?1.816:1.479;
      for(let i=0;i<2;i++){
        const z=hook?.368:.243;
        const path=[];
        for(let j=0;j<=9;j++){
          const t=j/9;
          path.push([s*(.098+t*.221),h-.015-.12*i-.186*sin(t*PI*.831),z-.118*t*t-.046*pow(1-t,4)+i*.014]);
        }
        b.ink('cord',0x352119).tube(path,.034,8);
        for(let j=1;j<=7;j+=2){
          const p=path[j];
          b.ink('brass',oxide).tube([[p[0],p[1],p[2]],[path[j+1][0],path[j+1][1],path[j+1][2]]],.039,8);
        }
      }
    }
  }

  // Les bandes sortent du même nœud mais ne tombent ni à la même
  // hauteur ni sous le même angle. La boucle centrale du harnais reste libre.
  function knot(b){
    b.ink('cloth',0x56352a).loft([[1.347,0,0,.001,.242],[1.365,.044,.024,-.009,.269],
      [1.389,.074,.029,-.004,.288],[1.432,.064,.043,.005,.283],[1.456,.069,.031,.011,.274],
      [1.476,.052,.032,.018,.261],[1.499,0,0,.001,.24]],20,(p,s,c,a)=>{
      p[0]+=.009*sin(a*5+p[1]*7);
      p[2]+=.01*cos(a*7+p[1]*31);
      p[3]=.71+.121*sin(7*a+p[1]*7);
    });
    for(const s of both){
      const strip=(u,v)=>{
        const bias=sin(4.7*v+u+s*.6), folded=sin(u*8.46+v*2+s);
        const x=s*(.008+.105*pow(v,.64)+.014*bias+.079*(u-.5)*(.78+.46*sin(2.5*v)));
        const y=1.419-v*(s===1?.342:.404)+(.019*sin(21*u+s)-.023*pow(u,3)+.011*sin(11*u))*pow(v,6);
        const z=.248+.059*sin(3.64*v)+.023*bias+.011*folded-.013*u+.06*(1-v);
        return [x,y,z,clamp(.65+.233*folded+.13*bias-.13*v+.09*sin(28*u),.22,1)];
      };
      for(const rev of [false,true]){
        b.ink('cloth',s===1?0x9b8064:0x632626).grid(13,15,(i,k)=>strip(i/13,k/15),false,rev);
      }
      for(const u of [.047,.934]){
        b.ink('cloth',s===1?0xae9276:0x8a4437).tube(Array.from({length:15},(_,j)=>strip(u,j/14).slice(0,3)),.0035,4);
      }
      for(let j=1;j<12;j++){
        const [x,y,z]=strip(j/13,1);
        b.ink('cloth',s===1?0x816240:0x572a22).tube([[x,y+.004,z,.0019],[x+.004*sin(j),y-.009,z+.004,.0016],
          [x+.009*sin(j*13),y-.018-.015*sin(j*15),z+.003,0]],.001,4);
      }
      // Le lien de cuivre serre les plis autour de la couture de la gorge.
      for(let j=0;j<3;j++){
        const path=[];
        for(let i=0;i<=12;i++){
          const a=i/12;
          path.push([s*(.071-.143*a),1.378+j*.013+.052*a,.289+.049*sin(PI*a)+.009*s]);
        }
        b.ink('brass',j===1?0x9e5e37:0x522d20).tube(path,.0054,5);
      }
    }
    const tie=[[0,1.121,.295,0],[-.008,1.166,.317,.011],[0,1.241,.338,.013],
      [.013,1.297,.347,.011],[-.002,1.383,.322,.012],[0,1.427,.278,0]];
    b.ink('glass',0xa30917).tube(tie,.012,8);
    for(let i=0;i<5;i++){
      const t=i/4;
      b.ink('brass',0x90603b).ring(.007*sin(t*6-.6),1.213+.132*t,.321+.022*sin(2.38*t+.47),.019,.017,.0048,9,4,'xz');
    }
  }

  function cuirass(b){
    for(const s of both){
      const plate=(u,v)=>{
        const y=1.124+1.764*v+.172*u+.042*sin(u*PI);
        const x=s*(.025+u*(.779+.213*v-.12*cos(v*5.2)));
        const z=.924-.226*u*u-.243*(1-v)**3+.048*sin(u*5.41+v*2);
        return [x,y,z,.741+.186*cos(u*4)-.067*sin(v*17)];
      };
      b.ink('iron',0x3c3937).grid(13,16,(i,j)=>plate(i/13,j/16),false,s===-1);
      for(const u of [.012,.87,.997]){
        const wire=[];
        for(let j=0;j<=17;j++){
          const v=j/17,[x,y,z]=plate(u,v);
          wire.push([x,y,z+.016]);
          if(u===.87&&j%2===0)rivet(b,x,y,z+.047,.028);
        }
        b.ink('brass',u===.012?0xad7445:0x5d4838).tube(wire,.028,8);
      }
      for(const v of [.005,.993]){
        const p=Array.from({length:16},(_,i)=>plate(i/15,v).slice(0,3));
        b.ink('iron',oxide).tube(p,.067);
      }
      // Évents de la chaudière suivant la courbure du plastron.
      for(let j=0;j<3;j++){
        const u=.174+.222*j, slot=[];
        for(let k=0;k<=8;k++){
          const [x,y,z]=plate(u,.186+.652*(k/8)+.059*cos(1.6*j));
          slot.push([x,y,z+.013]);
        }
        b.ink('pit',0x100b0b).tube(slot,.059,10);
        b.ink('iron',0x393433).tube([[s*(.202+j*.138),2.88,.939],[s*(.378+j*.182),3.12,.744],
          [s*(.531+j*.276),3.249,.435]],.038,10);
      }
    }
    for(const r of [.389,.485])b.ink('iron',oxide).ring(0,1.81,1.047,r,r,.055,32,8);
    b.ink('pit',0x180b09).oval(0,1.81,1.016,.416,.412,.092,26,10);
    for(let i=0;i<16;i++){
      const t=tau*i/16;
      rivet(b,.49*sin(t),1.81+.49*cos(t),1.094,.029);
    }
  }

  function furnace(b){
    b.ink().ring(0,1.81,1.118,.323,.32,.022,31);
    for(const s of both){
      for(let j=0;j<3;j++){
        const x=s*(.166+.192*j);
        b.tube([[x*.96,1.821+.057*j,1.126,0],[x,2.1,1.065,.017],
          [x*1.073,2.575-.071*j,1.014-.036*j,.026],[x*1.116,2.821-.06*j,.977-.043*j,0]],.01,8);
      }
    }
    b.tube([[0,1.367,1.119,0],[0,1.752,1.124,.069],[0,1.943,1.133,.059],[0,2.129,1.112,0]],.05,10);
  }

  function bellFrame(b){
    const metal=0x59422c;
    for(const [y,r] of [[.242,.654],[.289,.641],[.568,.518],[1.225,.82],[1.276,.834],[1.351,.763],[1.756,.539],[2.046,.461]]){
      b.ink('brass',metal).ring(0,y,0,r,r*(y<1?.756:.99),.028,40,6,'xz');
    }
    for(const s of both){
      const strut=[[s*.545,.212,-.086],[s*.769,.525,-.069],[s*.868,1.181,.036],
        [s*.852,1.693,.107],[s*.691,2.234,.053],[s*.179,2.35,.034]];
      b.ink('iron',0x342820).tube(strut,.059,10);
      b.ink('brass',0x7d5233).ring(s*.802,1.781,.093,.149,.213,.023);
      b.ink('iron',oxide).tube([[s*.853,1.816,.141],[s*.896,1.563,.171]],.017);
      b.ink('brass',0x9a6337).loft([[1.294,.129,.124,s*.916,.171],[1.323,.122,.115,s*.916,.171],
        [1.476,.043,.039,s*.906,.171],[1.49,.086,.084,s*.897,.171],[1.56,0,0,s*.896,.171]],12);
      b.ink('iron',0x624835).oval(s*.911,1.268,.171,.033,.047,.044);
      conduit(b,[[s*.358,2.153,.092],[s*.693,1.903,.165],[s*.814,1.467,.169],[s*.591,.818,.048],
        [s*.475,.342,.011]],.03,9);
      for(const rev of [false,true])b.ink('cloth',0x8d7556).grid(7,14,(i,j)=>{
        const u=i/7,v=j/14;
        return [s*(.65+.225*u+.089*sin(6*v)),.096+2.036*v+.079*cos(u*18)*(1-v),
          -.082+.145*v+.076*sin(v*5+u*5),.66+.29*sin(v*4+u*4)];
      },false,rev);
      for(let i=0;i<6;i++)b.ink('skin',i%2?0x561e1c:0x742f2a).tube([
        [s*(.084+i*.038),.33,.429-i*.016],[s*(.121+i*.039),.561,.419-i*.012],
        [s*(.234+i*.041),.71,.387-i*.011],[s*(.292+i*.028),1.041,.397]],.026,7);
    }
    // La collerette est posée au sol et ne masque pas les dents.
    b.ink('iron',0x2d2726).loft([[.004,.694,.603],[.048,.718,.593],[.132,.642,.499],
      [.249,.592,.46]],31,(p,x,z,a)=>{p[1]+=.048*abs(cos(9*a));p[3]=.69+.22*sin(9*a);});
    for(let i=0;i<15;i++){
      const a=i*tau/15;
      rivet(b,.814*sin(a),1.261,.812*cos(a),.024);
    }
  }

  // Chaque masque du Chœur entraîne ses trois veines. Le bas de la
  // tresse garde son assiette sur la tige quand une voix se lève.
  function larynx(b){
    const path=(t,k)=>{
      const r=.075+.562*sin(1.71*t)*t;
      const x=.074*sin(k*2.094+3.46*t)+.079*sin(PI*t);
      return [x,-.706+.671*pow(t,1.66)+.037*cos(k*2.094+3*t),r-.78,
        .023+.023*t+.009*cos(t*17+k)];
    };
    for(let i=0;i<3;i++){
      const tendon=Array.from({length:15},(_,j)=>path(j/14,i));
      b.ink(i===2?'cord':'skin',[0x7b2822,0x652321,0x351b1b][i]).tube(tendon,.035,7);
      if(i===2){
        for(const t of [.57,.611,.64,.85]){
          const a=path(t,i),d=path(t+.017,i);
          a[3]+=.011;d[3]+=.011;
          b.ink('brass',oxide).tube([a,d],.037,7);
        }
      }
    }
    b.ink('iron',0x35231f).ring(0,-.071,-.151,.113,.067,.017,12,5);
    b.ink('brass',oxide).tube([[0,-.067,-.173],[0,-.054,-.082]],.081,9);
  }
  function nerveGroup(b,kind,name){
    if(kind==='choir'){
      if(name.endsWith('heart')){
        for(let i=0;i<4;i++){
          const a=tau*i/4;
          b.ink().ring(.142*sin(a),.15*cos(a),.039,.176,.298,.012,16);
        }
        // Les deux lobes sont traversés par les conduites du réservoir.
        for(const s of both){
          const x=s*.112;
          b.ink('skin',s>0?0x91302f:0x662125).loft([[-.506,0,0,-.061,.079],[-.427,.059,.067,-.051,.109],
            [-.28,.129,.114,x*.64,.112],[-.14,.176,.177,x*.85,.083],[.011,.204,.234,x,.054],
            [.129,.198,.197,x,.035],[.157,.179,.183,x,.03],[.231,.151,.143,x,.052],[.277,.081,.099,x,.066],[.297,0,0,x,.052]],
            22,(p,a,z,t)=>{p[0]+=.023*sin(t*3+p[1]*3);p[2]+=.018*z*sin(t*4+p[1]*9);});
          const path=[[s*.096,.074,.127,.067],[s*.159,.282,.088,.073],
            [s*.151,.39,.033,.062],[s*.094,.436,.004,.06],[s*.037,.411,-.021,.053],[0,.209,-.104,.041]];
          b.ink('skin',0x84261e).tube(path,.03,10);
          b.ink('iron',oxide).ring(x,.25,.108,.103,.119,.018,16,6,'xz');
          for(let j=0;j<4;j++){
            const arc=[];
            for(let i=0;i<11;i++){
              const u=i*.1;
              arc.push([x*(1-u)*2-.059+.076*sin(7*u+j),.177-.63*u,.16+.121*sin(PI*u)+.019*cos(j*1.3),
                .002+.011*(1-u)]);
            }
            b.ink('skin',j%2?0xa14739:0x331113).tube(arc,.009,5);
          }
        }
        return;
      }
      // Nœud central. Le col rotatif reçoit les six faisceaux de nerfs.
      b.ink('skin',0x54211b).loft([[-1.234,0,0,.107,.079],[-1.129,.052,.044,.058,.031],
        [-.94,.104,.099,.006,-.013],[-.83,.123,.114],[-.69,.178,.168],[-.56,.189,.184],
        [-.464,.124,.113],[-.286,.154,.139],[-.19,0]],21,(p,x,z,a)=>{
          p[2]+=z*.024*sin(7*a+p[1]*9);
        });
      for(let j=0;j<6;j++){
        const a=tau*j/6;
        for(let k=0;k<3;k++){
          const path=[];
          for(let i=0;i<=11;i++){
            const t=i/11,r=.061+(.069+.036*k)*t+.038*sin(12*t+k);
            const q=a+2.268*(1-t)+.137*k;
            path.push([.05*(1-t)+r*cos(q),-1.304+.913*t+.046*sin(7*t+2*a),
              r*sin(q),.006+.021*t+.013*cos(14*t+k)*t]);
          }
          b.ink(k%2?'skin':'cord',k%2?0x802626:0x401c17).tube(path,.03,6);
        }
        const arc=[];
        for(let i=0;i<12;i++){
          const t=i/11, r=.148+.253*sin(t*PI);
          arc.push([r*cos(a),-.489+.611*t,r*sin(a),.018+.016*t]);
        }
        b.ink('brass',0x774230).tube(arc,.022,6);
        b.ink('brass',oxide).oval(.361*cos(a),-.271,.361*sin(a),.034,.063,.029,9,5);
      }
      for(const y of [-.881,-.789,-.716,-.384,-.315]){
        const r=y<-.8?.136:y<-.4?.19:.314;
        b.ink('iron',oxide).ring(0,y,0,r,r,.021,23,6,'xz');
      }
      b.ink('iron',oxide).ring(0,.01,0,.37,.354,.017,32,7,'xz');
    }else{
      const k=name.endsWith('0')?0:name.endsWith('1')?1:2;
      const s=name.includes('tendon-1')?-1:1;
      for(let j=0;j<3;j++){
        const lift=.511*k+.262*j,z=(j-1)*.39;
        const path=[];
        for(let i=0;i<=21;i++){
          const t=i/21;
          const x=s*(1.106*sin(1.979*t)+(.97+.187*j)*t);
          const y=-(.556+.158*k)*sin(PI*t)+(.531+lift)*t*t;
          const depth=(z+.126*sin(t*9+.824*j))*sin(t*PI*.72);
          path.push([x,y,depth,.039-.017*t+.011*sin(12*t)]);
        }
        b.ink(k===1?'skin':'brass',k===1?0x711f20:0x935633).tube(path,.03,8);
        for(const i of [6,12,17]){
          const [x,y,z]=path[i];
          b.ink('brass',oxide).oval(x,y,z,.048,.052,.059,8,4);
        }
        b.ink('cord',0x491c1f).tube([[0,-.441,0],[s*.452,-.912,z],[s*.416,-1.639,z-.091],
          [s*(.248+k*.169),-2.305+lift*.26,z],[s*.831,-2.609+lift*.291,z+.419,0]],.023,6);
      }
    }
  }

  function blade(b,s){
    // Lame oblique tenue au creux de la main. Le tranchant est ébréché.
    const tip=[s*.39,-.929,1.479];
    b.ink('cord',soot).tube([[0,-.331,.319],[s*.116,-.546,.786]],.124,10);
    b.ink('brass',oxide).tube([[-s*.377,-.484,.602],[s*.417,-.469,.75]],.089,10);
    b.ink('iron',0x9d8a82).loft([[tip[1],0,0,tip[0],tip[2]],[-.826,.138,.094,s*.461,1.333],
      [-.713,.291,.143,s*.468,1.181],[-.68,.243,.108,s*.428,1.102],
      [-.656,.311,.143,s*.41,1.063],[-.51,.205,.157,s*.156,.772]],6);
    b.ink().tube([[s*.117,-.521,.858],[s*.415,-.706,1.311],[s*.474,-.789,1.388],
      [s*.389,-.923,1.474,0]],.046,6);
  }

  function lock(b,name){
    if(name==='clock-face'){
      // Deux aiguilles effilées et mobile du quantième.
      for(const [x,y,z] of [[-.334,.123,.493],[.211,.334,.521]]){
        b.ink('iron',0x3a2920).tube([[0,0,z,.051],[x*.33,y*.33,z,.03],[x*.769,y*.769,z,.043],
          [x,y,z,0]],.021,6);
      }
      b.ink('brass',copper).oval(0,0,.547,.077,.077,.052,16,7);
    }else if(name==='clock-iris'){
      b.ink().ring(0,0,.551,.097,.097,.014,25,5);
      lens(b,0,0,.591,.049,.049,.028,0x43f4d0,true);
    }else if(name==='clock-escapement'){
      b.ink().ring(0,2.31,.04,1.652,1.716,.019,44);
      for(let j=-2;j<=2;j++){
        const x=.146*j;
        b.ink('brass',oxide).tube([[x,.634,.854],[x,2.241,.924]],.036);
        b.ink().tube([[x,.672,.882,0],[x,1.472,.919,.017],[x,2.234,.961,.014]],.018);
      }
    }else if(name.startsWith('clock-punch-iris')){
      b.ink().ring(0,-.529,0,.267,.267,.03,19,6,'xz');
      b.ink('brass',0xa36538).loft(name.endsWith('3')?
        [[-1.719,.041],[-1.693,.071],[-1.57,.081],[-1.35,.12]]:
        [[-1.794,0],[-1.51,.057],[-1.35,.12]],12);
      if(name.endsWith('3'))b.ink('iron',0x554539).oval(0,-1.709,0,.055,.022,.053,10);
      b.ink().loft([[-1.599,0],[-1.46,.081],[-1.411,.094]],11);
    }else if(name.startsWith('foreman-collar')){
      for(let i=0;i<10;i++){
        const a=tau*(i-.5)/10;
        b.ink().tube([[.642*sin(a-.198),-.376,.405+.738*cos(a-.198)],
          [.642*sin(a+.198),-.376,.405+.738*cos(a+.198)]],.013);
      }
      b.ink('iron',soot).oval(0,.324,.511,.241,.077,.059,16,6);
      b.ink().ring(0,.324,.557,.146,.054,.017,16,6);
      b.ink().oval(0,.324,.582,.033,.035,.038);
    }else if(name==='foreman-slag'){
      b.ink('iron',0x463526).loft([[.85,.513,.349,0,.738],[.974,.616,.478,0,.738],
        [1.432,.634,.507,0,.765],[1.547,.769,.569,0,.759]],16);
      for(let i=-5;i<=5;i++){
        const x=i*.108;
        b.ink().tube([[x,.74+.21*abs(cos(i*3)),1.197,0],[x+.017,1.134,1.237,.028],
          [x,1.454,1.316,.029],[x,1.528,1.421,.032]],.024);
      }
      for(let i=-2;i<=2;i++)b.ink(i%2?'iron':'',i%2?0x4f342b:0xffffff).tube([[.067*i,1.551,1.192],
        [.07*i,1.736,.921],[.077*i,2.831,.843],[.074*i,3.297,.766]],i%2?.054:.021);
    }
  }

  // Une arme ou un voyant fixé à l'avant-bras suit son pivot distal.
  const sets=new WeakMap();
  function model(r,actor,p){
    const type=actor.type, name=p.mesh?.name, tag=p.tag;
    const primitive=tag==='body'&&type==='cherub'||tag==='core';
    if(!name&&!primitive)return null;
    let cache=sets.get(r.meshes);
    if(!cache){cache=new Map();sets.set(r.meshes,cache);}
    const heavy=type==='gatekeeper'||type==='grinder';
    let id=type+'/'+(name||tag);
    if(name==='greave'||name?.startsWith('forearm-'))id=(heavy?'lourd':'vif')+'/'+tag;
    if(cache.has(id))return cache.get(id);
    const b=new NT.Sculpt(true);
    let anchor,weight;
    if(primitive){
      const size=tag==='core'?.468:.428;
      const profile=Array.from({length:16},(_,i)=>[-.5*cos(PI*i/15),size*sin(PI*i/15)]);
      profile[15][1]=0;
      b.ink(tag==='core'?'':'skin',tag==='core'?0xffffff:0x732f26).loft(profile,22,(p,x,z,a)=>{
        const h=bell(p[1],.38),f=1+h*.094*cos(a*8+p[1]*3);
        p[0]*=f;p[2]*=f;p[3]=.71+.261*sin(8*a+p[1]*3);
      });
    }else if(tag==='head'||tag==='choirHead'){
      head(b,type);
      if(tag==='choirHead'||type==='cherub'){anchor='jaw';weight=(_,y)=>smoothstep(-.105,-.317,y);}
    }else if(name==='sutured-face'||name==='flayed-face'){
      lacing(b,type==='flayed');
    }else if(tag==='face'&&type!=='clock'){
      const lit=name.endsWith('-iris');
      // Utiliser l'appel de la visière déjà présent, le crâne du Chérubin
      // conserve ainsi son articulation pour les dents et le maxillaire.
      if(!lit&&['twin','archdeacon','cherub'].includes(type)){
        weight=skull(b,type,true);
        anchor='blink';
      }
      visor(b,type,lit);
    }else if(name==='clock-drum'){
      clockwork(b);
    }else if(name==='bell-rim'){
      bellFrame(b);
    }else if(name==='sutured-throat'){
      knot(b);
      anchor='hem';weight=(_,y)=>smoothstep(1.37,1.038,y);
    }else if(name.startsWith('twin-dagger')){
      blade(b,name.endsWith('-1')?-1:1);
    }else if(name==='grinder-grind'){
      for(const r of [.231,.321])b.ink('iron',oxide).ring(0,1.484,.693,r,r,.021,30,7);
      b.ink().ring(0,1.484,.703,.276,.276,.017,27,6);
      for(let j=0;j<20;j++){
        const a=tau*j/20,x=.272*sin(a),y=1.484+.272*cos(a);
        b.ink('brass',oxide).box(x,y,.732,.042,.053,.041,.004,-a);
      }
    }else if(name==='flayed-lancets'){
      for(let i=-1;i<=1;i++){
        const x=i*.346,h=i===0?1.732:1.591;
        b.ink('iron',0x71624a).loft([[.782,0,0,x,.739],[.845,.084,.026,x,.724],[h-.153,.067,.039,x,.728],
          [h-.104,.084,.033,x,.719],[h,0,0,x,.735]],7);
        b.ink('brass',copper).tube([[x,.783,.745],[x,1.257,.769],[x,h-.073,.757]],.014);
      }
    }else if(name==='flayed-seal'){
      b.ink().tube([[0,.712,.734,0],[0,1.271,.792,.019],[0,1.693,.753,.016],[0,1.716,.707,0]],.019,8);
    }else if(name==='gatekeeper-breastplate'){
      cuirass(b);
    }else if(name==='gatekeeper-bars'){
      furnace(b);
    }else if(name.startsWith('archdeacon-tendon')||name.startsWith('choir-choir')){
      nerveGroup(b,type,name);
      if(type==='archdeacon'){anchor='spine';weight=(x,y)=>smoothstep(1.6,.48,Math.hypot(x,y));}
    }else if(['clock-escapement','clock-face','clock-iris','foreman-slag'].includes(name)||name.startsWith('clock-punch-iris')||name.startsWith('foreman-collar')){
      lock(b,name);
    }else if(name==='gatekeeper-crown'){
      horns(b);
    }else if(name.startsWith('gatekeeper-gauntlet')){
      shackle(b,name.endsWith('-1')?-1:1);
    }else if(['cherub-relic','hookbearer-chain','confessor-oblation','archdeacon-diadem','bell-maw','bell-fangs'].includes(name)){
      reliquary(b,name);
      if(name==='bell-maw'){anchor='spine';weight=(_,y)=>smoothstep(.48,1.05,y);}
    }else if(name.startsWith('confessor-sleeve')){
      sleeve(b,tag==='armL'?-1:1);
      anchor='elbow'+tag.at(-1);
      weight=(_,y)=>smoothstep(.102,-.101,y);
    }else if(name==='thorax'){
      thorax(b,type);
      anchor='pelvis';weight=(_,y)=>smoothstep(.049,-.343,y);
    }else if(name==='greave'||name?.startsWith('forearm-')){
      const s=tag.endsWith('R')?1:-1;
      const armature=name!=='greave';
      if(armature)arm(b,s,heavy);else leg(b,s,heavy);
      anchor=(armature?'elbow':'knee')+tag.at(-1);
      weight=(_,y)=>smoothstep(.068,-.079,y);
    }else if(['sutured-straps','hookbearer-hook','grinder-harness','gatekeeper-pauldrons'].includes(name)){
      harness(b,type);
    }else if(name==='flayed-reliquary'){
      shield(b);
    }else if(name==='cherub-wing-1'||name==='cherub-wing1'){
      wings(b,name.endsWith('-1')?-1:1);
      anchor='spine';weight=x=>smoothstep(.658,.091,abs(x));
    }else if(name==='confessor-robe'||name==='archdeacon-cope'){
      const wide=type==='archdeacon';
      vestment(b,wide);
      anchor='hem';weight=(_,y)=>wide?smoothstep(1.13,-.682,y):smoothstep(1.63,.37,y);
      if(wide)gorget(b);
    }else if(name==='foreman-gantry'||name==='clock-cage'){
      mechanism(b,type);
    }else if(['grinder-saw','bell-bell','confessor-mitre','twin-veil'].includes(name)){
      regalia(b,type,name);
      if(name==='twin-veil'){anchor='hem';weight=(_,y)=>smoothstep(1.72,.41,y);}
    }
    if(name==='thorax'&&['sutured','twin','hookbearer','grinder','flayed','archdeacon'].includes(type)){
      // Le col est exprimé en mètres et ramené dans le repère du thorax.
      const k=b.v.length;
      wrappings(b,type);
      const off=p.basePosition,v=p.baseScale;
      for(let i=k;i<b.v.length;i+=8){
        const arr=b.v;
        arr[i]=(arr[i]-off.x)/v.x;arr[i+1]=(arr[i+1]-off.y)/v.y;arr[i+2]=(arr[i+2]-off.z)/v.z;
        const nx=arr[i+3]*v.x,ny=arr[i+4]*v.y,nz=arr[i+5]*v.z;
        const norm=1/Math.hypot(nx,ny,nz);
        arr[i+3]=nx*norm;arr[i+4]=ny*norm;arr[i+5]=nz*norm;
      }
    }
    const source=p.mesh.close;
    const extra=name?.match(/^(?:clock|foreman)-(punch|jack|hammer)(-?\d+)$/);
    if(extra){
      appendage(b,extra[1],Number(extra[2]));
      if(extra[1]==='punch'){
        anchor='spine';
        weight=(x,y)=>smoothstep(.58,1.17,max(y,abs(x)));
      }
    }
    let mesh=null;
    if(b.i.length){
      if(extra){
        // Bâti original et garniture animés dans un seul appel instancié.
        const offset=b.v.length/8;
        for(let i=0;i<source.vertices.length;i++){
          const value=source.vertices[i];
          // Recouper également la pointe de la tige sous l'embout émoussé.
          b.v.push(name==='clock-punch3'&&i%8===1?max(-1.705,value):value);
        }
        for(const index of source.indices){b.i.push(index+offset);b.lo.push(index+offset);}
        for(let i=0;i<source.vertices.length;i+=8)b.paint.push(255,255,255,0);
      }
      mesh=b.mesh(r.gl,id,anchor,weight);
      if(tag==='choirHead'){
        const cord=new NT.Sculpt(true);
        larynx(cord);
        mesh.throat=cord.mesh(r.gl,'choir/larynx','voice',(_,y)=>smoothstep(-.606,-.158,y));
        mesh.mid.throat=mesh.throat.mid;
      }
      if(name?.startsWith('forearm-')){
        const digits=new NT.Sculpt(true),s=tag.endsWith('R')?1:-1;
        fingers(digits,s,heavy);
        mesh.fingers=digits.mesh(r.gl,id+'/doigts','fingers',(x,y)=>smoothstep(-.433,-.565,y-.043*s*x));
        mesh.mid.fingers=mesh.fingers.mid;
      }
      if(name==='greave'){
        const s=tag.endsWith('R')?1:-1, key='boot/'+s;
        if(!cache.has(key)){
          const shoe=new NT.Sculpt(true);
          boot(shoe,s);cache.set(key,shoe.mesh(r.gl,key));
        }
        mesh.boot=cache.get(key);
        mesh.mid.boot=mesh.boot.mid;
      }
      r.currentMesh=null;
    }
    cache.set(id,mesh);
    return mesh;
  }
  // Limite le nombre de gros plans tout en gardant les mêmes acteurs dans
  // la simulation. Une marge empêche deux adversaires de permuter à chaque pas.
  function select(game){
    const r=game.renderer, list=r.detailList??=[];
    list.length=0;
    const scale=r.effectiveScale??r.scaled??game.settings?.renderScale??1;
    const touch=!!game.input?.touchMode;
    const cap=scale<.8?0:touch||scale<.9?2:4;
    const visible=scale<.8?(touch?2:4):touch||scale<.9?6:11;
    const eye=game.camera.position, dir=game.camera.forward;
    let warm=null, proximity=Infinity;
    for(const enemy of game.enemies){
      const kept=enemy.hero, inRange=kept||enemy.intermediate;
      enemy.hero=enemy.intermediate=false;
      if(!enemy.parts)continue;
      const p=enemy.position;
      const x=p.x-eye.x,z=p.z-eye.z,y=p.y-eye.y+(enemy.config.flying?0:enemy.height*.49);
      const depth=dir?x*dir.x+y*dir.y+z*dir.z:1;
      const distance=Math.hypot(x,z);
      if(enemy.nextDetail<enemy.parts.length&&distance<proximity){
        proximity=distance;
        warm=enemy;
      }
      if(depth<-(enemy.radius+.15)||distance>(enemy.boss?21:13.6)+(inRange?.92:0))continue;
      // Aucun détail de proximité n'est réservé à une silhouette hors champ.
      if(game.camera.seesSphere&&!game.camera.seesSphere(p,enemy.height+1.5))continue;
      enemy.foreground=distance<(enemy.boss?14.5:7.8)+(kept?.61:0);
      // Prime au centre du viseur et à la silhouette massive des boss.
      enemy.screenRank=(distance-.18*depth)*(kept?.84:inRange?.94:1)*(enemy.boss?.48:1);
      let i=list.length;
      while(i>0&&list[i-1].screenRank>enemy.screenRank)i--;
      if(i<visible){
        for(let j=Math.min(list.length,visible-1);j>i;j--)list[j]=list[j-1];
        list[i]=enemy;
      }
    }
    let close=0;
    for(const enemy of list){
      if(close<cap&&enemy.foreground){
        enemy.hero=true;
        close++;
      }else enemy.intermediate=true;
    }
    // Un moule par image pendant l'approche. Ni événement asynchrone,
    // ni influence sur le tirage aléatoire du combat.
    if(warm&&!warm.hero&&!warm.intermediate){
      const p=warm.parts[warm.nextDetail++];
      if(p.detail===undefined)p.detail=model(r,warm,p);
    }
    r.detailCount=close;
    r.intermediateCount=list.length-close;
  }
  // L'impact cosmétique s'appuie sur la dernière pose effectivement vue.
  // On projette uniquement le personnage déjà touché dans un plan normal
  // au tir. Le barycentre de la face avant donne l'ancre en pose de liaison,
  // qui reste donc valide pendant une attaque, un changement de LOD et la chute.
  // Ces calculs n'interviennent ni dans les dégâts, ni dans la pénétration.
  let scratch=new Float32Array(0);
  const tangent=new NT.Math.Vec3(),bitangent=new NT.Math.Vec3();
  function scar(enemy,hit){
    const game=enemy.game,d=hit.direction,o=hit.position;
    if(!game.settings?.gore||game.settings.enemyContrast||!d||!o||
      (!enemy.hero&&!enemy.intermediate)||!enemy.hasPose)return;
    if(game.camera?.position&&o.distanceTo(game.camera.position)>(enemy.boss?19:11.5))return;
    if(abs(d.y)<.9)tangent.set(d.z,0,-d.x);
    else tangent.set(0,d.z,-d.y);
    tangent.normalize();
    NT.Math.Vec3.cross(d,tangent,bitangent);
    const u=tangent,v=bitangent;
    const front=enemy.radius*(enemy.boss?1.54:1.04)+.157;
    let best=front,chosen=null,channel,atX,atY,atZ;
    const project=(part,slot,mesh,m,joint)=>{
      if(!mesh?.vertices)return;
      const {vertices:p,indices,weights}=mesh,n=p.length/8;
      if(scratch.length<3*n)scratch=new Float32Array(Math.max(3072,3*n));
      const q=scratch;
      let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
      for(let i=0,k=0,l=0;i<n;i++,k+=8,l+=3){
        const x=p[k],y=p[k+1],z=p[k+2];
        let a=m[0]*x+m[4]*y+m[8]*z+m[12];
        let b=m[1]*x+m[5]*y+m[9]*z+m[13];
        let c=m[2]*x+m[6]*y+m[10]*z+m[14];
        if(weights&&joint&&weights[i]){
          const w=weights[i]/255;
          a+=w*(joint[0]*x+joint[4]*y+joint[8]*z+joint[12]-a);
          b+=w*(joint[1]*x+joint[5]*y+joint[9]*z+joint[13]-b);
          c+=w*(joint[2]*x+joint[6]*y+joint[10]*z+joint[14]-c);
        }
        a-=o.x;b-=o.y;c-=o.z;
        const s=q[l]=a*u.x+b*u.y+c*u.z,t=q[l+1]=a*v.x+b*v.y+c*v.z;
        q[l+2]=a*d.x+b*d.y+c*d.z;
        left=min(s,left);right=max(s,right);
        bottom=min(t,bottom);top=max(t,top);
      }
      if(left>0||right<0||bottom>0||top<0)return;
      for(let i=0;i<indices.length;i+=3){
        const ia=indices[i],ib=indices[i+1],ic=indices[i+2];
        const a=3*ia,b=3*ib,c=3*ic;
        const ax=q[a],ay=q[a+1],bx=q[b],by=q[b+1],cx=q[c],cy=q[c+1];
        const w=bx*cy-cx*by,t=cx*ay-ax*cy,h=ax*by-bx*ay;
        if(w>0||t>0||h>0)continue;
        const area=w+t+h;
        if(area> -1.e-10)continue;
        const depth=(q[a+2]*w+q[b+2]*t+q[c+2]*h)/area;
        if(depth< -front||depth>=best)continue;
        best=depth;
        chosen=part;channel=slot;
        atX=(p[ia*8]*w+p[ib*8]*t+p[ic*8]*h)/area;
        atY=(p[ia*8+1]*w+p[ib*8+1]*t+p[ic*8+1]*h)/area;
        atZ=(p[ia*8+2]*w+p[ib*8+2]*t+p[ic*8+2]*h)/area;
      }
    };
    for(const p of enemy.parts){
      if(!p.detail||p.material===enemy.materials.veil)continue;
      if(enemy.stripped&&['reliquary','seal','lancets'].includes(p.tag))continue;
      project(p,'scar',p.detail,p.worldMatrix,p.jointMatrix);
      if(p.detail.fingers)project(p,'fingerScar',p.detail.fingers,p.jointMatrix,p.fingerMatrix);
      if(p.detail.boot)project(p,'bootScar',p.detail.boot,p.shoeMatrix);
      if(p.detail.throat)project(p,'throatScar',p.detail.throat,p.throatRoot,p.throatEnd);
    }
    if(!chosen)return;
    const anchor=chosen[channel]??=new NT.Math.Vec3();
    anchor.set(atX,atY,atZ);
    anchor.radius=(hit.weapon==='shotgun'?.057:hit.weapon==='nailgun'?.114:.081)*(enemy.boss?1.42:1);
    return anchor;
  }
  // Préparer au plus une pièce par image de menu libre. Le jeu réutilise
  // ces maillages quand une caste entre dans le cône de vue. La maquette
  // temporaire ne reçoit aucun tirage du directeur et n’entre pas en jeu.
  const queue=['sutured','hookbearer','cherub','confessor','grinder','flayed','bell','twin','choir',
    'gatekeeper','archdeacon','foreman','clock'];
  function prime(game){
    const r=game.renderer;
    const plan=r.preparation??={index:0,actor:null};
    if(plan.index>=queue.length)return;
    if(!plan.actor){
      const ctx={renderer:r,wave:1,difficulty:NT.Data.DIFFICULTIES.unstable,settings:game.settings};
      plan.actor=new NT.Entities.Enemy(ctx,queue[plan.index],new NT.Math.Vec3(),{exhibit:true,instant:true});
    }
    const e=plan.actor;
    model(r,e,e.parts[e.nextDetail++]);
    if(e.nextDetail===e.parts.length){
      plan.index++;
      plan.actor=null;
    }
  }
  NT.Anatomy={model,select,scar,prime};
})();
