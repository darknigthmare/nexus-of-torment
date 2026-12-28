(function () {
  'use strict';

  const NT = window.NT = window.NT || {};
  const M = NT.Math;
  const E = NT.Engine;
  const D = NT.Data;
  const { Vec3, clamp, randRange, pick, rayAabb, resolveCircleAabb, mat4, mat4FromTransform, mat4Multiply, colorHex } = M;
  const { Transform, Material, modelMatrixBetween } = E;

  class Arena {
    constructor(game) {
      this.game = game;
      this.renderer = game.renderer;
      this.meshes = this.renderer.meshes;
      this.staticParts = [];
      this.dynamicParts = [];
      this.colliders = [];
      this.spawnPoints = [];
      this.stations = [];
      this.hazards = [];
      this.decals = [];
      this.bounds = { minX: -24.7, maxX: 24.7, minZ: -24.7, maxZ: 24.7 };
      this.currentSectorId = 'sanctum';
      this.sector = null;
      this.objectiveZone = null;
      this.gatePulse = 0;
      this.materials = this._createMaterials();
      this.storyArtifactTransform = new Transform();
      this.setSector('sanctum');
    }

    _createMaterials() {
      return {
        floor: new Material({ color:0x1a191b, emissive:0x050203, pattern:5, metallic:.8 }),
        floorAlt: new Material({ color:0x1c1919, emissive:0x040202, pattern:1, metallic:.33 }),
        wall: new Material({ color:0x242326, emissive:0x070203, pattern:5, metallic:.65 }),
        wallDark: new Material({ color:0x111113, emissive:0x030102, pattern:1, metallic:.82 }),
        vault: new Material({ color:0x171820, emissive:0x07080c, metallic:.5 }),
        louver: new Material({ color:0x394244, emissive:0x5c8793, metallic:.1, pattern:8 }),
        lantern: new Material({ color:0xb88648, emissive:0xffbc71 }),
        heart: new Material({ color:0xa11521, emissive:0x8f0511, pattern:2, translucency:.32, pulse:.55, metallic:.6 }),
        steel: new Material({ color:D.COLORS.ironLight, emissive:0x090a0b, pattern:1, metallic:.95 }),
        rust: new Material({ color:0x4b302b, emissive:0x0d0403, pattern:1, metallic:.72 }),
        flesh: new Material({ color:D.COLORS.flesh, emissive:0x180005, pattern:2, translucency:.47, metallic:.05 }),
        fleshDark: new Material({ color:0x41161d, emissive:0x1d0006, pattern:2, translucency:.47, metallic:.05 }),
        bone: new Material({ color:D.COLORS.bone, emissive:0x130806, pattern:9, metallic:.12 }),
        ritual: new Material({ color:0x5c1017, emissive:D.COLORS.ritual, pattern:3, metallic:.4, pulse:.8 }),
        ritualBright: new Material({ color:0x7c1821, emissive:0xff2d36, pattern:3, metallic:.3, pulse:1.2 }),
        cyan: new Material({ color:0x214b4e, emissive:D.COLORS.cyan, pattern:3, metallic:.5, pulse:.85 }),
        amber: new Material({ color:0x4a3423, emissive:D.COLORS.amber, pattern:3, metallic:.6, pulse:.7 }),
        portal: new Material({ color:0x260b18, emissive:0xa3315a, pattern:4, metallic:0, alpha:.48, doubleSided:true, additive:true, depthWrite:false, pulse:1.1 }),
        glass: new Material({ color:0x536a71, emissive:0x102327, pattern:0, alpha:.23, doubleSided:true, depthWrite:false }),
        blood: new Material({ color:0x4c080d, emissive:0x070001, pattern:12, alpha:.62, doubleSided:true, depthWrite:false }),
        hazard: new Material({ color:0x5c0710, emissive:0xf02030, pattern:3, alpha:.52, doubleSided:true, additive:true, depthWrite:false, pulse:1.2 }),
        shock: new Material({ color:0x18454b, emissive:0x49e0e8, pattern:3, alpha:.62, doubleSided:true, additive:true, depthWrite:false, pulse:1.4 }),
        objectiveRitual: new Material({ color:0x5c0710, emissive:0xff3945, pattern:3, alpha:.34, doubleSided:true, additive:true, depthWrite:false, pulse:1.1 }),
        objectiveAmber: new Material({ color:0x5a3b1c, emissive:0xf1a24f, pattern:3, alpha:.34, doubleSided:true, additive:true, depthWrite:false, pulse:1.05 }),
        objectiveCyan: new Material({ color:0x15494d, emissive:0x60f3ee, pattern:3, alpha:.36, doubleSided:true, additive:true, depthWrite:false, pulse:1.15 }),
        storyArchive: new Material({ color:0x8cd3c6, emissive:0x29534f, pattern:1, metallic:.6 }),
        storyCollected: new Material({ color:0x36524f, emissive:0x091917, pattern:1, metallic:.6 }),
        storyWitness: new Material({ color:0xdfbe8c, emissive:0x755127, pattern:2, metallic:.15 })
      };
    }

    _part(meshName, material, position, rotation, scale, collider = false, tag = '') {
      const transform = new Transform(
        new Vec3(position[0],position[1],position[2]),
        new Vec3(rotation?.[0]||0,rotation?.[1]||0,rotation?.[2]||0),
        new Vec3(scale[0],scale[1],scale[2])
      );
      transform.updateMatrix();
      const part = { mesh:this.meshes[meshName], material, transform, matrix:transform.matrix, tag };
      this.staticParts.push(part);
      if (collider) {
        this.colliders.push({
          min:new Vec3(position[0]-scale[0]*.5, position[1]-scale[1]*.5, position[2]-scale[2]*.5),
          max:new Vec3(position[0]+scale[0]*.5, position[1]+scale[1]*.5, position[2]+scale[2]*.5),
          tag
        });
      }
      return part;
    }

    _dynamic(meshName, material, position, rotation, scale, update, tag = '') {
      const transform = new Transform(new Vec3(...position), new Vec3(...rotation), new Vec3(...scale));
      const part = { mesh:this.meshes[meshName], material, transform, update, tag };
      this.dynamicParts.push(part);
      return part;
    }

    _chain(a, b, radius = .035, material = this.materials.steel, dynamic = false) {
      const matrix = modelMatrixBetween(mat4(), a, b, radius);
      const part = { mesh:this.meshes.cylinder6, material, matrix, tag:'chain' };
      if (dynamic) this.dynamicParts.push(part); else this.staticParts.push(part);
      return part;
    }

    setSector(id = 'sanctum') {
      const sector = Object.hasOwn(D.SECTORS,id) ? D.SECTORS[id] :
        Object.hasOwn(NT.QuarterSectors || {},id) ? NT.QuarterSectors[id] : D.SECTORS.sanctum;
      if (!sector) throw new Error('Aucun secteur Nexus disponible.');

      // Tous les objets de scène propres au plan sont abandonnés ensemble. Les
      // meshes et matériaux GPU restent partagés par le renderer.
      this.staticParts.length = 0;
      this.dynamicParts.length = 0;
      this.colliders.length = 0;
      this.spawnPoints.length = 0;
      this.stations.length = 0;
      this.hazards.length = 0;
      this.decals.length = 0;
      this.objectiveZone = null;
      this.gateRingA = this.gateRingB = this.gateRingC = this.portalDisc = null;
      if(this.game.fallen)this.game.fallen.length=0;
      this.currentSectorId = sector.id;
      this.sector = sector;
      this.shortcutOpen=false;
      this.renderer.setSectorSurface?.(sector.surface || sector.id);
      this.bounds = { ...sector.bounds };
      this.lamps = [];
      this.gatePulse = 0;
      this._buildSector(sector);
      NT.Ruins?.dress(this);
      for (const part of this.staticDraws || []) {
        if (part.batched) part.mesh.dispose();
      }
      this.staticDraws = this.renderer.batchStatic?.(this.staticParts) ?? this.staticParts;

      if (this.game.player?.position) {
        this.repositionSafely(this.game.player, sector.startPosition, this.game.player.radius || .42);
      }
      return sector;
    }

    _buildSector(sector) {
      this._buildSectorFloor(sector);
      this._buildSectorBoundary(sector);

      for (const item of sector.geometry || []) {
        const [mesh,material,x,y,z,sx,sy,sz,collider=false,tag='sector'] = item;
        if (tag === 'rib-arch') continue; // Remplacé par les arcs de la nef.
        const height = tag === 'ossuary-ring' && mesh === 'torus' ? .55 : sy;
        this._part(mesh,this.materials[material] || this.materials.rust,[x,y,z],[0,0,0],[sx,height,sz],collider,tag);
      }

      this._buildSectorGate(sector.gate);
      for (const [x,z,ring='rust'] of sector.pillars || []) this._buildSectorPillar(x,z,ring);
      const metalCovers = new Map();
      for (const [x,y,z,sx,sy,sz,material='rust'] of sector.cover || []) {
        const surface = this.materials[material] || this.materials.rust;
        if (surface.pattern === 1 && !metalCovers.has(surface)) metalCovers.set(surface, surface.clone({ pattern:5 }));
        const cover = metalCovers.get(surface) || surface;
        this._part(this.meshes.castPlate?'castPlate':'cube',cover,[x,y,z],[0,0,0],[sx,sy,sz],true,'cover');
        this._armorCover(x,y,z,sx,sy,sz,surface);
      }

      // Les chaînes reprennent les silhouettes de spawn périphériques : leur
      // densité et leur position suivent donc réellement chaque plan.
      (sector.spawns || []).slice(0,14).forEach(([x,z],index)=>{
        const endY=this.floorHeight(x,z)+2.1+(index%5)*.48;
        const sway=((index%3)-1)*.42;
        let last=new Vec3(x,10,z);
        for(let step=1;step<=4;step++){
          const t=step/4;
          const next=new Vec3(x+Math.sin(t*Math.PI)*sway,10+(endY-10)*t,z+Math.cos(t*Math.PI)*sway*.3);
          this._chain(last,next,.035,this.materials.steel);
          last=next;
        }
        this._part('cone8',this.materials.rust,[last.x,last.y-.5,last.z],[0,0,index%2?-.35:.35],[.38,1,.38],false,'hook');
      });

      this._gallery(sector);
      if (sector.build) sector.build(this);
      else if (sector.id === 'nave') this._suturedVault();
      else if (sector.id === 'ossuary') this._ossuary();
      else this._sanctuary(sector);
      this._buildSectorStations(sector.stations || []);
      this._buildSectorSpawns(sector.spawns || []);
    }

    // La membrure porte sur son axe Y. La profondeur reste orientée le long de la travée.
    _beam(a,b,width,depth,material,tag) {
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      const yaw = dx || dz ? Math.atan2(-dz,dx) : 0;
      const shape=tag==='rib'&&material===this.materials.bone&&this.meshes.vaultRib?'vaultRib':'cube';
      this._part(shape,material,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],
        [0,yaw,-Math.atan2(Math.hypot(dx,dz),dy)],[width,Math.hypot(dx,dy,dz)+.025,depth],false,tag);
    }

    _gallery(sector) {
      const b=sector.bounds,m=this.materials;
      const accent=m[sector.objectiveAccent] || m.ritual;
      const height=sector.id==='nave'?16:20;
      this._part('cube',m.vault,[0,height,0],null,[sector.floor.width,1,sector.floor.depth],false,'ceiling');
      // Placer les coursives au-dessus de la paroi, avec leurs retombées dans les contreforts.
      for (const side of [-1,1]) for (const alongX of [true,false]) {
        const half=alongX?b.maxX:b.maxZ, wall=alongX?b.maxZ:b.maxX;
        const bay=(u,y,v,w,h,d,mat)=>this._part('cube',mat,
          alongX?[u,y,side*(wall-v)]:[side*(wall-v),y,u],null,
          alongX?[w,h,d]:[d,h,w],false,'gallery');
        bay(0,(6.4+height)/2,-.55,2*half+2,height-6.4,.95,m.vault);
        bay(0,6.45,.65,2*half,.48,2.1,m.steel);
        bay(0,6.16,1.51,2*half,.18,.16,m.rust);
        for(const y of [7.28,7.88]) bay(0,y,1.62,2*half,.065,.09,m.steel);
        bay(0,4.35,.03,2*half,.27,.25,m.rust);
        bay(0,.27,.015,2*half,.45,.17,m.wallDark);
        for(let u=Math.ceil((4-half)/8)*8;u<=half-4;u+=8) {
          bay(u,3,.94,1.3,1.1,.64,m.rust);
          bay(u,3,1.26,.14,.67,.06,accent);
          bay(u,7.25,1.62,.12,1.45,.12,m.rust);
          bay(u+3.9,7.25,1.62,.08,1.45,.08,m.steel);
          bay(u,5.86,1.1,1.48,.65,1.35,m.wallDark);
          bay(u,5.87,1.79,.87,.15,.06,m.lantern);
          bay(u,12,.17,1.6,11.8,1.6,m.wallDark);
          bay(u,11,.99,.3,7,.11,m.rust);
          bay(u,11.5,1.06,.08,4.4,.07,accent);
          if (u+7<half) {
            for(const offset of [2.4,4,5.6]) {
              bay(u+offset,10.36,.1,1.18,4.1,.26,m.louver);
              bay(u+offset,10.36,.29,.12,4.2,.15,m.steel);
            }
            for(const y of [9.2,10.35,11.5]) bay(u+4,y,.32,5,.15,.12,m.wallDark);
          }
        }
      }
    }

    _armorCover(x,y,z,sx,sy,sz,surface) {
      const m=this.materials,alongX=sx>sz;
      const length=Math.max(sx,sz),width=Math.min(sx,sz);
      const rib=(u,h,w,height,d,mat)=>this._part(this.meshes.castPlate?'castPlate':'cube',mat,
        [x+(alongX?u:0),y+h,z+(alongX?0:u)],null,alongX?[w,height,d]:[d,height,w],false,'cladding');
      rib(0,.5*sy-.07,length+.04,.15,width+.065,m.steel);
      rib(0,-.5*sy+.13,length+.04,.26,width+.065,m.wallDark);
      for(const sign of [-1,1]) {
        const anchor=sign*(length/2-.23);
        rib(anchor,0,.24,sy+.015,width+.07,m.wallDark);
        rib(anchor,.5*sy-.35,.15,.28,width+.09,m.rust);
        rib(anchor,-.5*sy+.41,.1,.09,width+.09,m.steel);
      }
      if(surface===m.fleshDark) {
        rib(0,.06,length-.7,.075,width+.018,m.flesh);
        for(const v of [-.25,-.125,0,.125,.25]) rib(length*v,.06,.075,.39,width+.04,m.steel);
      } else {
        rib(0,.26,length*.55,.2,width+.02,m.wallDark);
        rib(-length*.18,.26,.4,.06,width+.04,m.amber);
      }
    }

    _sanctuary(sector) {
      const m=this.materials,z=sector.gate.position[2];
      for(const side of [-1,1]) {
        for(const depth of [-13,13]) {
          const x=13*side;
          this._beam([x,6,depth],[side*4,17,z],1,1.4,m.rust,'gantry');
          this._beam([x,6,depth],[side*7,17,depth],1,1.4,m.wallDark,'gantry');
          this._part('cube',m.wallDark,[x,10,depth],null,[1.45,12,1.45],false,'gantry');
          for(const d of [-1,1]) {
            this._part('cube',m.steel,[x+d*.55,9.5,depth],null,[.12,12,1.6],false,'gantry');
          }
          this._part('cube',m.fleshDark,[x,7.9,depth+.86],null,[1.48,5,.08],false,'banner');
          this._part('prism',m.ritual,[x,7.8,depth+.92],[0,0,Math.PI],[.45,2.5,.04],false,'banner');
          this.lamps.push({position:[x*.83,6.5,depth],color:0xf69b5c,power:2.7});
        }
        for (const x of [6,17]) {
          this._part('cylinder8',m.steel,[side*x,13,0],[Math.PI/2,0,0],[.7,49,.7],false,'pipe');
          this._part('cylinder8',m.rust,[side*(x+.72),13,0],[Math.PI/2,0,0],[.38,49,.38],false,'pipe');
        }
        for (const y of [9.8,10.3,11.5]) {
          this._part('cube',m.rust,[0,y,side*13],null,[48,.21,.65],false,'gantry');
        }
        for(let i=-5;i<5;i++){
          this._beam([i*4.4,10.3,side*13],[(i+.5)*4.4,11.5,side*13],.19,.25,m.steel,'gantry');
          this._beam([(i+.5)*4.4,11.5,side*13],[(i+1)*4.4,10.3,side*13],.19,.25,m.steel,'gantry');
        }
        this.lamps.push({position:[side*4,8,z+2],color:0xe74632,power:3.4});
        this.lamps.push({position:[side*21,4,2],color:0x7dcbda,power:2.2});
      }
      // Le cœur suspendu au-dessus de l'autel reste dégagé de la zone de maintien.
      for(const sign of [-1,1]){
        this._part('cone6',m.heart,[0,11+sign*1.22,z],[sign<0?Math.PI:0,0,0],[6.4,2.46,6.4],false,'polyhedron');
      }
      for(let i=0;i<6;i++) {
        const a=i*Math.PI/3,b=(i+1)*Math.PI/3;
        const x=Math.cos(a),r=Math.sin(a),joint=[3.22*x,11,z+3.22*r];
        this._beam(joint,[3.22*Math.cos(b),11,z+3.22*Math.sin(b)],.21,.2,m.steel,'polyhedron');
        for(const sign of [-1,1])this._beam(joint,[0,11+sign*2.5,z],.17,.23,m.rust,'polyhedron');
        this._chain(new Vec3(...joint),new Vec3(x*10,19.5,z+r*10),.18,m.steel);
        this._part('cylinder8',m.rust,[7*x,17.4,z+7*r],null,[1.4,4.8,1.4],false,'winch');
      }
    }

    _suturedVault() {
      const m=this.materials;
      for(const s of [-1,1]) {
        for(const y of [5,5.55,9.3]) {
          this._part('cylinder8',m.rust,[s*17,y,0],[Math.PI/2,0,0],[.44,61,.44],false,'steam-line');
          this._part('cylinder8',m.steel,[s*16.48,y,0],[Math.PI/2,0,0],[.35,61,.35],false,'steam-line');
        }
        this._part('cube',m.wallDark,[1.6*s,14.4,0],null,[1.6,1,61],false,'spine');
        this._part('cube',m.steel,[1.6*s,13.83,0],null,[.6,.18,61],false,'spine');
        this._part('cube',m.steel,[s*2,.013,0],null,[.12,.025,60],false,'track');
        this._part('cube',m.wallDark,[s*2.35,.014,0],null,[.52,.027,60],false,'track');
        for(let z=-27;z<30;z+=3) {
          this._part('cube',m.rust,[s*2.34,.024,z],null,[.5,.018,.95],false,'track');
          this._part('cube',m.amber,[s*2.21,.027,z],null,[.065,.017,.39],false,'track');
        }
        for(const z of [-24,-12,0,12,24]) {
          const points=[[11,3.98],[11.3,6.6],[10.3,9],[7.1,11.8],[3.3,13.8],[0,14.3]];
          for(let index=1;index<points.length;index++){
            const [x0,y0]=points[index-1], [x1,y1]=points[index];
            const base=[s*x0,y0,z], tip=[s*x1,y1,z];
            this._beam(base,tip,1.08,1.3,m.bone,'rib');
            this._chain(new Vec3(s*x0,y0,z+.667),new Vec3(s*x1,y1,z+.667),.158,m.fleshDark);
            const angle=Math.atan2(y1-y0,s*(x1-x0));
            for(const t of [.22,.5,.78]) {
              const staple=this.meshes.staple;
              this._part(staple?'staple':'cube',m.rust,[s*(x0+(x1-x0)*t),y0+(y1-y0)*t,z+.726],
                [0,0,angle+s*.127*Math.sin(y1+z+t*7)],staple?[1,1,1]:[.085,.64,.12],false,'staple');
            }
          }
          this._beam([s*11.3,6.6,z],[s*17,9.3,z],.65,1.1,m.steel,'rib');
          this._part('cube',m.wallDark,[s*10.8,5.1,z],null,[1.5,.86,1.62],false,'sconce');
          this._part('cube',m.lantern,[s*10.04,5,z],null,[.13,.37,1.14],false,'sconce');
          this.lamps.push({position:[s*9.4,4.7,z+.5],color:0xffbb7f,power:2.55});
          if (z<24) {
            for (const [radius,height,drop] of [[.135,9.1,2.1],[.09,9.65,1.7]]) {
              let last=new Vec3(s*10.25,height,z);
              for(let i=1;i<=5;i++) {
                const f=i/5, next=new Vec3(s*10.25,height-Math.sin(f*Math.PI)*drop,z+f*12);
                this._chain(last,next,radius,m.fleshDark);
                last=next;
              }
            }
          }
        }
      }
      for(let z=-30;z<31;z+=6) {
        this._part('cube',m.louver,[0,14.5,z],null,[1.75,.25,5.6],false,'skylight');
        this._part('cube',m.steel,[0,14.15,z+2.9],null,[2.6,.76,.38],false,'skylight');
      }
    }

    _ossuary() {
      const m=this.materials;
      // Deux rails concentriques, portés par huit potences au-dessus de l'anneau jouable.
      for(let i=0;i<24;i++) {
        const a=i*Math.PI/12,b=a+Math.PI/12;
        const x=Math.cos(a),z=Math.sin(a);
        for(const [r,y,w,h,mat] of [[10.6,9.6,.65,.82,m.rust],[12.1,9.6,.65,.82,m.rust],[10.34,9.5,.08,.19,m.cyan],[11.3,11.2,.09,.08,m.steel]]) {
          this._beam([r*x,y,r*z],[r*Math.cos(b),y,r*Math.sin(b)],h,w,mat,'rail');
        }
        const X=11.3*x,Z=11.3*z;
        this._part('cube',m.steel,[X,10.6,Z],[0,-a,0],[.12,1.24,.12],false,'rail');
        this._part('cube',m.wallDark,[X,9.5,Z],[0,-a,0],[2.5,1.3,1.12],false,'hoist');
        if (i%3===0) {
          this._beam([11*x,4,11*z],[X,9.5,Z],.96,.97,m.steel,'davit');
          this._beam([X,9.5,Z],[21*x,16,21*z],1.2,.9,m.wallDark,'davit');
          this._beam([21*x,16,21*z],[21*x,19.5,21*z],1,.9,m.steel,'davit');
          this._part('cube',m.lantern,[X,7.1,Z],[0,-a,0],[1.3,.16,1.1],false,'davit');
          this.lamps.push({position:[x*10,6.88,z*10],color:0x91caca,power:2.1});
        } else {
          const h=5.1+.36*(i%4);
          this._part('cylinder6',m.steel,[X,(9+h)/2,Z],null,[.13,9-h,.13],false,'hoist');
          if(this.meshes.meatHook){
            const rot=[0,-a-Math.PI/2+.24*Math.cos(i*13),0];
            this._part('swivel',m.steel,[X,h,Z],rot,[1,1,1],false,'hoist');
            this._part('meatHook',m.rust,[X,h,Z],rot,[1,1,1],false,'meat-hook');
            this._part('cylinder12',m.rust,[X,h+.59,Z],rot,[.188,.42,.188],false,'hoist');
            this._part('cylinder12',m.wallDark,[X,h+.74,Z],rot,[.255,.14,.255],false,'hoist');
            continue;
          }
          this._part('cylinder8',m.rust,[X,h,Z],null,[.62,.65,.62],false,'hoist');
          let last=[X,h,Z];
          for (const [t,dy] of [[-.35,-.65],[-.18,-1.04],[.18,-1.1],[.49,-.86],[.48,-.4]]) {
            const tip=[X-z*t,h+dy,Z+x*t];
            this._beam(last,tip,.21,.23,m.rust,'meat-hook');
            last=tip;
          }
          this._part('cone6',m.steel,[last[0],last[1]+.2,last[2]],null,[.26,.55,.26],false,'meat-hook');
        }
      }
      for(const sx of [-1,1]) for(const sz of [-1,1]){
        const x=18*sx,z=18*sz;
        this._part('cylinder8',m.wallDark,[x,.87,z],null,[5,.28,5],false,'reliquary');
        for(let i=0;i<6;i++) {
          const a=i*Math.PI/3;
          this._part('cube',m.bone,[x+1.6*Math.cos(a),.97,z+1.6*Math.sin(a)],[0,-a,0],[1.5,.11,.44],false,'reliquary');
        }
        this.lamps.push({position:[x,4,z],color:0xe67846,power:2.25});
      }
    }

    _buildSectorFloor(sector) {
      const floor=sector.floor;
      const m=this.materials;
      this._part('cube',m.floor,[0,-.35,0],[0,0,0],[floor.width,.7,floor.depth],false,'floor');
      const xLimit=Math.floor((floor.width-4)*.5);
      const zLimit=Math.floor((floor.depth-4)*.5);
      for(let x=-xLimit;x<=xLimit;x+=floor.grooveStep) {
        this._part('cube',m.floorAlt,[x,-.012,0],[0,0,0],[.055,.035,floor.depth-4],false,'groove');
      }
      for(let z=-zLimit;z<=zLimit;z+=floor.grooveStep) {
        this._part('cube',m.floorAlt,[0,-.012,z],[0,0,0],[floor.width-4,.04,.055],false,'groove');
      }
      for(let x=-xLimit;x<=xLimit;x+=floor.sigilStep) {
        this._part('cube',m.rust,[x,.008,0],[0,0,0],[.045,.02,floor.depth-4],false,'sigil');
      }
      for(let z=-zLimit;z<=zLimit;z+=floor.sigilStep) {
        this._part('cube',m.rust,[0,.009,z],[0,0,0],[floor.width-4,.02,.045],false,'sigil');
      }
    }

    _buildSectorBoundary(sector) {
      const b=sector.bounds,m=this.materials;
      const width=b.maxX-b.minX+2.6;
      const depth=b.maxZ-b.minZ+2.6;
      const centerX=(b.minX+b.maxX)*.5;
      const centerZ=(b.minZ+b.maxZ)*.5;
      this._part('cube',m.wall,[centerX,3,b.minZ-.8],[0,0,0],[width,7,1.4],true,'outer-wall');
      this._part('cube',m.wall,[centerX,3,b.maxZ+.8],[0,0,0],[width,7,1.4],true,'outer-wall');
      this._part('cube',m.wall,[b.minX-.8,3,centerZ],[0,0,0],[1.4,7,depth],true,'outer-wall');
      this._part('cube',m.wall,[b.maxX+.8,3,centerZ],[0,0,0],[1.4,7,depth],true,'outer-wall');
      for(let x=Math.ceil((b.minX+4)/8)*8;x<=b.maxX-4;x+=8){
        this._part('cube',m.wallDark,[x,3.6,b.minZ+.1],[0,0,0],[1.2,8.5,2.2],true,'buttress');
        this._part('cube',m.wallDark,[x,3.6,b.maxZ-.1],[0,0,0],[1.2,8.5,2.2],true,'buttress');
      }
      for(let z=Math.ceil((b.minZ+4)/8)*8;z<=b.maxZ-4;z+=8){
        this._part('cube',m.wallDark,[b.minX+.1,3.6,z],[0,0,0],[2.2,8.5,1.2],true,'buttress');
        this._part('cube',m.wallDark,[b.maxX-.1,3.6,z],[0,0,0],[2.2,8.5,1.2],true,'buttress');
      }
    }

    _buildSectorGate(gate) {
      if(!gate) return;
      const [x,y,z]=gate.position;
      const m=this.materials,accent=m[this.sector.objectiveAccent] || m.ritual;
      const spin=velocity=>(part,time)=>{part.transform.rotation.y=this.game.settings?.reducedMotion?0:time*velocity;};
      const ring=(diameter,depth,width,velocity,metal,power)=>{
        const glow=Float32Array.from(accent.emissive,k=>k*power);
        const mat=metal.clone({emissive:glow,pattern:15,metallic:.83,pulse:.29*power});
        return this._dynamic('race',mat,[x,y,z+depth],[Math.PI/2,0,0],
          [diameter,width,diameter],spin(velocity),'bearing');
      };
      this.gateRingA=ring(gate.outer,0,1.44,.1,m.wallDark,.42);
      this.gateRingB=ring(gate.middle,.14,1.27,-.18,m.rust,.26);
      this.gateRingC=ring(gate.inner,.294,1.04,.27,m.steel,1.7);
      for(let index=0;index<24;index++) {
        const a=index*Math.PI/12,radius=.395*gate.outer;
        const major=index%3===0;
        const tooth=(distance,depth,w,h,length,material)=>{
          this._part('cube',material,[x+Math.cos(a)*distance,y+Math.sin(a)*distance,z+depth],
            [0,0,a],[w,h,length],false,'gate-tooth');
        };
        tooth(radius,.184,major?1.107:.454,major?.357:.229,.166,major?m.rust:m.steel);
        tooth(radius,.271,major?.91:.361,major?.159:.118,.083,major?accent:m.wallDark);
        for(const s of [-1,1]){
          const d=radius+s*(major?.476:.143);
          this._part('cylinder8',m.steel,[x+Math.cos(a)*d,y+Math.sin(a)*d,z+.325],
            [Math.PI/2,0,0],[.117,.067,.117],false,'stator');
        }
      }
      const veil=m.portal.clone({color:accent.color,emissive:accent.emissive,pattern:7,alpha:.977,additive:false});
      this.portalDisc=this._dynamic('iris',veil,[x,y,z+.237],[Math.PI/2,0,0],[gate.disc,.035,gate.disc],(part,time)=>{
        part.transform.rotation.y=this.game.settings?.reducedMotion?0:time*.2;
        const pulse=1+(this.game.settings?.reducedMotion?0:Math.sin(time*1.3)*.025)+this.gatePulse*.08;
        part.transform.scale.set(gate.disc*pulse,.035,gate.disc*pulse);
      });
    }

    _buildSectorPillar(x,z,ringMaterial) {
      const m=this.materials;
      this._part('cylinder8',m.wallDark,[x,2,z],[0,0,0],[2.2,4,2.2],true,'pillar');
      this._part('torusLow',m[ringMaterial] || m.rust,[x,3.4,z],[0,0,0],[2.6,.7,2.6],false,'pillar-ring');
      this._part('cylinder8',m.rust,[x,.25,z],null,[2.35,.5,2.35],false,'collar');
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+.39;
        this._part('cube',m.steel,[x+Math.cos(a)*1.02,1.9,z+Math.sin(a)*1.02],[0,-a,0],[.15,2.98,.16],false,'flute');
      }
    }

    _mountStation(station,index) {
      const arm=station.type==='armory';
      const scale=arm?.818:.685;
      const p=station.position;
      station.transform=new Transform(p.clone().add(new Vec3(0,.91,0)),new Vec3(0,index*.9,0),new Vec3(scale,scale,scale));
      station.ringTransform=new Transform(p.clone().add(new Vec3(0,1.22,0)),new Vec3(),new Vec3(1.75,.56,1.75));
      // L'anneau est opaque même si la lumière d'origine provient d'un portail.
      station.signal=station.material.clone({pattern:3,alpha:1,doubleSided:false,additive:false,depthWrite:true,pulse:.53});
      station.exhibit=station.signal.clone({pattern:0,metallic:.77,emissive:station.signal.emissive.map(c=>.47*c)});
      this.stations.push(station);
    }

    _buildSectorStations(defs) {
      defs.forEach((row,index)=>{
        const [id,type,x,z,materialName,base] = row;
        const weapon = base && (this.game.loadout?.[D.WEAPONS[base].slot - 1] ?? base);
        const y=this.floorHeight(x,z);
        const station={
          id,type,weapon,
          position:new Vec3(x,y,z),
          material:this.materials[materialName] || this.materials.ritual,
          cost:type==='armory'?D.WEAPONS[weapon].price:D.STATIONS[type].cost,
          unlockWave:type==='armory'?D.WEAPONS[weapon].unlockWave:1,
          cooldown:0,active:true
        };
        this._mountStation(station,index);
        const m=this.materials;
        this._part('cylinder8',m.wallDark,[x,y+.25,z],[0,0,0],[2.1,.5,2.1],true,'station');
        this._part('cylinder8',m.steel,[x,y+.5,z],null,[1.95,.09,1.95],false,'socket');
        for (let k=0;k<4;k++) {
          const a=k*Math.PI/2+.39;
          const X=x+Math.cos(a)*.74,Z=z+Math.sin(a)*.74;
          this._part('cube',m.wallDark,[X,y+.79,Z],[0,-a,0],[.31,.66,.54],false,'socket');
          this._part('cube',m.rust,[X,y+1.07,Z],[0,-a,0],[.34,.1,.56],false,'socket');
          this._part('cube',m.steel,[X,y+.77,Z],[0,-a,0],[.33,.4,.1],false,'socket');
        }
      });
    }

    _buildSectorSpawns(points) {
      points.forEach(([x,z],index)=>this.spawnPoints.push({position:new Vec3(x,this.floorHeight(x,z),z),index,cooldown:0}));
    }

    _buildLegacySanctum() {
      const m = this.materials;
      // Sol principal et rainures.
      this._part('cube',m.floor,[0,-.35,0],[0,0,0],[52,.7,52],false,'floor');
      for (let x=-20;x<=20;x+=5) this._part('cube',m.floorAlt,[x,-.025,0],[0,0,0],[.10,.035,48],false,'groove');
      for (let z=-20;z<=20;z+=5) this._part('cube',m.floorAlt,[0,-.02,z],[0,0,0],[48,.04,.10],false,'groove');
      for (let k=-20;k<=20;k+=10) {
        this._part('cube',m.ritual,[k,.008,0],[0,0,0],[.045,.02,48],false,'sigil');
        this._part('cube',m.ritual,[0,.009,k],[0,0,0],[48,.02,.045],false,'sigil');
      }

      // Enceinte extérieure.
      this._part('cube',m.wall,[0,3,-25.5],[0,0,0],[52,7,1.4],true,'outer-wall');
      this._part('cube',m.wall,[0,3,25.5],[0,0,0],[52,7,1.4],true,'outer-wall');
      this._part('cube',m.wall,[-25.5,3,0],[0,0,0],[1.4,7,52],true,'outer-wall');
      this._part('cube',m.wall,[25.5,3,0],[0,0,0],[1.4,7,52],true,'outer-wall');
      for (let p=-20;p<=20;p+=8) {
        this._part('cube',m.wallDark,[p,3.6,-24.6],[0,0,0],[1.2,8.5,2.2],true,'buttress');
        this._part('cube',m.wallDark,[p,3.6,24.6],[0,0,0],[1.2,8.5,2.2],true,'buttress');
        this._part('cube',m.wallDark,[-24.6,3.6,p],[0,0,0],[2.2,8.5,1.2],true,'buttress');
        this._part('cube',m.wallDark,[24.6,3.6,p],[0,0,0],[2.2,8.5,1.2],true,'buttress');
      }

      // Autel et portail central.
      this._part('cylinder12',m.wallDark,[0,.3,-7],[0,0,0],[10,.6,10],true,'dais');
      this._part('cylinder12',m.rust,[0,.66,-7],[0,0,0],[7.7,.16,7.7],false,'dais-ring');
      for (let i=0;i<12;i++) {
        const angle=i/12*Math.PI*2, radius=4.25;
        this._part('cube',i%3===0?m.ritual:m.rust,[Math.cos(angle)*radius,.77,-7+Math.sin(angle)*radius],[0,-angle,0],[.18,.08,1.1],false,'rune');
      }
      this._part('cube',m.wallDark,[-4.9,3.2,-7],[0,0,0],[1.25,6.5,2.1],true,'gate-pillar');
      this._part('cube',m.wallDark,[4.9,3.2,-7],[0,0,0],[1.25,6.5,2.1],true,'gate-pillar');
      this._part('prism',m.bone,[-4.9,7,-7],[0,0,Math.PI],[1.9,2.2,2.4],false,'gate-spike');
      this._part('prism',m.bone,[4.9,7,-7],[0,0,Math.PI],[1.9,2.2,2.4],false,'gate-spike');
      this.gateRingA = this._dynamic('torus',m.rust,[0,3.8,-7],[Math.PI/2,0,0],[10.2,10.2,10.2],(part,time)=>{part.transform.rotation.z=time*.10;});
      this.gateRingB = this._dynamic('torusLow',m.ritual,[0,3.8,-6.92],[Math.PI/2,0,0],[7.9,7.9,7.9],(part,time)=>{part.transform.rotation.z=-time*.18;});
      this.gateRingC = this._dynamic('torusLow',m.ritualBright,[0,3.8,-6.84],[Math.PI/2,0,0],[5.8,5.8,5.8],(part,time)=>{part.transform.rotation.z=time*.27;});
      this.portalDisc = this._dynamic('cylinder12',m.portal,[0,3.8,-6.78],[Math.PI/2,0,0],[7.8,.035,7.8],(part,time)=>{
        part.transform.rotation.y=time*.2;
        const pulse=1+Math.sin(time*1.3)*.025+this.gatePulse*.08;
        part.transform.scale.set(7.8*pulse,.035,7.8*pulse);
      });

      // Pylônes rituels et couvertures.
      const pillarPositions = [[-13,-13],[13,-13],[-13,13],[13,13],[-17,0],[17,0],[0,16]];
      for (let index=0; index<pillarPositions.length; index++) {
        const [x,z]=pillarPositions[index];
        this._part('cylinder8',m.wallDark,[x,2,z],[0,index*.3,0],[2.2,4,2.2],true,'pillar');
        this._part('torusLow',index%2?m.ritual:m.rust,[x,3.4,z],[0,0,0],[2.6,2.6,2.6],false,'pillar-ring');
        for (let s=0;s<4;s++) {
          const a=s*Math.PI/2+.4;
          this._part('cone6',m.bone,[x+Math.cos(a)*1.15,4.3,z+Math.sin(a)*1.15],[Math.PI,0,-a],[.38,1.45,.38],false,'spike');
        }
      }
      const cover = [
        [-8,1,7,4,2,1.4],[8,1,7,4,2,1.4],[-8,1,-17,4,2,1.4],[8,1,-17,4,2,1.4],
        [-18,1,-8,1.4,2,4],[18,1,-8,1.4,2,4],[-18,1,9,1.4,2,4],[18,1,9,1.4,2,4],
        [-5,.8,17,3,1.6,2.1],[5,.8,17,3,1.6,2.1]
      ];
      cover.forEach((c,index)=>this._part('cube',index%3===0?m.fleshDark:m.rust,[c[0],c[1],c[2]],[0,index*.31,0],[c[3],c[4],c[5]],true,'cover'));

      // Cages et tables de dissection.
      for (const side of [-1,1]) {
        const x=side*20;
        this._part('cube',m.rust,[x,.25,17],[0,0,0],[5,.5,5],true,'cage-base');
        for (let k=-2;k<=2;k++) {
          this._part('cylinder6',m.steel,[x+k,2.5,14.6],[0,0,0],[.12,5,.12],true,'cage-bar');
          this._part('cylinder6',m.steel,[x+k,2.5,19.4],[0,0,0],[.12,5,.12],true,'cage-bar');
          this._part('cylinder6',m.steel,[x-2.4,2.5,17+k],[0,0,0],[.12,5,.12],true,'cage-bar');
          this._part('cylinder6',m.steel,[x+2.4,2.5,17+k],[0,0,0],[.12,5,.12],true,'cage-bar');
        }
        this._part('cube',m.rust,[x,1.1,-18],[0,0,0],[5.2,.5,2.1],true,'table');
        this._part('cube',m.flesh,[x,1.45,-18],[0,0,0],[4.3,.28,1.35],false,'body');
      }

      // Chaînes suspendues et crochets.
      const chainAnchors=[[-21,-16],[-16,-21],[-9,-21],[0,-21],[9,-21],[16,-21],[21,-16],[-21,-4],[21,-4],[-21,7],[21,7],[-12,21],[0,21],[12,21]];
      chainAnchors.forEach(([x,z],index)=>{
        const endY=randRange(1.8,4.5), sway=randRange(-.6,.6);
        const segments=5;
        let last=new Vec3(x,10,z);
        for(let s=1;s<=segments;s++){
          const t=s/segments;
          const next=new Vec3(x+Math.sin(t*Math.PI)*sway,10+(endY-10)*t,z+Math.cos(t*Math.PI)*sway*.35);
          this._chain(last,next,.035,m.steel);
          last=next;
        }
        this._part('cone8',m.rust,[last.x,last.y-.55,last.z],[0,0,index%2?-.35:.35],[.42,1.1,.42],false,'hook');
      });

      // Greffes organiques murales.
      const growths=[[-23.9,1.8,-13],[23.9,2.6,-17],[-23.9,3.2,5],[23.9,1.7,12],[-13,2,-23.9],[13,3,-23.9],[-8,2.5,23.9],[9,1.8,23.9]];
      growths.forEach((g,index)=>{
        this._part('sphere8',m.flesh,[g[0],g[1],g[2]],[0,index*.4,0],[1.5+Math.random(),2.5+Math.random()*1.5,1.2+Math.random()],false,'growth');
        for(let s=0;s<4;s++) this._part('cone6',m.bone,[g[0]+randRange(-.8,.8),g[1]+randRange(-.6,.9),g[2]+randRange(-.8,.8)],[randRange(-1,1),randRange(-1,1),randRange(-1,1)],[.18,randRange(.6,1.4),.18],false,'bone-spike');
      });

      this._buildStations();
      this._buildSpawns();
    }

    _buildStations() {
      const defs = [
        { id:'shock', type:'shock', position:new Vec3(0,0,2.2), material:this.materials.cyan, cost:D.STATIONS.shock.cost },
        { id:'ammo', type:'ammo', position:new Vec3(-9,0,2), material:this.materials.amber, cost:D.STATIONS.ammo.cost },
        { id:'med', type:'med', position:new Vec3(9,0,2), material:this.materials.ritual, cost:D.STATIONS.med.cost },
        { id:'armory-smg', type:'armory', weapon:'smg', position:new Vec3(-9,0,-11.5), material:this.materials.portal, cost:D.WEAPONS.smg.price, unlockWave:D.WEAPONS.smg.unlockWave },
        { id:'armory-nailgun', type:'armory', weapon:'nailgun', position:new Vec3(9,0,-11.5), material:this.materials.cyan, cost:D.WEAPONS.nailgun.price, unlockWave:D.WEAPONS.nailgun.unlockWave },
        { id:'armory-chainlance', type:'armory', weapon:'chainlance', position:new Vec3(-14.5,0,-4), material:this.materials.portal, cost:D.WEAPONS.chainlance.price, unlockWave:D.WEAPONS.chainlance.unlockWave },
        { id:'armory-exorcist', type:'armory', weapon:'exorcist', position:new Vec3(14.5,0,-4), material:this.materials.cyan, cost:D.WEAPONS.exorcist.price, unlockWave:D.WEAPONS.exorcist.unlockWave }
      ];
      defs.forEach((station,index)=>{
        station.cooldown=0;
        station.active=true;
        this._mountStation(station,index);
        this._part('cylinder8',this.materials.wallDark,[station.position.x,.25,station.position.z],[0,0,0],[2.1,.5,2.1],true,'station');
      });
    }

    _buildSpawns() {
      const points = [
        [-22,-21],[-14,-22],[-5,-22],[5,-22],[14,-22],[22,-21],
        [-22,-12],[-22,-3],[-22,7],[-22,15],[-21,22],
        [22,-12],[22,-3],[22,7],[22,15],[21,22],
        [-14,22],[-5,22],[5,22],[14,22]
      ];
      points.forEach(([x,z],index)=>this.spawnPoints.push({ position:new Vec3(x,0,z), index, cooldown:0 }));
    }

    floorHeight(x,z) {
      return this.sector?.floorHeight?.(x,z) ?? 0;
    }

    openShortcut() {
      if(this.currentSectorId !== 'chapel' || this.shortcutOpen) return false;
      this.shortcutOpen=true;
      for(const door of this.dynamicParts) {
        if(door.tag==='shortcut') {
          door.update(door);
          door.transform.updateMatrix();
        }
      }
      return true;
    }

    getStartPosition() {
      const source=this.sector?.startPosition || [0,0,0];
      return new Vec3(source[0],source[1] || 0,source[2]);
    }

    setObjectiveZone(config = null) {
      if(!config){
        this.objectiveZone=null;
        return null;
      }
      const type=config.type==='extraction'?'extraction':'hold';
      const source=config.position || this.sector?.objectiveAnchors?.[type] || this.sector?.startPosition || [0,0,0];
      const position=source instanceof Vec3
        ? source.clone()
        : Array.isArray(source)
          ? new Vec3(source[0],source[1] || 0,source[2])
          : new Vec3(source.x || 0,source.y || 0,source.z || 0);
      const accent=['ritual','amber','cyan'].includes(config.accent)
        ? config.accent
        : this.sector?.objectiveAccent || (type==='extraction'?'cyan':'ritual');
      this.objectiveZone={
        ...config,
        type,
        position,
        accent,
        radius:clamp(Number(config.radius) || (type==='extraction'?4.5:5),1.5,12)
      };
      return this.objectiveZone;
    }

    _positionClear(position,radius) {
      if(position.x<this.bounds.minX+radius || position.x>this.bounds.maxX-radius ||
        position.z<this.bounds.minZ+radius || position.z>this.bounds.maxZ-radius) return false;
      for(const collider of this.colliders){
        if(collider.tag==='dais' || (collider.tag==='shortcut' && this.shortcutOpen)) continue;
        const closestX=clamp(position.x,collider.min.x,collider.max.x);
        const closestZ=clamp(position.z,collider.min.z,collider.max.z);
        const dx=position.x-closestX,dz=position.z-closestZ;
        if(dx*dx+dz*dz<radius*radius) return false;
      }
      return true;
    }

    // Un jalon de marche vers une cible masquée. La grille ne vit que dans
    // l'arène courante et suit l'ouverture des portes de la Chapelle.
    pursuitStep(from,to,radius) {
      let grid=this.pursuitGrid;
      if (!grid || grid.sector!==this.sector || grid.open!==this.shortcutOpen || grid.radius!==radius) {
        const {minX,maxX,minZ,maxZ}=this.bounds;
        const x0=Math.floor(minX), z0=Math.floor(minZ);
        const width=Math.ceil(maxX)-x0+1, size=width*(Math.ceil(maxZ)-z0+1);
        const free=new Uint8Array(size), margin=radius+.16;
        // Remplir uniquement les lignes et empreintes concernées. Les bords
        // à zéro empêchent les voisins de passer d’une rangée à la suivante.
        const left=Math.ceil(minX+margin)-x0,right=Math.floor(maxX-margin)-x0+1;
        for(let z=Math.ceil(minZ+margin);z<=maxZ-margin;z++){
          const row=(z-z0)*width;
          free.fill(1,row+left,row+right);
        }
        for(const {min,max,tag} of this.colliders){
          if(tag==='dais'||(tag==='shortcut'&&this.shortcutOpen))continue;
          const begin=Math.max(left,Math.ceil(min.x-margin)-x0);
          const end=Math.min(right,Math.floor(max.x+margin)-x0+1);
          if(begin>=end)continue;
          for(let z=Math.ceil(Math.max(minZ,min.z-margin));z<=Math.min(maxZ,max.z+margin);z++){
            const row=(z-z0)*width;
            free.fill(0,row+begin,row+end);
          }
        }
        grid=this.pursuitGrid={sector:this.sector,open:this.shortcutOpen,radius,x0,z0,width,free,
          queue:new Int32Array(size),parent:new Int32Array(size)};
      }
      const {x0,z0,width,free,queue,parent}=grid;
      const point=i=>{
        const x=x0+i%width,z=z0+Math.floor(i/width);
        return new Vec3(x,this.floorHeight(x,z),z);
      };
      // Le rayon du joueur compte aussi aux angles. Un simple rayon depuis
      // les yeux autoriserait des diagonales traversant les caisses.
      const walkable=p=>{
        const steps=Math.ceil(from.distanceToXZ(p)*5);
        for(let n=1;n<steps;n++){
          const t=n/steps;
          if(!this._positionClear({x:from.x+(p.x-from.x)*t,z:from.z+(p.z-from.z)*t},radius))return false;
        }
        return true;
      };
      parent.fill(-1);
      let head=0,tail=0;
      const nearest=Math.round(from.x)-x0+(Math.round(from.z)-z0)*width;
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
        const i=nearest+dx+dz*width;
        if(!free[i]||!walkable(point(i))) continue;
        queue[tail++]=i;parent[i]=i;
      }
      const offsets=[-width,1,width,-1];
      while(head<tail){
        const i=queue[head++];
        const dx=x0+i%width-to.x,dz=z0+Math.floor(i/width)-to.z;
        if(dx*dx+dz*dz<=2.25){
          for(let j=i;;j=parent[j]){
            const p=point(j);
            const distance=from.distanceToXZ(p);
            if(distance>.15 && distance<=9 && walkable(p))return p;
            if(j===parent[j])return null;
          }
        }
        for(const offset of offsets){
          const next=i+offset;
          if(!free[next] || parent[next]!==-1)continue;
          queue[tail++]=next;parent[next]=i;
        }
      }
      return null;
    }

    findSafePosition(preferred = null,radius = .42) {
      const source=preferred || this.sector?.startPosition || [0,0,0];
      const origin=source instanceof Vec3
        ? source.clone()
        : Array.isArray(source)
          ? new Vec3(source[0],source[1] || 0,source[2])
          : new Vec3(source.x || 0,source.y || 0,source.z || 0);
      origin.y=Math.max(origin.y,this.floorHeight(origin.x,origin.z));
      if(this._positionClear(origin,radius)) return origin;
      for(let distance=1.5;distance<=16;distance+=1.5){
        for(let step=0;step<16;step++){
          const angle=step/16*Math.PI*2;
          const candidate=new Vec3(origin.x+Math.cos(angle)*distance,origin.y,origin.z+Math.sin(angle)*distance);
          if(this.sector?.floorHeight) candidate.y=this.floorHeight(candidate.x,candidate.z);
          if(this._positionClear(candidate,radius)) return candidate;
        }
      }
      const fallback=this.getStartPosition();
      this.resolvePosition(fallback,radius);
      return fallback;
    }

    repositionSafely(target,preferred = null,radius = .42) {
      const position=target?.position || target;
      if(!position) return null;
      const safe=this.findSafePosition(preferred || position,radius);
      if(typeof position.set==='function') position.set(safe.x,safe.y,safe.z);
      else { position.x=safe.x; position.y=safe.y; position.z=safe.z; }
      return safe;
    }

    reset() {
      this.shortcutOpen=false;
      this.hazards.length=0;
      this.decals.length=0;
      this.setObjectiveZone(null);
      this.stations.forEach(station=>{ station.cooldown=0; station.active=true; });
      this.gatePulse=0;
    }

    update(dt,time) {
      this.gatePulse=Math.max(0,this.gatePulse-dt*1.8);
      for(const part of this.dynamicParts){
        if(part.update) part.update(part,time,dt,this);
        if(part.transform) part.transform.updateMatrix();
      }
      for(const station of this.stations){
        station.cooldown=Math.max(0,station.cooldown-dt);
        if (!this.game.settings?.reducedMotion) {
          station.transform.rotation.y+=dt*(station.type === 'armory' ? .55 : .28);
          station.transform.position.y=station.position.y+.91+Math.sin(time*1.8+station.position.x)*.05;
          station.ringTransform.rotation.y-=dt*.7;
          station.ringTransform.position.y=station.position.y+1.22+Math.sin(time*2.2+station.position.z)*.04;
          const s=1.75+Math.sin(time*2.4+station.position.x)*.08;
          station.ringTransform.scale.set(s,.56,s);
        }
        station.transform.updateMatrix();
        station.ringTransform.updateMatrix();
      }
      this._updateHazards(dt,time);
      for(const spawn of this.spawnPoints) spawn.cooldown=Math.max(0,spawn.cooldown-dt);
    }

    draw(time) {
      const r=this.renderer;
      for(const part of this.staticDraws) r.draw(part.mesh,part.matrix,part.material);
      for(const part of this.dynamicParts) r.draw(part.mesh,part.matrix||part.transform.matrix,part.material);
      for(const station of this.stations){
        const arm=station.type==='armory';
        const unavailable=station.cooldown>0||arm&&(this.game.wave<station.unlockWave||this.game.player?.unlockedWeapons?.has(station.weapon));
        const far=r.camera&&station.position.distanceToXZ(r.camera.position)>(r.effectiveScale<.8?5:9);
        const material=unavailable?this.materials.wallDark:station.signal;
        const id=arm?'seal':station.type==='med'?'health':station.type;
        const prop=NT.Armory?.prop(r,id), ring=NT.Armory?.prop(r,'stationRing');
        const gun=arm&&!far&&!unavailable&&NT.Armory?.hologram(r,this.game.weapons?.visuals[station.weapon]);
        const off=unavailable?(this.stationOff??=this.materials.wallDark.clone({pattern:0})):null;
        r.draw(gun||(far?prop?.mid:prop)||this.meshes.cube,station.transform.matrix,
          off||(gun?station.exhibit:this.materials.steel));
        r.draw((far?ring?.mid:ring)||this.meshes.torusLow,station.ringTransform.matrix,material);
      }
      if(this.game.settings?.gore)for(const decal of this.decals) r.draw(this.meshes.plane,decal.matrix,decal.material);
      this._drawObjectiveZone(time);
      this._drawStoryObjects(time);
      this._drawHazards(time);
    }

    _drawStoryObjects(time) {
      if (this.game.modeId !== 'story') return;
      for (const archive of this.game.storyArchives || []) this._drawStoryArtifact(archive.position,archive.collected,false,time);
      const objective = this.game.waveObjective;
      if (objective?.type === 'transport' && !objective.carrying) {
        this._drawStoryArtifact(objective.phase === 'cleanup' ? objective.deliveryPosition : objective.pickupPosition,objective.phase === 'cleanup',true,time);
      }
    }

    _drawStoryArtifact(position,collected,witness,time) {
      if (!position) return;
      // Trois pièces originales, un transform réutilisé, aucune émission
      // d’effets par image. Une archive lue garde un repère physique assombri.
      const transform = this.storyArtifactTransform, renderer = this.renderer;
      const material = collected ? this.materials.storyCollected : witness ? this.materials.storyWitness : this.materials.storyArchive;
      const angle = this.game.settings?.reducedMotion ? 0 : time*.18;
      transform.position.set(position.x,position.y+.12,position.z);
      transform.rotation.set(0,0,0); transform.scale.set(.85,.24,.85); transform.updateMatrix();
      const foot=NT.Armory?.prop(renderer,'pedestal'), item=NT.Armory?.prop(renderer,witness?'witness':'archive');
      const far=renderer.camera&&position.distanceToXZ(renderer.camera.position)>9;
      renderer.draw((far?foot?.mid:foot)||this.meshes.cube,transform.matrix,this.materials.steel);
      transform.position.y = position.y+.88;
      transform.rotation.set(0,angle,0);
      transform.scale.set(witness?.81:.72,witness?.95:.72,witness?.81:.72);
      transform.updateMatrix();
      renderer.draw((far?item?.mid:item)||this.meshes.cube,transform.matrix,material);
      transform.position.y = position.y+1.54;
      transform.scale.set(.18,.18,.18); transform.updateMatrix();
      const seal=NT.Armory?.prop(renderer,'seal');
      renderer.draw(seal?.mid||this.meshes.sphere8,transform.matrix,material);
    }

    addBloodDecal(position,size=1,color=0x4c080d) {
      if(!this.game.settings.gore) return;
      const transform=new Transform(new Vec3(position.x,this.floorHeight(position.x,position.z)+.012,position.z),new Vec3(0,Math.random()*Math.PI*2,0),new Vec3(size*randRange(.7,1.25),1,size*randRange(.55,1.15)));
      transform.updateMatrix();
      const material=this.materials.blood.clone({color:colorHex(color),alpha:randRange(.32,.6)});
      // Conserver l'empreinte dans le plan du sol, y compris sur la pente.
      if(this.sector?.floorHeight){
        const x=position.x,z=position.z,m=transform.matrix;
        const gx=(this.floorHeight(x+.05,z)-this.floorHeight(x-.05,z))*10;
        const gz=(this.floorHeight(x,z+.05)-this.floorHeight(x,z-.05))*10;
        m[1]=gx*m[0]+gz*m[2];m[9]=gx*m[8]+gz*m[10];
      }
      this.decals.push({matrix:transform.matrix,material});
      if(this.decals.length>55) this.decals.shift();
    }

    triggerGatePulse(amount=1){ this.gatePulse=Math.max(this.gatePulse,amount); }

    resolvePosition(position,radius=.42) {
      const oldX=position.x, oldZ=position.z;
      position.x=clamp(position.x,this.bounds.minX+radius,this.bounds.maxX-radius);
      position.z=clamp(position.z,this.bounds.minZ+radius,this.bounds.maxZ-radius);
      for(const collider of this.colliders){
        if(collider.tag==='dais' || (collider.tag==='shortcut' && this.shortcutOpen)) continue;
        resolveCircleAabb(position,radius,collider.min,collider.max);
      }
      return oldX!==position.x || oldZ!==position.z;
    }

    raycastWorld(origin,direction,maxDistance=100,includeFloor=true) {
      let nearest=Infinity, collider=null;
      for(const item of this.colliders){
        if(item.tag==='shortcut' && this.shortcutOpen) continue;
        const distance=rayAabb(origin,direction,item.min,item.max);
        if(distance<nearest && distance<=maxDistance){nearest=distance;collider=item;}
      }
      if(includeFloor && this.sector?.floorRay) {
        const distance=this.sector.floorRay(origin,direction);
        if(distance<nearest && distance<=maxDistance) return {distance,collider:{tag:'floor'},hit:true};
      }
      return { distance:nearest, collider, hit:nearest!==Infinity };
    }

    lineBlocked(a,b) {
      const direction=new Vec3(b.x-a.x,b.y-a.y,b.z-a.z);
      const distance=direction.length();
      if(distance<.001) return false;
      direction.scale(1/distance);
      return this.raycastWorld(a,direction,distance-.2).hit;
    }

    getSpawnPoint(playerPosition,minDistance=12) {
      const candidates=this.spawnPoints.filter(spawn=>spawn.cooldown<=0 && spawn.position.distanceToXZ(playerPosition)>=minDistance);
      const pool=candidates.length?candidates:this.spawnPoints;
      let best=pick(pool);
      // Favoriser les points hors du regard direct du joueur.
      if(this.game.camera){
        const hidden=pool.filter(spawn=>{
          const to=new Vec3(spawn.position.x-playerPosition.x,0,spawn.position.z-playerPosition.z).normalizeXZ();
          return to.dot(this.game.camera.forward)<.15 || this.lineBlocked(new Vec3(playerPosition.x,playerPosition.y+1.5,playerPosition.z),new Vec3(spawn.position.x,spawn.position.y+1.2,spawn.position.z));
        });
        if(hidden.length) best=pick(hidden);
      }
      best.cooldown=2.5;
      return best.position.clone();
    }

    nearestStation(position,maxDistance=2.5) {
      let best=null, distance=maxDistance;
      for(const station of this.stations){
        if(station.type==='armory' && this.game.wave<station.unlockWave) continue;
        const d=station.position.distanceToXZ(position);
        if(d<distance){distance=d;best=station;}
      }
      return best;
    }

    _stationHasBenefit(station) {
      const game=this.game,player=game.player;
      if(station.type==='ammo'){
        return [...player.unlockedWeapons].some(id=>{
          const state=game.weapons.states[id];
          const capacity=Math.round(D.WEAPONS[id].reserve*game.weapons.metaReserveMul);
          return !state || state.reserve<capacity;
        });
      }
      if(station.type==='med')return (game.currentModifier?.healingRate??1)>0 && (player.health<player.maxHealth || player.corruption>0);
      return true;
    }

    activateStation(station) {
      const game=this.game, player=game.player;
      if(!station || station.cooldown>0) return false;
      if(station.type==='armory' && (player.unlockedWeapons.has(station.weapon) ||
        (game.loadout && (!game.loadout.includes(station.weapon) || game.wave < station.unlockWave)))) return false;
      if(!this._stationHasBenefit(station)){
        game.ui.toast(this.stationPrompt(station).title,'Aucune essence dépensée.');
        game.audio.ui('error');
        return false;
      }
      if(player.essence<station.cost){ game.ui.toast('RESSOURCES INSUFFISANTES',`${station.cost} essence requise`,'error'); game.audio.ui('error'); return false; }
      player.essence-=station.cost;
      if(station.type==='shock'){
        station.cooldown=D.STATIONS.shock.cooldown;
        game.activateShockGrid(station.position);
      }else if(station.type==='ammo'){
        station.cooldown=D.STATIONS.ammo.cooldown;
        game.weapons.refillReserves(.55);
        game.ui.toast('RÉSERVES RÉAPPROVISIONNÉES','Munitions restaurées');
        game.audio.pickup();
      }else if(station.type==='med'){
        station.cooldown=D.STATIONS.med.cooldown;
        const rate=game.currentModifier?.healingRate??1;
        player.heal(55*rate);
        player.corruption=Math.max(0,player.corruption-.28*rate);
        game.ui.toast('PURIFICATION TERMINÉE','Santé et stabilité restaurées');
        game.audio.pickup();
      }else if(station.type==='armory'){
        player.unlockedWeapons.add(station.weapon);
        game.weapons.ensureWeapon(station.weapon);
        game.weapons.switchTo(station.weapon,true);
        game.ui.toast('ARME DÉVERROUILLÉE',D.WEAPONS[station.weapon].name);
        game.audio.wave();
      }
      game.stats.essenceSpent+=station.cost;
      return true;
    }

    stationPrompt(station) {
      if(!station) return null;
      if(station.type==='armory' && this.game.player.unlockedWeapons.has(station.weapon)) return { title:'ARME DÉJÀ ACQUISE', cost:'' };
      if(station.cooldown>0) return { title:'SYSTÈME EN RECHARGE', cost:`${station.cooldown.toFixed(1)} s` };
      if(!this._stationHasBenefit(station))return { title:station.type==='ammo'?'RÉSERVES DÉJÀ PLEINES':'ÉTAT VITAL STABLE', cost:'' };
      if(station.type==='armory') return { title:`DÉVERROUILLER ${D.WEAPONS[station.weapon].name}`, cost:`◆ ${station.cost}` };
      const def=D.STATIONS[station.type];
      return { title:def.name, cost:`◆ ${station.cost}` };
    }

    _drawObjectiveZone(time) {
      const zone=this.objectiveZone;
      if(!zone) return;
      const r=this.renderer;
      const material={
        ritual:this.materials.objectiveRitual,
        amber:this.materials.objectiveAmber,
        cyan:this.materials.objectiveCyan
      }[zone.accent] || this.materials.objectiveRitual;
      const pulse=1+Math.sin(time*3.6)*.055;
      const ground=new Transform(
        new Vec3(zone.position.x,zone.position.y+.026,zone.position.z),
        new Vec3(0,time*(zone.type==='extraction'?.22:-.16),0),
        new Vec3(zone.radius*2*pulse,1,zone.radius*2*pulse)
      );
      ground.updateMatrix();
      r.draw(this.meshes.plane,ground.matrix,material);

      const outer=new Transform(
        new Vec3(zone.position.x,zone.position.y+.075,zone.position.z),
        new Vec3(0,time*(zone.type==='extraction'?.7:.35),0),
        new Vec3(zone.radius*2.05,zone.radius*2.05,zone.radius*2.05)
      );
      outer.updateMatrix();
      r.draw(this.meshes.torusLow,outer.matrix,material);

      if(zone.type==='hold'){
        for(let index=0;index<4;index++){
          const angle=time*.16+index*Math.PI/2;
          const marker=new Transform(
            new Vec3(zone.position.x+Math.cos(angle)*zone.radius*.84,zone.position.y+.8,zone.position.z+Math.sin(angle)*zone.radius*.84),
            new Vec3(0,-angle,0),
            new Vec3(.16,1.6+Math.sin(time*2+index)*.18,.16)
          );
          marker.updateMatrix();
          r.draw(this.meshes.cylinder6,marker.matrix,material);
        }
      }else{
        const beam=new Transform(
          new Vec3(zone.position.x,zone.position.y+2.1,zone.position.z),
          new Vec3(0,time*.24,0),
          new Vec3(zone.radius*.72,4.2,zone.radius*.72)
        );
        beam.updateMatrix();
        r.draw(this.meshes.cylinder12,beam.matrix,material);
        const crown=new Transform(
          new Vec3(zone.position.x,zone.position.y+4.25,zone.position.z),
          new Vec3(0,-time*.9,0),
          new Vec3(zone.radius*1.25,zone.radius*1.25,zone.radius*1.25)
        );
        crown.updateMatrix();
        r.draw(this.meshes.torusLow,crown.matrix,material);
      }
    }

    scheduleChainStrike(position) {
      const ground=position.clone();
      ground.y=this.floorHeight(ground.x,ground.z);
      this.hazards.push({ type:'chain', position:ground, timer:1.65, duration:2.2, impacted:false, radius:2.55, phase:Math.random()*Math.PI*2 });
    }

    _updateHazards(dt,time) {
      for(let i=this.hazards.length-1;i>=0;i--){
        const h=this.hazards[i];
        h.timer-=dt; h.duration-=dt;
        if(!h.impacted && h.timer<=0){
          h.impacted=true;
          this.game.onChainImpact(h.position,h.radius);
        }
        if(h.duration<=0) this.hazards.splice(i,1);
      }
    }

    _drawHazards(time) {
      const r=this.renderer;
      for(const h of this.hazards){
        const pulse=1+Math.sin(time*8+h.phase)*.11;
        const marker=new Transform(new Vec3(h.position.x,h.position.y+.025,h.position.z),new Vec3(0,time*.25,0),new Vec3(h.radius*2*pulse,1,h.radius*2*pulse));
        marker.updateMatrix();
        r.draw(this.meshes.plane,marker.matrix,h.impacted?this.materials.wallDark:this.materials.hazard);
        if(h.impacted){
          const start=new Vec3(h.position.x,11,h.position.z), end=new Vec3(h.position.x,h.position.y+.15,h.position.z);
          const chain=modelMatrixBetween(mat4(),start,end,.10);
          r.draw(this.meshes.cylinder6,chain,this.materials.ritualBright);
        }else{
          const indicator=new Transform(new Vec3(h.position.x,6.5,h.position.z),new Vec3(time*1.4,time*.9,0),new Vec3(.75,.75,.75));
          indicator.updateMatrix();
          r.draw(this.meshes.torusLow,indicator.matrix,this.materials.hazard);
        }
      }
    }
  }

  NT.Arena = Arena;
})();
