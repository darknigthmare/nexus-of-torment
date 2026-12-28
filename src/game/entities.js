(function () {
  'use strict';

  const NT = window.NT = window.NT || {};
  const M = NT.Math;
  const E = NT.Engine;
  const D = NT.Data;
  const {
    Vec3, clamp, lerp, damp, deltaAngle, randRange, chance, pick, mat4, mat4Multiply,
    mat4FromTransform, raySphere, colorHex
  } = M;
  const { Transform, Material, modelMatrixBetween } = E;

  class Player {
    constructor(game) {
      this.game = game;
      this.camera = game.camera;
      this.position = new Vec3(0, 0, 10);
      this.velocity = new Vec3();
      this.radius = .42;
      this.eyeHeight = 1.72;
      this.grounded = true;
      this.dead = false;
      this.classId = 'bulwark';
      this.classData = D.CLASSES.bulwark;
      this.maxHealth = 100;
      this.health = 100;
      this.maxArmor = 50;
      this.armor = 50;
      this.corruption = 0;
      this.essence = 0;
      this.maxGrenades = 2;
      this.grenades = 2;
      this.unlockedWeapons = new Set(['rifle',this.game.loadout?.[1] || 'shotgun']);
      this.abilityCooldown = 0;
      this.abilityActive = 0;
      this.invulnerable = 0;
      this.slowTimer = 0;
      this.slowAmount = 0;
      this.hookTimer = 0;
      this.hookSource = new Vec3();
      this.hitVelocity = new Vec3();
      this.bobTime = 0;
      this.bobAmount = 0;
      this.landKick = 0;
      this.recoilPitch = 0;
      this.recoilYaw = 0;
      this.cameraShake = 0;
      this.cameraShakeTime = 0;
      this.lastDamageTime = -99;
      this.lastRiteUsedWave = -1;
      this.killsSinceDamage = 0;
      this.modifiers = this._baseModifiers();
      this.upgradeStacks = {};
    }

    _baseModifiers() {
      return {
        damageMul:1, magazineMul:1, fireRateMul:1, reloadMul:1, spreadMul:1, recoilMul:1,
        speedMul:1, essenceMul:1, lifesteal:0, chainChance:0, chainDamage:.38,
        ruptureChance:0, ruptureDamage:62, headMul:1, corruptionResist:0,
        abilityRate:1, armorOnElite:0, penetration:0, lastRite:false, lowHealthDamage:0
      };
    }

    reset(classId, metaLevels = {}) {
      this.classId = classId;
      this.classData = D.CLASSES[classId] || D.CLASSES.bulwark;
      const vital = metaLevels.vitalSeal || 0;
      const reinforced = metaLevels.reinforced || 0;
      const scavenger = metaLevels.scavenger || 0;
      const ward = metaLevels.ward || 0;
      const ordinance = metaLevels.ordinance || 0;
      this.maxHealth = Math.round(this.classData.health * (1 + vital * .05));
      this.health = this.maxHealth;
      this.maxArmor = this.classData.armor + reinforced * 8;
      this.armor = this.maxArmor;
      this.corruption = 0;
      this.essence = scavenger * 35;
      this.maxGrenades = 2;
      this.grenades = 2;
      this.unlockedWeapons = new Set(['rifle',this.game.loadout?.[1] || 'shotgun']);
      this.position.set(0,0,10);
      this.velocity.set(0,0,0);
      this.hitVelocity.set(0,0,0);
      this.grounded = true;
      this.dead = false;
      this.abilityCooldown = 0;
      this.abilityActive = 0;
      this.invulnerable = 0;
      this.slowTimer = 0;
      this.hookTimer = 0;
      this.slowAmount = 0;
      this.camera.yaw = Math.PI;
      this.camera.pitch = 0;
      this.camera.position.set(0,this.eyeHeight,10);
      this.camera.shake.set(0,0,0);
      this.recoilPitch = 0;
      this.recoilYaw = 0;
      this.cameraShake = 0;
      this.lastRiteUsedWave = -1;
      this.modifiers = this._baseModifiers();
      this.modifiers.damageMul *= 1 + ordinance * .03;
      this.modifiers.corruptionResist += ward * .04;
      this.upgradeStacks = {};
    }

    update(dt) {
      if (this.dead) return;
      const game = this.game, input = game.input, settings = game.settings;
      this.invulnerable = Math.max(0, this.invulnerable - dt);
      this.slowTimer = Math.max(0, this.slowTimer - dt);
      if (this.slowTimer <= 0) this.slowAmount = 0;
      this.hookTimer = Math.max(0, this.hookTimer - dt);
      this.abilityActive = Math.max(0, this.abilityActive - dt);
      const abilityRate = this.modifiers.abilityRate * (game.currentModifier?.abilityRate ?? 1);
      this.abilityCooldown = Math.max(0, this.abilityCooldown - dt * abilityRate);

      const sensitivity = settings.sensitivity * .00185;
      const invert = settings.invertY ? -1 : 1;
      this.camera.yaw += input.mouseDX * sensitivity;
      this.camera.pitch -= input.mouseDY * sensitivity * invert;
      this.camera.pitch = clamp(this.camera.pitch, -1.43, 1.43);

      const forwardInput = (input.keyAny('KeyW','KeyZ','ArrowUp') ? 1 : 0) - (input.keyAny('KeyS','ArrowDown') ? 1 : 0) || input.pad?.forward || 0;
      const rightInput = (input.keyAny('KeyD','ArrowRight') ? 1 : 0) - (input.keyAny('KeyA','KeyQ','ArrowLeft') ? 1 : 0) || input.pad?.right || 0;
      const moving = forwardInput !== 0 || rightInput !== 0;
      const sprinting = input.keyAny('ShiftLeft','ShiftRight') && forwardInput > 0 && this.slowTimer <= 0;
      const baseSpeed = this.classData.speed * this.modifiers.speedMul * (sprinting ? 1.48 : 1) * (game.storyMoveSpeedMultiplier?.() ?? 1);
      const slow = this.slowTimer > 0 ? (1 - this.slowAmount) : 1;
      const speed = baseSpeed * slow;

      const flatForward = _vA.set(Math.sin(this.camera.yaw),0,-Math.cos(this.camera.yaw));
      const flatRight = _vB.set(Math.cos(this.camera.yaw),0,Math.sin(this.camera.yaw));
      const desired = _vC.set(0,0,0).addScaled(flatForward,forwardInput).addScaled(flatRight,rightInput);
      if (desired.lengthSq() > 1) desired.normalizeXZ();
      desired.scale(speed);
      const acceleration = this.grounded ? 17 : 7;
      this.velocity.x = damp(this.velocity.x, desired.x, acceleration, dt);
      this.velocity.z = damp(this.velocity.z, desired.z, acceleration, dt);

      if (this.hookTimer > 0) {
        const pull = _vD.copy(this.hookSource).sub(this.position); pull.y = 0;
        if (pull.lengthSq() > .1) this.velocity.addScaled(pull.normalizeXZ(), 12 * dt);
      }
      this.velocity.addScaled(this.hitVelocity, dt);
      this.hitVelocity.scale(Math.exp(-8 * dt));

      if (input.consume('Space') && this.grounded) {
        this.velocity.y = 6.7;
        this.grounded = false;
        game.audio._tone?.({frequency:92,endFrequency:68,duration:.08,gain:.025,type:'sine'});
      }
      this.velocity.y -= 17.5 * dt;
      const wasGrounded = this.grounded;
      this.position.addScaled(this.velocity, dt);
      game.arena.resolvePosition(this.position, this.radius);
      const ground = game.arena.floorHeight?.(this.position.x,this.position.z) ?? 0;
      if (this.position.y <= ground || (wasGrounded && game.arena.sector?.floorHeight)) {
        if (!wasGrounded && this.velocity.y < -5) { this.landKick = Math.min(.12, -this.velocity.y * .008); this.shake(.08,.16); }
        this.position.y = ground; this.velocity.y = 0; this.grounded = true;
      } else this.grounded = false;

      const horizontalSpeed = Math.hypot(this.velocity.x,this.velocity.z);
      if (this.grounded && moving) this.bobTime += dt * (sprinting ? 12.5 : 8.5) * clamp(horizontalSpeed / 4.5,.25,1.5);
      this.bobAmount = damp(this.bobAmount, this.grounded && moving && settings.headBob && !settings.reducedMotion ? (sprinting ? 1 : .68) : 0, 10, dt);
      this.landKick = damp(this.landKick,0,9,dt);
      this.recoilPitch = damp(this.recoilPitch,0,15,dt);
      this.recoilYaw = damp(this.recoilYaw,0,18,dt);
      this.cameraShakeTime = Math.max(0,this.cameraShakeTime-dt);
      this.cameraShake = damp(this.cameraShake,0,10,dt);
      const shakeScale = (settings.reducedFlashes ? .45 : 1)
        * clamp(Number(settings.shakeIntensity ?? 1), 0, 1)
        * (settings.reducedMotion ? .35 : 1);
      const randomShake = this.cameraShakeTime > 0 ? this.cameraShake * shakeScale : 0;
      const bobX = Math.sin(this.bobTime) * .035 * this.bobAmount;
      const bobY = Math.abs(Math.cos(this.bobTime)) * .048 * this.bobAmount;
      this.camera.position.set(this.position.x, this.position.y + this.eyeHeight + bobY - this.landKick, this.position.z);
      this.camera.shake.set(
        bobX + randRange(-randomShake,randomShake),
        randRange(-randomShake,randomShake),
        randRange(-randomShake*.4,randomShake*.4)
      );
      this.camera.pitch += this.recoilPitch * dt;
      this.camera.yaw += this.recoilYaw * dt;

      if (input.consume('KeyC')) this.useAbility();
      if (this.corruption > .72 && chance(dt * (this.corruption-.68)*.45)) game.spawnHallucination();
      if (!game.waveActive) this.corruption = Math.max(0,this.corruption-dt*.012);
    }

    useAbility() {
      if (this.abilityCooldown > 0 || this.dead || !this.game.waveActive) {
        this.game.audio.ui('error');
        return false;
      }
      this.game.audio.ability();
      if (this.classId === 'bulwark') {
        this.abilityActive = this.classData.abilityDuration;
        this.addArmor(28);
        this.game.ui.toast('ÉGIDE DÉPLOYÉE','Réduction massive des dégâts');
        this.game.spawnAbilityRing(this.position,0x4fd2dc,6);
      } else if (this.classId === 'executioner') {
        this.abilityActive = this.classData.abilityDuration;
        this.game.weapons.cancelReload();
        this.game.ui.toast('FRÉNÉSIE BALISTIQUE','Cadence, dégâts et rechargement amplifiés');
        this.game.spawnAbilityRing(this.position,0xe34b43,7);
      } else {
        this.abilityActive = this.classData.abilityDuration;
        const power = 155 + this.corruption * 220;
        this.game.applyRadialDamage(this.position,10,power,{source:'ability',stun:2.2,falloff:.48,ignoreCover:true});
        this.corruption = Math.max(0,this.corruption-.42);
        this.heal(18);
        this.game.spawnAbilityRing(this.position,0xc95891,10);
        this.game.ui.toast('NOVA D’EXORCISME',`${Math.round(power)} puissance rituelle`);
      }
      this.abilityCooldown = this.classData.abilityCooldown;
      return true;
    }

    damage(amount, sourcePosition = null, corruption = 0) {
      if (this.dead || this.invulnerable > 0) return 0;
      let damage = Math.max(0,amount);
      if (this.classId === 'bulwark' && this.health / this.maxHealth < .35) damage *= .82;
      if (this.classId === 'bulwark' && this.abilityActive > 0) damage *= .25;
      const original = damage;
      if (this.armor > 0) {
        const absorbed = Math.min(this.armor, damage * .72);
        this.armor -= absorbed;
        damage -= absorbed;
      }
      if (damage > 0) this.health -= damage;
      this.addCorruption(corruption);
      this.invulnerable = .09;
      this.lastDamageTime = this.game.time;
      this.killsSinceDamage = 0;
      this.shake(clamp(.08+original*.004,.1,.34), .19);
      this.game.audio.hurt(original);
      this.game.ui.damageFlash(original, sourcePosition);
      if (sourcePosition) {
        const knock = _vA.copy(this.position).sub(sourcePosition); knock.y=0;
        if (knock.lengthSq()>.01) this.hitVelocity.addScaled(knock.normalizeXZ(),Math.min(5,original*.09));
      }
      if (this.health <= 0) {
        if (this.modifiers.lastRite && this.lastRiteUsedWave !== this.game.wave) {
          this.lastRiteUsedWave = this.game.wave;
          this.health = 1;
          this.invulnerable = 2.2;
          this.game.ui.announce('GREFFE UNIQUE','DERNIER RITE','La mort a été différée.',2.2);
          this.game.spawnAbilityRing(this.position,0xf3d6b4,7);
        } else {
          this.health = 0;
          this.dead = true;
          this.game.onPlayerDeath();
        }
      }
      return original;
    }

    addCorruption(amount) {
      const resist = clamp(this.classData.corruptionResist + this.modifiers.corruptionResist,0,.82);
      this.corruption = clamp(this.corruption + amount * (1-resist) * (this.game.difficulty.corruption||1) * (this.game.currentModifier?.corruption||1),0,1);
    }
    heal(amount) { const before=this.health; this.health=clamp(this.health+amount,0,this.maxHealth); return this.health-before; }
    addArmor(amount) { const before=this.armor; this.armor=clamp(this.armor+amount,0,this.maxArmor); return this.armor-before; }
    slow(amount,duration) {
      if (this.slowTimer <= 0) this.slowAmount = 0;
      this.slowAmount=Math.max(this.slowAmount,amount);
      this.slowTimer=Math.max(this.slowTimer,duration);
    }
    hook(source,duration=.8) { this.hookSource.copy(source); this.hookTimer=Math.max(this.hookTimer,duration); this.slow(.35,duration); }
    shake(amount,duration=.12) { this.cameraShake=Math.max(this.cameraShake,amount); this.cameraShakeTime=Math.max(this.cameraShakeTime,duration); }
    addRecoil(pitch,yaw=0) { this.recoilPitch += pitch; this.recoilYaw += yaw; }

    damageMultiplier() {
      let value = this.classData.damage * this.modifiers.damageMul;
      if (this.classId==='executioner' && this.abilityActive>0) value*=1.32;
      if (this.health/this.maxHealth<.35) value*=1+this.modifiers.lowHealthDamage;
      return value;
    }
    fireRateMultiplier() { return this.modifiers.fireRateMul * (this.classId==='executioner'&&this.abilityActive>0?1.48:1); }
    reloadMultiplier() { return this.modifiers.reloadMul * (this.classId === 'executioner' && this.abilityActive > 0 ? .55 : 1); }
    speedMultiplier() { return this.modifiers.speedMul; }
    abilityProgress() { return this.abilityCooldown<=0?1:1-clamp(this.abilityCooldown/this.classData.abilityCooldown,0,1); }
  }

  const quarterBosses = NT.QuarterBosses = Object.freeze({
    foreman: {
      id:'foreman', name:'Le Contremaître de fonte', icon:'⚒', role:'Maître des presses',
      description:'Le dernier chef de coulée a pris la place du moule. Son bras levé annonce la presse. Détournez la fonte pour gripper le piston.',
      unlockWave:6, cost:0, weight:0, health:3980, speed:1.55, radius:1.2, height:4.15,
      damage:32, attackRange:2.1, attackCooldown:1.7, reward:810, score:6900,
      color:0x80462a, emissive:0xfd7025, pattern:6, corruptionAura:.1,
      abilityCooldown:3.1, abilityRange:34, boss:true
    },
    clock: {
      id:'clock', name:'La Pointeuse', icon:'◷', role:'Contrôle du temps',
      description:'Le quatrième poinçon porte les noms des absents. Déplacez-vous après chaque marquage. Les hachures rejouent le quart précédent.',
      unlockWave:12, cost:0, weight:0, health:4880, speed:1.63, radius:1.13, height:3.95,
      damage:27, attackRange:1.9, attackCooldown:1.55, reward:1100, score:9400,
      color:0x80492e, emissive:0x45f0d7, pattern:6, corruptionAura:.14,
      abilityCooldown:2.4, abilityRange:38, boss:true
    }
  });

  // Détail intégré au même maillage. Le moulage lointain garde son budget initial.
  function anatomy(id, loft, wire, ring) {
    for(const s of [-1,1]){
      if(id==='thorax'){
        // Grand pectoral, clavicules, arcs costaux et tendons paravertébraux.
        loft([[.02,0,0,.15*s,.53],[.105,.195,.09,.207*s,.476],[.225,.237,.105,.23*s,.425],
          [.307,.19,.075,.22*s,.389],[.342,0,0,.184*s,.381]],12);
        wire([[s*.03,.315,.484,0],[s*.21,.362,.397,.039],[s*.47,.35,.15,0]]);
        for(let i=0;i<5;i++){
          const y=.085-i*.084,r=.455-i*.026;
          wire([[s*.11,y-.08,r+.025,0],[s*.27,y,r*.81,.033],[s*(r-.02),y+.052,.053,.031],[s*.22,y+.07,-r*.78,0]]);
        }
        wire([[s*.06,-.41,-.385,0],[s*.093,-.12,-.427,.046],[s*.092,.22,-.471,.059],[s*.14,.45,-.207,0]]);
      } else if(id==='porcelain-mask'||id==='choir-voice'){
        wire([[s*.023,.119,.486,0],[s*.146,.174,.453,.046],[s*.296,.194,.366,.054],[s*.43,.105,.217,0]]);
        wire([[s*.135,-.331,.373,0],[s*.288,-.139,.394,.033],[s*.414,-.049,.276,.042],[s*.426,.028,.194,0]]);
        if(id==='choir-voice') ring(s*.209,.091,.428,.085,.044,.022,10);
      } else if(id==='greave'){
        wire([[s*.22,-.395,.496,0],[s*.215,-.117,.326,.056],[s*.32,.081,.397,.065],[s*.29,.287,.381,0]]);
        loft([[-.069,0,0,0,.438],[.021,.312,.127,0,.489],[.12,.229,.114,0,.439],[.167,0,0,0,.402]],9);
        break;
      } else if(id.startsWith('forearm-')){
        wire([[s*.124,-.446,.684,0],[s*.181,-.277,.623,.035],[s*.323,-.104,.263,.056],[s*.169,.137,.349,0]]);
        wire([[s*.211,-.014,.259,0],[s*.137,.226,.399,.109],[s*.205,.357,.433,.048],[s*.173,.47,.379,0]]);
        wire([[s*.114,-.466,.482,.065],[s*.293,-.521,.633,.06],[s*.312,-.581,.859,0]]);
      }
    }
  }

  function marked(mark,position,padding=0){
    const dx=Math.abs(position.x-mark.x),dz=Math.abs(position.z-mark.z);
    return mark.radius?dx*dx+dz*dz<=(mark.radius+padding)**2:dx<=mark.rx+padding&&dz<=mark.rz+padding;
  }

  function part(mesh, material, position, rotation, scale, tag = '', phase = 0) {
    return {
      mesh, material, detail:undefined,
      basePosition:new Vec3(...position), position:new Vec3(...position),
      baseRotation:new Vec3(...rotation), rotation:new Vec3(...rotation),
      baseScale:new Vec3(...scale), scale:new Vec3(...scale), tag, phase,
      jointMatrix:mesh?.close?.anchor?mat4():null, worldMatrix:mat4()
    };
  }

  function enemyMaterials(config, elite = false, boss = false) {
    const baseColor = elite ? 0x704129 : config.color;
    const light=({foreman:0xfa742b,clock:0x43f4d0,archdeacon:0x84e7ee,twin:0xec69cc,confessor:0xff9f3c,hookbearer:0xff8d28,flayed:0xffb656})[config.id]||0xd31f35;
    const metal=({clock:0xe6975c,foreman:0xaf8271,bell:0xad8555,flayed:0xb99155,archdeacon:0xc79559,grinder:0x9d7763})[config.id]||0x818082;
    // Les ailes membraneuses transmettent davantage que les muscles épais.
    const palette = {
      flesh:new Material({color:baseColor,emissive:elite?0x994720:config.emissive,pattern:config.pattern,metallic:.08,pulse:elite ? .5 : .15,translucency:config.id==='confessor'?0:.62}),
      fleshDark:new Material({color:0x512029,emissive:elite?0x8d3d18:0x220008,pattern:2,metallic:.04,translucency:config.id==='cherub'?.9:.38}),
      iron:new Material({color:boss?0x39383a:0x3e3735,emissive:elite?0x9d5420:0x090507,pattern:6,metallic:.9,pulse:elite ? .35 : 0}),
      ironLight:new Material({color:metal,emissive:elite?0xb96230:0x11080b,pattern:6,metallic:.95}),
      bone:new Material({color:0xd0b8a8,emissive:0x251712,pattern:9,metallic:.1}),
      ritual:new Material({color:elite?0x753813:0x5c1019,emissive:elite?0xf2943e:light,pattern:3,metallic:.4,pulse:1}),
      veil:new Material({color:0x4d162d,emissive:0x83234b,pattern:4,metallic:0,alpha:.24,doubleSided:true,additive:true,depthWrite:false,pulse:.68}),
      flash:new Material({color:0xffffff,emissive:0xffffff,pattern:0,metallic:.1,pulse:1.4})
    };
    // La robe et le voile reprennent les teintes du corps, sans sa diffusion.
    if(config.id==='confessor')palette.robe=palette.fleshDark.clone({translucency:0});
    if(config.id==='twin')palette.drape=palette.flesh.clone({translucency:0});
    return palette;
  }

  const contrastPalettes=new WeakMap();
  function highContrastEnemyMaterials(source,elite=false,boss=false){
    if(contrastPalettes.has(source))return contrastPalettes.get(source);
    // Palette ciblée, stable et mise en cache : seuls les ennemis changent,
    // sans contour en double passe, lumière ni géométrie supplémentaires.
    const colors={
      flesh:elite?0xe8c38e:boss?0xd9cbdc:0xd9ddd2, fleshDark:0x9eb6b8,
      iron:0x9ebec9, ironLight:0xc0d5df, bone:0xf0d898,
      ritual:elite?0xf3bb65:boss?0xeda0b3:0xe4ad83, veil:0xb9cedd
    };
    const byMaterial=new Map();
    for(const [key,color] of Object.entries(colors)){
      byMaterial.set(source[key],source[key].clone({
        color,emissive:key==='ritual'?0x5c3c24:0x30444b,
        pattern:0,metallic:.18,pulse:0,translucency:0,alpha:key==='veil'?.92:1,
        additive:false,depthWrite:true
      }));
    }
    if(source.robe)byMaterial.set(source.robe,byMaterial.get(source.fleshDark));
    if(source.drape)byMaterial.set(source.drape,byMaterial.get(source.flesh));
    const head=source.bone.clone({color:0xf1d79e,emissive:0x605135,pattern:0,metallic:.08,pulse:0,alpha:1,additive:false,depthWrite:true});
    const result={byMaterial,head,ritual:byMaterial.get(source.ritual)};
    contrastPalettes.set(source,result);
    return result;
  }

  // Un moule par pièce et par contexte WebGL, partagé par toute la horde.
  // Les coiffes ont leur propre repère, pour suivre exactement la tête visée.
  const enemyMoulds = new WeakMap();
  const enemyPalettes = new Map();
  function palette(config, elite, boss) {
    const key = config.id + (elite ? ':elite' : '');
    if (!enemyPalettes.has(key)) enemyPalettes.set(key, enemyMaterials(config,elite,boss));
    return enemyPalettes.get(key);
  }

  // Poids de liaison dans le repère du moule. Les sommets dupliqués aux
  // coutures reçoivent le même poids, même si leurs normales ou UV diffèrent.
  function skinProfile(id) {
    const {smoothstep}=M;
    if(id.startsWith('confessor-sleeve'))return ['spine',(_,y)=>smoothstep(.15,.43,y)];
    if(id.startsWith('forearm-'))return ['spine',(_,y)=>smoothstep(.20,.53,y)];
    if(id==='greave')return ['knee',(_,y)=>smoothstep(.089,-.09,y)];
    if(id==='thorax')return ['pelvis',(_,y)=>smoothstep(.07,-.45,y)];
    if(id==='confessor-robe'||id==='twin-veil')return ['pelvis',(_,y)=>smoothstep(1.7,.3,y)];
    if(id==='archdeacon-cope')return ['pelvis',(_,y)=>smoothstep(1.1,-.8,y)];
    if(id.startsWith('cherub-wing'))return ['spine',x=>smoothstep(.83,.12,Math.abs(x))];
    if(id.startsWith('archdeacon-tendon'))return ['spine',(x,y)=>smoothstep(1.6,.48,Math.hypot(x,y))];
    if(id==='bell-maw')return ['spine',(_,y)=>smoothstep(.5,1.05,y)];
    if(id==='choir-voice')return ['jaw',(_,y)=>smoothstep(.035,-.31,y)];
    // Le câble du poinçon coulisse à sa base et reste fixé au bâti.
    if(/^clock-punch\d$/.test(id))return ['spine',(x,y)=>smoothstep(.58,1.17,Math.max(y,Math.abs(x)))];
    return null;
  }

  // Anneaux elliptiques de bas en haut. Les arêtes des brides restent nettes.
  function sculpt(gl, name, build, close=false) {
    const vertices=[], indices=[];
    function loft(rows, count=8) {
      // Double résolution angulaire et raccords de Bézier quadratiques.
      // Les plans horizontaux des collerettes restent francs.
      if(close){
        count=name==='choir-voice'?Math.round(count*1.35):count*2;
        const points=rows.map(([y,r,d=r,x=0,z=0])=>[y,r,d,x,z]);
        rows=[points[0]];
        for(let i=1;i<points.length-1;i++){
          const a=points[i-1],b=points[i],c=points[i+1];
          if(a[0]>=b[0]||b[0]>=c[0]||!b[1]){rows.push(b);continue;}
          for(const t of [0,.5,1]){
            rows.push(b.map((v,k)=>v+.28*((1-t)**2*(a[k]-v)+t*t*(c[k]-v))));
          }
        }
        rows.push(points[points.length-1]);
      }
      for (let j=1;j<rows.length;j++) {
        const [y0,r0,d0=r0,x0=0,z0=0]=rows[j-1];
        const [y1,r1,d1=r1,x1=0,z1=0]=rows[j];
        const offset=vertices.length/8;
        for(let i=0;i<=count;i++){
          const a=i*Math.PI*2/count, s=Math.sin(a), c=Math.cos(a);
          const nx=(d0+d1)*s*(y1-y0), nz=(r0+r1)*c*(y1-y0);
          const ny=-(d0+d1)*s*(x1-x0+(r1-r0)*s)-(r0+r1)*c*(z1-z0+(d1-d0)*c);
          const l=Math.hypot(nx,ny,nz)||1;
          vertices.push(x0+r0*s,y0,z0+d0*c,nx/l,ny/l,nz/l,i/count,(j-1)/(rows.length-1),
                        x1+r1*s,y1,z1+d1*c,nx/l,ny/l,nz/l,i/count,j/(rows.length-1));
          if(i===count)continue;
          const b=offset+i*2, n=b+2;
          if(r0)indices.push(b,n,b+1);
          if(r1)indices.push(b+1,n,n+1);
        }
      }
    }
    // Câbles facettés, crochets et crans. Le rayon peut varier à chaque point.
    function wire(path, radius, sides=5) {
      if(close)sides+=2;
      const first=vertices.length/8;
      let ux=0,uy=0,uz=1;
      for(let j=0;j<path.length;j++){
        const [x,y,z,r=radius]=path[j];
        const a=path[Math.max(0,j-1)], b=path[Math.min(path.length-1,j+1)];
        const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
        const length=Math.hypot(dx,dy,dz);
        let vx=dy*uz-dz*uy,vy=dz*ux-dx*uz,vz=dx*uy-dy*ux;
        if(Math.hypot(vx,vy,vz)<.00001){
          if(Math.abs(dy)>Math.abs(dz)){vx=dy;vy=-dx;vz=0;}
          else {vx=dz;vy=0;vz=-dx;}
        }
        const scale=Math.hypot(vx,vy,vz);
        vx/=scale;vy/=scale;vz/=scale;
        ux=(vy*dz-vz*dy)/length;uy=(vz*dx-vx*dz)/length;uz=(vx*dy-vy*dx)/length;
        for(let i=0;i<sides;i++){
          const angle=i*Math.PI*2/sides,c=Math.cos(angle),s=Math.sin(angle);
          const nx=ux*c+vx*s,ny=uy*c+vy*s,nz=uz*c+vz*s;
          vertices.push(x+r*nx,y+r*ny,z+r*nz,nx,ny,nz,i/sides,j);
          if(j){
            const base=first+(j-1)*sides,p=base+i,q=base+(i+1)%sides;
            if(path[j-1][3]!==0)indices.push(p,q,p+sides);
            if(r)indices.push(p+sides,q,q+sides);
          }
        }
      }
    }
    function ring(x,y,z,rx,ry,r,steps=16) {
      if(close)steps=Math.ceil(steps*1.5);
      const path=[];
      for(let i=0;i<=steps;i++){
        const a=2*Math.PI*i/steps;
        path.push([x+rx*Math.cos(a),y+ry*Math.sin(a),z]);
      }
      wire(path,r,5);
    }
    build(loft,wire,ring);
    if(close)anatomy(name,loft,wire,ring);
    const v=new Float32Array(vertices), i=new Uint16Array(indices);
    const profile=close&&skinProfile(name);
    let weights=null;
    if(profile){
      weights=new Uint8Array(v.length/8);
      for(let j=0;j<weights.length;j++)weights[j]=Math.round(255*profile[1](v[j*8],v[j*8+1]));
    }
    const shape=gl?.createVertexArray ? new E.Mesh(gl,v,i,name,true,weights) : {name,vertices:v,indices:i,weights,triangles:i.length/3};
    if(profile)shape.anchor=profile[0];
    return shape;
  }

  function buildEnemyVisual(enemy) {
    const {renderer}=enemy.game, mesh=renderer.meshes, mat=enemy.materials, p=[];
    let moulds=enemyMoulds.get(mesh);
    if(!moulds){moulds=new Map();enemyMoulds.set(mesh,moulds);}
    const type=enemy.type, sides=[-1,1], unit=[1,1,1], zero=[0,0,0];
    const add=(shape,material,tag,pos=zero,scale=unit,phase=0)=>{
      p.push(part(shape,material,pos,zero,scale,tag,phase));
    };
    function form(id, build){
      if(!moulds.has(id)){
        const mould=sculpt(renderer.gl,id,build);
        // Une seule variante de proximité par contexte, jamais par acteur.
        mould.close=sculpt(renderer.gl,id,build,true);
        moulds.set(id,mould);
        if(renderer.gl)renderer.currentMesh=null;
      }
      return moulds.get(id);
    }
    function detail(id,material,build,tag=id,pos=zero,scale=unit,phase=0){
      add(form(type+'-'+id,build),material,tag,pos,scale,phase);
    }
    const mask=()=>form('porcelain-mask',loft=>loft([
      [-.51,0,0,0,.2],[-.37,.32,.32,0,.08],[-.03,.49,.5],[.23,.46,.45],
      [.43,.33,.32],[.5,0]
    ],10));
    function face(pos,scale,material,features,light){
      add(mask(),material,'head',pos,scale);
      if(features)detail('face',mat.iron,features,'face',pos,scale);
      if(light)detail('iris',mat.ritual,light,'face',pos,scale);
    }
    function stitches(loft,wire){
      wire([[0,-.44,.37],[0,-.18,.48],[0,.08,.51],[0,.3,.43],[0,.46,.2]],.025);
      for(let i=-2;i<=2;i++){
        const y=i*.14,z=.507-Math.abs(y)*.29;
        wire([[-.13,y-.045,z-.05],[0,y,z+.016],[.13,y+.045,z-.05]],.023,4);
      }
    }
    function grille(loft,wire){
      for(let i=-2;i<=2;i++){
        const x=i*.14,z=.52-x*x;
        wire([[x,-.4,z-.14],[x,-.15,z],[x,.21,z],[x*.75,.42,z-.16]],.042);
      }
      for(const y of [-.29,.21])wire([[-.46,y,.1],[-.32,y,.43],[0,y,.56],[.32,y,.43],[.46,y,.1]],.052);
    }
    function eyes(loft,wire) {
      for(const s of sides)wire([[s*.08,.05,.534,0],[s*.17,.06,.52,.045],[s*.33,.12,.43,0]]);
    }
    function chest(pos,scale,material){
      add(form('thorax',loft=>loft([[-.5,0],[-.47,.36,.44],[-.24,.29,.35],
        [.1,.45,.53,0,.04],[.32,.52,.46],[.42,.4,.35],[.5,.21,.23],[.5,0]],10)),material,'torso',pos,scale);
    }
    function limbs(arm,leg,material) {
      for(const s of sides){
        const [x,y,w,h]=arm;
        const upper=form('forearm-'+s,loft=>{
          loft([[-.56,0,0,0,.48],[-.45,.31,.32,0,.41],[-.36,.26,.26,0,.34],[-.21,.43,.42,0,.16],
            [-.04,.34,.34],[.17,.49,.45],[.36,.5,.5],[.47,.56,.58,-s*.1],[.54,0,0,-s*.12]],7);
          for(let i=-1;i<=1;i++)loft([[-.63,0,0,i*.19,.73],[-.56,.09,.11,i*.19,.61],[-.47,.12,.13,i*.19,.52]],4);
        });
        add(upper,material,s<0?'armL':'armR',[x*s,y,0],[w,h,w]);
        if(leg){
          const [lx,ly,lw,lh]=leg;
          const lower=form('greave',loft=>loft([
            [-.5,0],[-.5,.42,.73,0,.22],[-.4,.42,.73,0,.22],[-.29,.31,.31],
            [-.07,.41,.42],[.04,.45,.48,0,.07],[.28,.51,.51],[.5,.48,.45],[.5,0]
          ],7));
          add(lower,mat.iron,s<0?'legL':'legR',[lx*s,ly,0],[lw,lh,lw]);
        }
      }
    }
    switch(type){
      case 'sutured':
        chest([0,1.154,0],[.701,.906,.481],mat.flesh);
        face([0,1.793,.046],[.345,.387,.375],mat.bone,stitches);
        limbs([.385,1.048,.233,.927],[.161,.53,.252,1.06],mat.fleshDark);
        detail('straps',mat.ironLight,(loft,wire)=>{
          for(const s of sides){
            wire([[s*.26,.78,.08],[s*.29,1.22,.25],[s*.31,1.5,.15],[s*.28,1.51,-.14],[s*.24,.86,-.16]],.045);
            wire([[s*.27,.88,.17],[0,.94,.22],[s*.32,1.29,.21],[s*.37,1.47,.1]],.033,4);
            wire([[s*.15,1.43,.22],[s*.33,1.61,.12],[s*.28,1.75,0]],.031,5);
            loft([[1.35,.2,.2,s*.47],[1.49,.18,.2,s*.46],[1.59,0,0,s*.39]],7);
          }
        });
        detail('throat',mat.ritual,(loft,wire)=>wire([[0,.95,.18],[0,1.2,.3],[0,1.46,.17]],.028));
        break;
      case 'hookbearer':
        chest([0,1.407,0],[.843,1.227,.65],mat.fleshDark);
        face([0,2.163,.041],[.407,.473,.454],mat.ironLight,grille,eyes);
        limbs([.489,1.297,.257,1.279],[.184,.611,.262,1.222],mat.flesh);
        detail('hook',mat.ironLight,(loft,wire)=>{
          wire([[-.33,1.68,-.1],[-.6,2.56,-.1],[-1.17,2.87,.12],[-1.24,2.53,.1]],.082);
          wire([[-1.24,2.55,.1,.049],[-1.32,2.32,.09,.08],[-1.28,2.1,.08,.102],
            [-1.12,2.02,.08,.08],[-.98,2.13,.09,.045],[-.96,2.32,.1,0]]);
          for(const s of sides){
            wire([[s*.16,.67,.2],[s*.33,1.35,.2],[s*.44,1.83,.07],[s*.3,1.98,-.28]],.062);
            wire([[s*.36,1.64,.18],[s*.19,1.5,.35],[0,1.47,.39]],.046);
            loft([[1.67,.26,.27,s*.54],[1.89,.2,.24,s*.53],[2,0,0,s*.43]],6);
          }
        });
        detail('chain',mat.iron,(loft,wire,ring)=>{
          wire([[.461,.805,.122],[.58,.619,.14]],.034);
          for(let i=0;i<5;i++)ring(.58,.62-i*.1,.14,.065,.09,.018,8);
          wire([[.58,.22,.14],[.7,.09,.23],[.83,.16,.28],[.85,.36,.3,0]],.064);
        });
        break;
      case 'cherub':
        add(mesh.sphere6,mat.flesh,'body',zero,[.7,.65,.62]);
        face([0,.48,.08],[.52,.52,.5],mat.bone,(loft,wire)=>{
          for(const s of sides)loft([[-.1,0,0,s*.2,.45],[.08,.16,.08,s*.2,.44],[.21,0,0,s*.2,.43]],7);
          wire([[0,-.43,.34],[0,-.23,.46]],.095);
        });
        for(const s of sides){
          detail('wing'+s,mat.fleshDark,loft=>{
            for(let i=0;i<3;i++){
              const x=s*(.24+i*.32), y=[.33,.68,.76][i];
              loft([[-.3-i*.1,0,0,x+s*.16],[0,.22,.05,x],[y*.75,.2,.033,x],[y,0,0,x+s*.06]],5);
            }
          },s<0?'wingL':'wingR',[s*.19,.08,0]);
        }
        detail('relic',mat.ironLight,(loft,wire,ring)=>{
          ring(0,.41,-.14,.51,.5,.05);
          for(const s of sides)wire([[s*.17,-.21,.19],[s*.3,.02,.15],[s*.38,.24,.14],[s*.2,.36,.1]],.036);
          for(let i=0;i<8;i++){
            const a=i*Math.PI/4;
            wire([[0,.41,-.15],[.51*Math.sin(a),.41+.5*Math.cos(a),-.15]],.023,4);
          }
          loft([[-.74,0],[-.35,.14],[-.29,.24],[-.22,.24],[0,.27]]);
        });
        break;
      case 'confessor':
        detail('robe',mat.robe,loft=>{
          loft([[.02,.62,.47],[.16,.6,.44],[1.15,.33,.28],[1.82,.38,.34]],12);
          for(const s of sides)loft([[.03,0,0,s*.37,.42],[.65,.18,.1,s*.31,.33],[1.98,.12,.11,s*.25,.24]],5);
        });
        chest([0,1.72,0],[.91,.85,.66],mat.iron);
        face([0,2.28,0],[.5,.6,.46],mat.fleshDark,
          (loft,wire)=>wire([[-.42,.06,.3],[0,.08,.47],[.42,.06,.3]],.08),
          (loft,wire)=>wire([[-.28,.075,.49,0],[0,.082,.55,.055],[.28,.075,.49,0]]));
        for(const s of sides){
          detail('sleeve'+s,mat.robe,loft=>{
            loft([[-.633,0,0,0,.54],[-.467,.237,.193,s*.098,.551],[-.314,.434,.475,s*.092,.257],
              [-.08,.46,.39,s*.063,.132],[.16,.452,.417],[.327,.412,.434],[.479,0]],7);
          },s===1?'armR':'armL',[s*.516,1.332,0],[.419,1.24,.419]);
        }
        detail('mitre',mat.flesh,loft=>loft([[1.97,.34,.3],[2.21,.28,.24],[2.4,.25,.23],[3.1,0]],7));
        detail('oblation',mat.bone,(loft,wire)=>{
          for(const s of sides){
            wire([[s*.28,.14,.47],[s*.29,1.33,.42],[s*.22,1.97,.35]],.044);
            wire([[s*.56,1.02,.08],[s*.54,1.44,.17],[s*.44,1.94,.18]],.085);
            wire([[s*.64,1.92,.1],[s*.28,1.73,.34],[0,1.44,.39]],.027);
            loft([[1.59,0,0,s*.72],[1.88,.29,.29,s*.52],[2.17,0,0,s*.4]],6);
          }
        });
        break;

      case 'grinder':
        chest([0,1.45,0],[1.65,1.65,1.2],mat.fleshDark);
        limbs([.99,1.35,.67,1.65],[.391,.627,.53,1.254],mat.flesh);
        face([0,2.45,.05],[.72,.7,.66],mat.ironLight,grille,eyes);
        detail('saw',mat.ironLight,(loft,wire,ring)=>{
          ring(0,0,0,.49,.49,.126,24);
          for(let i=0;i<18;i++){
            const a=i*Math.PI/9;
            wire([[.5*Math.cos(a),.5*Math.sin(a),0,.1],
              [.62*Math.cos(a+.06),.62*Math.sin(a+.06),0,.076],
              [.71*Math.cos(a+.21),.71*Math.sin(a+.21),0,0]],.05,4);
          }
        },'wheel',[0,2.45,.05]);
        detail('harness',mat.iron,(loft,wire)=>{
          for(const s of sides){
            wire([[s*.54,.76,.14],[s*.52,1.7,.54],[s*.83,2.22,.21],[s*.76,2.16,-.3],[s*.46,.87,-.33]],.122,6);
            loft([[1.83,.41,.42,s*1.03],[2.12,.41,.42,s*1.01],[2.26,0,0,s*.92]]);
          }
          loft([[.79,.65,.56],[1.15,.84,.63],[1.23,.84,.63],[1.24,.62,.44]],12);
        });
        detail('grind',mat.ritual,(loft,wire,ring)=>ring(0,1.48,.67,.29,.29,.055));
        break;
      case 'flayed':
        chest([0,1.25,0],[.96,1.5,.72],mat.flesh);
        face([0,2.164,.051],[.441,.512,.493],mat.bone,stitches);
        limbs([.659,1.239,.306,1.284],[.221,.616,.329,1.232],mat.fleshDark);
        detail('reliquary',mat.iron,(loft,wire)=>{
          loft([[.47,0,0,0,.47],[.72,.71,.18,0,.47],[1.88,.74,.18,0,.47],[1.94,0,0,0,.47]],6);
          for(const s of sides)loft([[1.5,.33,.31,.74*s],[1.8,.29,.32,.71*s],[2,0,0,.57*s]]);
        });
        detail('lancets',mat.ironLight,(loft,wire)=>{
          for(let i=-1;i<=1;i++){
            const x=i*.34,y=i===0?1.83:1.62;
            wire([[x-.16,.73,.664],[x-.16,y-.2,.664],[x,y,.664],[x+.16,y-.2,.664],[x+.16,.73,.664]],.033);
          }
          for(const y of [.72,1.88])wire([[-.59,y,.61],[0,y,.7],[.59,y,.61]],.036);
        });
        detail('seal',mat.ritual,(loft,wire)=>wire([[0,.71,.69,0],[0,1.4,.69,.058],[0,1.79,.69,0]]));
        break;
      case 'bell':
        face([0,2.32,0],[.66,.74,.62],mat.ironLight);
        detail('bell',mat.iron,loft=>loft([
          [.28,.69,.51],[.64,.52,.45],[1.13,.45,.37],[1.25,.84,.81],
          [1.32,.82,.8],[1.58,.58,.56],[2.04,.49,.48],[2.2,.35,.34],[2.22,0]
        ],16));
        detail('rim',mat.ironLight,(loft,wire,ring)=>{
          for(const [y,r] of [[1.24,.86],[1.58,.61],[2.04,.52]])loft([[y-.05,r-.07],[y,r],[y+.06,r-.04]],16);
          for(const s of sides){
            wire([[s*.58,.35,0],[s*.87,1.54,0],[s*.69,2.34,0],[s*.22,2.23,0]],.058);
            ring(s*.74,1.83,0,.15,.25,.032,10);
          }
          for(let i=0;i<8;i++){
            const path=[];
            for(const [da,r,y] of [[-.36,.59,1.58],[-.36,.55,1.85],[0,.52,2],[.36,.55,1.85],[.36,.59,1.58]]){
              const a=i*Math.PI/4+da;
              path.push([Math.sin(a)*r,y,Math.cos(a)*r]);
            }
            wire(path,.024,4);
          }
        },'bell');
        detail('fangs',mat.bone,loft=>{
          for(let i=-3;i<=3;i++){
            const x=i*.098,z=.55-i*i*.011;
            loft([[.91+Math.abs(x)*.33,0,0,x,z],[1.17,.056,.06,x,z],[1.24,.05,.08,x,z]],5);
            loft([[.62,.052,.045,x,z],[.83+Math.abs(x)*.33,0,0,x,z+.032]],5);
          }
        },'bell');
        detail('maw',mat.flesh,(loft,wire,ring)=>{
          ring(0,.91,.445,.37,.31,.051);
          loft([[.18,0],[.32,.11],[.94,.04,.05,0,.5],[1.2,.025,.02,0,.5]]);
        },'clapper');
        break;
      case 'twin':
        chest([0,1.224,0],[.632,1.12,.473],mat.fleshDark);
        face([0,1.925,.013],[.398,.473,.393],mat.bone,(loft,wire)=>{
          wire([[0,-.46,.36,0],[0,.05,.5,.054],[0,.38,.35,.12],[0,.49,.12,0]]);
          eyes(loft,wire);
        });
        limbs([.4,1.05,.183,1.1],[.143,.541,.216,1.082],mat.flesh);
        for(const s of sides){
          detail('dagger'+s,mat.ritual,loft=>loft([
            [-.89,0,0,s*.45,1.3],[-.73,.4,.18,s*.74,1.18],[-.49,.28,.21,0,.53],[-.38,0,0,0,.32]
          ],4),s<0?'armL':'armR',[s*.4,1.05,0],[.17,1.1,.17]);
        }
        detail('veil',mat.drape,loft=>{
          for(const s of sides)for(let i=0;i<3;i++){
            const x=s*(.38+i*.12);
            loft([[.3+i*.14,0,0,x*1.3,-.56],[1.36,.17,.1,x,-.38+i*.14],
              [1.86,.11,.14,s*.29,i*.1-.18],[2.13,.16,.14,s*.13],[2.24,0]],5);
          }
        });
        break;
      case 'choir':
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3;
          // Masque évidé au niveau de la bouche, sans passe supplémentaire par voix.
          const voice=form('choir-voice',loft=>{
            loft([[-.5,0],[-.41,.29,.26],[-.23,.38,.28],[-.09,.45,.45],
              [.04,.49,.5],[.13,.45,.42],[.22,.46,.48],[.42,.3,.28],[.52,0]],10);
            loft([[-.18,0,0,0,.49],[.01,.094,.1,0,.51],[.23,0,0,0,.43]],5);
          });
          add(voice,i%2?mat.flesh:mat.bone,'choirHead',[Math.cos(a)*.78,Math.sin(a*2)*.35,Math.sin(a)*.78],[.42,.5,.38],a);
          const mask=p.at(-1);
          mask.baseRotation.y=Math.PI/2-a;
          mask.throatRoot=mat4();mask.throatEnd=mat4();
        }
        detail('choir-nerve',mat.ironLight,(loft,wire,ring)=>{
          for(let i=0;i<10;i++){
            const a=i*Math.PI/5,x=Math.sin(a),z=Math.cos(a);
            wire([[x*.52,-1.23,z*.44,0],[z*.35,-.73,x*.35],[x*.45,-.3,z*.45],[x*.78,.24,z*.66],[x*.27,.59,z*.28]],.049);
          }
          ring(0,.04,0,1.03,1.04,.045,24);
        },'halo');
        detail('choir-heart',mat.ritual,(loft,wire,ring)=>ring(0,0,0,.41,.52,.07));
        add(mesh.sphere12,mat.veil,'core',zero,[1.45,1.7,1.35]);
        break;
      case 'foreman':
        // Coulée noire, deux bras de presse et quatre vérins alternés.
        chest([0,2.13,0],[2.25,2.36,1.48],mat.iron);
        face([0,3.54,.56],[1.14,1.08,.96],mat.bone,grille,(loft,wire,ring)=>{
          ring(0,.01,.57,.27,.25,.046);
          wire([[0,-.21,.56,0],[0,.04,.58,.087],[0,.32,.49,0]]);
        });
        for(const s of sides){
          detail('jack'+s,mat.ironLight,(loft,wire)=>{
            for(const z of [-.54,.54]){
              loft([[-.7,0,0,0,z],[-.7,.39,.45,0,z],[-.47,.36,.38,0,z],[-.39,.24,.25,0,z],
                [.14,.18,.18,0,z],[.16,.33,.32,0,z],[.71,.31,.29,0,z],[.79,0,0,0,z]]);
              wire([[.19*s,.68,z],[.45*s,.47,z],[.44*s,-.22,z],[.26*s,-.51,z]],.051);
            }
          },s<0?'legL':'legR',[s*.65,.7,0]);
          detail('hammer'+s,mat.iron,(loft,wire)=>{
            loft([[-.49,0,0,0,.39],[-.49,.57,.68,0,.39],[-.36,.62,.71,0,.39],
              [-.34,.52,.62,0,.39],[-.23,.47,.54,0,.29],[-.19,.25,.26,0,.24],
              [.15,.28,.26],[.18,.49,.5],[.42,.51,.51],[.5,0]]);
            for(const z of [-.26,.26]) wire([[0,.39,z],[s*.69,.28,z],[s*.67,-.26,z+.27],[0,-.35,z+.4]],.067);
          },s<0?'armL':'armR',[s*1.6,2.05,0],[1,2.76,1]);
          detail('collar'+s,mat.ritual,(loft,wire,ring)=>{
            loft([[-.393,.633,.724,0,.39],[-.368,.633,.724,0,.39]]);
            ring(0,.31,.502,.207,.074,.036,10);
          },s<0?'armL':'armR',[s*1.6,2.05,0],[1,2.76,1]);
        }
        detail('gantry',mat.ironLight,(loft,wire)=>{
          for(const s of sides){
            wire([[s*1.59,2.95,0],[s*1.59,3.56,0],[s*.74,3.76,0],[s*.36,4.35,0],[0,4.39,0]],.182,7);
            wire([[s*.33,3.18,.47],[s*.72,2.8,.66],[s*.68,1.47,.81],[0,1.26,.87]],.085);
            wire([[s*.28,3.2,-.21],[s*.82,3.8,-.52],[s*.89,4.29,-.58]],.18);
          }
          loft([[.85,0,0,0,.75],[.89,.59,.39,0,.75],[1.39,.84,.6,0,.75],[1.53,.85,.6,0,.75]],12);
        });
        detail('slag',mat.ritual,(loft,wire)=>{
          loft([[1.46,.83,.57,0,.75],[1.59,.78,.56,0,.75],[1.62,0,0,0,.75]],12);
          for(let i=-1;i<=1;i++) wire([[.21*i,.75+.24*Math.abs(i),1.08,0],[.21*i,1.25,1.29,.073],[.21*i,1.54,1.32,.08]]);
          loft([[1.48,.142,.16,0,.91],[3.3,.16,.18,0,.85]]);
        },'piston');
        break;
      case 'clock':
        // Cage de cuivre, fût à lames et poinçons de pointage.
        detail('drum',mat.iron,loft=>{
          loft([[-.5,0],[-.48,.38,.38],[-.41,.51,.51],[-.36,.51,.51],[-.33,.42,.42],
            [.29,.42,.42],[.34,.52,.52],[.42,.52,.52],[.48,.32,.32],[.5,0]],14);
        },'torso',[0,1.99,0],[2.03,3.76,1.85]);
        detail('cage',mat.ironLight,(loft,wire,ring)=>{
          ring(0,2.31,.04,1.78,1.82,.095,24);
          for(let i=0;i<12;i++){
            const a=i*Math.PI/6,x=Math.sin(a),z=Math.cos(a);
            wire([[x*1.48,2.31+z*1.52,.04],[x*1.8,2.31+z*1.84,.04]],.046,4);
            if(i>1&&i<11)wire([[x*.98,.54,z*.91],[x*.86,2.22,z*.8],[x*.98,3.48,z*.91]],.063);
          }
        });
        face([0,2.84,.85],[1.04,1.08,.94],mat.bone,(loft,wire,ring)=>{
          ring(0,0,.49,.43,.43,.068);
          wire([[-.33,.06,.56],[.03,.02,.57],[.21,.35,.55]],.046);
        },(loft,wire,ring)=>ring(0,.027,.56,.117,.117,.045,12));
        detail('escapement',mat.ritual,(loft,wire,ring)=>{
          ring(0,2.31,.04,1.67,1.71,.036,24);
          for(let i=-2;i<=2;i++) wire([[.15*i,.8,.86,0],[.15*i,1.52,.92,.037],[.15*i,2.24,.86,0]]);
        },'piston');
        for(let i=0;i<4;i++){
          const s=i<2?-1:1;
          const pos=[s*(1.46+i%2*.51),2.57-i%2*.76,.5];
          detail('punch'+i,mat.ironLight,(loft,wire)=>{
            loft([[-1.81,0],[-1.26,.12],[-.76,.11],[-.72,.24],[.24,.26],[.31,.17],[.53,.16],[.58,0]]);
            wire([[0,.42,0],[0,1.14,0],[-s*.52,1.17,-.35],[-s*1.21,.52,-.72]],.055);
          },'punch',pos,unit,i);
          detail('punch-iris'+i,mat.ritual,loft=>{
            loft([[-.58,.263],[-.47,.263]]);
            loft([[-1.82,0],[-1.32,.139]]);
          },'punch',pos,unit,i);
        }
        break;
      case 'gatekeeper':
        chest([0,2.05,0],[2.35,2.6,1.55],mat.iron);
        limbs([1.54,1.95,.87,2.7],[.579,.811,.77,1.622],mat.ironLight);
        face([0,3.62,.08],[1.05,1.08,.92],mat.iron,(loft,wire,ring)=>{
          grille(loft,wire);
          ring(0,.1,.54,.24,.21,.062);
        },(loft,wire,ring)=>{
          ring(0,.1,.57,.135,.117,.05);
          wire([[0,-.02,.58,0],[0,.12,.58,.103],[0,.23,.58,0]]);
        });
        detail('crown',mat.ironLight,(loft,wire)=>{
          for(const s of sides){
            wire([[s*.25,3.9,.05,.22],[s*.86,3.98,.02,.2],[s*1.24,4.14,.06,.24],
              [s*1.29,4.41,.14,.21],[s*.87,4.98,.35,0]],.12,6);
            wire([[s*.53,3.06,0],[s*.54,3.6,.01],[s*.4,4.19,.08,0]],.09);
          }
          loft([[3.08,.033,.062,0,.62],[4.02,.055,.084,0,.57],[4.38,0,0,0,.49]],4);
        });
        detail('pauldrons',mat.iron,(loft,wire)=>{
          for(const s of sides){
            for(let i=0;i<3;i++){
              const x=s*(1.25+i*.23),y=3.63-.15*i;
              loft([[y-.63,.46,.74,x],[y-.4,.47,.74,x],[y-.2,.4,.6,x],[y,0,0,x-.12*s]],10);
              wire([[x,y-.27,.3,.14],[x+s*.21,y+.3,.31,0]]);
            }
          }
        });
        detail('breastplate',mat.ironLight,(loft,wire,ring)=>{
          for(const s of sides){
            wire([[s*.82,1.01,.34],[s*.75,2.04,.74],[s*1.13,2.95,.49],[s*.56,3.25,.25]],.114);
            wire([[s*.75,1.61,.62],[s*.58,2.56,.74],[s*.41,2.94,.76],[0,2.71,.89]],.088);
          }
          ring(0,1.83,.85,.58,.54,.105,18);
        });
        detail('bars',mat.ritual,(loft,wire,ring)=>{
          for(let i=-2;i<=2;i++){
            const x=i*.164;
            wire([[x,1.66,.94,0],[x,2.4,.91,.047],[x,2.69,.88,0]]);
          }
          ring(0,1.81,.94,.33,.31,.043);
        });
        for(const s of sides){
          detail('gauntlet'+s,mat.iron,(loft,wire)=>{
            loft([[-.48,.5,.75,0,.4],[-.37,.68,.77,0,.42],[-.21,.57,.66,0,.31],[-.18,.43,.43,0,.18]]);
            for(let i=-1;i<=1;i++)wire([[s*.57,-.3,i*.42+.39,.15],[s*1.34,-.6,i*.42+.65,0]]);
          },s<0?'armL':'armR',[1.54*s,1.95,0],[.87,2.7,.87]);
        }
        break;
      case 'archdeacon':
        chest([0,.55,0],[.82,1.5,.66],mat.fleshDark);
        limbs([.62,.63,.24,1.45],null,mat.flesh);
        face([0,1.55,.04],[.7,.76,.62],mat.bone,(loft,wire)=>{
          for(const s of sides)wire([[s*.04,.12,.53,0],[s*.19,.07,.49,.09],[s*.38,.01,.34,0]]);
          wire([[-.21,-.3,.34],[0,-.23,.47],[.21,-.3,.34]],.034);
        },eyes);
        detail('cope',mat.bone,loft=>{
          for(const s of sides)for(let i=0;i<4;i++){
            const x=s*(.25+i*.18);
            loft([[-1.42+Math.sin(i*4)*.5,0,0,x*2,-.44],[.32,.19,.09,x*1.34,-.08+i*.1],
              [.92,.19,.138,x,.11+i*.07],[1.26,.14,.11,s*.25,.15],[1.44,0,0,s*.14]],6);
          }
        });
        detail('diadem',mat.ironLight,(loft,wire,ring)=>{
          ring(0,1.55,-.18,.58,.59,.071,20);
          ring(0,1.55,-.19,1.17,1.21,.033,24);
          for(let i=-4;i<=4;i++){
            const x=Math.sin(i*.48),y=Math.cos(i*.48);
            wire([[x*.52,1.55+y*.52,-.14,.06],[x*1.18,1.55+y*1.18,-.21,.041],[x*1.5,1.55+y*1.5,-.3,0]]);
          }
          ring(0,1.11,.36,.15,.19,.039);
          wire([[0,-1.05,.48,0],[0,.61,.41,.071],[0,1,.41,.042]]);
        });
        for(const s of sides){
          for(let i=0;i<3;i++){
            detail('tendon'+s+'-'+i,i===1?mat.flesh:mat.ironLight,(loft,wire)=>{
              for(let j=0;j<3;j++){
                const y=i*.65+j*.25,z=(j-1)*.39;
                wire([[0,0,0],[s*.56,-.44+y*.24,z],[s*1.23,-.88+y*.64,z+.16],
                  [s*1.71,-.63+y,z],[s*1.83,.17+y*.85,z-.15],[s*(1.89+j*.21),.55+y,z*.65,0]],j===1?.049:.028);
                wire([[0,-.48,0],[s*.34,-.93,z],[s*.47,-1.67,z-.1],[s*(.22+i*.18),-2.27+y*.27,z],[s*.82,-2.62+y*.3,z+.41,0]],.029);
              }
            },'nerve',[s*.24,1.34,-.22],unit,s*(i+1));
          }
        }
        add(mesh.sphere12,mat.veil,'core',[0,.1,0],[1.35,1.55,1.15]);
        break;
    }
    return p;
  }

  // Squelette avec pivots en espace de liaison. Chaque articulation
  // hérite de la matrice du parent, y compris les accessoires tenus en main.
  class EnemyRig {
    constructor(parts) {
      this.bones=[];
      const joint=(parent,x,y,z)=>{
        const bone={parent,x,y,z,world:mat4()};
        this.bones.push(bone);
        return bone;
      };
      this.pelvis=joint(null,0,0,0);
      const head=parts.find(p=>p.tag==='head');
      this.spine=joint(this.pelvis,0,(head?.basePosition.y||0)*.42,0);
      if(head)this.neck=joint(this.spine,head.basePosition.x,head.basePosition.y,head.basePosition.z);
      for(const p of parts){
        const {tag,basePosition:v,baseScale:s}=p;
        if(tag==='armL'||tag==='armR') p.bone=this[tag]??=joint(this.spine,v.x,v.y+s.y*.45,v.z);
        else if(tag==='legL'||tag==='legR') p.bone=this[tag]??=joint(this.pelvis,v.x,v.y+s.y*.48,v.z);
        else if(tag==='chain') p.bone=this.chain=joint(this.armR,.475,.774,.125);
        else if(tag==='head'||tag==='face'||tag==='mitre'||tag==='wheel'||tag==='crown') p.bone=this.neck;
        else p.bone=this.spine;
        if(p.mesh?.name?.startsWith('forearm-')||p.mesh?.name?.startsWith('confessor-sleeve')){
          this['elbow'+tag.at(-1)]=joint(p.bone,v.x,v.y-.012*s.y,v.z-.056*s.z);
        }else if(p.mesh?.name==='greave'){
          const knee=this['knee'+tag.at(-1)]=joint(p.bone,v.x,v.y+.017*s.y,v.z+.05*s.z);
          p.ankle=this['ankle'+tag.at(-1)]={x:v.x,y:v.y-.396*s.y,z:v.z,
            height:.104*s.y,width:s.x,knee,world:mat4(),position:new Vec3(),contact:new Vec3()};
          p.shoeMatrix=mat4();
        }else if(tag==='chain'||p.mesh?.name?.includes('dagger')||p.mesh?.name?.includes('gauntlet')){
          p.distal=this['elbow'+tag.at(-1)]||this.elbowR;
        }
        if(tag==='throat')this.hem=joint(this.spine,0,1.393,.288);
        if(tag==='veil'||tag==='cope'||tag==='robe'){
          // L’ourlet possède son propre pivot sous le col. Les poids sont
          // partagés entre la partie haute du buste et le bas du vêtement.
          this.hem=joint(this.pelvis,0,tag==='cope'?.81:1.393,0);
        }
        if(p.jointMatrix){
          p.anchor=p.ankle?.knee||(p.mesh.close.anchor==='jaw'?null:this[p.mesh.close.anchor]);
          // Les membranes et câbles sont rattachés au même os que la pièce,
          // mais leur racine conserve la pose de repos pendant son mouvement.
          if(p.anchor===p.bone)p.restMatrix=mat4FromTransform(mat4(),v,p.baseRotation,s);
        }
      }
    }
    pose(enemy,walk,strike,secondary,phase,stride,sink){
      const flying=enemy.config.flying, machine=enemy.quarter;
      const weight=enemy.boss?.53:enemy.type==='grinder'?.64:1;
      const bot=enemy.type==='sutured', cutter=enemy.type==='twin';
      const ready=cutter?.33:bot?.262:.108;
      const breath=Math.sin(enemy.age*2.7)*secondary;
      const stance=enemy.gait;
      // La largeur de la foulée suit la vitesse réellement atteinte.
      const sway=walk*.084*secondary, step=Math.sin(phase*2);
      const turn=Math.sin(enemy.age*1.4)*.12;
      const recoil=enemy.reaction;
      const kick=recoil.age<.42&&!enemy.game.settings?.reducedMotion?
        Math.exp(-recoil.age*10.4)*Math.sin(24*recoil.age)*recoil.power:0;
      const lateral=recoil.side*kick, axial=recoil.forward*kick;
      this.pelvis.yaw=sway+.06*stance.side*stride;
      this.pelvis.roll=walk*.023*secondary;
      this.spine.yaw=-sway*2.4+.12*lateral+.031*breath;
      // Les porteurs sans bras accusent le départ du trait dans le buste.
      const throwback=enemy.type==='choir'||enemy.type==='cherub'||enemy.type==='confessor'||enemy.type==='bell';
      const release=throwback?enemy.attackPulse*secondary:0;
      this.spine.pitch=(flying||machine?0:ready*.28+stride*.062)*weight-.126*release+
        (machine?0:breath*.017+step*.016*stride*secondary)+axial*.22;
      this.spine.roll=-(machine?0:.028*breath+.053*walk*secondary)-lateral*.24;
      if(this.neck){
        this.neck.yaw=turn*secondary+.16*lateral;
        this.neck.pitch=-this.spine.pitch*.71+(recoil.head?.57:.16)*axial
          +(bot?.133:cutter?.089:0)+breath*.017-.159*release;
        this.neck.roll=-this.spine.roll*.47+Math.sin(enemy.age*1.71)*.051*secondary-lateral*.41;
      }
      const press=enemy.pressSide||0;
      const lift=enemy.state==='pressWindup'?1.1*(1-enemy.stateTimer/enemy.windupDuration):0;
      const reach=enemy.state==='lunge'?1:0;
      for(let index=0;index<2;index++){
        const s=index?1:-1;
        const upper=index?this.armR:this.armL, elbow=index?this.elbowR:this.elbowL;
        const hip=index?this.legR:this.legL, knee=index?this.kneeR:this.kneeL;
        if(upper){
          const swing=s*walk*weight*(.58-.31*strike), grab=bot?(index?.404:.136):cutter?.36:.083;
          upper.pitch=(machine?s*walk*.12:swing-grab+ready*.77+.046*breath)-strike-(press===s?lift:0)+
            (axial+s*lateral)*.33;
          upper.roll=s*((machine?.018:.133+ready*.14)+.058*stride+.21*Math.abs(kick)+.061*strike);
          upper.yaw=s*(-ready*1.35+.053*breath+.048*stride);
          if(elbow){
            const fold=(cutter?.631:bot?(index?.493:.713):enemy.type==='hookbearer'&&index?.093:.281);
            elbow.pitch=-fold-.046*breath-Math.max(0,-swing)*.44-.17*strike+.147*reach-.23*Math.abs(kick);
            elbow.roll=-s*(cutter?.138:.057);
          }
        }
        if(enemy.type==='confessor'&&elbow){
          // Deux doigts lancent la Sentence. Le bras opposé retient le poids du chapelet.
          upper.pitch=-.087+s*.157*walk+.039*breath-(index?1.17:.33)*strike+axial*.28;
          upper.roll=s*(.11+.138*strike);
          upper.yaw=-s*.131;
          elbow.pitch=index?-.32-.27*strike:-.171-.147*strike;
          elbow.roll=-s*(.057+strike*.094);
        }
        if(kick&&recoil.part===(index?'armR':'armL')&&elbow){
          upper.pitch-=axial*.471;
          upper.roll+=s*.417*Math.abs(kick);
          elbow.pitch-=Math.abs(kick)*.542;
        }
        if(!hip)continue;
        if(!knee){
          hip.pitch=enemy.exposureTimer>0?0:-s*walk*.188;
          continue;
        }
        // Un demi-cycle au sol, l'autre en retour. Le pied en appui avance
        // à l'inverse du déplacement du corps, avec flexion du genou sur la rampe.
        const t=(phase/Math.PI+index)%2;
        const ground=t<1, v=ground?t:t-1;
        const arc=ground?0:Math.sin(Math.PI*v);
        const swing=ground?1-2*v:2*v*v*(3-2*v)-1;
        const span=hip.y, ankle=index?this.ankleR:this.ankleL;
        const stagger=recoil.part===(index?'legR':'legL')?kick:0;
        const dz=span*(.381*swing*stride*stance.forward+.051*s+.161*stagger*recoil.forward);
        const dx=span*(.047*s+.281*swing*stride*stance.side);
        const groundY=enemy.game.arena?.sector?.floorHeight;
        let slope=0;
        if(groundY){
          const x=enemy.position.x,z=enemy.position.z,C=Math.cos(enemy.yaw),S=Math.sin(enemy.yaw);
          const scale=Math.max(.01,enemy.visualScale);
          slope=(groundY(x+scale*((hip.x+dx)*C+dz*S),z+scale*(dz*C-(hip.x+dx)*S))-groundY(x,z))/scale;
        }
        const liftY=span*(arc*stride*(.193+.036*stance.speed)+.109*Math.abs(stagger));
        ankle.lift=liftY;
        ankle.pitch=arc*stride*(.298-.435*v)*secondary;
        const down=Math.max(span*.43,span-ankle.y-sink-liftY-slope);
        const thigh=hip.y-knee.y, shin=knee.y-ankle.y;
        const d2=down*down+dz*dz+dx*dx;
        const flex=Math.acos(clamp((d2-thigh*thigh-shin*shin)/(2*thigh*shin),-.31,1));
        hip.pitch=-Math.atan2(dz,down)-Math.atan2(shin*Math.sin(flex),thigh+shin*Math.cos(flex));
        hip.roll=Math.atan2(dx,down)-this.pelvis.roll;
        hip.yaw=s*.094+stance.side*.198*stride;
        knee.pitch=flex;
      }
      if(this.hem){
        const trailing=enemy.type==='twin';
        const i=enemy.age*(trailing?3.16:2.33);
        const drift=Math.sin(i-1.11);
        const follow=Math.sin(i*1.7-.64);
        this.hem.yaw=(sway*-.41+drift*.056+follow*.029-.176*lateral)*secondary;
        this.hem.pitch=(.018*drift+.029*follow+(trailing?.174:.082)*stride+.034*strike+.07*axial)*secondary;
        this.hem.roll=(.024*Math.sin(i+.78)+.084*lateral+.061*stride*stance.side)*secondary;
        if(bot){
          // Les bandes se soulèvent au départ du coup puis retombent sur le torse.
          this.hem.pitch=-Math.max(0,.034+.037*follow+.083*stride+.094*strike-.075*axial)*secondary;
          this.hem.roll+=.059*walk*secondary;
        }
      }
      if(this.chain)this.chain.pitch=-this.armR.pitch+walk*.16;
      for(const bone of this.bones){
        const {x,y,z}=bone;
        const m=enemy.localTransform.set(0,0,0,bone.pitch||0,bone.yaw||0,bone.roll||0).updateMatrix();
        m[12]=x-m[0]*x-m[4]*y-m[8]*z;
        m[13]=y-m[1]*x-m[5]*y-m[9]*z;
        m[14]=z-m[2]*x-m[6]*y-m[10]*z;
        mat4Multiply(bone.world,bone.parent?.world||enemy.rootTransform.matrix,m);
      }
      if(this.ankleL){
        this.plant(enemy,this.ankleL,this.legL);
        this.plant(enemy,this.ankleR,this.legR);
      }
    }
    plant(enemy,ankle,hip){
      // Base orthonormée du sol à l'appui. Une pente transversale incline
      // le talon aussi bien qu'une pente dans le sens de la marche.
      const k=ankle.knee.world,m=ankle.world,scale=enemy.visualScale;
      const pivot=M.transformPointMat4(ankle.position,ankle,k);
      const x=pivot.x,z=pivot.z,terrain=enemy.game.arena?.sector?.floorHeight;
      const yaw=enemy.yaw+hip.yaw+this.pelvis.yaw;
      const c=Math.cos(yaw),s=Math.sin(yaw);
      const eps=Math.max(.08,ankle.width*.47*scale);
      const dx=terrain?(terrain(x+eps,z)-terrain(x-eps,z))/(eps*2):0;
      const dz=terrain?(terrain(x,z+eps)-terrain(x,z-eps))/(eps*2):0;
      const g=dx*c-dz*s,inv=1/Math.sqrt(1+g*g);
      const xx=c*inv,xy=g*inv,xz=-s*inv;
      const norm=1/Math.sqrt(1+dx*dx+dz*dz);
      const nx=-dx*norm,ny=norm,nz=-dz*norm;
      const zx=xy*nz-xz*ny,zy=xz*nx-xx*nz,zz=xx*ny-xy*nx;
      const co=Math.cos(ankle.pitch),si=Math.sin(ankle.pitch);
      m[0]=scale*xx;m[1]=scale*xy;m[2]=scale*xz;
      m[4]=scale*(nx*co+zx*si);m[5]=scale*(ny*co+zy*si);m[6]=scale*(nz*co+zz*si);
      m[8]=scale*(zx*co-nx*si);m[9]=scale*(zy*co-ny*si);m[10]=scale*(zz*co-nz*si);
      const floor=terrain?terrain(x,z):enemy.position.y;
      const emerge=enemy.rootTransform.position.y-enemy.position.y+enemy.sink*scale;
      const target=floor+emerge+scale*(ankle.lift+ankle.height/norm);
      // Corriger le résidu de la cinématique inverse le long du mollet.
      // L'origine du genou reste fixe. La botte reste soudée à la cheville.
      const stretch=(target-pivot.y)/(ankle.knee.y-ankle.y);
      k[5]-=stretch;k[13]+=stretch*ankle.knee.y;
      pivot.y=target;
      m[12]=x-m[0]*ankle.x-m[4]*ankle.y-m[8]*ankle.z;
      m[13]=target-m[1]*ankle.x-m[5]*ankle.y-m[9]*ankle.z;
      m[14]=z-m[2]*ankle.x-m[6]*ankle.y-m[10]*ankle.z;
      ankle.contact.set(x,floor,z);
    }
  }

  class Enemy {
    constructor(game,type,position,options={}) {
      this.game=game;
      this.type=type;
      this.quarter=Object.hasOwn(quarterBosses,type);
      this.config=this.quarter?quarterBosses[type]:D.ENEMIES[type];
      if(this.quarter){
        this.exposureTimer=0;
        this.previousTrace=[];
        this.warnings=[];
        this.quarterHint=type==='clock'?'Visez le cadran':'Visez la soupape';
        if(type==='foreman'){
          this.jackSize=new Vec3(.64,1.48,.66);
          this.pressSide=-1;
        }
        this.warningTransform=new Transform();
        this.warningMaterials={
          future:new Material({color:0xffae51,emissive:0xff5d11}),
          timer:new Material({color:0xffecba,emissive:0xfdeaaf}),
          memory:new Material({color:0xa2e9ff,emissive:0x42c7f5}),
          exposed:new Material({color:0xbcfff0,emissive:0x3ae7ca})
        };
      }
      this.position=position.clone();
      this.velocity=new Vec3();
      // Une étude du Codex ne prélève aucun tirage de la simulation.
      this.yaw=options.exhibit?0:Math.random()*Math.PI*2;
      this.age=options.exhibit?1.2:Math.random()*10;
      this.patina=options.exhibit?0:this.age*.1;
      this.spawnTimer=options.instant?0:1.15;
      this.attackTimer=options.exhibit?1:randRange(.2,1);
      this.abilityTimer=options.exhibit?2:randRange(1.5,this.config.abilityCooldown||4);
      this.soundTimer=options.exhibit?6:randRange(2,6);
      this.stunTimer=0;
      this.slowTimer=0;
      this.slowAmount=0;
      this.buffTimer=0;
      this.hitFlash=0;
      this.attackPulse=0;
      this.state='seek';
      this.stateTimer=0;
      this.chargeDirection=new Vec3();
      this.teleportAlpha=1;
      this.alive=true;
      this.elite=Boolean(options.elite);
      this.boss=Boolean(this.config.boss);
      this.objectiveMarked=Boolean(options.marked);
      this.summonedByBoss=Boolean(options.summonedByBoss);
      this.wave=game.wave;
      const scaleHealth=1+Math.max(0,game.wave-1)*.085+(this.boss?Math.max(0,game.wave-5)*.06:0);
      const eliteHealth=this.elite?(game.currentModifier?.eliteHealth||1)*1.45:1;
      this.maxHealth=Math.round(this.config.health*game.difficulty.enemyHealth*scaleHealth*eliteHealth);
      this.health=this.maxHealth;
      this.damage=this.config.damage*game.difficulty.enemyDamage*(1+Math.max(0,game.wave-1)*.025)*(game.currentModifier?.enemyDamage||1)*(this.elite?1.22:1);
      this.speed=this.config.speed*game.difficulty.speed*(game.currentModifier?.enemySpeed||1)*(this.elite?1.1:1);
      this.radius=this.config.radius*(this.elite?1.08:1);
      this.height=this.config.height*(this.elite?1.08:1);
      this.materials=palette(this.config,this.elite,this.boss);
      this.contrastMaterials=null;
      this.parts=buildEnemyVisual(this);
      this.nextDetail=0;
      this.rig=new EnemyRig(this.parts);
      this.gait={phase:this.age%(2*Math.PI),forward:1,side:0,speed:0,tracked:false};
      this.reaction={side:0,forward:0,power:0,age:1,head:false,part:null};
      this.headParts=this.parts.filter(part=>part.tag==='head'||part.tag==='choirHead');
      this.bodyParts=this.parts.filter(part=>part.tag==='torso'||part.tag==='body'||part.tag==='core');
      this.hitVolumes=hitVolumes(this);
      this.rootMatrix=mat4();
      this.rootTransform=new Transform();
      this.localTransform=new Transform();
      this.worldMatrix=mat4();
      this.phase=0;
      this.lastHitZone='body';
      this.dropChance = this.elite ? .4 : .16;
      const ground = game.arena?.floorHeight?.(this.position.x,this.position.z);
      if(this.config.flying&&!options.exhibit) this.position.y=(ground ?? 0)+randRange(3.2,5.2);
      else if(ground !== undefined) this.position.y=ground;
      this.bossPhase=1;
      this.summonTimer=8;
      this.burnTimer=0;
      this.burnDps=0;
      this.burnTick=.25;
      this.watchdogTimer=0;
      this.stuckTimer=0;
      this.watchdogPosition=this.position.clone();
    }

    update(dt) {
      if(!this.alive) return;
      this.age+=dt;
      this.reaction.age+=dt;
      this.attackTimer-=dt;
      this.abilityTimer-=dt;
      this.soundTimer-=dt;
      this.stunTimer=Math.max(0,this.stunTimer-dt);
      this.slowTimer=Math.max(0,this.slowTimer-dt);
      if(this.slowTimer<=0)this.slowAmount=0;
      this.buffTimer=Math.max(0,this.buffTimer-dt);
      this.hitFlash=Math.max(0,this.hitFlash-dt*6);
      this.attackPulse=Math.max(0,this.attackPulse-dt*3.5);
      if(this.burnTimer>0){
        this.burnTimer=Math.max(0,this.burnTimer-dt);
        this.burnTick-=dt;
        if(this.burnTick<=0){
          this.burnTick=.25;
          this.takeDamage(this.burnDps*.25,{zone:'body',headMultiplier:1,source:'purifier_burn',stun:.02});
          if(!this.alive)return;
          this.game.particles.burst(new Vec3(this.position.x,this.config.flying?this.position.y:this.position.y+this.height*.55,this.position.z),{count:3,color:0x70f5e8,speedMin:.1,speedMax:.8,sizeMin:.025,sizeMax:.065,lifeMin:.1,lifeMax:.28,gravity:-.2});
        }
      }
      if(this.spawnTimer>0){
        this.spawnTimer-=dt;
        if(chance(dt*7)) this.game.particles.spawn({position:new Vec3(this.position.x,this.position.y+randRange(.1,this.height),this.position.z),velocity:new Vec3(randRange(-.3,.3),randRange(.5,1.8),randRange(-.3,.3)),color:this.config.emissive,size:.12,life:.7,gravity:-.5});
        return;
      }
      if(this.stunTimer>0){this._advanceStride(dt,0,0);return;}
      const player=this.game.player;
      if(player.dead) return;
      const toPlayer=_vA.copy(player.position).sub(this.position);
      const distanceXZ=toPlayer.lengthXZ();
      const dir=distanceXZ>.001?toPlayer.clone().normalizeXZ():new Vec3(0,0,1);
      // La capsule cesse d'agir dès la sortie du champ. Vesper conserve son propre délai.
      const slow=1-Math.max(this.slowTimer>0?this.slowAmount:0, this.game.weapons?.confines?.(this) ? .58 : 0);
      const buff=this.buffTimer>0?1.25:1;
      let moveSpeed=this.speed*slow*buff*(this.boss&&this.health/this.maxHealth<.33?1.28:1);
      if(this.game.currentModifier?.id==='vigil' && !this.boss && !this.config.flying && this.state==='seek'){
        // Le regard agit sur la poursuite, jamais sur une charge déjà annoncée.
        const facing=-dir.dot(this.game.camera.forward);
        moveSpeed*=facing>.86 ? .65 : facing<-.5 ? 1.24 : 1;
      }

      if(this.soundTimer<=0 && distanceXZ<18){
        this.soundTimer=randRange(4,9);
        this.game.audio.enemy(this.type==='bell'?'bell':this.type==='hookbearer'?'hook':'growl',this.position,player.position,this.game.camera.yaw);
      }

      if(this.config.corruptionAura>0){
        const auraRange=this.boss?14:(this.type==='choir'?12:7);
        if(distanceXZ<auraRange) player.addCorruption(this.config.corruptionAura*dt*(1-distanceXZ/auraRange+.2));
      }

      const startX=this.position.x,startZ=this.position.z;
      if(this.quarter)this._updateQuarter(dt,dir,distanceXZ,moveSpeed);
      else if(this.type==='archdeacon') this._updateArchdeacon(dt,dir,distanceXZ,moveSpeed);
      else if(this.boss){ this._updateBoss(dt,dir,distanceXZ,moveSpeed); }
      else if(this.type==='cherub') this._updateCherub(dt,dir,distanceXZ,moveSpeed);
      else if(this.type==='confessor') this._updateRanged(dt,dir,distanceXZ,moveSpeed,'confessor');
      else if(this.type==='hookbearer') this._updateHookbearer(dt,dir,distanceXZ,moveSpeed);
      else if(this.type==='grinder') this._updateGrinder(dt,dir,distanceXZ,moveSpeed);
      else if(this.type==='flayed') this._updateFlayed(dt,dir,distanceXZ,moveSpeed);
      else if(this.type==='bell') this._updateBell(dt,dir,distanceXZ,moveSpeed);
      else if(this.type==='twin') this._updateTwin(dt,dir,distanceXZ,moveSpeed);
      else if(this.type==='choir') this._updateChoir(dt,dir,distanceXZ,moveSpeed);
      else this._updateMelee(dt,dir,distanceXZ,moveSpeed);

      if(!this.config.flying){
        this.position.addScaled(this.velocity,dt);
        this.game.arena.resolvePosition(this.position,this.radius);
        if(this.game.arena.sector?.floorHeight) this.position.y=this.game.arena.floorHeight(this.position.x,this.position.z);
      }
      this.velocity.x=damp(this.velocity.x,0,5,dt);
      this.velocity.z=damp(this.velocity.z,0,5,dt);
      this._advanceStride(dt,this.position.x-startX,this.position.z-startZ);
      const desiredYaw=Math.atan2(dir.x,dir.z);
      this.yaw+=deltaAngle(this.yaw,desiredYaw)*Math.min(1,dt*(this.state==='charge'?2:5));
    }

    _seek(dir,speed,weight=1){
      this.velocity.x=damp(this.velocity.x,dir.x*speed,5*weight,1/60);
      this.velocity.z=damp(this.velocity.z,dir.z*speed,5*weight,1/60);
    }
    _move(dir,speed,dt,rate=6){
      this.velocity.x=damp(this.velocity.x,dir.x*speed,rate,dt);
      this.velocity.z=damp(this.velocity.z,dir.z*speed,rate,dt);
    }
    _hasContactLine() {
      const player=this.game.player;
      const origin=new Vec3(this.position.x,this.position.y+Math.min(this.height*.55,1.4),this.position.z);
      const target=new Vec3(player.position.x,player.position.y+1.05,player.position.z);
      return !this.game.arena.lineBlocked(origin,target);
    }
    _melee(distanceXZ) {
      if(distanceXZ<=this.config.attackRange+this.game.player.radius && this.attackTimer<=0){
        if(!this._hasContactLine())return false;
        this.attackTimer=this.config.attackCooldown * (this.buffTimer > 0 ? .75 : 1);
        this.attackPulse=1;
        this.game.damagePlayer(this.damage,this.position,this.type === 'choir' ? .035 : .012);
        return true;
      }
      return false;
    }
    _updateMelee(dt,dir,distance,speed){
      this._move(dir,speed,dt);
      this._melee(distance);
    }
    _updateHookbearer(dt,dir,distance,speed){
      if(distance>5.5) this._move(dir,speed,dt); else this._move(_vB.set(-dir.z,0,dir.x),speed*.35,dt);
      if(this.abilityTimer<=0 && distance>3.5 && distance<this.config.abilityRange && !this.game.arena.lineBlocked(new Vec3(this.position.x,this.position.y+1.7,this.position.z),this.game.camera.position)){
        this.abilityTimer=this.config.abilityCooldown;
        this.game.spawnEnemyProjectile(this,'hook',this.game.camera.position,22,this.damage*.65);
        this.attackPulse=1;
      } else this._melee(distance);
    }
    _updateCherub(dt,dir,distance,speed){
      const targetY=this.game.player.position.y+3.4+Math.sin(this.age*1.4+this.phase)*1.0;
      this.position.y=Math.max((this.game.arena.floorHeight?.(this.position.x,this.position.z) ?? 0)+1.4,damp(this.position.y,targetY,2.2,dt));
      const tangent=_vB.set(-dir.z,0,dir.x).scale(Math.sin(this.age*.8+this.position.x)*.75);
      const desired=_vC.copy(dir).scale(distance>9?1:distance<5?-1:.1).add(tangent).normalizeXZ();
      this.position.addScaled(desired,speed*dt);
      this.game.arena.resolvePosition(this.position,this.radius);
      if(this.attackTimer<=0 && distance<18){
        this.attackTimer=this.config.attackCooldown;
        this.game.spawnEnemyProjectile(this,'bone',this.game.camera.position,14,this.damage);
        this.attackPulse=1;
      }
    }
    _updateRanged(dt,dir,distance,speed,type){
      if(distance>15) this._move(dir,speed,dt);
      else if(distance<8) this._move(_vB.copy(dir).scale(-1),speed*.8,dt);
      else this._move(_vB.set(-dir.z,0,dir.x),speed*.35*Math.sin(this.age),dt);
      if(this.attackTimer<=0 && distance<this.config.attackRange && !this.game.arena.lineBlocked(new Vec3(this.position.x,this.position.y+1.6,this.position.z),this.game.camera.position)){
        this.attackTimer=this.config.attackCooldown * (this.buffTimer > 0 ? .72 : 1);
        this.game.spawnEnemyProjectile(this,type==='confessor'?'sentence':'bolt',this.game.camera.position,type==='confessor'?19:14,this.damage);
        this.attackPulse=1;
      }
    }
    _updateGrinder(dt,dir,distance,speed){
      if(this.state==='windup'){
        this.stateTimer-=dt; this.velocity.scale(.75);
        if(this.stateTimer<=0){this.state='charge';this.stateTimer=1.25;this.chargeDirection.copy(dir);this.game.audio.enemy('scream',this.position,this.game.player.position,this.game.camera.yaw);}
      }else if(this.state==='charge'){
        this.stateTimer-=dt;
        this._move(this.chargeDirection,speed*5.2,dt,18);
        if(distance<this.radius+this.game.player.radius+1 && this._hasContactLine()){this.game.damagePlayer(this.damage*1.35,this.position,.02);this.stateTimer=0;}
        if(this.stateTimer<=0){this.state='seek';this.abilityTimer=this.config.abilityCooldown;}
      }else{
        this._move(dir,speed,dt);
        if(this.abilityTimer<=0 && distance>5 && distance<this.config.abilityRange){this.state='windup';this.stateTimer=.85;this.attackPulse=1;}
        this._melee(distance);
      }
    }
    _updateFlayed(dt,dir,distance,speed){
      if(this.state==='lungeWindup'){
        this.stateTimer-=dt;this.velocity.scale(.62);this.attackPulse=1;
        if(this.stateTimer<=0){this.state='lunge';this.stateTimer=.58;this.chargeDirection.copy(dir);this.game.audio.enemy('scream',this.position,this.game.player.position,this.game.camera.yaw);}
      }else if(this.state==='lunge'){
        this.stateTimer-=dt;this._move(this.chargeDirection,speed*3.35,dt,18);
        if(distance<this.radius+this.game.player.radius+.8 && this._hasContactLine()){
          this.game.damagePlayer(this.damage*1.28,this.position,.028);
          this.game.player.slow(.35,1.1);
          this.stateTimer=0;
        }
        if(this.stateTimer<=0){this.state='seek';this.abilityTimer=this.config.abilityCooldown;}
      }else{
        const tangent=_vB.set(-dir.z,0,dir.x).scale(Math.sin(this.age*1.35)*.22);
        this._move(_vC.copy(dir).add(tangent).normalizeXZ(),speed,dt,7);
        if(this.abilityTimer<=0&&distance>3.8&&distance<this.config.abilityRange){this.state='lungeWindup';this.stateTimer=.48;}
        this._melee(distance);
      }
    }
    _updateBell(dt,dir,distance,speed){
      if(distance>13)this._move(dir,speed,dt); else if(distance<7)this._move(_vB.copy(dir).scale(-1),speed*.7,dt); else this._move(_vB.set(-dir.z,0,dir.x),speed*.18,dt);
      if(this.abilityTimer<=0){
        this.abilityTimer=this.config.abilityCooldown;
        this.attackPulse=1;
        this.game.audio.enemy('bell',this.position,this.game.player.position,this.game.camera.yaw);
        for(const enemy of this.game.enemies){if(enemy!==this && enemy.position.distanceToXZ(this.position)<this.config.abilityRange)enemy.buffTimer=Math.max(enemy.buffTimer,4.2);}
        if(distance<this.config.abilityRange)this.game.player.addCorruption(.065);
        this.game.spawnAbilityRing(this.position,0xd68d43,this.config.abilityRange);
      }
      this._melee(distance);
    }
    _updateTwin(dt,dir,distance,speed){
      if(this.state==='vanish'){
        this.stateTimer-=dt;this.teleportAlpha=clamp(this.stateTimer/.55,0,1);this.velocity.scale(.5);
        if(this.stateTimer<=0){
          const player=this.game.player, behind=new Vec3(-Math.sin(this.game.camera.yaw),0,Math.cos(this.game.camera.yaw));
          this.position.copy(player.position).addScaled(behind,randRange(2.3,3.6));this.game.arena.resolvePosition(this.position,this.radius);
          this.state='appear';this.stateTimer=.35;this.teleportAlpha=0;
        }
      }else if(this.state==='appear'){
        this.stateTimer-=dt;this.teleportAlpha=1-clamp(this.stateTimer/.35,0,1);
        if(this.stateTimer<=0){this.state='seek';this.abilityTimer=this.config.abilityCooldown;}
      }else{
        const tangent=_vB.set(-dir.z,0,dir.x).scale(Math.sin(this.age*2.1)*.55);
        this._move(_vC.copy(dir).add(tangent).normalizeXZ(),speed,dt,8);
        if(this.abilityTimer<=0 && distance>4 && distance<12){this.state='vanish';this.stateTimer=.55;this.attackPulse=1;}
        this._melee(distance);
      }
    }
    _updateChoir(dt,dir,distance,speed){
      this.position.y=damp(this.position.y,(this.game.arena.floorHeight?.(this.position.x,this.position.z) ?? 0)+4+Math.sin(this.age*1.2)*.75,1.7,dt);
      const tangent=_vB.set(-dir.z,0,dir.x).scale(.8);
      const desired=_vC.copy(dir).scale(distance > 12 ? .65 : (distance < 7 ? -.5 : .05)).add(tangent).normalizeXZ();
      this.position.addScaled(desired,speed*dt);
      this.game.arena.resolvePosition(this.position,this.radius);
      if(this.attackTimer<=0 && distance<20){
        this.attackTimer=this.config.attackCooldown;
        this.game.spawnEnemyProjectile(this,'corruption',this.game.camera.position,11,this.damage);
        this.attackPulse=1;
      }
    }
    // La console peut prolonger une ouverture naturelle ou interrompre
    // immédiatement une frappe annoncée. Aucun dégât retardé ne subsiste.
    expose(seconds=6){
      if(!this.quarter||!this.alive||!(seconds>0)||!Number.isFinite(seconds))return false;
      this.exposureTimer+=seconds;
      this.state='exposed';
      this.velocity.set(0,0,0);
      this.warnings.length=0;
      this.quarterHint=this.type==='foreman'?'Piston bloqué · visez les vérins':'Lecture ouverte · visez le cadran';
      this.game.ui.subtitle(this.quarterHint,Math.min(seconds,3));
      this.game.spawnAbilityRing(this.position,0x53ffdb,2.4,.6);
      return true;
    }

    _updateQuarter(dt,dir,distance,speed){
      this.bossPhase=this.health>this.maxHealth*.66?1:this.health>this.maxHealth*.33?2:3;
      if(this.exposureTimer>0){
        this.exposureTimer=Math.max(0,this.exposureTimer-dt);
        if(this.exposureTimer===0){
          this.state='seek';
          this.abilityTimer=this.config.abilityCooldown;
          this.quarterHint=this.bossPhase===1?(this.type==='foreman'?'Visez la soupape':'Visez le cadran'):
            this.type==='foreman'?'Détournez la fonte':'Activez le contretemps';
        }
        return;
      }
      if(this.warnings.length){
        this.stateTimer-=dt;
        if(this.stateTimer<=0)this._quarterImpact();
        return;
      }
      this._move(dir,distance>this.config.attackRange?speed:0,dt);
      this._melee(distance);
      if(this.abilityTimer<=0&&distance<=this.config.abilityRange&&this._hasContactLine()){
        this.velocity.set(0,0,0);
        this.beat=0;
        this.patternPhase=this.bossPhase;
        this.trace=[];
        this._quarterMark();
      }
    }

    _quarterMark(){
      const press=this.type==='foreman', player=this.game.player.position;
      this.state=press?'pressWindup':'punchWindup';
      this.stateTimer=this.windupDuration=press?(this.beat?1.18:1.55):1.23-this.patternPhase*.1;
      this.warnings.length=0;
      if(press){
        this.pressSide=this.pressSide===1?-1:1;
        const alongZ=Math.abs(player.z-this.position.z)>=Math.abs(player.x-this.position.x);
        const offset=this.pressSide*.55;
        const x=player.x+(alongZ?Math.sign(player.z-this.position.z)*offset:0);
        const z=player.z-(alongZ?0:Math.sign(player.x-this.position.x)*offset);
        this.warnings.push({x,z,rx:alongZ?2.12:4.7,rz:alongZ?4.7:2.12});
        this.quarterHint=this.beat?'Seconde presse · quittez les bandes':'Presse levée · sortez du cadre';
      }else{
        const mark={x:player.x,z:player.z,radius:1.95};
        this.trace.push(mark);
        this.warnings.push(mark);
        const echo=this.previousTrace[this.beat];
        if(this.patternPhase===3&&echo)this.warnings.push({...echo,echo:true});
        this.quarterHint='Poinçon '+(this.beat+1)+'/3 · '+(this.warnings.length===2?'évitez cercle et hachures':'quittez le cercle');
      }
      // À proximité des murs, sacrifier le rappel puis réduire la zone.
      // Si aucune sortie n’est possible, l’automate se grippe sans frapper.
      if(this.warnings.length>1&&!this._hasExit()){
        this.warnings.pop();
        this.quarterHint='Poinçon '+(this.beat+1)+'/3 · quittez le cercle';
      }
      const mark=this.warnings[0];
      if(!this._hasExit()){
        if(press){mark.rx*=.66;mark.rz*=.66;}
        else mark.radius=1.35;
        if(!this._hasExit()){this.expose(3);return;}
      }
      this.game.ui.subtitle(this.quarterHint,this.windupDuration);
      this.game.audio.enemy('bell',this.position,player,this.game.camera.yaw);
    }

    _hasExit(){
      const {arena,player}=this.game, start=player.position;
      // Échantillonner la trajectoire entière, volume du joueur inclus.
      // 3,2 m en moins d’une seconde à la marche, sans esquive obligatoire.
      const probe=new Vec3();
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8,dx=Math.sin(a)*.2,dz=Math.cos(a)*.2;
        for(let step=1;step<=16;step++){
          probe.set(start.x+dx*step,start.y,start.z+dz*step);
          if(arena._positionClear&&!arena._positionClear(probe,player.radius))break;
          if(!this.warnings.some(mark=>marked(mark,probe,.4)))return true;
        }
      }
      return false;
    }

    _quarterImpact(){
      const press=this.type==='foreman';
      this.attackPulse=1;
      for(const mark of this.warnings){
        const point=new Vec3(mark.x,0,mark.z);
        this.game.spawnAbilityRing(point,mark.echo?0x68c8ff:0xff7531,mark.radius||1.7,.3);
        this.game.audio.playAt?.(press?'explosion':'bell',point);
      }
      // Un seul impact même au croisement de la mémoire et du marquage.
      const struck=this.warnings.find(mark=>marked(mark,this.game.player.position));
      if(struck)this.game.damagePlayer(this.damage,new Vec3(struck.x,0,struck.z),.018);
      this.warnings.length=0;
      this.beat++;
      const count=press?(this.patternPhase===3?2:1):3;
      if(this.beat<count&&!this.game.player.dead){this._quarterMark();return;}
      if(!press)this.previousTrace=this.trace;
      this.expose(press?2.45:3.15);
    }

    _drawWarnings(renderer){
      const shape=this.warningTransform;
      const progress=clamp(1-this.stateTimer/this.windupDuration,0,1);
      const mats=this.warningMaterials;
      function stripe(x,z,w,d,m){
        shape.set(x,.064,z,0,0,0,w,.066,d);
        renderer.draw(renderer.meshes.cube,shape.updateMatrix(),m);
      }
      for(const mark of this.warnings){
        const {x,z,rx,rz,radius,echo}=mark;
        if(radius){
          if(echo){
            for(let i=-4;i<=4;i++){
              const dz=radius*i/5;
              stripe(x,z+dz,Math.sqrt(radius*radius-dz*dz)*2,.089,mats.memory);
            }
          }else{
            shape.set(x,.071,z,0,0,0,radius*2,.24,radius*2);
            renderer.draw(renderer.meshes.torusLow,shape.updateMatrix(),mats.future);
            const inner=radius*2*(1-progress);
            if(inner>.15){
              shape.set(x,.077,z,0,0,0,inner,.22,inner);
              renderer.draw(renderer.meshes.torusLow,shape.updateMatrix(),mats.timer);
            }
          }
        }else{
          for(const s of [-1,1]){
            stripe(x+rx*s,z,.106,rz*2,mats.future);
            stripe(x,z+rz*s,rx*2,.106,mats.future);
            if(rx<rz)stripe(x+s*rx*(1-progress),z,.17,rz*2,mats.timer);
            else stripe(x,z+s*rz*(1-progress),rx*2,.17,mats.timer);
          }
        }
      }
    }

    _updateBoss(dt,dir,distance,speed){
      const ratio=this.health/this.maxHealth;
      const phase=ratio>.66?1:ratio>.33?2:3;
      if(phase!==this.bossPhase){
        this.bossPhase=phase;
        this.game.ui.announce('PHASE DU GARDIEN',phase===2?'LES CHAÎNES S’ÉVEILLENT':'LA COURONNE SE BRISE',phase===2?'Le Nexus réclame des renforts.':'Le Gardien entre en frénésie.',2.5);
        this.game.spawnAbilityRing(this.position,0xf02f3a,12);
        this.game.audio.boss();
        if(phase===2){
          if(this.game.spawnBossAdd)this.game.spawnBossAdd('hookbearer',this,{elite:true});else this.game.spawnEnemy('hookbearer',null,{elite:true});
        }
        if(phase===3){
          if(this.game.spawnBossAdd){this.game.spawnBossAdd('twin',this);this.game.spawnBossAdd('twin',this);}
          else {this.game.spawnEnemy('twin');this.game.spawnEnemy('twin');}
        }
      }
      this.summonTimer-=dt;
      if(this.state==='slamWindup'){
        this.stateTimer-=dt;this.velocity.scale(.6);
        if(this.stateTimer<=0){
          // Référence conservée : Gardien standard, difficulté instable, vague 5 (facteur 1.1).
          // Les facteurs difficulté/vague/anomalie/élite sont déjà présents une seule fois dans damage.
          this.game.bossSlam(this.position,this.bossPhase,this.damage/(this.config.damage*1.1));
          this.state='seek';this.abilityTimer=5.8-this.bossPhase*.7;
        }
      }else if(this.state==='charge'){
        this.stateTimer-=dt;this._move(this.chargeDirection,speed*4.1,dt,18);
        if(distance<2.8 && this._hasContactLine()){this.game.damagePlayer(this.damage*1.35,this.position,.045);this.stateTimer=0;}
        if(this.stateTimer<=0){this.state='seek';this.abilityTimer=4.5;}
      }else{
        this._move(dir,speed,dt,7);
        this._melee(distance);
        if(this.abilityTimer<=0){
          if(distance>8 && chance(.42)){this.state='charge';this.stateTimer=1.4;this.chargeDirection.copy(dir);}
          else {this.state='slamWindup';this.stateTimer=.9;this.attackPulse=1;this.game.telegraphBossSlam?.(this);}
        }
      }
      if(this.bossPhase>=2 && this.summonTimer<=0){
        this.summonTimer=this.bossPhase===3?7:10;
        const count=this.bossPhase===3?3:2;
        for(let i=0;i<count;i++){
          const type=pick(this.bossPhase===3?['sutured','hookbearer','cherub','twin']:['sutured','hookbearer','cherub']);
          if(this.game.spawnBossAdd)this.game.spawnBossAdd(type,this);else this.game.spawnEnemy(type);
        }
      }
    }
    _updateArchdeacon(dt,dir,distance,speed){
      const ratio=this.health/this.maxHealth;
      const phase=ratio>.66?1:ratio>.33?2:3;
      if(phase!==this.bossPhase){
        this.bossPhase=phase;
        this.game.ui.announce('LITURGIE NERVEUSE',phase===2?'LE RÉSEAU SE DÉPLOIE':'L’ARCHIDIACRE SE DÉCHAÎNE',phase===2?'Des relais psychiques franchissent le voile.':'Les nerfs du Nexus ciblent toute l’arène.',2.7);
        this.game.spawnAbilityRing(this.position,0xdf55a7,13);
        this.game.audio.boss();
        if(phase===2){
          if(this.game.spawnBossAdd){this.game.spawnBossAdd('choir',this);this.game.spawnBossAdd('flayed',this,{elite:true});}
          else {this.game.spawnEnemy('choir');this.game.spawnEnemy('flayed',null,{elite:true});}
        }
        if(phase===3){
          if(this.game.spawnBossAdd){this.game.spawnBossAdd('twin',this);this.game.spawnBossAdd('confessor',this,{elite:true});}
          else {this.game.spawnEnemy('twin');this.game.spawnEnemy('confessor',null,{elite:true});}
        }
      }
      this.position.y=damp(this.position.y,4.8+Math.sin(this.age*1.15)*.65,2.1,dt);
      const tangent=_vB.set(-dir.z,0,dir.x).scale(phase===3?1.1:.75);
      const radial=distance>17?1:distance<10?-.8:.05;
      const desired=_vC.copy(dir).scale(radial).add(tangent).normalizeXZ();
      this.position.addScaled(desired,speed*dt*(phase===3?1.22:1));
      this.game.arena.resolvePosition(this.position,this.radius);

      if(this.attackTimer<=0&&distance<this.config.attackRange){
        this.attackTimer=this.config.attackCooldown*(phase === 3 ? .62 : phase === 2 ? .8 : 1);
        const target=this.game.camera.position.clone();
        this.game.spawnEnemyProjectile(this,'corruption',target,12+phase*1.5,this.damage);
        if(phase>=2){
          const side=new Vec3(Math.cos(this.game.camera.yaw),0,Math.sin(this.game.camera.yaw));
          this.game.spawnEnemyProjectile(this,'sentence',target.clone().addScaled(side,phase===3?1.35:.85),18,this.damage*.72);
          this.game.spawnEnemyProjectile(this,'sentence',target.clone().addScaled(side,phase===3?-1.35:-.85),18,this.damage*.72);
        }
        this.attackPulse=1;
      }

      if(this.abilityTimer<=0){
        this.abilityTimer=this.config.abilityCooldown-(phase-1)*.75;
        const strikes=phase+1;
        for(let i=0;i<strikes;i++){
          const a=Math.random()*Math.PI*2;
          const p=this.game.player.position.clone().add(new Vec3(Math.cos(a)*randRange(2.4,7),0,Math.sin(a)*randRange(2.4,7)));
          this.game.arena.resolvePosition(p,2.6);
          this.game.arena.scheduleChainStrike(p);
        }
        if(distance<18){
          this.game.player.addCorruption(.035*phase);
          this.game.player.slow(.16*phase,.8+phase*.3);
        }
        this.game.spawnAbilityRing(this.position,0xd9509b,9+phase*2,.8);
      }

      this.summonTimer-=dt;
      if(phase>=2&&this.summonTimer<=0){
        this.summonTimer=phase===3?8.5:12;
        const pool=phase===3?['sutured','cherub','flayed','twin']:['sutured','cherub','confessor'];
        for(let i=0;i<phase;i++){
          const type=pick(pool);
          if(this.game.spawnBossAdd)this.game.spawnBossAdd(type,this);else this.game.spawnEnemy(type);
        }
      }
    }

    takeDamage(amount,hit={}) {
      if(!this.alive || this.spawnTimer>.65) return {damage:0,killed:false};
      let damage=amount;
      if(this.config.frontalArmor&&hit.zone!=='head'&&hit.direction){
        const fx=Math.sin(this.yaw),fz=Math.cos(this.yaw);
        const frontal=-(hit.direction.x*fx+hit.direction.z*fz);
        if(frontal>.28)damage*=1-this.config.frontalArmor;
      }
      if(hit.zone==='head') damage*=hit.headMultiplier||1;
      if(this.exposureTimer>0)damage*=hit.zone==='head'?2:1.55;
      if(damage>0&&hit.position)NT.Anatomy?.scar?.(this,hit);
      this.health-=damage;
      this.hitFlash=1;
      this.lastHitZone=hit.zone||'body';
      const source=hit.direction;
      if(source&&damage>0){
        const q=this.reaction,c=Math.cos(this.yaw),s=Math.sin(this.yaw);
        q.age=0;q.head=hit.zone==='head';q.part=hit.part||null;
        q.forward=clamp(s*source.x+c*source.z,-1,1);
        q.side=clamp(c*source.x-s*source.z,-1,1);
        q.power=clamp(.24+2.2*damage/this.maxHealth,.24,1.31)*(q.head?1.32:1)*(this.boss?.53:1);
      }
      if(hit.stun&&!this.quarter)this.stunTimer=Math.max(this.stunTimer,hit.stun);
      if(hit.slow){
        if(this.slowTimer<=0)this.slowAmount=0;
        this.slowAmount=Math.max(this.slowAmount,hit.slow);this.slowTimer=Math.max(this.slowTimer,hit.slowDuration||1);
      }
      if(hit.direction && !this.boss){this.velocity.addScaled(hit.direction,Math.min(3.5,damage*.012));}
      if(this.health<=0){this.health=0;this.alive=false;this.game.killEnemy(this,hit);return {damage,killed:true};}
      return {damage,killed:false};
    }

    ignite(dps=18,duration=2.5){
      this.burnDps=Math.max(this.burnDps,dps);
      this.burnTimer=Math.max(this.burnTimer,duration);
      this.burnTick=Math.min(this.burnTick,.08);
    }

    _advanceStride(dt,dx,dz) {
      if(dt<=0)return;
      const gait=this.gait,span=this.rig.legL?.y||this.height*.43;
      const distance=Math.hypot(dx,dz);
      gait.tracked=true;
      const step=distance<Math.max(.66,dt*22)?distance:0;
      const speed=step/dt;
      const amplitude=clamp(speed/Math.max(1.05,this.speed*.79),0,1.15);
      gait.speed=damp(gait.speed,amplitude,step>0?16:21,dt);
      if(gait.speed<.001)gait.speed=0;
      if(step<.00001)return;
      const c=Math.cos(this.yaw),s=Math.sin(this.yaw);
      gait.forward=damp(gait.forward,(dx*s+dz*c)/distance,18,dt);
      gait.side=damp(gait.side,(dx*c-dz*s)/distance,18,dt);
      const old=gait.phase;
      const period=1.523*span*(this.elite?1.08:1)*(this.boss?1.06:1)*Math.max(.55,gait.speed);
      gait.phase=(old+Math.min(1.4,step*Math.PI*2/period))%(Math.PI*2);
      const planted=old<Math.PI&&gait.phase>=Math.PI||gait.phase<old;
      if(planted&&this.rig.legL&&gait.speed>.28&&!this.config.flying&&this.game.player?.position){
        const distance=this.position.distanceToXZ(this.game.player.position);
        if(distance<(this.boss?15:7.5))this.game.audio?.foley?.('step',this.position,
          this.game.player.position,this.game.camera?.yaw,this.boss||this.type==='grinder',
          NT.Ruins?.wet(this.game.renderer,this.game.arena,this.position)??false,gait.speed);
      }
    }

    _pose() {
      const gait=this.gait,calm=this.game.settings?.reducedMotion;
      const secondary=this.secondary=calm?.25:1;
      const stride=gait.tracked?gait.speed:clamp(Math.hypot(this.velocity.x,this.velocity.z)/Math.max(.01,this.speed),0,1);
      const phase=gait.tracked?gait.phase:(this.age*(this.type==='grinder'||this.boss?4:7))%(2*Math.PI);
      const walk=-Math.cos(phase)*stride;
      const sink=this.sink=this.rig.kneeL?this.rig.legL.y*(.032+(.028+.037*Math.cos(phase*2)*secondary)*stride):0;
      const spawnT=1-clamp(this.spawnTimer/1.15,0,1);
      const scale=this.visualScale=(this.elite?1.08:1)*(this.boss?1.06:1)*(this.type==='twin'?this.teleportAlpha:1);
      const rootY=this.config.flying?this.position.y:this.position.y-(1-spawnT)*this.height*.72-sink*scale;
      this.rootTransform.position.set(this.position.x,rootY,this.position.z);
      this.rootTransform.rotation.set(0,this.yaw,0);
      this.rootTransform.scale.set(scale,scale,scale);
      this.rootTransform.updateMatrix();
      const slam=this.slamPose=this.state==='slamWindup'?clamp(1-this.stateTimer/.9,0,1):0;
      const rush=this.rushPose=this.state==='windup'?clamp(1-this.stateTimer/.85,0,1):
        this.state==='lungeWindup'?clamp(1-this.stateTimer/.48,0,1):
        this.state==='charge'||this.state==='lunge'?1:0;
      const cast=this.castPose=this.type==='archdeacon'?clamp(1-this.abilityTimer/.95,0,1):0;
      const strike=slam?slam*2.35:rush?rush*1.35:this.attackPulse*.93+cast*1.14;
      this.rig.pose(this,walk,strike,secondary,phase,stride,sink);
    }

    _headPose(part,time) {
      const v=part.position.copy(part.basePosition);
      part.rotation.copy(part.baseRotation);
      if(part.tag==='choirHead'){
        // Chaque voix regarde vers l'extérieur. La couronne et les masques
        // partagent le même repère, y compris en mouvement réduit.
        const turn=time*this.secondary,angle=part.phase+turn*.55;
        v.set(Math.cos(angle)*.78,Math.sin(part.phase*2+turn*1.12)*.35,Math.sin(angle)*.78);
        part.rotation.y=Math.PI/2-angle;
        part.rotation.x=.066*Math.sin(part.phase+turn*1.6)*this.secondary;
      }
    }

    raycast(origin,direction,maxDistance=100) {
      if(!this.alive||(this.type==='twin'&&this.teleportAlpha<=0))return {distance:Infinity,zone:null,hit:false};
      let nearest=Infinity,zone=null,partHit=null;
      const flying=this.config.flying;
      const isArchdeacon=this.type==='archdeacon';
      const baseY=this.position.y;
      const bodyCenter=_hitBody.set(this.position.x,baseY+(isArchdeacon ? .52 : (flying ? 0 : this.height*.48)),this.position.z);
      const bodyRadius=this.radius*(this.boss?1.35:1.12);
      let body=raySphere(origin,direction,bodyCenter,bodyRadius);
      // Rejet large avant d'évaluer les os. Le cône d'une gerbe ne recalcule
      // pas chaque articulation de la horde hors de la trajectoire.
      if(body===Infinity&&M.segmentPointDistanceSq(origin,_hitEnd.copy(origin).addScaled(direction,maxDistance),bodyCenter)>
           (this.height+this.radius+1.6)**2)return {distance:Infinity,zone:null,hit:false};
      this._pose();
      const scale=this.visualScale,time=this.game.time||0;
      // La sphère de tolérance ne doit pas intercepter une balle au-dessus
      // d’une créature encore enterrée ou autour d'un Jumeau qui se dématérialise.
      if(isArchdeacon||this.quarter||this.spawnTimer>0||scale<1)body=Infinity;
      if(scale>0){
        for(const part of this.bodyParts){
          const m=this.localTransform;
          m.position.copy(part.basePosition);m.rotation.copy(part.baseRotation);m.scale.copy(part.baseScale);
          m.scale.y*=1+Math.sin(this.age*2.2+part.phase)*.025;
          mat4Multiply(_hitMatrix,part.bone.world,m.updateMatrix());
          body=Math.min(body,rayModel(origin,direction,_hitMatrix));
        }
      }
      if(body<nearest&&body<=maxDistance){nearest=body;zone='body';}
      if(this.jackSize){
        for(let i=0;i<4;i++){
          const x=i<2?-.65:.65,z=i%2?-.54:.54;
          const jack=i<2?this.rig.legL:this.rig.legR;
          const m=this.localTransform.set(x,.7,z,0,0,0,this.jackSize.x,this.jackSize.y,this.jackSize.z);
          mat4Multiply(_hitMatrix,jack.world,m.updateMatrix());
          const t=rayModel(origin,direction,_hitMatrix);
          if(t<nearest&&t<=maxDistance){nearest=t;zone=this.exposureTimer>0?'head':'body';}
        }
      }
      // Le modèle visible et le tir utilisent les mêmes rotations, échelles et
      // pivots, même si une requête survient avant le premier dessin.
      if(scale>0)for(const part of this.headParts){
        this._headPose(part,time);
        const m=this.localTransform;
        m.position.copy(part.position);m.rotation.copy(part.rotation);m.scale.copy(part.baseScale);
        mat4Multiply(_hitMatrix,part.bone.world,m.updateMatrix());
        const head=rayModel(origin,direction,_hitMatrix);
        const headPriority=(isArchdeacon||this.quarter)&&head<=maxDistance&&head<=body+.5;
        if((head<nearest&&head<=maxDistance)||headPriority){nearest=head;zone='head';}
      }
      // Préserver le point faible visible, même lorsque le bras remonte
      // au cours de l'attaque. La portée est déjà bornée par le décor.
      if(zone!=='head'&&scale>0){
        for(const volume of this.hitVolumes){
          if(this.stripped&&volume.part==='reliquary')continue;
          const distance=rayLimb(origin,direction,volume,scale);
          if(distance<nearest&&distance<=maxDistance){
            nearest=distance;zone='body';partHit=volume.part;
          }
        }
      }
      return {distance:nearest,zone,hit:zone!==null,part:partHit||zone};
    }

    draw(renderer,time,body=null) {
      const settings=this.game.settings||{};
      const contrast=!body&&settings.enemyContrast
        ? (this.contrastMaterials||(this.contrastMaterials=highContrastEnemyMaterials(this.materials,this.elite,this.boss)))
        : null;
      // Le hitmarker et le son restent disponibles ; l’option supprime le flash
      // blanc plein corps au lieu de le remplacer par un autre clignotement.
      const hitMaterial=!body&&this.hitFlash>.05&&!settings.reducedFlashes?this.materials.flash:null;
      if(body)body.pose();
      else this._pose();
      const {secondary,rushPose:rush,castPose:cast,slamPose:slam}=this;
      const camera=this.game.camera?.position;
      const distance=camera?(body?.hip.p||this.position).distanceToXZ(camera):Infinity;
      const standard=renderer.exhibit||(renderer.effectiveScale??renderer.scaled??settings.renderScale??1)>=.8;
      const master=NT.Anatomy && standard && (body?body.full:this.hero??distance<(this.boss?14.5:7.8));
      const sculpt=master || NT.Anatomy && (body?body.intermediate:this.intermediate);
      const close=sculpt||standard&&distance<(this.boss?18:11);
      const scars=sculpt&&settings.gore&&!settings.enemyContrast&&!hitMaterial;
      const patina=sculpt&&!settings.enemyContrast?this.patina:0;
      this.hasPose=Boolean(sculpt);
      if(sculpt)this.nextDetail=this.parts.length;
      for(const p of this.parts){
        if(this.stripped && (p.tag==='reliquary'||p.tag==='lancets'||p.tag==='seal'))continue;
        // Rebuild the pose from its authored proportions: drawing must not
        // accumulate breathing scale or depend on frame rate / paused frames.
        p.position.copy(p.basePosition);p.rotation.copy(p.baseRotation);p.scale.copy(p.baseScale);
        if(!body&&p.tag==='punch'){
          if(p.phase===3&&this.exposureTimer>0)p.position.y+=.79;
          else if(this.state==='punchWindup'&&p.phase===this.beat)p.position.y+=.57*(1-this.stateTimer/this.windupDuration);
          else if(p.phase===this.beat-1)p.position.y-=.53*this.attackPulse;
        }
        else if(p.tag==='wingL'||p.tag==='wingR'){
          const fold=body?M.smoothstep(0,.41,body.time):0,side=p.tag==='wingL'?1:-1;
          p.rotation.z+=side*((Math.sin(this.age*11)*.55-this.attackPulse*.28)*secondary*(1-fold)+.794*fold);
          p.rotation.y-=side*fold*1.082;
        }
        else if(p.tag==='wheel')p.rotation.z+=time*2.4*secondary-rush*4+(body?1-Math.exp(-body.time*3):0);
        else if(p.tag==='bell'||p.tag==='clapper'){
          // Le bourdon se balance autour de son axe et non du sol.
          // La langue reste à l’intérieur de la couronne de dents.
          const tongue=p.tag==='clapper',joint=tongue?1.13:1.99;
          const turn=body?0:Math.sin(this.age*4.8+(tongue?1.3:0))*
            (tongue?.185:.061)*this.attackPulse*secondary;
          p.rotation.z+=turn;
          p.position.x+=Math.sin(turn)*joint;
          p.position.y+=(1-Math.cos(turn))*joint;
        }
        else if(p.tag==='choirHead')this._headPose(p,time);
        else if(p.tag==='halo')p.rotation.y-=time*.55*secondary;
        else if(p.tag==='nerve'){
          const side=Math.sign(p.phase);
          p.rotation.z=side*((this.bossPhase-1)*.12+cast*.4+secondary*Math.sin(this.age*2+p.phase)*.09);
          p.rotation.y=secondary*Math.sin(this.age*1.55+p.phase)*.21;
        }
        else if(p.tag==='crown')p.rotation.y+=Math.sin(this.age*.8+p.phase)*.05*secondary;
        if(p.tag==='torso'||p.tag==='body'||p.tag==='core')p.scale.y*=1+Math.sin(this.age*2.2+p.phase)*.025;
        this.localTransform.position.copy(p.position);this.localTransform.rotation.copy(p.rotation);this.localTransform.scale.copy(p.scale);this.localTransform.updateMatrix();
        let parent=p.bone.world;
        if(sculpt&&p.distal){
          parent=p.distal.world;
          if(p.tag==='chain'){
            // L'anneau suit le poignet, le crochet pend sous son point d'attache.
            const attach=this.rig.chain, m=this.localTransform.matrix;
            const y=attach.y,z=attach.z,c=Math.cos(attach.pitch-this.rig.elbowR.pitch),s=Math.sin(attach.pitch-this.rig.elbowR.pitch);
            m[5]=m[10]=c;m[6]=s;m[9]=-s;m[13]=y*(1-c)+z*s;m[14]=z*(1-c)-y*s;
          }
        }
        mat4Multiply(p.worldMatrix,parent,this.localTransform.matrix);
        const baseMaterial=contrast
          ? (p.tag==='head'||p.tag==='choirHead'?contrast.head:contrast.byMaterial.get(p.material)||p.material)
          : p.material;
        const aglow=!body&&!contrast&&!settings.reducedFlashes&&(
          (p.tag==='breastplate'&&(this.bossPhase===3||slam>.1))||
          (p.tag==='lancets'&&rush>.08)||(p.tag==='wheel'&&rush>.08)||
          (p.tag==='diadem'&&cast>.15)||(p.tag==='clapper'&&this.attackPulse>.1)
        );
        const exposed=!body&&this.exposureTimer>0&&(p.tag==='head'||p.tag==='piston'||p.tag==='legL'||p.tag==='legR'||(p.tag==='punch'&&p.phase===3));
        const material=exposed?this.warningMaterials.exposed:aglow?this.materials.ritual:
          sculpt&&!contrast&&p.tag==='throat'?this.materials.iron:baseMaterial;
        if(sculpt&&p.detail===undefined)p.detail=NT.Anatomy.model(this.game.renderer,this,p);
        const detail=master?p.detail:sculpt?p.detail?.mid:null;
        const mesh=detail || (close&&p.mesh?.close?p.mesh.close:p.mesh);
        let joint=null;
        if(detail?.anchor==='blink'){
          // Le canthus reste fixé. Un réflexe court suit l'impact à la tête.
          // L'horloge de l'ennemi permet de relire la pose en sens inverse.
          const phase=(this.age+.147*this.patina)%4.37;
          const blink=M.smoothstep(2.07,2.14,phase)*(1-M.smoothstep(2.166,2.301,phase));
          const hit=this.reaction.head?M.smoothstep(0,.044,this.reaction.age)*
            (1-M.smoothstep(.094,.277,this.reaction.age)):0;
          const shut=body?1:settings.reducedMotion?0:Math.max(blink,hit);
          const drop=this.type==='twin'?.037:this.type==='cherub'?.099:.073;
          const m=this.localTransform.set(0,-drop*shut,.012*shut).updateMatrix();
          joint=mat4Multiply(p.jointMatrix??=mat4(),p.worldMatrix,m);
        }else if(detail?.anchor&&detail.anchor!=='jaw'){
          joint=mat4Multiply(p.jointMatrix??=mat4(),this.rig[detail.anchor].world,
            this.rig[detail.anchor]===p.bone?p.restMatrix:this.localTransform.matrix);
        }else if(close&&(p.jointMatrix||detail?.anchor==='jaw')){
          if(p.tag==='choirHead'||detail?.anchor==='jaw'){
            p.jointMatrix??=mat4();
            // Pivot de la mandibule relatif au crâne en orbite.
            const angle=this.type==='cherub'?
              secondary*(.089+.053*Math.sin(this.age*3.79)+.381*this.attackPulse):
              secondary*(.24+.19*Math.sin(this.age*4+p.phase)+.15*this.attackPulse);
            const m=this.localTransform.set(0,0,0,angle).updateMatrix();
            m[13]=m[9]*.13;m[14]=(m[10]-1)*.13;
            joint=mat4Multiply(p.jointMatrix,p.worldMatrix,m);
          } else if(p.anchor)joint=mat4Multiply(p.jointMatrix,p.anchor.world,p.restMatrix||this.localTransform.matrix);
        }
        if(body&&p.material===this.materials.veil)continue;
        const visible=body?body.material(material):hitMaterial||material;
        renderer.draw(mesh,p.worldMatrix,visible,joint,scars&&p.scar,patina);
        if(detail?.fingers){
          // Le pivot est exprimé en mètres. Retirer l'échelle non uniforme
          // évite les doigts étirés lorsque la phalange se replie sur la paume.
          const side=p.tag==='armR'?1:-1;
          const armed=this.type==='twin'||this.type==='hookbearer'&&side>0;
          const closed=armed?.743:this.type==='gatekeeper'?.44:.21;
          const grip=body?.139:closed+secondary*(.087*Math.sin(this.age*4.3+side)
            +.566*this.attackPulse+.226*rush-.116*this.gait.speed);
          const scale=p.baseScale;
          const matrix=this.localTransform.set(0,0,0,-grip,0,-side*grip*.36).updateMatrix();
          const x=-side*.108*scale.x,y=-.431*scale.y,z=.427*scale.z;
          matrix[12]=x-matrix[0]*x-matrix[4]*y-matrix[8]*z;
          matrix[13]=y-matrix[1]*x-matrix[5]*y-matrix[9]*z;
          matrix[14]=z-matrix[2]*x-matrix[6]*y-matrix[10]*z;
          for(let k=0;k<4;k++){
            const t=k===0?scale.x:k===1?scale.y:k===2?scale.z:1;
            matrix[k*4]*=t/scale.x;matrix[k*4+1]*=t/scale.y;matrix[k*4+2]*=t/scale.z;
          }
          mat4Multiply(p.fingerMatrix??=mat4(),joint,matrix);
          renderer.draw(detail.fingers,joint,visible,p.fingerMatrix,scars&&p.fingerScar,patina);
        }
        if(detail?.throat){
          // Le tube part du tronc commun, puis suit sa voix en hauteur.
          // La mâchoire garde son propre pivot et ne plie pas la trachée.
          const yaw=p.rotation.y,v=p.position;
          const local=this.localTransform.set(v.x,0,v.z,0,yaw,0);
          mat4Multiply(p.throatRoot,p.bone.world,local.updateMatrix());
          local.position.y=v.y;local.rotation.x=p.rotation.x;
          mat4Multiply(p.throatEnd,p.bone.world,local.updateMatrix());
          renderer.draw(detail.throat,p.throatRoot,visible,p.throatEnd,scars&&p.throatScar,patina);
        }
        if(detail?.boot){
          const ankle=p.ankle;
          mat4Multiply(p.shoeMatrix,ankle.world,this.localTransform.matrix);
          renderer.draw(detail.boot,p.shoeMatrix,visible,null,scars&&p.bootScar,patina);
        }
      }
      if(body)return;
      if(this.warnings?.length)this._drawWarnings(renderer);
      if(this.elite){
        const ring=new Transform(new Vec3(this.position.x,this.position.y+.05,this.position.z),new Vec3(0,time*.8,0),new Vec3(this.radius*3.4,1,this.radius*3.4));
        ring.updateMatrix();renderer.draw(renderer.meshes.torusLow,ring.matrix,contrast?.ritual||this.materials.ritual);
      }
      if(this.objectiveMarked){
        const markerY=this.position.y+(this.config.flying?0:this.height)+.8+Math.sin(time*3+this.phase)*.12;
        const marker=new Transform(new Vec3(this.position.x,markerY,this.position.z),new Vec3(Math.PI/2,time*1.4,0),new Vec3(this.radius*2.5,this.radius*2.5,this.radius*2.5));
        marker.updateMatrix();renderer.draw(renderer.meshes.torusLow,marker.matrix,contrast?.ritual||this.materials.ritual);
      }
    }
  }

  const casting=new Material({pattern:6,metallic:.64});
  function nearProp(entity,renderer,limit){
    if(!NT.Armory?.prop||!renderer.camera?.position)return null;
    const distance=renderer.camera.position.distanceTo(entity.position);
    if(distance>limit)return null;
    const model=NT.Armory.prop(renderer,entity.type);
    return distance>5.5||renderer.effectiveScale<.86?model?.mid:model;
  }

  class Projectile {
    constructor(game,options={}) {
      this.game=game;
      this.type=options.type||'bolt';
      this.owner=options.owner||null;
      this.position=options.position.clone();
      this.previous=this.position.clone();
      this.velocity=options.velocity.clone();
      this.damage=options.damage||10;
      this.radius=options.radius||.18;
      this.life=options.life||5;
      this.gravity=options.gravity||0;
      this.corruption=options.corruption||0;
      this.color=options.color||0xd33a44;
      this.alive=true;
      this.bounces=options.bounces||0;
      this.fuse=options.fuse??null;
      this.explosionRadius=options.explosionRadius||0;
      this.explosionDamage=options.explosionDamage||0;
      this.material=new Material({color:this.color,emissive:this.color,pattern:3,metallic:.1,pulse:1.2,alpha:.88,additive:true,depthWrite:false});
      this.transform=new Transform();
      this.chainMatrix=mat4();
      this.head=new Vec3();
      this.tail=new Vec3();
      this.trailTimer=0;
    }
    update(dt){
      if(!this.alive)return;
      this.life-=dt;if(this.life<=0){this.die();return;}
      if(this.fuse!==null){this.fuse-=dt;if(this.fuse<=0){this.explode();return;}}
      this.previous.copy(this.position);
      this.velocity.y-=this.gravity*dt;
      this.position.addScaled(this.velocity,dt);
      this.trailTimer-=dt;
      if(this.trailTimer<=0){
        this.trailTimer=this.type === 'grenade' ? .055 : .025;
        this.game.particles.spawn({position:this.position,velocity:new Vec3(randRange(-.2,.2),randRange(-.1,.2),randRange(-.2,.2)),color:this.color,size:this.type === 'grenade' ? .11 : .08,life:.3,gravity:0,drag:2,alpha:.7});
      }
      if(this.type==='grenade'){
        const floor=(this.game.arena.floorHeight?.(this.position.x,this.position.z) ?? 0)+.12;
        if(this.position.y<=floor){this.position.y=floor;if(this.velocity.y<0){this.velocity.y=-this.velocity.y*.55;this.velocity.x*=.82;this.velocity.z*=.82;}}
        const travel=_vA.copy(this.position).sub(this.previous),distance=travel.length();
        if(distance>.0001){
          const direction=travel.scale(1/distance);
          // La grenade rebondit déjà à son rayon de garde sur le plan incliné.
          const hit=this.game.arena.raycastWorld(this.previous,direction,distance+this.radius,false);
          if(hit.hit){
            this.position.copy(this.previous).addScaled(direction,Math.max(0,hit.distance-this.radius*.5));
            if(this.bounces>0){
              const normal=grenadeImpactNormal(hit.collider,this.position,_vB);
              const dot=this.velocity.dot(normal);
              this.velocity.addScaled(normal,-2*dot).scale(.62);
              this.bounces--;
            }else{
              this.velocity.set(0,0,0);
              this.fuse=Math.min(this.fuse??.3,.3);
            }
          }
        }
        return;
      }
      const travel=_vA.copy(this.position).sub(this.previous),distance=travel.length();
      if(distance>.0001){
        travel.scale(1/distance);
        const worldHit=this.game.arena.raycastWorld(this.previous,travel,distance+this.radius);
        if(worldHit.hit){this.impact(this.previous.clone().addScaled(travel,worldHit.distance));return;}
      }
      const player=this.game.player;
      const center=_vB.set(player.position.x,player.position.y+1.05,player.position.z);
      if(this.position.distanceTo(center)<this.radius+.55){
        if(this.type==='hook'){player.hook(this.owner?.position||this.previous,1.0);player.damage(this.damage,this.owner?.position,.025);}
        else player.damage(this.damage,this.owner?.position,this.corruption);
        this.impact(this.position);return;
      }
    }
    impact(position){
      this.game.particles.burst(position,{count:this.type==='hook'?12:7,color:this.color,speedMin:.4,speedMax:2.5,sizeMin:.04,sizeMax:.1,lifeMin:.15,lifeMax:.45,gravity:2});
      this.alive=false;
    }
    explode(){this.game.explode(this.position,this.explosionRadius,this.explosionDamage,{source:'grenade',playerOwned:true});this.alive=false;}
    die(){if(this.fuse!==null)this.explode();else this.alive=false;}
    draw(renderer,time){
      const grenade=this.type==='grenade', speed=this.velocity.length();
      const mesh=this.game.settings?.enemyContrast?null:nearProp(this,renderer,13);
      if(mesh){
        const scale=grenade ? .344 : this.type==='hook' ? .462 : .382;
        if(!grenade&&speed>.001){
          const t=.5*scale/speed;
          this.head.copy(this.position).addScaled(this.velocity,t);
          this.tail.copy(this.position).addScaled(this.velocity,-t);
          modelMatrixBetween(this.transform.matrix,this.tail,this.head,scale);
        }else{
          const roll=this.game.settings?.reducedMotion?0:time;
          this.transform.position.copy(this.position);
          this.transform.rotation.set(roll*4,roll*2,0);
          this.transform.scale.set(scale,scale,scale);
          this.transform.updateMatrix();
        }
        renderer.draw(mesh,this.transform.matrix,casting);
      }else{
        const scale=grenade ? .34 : .22;
        this.transform.position.copy(this.position);
        this.transform.rotation.set(0,0,0);
        this.transform.scale.set(scale,scale,scale);
        this.transform.updateMatrix();
        renderer.draw(grenade?renderer.meshes.cylinder8:renderer.meshes.sphere8,this.transform.matrix,this.material);
      }
      if(this.type==='hook'&&this.owner&&this.owner.alive){
        modelMatrixBetween(this.chainMatrix,new Vec3(this.owner.position.x,this.owner.position.y+1.2,this.owner.position.z),this.position,.026);
        renderer.draw(renderer.meshes.cylinder6,this.chainMatrix,this.owner.materials.ironLight);
      }
    }
  }

  class Pickup {
    constructor(game,type,position,amount=0){
      this.game=game;this.type=type;this.position=position.clone();this.position.y=(game.arena?.floorHeight?.(position.x,position.z) ?? 0)+.35;this.amount=amount;
      this.life=20;this.age=Math.random()*10;this.alive=true;
      const colors={health:0xd84949,armor:0x58aebe,ammo:0xd69a55,essence:0xb75a90};
      this.color=colors[type]||0xffffff;
      this.material=new Material({color:this.color,emissive:this.color,pattern:3,metallic:.3,pulse:1,alpha:.92,additive:true,depthWrite:false});
      // Le sceau a un rayon de 45 cm et suit la pente sous la réserve.
      // L'objet ne se déplace pas après sa création.
      this.seal=new Material({emissive:this.color,pattern:16,pulse:1,alpha:.76,additive:true,depthWrite:false});
      this.transform=new Transform();this.ring=new Transform();
      this.ring.position.set(this.position.x,this.position.y-.319,this.position.z);
      this.ring.scale.set(1.13,1,1.13);
      this.ring.updateMatrix();
      if(game.arena?.sector?.floorHeight){
        const {x,z}=position, y=(u,v)=>game.arena.floorHeight(u,v);
        const m=this.ring.matrix;
        m[1]=(y(x+.05,z)-y(x-.05,z))*10*m[0];
        m[9]=(y(x,z+.05)-y(x,z-.05))*10*m[10];
      }
    }
    update(dt){
      this.life-=dt;this.age+=dt;if(this.life<=0){this.alive=false;return;}
      if(this.position.distanceToXZ(this.game.player.position)<1.25){
        const p=this.game.player;
        if(this.type==='health')p.heal(this.amount||24);
        else if(this.type==='armor')p.addArmor(this.amount||22);
        else if(this.type==='ammo')this.game.weapons.refillReserves(.24);
        else if(this.type==='essence')p.essence+=this.amount||35;
        this.game.audio.pickup();this.game.ui.toast('RÉCUPÉRATION',this.type==='health'?'Santé restaurée':this.type==='armor'?'Armure restaurée':this.type==='ammo'?'Munitions récupérées':'Essence collectée');
        this.game.particles.burst(this.position,{count:14,color:this.color,speedMin:.4,speedMax:2.2,gravity:-.5,sizeMin:.05,sizeMax:.12});
        this.alive=false;
      }
    }
    draw(renderer,time){
      if(renderer.camera?.seesSphere&&!renderer.camera.seesSphere(this.position,.89))return;
      const still=this.game.settings?.reducedMotion;
      const mesh=nearProp(this,renderer,18);
      const bob=still?0:Math.sin(this.age*2.8)*.081;
      this.transform.position.set(this.position.x,this.position.y+bob,this.position.z);
      this.transform.rotation.set(0,still ? .26 : time*1.12,0);
      const scale=mesh ? .499 : .38;
      this.transform.scale.set(scale,scale,scale);
      this.transform.updateMatrix();
      renderer.draw(mesh||(this.type==='ammo'?renderer.meshes.cube:renderer.meshes.sphere8),
        this.transform.matrix,mesh?casting:this.material);
      this.seal.pulse=clamp(this.life/20,0,1);
      renderer.draw(renderer.meshes.plane,this.ring.matrix,this.seal);
    }
  }

  function grenadeImpactNormal(collider,point,out){
    if(!collider?.min||!collider?.max)return out.set(0,0,-1);
    let best=Math.abs(point.x-collider.min.x);out.set(-1,0,0);
    let value=Math.abs(collider.max.x-point.x);if(value<best){best=value;out.set(1,0,0);}
    value=Math.abs(point.y-collider.min.y);if(value<best){best=value;out.set(0,-1,0);}
    value=Math.abs(collider.max.y-point.y);if(value<best){best=value;out.set(0,1,0);}
    value=Math.abs(point.z-collider.min.z);if(value<best){best=value;out.set(0,0,-1);}
    value=Math.abs(collider.max.z-point.z);if(value<best)out.set(0,0,1);
    return out;
  }

  // Volumes d'impact liés aux articulations. Ils restent identiques aux
  // quatre niveaux de détail et n'affectent ni le déplacement, ni l'IA.
  function hitVolumes(enemy){
    const rig=enemy.rig, volumes=[];
    function link(bone,from,to,r,part='body'){
      volumes.push({bone,from,to,r,part});
    }
    const spine=rig.spine;
    for(const piece of enemy.parts){
      const {tag,basePosition:p,baseScale:s}=piece;
      if(tag==='torso'&&rig.neck){
        const center=new Vec3(0,p.y+.282*s.y,p.z);
        link(spine,center,rig.neck,.304*enemy.headParts[0].baseScale.x);
        if(rig.armL)link(spine,rig.armL,rig.armR,.134*s.x);
      }
      const wrist=piece.mesh?.name?.startsWith('forearm-')||piece.mesh?.name?.startsWith('confessor-sleeve');
      if(!wrist&&!piece.ankle)continue;
      const side=tag.at(-1),bone=piece.bone;
      const joint=wrist?rig['elbow'+side]:piece.ankle.knee;
      const tip=wrist?new Vec3(p.x+(side==='L'?1:-1)*.118*s.x,p.y-.476*s.y,p.z+.516*s.z):piece.ankle;
      link(bone,bone,joint,s.x*(wrist ? .332 : .415),tag);
      link(joint,joint,tip,s.x*(wrist ? .24 : .328),tag);
      if(piece.ankle){
        const toe=new Vec3(p.x,p.y-.431*s.y,p.z+.72*s.z);
        link(tip,tip,toe,s.y*.061,tag);
      }
    }
    if(enemy.type==='bell')link(spine,new Vec3(0,1.38,0),new Vec3(0,1.93,0),.431);
    if(enemy.type==='flayed'){
      // La dépose retire aussi les volumes du reliquaire.
      for(const x of [-.376,0,.376]){
        link(spine,new Vec3(x,.762,.53),new Vec3(x,1.685,.53),.206,'reliquary');
      }
    }
    return volumes;
  }

  // Intersection d'un rayon unitaire avec le manchon entre deux os, puis
  // avec ses deux calottes. Le cas parallèle est couvert par les calottes.
  function rayLimb(o,d,volume,scale){
    const {bone,from,to}=volume;
    const a=M.transformPointMat4(_limbStart,from,bone.world);
    const b=M.transformPointMat4(_limbEnd,to,bone.world);
    const r=scale*volume.r;
    const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z;
    const ox=o.x-a.x,oy=o.y-a.y,oz=o.z-a.z;
    const lengthSq=x*x+y*y+z*z;
    const along=x*d.x+y*d.y+z*d.z, projection=x*ox+y*oy+z*oz;
    const slope=lengthSq-along*along;
    let near=Infinity;
    if(slope>1e-10){
      const k=lengthSq*(ox*d.x+oy*d.y+oz*d.z)-projection*along;
      const c=lengthSq*(ox*ox+oy*oy+oz*oz-r*r)-projection*projection;
      const delta=k*k-c*slope;
      if(delta>=0){
        const entry=(-k-Math.sqrt(delta))/slope;
        const axis=projection+entry*along;
        if(axis>=0&&axis<=lengthSq&&entry>=0)near=entry;
      }
    }
    return Math.min(near,raySphere(o,d,a,r),raySphere(o,d,b,r));
  }

  const _limbStart=new Vec3(),_limbEnd=new Vec3();

  // Les trois axes du modèle restent orthogonaux. La transposée divisée
  // par le carré des échelles ramène le rayon dans la sphère locale de rayon 1/2.
  function rayModel(o,d,m){
    const x=o.x-m[12],y=o.y-m[13],z=o.z-m[14];
    let a=0,b=0,c=-.25;
    for(let i=0;i<12;i+=4){
      const u=m[i],v=m[i+1],w=m[i+2];
      const length2=u*u+v*v+w*w;
      if(length2<1e-12)return Infinity;
      const ox=(x*u+y*v+z*w)/length2,dx=(d.x*u+d.y*v+d.z*w)/length2;
      a+=dx*dx;b+=ox*dx;c+=ox*ox;
    }
    const discriminant=b*b-a*c;
    if(discriminant<0||a<=0)return Infinity;
    const root=Math.sqrt(discriminant),near=(-b-root)/a,far=(-b+root)/a;
    return near>=0?near:far>=0?far:Infinity;
  }

  const _vA=new Vec3(),_vB=new Vec3(),_vC=new Vec3(),_vD=new Vec3();
  const _hitBody=new Vec3(),_hitEnd=new Vec3(),_hitMatrix=mat4();

  NT.Entities={Player,Enemy,Projectile,Pickup};
})();
