(function(){
  'use strict';
  const NT=window.NT, {PI,sin,cos,abs,min,max}=Math;
  const {smoothstep}=NT.Math;
  const tau=PI*2, steel=0x5d6060, oxide=0x644333, dark=0x1e2224;
  const copper=0xad7445, brass=0xc0955d, soot=0x0d0e10, leather=0x302724;
  const both=[-1,1];
  function rivet(b,x,y,z,r,metal=steel,axis='z'){
    b.ink('pit',soot);
    const point=(h,u,v)=>axis==='z'?[x+u,y+v,z+h]:axis==='x'?[x-h,y+v,z+u]:[x+u,y+h,z+v];
    b.tube([point(0,0,0),point(.22*r,0,0)],1.26*r,9);
    b.ink('iron',metal).tube([point(0,0,0),point(.38*r,0,0),[...point(.5*r,0,0),r*.79],[...point(.5*r,0,0),0]],r,8);
    const t=r*.5;
    b.ink('pit',0x121215).tube([point(.49*r,-t,-t*.58),point(.49*r,t,t*.58)],r*.093,4);
  }
  // Les deux bras ont un profil conique commun. Les plis s'accumulent à la
  // jonction du bracelet, dans le sens de l'axe du bras et non de la caméra.
  function sleeve(b,right){
    const origin=right?[.089,-.191,.062]:[-.144,-.091,.083];
    const axis=right?[.552,-.397,.734]:[-.541,-.561,.626];
    const at=(t,r=.08)=>{
      const elbow=right?0:smoothstep(.367,.98,t);
      return [origin[0]+t*axis[0],origin[1]+t*axis[1]-.092*elbow,origin[2]+t*axis[2]+.137*elbow,r];
    };
    const bands=[.173,.211,.292,.355];
    const path=[];
    for(let i=0;i<60;i++){
      const t=i*.02;
      let r=.068+.039*sin(min(PI*.55,t*3.1))+.005*sin(62*t+1.6*sin(t*24))+.002*cos(119*t);
      // Le cuir comprime les plis au lieu de les traverser.
      for(const f of bands)r=min(r,.084+f*.058+.64*max(0,abs(t-f)-.019));
      const q=at(t,t<.13?min(.079,r):r);
      path.push([...q,.84+.11*sin(62*t+1.6*sin(24*t))]);
    }
    b.ink('cloth',0x2a292c).tube(path,.075,16);
    const strap=(f,id,color,r,w,h=.004)=>{
      const points=[at(f-w*.86,r-.019),at(f-w,r-h),at(f-w*.79,r),at(f+w*.79,r),at(f+w,r-h),at(f+w*.86,r-.019)];
      b.ink(id,color).tube(points,r,16);
    };
    strap(.039,'cord',leather,.082,.043);
    strap(.014,'cord',0x231e1b,.084,.006);
    strap(.085,'cord',0x32221b,.088,.027);
    strap(.108,'brass',oxide,.088,.006);
    strap(.118,'brass',copper,.086,.003);
    for(const t of bands)strap(t,'cord',0x30231f,.092+t*.059,.013);
    if(right)return;
    const [x,y,z]=at(.069);
    b.ink('iron',0x3e3b36).box(x-.022,y+.059,z+.043,.117,.034,.081,.009,.29,.45);
    b.ink('brass',oxide).box(x-.023,y+.077,z+.048,.09,.019,.062,.007,.28,.45);
    b.ink('pit',0x110e0c).box(x-.022,y+.085,z+.048,.078,.016,.051,.003,.29,.45);
    for(let j=0;j<5;j++){
      const t=j*.011;
      b.ink('brass',j===2?brass:copper).box(x-.046+t,y+.085+t*.29,z+.058-t*.5,.005,.009,j===2?.034:.02,.0015,.33,.45);
    }
    // Les surpiqûres sont posées dans le plan de la sangle. Leur poids
    // suit le même segment de la manche jusque dans le creux du coude.
    const u=[.756,0,.654],v=[-.367,.827,.424];
    for(const t of [.014,.074,.173,.292]){
      const [x,y,z]=at(t);
      const r=t<.11?.086:.094+t*.059;
      for(let j=0;j<12;j++){
        const point=a=>[x,y,z].map((p,k)=>p+r*(u[k]*cos(a)+v[k]*sin(a)));
        const a=.072+.207*j;
        b.ink('cloth',0x88604b).tube([point(a),point(a+.114)],.00125,4);
      }
    }
  }

  function supportHand(b){
    sleeve(b,false);
    // Dos de main gauche, paume, éminences et renforts métacarpiens. Le
    // pouce remonte à gauche du fût, les phalanges ferment la prise à droite.
    b.ink('cord',0x2e2521).loft([
      [-.121,.039,.037,-.158,.104],[-.103,.061,.071,-.142,.077],
      [-.078,.075,.096,-.118,.041],[-.055,.085,.112,-.091,.01],
      [-.017,.074,.108,-.091,-.003],[.027,.058,.09,-.097,.004],
      [.048,.038,.071,-.104,.017],[.054,.015,.045,-.11,.018],[.055,0,0,-.116,.016]
    ],22,(p,a,z,theta)=>{
      p[0]+=.009*cos(p[2]*106)*max(0,-a);
      p[3]=.82+.13*cos(3*theta+17*p[1]);
    });
    const finger=(path,r)=>{
      b.ink('cord',0x342c28).tube(path,r,11);
    };
    for(let j=0;j<4;j++){
      const z=-.076+j*.046,r=[.026,.027,.025,.021][j],end=[.061,.071,.064,.043][j];
      const y=-.034+.005*cos(j*2.7);
      finger([[-.129,.018,z,r*1.12],[-.133,-.011,z,r*1.28],[-.111,y,z,r*1.17],
        [-.068,y-.015,z,r*1.06],[-.029,y-.022,z,r*.97],[-.016,y-.018,z,r*1.11],
        [.018,y-.013,z,r*.94],[end-.006,y+.007,z,r*.97],
        [end+.01,y+.021,z,r*.93],[end+.021,y+.047,z,r*.87],
        [end+.019,y+.066,z-.003,r*.59],[end+.016,y+.074,z-.006,0]],r);
      b.ink('cord',0x241815).oval(-.136,.008,z,.029,.032,r*.938,12,7);
      b.ink('iron',0x494442).oval(-.151,.011,z,.019,.023,r*.728,10,7);
      b.ink('cloth',0xae8b6a).tube([[-.162,-.012,z-.006],[-.171,.009,z],[-.157,.034,z+.006]],.0018,5);
      b.ink('cord',0x211710).ring(-.041,y-.018,z,.028,r*.93,.0021,14,5,'yz');
      b.ink('cord',0x31231c).tube([[end-.003,y+.001,z,r*1.03],[end+.009,y+.009,z,r*1.04]],r*1.01,13);
    }
    const thumb=[[-.112,-.047,.063,.049],[-.125,-.009,.044,.046],[-.13,.027,.019,.041],
      [-.127,.059,-.014,.036],[-.12,.081,-.047,.034],[-.11,.119,-.062,.029],
      [-.086,.133,-.064,.024],[-.071,.132,-.068,.011],[-.069,.128,-.068,0]];
    finger(thumb,.035);
    b.ink('cord',0x261c1a).tube([[-.146,.035,-.004,.022],[-.143,.066,-.025,.024],[-.13,.092,-.041,.019],
      [-.12,.113,-.055,.015]],.015,10);
    for(let i=0;i<5;i++){
      const t=i/5;
      b.ink('cloth',0xad8662).tube([[-.157+.032*t,.036+.085*t,-.003-.051*t],[-.15+.032*t,.049+.081*t,-.005-.052*t]],.0015,5);
    }
    b.ink('cord',0x251c19).box(-.157,-.047,.062,.027,.068,.094,.009,-.41,.2);
    b.ink('brass',oxide).box(-.168,-.042,.059,.022,.043,.062,.006,-.39,.2);
    rivet(b,-.179,-.039,.061,.009,brass,'x');
  }
  function gripHand(b){
    sleeve(b,true);
    b.ink('cord',leather).loft([[-.286,.023,.052,.09,.037],[-.258,.074,.083,.086,.024],
      [-.217,.083,.095,.073,.021],[-.166,.076,.085,.071,.014],[-.139,.081,.082,.069,.009],
      [-.103,.068,.076,.081,.004],[-.088,0,0,.068,.026]],20);
    for(let j=0;j<3;j++){
      const y=-.229+.043*j;
      const path=[[.113,y,.012,.029],[.098,y,-.041,.029],[.07,y,-.066,.028],
        [.033,y,-.083,.024],[.001,y,-.087,.026],[-.037,y,-.075,.022],
        [-.058,y,-.047,.022],[-.063,y,-.031,.02],[-.059,y,-.005,0]];
      b.ink('cord',0x332927).tube(path,.025,12);
      b.ink('cord',0x211816).tube([[-.031,y,-.077,.025],[-.048,y,-.06,.026]],.022,11);
      b.ink('cloth',0x765844).tube([[-.055,y+.012,-.064],[-.071,y+.009,-.041],[-.077,y+.002,-.027]],.002);
    }
    b.ink('cord',0x35231b).tube([[.104,-.112,.031,.033],[.04,-.094,.069,.036],[-.007,-.103,.076,.03],
      [-.041,-.131,.059,.027],[-.054,-.138,.034,.026],[-.057,-.144,.008,0]],.031,13);
    b.ink('cord',leather).tube([[.11,-.107,-.003,.027],[.09,-.108,-.074,.029],
      [.057,-.121,-.117,.023],[.015,-.147,-.129,.019],[-.009,-.154,-.118,.018],[-.018,-.159,-.093,0]],.02,12);
  }
  // Fraisage, collerettes et garnitures restent sur leur pièce mobile.
  // Une seule géométrie multimatériau est ajoutée par mécanisme.
  function receiver(b,id,r,h,length){
    const accent=({smg:0x286864,shotgun:0x916549,exorcist:0x256c67,nailgun:copper,
      chainlance:0x7d556f,saw:0x945129,capsule:0x276556,echo:0x71658f})[id]||0x8e5732;
    const ry=r*.85+.032;
    // Plaque ajourée autour du vrai indicateur de charge.
    for(const s of both){
      b.ink('iron',0x414345).box(.057*s,.046,.144,.012,.059,.011,.002);
      b.ink('iron',0x504b45).box(0,.046+s*.026,.143,.111,.008,.01,.002);
      rivet(b,.056*s,.063,.149,.0042,brass);
      rivet(b,.056*s,.028,.149,.0036,steel);
      b.ink('brass',accent).box(.067*s,.044,.135,.007,.052,.006,.001);
      // Découpe de chaque tranche de la boîte de culasse.
      b.ink('iron',0x25282b).box(s*.089,-.001,.102,.017,.103,.059,.004);
      for(let j=0;j<5;j++){
        const y=-.034+.016*j;
        b.ink('iron',j===4?accent:0x484644).box(.078*s,y,.13,.021,.006,.013,.002);
      }
      rivet(b,.082*s,.019,.138,.007,brass);
      b.ink('brass',accent).box(r*.795*s,r*.8,-.109,.007,.011,.378,.003);
      b.ink('iron',0x272528).box(s*.061,-.036,.205,.022,.074,.196,.006);
      b.ink('iron',steel).tube([[s*.077,.038,.113],[s*.075,.052,.169],[s*.053,-.011,.287]],.006,9);
      for(let j=0;j<7;j++){
        const z=.129+.024*j;
        b.ink('cord',0x231e19).box(s*.072,-.018,z,.02,.094,.018,.005,.041*s,.076*s);
      }
      // Corps de hausse, échelle sur la face tournée vers le joueur.
      if(id!=='echo'){
        const x=-.035+s*.046;
        const y0=(h+ry)/2;
        b.ink('iron',0x343432).box(x+s*.014,y0,.003,.009,h-ry,.043,.004,s*.141);
        b.ink('iron',0x545450).box(x,h-.011,.028,.021,.021,.005,.002,0,.03);
        rivet(b,x,y0-.003,.031,.006,copper);
        for(let j=0;j<4;j++)b.ink('brass',j===3?0xbe9b5b:0x766345).box(x+s*.011,y0-.014+.008*j,.030,.007,.002,.003,.0007);
      }
    }
    for(let i=0;i<10;i++){
      const z=.077-.039*i;
      for(const s of both){
        // Les stries sont interrompues au passage de la vis de pression.
        const x=s*r*.384;
        b.ink('iron',i%3?0x474848:0x696662).box(x,ry-.001,z,.041,.003,.016,.001);
        b.ink('pit',0x101416).box(x,ry+.0006,z,.032,.002,.005,.0008);
      }
      if(!(i%3))rivet(b,0,ry+.0002,z,.0089,accent,'y');
    }
    // Glissière du volet latéral, axes, sélecteur, évents et fines arêtes.
    b.ink('brass',accent).box(-r*1.141,-.026,-.09,.009,.012,.191,.003);
    for(const z of [.054,-.224]){
      rivet(b,-r*1.18,.009,z,.012,z>0?copper:steel,'x');
      b.ink('iron',0x2a2926).ring(-r*1.19,.009,z,.019,.019,.002,18,6,'yz');
    }
    b.ink('iron',0x292a2a).tube([[-r*1.117,-.038,.017],[-r*1.342,-.038,.017]],.019,15);
    b.ink('brass',brass).box(-r*1.344,-.039,.035,.01,.016,.05,.003);
    for(let j=0;j<3;j++){
      const a=j*.69;
      b.ink('brass',copper).tube([[-r*1.133,-.038+.024*cos(a),.017+.024*sin(a)],
        [-r*1.152,-.038+.035*cos(a),.017+.035*sin(a)]],.0024,4);
    }
    // Étrier du guidon, deux joues qui laissent libre l'axe central.
    for(const s of both){
      const x=-.035+s*.023;
      b.ink('iron',0x383c3e).tube([[x,.064,-length*.67,.01],[x,h*.76,-length*.67,.006],
        [x+s*.009,h-.008,-length*.67,.004]],.008,8);
      rivet(b,x,.109,-length*.67,.004,copper);
      for(let i=0;i<4;i++){
        const y=-.174+.012*i;
        b.ink('cord',0x443028).box(.062*s,y,.017,.008,.007,.103,.002);
      }
    }
    // Pontet et garniture, ouverts sous la détente.
    b.ink('iron',0x1f2021).tube([[0,-.116,-.02],[0,-.186,-.05],[0,-.193,-.127],
      [0,-.174,-.151],[0,-.091,-.16]],.011,9);
    b.ink('brass',oxide).tube([[0,-.108,-.079],[0,-.122,-.093],[0,-.158,-.081]],.008,9);
    // Fer d'estampage latéral et marques de contrôle, différents par arme.
    b.ink('iron',0x584836).box(-r*1.11,.041,-.245,.009,.038,.124,.004);
    b.ink('pit',0x221b13).box(-r*1.165,.041,-.245,.004,.031,.103,.001);
    const stamp=Object.keys(NT.Data.WEAPONS).indexOf(id)+1;
    for(let j=0;j<11;j++){
      const k=(stamp>>j%4)&1;
      b.ink('brass',k?brass:oxide).box(-r*1.2,.041,-.287+.0085*j,.002,k?.023:.012,j%2?.003:.005,.0007);
    }
    if(id!=='saw'&&id!=='chainlance')b.ink('brass',accent).ring(.001,.008,-length+.012,.039,.039,.006,24);
  }
  function latch(b,r){
    b.ink('iron',0x4b4842).box(-r*1.255,.017,-.057,.036,.027,.077,.006);
    b.ink('iron',0x212327).box(-r*1.463,.017,-.042,.016,.043,.051,.003);
    for(let j=0;j<5;j++)b.ink('iron',0x69655e).box(-r*1.542,.016,-.026-.008*j,.005,.035,.004,.0015);
    rivet(b,-r*1.261,.017,-.082,.006,brass);
  }

  function specific(b,id,r,h,part){
    if(id==='rifle'||id==='smg'){
      const compact=id==='smg',accent=compact?0x307470:copper;
      if(part==='feed'){
        for(let i=0;i<4;i++){
          const z=-.195+i*.026;
          b.ink('iron',0x36393a).tube([[-.038,-.131,z],[-.038,-.271,z+.024],[-.037,-.346,z+.038]],.005,7);
        }
        b.ink('brass',accent).box(-.045,-.311,-.145,.009,.014,.126,.003);
      }else{
        const y=compact?.054:.061;
        for(let i=0;i<(compact?5:7);i++){
          const z=-.349-.031*i;
          b.ink('iron',i===1?accent:0x3c3933).ring(0,.011,z,.072,.072,.003,17,6);
          b.ink('pit',0x101314).box(-.063,y,z,.023,.009,.022,.003,.59);
        }
        if(compact){
          b.ink('brass',accent).tube([[-r,.045,.089],[-.113,.065,.114],[-.123,.067,-.134],
            [-.096,.036,-.311],[-.067,.006,-.485]],.009,10);
        }else{
          b.ink('iron',0x4a4741).tube([[-.056,.059,-.32],[-.058,.064,-.464],
            [-.042,.066,-.542],[-.038,.037,-.693]],.0087,10);
        }
      }
    }else if(id==='shotgun'){
      if(part==='feed'){
        for(let i=0;i<4;i++){
          const z=.018-.065*i;
          b.ink('brass',brass).ring(-.114,.061,z,.023,.023,.003,20,6,'xz');
          rivet(b,-.111,.062,z,.008,oxide,'y');
          for(const y of [-.012,-.098])b.ink('cord',0x421717).ring(-.124+.168*y,y,z,.027,.027,.0026,16,6,'xz');
        }
      } else {
        for(let i=0;i<6;i++)b.ink('iron',oxide).box(-.151,-.015,.042-i*.047,.016,.02,.028,.004);
        b.ink('iron',steel).tube([[-.069,.044,.003,.019],[-.144,.034,.071,.016],[-.156,.027,.137,.011]],.014);
        for(let j=0;j<4;j++)b.ink('brass',j%2?copper:oxide).ring(0,.033,-.81-.032*j,.049,.048,.004,20);
      }
    }else if(id==='nailgun'){
      if(part==='feed'){
        for(let j=0;j<14;j++){
          const a=j*tau/14,y=-.177+.095*cos(a),z=-.201+.095*sin(a);
          b.ink('brass',j%2?copper:steel).tube([[-.137,y,z],[-.158,y,z]],.01,8);
          rivet(b,-.161,y,z,.0066,oxide,'x');
        }
        b.ink('iron',0x3a3331).ring(-.154,-.177,-.201,.066,.066,.008,21,6,'yz');
      }else{
        b.ink('cord',0x361b12).tube([[-.044,.026,.103],[-.174,.059,.068],[-.183,.087,-.018],
          [-.175,.107,-.217],[-.155,.076,-.286],[-.079,.054,-.411]],.013,11);
        for(let j=0;j<6;j++)b.ink('brass',oxide).ring(-.138,.069,.021-j*.011,.037,.039,.003,18);
        for(const z of [-.334,-.445,-.512])b.ink('brass',brass).ring(0,.023,z,.106,.106,.006,22);
      }
    }else if(id==='chainlance'){
      if(part==='feed'){
        b.ink('brass',oxide).ring(-.228,-.025,-.265,.109,.106,.009,30,7,'yz');
        for(let j=0;j<12;j++){
          const a=j*tau/12;
          rivet(b,-.228,-.025+.109*cos(a),-.265+.106*sin(a),.0077,brass,'x');
        }
        for(const s of both)b.ink('iron',steel).tube([[s*.212,.042,-.13],[s*.212,.012,-.069],[s*.081,-.01,-.065]],.013,9);
      }else{
        for(let j=0;j<7;j++){
          const z=-.529-j*.056;
          b.ink('iron',j%3?dark:oxide).ring(0,.023,z,.077,.076,.008,23);
        }
        for(const s of both)b.ink('brass',copper).tube([[s*.14,.028,-.906],[s*.033,.013,-1.041],[0,.023,-1.091,0]],.01);
      }
    }else if(id==='exorcist'){
      if(part==='feed'){
        for(const s of both)for(let j=0;j<10;j++){
          const a=j*tau/10;
          b.ink('iron',0x3c5a5d).tube([[s*.127+.057*sin(a),.006+.057*cos(a),-.32],
            [s*.127+.057*sin(a),.006+.057*cos(a),.005]],.0053);
        }
      }else{
        for(const s of both){
          const x=s*.112;
          b.ink('cord',0x102525).tube([[s*.143,.004,.009],[s*.198,-.016,.031],[s*.208,-.111,-.247],
            [s*.159,-.13,-.39],[x,-.039,-.452],[s*.039,.011,-.523]],.014,11);
          b.ink('brass',brass).tube([[s*.065,.086,-.191],[s*.129,.075,-.331],[s*.076,.05,-.56],[s*.028,.059,-.736]],.006);
        }
      }
    }else if(id==='saw'){
      if(part==='feed'){
        for(let j=0;j<6;j++)rivet(b,-.173,-.043,-.021-j*.044,.006,brass,'x');
        b.ink('brass',copper).box(-.123,-.047,.042,.071,.11,.015,.006);
        b.ink('iron',0x323532).box(-.123,-.047,.049,.062,.098,.008,.006);
      }else{
        b.ink('cord',0x513524).tube([[-.116,.01,-.215],[-.122,.051,-.288],[-.142,.022,-.367],
          [-.137,.034,-.582],[-.135,.069,-.648],[-.051,.039,-.735]],.01,11);
        for(let j=0;j<11;j++)b.ink('brass',j%3?0x805939:steel).ring(-.138,.035,-.388-j*.019,.01,.01,.003,10,5);
      }
    }else if(id==='capsule'){
      if(part==='feed'){
        for(let j=0;j<4;j++){
          const a=j*PI*.5+PI*.25,x=.146*sin(a),y=.146*cos(a);
          b.ink('iron',0x326255).ring(x,y,.019,.063,.063,.005,24,7);
          b.ink('brass',brass).ring(x,y,.033,.026,.026,.003,18);
          rivet(b,x,y,.037,.0095,copper);
          for(let k=0;k<8;k++){
            const l=k*tau/8;
            b.ink('iron',steel).tube([[x+.068*sin(l),y+.068*cos(l),-.239],
              [x+.068*sin(l),y+.068*cos(l),-.026]],.003);
          }
        }
      }else{
        b.ink('brass',0x9c692f).tube([[-.247,-.111,-.353],[-.224,-.117,-.435],
          [-.148,-.057,-.481],[-.073,.012,-.531]],.014);
        for(let j=0;j<5;j++)rivet(b,-.232,-.114+j*.039,-.316,.0095,steel);
      }
    }else if(id==='echo'){
      if(part==='feed'){
        for(let j=0;j<4;j++){
          rivet(b,-.051,-.284,-.204+.027*j,.0062,copper,'x');
          b.ink('brass',0x53425c).box(-.049,-.214,-.208+.027*j,.006,.105,.009,.0015);
        }
      }else{
        for(const [z,d] of [[.031,.196],[-.275,.247]]){
          const x=-.035;
          for(let j=0;j<24;j++){
            const a=tau*j/24,k=d*.504;
            b.ink('iron',j%4?0x373231:copper).box(x-k*sin(a),h+k*cos(a),z,.009,.011,.044,.002,a);
          }
          b.ink('brass',oxide).ring(x,h,z+.02,d*.476,d*.476,.004,38);
          rivet(b,x-.106,h,z+.025,.009,copper);
        }
      }
    }
  }
  function lathe(b,n){
    // Chanfrein aux deux bouts. Les faces planes ont leurs propres normales.
    b.loft([[-.5,0],[-.5,.447],[-.489,.489],[-.461,.5],[.461,.5],[.489,.489],[.5,.447],[.5,0]],n);
  }
  function circularSaw(b){
    // Couronne de coupe en rotation, évidements de dilatation et clous du moyeu.
    for(let i=0;i<18;i++){
      const a=i*tau/18,c=cos(a),s=sin(a);
      b.ink('iron',i%3?steel:oxide).tube([[-.014,c*.147,s*.147,.021],[-.007,c*.163,s*.163,.017],
        [-.002,.182*cos(a-.046),.182*sin(a-.046),.008],[-.002,.19*cos(a-.109),.19*sin(a-.109),0]],.02,6);
      if(i%2===0){
        rivet(b,-.019,c*.061,s*.061,.006,brass,'x');
        b.ink('pit',0x121314).oval(-.015,c*.117,s*.117,.002,.013,.013,9,6);
      }
    }
    for(const r of [.045,.081,.132])b.ink('brass',oxide).ring(-.018,0,0,r,r,.003,32,6,'yz');
  }
  // Réserves du secteur. Les signes et le verre restent lisibles de dos,
  // sous une lumière rasante et à travers les impulsions du portail.
  const supplies={
    // Bobines de la grille de choc. Les isolateurs rainurés séparent les deux
    // bornes de la tresse de cuivre qui alimente le noyau.
    shock(b){
      b.ink('iron',steel).loft([[-.391,0],[-.391,.376],[-.367,.419],[-.288,.413],[-.251,.34],[-.251,0]],18);
      b.ink('glass',0x1fccda).loft([[-.27,.118],[.249,.097],[.31,0]],12);
      for(let i=0;i<6;i++)b.ink('brass',copper).ring(0,-.17+i*.061,0,.128,.128,.015,11,5,'xz');
      for(const x of both){
        const q=x*.253;
        const stack=[[-.28,.132],[-.136,.089]];
        for(let i=0;i<5;i++){
          const y=i*.076-.141;
          stack.push([y+.022,.147],[y+.044,.131],[y+.064,.082]);
        }
        stack.push([.313,.079],[.346,0]);
        b.ink('bone',0x939287).loft(stack.map(([y,r])=>[y,r,r,q,0]),10);
        b.ink('brass',brass).oval(q,.324,0,.104,.116,.104);
        b.ink('glass',0x49e0e8).tube([[q*.768,.369,0],[q*.373,.394,0],[q*.306,.281,0],[0,.275,0]],.02,6);
        b.ink('glass',0x38acc5).box(0,-.321,x*.407,.144,.059,.022);
      }
    },
    // Lecture magnétique recto verso, le ruban passe sur les deux galets
    // du bas. La fenêtre reprend la lueur de l'archive tant qu'elle est scellée.
    archive(b){
      b.ink('iron',0x303d3b).box(0,0,0,1.08,.726,.265,.051);
      b.ink('brass',oxide).box(0,-.221,0,1.106,.151,.301,.014);
      for(const s of both){
        b.ink('cord',leather).box(.488*s,0,0,.049,.747,.317,.011);
        b.ink('iron',steel).box(0,0,s*.139,.911,.603,.048,.009);
        b.ink('pit',soot).box(0,.064,s*.166,.811,.404,.051,.012);
        b.ink().box(0,-.22,s*.173,.406,.059,.033,.011);
        for(const x of both){
          const q=x*.207;
          b.ink('iron',dark).oval(q,.066,s*.194,.184,.184,.014,14,6);
          b.ink('brass',copper).ring(q,.066,s*.209,.167,.167,.014,18,5);
          b.ink().ring(q,.066,s*.219,.124,.124,.011,18,5);
          b.ink('brass',brass).oval(q,.066,s*.218,.061,.061,.025);
          for(let j=0;j<3;j++){
            const a=tau*j/3+q;
            b.ink('iron',steel).box(q+.09*sin(a),.066+.09*cos(a),s*.227,.029,.135,.021,.005,-a);
          }
          b.ink('iron',brass).oval(.361*x,-.228,s*.185,.038,.038,.025);
        }
        b.ink('cord',0x452a17).tube([[-.369,.05,.198*s],[-.401,-.19,.198*s],[-.361,-.261,.198*s],
          [.361,-.261,.198*s],[.401,-.19,.198*s],[.369,.05,.198*s]],.009,5);
      }
    },
    witness(b){
      // La flamme est suspendue entre deux embouts étagés, sous verre armé.
      b.ink().loft([[-.357,0],[-.251,.118],[-.173,.168],[-.035,.162,.135,-.024],
        [.086,.108,.103,.015],[.249,.071,.061,.062],[.361,0,0,-.028]],15);
      for(const s of both){
        const stack=[[.244,.086],[.284,.217],[.304,.263],[.383,.265],
          [.397,.207],[.442,.159],[.462,0]];
        if(s<0)stack.reverse();
        b.ink('iron',steel).loft(stack.map(([y,r])=>[s*y,r]),18);
        for(const y of [.301,.397])b.ink('brass',brass).ring(0,s*y,0,y===.301?.253:.196,y===.301?.253:.196,.02,18,6,'xz');
        b.ink('brass',copper).ring(0,s*.497,0,.094,.1,.027,13,6);
      }
      for(let i=0;i<6;i++){
        const a=tau*i/6;
        b.ink('brass',i%2?oxide:brass).tube([[-.348,.235],[-.23,.23],[0,.259],[.224,.23],[.348,.235]]
          .map(([y,r])=>[r*sin(a),y,r*cos(a)]),.02,5);
      }
    },
    pedestal(b){
      b.ink('iron',0x545353).loft([[-.49,0],[-.49,.491],[-.42,.52],[-.19,.52],
        [-.142,.429],[.247,.392],[.269,.454],[.442,.433],[.48,.402],[.48,0]],16);
      b.ink('brass',copper).ring(0,.32,0,.438,.438,.034,20,6,'xz');
      b.ink('pit',dark).loft([[.467,.316],[.497,.306],[.497,0]],18);
      for(let i=0;i<8;i++){
        const a=i*tau/8;
        b.ink('brass',brass).box(.427*sin(a),.001,.427*cos(a),.067,.57,.047,.012,0,a);
      }
    },
    stationRing(b){
      b.ink('brass',oxide).ring(0,-.025,0,.41,.41,.016,34,5,'xz');
      b.ink().ring(0,.027,0,.392,.392,.009,36,5,'xz');
      for(let i=0;i<16;i++){
        const a=tau*i/16;
        b.ink().box(.412*sin(a),-.021,.412*cos(a),i%4?.012:.031,.091,.026,.004,0,a);
      }
    },
    seal(b){
      b.ink('brass',brass).ring(0,0,0,.38,.38,.054,20,6);
      for(const s of both)b.ink().box(0,0,0,.132,.583,.132,.02,.56*s);
    },
    health(b){
      b.ink('cord',0x542a22).box(0,-.076,0,.91,.56,.47,.075);
      b.ink('iron',steel).box(0,-.297,0,.943,.12,.48,.035);
      for(const x of [-.24,0,.24]){
        b.ink('glass',0xe83423).loft([[.164,.104],[.33,.102],[.38,.064],[.42,.056]].map(
          ([y,r])=>[y,r,r,x,0]),10);
        b.ink('brass',brass).tube([[x,.37,0],[x,.44,0],[x,.456,0,.062],[x,.456,0,0]],.079,10);
      }
      for(const side of both){
        const z=side*.241;
        b.ink('cord',leather).box(.288*side,-.06,0,.112,.586,.494,.019);
        b.ink('glass',0xe7181f).box(0,-.042,z,.112,.41,.031,.011);
        b.box(0,-.042,z,.41,.112,.028,.011);
        b.ink('brass',copper).box(.288*side,.058,z,.134,.072,.062,.015);
        b.ink('glass',0xd02c2f).box(.456*side,-.081,0,.026,.148,.3,.012);
      }
    },
    armor(b){
      // Trois écailles de gorge, rivetées sur la doublure bleue.
      for(let i=0;i<3;i++){
        const w=.43-.041*i, h=.425-.211*i,d=.21-.031*i;
        const edge=i===2?.007:.134;
        b.ink('iron',i===0?0x49727b:0x273b4a).loft([
          [h-.439,0],[h-.386,edge,.06],[h-.249,w*.863,d*.8],
          [h-.165,w,d],[h-.045,w,d],[h,w*.97,d*.94],[h,0]
        ],12,(p,s,c,a,j)=>{if(j>2)p[1]+=.078*abs(s);});
        for(const z of both){
          b.ink('glass',0x2cafcf).tube([
            [-w*.934,h-.105,z*d*.281,.02],[-w*.59,h-.151,z*d*.82],
            [0,h-.215,z*d*.96],[w*.59,h-.151,z*d*.82],[w*.934,h-.105,z*d*.281,.02]
          ],.036,6);
        }
      }
      for(const x of both){
        b.ink('brass',brass).oval(.277*x,.393,.157,.04,.04,.024,7,5);
      }
    },
    ammo(b){
      b.ink('iron',dark).box(0,-.095,0,1.103,.552,.6,.056);
      b.ink('iron',0x776451).box(0,.141,0,1.14,.134,.619,.039);
      for(let i=-2;i<=2;i++){
        const x=i*.194;
        b.ink('brass',brass).tube([[x,.192,0],[x,.267,0],[x,.304,0,.054],[x,.338,0,.054]],.081,8);
        b.ink('glass',0xeb8124).tube([[x,.336,0,.056],[x,.392,0,.046],[x,.47,0,.005]],.051,8);
      }
      for(const side of both){
        b.ink('iron',steel).box(.409*side,-.089,0,.092,.567,.642,.025);
        b.ink('brass',brass).box(.409*side,.083,side*.321,.153,.177,.04,.019);
        b.ink('glass',0xe5892a).box(side*.542,-.122,0,.033,.075,.501,.009);
        for(let i=-1;i<=1;i++)b.box(.147*i,-.107,side*.301,.078,.304,.035,.01,-.247);
      }
    },
    essence(b){
      b.ink('glass',0xc93994).loft([[-.463,0],[-.194,.217],[.151,.24],[.31,.155],[.44,0]],8);
      for(let i=0;i<6;i++){
        const a=tau*i/6;
        b.ink('brass',i%2?copper:brass).tube([[-.441,.104],[-.364,.164],[-.224,.28],
          [.116,.299],[.233,.242],[.381,.238],[.443,.112]].map(([y,r])=>[sin(a)*r,y,cos(a)*r]),.026,6);
      }
      for(const s of both){
        b.ink('iron',steel).tube([[0,.37*s,0,.113],[0,.438*s,0,.159],[0,.475*s,0,.142],
          [0,.475*s,0,0]],.111,10);
        b.ink('brass',brass).ring(0,.391*s,0,.149,.149,.028,12,5,'xz');
      }
      b.ring(0,.533,0,.099,.085,.029,12,6);
    }
  };
  // Le haut du moule pointe le long de la vitesse instantanée.
  const missiles={
    grenade(b){
      b.ink('iron',0x413631).loft([[-.423,0],[-.423,.244],[-.344,.337],
        [.166,.337],[.24,.311],[.283,.188],[.283,0]],12);
      for(let j=0;j<10;j++){
        const a=tau*j/10;
        b.ink('iron',0x695840).box(sin(a)*.328,-.086,cos(a)*.328,.167,.432,.066,.023,0,a);
      }
      b.ink('brass',brass).box(0,.35,0,.423,.157,.211,.041);
      b.box(.287,.296,0,.32,.067,.196,.019,-.681);
      b.ink('glass',0xeb6920).ring(0,.181,0,.332,.332,.051,16,6,'xz');
      b.ring(0,-.312,0,.332,.332,.035,16,6,'xz');
      b.oval(-.121,.359,.105,.047,.05,.024,8,4);
    },
    hook(b){
      b.ink('iron',steel).ring(0,-.367,0,.109,.115,.041,12,6);
      b.tube([[0,-.29,0],[0,.106,0,.109],[0,.314,0,.082],[0,.55,0,0]],.057,8);
      for(let i=0;i<3;i++){
        const a=tau*i/3;
        b.ink('iron',0xa6a7a5).tube([[.091,.282,.076],[.204,.197,.089],[.342,.034,.069],
          [.389,-.138,.044],[.291,-.293,0]].map(([r,y,w])=>[sin(a)*r,y,cos(a)*r,w]),.07,6);
      }
      b.ink('glass',0xc1baad).ring(0,.164,0,.126,.126,.069,11,6,'xz');
    },
    bone(b){
      b.ink('bone',0xcdb197).loft([[-.51,0],[-.398,.069],[-.28,.092],[.107,.197],
        [.286,.152,.151,.02],[.402,.096,.073,.04],[.552,0,0,.02]],8);
      for(let i=0;i<4;i++){
        const a=tau*i/4, x=sin(a),z=cos(a);
        b.ink('glass',0xf3b282).tube([[x*.053,-.378,z*.053,.05],[x*.094,-.046,z*.094,.071],
          [x*.158,.162,z*.158,.04],[x*.358,-.132,z*.358,0]],.057,5);
      }
    },
    sentence(b){
      b.ink('glass',0xf0201f).loft([[-.419,0],[-.055,.248],[.164,.207],[.559,0]],6);
      for(const s of both){
        b.ink('brass',brass).box(s*.233,-.116,0,.084,.631,.074,.021,s*.345);
        b.ink('glass',0xff5333).box(s*.274,-.193,0,.046,.33,.083,.01,s*.345);
      }
      b.ink('iron',steel).ring(0,.027,0,.31,.31,.053,13,6,'xz');
    },
    bolt(b){
      b.ink('glass',0xda3465).loft([[-.535,0],[-.01,.231],[.248,.193],[.487,0]],8);
      b.ink('iron',0x79424f);
      for(let j=0;j<4;j++){
        b.tube(Array.from({length:8},(_,i)=>{
          const a=tau*j/4+i*.467,r=.253*sin(PI*i/7);
          return [sin(a)*r,.101*i-.356,cos(a)*r,.032+.022*sin(PI*i/7)];
        }),.03,5);
      }
    },
    corruption(b){
      b.ink('glass',0xdc3185).oval(0,.05,0,.311,.379,.311,11,6);
      for(let i=0;i<7;i++){
        const a=tau*i/7,x=sin(a),z=cos(a);
        b.ink('skin',0x813248).tube([[x*.17,.246,z*.17,.093],[x*.331,.089,z*.331,.064],
          [x*.358,-.034,z*.358,.038],[(x+.099)*.351,-.216,z*.339,.047],[x*.227,-.531,z*.23,0]],.04,5);
      }
    }
  };
  // Le cache est lié au jeu de maillages du contexte WebGL. Aucun état de
  // partie, matériau animé ni graine de combat ne passe par les moules.
  const props=new WeakMap();
  function prop(renderer,id){
    const shapes=Object.hasOwn(supplies,id)?supplies:missiles;
    if(!Object.hasOwn(shapes,id))return null;
    let cache=props.get(renderer.meshes);
    if(!cache){
      cache=new Map();
      props.set(renderer.meshes,cache);
    }
    if(!cache.has(id)){
      const b=new NT.Sculpt(true);
      shapes[id](b);
      const mesh=b.mesh(renderer.gl,'item/'+id);
      cache.set(id,mesh);
      renderer.currentMesh=null;
    }
    return cache.get(id);
  }
  function build(renderer){
    const cache=new Map();
    function mesh(name,fn,weight){
      if(!cache.has(name)){
        const b=new NT.Sculpt();
        fn(b);
        const item=b.mesh(renderer.gl,'weapon/'+name,weight?'wrist':null,weight);
        cache.set(name,item);
        renderer.currentMesh=null;
      }
      return cache.get(name);
    }
    // Le même couple de mains est partagé par les neuf armes, y compris les
    // poids qui maintiennent la manche au bord de l'écran à la recharge.
    const left=mesh('support',supportHand,(x,y,z)=>smoothstep(-.052,.243,-.541*(x+.144)-.561*(y+.091)+.626*(z-.083)));
    const right=mesh('grip',gripHand,(x,y,z)=>smoothstep(-.064,-.096,z)*smoothstep(-.153,-.117,y));
    return {
      rounded:mesh('milled',b=>b.box(0,0,0,1,1,1,.054)),
      cast:mesh('cast',b=>b.box(0,0,0,1,1,1,.097)),
      outer:mesh('barrel',b=>lathe(b,16)),
      cap:mesh('valve',b=>lathe(b,12)),
      fit(id,add,m,r,h,length,support,palmY){
        const zero=[0,0,0],unit=[1,1,1];
        const insert=(shape,mat,tag,group='frame',position=zero)=>add(shape,mat,position,unit,tag,zero,group);
        insert(left,m.glove,'handL','support',[0,palmY,support]);
        insert(right,m.glove,'handR');
        insert(mesh(id+'-cast',b=>{
          receiver(b,id,r,h,length);
          specific(b,id,r,h,'frame');
        }),m.steel,'engraving');
        insert(mesh('bolt-'+r,b=>latch(b,r)),m.steel,'latch','bolt');
        const metal=({rifle:m.dark,smg:m.dark,shotgun:m.brass,nailgun:m.steel,
          chainlance:m.steel,exorcist:m.steel,saw:m.dark,capsule:m.dark,echo:m.dark})[id];
        insert(mesh(id+'-feed',b=>specific(b,id,r,h,'feed')),metal,'inlay','feed');
        if(id==='saw')insert(mesh('teeth',circularSaw),m.steel,'spoke','wheel');
      }
    };
  }
  // Inventaire en vitrine. Aucune reprise de la pose courante ni des mains.
  // Le pivot se situe à mi-distance du canon et de la crosse. La scie est
  // dessinée dans son repère de montage comme sur l'arme effectivement livrée.
  const presentations=new WeakMap();
  function hologram(renderer,visual){
    if(!visual||!renderer.gl)return null;
    if(!presentations.has(visual)){
      const {mat4,mat4Multiply}=NT.Math;
      const parts=[],offset=.5*(visual.muzzle.z+.281);
      for(const p of visual.parts){
        if(p.tag==='handL'||p.tag==='handR')continue;
        const matrix=p.joint==='wheel'?mat4Multiply(mat4(),visual.mount,p.matrix):p.matrix.slice();
        matrix[14]-=offset;
        matrix[13]+=.066;
        parts.push({mesh:p.mesh.mid||p.mesh,matrix});
      }
      const copy=NT.Engine.Mesh.merge(renderer.gl,parts);
      presentations.set(visual,copy);
      renderer.currentMesh=null;
    }
    return presentations.get(visual);
  }
  NT.Armory={build,prop,hologram};
})();
