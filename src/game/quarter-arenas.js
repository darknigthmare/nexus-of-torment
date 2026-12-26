(function () {
  'use strict';

  const NT = window.NT = window.NT || {};
  const sides = [-1,1];
  const up = 2.4, slope = .2;
  const galleryHeight = (x,z) => Math.min(up,Math.max(0,(6-z)*slope));

  // Intersection exacte des deux paliers et de la pente, y = (6-z)*0,2.
  // Les projectiles rasants ne traversent pas le sol pour atteindre l'étage.
  function galleryRay(origin,direction) {
    let nearest=Infinity;
    for (const [height,gradient,lo,hi] of [[up,0,-Infinity,-6],[up/2,slope,-6,6],[0,0,6,Infinity]]) {
      const velocity=direction.y+gradient*direction.z;
      if(velocity>=0) continue;
      const t=(height-origin.y-gradient*origin.z)/velocity;
      const z=origin.z+t*direction.z;
      if(t>=0 && t<nearest && z>=lo && z<=hi) nearest=t;
    }
    return nearest;
  }
  const map = (width,depth) => ({
    bounds:{ minX:1.3-width/2, maxX:width/2-1.3, minZ:1.3-depth/2, maxZ:depth/2-1.3 },
    floor:{ width,depth,grooveStep:4,sigilStep:8 },
    spawns:sides.flatMap(s=>[
      ...[-.36,-.18,0,.18,.36].map(f=>[width*f,s*(depth/2-4)]),
      ...[-.34,-.16,0,.16,.34].map(f=>[s*(width/2-4),depth*f])
    ]),
    geometry:[],pillars:[],startFacing:[0,0,0]
  });
  const lighting = (...rows)=>rows.map(([x,y,z,color,power])=>({position:[x,y,z],color,power}));
  const gate = (y,z)=>({position:[0,y,z],outer:10.4,middle:8,inner:6,disc:7.8});
  const stations = (x,z,sideX,sideZ,shockX,shockZ)=>[
    ['shock','shock',shockX,shockZ,'cyan'],['ammo','ammo',-x,z,'amber'],['med','med',x,z,'ritual'],
    ['armory-smg','armory',-x,-z,'portal','smg'],['armory-nailgun','armory',x,-z,'cyan','nailgun'],
    ['armory-chainlance','armory',-sideX,sideZ,'portal','chainlance'],['armory-exorcist','armory',sideX,sideZ,'cyan','exorcist']
  ];
  const fixings = [[-8,0,-9],[6,0,-9]];

  // Le plan reste distinct des trois secteurs historiques et de leurs sauvegardes.
  NT.QuarterSectors = {
    chapel:{
      ...map(46,46),id:'chapel',name:'Chapelle de Chair',surface:'nave',objectiveAccent:'ritual',
      description:'Deux autels raccordés à une seule conduite. Une porte de service coupe chaque galerie.',
      startPosition:[0,0,14],objectiveAnchors:{hold:[0,0,-6],extraction:[0,0,16]},
      gate:gate(5,-19.5),lighting:lighting([0,5,-12,0xff3449,8],[-14,3,4,0x53ced4,4],[12,3,10,0xeb9960,5]),
      points:{archives:[[-6,0,17],[7,0,-15]],rupture:[[-6,0,-6],[6,0,-6]],carriers:[[-16,0,-3],[16,0,3]]},
      stations:stations(14,13,16,8,0,6),
      cover:sides.flatMap(s=>[[s*6,1,6,4,2,1.3,'fleshDark'],[s*16,1,-9,3,2,1.2,'steel']]),
      build:chapel
    },
    works:{
      ...map(58,48),id:'works',name:'Atelier du Supplice',surface:'ossuary',objectiveAccent:'amber',
      description:'Les vérins du Contremaître pilonnent le retour du convoyeur. Le quai reste à droite.',
      startPosition:[0,0,14],objectiveAnchors:{hold:[0,0,-7],extraction:[0,0,16]},
      gate:gate(5,-20.4),lighting:lighting([0,5,-12,0xff9a47,8],[-15,3,-7,0xf33c22,5],[14,2,2,0x48cbca,5]),
      points:{archives:[[-20,0,-6],[19,0,10]],rupture:fixings,fixings,
        lever:[0,0,5],belt:[[-8,0,-12],[-8,0,0],[6,0,0]],press:[6,0,-12],dock:[15,0,0]},
      stations:stations(16,16,23,4,-14,4),
      cover:sides.flatMap(s=>[[s*8,.9,10,3.8,1.8,1.5,'rust'],[s*16,1.2,-6,1.3,2.4,5,'steel'],[s*20,1,-12,4,2,1.5,'rust']]),
      pillars:sides.flatMap(s=>[[s*11,5,'amber'],[s*19,6,'cyan']]),
      build:works
    },
    gallery:{
      ...map(46,64),id:'gallery',name:'Galerie des Crochets',surface:'ossuary',objectiveAccent:'cyan',
      description:'La coursive surplombe le quai. Les monte-charges séparent la pente centrale des rampes couvertes.',
      floorHeight:galleryHeight,floorRay:galleryRay,startPosition:[0,up,-14],
      objectiveAnchors:{hold:[0,up,-15],extraction:[0,0,24]},
      gate:gate(7.5,-28.6),lighting:lighting([0,6,-19,0x4ebaca,7],[-12,4,1,0xeda768,4],[5,4,16,0x5bc7cf,5]),
      points:{archives:[[16,up,-15],[-13,0,25]],counter:[[-11,up,-14],[0,up,-8]],
        pickup:[-4,0,12],delivery:[3,up,-19],lever:[0,0,11],
        belt:[[7,0,23],[7,0,16],[-7,0,16]],press:[-7,0,23],dock:[-15,0,16]},
      stations:stations(15,21,16,-9,13,10),
      cover:sides.flatMap(s=>[[s*7,up+1,-13,1.3,2,5,'steel'],[s*8,1,10,3.5,2,1.4,'rust']]),
      build:gallery
    },
    heart:{
      ...map(58,58),id:'heart',name:'Cœur du Nexus',objectiveAccent:'cyan',
      description:'Trois secteurs tournent autour des cabines de contrôle. Le rail radial indique la sortie.',
      startPosition:[0,0,19],objectiveAnchors:{hold:[0,0,0],extraction:[0,0,20]},
      gate:gate(5,-26),lighting:lighting([0,4,-17,0x71d2db,7],[-11,3,6,0xce4278,5],[13,3,6,0xf7a969,5]),
      points:{archives:[[-20,0,12],[19,0,-13]],relays:[[-13,0,7],[0,0,-15],[13,0,7]],counter:[[-11,0,-8],[11,0,-8]]},
      stations:stations(17,17,21,2,-5,18),
      cover:sides.flatMap(s=>[[s*6,1,-7,1.4,2,4,'rust'],[s*7,1,8,4,2,1.5,'steel'],[s*17,1,-8,1.4,2,4,'steel']]),
      build:heart
    }
  };

  function chapel(a) {
    const m=a.materials;
    for(const s of sides) {
      // Fenêtre de retour au milieu de chaque cloison. Son battant et son
      // volume bloquant remontent ensemble après le premier porteur.
      for(const z of [-6.5,6.5]) {
        a._part('cube',m.wallDark,[s*11,3,z],null,[1.6,6,8],true,'chapel-screen');
        for(let i=-3;i<=3;i++) {
          const y=4.5+.8*Math.cos(i);
          a._part('cylinder8',m.flesh,[s*10.2,y/2,z+i],null,[.6,y,.63],false,'organ');
          a._part('cylinder8',m.bone,[s*10.2,y,z+i],null,[.73,.42,.71],false,'organ');
          a._beam([s*10.2,y,z+i],[s*7.5,9,z+i],.38,.42,m.fleshDark,'organ');
        }
        a._part('cube',m.cyan,[s*11.83,2,z],null,[.12,.1,7.8],false,'service');
        a.lamps.push({position:[s*14,3,z],color:0x5dbfc9,power:2});
      }
      a._part('cube',m.steel,[s*11,5,0],null,[2,2,5.4],false,'lintel');
      a._part('cube',m.amber,[s*11,3.98,0],null,[1.85,.1,4.96],false,'lintel');
      const {Vec3}=NT.Math;
      a.colliders.push({min:new Vec3(s*11-.65,0,-2.5),max:new Vec3(s*11+.65,4,2.5),tag:'shortcut'});
      a._dynamic('cube',m.rust,[s*11,2,0],[0,0,0],[1.3,4,5],p=>{
        p.transform.position.y=a.shortcutOpen?6:2;
      },'shortcut');
      for(const z of [-10.5,-2.5,2.5,10.5]) {
        a._beam([s*10.8,5,z],[s*5,12,z],.78,.78,m.bone,'transept');
        a._beam([s*5,12,z],[0,13.4,z],.78,.78,m.bone,'transept');
        a._beam([s*10.8,5,z],[s*6.8,9,z],.82,.94,m.flesh,'transept');
      }
      const x=s*6;
      a._part('cube',m.fleshDark,[x,1.25,-9],null,[4.2,2.5,2],true,'altar');
      a._part('cube',m.bone,[x,2.45,-9],null,[4.5,.18,2.35],false,'altar');
      a._part('sphere12',m.heart,[x,4,-9],null,[2.8,4.2,2.7],false,'ventricle');
      for(let i=0;i<5;i++){
        a._part('torusLow',m.rust,[x,2.8+i*.56,-9],[.16,0,s*.14],[3,.82,3],false,'ventricle');
      }
      for(const dx of [-.5,0,.5]) {
        a._beam([x+dx,4,-9],[x+dx,7.3,-9],.35,.35,m.flesh,'supply');
        a._beam([x+dx,7.3,-9],[0,9.3+dx,-9],.35,.35,m.flesh,'supply');
      }
      a._part('cube',m.steel,[x,.025,-7],null,[.46,.05,2],false,'supply');
      a.lamps.push({position:[x,3,-7],color:0xf9533e,power:3},{position:[x,3,8],color:0xef9166,power:2});
    }
    // Une pointeuse à treize heures.
    a._part('cylinder12',m.wallDark,[0,8.5,-9],[Math.PI/2,0,0],[4.8,.7,4.8],false,'dial');
    for(let i=0;i<13;i++) {
      const t=i*Math.PI*2/13;
      a._part('cube',i===1?m.ritualBright:m.bone,[Math.sin(t)*2,8.5+Math.cos(t)*2,-8.6],[0,0,-t],[.17,.54,.11],false,'dial');
    }
    a._dynamic('cube',m.lantern,[0,9.3,-8.5],[0,0,0],[.15,1.7,.1],(p,t)=>{
      const angle=a.game.settings?.reducedMotion?0:Math.floor(t)*Math.PI*2/13;
      p.transform.rotation.z=-angle;
      p.transform.position.set(Math.sin(angle)*.8,8.5+Math.cos(angle)*.8,-8.5);
    },'time-hand');
  }

  function conveyor(a) {
    const m=a.materials, {belt,press,dock}=a.sector.points;
    const run=(from,to,mat)=>{
      const x=(from[0]+to[0])/2,z=(from[2]+to[2])/2;
      const dx=to[0]-from[0],dz=to[2]-from[2],length=Math.hypot(dx,dz);
      const stripe=(u,y,v,w,h,d,surface)=>a._part('cube',surface,[x+(dx?u:v),y,z+(dx?v:u)],null,dx?[w,h,d]:[d,h,w],false,'conveyor');
      stripe(0,0,0,length,.044,1.88,m.wallDark);
      for(const s of sides) stripe(0,.026,s*.88,length,.038,.08,mat);
      for(let u=.5;u<length;u+=1) stripe(u-length*.5,.024,0,.22,.025,1.58,m.steel);
      for(const s of sides){
        const vx=dx/length,vz=dz/length;
        a._beam([x-vx*.3-vz*.54*s,.06,z-vz*.3+vx*.54*s],[x+vx*.3,.06,z+vz*.3],.038,.12,mat,'diverter-arrow');
      }
    };
    run(belt[0],belt[1],m.amber);
    run(belt[1],belt[2],m.amber);
    run(belt[2],press,m.ritual);
    run(press,belt[0],m.ritual);
    run(belt[2],dock,m.cyan);
    const [x,,z]=dock;
    for(const s of sides){
      a._part('cube',m.steel,[x,2.4,z+s*2.7],null,[1.3,4.8,1.25],true,'dock');
      a._part('cube',m.cyan,[x,3,z+s*2.05],null,[.22,2.7,.1],false,'dock');
    }
    a._part('cube',m.steel,[x,4.8,z],null,[1.4,.72,6.6],false,'dock');
    a.lamps.push({position:[x,3,z],color:0x55ded8,power:2.7});
  }

  function works(a) {
    const m=a.materials;
    conveyor(a);
    // Chaque bélier remonte dans sa gaine. La course s’arrête au-dessus
    // du passage, les frappes dangereuses appartiennent au boss.
    for(const [x,,z] of [a.sector.points.belt[0],a.sector.points.press]) {
      for(const s of sides) {
        // Le retour des caisses passe sous les deux appuis intérieurs.
        const inner=s*x<0;
        a._part('cube',m.wallDark,[x+s*3,inner?6.6:5,z],null,[1.5,inner?6.8:10,2.4],!inner,'press-pier');
        for(let k=0;k<8;k++) a._part('cube',k%2?m.amber:m.rust,[x+s*3,(inner?3.6:1)+k*.45,z+1.23],[0,0,s*.22],[1.35,.35,.08],false,'press-pier');
        a._part('cylinder8',m.steel,[x+s*1.25,8,z],null,[.9,6.4,.9],false,'piston');
        a._part('cylinder8',m.rust,[x+s*1.25,9,z],null,[1.24,2.8,1.24],false,'piston');
      }
      a._part('cube',m.rust,[x,10,z],null,[8.4,1.75,4.6],false,'crosshead');
      a._part('cube',m.lantern,[x,9.95,z+2.35],null,[6,.24,.14],false,'crosshead');
      for(const [mat,dy,w,h] of [[m.wallDark,0,4.5,1.45],[m.amber,-.72,4.4,.26],[m.steel,-1,4.2,.35]]) {
        a._dynamic('cube',mat,[x,6+dy,z],[0,0,0],[w,h,3.8],(p,t)=>{
          const cycle=a.game.settings?.reducedMotion?0:Math.pow((1+Math.sin(t*1.4+x*.22))*.5,4);
          p.transform.position.y=6+dy-1.1*cycle;
        },'press');
      }
      a.lamps.push({position:[x,3.6,z],color:0xff9748,power:3.3});
    }
    for(const z of [-3.6,-1.2]){
      a._part('cube',m.rust,[0,8,z],null,[55,.85,.66],false,'gantry');
      for(let x=-25;x<=25;x+=5){
        a._part('cube',m.steel,[x,9,z],null,[.12,2.1,.12],false,'gantry');
        a._beam([x,8,z],[x+2.4,11,z],.18,.18,m.steel,'gantry');
      }
      a._part('cube',m.steel,[0,10,z],null,[55,.12,.16],false,'gantry');
    }
    for(let i=-26;i<=26;i++) a._part('cube',m.steel,[i,8.35,-2.4],null,[.63,.24,2.6],false,'catwalk');
    for(const x of [-21,-13,-4,4,13,21]){
      a._part('cube',m.lantern,[x,7.8,-2.4],null,[1.9,.26,.56],false,'furnace');
      a.lamps.push({position:[x,5,-2.4],color:0xffb875,power:1.75});
    }
  }

  function gallery(a) {
    const m=a.materials;
    conveyor(a);
    // Plan incliné continu, exactement tangent aux deux paliers. Les cages
    // isolent deux itinéraires abrités du passage central sans marche invisible.
    const pitch=Math.atan(slope);
    a._part('cube',m.floor,[0,up/2,-19],null,[46,up,26],false,'landing');
    const strip=(x,width,offset,material)=>{
      a._part('cube',material,[x,up/2+offset-.05*Math.cos(pitch),-.05*Math.sin(pitch)],[pitch,0,0],[width,.1,Math.hypot(12,up)],false,'ramp');
    };
    strip(0,46,0,m.floor);
    for(const x of [-17,-12,-4,4,12,17]) strip(x,.1,.02,m.amber);
    for(let z=-29;z<6;z+=2){
      a._part('cube',m.steel,[0,galleryHeight(0,z),z],null,[42,.025,.07],false,'rung');
    }
    for(const s of sides){
      const x=s*8;
      a._part('cube',m.wallDark,[x,3,0],null,[3,6,9],true,'lift');
      for(const z of [-4.3,4.3]){
        a._part('cube',m.rust,[x,8,z],null,[3.2,16,.55],false,'lift');
        a._part('cube',m.cyan,[x,5,z+Math.sign(z)*.31],null,[1.4,5,.1],false,'lift');
      }
      for(let z=-3;z<=3;z+=1.5){
        a._part('cube',m.steel,[x,8,z],null,[3.1,16,.25],false,'lift');
        a._part('cube',m.louver,[x,8,z+.55],null,[2.65,4.4,.74],false,'lift');
      }
      for(const z of [-17,-5,6,18]){
        const y=galleryHeight(x,z)+5,side=s*13;
        a._beam([side,19,z],[side,y+1,z],.2,.2,m.steel,'suspension');
        a._part('cylinder8',m.rust,[side,y+1,z],null,[1.1,1.25,1.1],false,'suspension');
        const points=[[0,1],[-.65,-.48],[-.38,-1.28],[.48,-1.48],[.92,-.82],[.72,-.12]];
        for(let j=1;j<points.length;j++){
          const point=i=>[side+s*points[i][0],y+points[i][1],z];
          a._beam(point(j-1),point(j),.35,.38,j===5?m.bone:m.steel,'counterweight');
        }
        a.lamps.push({position:[side,y-1.8,z],color:z<0?0x71d2db:0xeb9853,power:2.2});
      }
    }
    // Trois balanciers partagent le frein de la pointeuse.
    for(const z of [-8,0,8]){
      const y=galleryHeight(0,z)+11;
      a._part('cube',m.steel,[0,y,z],null,[18,.6,.7],false,'balance');
      for(const [mat,length,distance,width] of [[m.rust,6,3,.22],[m.amber,1,6,1.4]]) {
        a._dynamic('cube',mat,[0,y-distance,z],[0,0,0],[width,length,.48],(p,t)=>{
          const brake=a.game.settings?.reducedMotion || a.game.wave===8;
          const angle=brake?0:Math.sin(t*1.2+z*.2)*.62;
          p.transform.rotation.z=angle;
          p.transform.position.set(distance*Math.sin(angle),y-distance*Math.cos(angle),z);
        },'balance');
      }
    }
  }

  function heart(a) {
    const m=a.materials;
    for(const s of sides){
      // L’axe d’évacuation traverse toutes les couronnes sans obstacle.
      a._part('cube',m.cyan,[s*2,.013,1],null,[.085,.024,48],false,'exit-track');
      for(const z of [-14,14]){
        const x=s*10;
        a._part('cube',m.wallDark,[x,2.75,z],null,[5.2,5.5,4],true,'booth');
        for(const y of [.35,2.4,4.5,5.5]) a._part('cube',m.rust,[x,y,z],null,[5.55,.3,4.3],false,'booth');
        for(const side of sides){
          a._part('cube',m.louver,[x,3.4,z+side*2],null,[4.6,1.5,.14],false,'glass');
          for(let k=-2;k<=2;k++) a._part('cube',m.steel,[x+k,3.4,z+side*2.1],null,[.15,1.8,.15],false,'mullion');
          a._beam([x+side*2,5.5,z],[x+side*2,13,z],.27,.27,m.steel,'tether');
        }
        a.lamps.push({position:[x,3,z-Math.sign(z)*3],color:0x82bdc8,power:2});
      }
    }
    for(let i=0;i<36;i++){
      const lo=i*Math.PI/18,hi=lo+Math.PI/18;
      const point=(r,y,t)=>[r*Math.cos(t),y,r*Math.sin(t)];
      if(i%6!==0){
        a._beam(point(15,9,lo),point(15,9,hi),1,.8,m.steel,'registry');
        a._beam(point(15,8.55,lo),point(15,8.55,hi),.2,.85,m.amber,'registry');
        a._beam(point(8,12,lo),point(8,12,hi),1.6,.6,m.rust,'registry');
        a._beam(point(8,11.3,lo),point(8,11.3,hi),.23,.7,m.cyan,'registry');
      }else{
        a._beam(point(15,9,lo),point(8,12,lo),.55,.55,m.steel,'registry');
        a._beam(point(8,12,lo),point(0,16,lo),.43,.43,m.rust,'registry');
        a.lamps.push({position:point(9,4,lo),color:0xd49757,power:2});
      }
      if(i%6!==0 && Math.abs(Math.cos((lo+hi)*.5))>.2){
        for(const r of [8,15,21]) a._beam(point(r,.012,lo),point(r,.012,hi),.024,.45,m.steel,'registry-inlay');
      }
    }
    a._part('cylinder12',m.wallDark,[0,15,0],null,[8,6,8],false,'drum');
    for(let i=0;i<12;i++){
      const angle=Math.PI*i/6;
      a._part('cube',i%3?m.bone:m.ritual,[4*Math.cos(angle),14,4*Math.sin(angle)],[0,-angle,0],[.4,3.75,.46],false,'punch');
    }
    // Les trois plateaux affleurent. La dernière phase reste mémorisée à
    // l'arrêt pour éviter de ramener d'un coup les repères à l'origine.
    a.sector.points.relays.forEach(([x,,z],i)=>{
      let angle=0;
      for(const [mat,scale] of [[m.rust,[5,.034,5]],[m.amber,[.28,.047,4.9]]]){
        a._dynamic(mat===m.rust?'cylinder12':'cube',mat,[x,.012,z],[0,0,0],scale,(p,t,dt)=>{
          const o=a.game.waveObjective;
          if(mat===m.rust && !a.game.settings?.reducedMotion && a.game.wave===10 && !o?.holding && !(o?.relayIndex>i)){
            angle+=dt*.32;
          }
          p.transform.rotation.y=angle;
        },'relay-plate');
      }
    });
  }
})();
