(function () {
  'use strict';

  const NT = window.NT = window.NT || {};
  const M = NT.Math;
  const E = NT.Engine;
  const D = NT.Data;
  const { Vec3, clamp, damp, lerp, randRange, chance, mat4, mat4Multiply, mat4FromTransform, cameraBasis } = M;
  const { Transform, Material } = E;
  const { Projectile } = NT.Entities;
  const wheelHub=[-.218,.04,-.738], wheelYaw=.63;
  const spindleX=-.103, spindleY=.023-.103;

  // Origine de la paume et inclinaison dans le repère du mécanisme mobile.
  // Le chargeur d'un fusil, une batterie latérale et un barillet n'ont pas
  // la même prise. La deuxième moitié de la manche reste solidaire du bras.
  const loadingGrip={
    rifle:      [.004,-.259,-.166,1.455,.04,.06],
    smg:        [.004,-.242,-.167,1.43,.04,.06],
    echo:       [0,-.239,-.176,1.48,.08,.08],
    nailgun:    [-.064,-.302,-.194,-.16,-.16,.19],
    chainlance: [-.142,-.175,-.244,-.06,-.17,.26],
    saw:        [-.133,-.122,-.126,-.17,-.08,.14],
    exorcist:   [-.127,-.069,-.182,-.15,-.09,.07],
    shotgun:    [-.122,-.102,-.087,-.29,-.027,.058],
    capsule:    [-.11,-.174,-.15,-.053,-.085,.116]
  };

  // Rotation minimale de l'avant-bras autour du poignet. Les deux os
  // partagent ce pivot même lorsque la culasse bascule de 50 degrés.
  function alignSleeve(weapon,visual,hand,grasp){
    if(!grasp)return hand;
    const out=visual.sleeveMatrix;
    const arm=weapon.sleeveDirection.set(-.541,-.561,.626);
    M.transformDirectionMat4(arm,arm,hand);
    const dir=weapon.sleeveTarget.copy(weapon.aimRight).scale(-.39)
      .addScaled(weapon.aimUp,-.79).addScaled(weapon.aimForward,-.617).normalize();
    const axis=Vec3.cross(arm,dir,weapon.sleeveAxis);
    const magnitude=axis.length();
    if(magnitude<1e-6)return hand;
    axis.scale(1/magnitude);
    const angle=Math.atan2(magnitude,arm.dot(dir))*grasp;
    const c=Math.cos(angle),s=Math.sin(angle);
    const {x,y,z}=axis;
    out.set(hand);
    for(let i=0;i<12;i+=4){
      const a=hand[i],b=hand[i+1],d=hand[i+2];
      const v=(x*a+y*b+z*d)*(1-c);
      out[i]=a*c+s*(y*d-z*b)+x*v;
      out[i+1]=b*c+s*(z*a-x*d)+y*v;
      out[i+2]=d*c+s*(x*b-y*a)+z*v;
    }
    for(let i=0;i<3;i++)out[12+i]+=(hand[i]-out[i])*(-.144)
      +(hand[i+4]-out[i+4])*(-.091)+(hand[i+8]-out[i+8])*.083;
    return out;
  }

  function impactNormal(position, direction, collider, height) {
    if (collider?.tag === 'floor') {
      if (!height) return new Vec3(0,1,0);
      const {x,z}=position;
      return new Vec3(height(x-.05,z)-height(x+.05,z),.1,height(x,z-.05)-height(x,z+.05)).normalize();
    }
    if (!collider?.min || !collider.max) return direction.clone().scale(-1);
    // Identifier la face touchée sans alourdir les rayons de visibilité de la horde.
    let best=Infinity, face;
    for (const axis of ['x','y','z']) {
      if (Math.abs(direction[axis])<1e-6) continue;
      const gap=Math.min(Math.abs(position[axis]-collider.min[axis]),Math.abs(position[axis]-collider.max[axis]));
      if (gap<best) { best=gap; face=axis; }
    }
    const normal=new Vec3();
    if (face) normal[face]=-Math.sign(direction[face]);
    return normal;
  }

  function visualPart(mesh, material, position, rotation, scale, tag='') {
    return {
      mesh, material,
      matrix:mat4FromTransform(mat4(),new Vec3(...position),new Vec3(...rotation),new Vec3(...scale)),
      world:mat4(), tag
    };
  }

  class WeaponSystem {
    constructor(game) {
      this.game=game;
      this.player=game.player;
      this.states={};
      this.currentId='rifle';
      this.cooldown=0;
      this.reloading=false;
      this.reloadTimer=0;
      this.reloadDuration=0;
      this.fireHeldLast=false;
      this.ads=0;
      this.weaponKick=0;
      this.weaponKickSide=0;
      this.swayX=0;
      this.swayY=0;
      this.switchTimer=0;
      this.muzzleFlash=0;
      this.meleeCooldown=0;
      this.meleeTimer=0;
      this.muzzlePosition=new Vec3();
      this.aimForward=new Vec3();
      this.aimRight=new Vec3();
      this.aimUp=new Vec3();
      this.sleeveDirection=new Vec3();
      this.sleeveTarget=new Vec3();
      this.sleeveAxis=new Vec3();
      this.rootMatrix=mat4();
      this.tempTransform=new Transform();
      this.materials=this._createMaterials();
      this.visuals=this._createVisuals();
      this.metaReserveMul=1;
      this.shotsFired=0;
      this.shotsHit=0;
    }

    _createMaterials(){
      return {
        steel:new Material({color:0x434b50,emissive:0x08090a,pattern:6,metallic:.95}),
        dark:new Material({color:0x17191b,emissive:0x030303,pattern:6,metallic:.88}),
        brown:new Material({color:0x4d332b,emissive:0x090302,pattern:6,metallic:.42}),
        red:new Material({color:0x5a1018,emissive:0xd32936,pattern:3,metallic:.55,pulse:.65}),
        cyan:new Material({color:0x17464a,emissive:0x58dae2,pattern:3,metallic:.55,pulse:1}),
        violet:new Material({color:0x4a2344,emissive:0xb84b91,pattern:3,metallic:.4,pulse:.85}),
        amber:new Material({color:0x4e321f,emissive:0xe59645,pattern:3,metallic:.6,pulse:.8}),
        brass:new Material({color:0xaa6233,emissive:0x160803,pattern:6,metallic:.83}),
        teal:new Material({color:0x175659,emissive:0x051615,pattern:6,metallic:.66}),
        oxblood:new Material({color:0x67131c,emissive:0x120304,pattern:6,metallic:.45}),
        bladeHeat:new Material({color:0x663617,emissive:0xffb05d,metallic:.5}),
        charge:new Material({color:0x174f47,emissive:0x45e9b5,metallic:.45}),
        resonance:new Material({color:0x472966,emissive:0xcb9cff,metallic:.4}),
        void:new Material({color:0x050506,metallic:.12}),
        glove:new Material({color:0x241e1b,emissive:0x060504,pattern:10,metallic:.08}),
        muzzle:new Material({color:0xffa84d,emissive:0xff8d2d,pattern:3,metallic:0,alpha:.86,additive:true,depthWrite:false,pulse:1.4}),
        muzzleReduced:new Material({color:0xcf985f,emissive:0x25190f,pattern:0,metallic:0,alpha:.16,additive:true,depthWrite:false,pulse:0})
      };
    }

    _createVisuals(){
      const renderer=this.game.renderer, mesh=renderer.meshes, m=this.materials;
      const machining=NT.Armory?.build(renderer);
      const half=Math.PI/2, barrel=[half,0,0], axle=[0,0,half], flat=[0,0,0];
      // Toutes les pièces d’un même mécanisme se déplacent dans le même repère.
      const make=(id,length,height,light)=>{
        const parts=[];
        const add=(shape,material,p,s,tag='',r=flat,joint='frame')=>{
          if(machining){
            if(shape===mesh.cube&&material.pattern===6&&tag!=='rib'&&tag!=='division'&&tag!=='temperature'&&tag!=='tooth')
              shape=tag==='grip'||tag==='mag'||tag==='case'?machining.cast:machining.rounded;
            else if(shape===mesh.cylinder12&&material.pattern===6)shape=machining.outer;
            else if(shape===mesh.cylinder8&&material.pattern===6)shape=machining.cap;
          }
          const part=visualPart(shape,material,p,r,s,tag);
          part.joint=joint;
          parts.push(part);
        };
        const box=(...args)=>add(mesh.cube,...args);
        const tube=(material,x,y,z,d,l,tag='',joint='frame')=>
          add(mesh.cylinder12,material,[x,y,z],[d,l,d],tag,barrel,joint);
        const pin=(x,y,z,d,s,joint='frame')=>
          add(mesh.cylinder8,s,[x,y,z],[d,.012,d],'pin',axle,joint);
        const ribs=(s,x,y,from,n,step,w,h,d,joint='frame')=>{
          for(let i=0;i<n;i++)box(s,[x,y,from-i*step],[w,h,d],'rib',flat,joint);
        };
        const saw=id==='saw', drum=id==='capsule', scope=id==='echo';
        const compact=id==='smg', heavy=id==='chainlance'||id==='nailgun'||drum, pump=id==='shotgun';
        const radius=heavy?.123:compact?.081:.098;
        const stock=pump?m.brown:m.dark;
        const support=compact?-.325:pump||drum?-.515:-.465;

        // Culasse à pans coupés, fenêtre d’éjection et clavettes latérales.
        add(mesh.cylinder8, pump?m.brown:m.steel,[0,0,-.112],[radius*2.15,.49,radius*1.94],'body',[half,Math.PI/8,0]);
        add(mesh.cylinder8,stock,[0,-.045,.19],[radius*1.6,.27,.15],'stock',[half,Math.PI/8,0]);
        box(m.dark,[0,-.066,-.112],[radius*1.66,.089,.455],'lower');
        box(m.dark,[.012,-.184,.005],[.104,.219,.116],'grip',[-.27,0,0]);
        box(m.dark,[0,radius*.85,-.102],[radius*1.57,.039,.398],'rail');
        ribs(m.steel,0,radius*.85+.023,.077,10,.039,radius*1.3,.014,.025);
        for(const side of [-1,1]){
          const x=radius*side;
          box(stock,[x,.005,-.083],[.017,.087,.342],'side');
          box(m.void,[x*1.09,.016,-.097],[.01,.04,.177],'chamber');
          box(m.steel,[x*1.14,.017,-.094],[.009,.023,.146],'bolt',flat,'bolt');
          pin(x*1.15,.009,.057,.032,m.brass);
          pin(x*1.15,.009,-.228,.026,m.steel);
          box(m.brass,[x*.88,.06,-.022],[.012,.013,.16],'trim');
          box(m.dark,[side*.056,-.052,.152],[.026,.092,.102],'catch');
        }
        if(saw||scope||drum){
          const accent=saw?m.brass:light;
          box(m.steel,[.006,-.065,.306],[radius*1.72,.193,.038],'pad',[-.08,0,0]);
          box(m.dark,[.006,-.066,.332],[radius*1.77,.199,.027],'end',[-.08,0,0]);
          for(let i=0;i<5;i++){
            box(m.steel,[-.052,-.15-i*.029,-.006+i*.008],[.009,.013,.105],'tread',[-.27,0,0]);
            box(m.steel,[-radius*.75,-.048,.159+.026*i],[.018,.073,.011],'splint',[-.14,0,.03]);
          }
          box(accent,[-radius*.74,-.023,.209],[.019,.011,.158],'mark');
          box(m.steel,[0,-.174,-.086],[.043,.021,.131],'bow');
          box(m.steel,[0,-.137,-.138],[.043,.096,.018],'bow',[.2,0,0]);
          box(m.brass,[0,-.141,-.087],[.017,.047,.015],'trigger',[.38,0,0]);
        }
        // La ligne de mire compense le déport latéral de .035 en visée.
        const sightX=-.035;
        const sightBase=radius*.85+.029;
        box(m.steel,[sightX,sightBase+.009,.005],[.13,.027,.077],'sightBase');
        if(scope){
          // Optique ouverte : aucun verre opaque ni disque dans l’axe d’écran.
          for(const [z,d] of [[.031,.196],[-.275,.247]]){
            add(mesh.torus,m.dark,[sightX,height,z],[d,.157,d],'aperture',barrel);
            add(mesh.torus,m.brass,[sightX,height,z+.016],[d*.94,.048,d*.94],'bezel',barrel);
            box(m.steel,[sightX,height-d*.50,z],[.074,.042,.062],'collar');
            for(let i=0;i<12;i++){
              const a=i*Math.PI/6, r=d*.362;
              box(i%3?m.steel:light,[sightX-Math.sin(a)*r,height+Math.cos(a)*r,z+.022],
                [.007,i%3?.012:.019,.008],'graduation',[0,0,a]);
            }
          }
          for(const s of [-1,1]){
            box(m.steel,[sightX+s*.096,height,-.122],[.022,.032,.347],'bridge');
            box(light,[sightX+s*.108,height,-.144],[.004,.012,.196],'filament');
          }
          add(mesh.cylinder12,m.steel,[sightX,height+.106,.031],[.05,.029,.05],'turret');
          add(mesh.cylinder12,m.brass,[sightX,height+.122,.031],[.045,.007,.045],'dial');
        }else for(const side of [-1,1]){
          const x=sightX+side*.046;
          box(m.dark,[x,(height+sightBase)/2,.005],[.022,height-sightBase+.016,.05],'sight',[0,0,side*.1]);
          box(light,[x,height-.011,.031],[.012,.009,.006],'sightDot');
          box(m.steel,[x,height+.002,.005],[.026,.008,.055],'sightLip');
        }
        box(m.dark,[sightX,(height+.043)/2,-length*.67],[.017,height-.043,.031],'post');
        box(light,[sightX,height-.012,-length*.67],[.009,.022,.035],'frontSight');
        // Plaque de série et témoin d’alimentation sur la face arrière.
        box(m.dark,[0,.044,.124],[.124,.068,.036],'backplate');
        box(m.void,[0,.046,.144],[.104,.044,.008],'display');
        box(light,[0,.046,.149],[.09,.016,.004],'indicator',flat,'gauge');
        for(let i=1;i<5;i++)box(m.void,[(i-2.5)*.018,.046,.152],[.004,.021,.005],'division');
        tube(m.brass,-.08,.019,.125,.02,.023);
        tube(m.brass,.08,.019,.125,.02,.023);

        let mount;
        if(id==='rifle'||compact){
          tube(m.dark,0,.01,-.436,.136,.303,'shroud');
          tube(m.steel,0,.01,-length+.153,.073,.278,'barrel');
          tube(m.dark,0,.01,-length+.058,.104,.116,'muzzle');
          const accent=compact?m.teal:m.brass;
          for(let k=0;k<4;k++)tube(k===0?accent:m.steel,0,.01,-length+.106-k*.028,.112,.011);
          for(const side of [-1,1]){
            box(m.steel,[.064*side,.004,-.435],[.026,.101,.26],'guard');
            ribs(m.void,.078*side,.02,-.333,6,.037,.006,.022,.024);
            ribs(accent,.08*side,-.043,-.313,3,.023,.007,.035,.01);
          }
          box(accent,[0,.076,-.294],[.166,.021,.036],'latch');
          box(m.dark,[.006,-.221,-.166],[.087,.31,.123],'mag',[-.18,0,0],'feed');
          box(accent,[.006,-.314,-.146],[.095,.04,.13],'band',[-.18,0,0],'feed');
          if(compact){
            ribs(m.teal,-.095,-.042,-.011,7,.029,.023,.044,.011);
            tube(m.teal,0,.011,-length+.145,.116,.044);
          }
        } else if(pump){
          tube(m.steel,0,.032,-.682,.098,.682,'barrel');
          tube(m.dark,0,-.057,-.646,.087,.618,'tube');
          tube(m.brass,0,.032,-.958,.113,.035);
          box(m.dark,[0,.085,-.643],[.025,.014,.643],'rib');
          tube(m.brown,0,-.049,-.528,.163,.325,'pump','pump');
          for(let i=0;i<9;i++)tube(m.dark,0,-.049,-.395-.034*i,.17,.011,'flute','pump');
          for(let i=0;i<4;i++){
            const z=.018-.065*i;
            add(mesh.cylinder8,m.oxblood,[-.126,-.035,z],[.056,.168,.056],'shell',[0,0,-.17],'feed');
            add(mesh.cylinder8,m.brass,[-.114,.049,z],[.06,.023,.06],'rim',[0,0,-.17],'feed');
          }
          box(m.dark,[-.13,-.018,-.077],[.04,.04,.27],'keeper');
        } else if(saw){
          // La roue et les dents sont assemblées dans le repère du moyeu.
          mount=mat4FromTransform(mat4(),new Vec3(...wheelHub),new Vec3(0,wheelYaw,0),new Vec3(1,1,1));
          tube(m.dark,0,.002,-.565,.144,.503,'shaft');
          tube(m.brass,0,.002,-.552,.157,.062,'coupling');
          for(let i=0;i<6;i++)tube(m.steel,0,.002,-.352-i*.025,.156,.013,'vent');
          const first=parts.length;
          add(mesh.cylinder12,m.steel,[.144,0,0],[.169,.145,.169],'motor',axle);
          add(mesh.cylinder8,m.brass,[.079,0,0],[.129,.118,.129],'axle',axle);
          add(mesh.cylinder12,m.dark,[0,0,0],[.315,.026,.315],'blade',axle,'wheel');
          add(mesh.torusLow,m.brass,[-.014,0,0],[.28,.031,.28],'rim',axle,'wheel');
          for(let i=0;i<18;i++){
            const a=i*Math.PI/9, c=Math.cos(a), s=Math.sin(a);
            box(m.steel,[0,c*.16,s*.16],[.029,.064,.033],'tooth',[a+.39,0,0],'wheel');
            if(!(i%3))box(m.steel,[-.014,c*.092,s*.092],[.005,.088,.011],'spoke',[a,0,0],'wheel');
          }
          add(mesh.cylinder8,m.brass,[-.02,0,0],[.089,.024,.089],'hub',axle);
          pin(-.034,0,0,.048,light);
          // Le carter recouvre uniquement l’arc qui revient vers la main.
          for(let i=0;i<5;i++){
            const a=.39+i*.305;
            box(i%2?m.dark:m.brass,[0,Math.cos(a)*.204,Math.sin(a)*.204],
              [.072,.018,.069],'guard',[a,0,0]);
          }
          box(m.steel,[.036,0,.109],[.031,.041,.217],'brace');
          for(const p of parts.slice(first))if(p.joint==='frame')mat4Multiply(p.matrix,mount,p.matrix);
          box(m.steel,[-.068,.025,-.773],[.14,.112,.205],'bracket');
          box(m.dark,[-.126,-.047,-.133],[.083,.126,.343],'battery',flat,'feed');
          ribs(m.brass,-.17,-.05,-.001,7,.044,.009,.099,.016,'feed');
          box(light,[-.115,.029,-.094],[.035,.013,.235],'temperature');
          ribs(m.dark,-.115,.036,-.018,5,.04,.039,.005,.006);
        } else if(drum){
          tube(m.dark,0,.023,-.589,.182,.503,'barrel');
          tube(m.steel,0,.023,-.723,.21,.206,'bell');
          for(let i=0;i<5;i++)tube(i===4?m.brass:m.dark,0,.023,-.633-i*.044,.226,.018,'band');
          tube(light,0,.023,-.775,.218,.019,'seal');
          // Quatre chambres autour d’un axe situé sous le canon.
          tube(m.dark,0,0,-.16,.258,.313,'spindle','feed');
          for(let i=0;i<4;i++){
            const a=i*half+half*.5, x=Math.sin(a)*.146, y=Math.cos(a)*.146;
            tube(m.steel,x,y,-.15,.127,.327,'chamber','feed');
            for(let k=0;k<4;k++)tube(m.dark,x,y,-.05-k*.042,.138,.015,'cooler','feed');
            tube(m.dark,x,y,.005,.135,.034,'rim','feed');
            tube(light,x,y,.024,.092,.008,'primer','feed');
            tube(m.steel,x,y,.03,.046,.009,'cap','feed');
            tube(light,x,y,-.242,.136,.029,'vial','feed');
            box(light,[x-.064,y,-.118],[.009,.024,.186],'window',flat,'feed');
          }
          tube(m.steel,0,0,.013,.124,.045,'hub','feed');
          tube(m.dark,0,0,.038,.099,.009,'retainer','feed');
          tube(light,0,0,.044,.03,.005,'cell','feed');
          box(m.brass,[-.233,-.041,-.342],[.114,.221,.042],'carrier');
          for(const s of [-1,1]){
            box(m.steel,[s*.136,-.095,-.351],[.097,.208,.044],'carrier');
            box(m.brass,[s*.142,-.088,-.377],[.052,.137,.012],'brace');
            box(m.dark,[s*.096,.035,-.539],[.024,.048,.193],'flange');
          }
        } else if(scope){
          tube(m.steel,0,.018,-.77,.079,.849,'barrel');
          tube(m.dark,0,.018,-.555,.123,.446,'shroud');
          tube(m.dark,0,.018,-1.078,.119,.242,'suppressor');
          for(let i=0;i<5;i++)tube(i===0?m.brass:m.steel,0,.018,-.978-i*.047,.125,.012,'baffle');
          for(const s of [-1,1]){
            tube(m.brass,s*.068,.031,-.511,.043,.423,'resonator');
            tube(light,s*.068,.031,-.623,.044,.115,'window');
            box(m.dark,[s*.096,.033,-.423],[.034,.095,.152],'mount');
          }
          box(m.dark,[0,-.208,-.169],[.085,.237,.153],'mag',[-.08,0,0],'feed');
          for(let i=0;i<3;i++)box(m.brass,[-.042,-.208,-.194+i*.039],[.006,.122,.009],'clip',[-.08,0,0],'feed');
          ribs(m.steel,-.062,.02,-.52,6,.043,.018,.052,.019);
          box(m.brass,[0,-.306,-.162],[.094,.038,.158],'heel',[-.08,0,0],'feed');
          box(m.steel,[-.133,.049,-.094],[.033,.061,.163],'slider',flat,'bolt');
          pin(-.158,.048,-.034,.05,m.steel,'bolt');
        } else if(id==='nailgun'){
          tube(m.dark,0,.023,-.631,.127,.65,'barrel');
          tube(m.cyan,0,.023,-.745,.136,.209,'coil');
          for(let i=0;i<7;i++)tube(m.brass,0,.023,-.643-i*.03,.177,.019);
          tube(m.steel,0,.023,-.917,.164,.126,'muzzle');
          tube(m.brass,0,.023,-.425,.212,.214,'tank');
          for(const z of [-.361,-.523])tube(m.dark,0,.023,z,.226,.025);
          add(mesh.cylinder12,m.steel,[0,-.177,-.201],[.247,.287,.247],'drum',axle,'feed');
          pin(-.146,-.177,-.201,.196,m.dark,'feed');
          pin(-.158,-.177,-.201,.074,m.brass,'feed');
          tube(m.brass,-.137,.071,-.145,.068,.347,'line');
          tube(m.cyan,-.137,.071,.034,.045,.009);
        } else if(id==='chainlance'){
          tube(m.dark,0,.023,-.639,.146,.724,'barrel');
          tube(m.steel,0,.023,-.837,.113,.308,'shaft','bolt');
          add(mesh.cone8,m.brass,[0,.023,-1.03],[.177,.252,.177],'harpoon',[-half,0,0],'bolt');
          for(const side of [-1,1]){
            box(m.steel,[side*.074,.022,-.942],[.042,.05,.22],'barb',[0,side*.49,0],'bolt');
            box(m.brass,[side*.089,.033,-.444],[.037,.057,.32],'guide');
          }
          add(mesh.cylinder12,m.dark,[0,-.025,-.265],[.317,.394,.317],'chainDrum',axle,'feed');
          for(const x of [-.205,.205]){
            pin(x,-.025,-.265,.332,m.brass,'feed');
            pin(x*1.05,-.025,-.265,.292,m.steel,'feed');
            pin(x*1.104,-.025,-.265,.125,m.violet,'feed');
          }
          for(let i=0;i<10;i++){
            const z=-.083-.062*i;
            add(mesh.torusLow,i%3===0?m.brass:m.steel,[-.16,.116,z],[.065,.048,.101],'link',[0,0,i%2?half:0]);
          }
          tube(m.violet,0,.023,-.737,.17,.08);
        } else {
          tube(m.steel,0,.02,-.583,.11,.496,'barrel');
          tube(m.cyan,0,.02,-.7,.164,.264,'coil');
          for(const side of [-1,1]){
            tube(m.cyan,.127*side,.006,-.17,.102,.341,'vial','feed');
            for(const z of [-.325,-.234,-.107,-.015])tube(m.steel,.127*side,.006,z,.115,.029,'cap','feed');
            tube(m.dark,.127*side,.006,.012,.09,.024,'cap','feed');
            tube(m.cyan,.127*side,.006,.029,.054,.018,'cell','feed');
            box(m.steel,[side*.104,.018,-.778],[.066,.084,.359],'prong',[0,side*-.095,0]);
            box(m.teal,[side*.1,.062,-.79],[.026,.015,.303],'guide');
            box(m.cyan,[side*.097,.017,-.928],[.069,.093,.027],'contact');
          }
          for(let i=0;i<6;i++)tube(m.dark,0,.02,-.568-i*.036,.18,.012);
        }

        const palmX=-.096, palmY=pump||drum?-.133:-.096;
        if(machining){
          machining.fit(id,add,m,radius,height,length,support,palmY);
        }else{
          // Les anneaux restent centrés sur l’axe du bras même pendant le pompage.
          const sleeve=[half+.691,0,.56];
          const cuff=(s,t,d,h,tag)=>add(mesh.cylinder12,s,[
            -.208-.531*t,palmY-.18-.54*t,support+.169+.652*t
          ],[d,h,d],tag,sleeve,'support');
          // Le coude des variantes doit sortir du cadre quand la main cherche la recharge.
          if(saw||scope||drum)cuff(m.glove,.18,.155,.94,'armL');
          else cuff(m.glove,0,.155,.58,'armL');
          cuff(m.dark,-.139,.173,.082,'cuff');
          for(let i=0;i<4;i++)cuff(m.dark,-.059+i*.064,.17,.021,'seam');
          cuff(m.brass,-.139,.18,.009,'buckle');
          add(mesh.sphere8,m.glove,[palmX,palmY,support],[.143,.151,.208],'handL',[.1,0,-.51],'support');
          add(mesh.sphere6,m.glove,[-.119,palmY+.08,support-.032],[.074,.159,.079],'thumb',[-.59,.18,-.21],'support');
          for(let i=0;i<4;i++){
            const z=support-.075+.046*i;
            add(mesh.sphere6,m.glove,[-.02,palmY-.032,z],[.169,.067,.051],'finger',flat,'support');
            add(mesh.sphere6,m.glove,[.052,palmY-.017,z],[.046,.072,.052],'tip',flat,'support');
            add(mesh.sphere6,m.dark,[-.129,palmY+.026,z],[.064,.068,.048],'knuckle',flat,'support');
          }
          box(m.brass,[-.202,palmY-.06,support+.046],[.039,.021,.062],'clasp',[-.21,0,.22],'support');
          add(mesh.cylinder12,m.glove,[.171,-.257,.152],[.162,.45,.151],'armR',[half+.45,0,-.593]);
          add(mesh.sphere8,m.glove,[.06,-.17,.002],[.171,.161,.172],'handR',[.05,0,.22]);
          for(let i=0;i<3;i++)add(mesh.sphere6,m.glove,[.002,-.224+.042*i,-.041],[.133,.044,.081],'finger');
        }

        const groups=[];
        for(const name of ['frame','support','pump','feed','bolt','gauge','wheel']){
          const members=parts.filter(p=>p.joint===name);
          if(!members.length)continue;
          // La géométrie reste en mémoire pendant toute la durée de la partie.
          groups.push({name,draws:renderer.batchStatic?.(members)??members,transform:new Transform(),world:mat4()});
        }
        const muzzle=saw?M.transformPointMat4(new Vec3(),new Vec3(0,0,-.19),mount):new Vec3(0,.023,-length);
        return {parts,groups,height,muzzle,mount,support,palmY,triggerMatrix:mat4(),sleeveMatrix:mat4()};
      };
      return {
        rifle:make('rifle',.84,.184,m.red),
        shotgun:make('shotgun',1.025,.161,m.amber),
        smg:make('smg',.701,.152,m.cyan),
        nailgun:make('nailgun',.982,.192,m.amber),
        chainlance:make('chainlance',1.158,.204,m.violet),
        exorcist:make('exorcist',.965,.167,m.cyan),
        saw:make('saw',.995,.213,m.bladeHeat),
        capsule:make('capsule',.84,.186,m.charge),
        echo:make('echo',1.199,.244,m.resonance)
      };
    }

    reset(metaLevels={}){
      this.states={};
      this.metaReserveMul=1+(metaLevels.munitions||0)*.06;
      this.currentId='rifle';
      this.cooldown=0;this.reloading=false;this.reloadTimer=0;this.ads=0;this.weaponKick=0;this.switchTimer=0;this.muzzleFlash=0;this.meleeCooldown=0;this.meleeTimer=0;
      this.weaponKickSide=0;this.swayX=0;this.swayY=0;
      this.slots=this.game.loadout || D.loadout();
      this.ensureWeapon(this.slots[0]);this.ensureWeapon(this.slots[1]);
      this.clearVariants();
      this.shotsFired=0;this.shotsHit=0;
    }

    clearVariants(){
      this.trap=null;this.axis=null;
      this.heat=0;this.jam=0;this.cutting=false;this.sawAngle=0;
      this.chain=0;this.contact=null;this.strippedTime=0;this.resonance=0;
    }

    get captured(){return this.trap?.targets.size ?? 0;}
    confines(enemy){return this.trap?.targets.has(enemy) ?? false;}

    _updateVariants(dt){
      this.resonance=Math.max(0,this.resonance-dt);
      this.strippedTime=Math.max(0,this.strippedTime-dt);
      if(this.axis && (this.axis.life-=dt)<=0)this.axis=null;
      if(this.jam>0){
        this.jam=Math.max(0,this.jam-dt);
        this.heat=this.jam/1.4;
        if(!this.jam && this.currentId==='saw')this.game.audio.weaponCue?.('sawReady');
      }else if(!this.cutting)this.heat=Math.max(0,this.heat-dt*.75);
      if(this.cutting&&!this.jam)this.sawAngle=(this.sawAngle+dt*13)%M.TAU;
      else {this.chain=0;this.contact=null;}

      const trap=this.trap;
      if(!trap)return;
      if(trap.delay>0){
        const delay=trap.delay;
        trap.delay=Math.max(0,delay-dt);
        if(trap.delay>0)return;
        dt-=delay;
        this.game.audio.weaponCue?.('capsuleOpen',trap.position);
      }
      if((trap.life-=dt)<=0){
        this.game.audio.weaponCue?.('capsuleEnd',trap.position);
        this.trap=null;return;
      }
      // Recalculer les présences sans prolonger les autres ralentissements du monstre.
      trap.targets.clear();
      const center=trap.center;
      for(const enemy of this.game.enemies){
        if(!enemy.alive||enemy.boss||enemy.spawnTimer>0)continue;
        center.copy(enemy.position);
        if(!enemy.config.flying)center.y+=enemy.height*.48;
        if(center.distanceTo(trap.position)<=trap.radius&&!this.game.arena.lineBlocked(trap.position,center)){
          trap.targets.add(enemy);
        }
      }
    }

    ensureWeapon(id){
      if(this.states[id])return this.states[id];
      const config=D.WEAPONS[id];
      const state={id,mag:this.magazineSize(id),reserve:Math.round(config.reserve*this.metaReserveMul),maxReserve:Math.round(config.reserve*this.metaReserveMul)};
      this.states[id]=state;return state;
    }
    magazineSize(id){return Math.max(1,Math.round(D.WEAPONS[id].magazine*this.player.modifiers.magazineMul));}
    current(){return D.WEAPONS[this.currentId];}
    state(){return this.states[this.currentId];}

    switchTo(id,force=false){
      if(!this.slots.includes(id)||!this.player.unlockedWeapons.has(id))return false;
      if(id===this.currentId&&!force)return false;
      this.cutting=false;this.chain=0;this.contact=null;
      this.cancelReload();this.currentId=id;this.ensureWeapon(id);this.switchTimer=.42;this.weaponKick=.2;this.game.audio.ui('select');
      return true;
    }
    cycle(direction){
      const ids=this.slots.filter(id=>this.player.unlockedWeapons.has(id));
      const index=ids.indexOf(this.currentId);if(index<0)return;
      this.switchTo(ids[(index+direction+ids.length)%ids.length]);
    }
    cancelReload(){this.reloading=false;this.reloadTimer=0;}

    update(dt){
      const input=this.game.input;
      this.cooldown=Math.max(0,this.cooldown-dt);
      this.meleeCooldown=Math.max(0,this.meleeCooldown-dt);
      this.meleeTimer=Math.max(0,this.meleeTimer-dt);
      this.muzzleFlash=Math.max(0,this.muzzleFlash-dt*9);
      this.switchTimer=Math.max(0,this.switchTimer-dt);
      this.weaponKick=damp(this.weaponKick,0,14,dt);
      this.weaponKickSide=damp(this.weaponKickSide,0,16,dt);
      this.swayX=damp(this.swayX,clamp(-input.mouseDX*.00045,-.055,.055),12,dt);
      this.swayY=damp(this.swayY,clamp(input.mouseDY*.00045,-.045,.045),12,dt);
      this.ads=damp(this.ads,input.mouse(2)?1:0,10,dt);

      for(let i=0;i<this.slots.length;i++)if(input.consume('Digit'+(i+1)))this.switchTo(this.slots[i]);
      if(input.wheel!==0)this.cycle(input.wheel>0?1:-1);
      if(input.consume('KeyR'))this.startReload();
      if(input.consume('KeyG'))this.throwGrenade();
      if(input.consume('KeyV'))this.melee();

      const combatReady=typeof input.combatReady==='function'?input.combatReady():input.pointerLocked;
      this.cutting=this.currentId==='saw'&&!this.jam&&!this.switchTimer&&!this.reloading&&!this.meleeTimer&&
        this.state().mag>0&&combatReady&&input.mouse(0);
      this._updateVariants(dt);

      if(this.reloading){
        this.reloadTimer-=dt;
        if(this.reloadTimer<=0)this.finishReload();
        return;
      }
      if(this.switchTimer>0)return;
      const config=this.current();
      const wantsFire=config.automatic?input.mouse(0):input.consumeMouse(0);
      if(wantsFire&&this.game.state==='playing'&&combatReady)this.fire();
    }

    startReload(){
      const state=this.state(),config=this.current(),maxMag=this.magazineSize(this.currentId);
      if(this.reloading||state.mag>=maxMag||state.reserve<=0)return false;
      this.reloading=true;this.reloadDuration=Math.max(.35,config.reload*this.player.reloadMultiplier());this.reloadTimer=this.reloadDuration;
      this.game.audio.reload('start');return true;
    }
    finishReload(){
      const state=this.state(),maxMag=this.magazineSize(this.currentId),needed=maxMag-state.mag,amount=Math.min(needed,state.reserve);
      state.mag+=amount;state.reserve-=amount;this.reloading=false;this.reloadTimer=0;this.game.audio.reload('end');
    }
    refillReserves(fraction=1){
      for(const id of this.player.unlockedWeapons){
        const state=this.ensureWeapon(id),config=D.WEAPONS[id];
        state.maxReserve=Math.round(config.reserve*this.metaReserveMul);
        state.reserve=Math.min(state.maxReserve,state.reserve+Math.ceil(state.maxReserve*fraction));
      }
    }
    resizeMagazines(refill=false){
      for(const state of Object.values(this.states)){
        const size=this.magazineSize(state.id);if(refill)state.mag=size;else state.mag=Math.min(state.mag,size);
      }
    }

    fire(){
      const config=this.current(),state=this.state();
      if(this.cooldown>0||this.reloading||this.switchTimer>0)return false;
      const saw=config.id==='saw';
      if(saw&&(this.jam>0||this.meleeTimer>0))return false;
      if(state.mag<=0){this.game.audio.dryFire();this.cooldown=.16;this.startReload();return false;}
      state.mag--;this.cooldown=1/(config.fireRate*this.player.fireRateMultiplier());
      this.muzzleFlash=saw?0:1;this.weaponKick=Math.min(.42,this.weaponKick+config.kick);this.weaponKickSide+=randRange(-config.kick*.14,config.kick*.14);
      this.player.addRecoil(config.recoil*this.player.modifiers.recoilMul,randRange(-config.recoil*.28,config.recoil*.28)*this.player.modifiers.recoilMul);
      this.player.shake(config.id === 'shotgun' ? .16 : .055, config.id === 'shotgun' ? .16 : .09);
      if(saw){
        this.heat=Math.min(1,this.heat+1/12);
        this.game.audio.gun(config.id,0,this.heat);
        if(this.heat>=1){
          this.jam=1.4;this.cutting=false;
          this.game.audio.weaponCue?.('sawJam');
        }
      }else this.game.audio.gun(config.id);
      this.shotsFired++;this.game.stats.shots++;

      cameraBasis(this.game.camera.yaw,this.game.camera.pitch,this.aimForward,this.aimRight,this.aimUp);
      const origin=this.game.camera.position.clone();
      const moving=Math.hypot(this.player.velocity.x,this.player.velocity.z)>1.2;
      const spread=(config.spread+(moving?config.movingSpread:0))*this.player.modifiers.spreadMul*lerp(1,.42,this.ads);
      let shotHit=false,totalDamage=0,firstImpact=null;
      const pellets=config.pellets||1;
      for(let pellet=0;pellet<pellets;pellet++){
        const angle=Math.random()*Math.PI*2,radius=Math.sqrt(Math.random())*spread;
        const direction=new Vec3().copy(this.aimForward).addScaled(this.aimRight,Math.cos(angle)*radius).addScaled(this.aimUp,Math.sin(angle)*radius).normalize();
        const result=this._trace(origin,direction,config);
        if(result.hit){shotHit=true;totalDamage+=result.damage;if(!firstImpact)firstImpact=result.position;}
        else if(!firstImpact&&result.position)firstImpact=result.position;
      }
      if(shotHit){this.shotsHit++;this.game.stats.hits++;}
      if(totalDamage>0&&this.player.modifiers.lifesteal>0)this.player.heal(Math.min(12,totalDamage*this.player.modifiers.lifesteal));
      if(!saw){
        const muzzle=this.getMuzzleWorldPosition();
        const tracerColor=config.tracerColor??(config.id==='shotgun'?0xffb05d:0xff6a55);
        const tracerWidth=config.id === 'nailgun' ? .085 : config.id === 'chainlance' ? .095 : config.id === 'exorcist' ? .052 : .035;
        if(firstImpact)this.game.spawnTracer(muzzle,firstImpact,tracerColor,tracerWidth);
        this.game.particles.burst(muzzle,{count:config.id==='shotgun'?12:config.id==='chainlance'?10:5,color:tracerColor,speedMin:1.3,speedMax:3.6,sizeMin:.035,sizeMax:.10,lifeMin:.08,lifeMax:.20,gravity:0,spray:'muzzle',direction:this.aimForward,settings:this.game.settings});
      }
      if(state.mag<=0&&state.reserve>0)setTimeout(()=>{if(this.game.state==='playing'&&this.state()===state)this.startReload();},120);
      return true;
    }

    _cutPlate(hit,direction){
      const enemy=hit?.enemy;
      const front=enemy?.type==='flayed'&&!enemy.boss&&!enemy.stripped&&hit.zone==='body'&&
        -(direction.x*Math.sin(enemy.yaw)+direction.z*Math.cos(enemy.yaw))>.28;
      if(!front){this.contact=null;this.chain=0;return;}
      this.chain=this.contact===enemy?this.chain+.25:.25;
      this.contact=enemy;
      if(this.chain<1)return;
      // Les Écorchés partagent la fiche de la caste. Seule cette cible perd son blindage.
      enemy.config={...enemy.config,frontalArmor:0};enemy.stripped=true;
      this.contact=null;this.chain=0;this.strippedTime=.75;
      this.game.audio.weaponCue?.('sawStrip');
      return true;
    }

    _placeTrap(position,direction,collider){
      const normal=impactNormal(position,direction,collider,this.game.arena.sector?.floorHeight);
      this.trap={position:position.clone().addScaled(normal,.04),radius:3.8,delay:.32,life:3.2,duration:3.2,
        targets:new Set(),center:new Vec3()};
    }

    _matchEcho(origin,direction,distance,enemy){
      const axis=this.axis;
      this.resonance=0;
      if(!axis){
        this.axis={start:origin.clone(),end:origin.clone().addScaled(direction,distance),
          direction:direction.clone(),distance,life:4,duration:4};
        this.game.audio.weaponCue?.('echoMark');
        return false;
      }
      this.axis=null;
      // Le deuxième tir doit lui aussi toucher la cible. Une silhouette derrière un mur
      // ou seulement proche du premier axe ne déclenche jamais le bonus.
      if(!enemy?.raycast(axis.start,axis.direction,axis.distance).hit)return false;
      this.resonance=.75;
      this.game.audio.weaponCue?.('echoHit');
      return true;
    }

    _trace(origin,direction,config){
      const arena=this.game.arena;
      let world=arena.raycastWorld(origin,direction,config.range);
      const saw=config.id==='saw',capsule=config.id==='capsule',echo=config.id==='echo';
      // La rampe possède son propre rayon de collision. Les sols plats sont décoratifs
      // pour les balles ordinaires, mais doivent pouvoir accueillir une capsule.
      if((capsule||echo||saw)&&direction.y<0&&!arena.sector?.floorRay){
        const distance=-origin.y/direction.y;
        if(distance>=0&&distance<=config.range&&(!world.hit||distance<world.distance)){
          world={hit:true,distance,collider:{tag:'floor'}};
        }
      }
      const maxDistance=world.hit?Math.min(config.range,world.distance):config.range;
      const hits=[];
      for(const enemy of this.game.enemies){
        if(!enemy.alive||enemy.spawnTimer>.65)continue;
        const hit=enemy.raycast(origin,direction,maxDistance);
        if(hit.hit)hits.push({enemy,distance:hit.distance,zone:hit.zone,part:hit.part});
      }
      hits.sort((a,b)=>a.distance-b.distance);
      if(this.game.modeId==='quarter'){
        const position=NT.Quarter.hit(this.game,origin,direction,hits[0]?.distance??maxDistance);
        if(position){
          if(saw)this._cutPlate(null,direction);
          if(capsule)this._placeTrap(position,direction);
          if(echo)this._matchEcho(origin,direction,maxDistance);
          return {hit:true,damage:0,position};
        }
      }
      const strip=saw&&this._cutPlate(hits[0],direction);
      const resonant=echo&&this._matchEcho(origin,direction,maxDistance,hits[0]?.enemy);
      const maxTargets=saw||capsule?1:1+config.penetration+this.player.modifiers.penetration;
      let damageDone=0,hitAny=false,lastPosition=null;
      for(let index=0;index<Math.min(maxTargets,hits.length);index++){
        const hit=hits[index],distance=hit.distance;
        const falloff = distance <= config.falloffStart ? 1 : (distance >= config.falloffEnd ? .55 : lerp(1, .55, (distance - config.falloffStart) / (config.falloffEnd - config.falloffStart)));
        const headMultiplier=hit.zone==='head'?config.headMultiplier*this.player.modifiers.headMul:1;
        let damage=config.damage*this.player.damageMultiplier()*falloff*Math.pow(.78,index);
        if(resonant&&index===0)damage*=2.5;
        if(config.special==='purifier'){
          damage*=1+this.player.corruption*.62;
          if(hit.enemy.type==='choir'||hit.enemy.type==='archdeacon'||hit.enemy.config.flying)damage*=1.24;
        }
        const hitPosition=origin.clone().addScaled(direction,distance);
        if(strip)this.game.spawnTracer(this.getMuzzleWorldPosition(),hitPosition,config.tracerColor,.035);
        if(capsule)this._placeTrap(hitPosition,direction);
        const result=hit.enemy.takeDamage(damage,{zone:hit.zone,part:hit.part,position:hitPosition,headMultiplier,direction,weapon:config.id,source:'weapon',stun:config.special === 'chain_pull' ? .32 : config.special === 'purifier' ? .05 : 0,slow:config.special === 'chain_pull' ? .42 : 0,slowDuration:config.special === 'chain_pull' ? 1.65 : 0});
        if(config.special==='chain_pull'){
          this.game.spawnArc(origin,hitPosition,config.tracerColor);
          if(!hit.enemy.boss&&hit.enemy.alive){
            const pull=origin.clone().sub(hit.enemy.position);pull.y=0;
            if(pull.lengthSq()>.01){hit.enemy.position.addScaled(pull.normalizeXZ(),Math.min(2.8,.65+distance*.055));this.game.arena.resolvePosition(hit.enemy.position,hit.enemy.radius);}
          }
        }else if(config.special==='purifier'&&hit.enemy.alive){
          hit.enemy.ignite(16+this.player.corruption*24,2.25);
        }
        damageDone+=result.damage;hitAny=true;lastPosition=hitPosition;
        this.game.stats.damage+=result.damage;
        this.game.ui.hitmarker(hit.zone==='head',result.killed);
        this.game.audio.hit(hit.zone==='head');
        this._impact(hitPosition,direction,hit.enemy,hit.zone==='head'?14:8);
        if(chance(this.player.modifiers.chainChance))this._chainArc(hit.enemy,result.damage*this.player.modifiers.chainDamage);
        if(hit.zone === 'head') this.game.stats.headshots++;
      }
      if(!hitAny){
        const position=origin.clone().addScaled(direction,maxDistance);
        if(capsule&&world.hit)this._placeTrap(position,direction,world.collider);
        if(world.hit) this._impact(position,direction,null,5,world.collider);
        return {hit:false,damage:0,position};
      }
      return {hit:true,damage:damageDone,position:lastPosition};
    }

    _impact(position,direction,enemy,count,collider){
      const {settings,particles,arena}=this.game;
      const floorHeight=arena.sector?.floorHeight;
      const metal=!enemy || enemy.quarter || enemy.type==='gatekeeper';
      particles.burst(position,{
        spray:metal?'metal':'flesh',count,settings,floorHeight,
        direction:enemy?direction.clone().scale(-1):direction,
        normal:enemy?null:impactNormal(position,direction,collider,floorHeight),
        color:metal?0xffbd70:enemy.elite?0xc36c32:0xb92f36,
        speedMin:metal?2.4:1.1,speedMax:metal?6.6:4.2,
        sizeMin:metal?.025:.04,sizeMax:metal?.085:.13,
        lifeMin:.15,lifeMax:metal?.38:.56,gravity:7,
        floorBounce:metal?.39:.10,shrink:.14
      });
    }

    melee(){
      const input=this.game.input,combatReady=typeof input.combatReady==='function'?input.combatReady():input.pointerLocked;
      if(this.meleeCooldown>0||this.switchTimer>0||this.game.state!=='playing'||!combatReady)return false;
      this.cancelReload();
      this.meleeCooldown=.62;
      this.meleeTimer=.34;
      this.weaponKick=Math.max(this.weaponKick,.28);
      this.player.shake(.11,.14);
      this.game.audio.melee?.();
      cameraBasis(this.game.camera.yaw,this.game.camera.pitch,this.aimForward,this.aimRight,this.aimUp);
      const origin=this.game.camera.position.clone();
      if(this.game.modeId==='quarter'){
        const block=this.game.arena.raycastWorld(origin,this.aimForward,2.65);
        if(NT.Quarter.hit(this.game,origin,this.aimForward,block.hit?block.distance:2.65,true))return true;
      }
      let target=null,best=2.65;
      for(const enemy of this.game.enemies){
        if(!enemy.alive||enemy.spawnTimer>.65)continue;
        const center=enemy.position.clone();
        if(!enemy.config.flying)center.y+=enemy.height*.52;
        const to=center.clone().sub(origin),distance=to.length();
        if(distance>best||distance<.001)continue;
        const facing=to.clone().scale(1/distance);
        if(facing.dot(this.aimForward)<.58)continue;
        if(this.game.arena.lineBlocked(origin,center))continue;
        target={enemy,center,direction:facing};best=distance;
      }
      if(!target){
        const end=origin.clone().addScaled(this.aimForward,2.4);
        this.game.spawnTracer(origin.clone().addScaled(this.aimRight,.22),end,0xbec4c6,.025);
        return true;
      }
      const base=78*(this.player.classId==='executioner'?1.22:1)*this.player.damageMultiplier();
      const result=target.enemy.takeDamage(base,{zone:'body',headMultiplier:1,direction:target.direction,weapon:'melee',source:'melee',stun:.62,slow:.3,slowDuration:.9});
      this.game.stats.damage+=result.damage;
      this.game.ui.hitmarker(false,result.killed);
      this.game.audio.hit(false);
      this.game.spawnArc(origin.clone().addScaled(this.aimRight,.18),target.center,0xc9a27c);
      this._impact(target.center,target.direction,target.enemy,12);
      return true;
    }

    _chainArc(source,damage){
      let nearest=null,dist=5.8;
      const start=source.position.clone(),end=new Vec3(),point=new Vec3();
      if(!source.config.flying)start.y+=source.height*.48;
      for(const enemy of this.game.enemies){
        if(enemy===source||!enemy.alive||enemy.spawnTimer>.65)continue;
        const d=enemy.position.distanceTo(source.position);
        if(d>=dist)continue;
        point.copy(enemy.position);
        if(!enemy.config.flying)point.y+=enemy.height*.48;
        if(this.game.arena.lineBlocked(start,point))continue;
        dist=d;nearest=enemy;end.copy(point);
      }
      if(nearest){
        nearest.takeDamage(damage,{zone:'body',headMultiplier:1,stun:nearest.boss?0:.18,source:'chain'});
        this.game.spawnArc(start,end,0x69e3e8);
      }
    }

    throwGrenade(){
      if(this.player.grenades<=0||this.reloading||this.switchTimer>0){this.game.audio.ui('error');return false;}
      cameraBasis(this.game.camera.yaw,this.game.camera.pitch,this.aimForward,this.aimRight,this.aimUp);
      this.player.grenades--;
      const position=this.game.camera.position.clone().addScaled(this.aimForward,.55).addScaled(this.aimRight,.15);
      const velocity=this.aimForward.clone().scale(12.5).add(new Vec3(0,3.3,0)).addScaled(this.player.velocity,.35);
      this.game.projectiles.push(new Projectile(this.game,{type:'grenade',position,velocity,damage:0,radius:.16,life:5,gravity:12,bounces:3,fuse:2.25,explosionRadius:6.4,explosionDamage:175,color:0xd88b43}));
      this.game.audio.ui('confirm');this.player.shake(.07,.08);return true;
    }

    getMuzzleWorldPosition(){
      this._buildViewRoot();
      return M.transformPointMat4(new Vec3(),this.visuals[this.currentId].muzzle,this.rootMatrix);
    }

    _buildViewRoot(){
      const camera=this.game.camera, visual=this.visuals[this.currentId];
      const motion=this.game.settings?.reducedMotion?0:1;
      const bob=(this.player.bobAmount||0)*motion*(1-this.ads*.85);
      const phase=this.player.bobTime||0;
      const swap=clamp(this.switchTimer/.42,0,1);
      const hide=swap*swap*(3-2*swap);
      const reload=this.reloading?Math.sin((1-this.reloadTimer/this.reloadDuration)*Math.PI):0;
      const melee=this.meleeTimer>0?Math.sin((1-this.meleeTimer/.34)*Math.PI):0;
      const ads=this.ads*(1-reload)*(1-hide)*(1-melee);
      const scale=motion*(1-ads*.68);
      const kick=this.weaponKick*(.17+.83*motion);
      const canvas=this.game.renderer.canvas;
      const narrow=canvas?.height?clamp((1.05-canvas.width/canvas.height)*1.7,0,1):0;
      // Sur téléphone vertical, recentrer et éloigner la crosse pour garder le canon visible.
      const offsetX=lerp(.313-.163*narrow,.035,ads)+(this.swayX+this.weaponKickSide)*scale+Math.sin(phase)*.011*bob-(melee*.306+reload*.087)*motion;
      const offsetY=lerp(-.298-.061*narrow,-visual.height,ads)-this.swayY*scale-Math.abs(Math.cos(phase))*.012*bob
        +(-hide*.37+reload*.033+melee*.077)*motion;
      const offsetZ=.519+.106*narrow-kick*.286+Math.sin(phase)*.013*bob+melee*.288*motion;
      const r=this.aimRight,u=this.aimUp,f=this.aimForward;
      cameraBasis(camera.yaw,camera.pitch,f,r,u);
      const origin=this.muzzlePosition.copy(camera.position).addScaled(r,offsetX).addScaled(u,offsetY).addScaled(f,offsetZ);
      if(camera.shake)origin.add(camera.shake);
      const root=this.rootMatrix;
      root[0]=r.x;root[1]=r.y;root[2]=r.z;root[3]=0;
      root[4]=u.x;root[5]=u.y;root[6]=u.z;root[7]=0;
      root[8]=-f.x;root[9]=-f.y;root[10]=-f.z;root[11]=0;
      root[12]=origin.x;root[13]=origin.y;root[14]=origin.z;root[15]=1;
      const rx=kick*.38+motion*(reload*.16+melee*.27-hide*.23);
      const ry=.074*(1-ads)+motion*(melee*.52-reload*.18);
      const rz=.039*(1-ads)+scale*(this.swayX*.88+this.weaponKickSide*1.1)+motion*(-reload*.92+hide*.31-melee*.43);
      this.tempTransform.set(0,0,0,rx,ry,rz);
      mat4Multiply(root,root,this.tempTransform.updateMatrix());
    }

    drawViewmodel(renderer,time){
      this._buildViewRoot();
      const visual=this.visuals[this.currentId];
      // Témoins continus pilotés par la simulation, sans pulsation ni tirage aléatoire.
      if(this.currentId==='saw'){
        const heat=this.jam>0?1:clamp(this.heat||0,0,1);
        this.materials.bladeHeat.emissive[1]=.69-.64*heat;
        this.materials.bladeHeat.emissive[2]=.36*(1-heat);
      }else if(this.currentId==='echo'){
        this.materials.resonance.emissive[0]=this.axis ? 1 : .52;
        this.materials.resonance.emissive[1]=this.axis ? .8 : .26;
      }else if(this.currentId==='capsule'){
        const open=this.trap?.delay<=0;
        this.materials.charge.emissive[1]=open ? .94 : .8;
        this.materials.charge.emissive[2]=open ? .54 : .65;
      }
      const reducedMotion=this.game.settings?.reducedMotion;
      const motion=reducedMotion?.22:1;
      const reload=this.reloading?clamp(1-this.reloadTimer/this.reloadDuration,0,1):0;
      const feed=M.smoothstep(.22,.424,reload)*(1-M.smoothstep(.52,.737,reload))*motion;
      const grasp=M.smoothstep(.024,.218,reload)*(1-M.smoothstep(.745,.966,reload))*motion;
      const arc=4*grasp*(motion-grasp);
      const pump=this.currentId==='shotgun'&&this.cooldown>0&&!this.reloading?
        Math.sin(Math.PI*clamp((1-this.cooldown*this.current().fireRate-.11)/.51,0,1))*motion:0;
      const id=this.currentId, drum=id==='capsule',vertical=id==='rifle'||id==='smg'||id==='echo';
      const side=id==='shotgun'||id==='exorcist'||id==='saw';
      const indexing=drum?clamp(this.cooldown*this.current().fireRate*3-2,0,1):0;
      const spin=reducedMotion?0:-Math.PI*.5*indexing;
      const fx=drum?spindleX-.157*feed:-(side?.163:vertical?.066:.091)*feed;
      const fy=drum?spindleY-.05*feed:-(side?.063:vertical?.222:.265)*feed;
      const fz=feed*(drum?.052:vertical?.042:.018);
      const roll=drum?spin:-.094*feed;
      for(const group of visual.groups){
        if(!group.draws.length)continue;
        let parent=this.rootMatrix;
        if(group.name!=='frame'){
          const local=group.transform;
          if(group.name==='support'){
            const [x,y,z,rx,ry,rz]=loadingGrip[id];
            // L'arc de sortie contourne le dessous du fût avant la saisie.
            // Pendant l'extraction la paume et la pièce gardent le même repère.
            const grip=grasp/motion,cs=Math.cos(roll),sn=Math.sin(roll);
            const px=grasp*(cs*x-sn*y)+grip*fx-(drum?grip*(1-motion)*spindleX:0);
            const py=lerp(visual.palmY,cs*y+sn*x,grasp)+grip*fy-(drum?grip*(1-motion)*spindleY:0);
            const pz=lerp(visual.support,z,grasp)+grip*fz;
            local.set(px-.112*arc,py-.138*arc,pz+.118*pump,rx*grasp,ry*grasp,rz*grasp+grip*roll);
            const m=local.updateMatrix();
            // Pivot de la paume, sans déplacer l'origine commune des armes.
            for(let i=0;i<3;i++)m[12+i]-=m[4+i]*visual.palmY+m[8+i]*visual.support;
          }else if(group.name==='pump'){
            local.set(0,0,.118*pump);
          } else if(group.name==='gauge'){
            // Une seule barre derrière quatre caches fixes suit le chargeur réel.
            const state=this.state();
            if(state?.mag===0)continue;
            const ratio=state?clamp(state.mag/this.magazineSize(this.currentId),0,1):1;
            local.set(-.045*(1-ratio),0,0,0,0,0,ratio,1,1);
          } else if(group.name==='wheel'){
            mat4Multiply(group.world,parent,visual.mount);
            parent=group.world;
            local.set(0,0,0,reducedMotion ? 0 : this.sawAngle||0);
          } else if(group.name==='bolt'){
            local.set(0,0,this.muzzleFlash*.068*motion,0,0,0);
          } else {
            local.set(fx,fy,fz,0,0,roll);
          }
          mat4Multiply(group.world,parent,group.name==='support'?local.matrix:local.updateMatrix());
          parent=group.world;
        }
        for(const draw of group.draws){
          if(draw.batched)renderer.draw(draw.mesh,parent,draw.material);
          else {
            mat4Multiply(draw.world,parent,draw.matrix);
            let joint=null;
            if(draw.mesh?.weightBuffer){
              if(draw.tag==='handL'){
                joint=alignSleeve(this,visual,draw.world,grasp);
              }else if(draw.tag==='handR'){
                // Compression de l'index contre la détente au départ du coup.
                const pull=reducedMotion?0:this.muzzleFlash*.015;
                joint=visual.triggerMatrix;
                joint.set(draw.world);
                for(let i=0;i<3;i++)joint[12+i]+=draw.world[8+i]*pull;
              }
            }
            renderer.draw(draw.mesh,draw.world,draw.material,joint);
          }
        }
      }
      if(this.muzzleFlash>0&&!this.inspection){
        const local=visual.muzzle;
        const reduced=Boolean(this.game.settings?.reducedFlashes);
        const size=(.081+this.muzzleFlash*.184)*(reduced?.4:1);
        this.tempTransform.set(local.x,local.y,local.z-.05,-Math.PI/2,0,reduced||reducedMotion?0:time*8,size,size*1.6,size);
        this.tempTransform.updateMatrix();
        mat4Multiply(this.tempTransform.matrix,this.rootMatrix,this.tempTransform.matrix);
        renderer.draw(renderer.meshes.cone8,this.tempTransform.matrix,reduced?this.materials.muzzleReduced:this.materials.muzzle);
      }
    }

    hud(){
      const config=this.current(),state=this.state();
      let signal='',meter=0,alert=false,bonus=false;
      const seconds=t=>(Math.ceil(t*10)/10).toFixed(1).replace('.',',')+' s';
      if(config.id==='saw'){
        meter=this.heat;alert=this.heat>=.8||this.jam>0;
        if(this.jam>0)signal='BLOCAGE '+seconds(this.jam);
        else if(this.strippedTime>0){signal='DÉPOSÉ';bonus=true;}
        else if(this.chain)signal='DÉPOSE '+this.chain*4+'/4';
        else signal='CHALEUR '+Math.round(this.heat*100)+' %';
      }else if(config.id==='capsule'&&this.trap){
        const t=this.trap;
        signal=t.delay>0?'AMORÇAGE':'ENTRAVE '+seconds(t.life);
        meter=t.delay>0?1-t.delay/.32:t.life/t.duration;bonus=this.captured>0;
      }else if(config.id==='echo'){
        if(this.axis){signal='AXE '+seconds(this.axis.life);meter=this.axis.life/this.axis.duration;}
        else if(this.resonance>0){signal='ÉCHO ×2,5';meter=1;bonus=true;}
      }
      return {id:config.id,name:config.name,subtitle:config.subtitle,mag:state?.mag||0,reserve:state?.reserve||0,
        reloading:this.reloading,reloadProgress:this.reloading?1-this.reloadTimer/this.reloadDuration:0,
        signal,meter,alert,bonus};
    }
  }

  const _tmpForward=new Vec3(),_tmpRight=new Vec3(),_tmpUp=new Vec3();
  NT.WeaponSystem=WeaponSystem;
})();
