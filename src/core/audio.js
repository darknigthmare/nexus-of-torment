(function () {
  'use strict';

  const NT = window.NT = window.NT || {};
  const { clamp } = NT.Math;

  // Temps, fréquence de résonance et ouverture du bruit de la machine.
  // Chaque geste tient dans le tampon mono de deux secondes déjà en mémoire.
  const machines = {
    // Grille de la cage qui prend du jeu, puis se verrouille.
    sanctum: { gap:6.7, q:3.8, points:[
      [0,870,0],[.02,510,.23],[.21,370,.05],[.44,590,.15],[.55,460,0],[.62,210,.43],[1.14,110,0]
    ] },
    // Mise sous pression de la conduite, sifflement de la fuite.
    nave: { gap:5.8, q:.85, points:[
      [0,165,0],[.36,550,.13],[.79,1550,.19],[1.18,2050,.08],[1.47,360,0]
    ] },
    // Un crochet racle le rail et retombe sur deux maillons.
    ossuary: { gap:7.3, q:6, points:[
      [0,1170,0],[.12,830,.23],[.58,1520,.17],[.63,1900,0],[.68,1050,.28],[.77,900,0],[.81,730,.18],[1,640,0]
    ] },
    // Deux lobes de la pompe péristaltique sous les autels.
    chapel: { gap:5.1, q:1.55, points:[
      [0,90,0],[.23,285,.34],[.39,115,.04],[.48,305,.27],[.78,125,.09],[1.14,87,0]
    ] },
    // Fermeture de la presse et détente pneumatique.
    works: { gap:4.7, q:.95, points:[
      [0,400,0],[.18,240,.12],[.2,172,.48],[.42,108,.04],[.49,1440,.2],[1,495,0]
    ] },
    // Grincement du palan sur le retour du balancier.
    gallery: { gap:6.2, q:7.5, points:[
      [0,355,0],[.18,570,.15],[.44,685,.27],[.53,690,.03],[.84,620,.19],[1.35,330,0]
    ] },
    // Entraînement du ruban de pointage puis arrachement.
    heart: { gap:5.3, q:1.2, points:[
      [0,1050,0],[.04,1330,.15],[.31,1080,.08],[.35,660,0],[.57,2350,0],[.62,1980,.27],[.82,730,0]
    ] }
  };

  class AudioManager {
    constructor() {
      this.context = null;
      this.master = null;
      this.sfx = null;
      this.ambient = null;
      this.volume = .7;
      this.noiseBuffer = null;
      this.started = false;
      this.drones = [];
      this.heartbeatTimer = 0;
      this.listenerYaw = 0;
      this.unavailable = false;
      this.lastError = null;
      this.compressor = null;
      this.weaponTimers = new Map();
    }
    init() {
      if (this.context) {
        if (this.context.state === 'closed') { this.unavailable = true; this.started = false; this.context = null; return false; }
        if (this.context.state === 'suspended') this._resumeSafely();
        return !this.unavailable;
      }
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass || this.unavailable) { this.unavailable = true; return false; }
      try {
        this.context = new AudioContextClass();
        this.weaponTimers.clear();
        this.master = this.context.createGain();
        this.sfx = this.context.createGain();
        this.ambient = this.context.createGain();
        this.master.gain.value = this.volume;
        this.sfx.gain.value = .9;
        this.ambient.gain.value = .28;
        this.sfx.connect(this.master);
        this.ambient.connect(this.master);
        // Compression douce du bus final : contenir les superpositions sans écraser les impacts.
        this.compressor = this.context.createDynamicsCompressor?.() || null;
        if (this.compressor) {
          this.compressor.threshold.value = -14;
          this.compressor.knee.value = 12;
          this.compressor.ratio.value = 4;
          this.compressor.attack.value = .006;
          this.compressor.release.value = .15;
          this.master.connect(this.compressor);
          this.compressor.connect(this.context.destination);
        } else this.master.connect(this.context.destination);
        this.noiseBuffer = this._createNoiseBuffer(2);
        this._startDrones();
        this.started = true;
        this.unavailable = false;
        if (this.context.state === 'suspended') this._resumeSafely();
        return true;
      } catch (error) {
        this.lastError = String(error.message || error);
        this.unavailable = true;
        this.started = false;
        try { this.context?.close?.()?.catch?.(() => {}); } catch { /* Le jeu reste jouable sans périphérique audio. */ }
        this.context = this.master = this.sfx = this.ambient = this.compressor = null;
        this.drones.length = 0;
        return false;
      }
    }
    _resumeSafely() {
      try {
        return Promise.resolve(this.context?.resume?.()).then(() => {
          this.unavailable = false;
          this.lastError = null;
          return true;
        }).catch(error => {
          this.unavailable = true;
          this.lastError = String(error.message || error);
          return false;
        });
      } catch (error) { this.unavailable = true; this.lastError = String(error.message || error); return Promise.resolve(false); }
    }
    suspend() {
      if (!this.context || this.context.state === 'closed') return Promise.resolve(false);
      this._quietMachine();
      try {
        return Promise.resolve(this.context.suspend?.()).then(() => true).catch(() => false);
      } catch { return Promise.resolve(false); }
    }
    setVolume(value) {
      this.volume = clamp(Number(value) || 0, 0, 1);
      if (!this.volume) this._quietMachine();
      if (this.master && this.context) this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, .03);
    }
    _createNoiseBuffer(seconds) {
      const length = Math.floor(this.context.sampleRate * seconds);
      const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = last * .985 + white * .015;
        data[i] = white * .55 + last * .45;
      }
      return buffer;
    }
    _startDrones() {
      const now = this.context.currentTime;
      const frequencies = [41.2, 55, 82.4];
      frequencies.forEach((frequency, index) => {
        const oscillator = this.context.createOscillator();
        const gain = this.context.createGain();
        const filter = this.context.createBiquadFilter();
        oscillator.type = index === 0 ? 'sawtooth' : 'sine';
        oscillator.frequency.value = frequency;
        oscillator.detune.value = index * 7 - 4;
        filter.type = 'lowpass';
        filter.frequency.value = 160 + index * 90;
        filter.Q.value = 2.2;
        gain.gain.value = index === 0 ? .075 : .035;
        oscillator.connect(filter); filter.connect(gain); gain.connect(this.ambient);
        oscillator.start(now);
        this.drones.push({ oscillator, gain, filter, base: frequency, index });
      });
      const noise = this.context.createBufferSource();
      const noiseGain = this.context.createGain();
      const noiseFilter = this.context.createBiquadFilter();
      noise.buffer = this.noiseBuffer;
      noise.loop = true;
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 210;
      noiseFilter.Q.value = .55;
      noiseGain.gain.value = .025;
      noise.connect(noiseFilter); noiseFilter.connect(noiseGain); noiseGain.connect(this.ambient);
      noise.start(now);
      this.ambientNoise = { noise, gain: noiseGain, filter: noiseFilter };
    }
    update(dt, corruption = 0, intensity = 0, boss = false) {
      if (!this.context || !this.started) return;
      const now = this.context.currentTime;
      this.drones.forEach(drone => {
        const wobble = Math.sin(now * (.12 + drone.index * .04)) * (2 + intensity * 5);
        drone.oscillator.frequency.setTargetAtTime(drone.base + wobble + corruption * 7, now, .15);
        drone.filter.frequency.setTargetAtTime(130 + intensity * 240 + corruption * 150 + drone.index * 70, now, .2);
        drone.gain.gain.setTargetAtTime((drone.index === 0 ? .06 : .028) * (1 + intensity * .5 + (boss ? .35 : 0)), now, .2);
      });
      if (this.ambientNoise) {
        this.ambientNoise.filter.frequency.setTargetAtTime(180 + corruption * 420 + intensity * 190, now, .2);
        this.ambientNoise.gain.gain.setTargetAtTime(.018 + corruption * .045 + intensity * .018, now, .2);
      }
      this.heartbeatTimer -= dt;
      if (corruption > .62 && this.heartbeatTimer <= 0) {
        this.heartbeatTimer = 1.1 - corruption * .55;
        this.heartbeat(corruption);
      }
    }
    _panNode(pan = 0) {
      if (this.context.createStereoPanner) {
        const node = this.context.createStereoPanner();
        node.pan.value = clamp(pan, -1, 1);
        return node;
      }
      return this.context.createGain();
    }
    _noise({ duration = .12, gain = .15, filter = 1000, q = .7, type = 'bandpass', pan = 0, attack = .002, destination = this.sfx, offset } = {}) {
      if (!this.context) return;
      const now = this.context.currentTime;
      const source = this.context.createBufferSource();
      const biquad = this.context.createBiquadFilter();
      const envelope = this.context.createGain();
      const panner = this._panNode(pan);
      source.buffer = this.noiseBuffer;
      biquad.type = type; biquad.frequency.value = filter; biquad.Q.value = q;
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(gain, now + attack);
      envelope.gain.exponentialRampToValueAtTime(.0001, now + duration);
      source.connect(biquad); biquad.connect(envelope); envelope.connect(panner); panner.connect(destination);
      source.start(now, offset ?? Math.random() * Math.max(.01, 2 - duration), duration + .02);
      source.stop(now + duration + .04);
    }
    _tone({ frequency = 220, endFrequency = null, duration = .14, gain = .1, type = 'sine', pan = 0, attack = .002, destination = this.sfx, detune = 0, delay = 0 } = {}) {
      if (!this.context) return;
      const now = this.context.currentTime + delay;
      const oscillator = this.context.createOscillator();
      const envelope = this.context.createGain();
      const panner = this._panNode(pan);
      oscillator.type = type; oscillator.frequency.setValueAtTime(Math.max(20, frequency), now); oscillator.detune.value = detune;
      if (endFrequency !== null) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + duration);
      envelope.gain.setValueAtTime(.0001, now);
      envelope.gain.linearRampToValueAtTime(gain, now + attack);
      envelope.gain.exponentialRampToValueAtTime(.0001, now + duration);
      oscillator.connect(envelope); envelope.connect(panner); panner.connect(destination);
      oscillator.start(now); oscillator.stop(now + duration + .03);
    }
    // La pièce et les cloisons modulent les sons du moteur. Deux ancrages
    // d'ambiance au maximum, indépendamment de la taille de la horde.
    scene(g,dt) {
      this.listenerPosition=g.camera.position;
      this.listenerYaw=g.camera.yaw;
      const spatial=g.settings.spatialAudio!==false;
      if(this.spatialEnabled!==spatial)this.sceneTimer=0;
      this.spatialEnabled=spatial;
      if(!this.context||!this.started||this.context.state==='closed')return;
      const lights=g.arena.sector?.lighting;
      if(!lights||!this.ambientNoise)return;
      if(this.room!==g.sectorId){
        this.room=g.sectorId;this.sceneTimer=0;
        this.sources=lights.slice(1,3).map(light=>new NT.Math.Vec3(...light.position));
        this._quietMachine();
        this.machineStep=0;
        this.nextMachine=this.context.currentTime+2;
      }
      this.sceneTimer-=dt;
      if(this.sceneTimer>0)return;
      this.sceneTimer=.08;
      const ctx=this.context,now=ctx.currentTime;
      if(!this.field){
        if(!ctx.createStereoPanner)return;
        this.field=[this.ambientNoise,this.drones[0]].map(layer=>{
          const pan=ctx.createStereoPanner(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
          filter.type='lowpass';gain.gain.value=0;
          layer.gain.connect(filter);filter.connect(pan);pan.connect(gain);gain.connect(this.ambient);
          return {pan,filter,gain};
        });
      }
      this.field.forEach(({pan,filter,gain},i)=>{
        const pos=this.sources[i],listener=this.listenerPosition;
        const s=this.spatialPan(pos,listener,this.listenerYaw);
        const wall=pos&&this.spatialEnabled&&g.arena.lineBlocked(listener,pos);
        pan.pan.setTargetAtTime(s.pan,now,.08);
        filter.frequency.setTargetAtTime(wall?115:(s.behind?430:1600),now,.18);
        gain.gain.setTargetAtTime(pos&&this.spatialEnabled?s.attenuation*(wall?.28:1)*(i?.95:2.5):0,now,.16);
      });
      this._machineScene(g);
    }
    _quietMachine() {
      if(!this.machine||!this.context||this.context.state==='closed')return;
      const {source,gain}=this.machine, now=this.context.currentTime;
      if(gain.gain.cancelAndHoldAtTime)gain.gain.cancelAndHoldAtTime(now);
      else gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0,now,.008);
      source.stop(now+.04);
      this.machine=null;
    }
    _machineScene(g) {
      const ctx=this.context, now=ctx.currentTime, profile=machines[this.room];
      if(ctx.state!=='running'||!this.noiseBuffer||!profile?.points||this.sources?.length!==2)return;
      // Laisser le quatrième temps muet et les signaux de combat au premier plan.
      const objective=g.waveObjective?.type;
      if(!this.spatialEnabled||!this.volume||g.extractionActive||objective==='boss'||objective==='counter'||g.player?.corruption>.62){
        this._quietMachine();
        this.nextMachine=now+2;
        return;
      }
      if(now<this.nextMachine||this.machine)return;
      const step=this.machineStep++, anchor=step%2;
      const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain();
      source.buffer=this.noiseBuffer;
      gain.gain.value=0;
      filter.type='bandpass';filter.Q.value=profile.q;
      // Variation locale sans consommer le hasard des vagues et des récompenses.
      const drift=Math.sin(step*2.37), end=profile.points[profile.points.length-1][0];
      const level=(g.enemies?.length>5 ? .5 : 1)/(anchor ? .95 : 2.5);
      for(const [time,hz,amount] of profile.points){
        filter.frequency.linearRampToValueAtTime(hz*(1+.07*drift),now+time);
        gain.gain.linearRampToValueAtTime(level*amount,now+time);
      }
      // Réutiliser l’occlusion, la distance et la rotation de l’ancrage.
      source.connect(filter);filter.connect(gain);gain.connect(this.field[anchor].filter);
      source.onended=()=>{
        source.disconnect();filter.disconnect();gain.disconnect();
        if(this.machine?.source===source)this.machine=null;
      };
      source.start(now,.2+.18*drift);
      source.stop(now+end+.02);
      this.machine={source,gain};
      this.nextMachine=now+profile.gap+drift*.75;
    }
    spatialPan(sourcePosition, listenerPosition, listenerYaw) {
      if (!sourcePosition || !listenerPosition) return { pan: 0, attenuation: 1 };
      const dx=sourcePosition.x-listenerPosition.x, dz=sourcePosition.z-listenerPosition.z;
      const dy=(sourcePosition.y||0)-(listenerPosition.y||0);
      const distance=Math.hypot(dx,dy,dz);
      const angle=Math.atan2(dx,-dz)-(listenerYaw||0);
      const behind=Math.cos(angle)<0;
      const pan=this.spatialEnabled===false||distance<.01?0:Math.sin(angle)*Math.min(1,distance/1.6);
      return {pan,behind,attenuation:(behind&&this.spatialEnabled!==false?.81:1)/(1+distance*.055)};
    }
    playAt(kind,position) {
      if(!this.started)return;
      const args=[position,this.listenerPosition,this.listenerYaw];
      if(kind==='explosion')this.explosion(...args,.82);
      else this.enemy(({tick:'hook',lever:'growl',release:'bell'})[kind]||kind,...args);
    }
    ui(kind = 'select') {
      this.init();
      if (!this.context) return;
      if (kind === 'confirm') { this._tone({ frequency: 170, endFrequency: 370, duration: .11, gain: .07, type: 'square' }); }
      else if (kind === 'error') { this._tone({ frequency: 120, endFrequency: 70, duration: .18, gain: .09, type: 'sawtooth' }); }
      else { this._tone({ frequency: 410, endFrequency: 330, duration: .055, gain: .035, type: 'square' }); }
    }
    // Horloge audio, sans temporisateur JS ni tirage dans le hasard du combat.
    // Le moteur de la scie peut pulser plus vite que le retour d'une mécanique.
    _weaponPulse(id, gap) {
      if (!this.volume || !this.init() || this.context.state !== 'running') return false;
      const now = this.context.currentTime;
      if (now < this.weaponTimers.get(id)) return false;
      this.weaponTimers.set(id, now + gap);
      return true;
    }
    weaponCue(kind, position) {
      const {pan, attenuation} = this.spatialPan(position, this.listenerPosition, this.listenerYaw);
      switch(kind) {
        case 'sawStrip':
          if (!this._weaponPulse(kind, .16)) return;
          this._noise({offset:.52, duration:.15, filter:2640, q:2.4, gain:.19});
          this._tone({frequency:1230, endFrequency:240, duration:.16, gain:.075, type:'square', delay:.026});
          break;
        case 'sawJam':
          if (!this._weaponPulse(kind, .4)) return;
          this._tone({frequency:285, endFrequency:32, duration:.31, gain:.14, type:'sawtooth'});
          this._tone({frequency:114, endFrequency:55, duration:.12, gain:.095, type:'square', delay:.11});
          break;
        case 'sawReady':
          if (!this._weaponPulse(kind, .28)) return;
          this._noise({offset:.39, duration:.055, filter:3400, q:2, gain:.1});
          this._tone({frequency:310, endFrequency:750, duration:.12, gain:.085, type:'triangle', delay:.045});
          break;
        case 'capsuleOpen':
          if (!this._weaponPulse(kind, .24)) return;
          this._noise({offset:1.04, duration:.43, attack:.025, filter:1650, q:.7, gain:.22*attenuation, pan});
          this._tone({frequency:125, endFrequency:442, duration:.35, gain:.13*attenuation, type:'triangle', pan});
          break;
        case 'capsuleEnd':
          if (!this._weaponPulse(kind, .24)) return;
          this._tone({frequency:442, endFrequency:86, duration:.28, gain:.10*attenuation, type:'triangle', pan});
          break;
        case 'echoMark':
          if (!this._weaponPulse(kind, .25)) return;
          this._tone({frequency:1030, endFrequency:1070, duration:.22, gain:.066, delay:.095});
          break;
        case 'echoHit':
          if (!this._weaponPulse(kind, .25)) return;
          this._tone({frequency:1070, endFrequency:390, duration:.19, gain:.10, delay:.065});
          this._tone({frequency:1064, endFrequency:320, duration:.26, gain:.07, delay:.155});
          break;
      }
    }
    gun(id, pan = 0, heat = 0) {
      if (id === 'saw') {
        if (!this._weaponPulse(id, .042)) return;
        const load = clamp(heat, 0, 1);
        const motor = 102 + 112*load;
        this._tone({frequency:motor, endFrequency:motor*1.35, duration:.14, gain:.105, type:'sawtooth', pan});
        this._noise({offset:this.context.currentTime%1, duration:.09, filter:970+1630*load, q:2.2, gain:.14, pan});
        return;
      }
      if (id === 'capsule') {
        if (!this._weaponPulse(id, .16)) return;
        this._noise({offset:.71, duration:.21, filter:590, type:'lowpass', gain:.32, pan});
        this._tone({frequency:156, endFrequency:38, duration:.31, gain:.24, type:'triangle', pan});
        this._tone({frequency:465, endFrequency:195, duration:.085, gain:.062, type:'square', delay:.045, pan});
        return;
      }
      if (id === 'echo') {
        if (!this._weaponPulse(id, .16)) return;
        this._noise({offset:.91, duration:.125, filter:2850, gain:.18, q:1.4, pan});
        this._tone({frequency:610, endFrequency:67, duration:.18, gain:.18, type:'sawtooth', pan});
        this._tone({frequency:186, endFrequency:65, duration:.24, gain:.11, delay:.028, pan});
        return;
      }
      this.init();
      if (!this.context) return;
      if (id === 'shotgun') {
        this._noise({ duration: .22, gain: .40, filter: 760, q: .4, type: 'lowpass', pan });
        this._tone({ frequency: 92, endFrequency: 41, duration: .24, gain: .27, type: 'square', pan });
        this._noise({ duration: .08, gain: .22, filter: 2200, q: 1.1, pan });
      } else if (id === 'nailgun') {
        this._noise({ duration: .09, gain: .20, filter: 1800, q: 2.2, pan });
        this._tone({ frequency: 260, endFrequency: 82, duration: .12, gain: .14, type: 'sawtooth', pan });
        setTimeout(() => this._tone({ frequency: 1150, endFrequency: 610, duration: .06, gain: .035, type: 'square', pan }), 18);
      } else if (id === 'smg') {
        this._noise({ duration: .065, gain: .15, filter: 1400, q: .55, pan });
        this._tone({ frequency: 135, endFrequency: 72, duration: .075, gain: .10, type: 'square', pan });
      } else if (id === 'chainlance') {
        this._noise({ duration: .18, gain: .28, filter: 880, q: .9, type: 'lowpass', pan });
        this._tone({ frequency: 180, endFrequency: 48, duration: .24, gain: .19, type: 'sawtooth', pan });
        setTimeout(() => this._noise({ duration:.12,gain:.10,filter:2900,q:3.5,pan }), 34);
      } else if (id === 'exorcist') {
        this._tone({ frequency: 510, endFrequency: 270, duration: .07, gain: .055, type: 'sawtooth', pan });
        this._noise({ duration:.055,gain:.065,filter:3300,q:4.2,pan });
      } else {
        this._noise({ duration: .105, gain: .24, filter: 1050, q: .65, pan });
        this._tone({ frequency: 116, endFrequency: 58, duration: .13, gain: .15, type: 'square', pan });
      }
    }
    melee() {
      this.init();
      this._noise({ duration:.12,gain:.12,filter:760,q:.8,type:'lowpass' });
      this._tone({ frequency:148,endFrequency:58,duration:.13,gain:.09,type:'triangle' });
    }
    dryFire() { this.init(); this._noise({ duration: .035, gain: .05, filter: 3100, q: 4 }); this._tone({ frequency: 680, endFrequency: 420, duration: .045, gain: .025, type: 'square' }); }
    reload(stage = 'start') {
      this.init();
      if (stage === 'end') { this._noise({ duration:.05,gain:.08,filter:2100,q:2.8 }); this._tone({frequency:260,endFrequency:180,duration:.06,gain:.04,type:'square'}); }
      else { this._noise({ duration:.08,gain:.07,filter:1100,q:1.8 }); this._tone({frequency:150,endFrequency:210,duration:.07,gain:.035,type:'triangle'}); }
    }
    hit(headshot = false) {
      this.init();
      this._tone({ frequency: headshot ? 1260 : 780, endFrequency: headshot ? 840 : 520, duration: .055, gain: headshot ? .075 : .045, type: 'sine' });
      if (headshot) this._noise({ duration:.045,gain:.045,filter:3500,q:4 });
    }
    hurt(amount = 10) {
      this.init();
      this._noise({ duration:.14,gain:clamp(.08+amount*.004,.08,.22),filter:420,q:.7,type:'lowpass' });
      this._tone({ frequency:76,endFrequency:42,duration:.18,gain:.12,type:'sawtooth' });
    }
    foley(kind,position,listener,yaw,heavy,wet,force=1){
      if(!this.context||!this.started||!this.volume||this.context.state!=='running')return;
      const t=this.context.currentTime,step=kind==='step';
      // Fenêtres séparées pour que les pas d'une horde ne couvrent pas
      // le premier impact au sol. Aucune consommation du hasard du combat.
      if(step){
        if(t<(this.nextFoot??0))return;
        this.nextFoot=t+(heavy?.14:.093);
      }else{
        if(t<(this.nextDrop??0))return;
        this.nextDrop=t+.071;
      }
      const {pan,attenuation}=this.spatialPan(position,listener,yaw);
      const volume=attenuation*clamp(force,.27,1.3)*(step?.28:.97);
      const offset=(.3+t*.81)%1.36;
      this._noise({offset,pan,type:'lowpass',filter:heavy?287:424,duration:heavy?.243:.148,gain:volume*(heavy?.373:.252)});
      this._tone({pan,type:'triangle',frequency:heavy?96:138,endFrequency:heavy?32:44,
        delay:.009,duration:heavy?.242:.115,gain:volume*.113});
      if(wet)this._noise({offset:offset+.176,pan,filter:1460,q:.76,duration:.32,attack:.035,gain:volume*.217});
      else if(heavy||!step){
        this._noise({offset:offset+.062,pan,filter:1838,q:2.63,duration:.114,gain:volume*.089});
        this._tone({pan,frequency:heavy?453:703,endFrequency:heavy?397:635,duration:.159,gain:volume*.027,delay:.046});
      }
    }
    enemy(kind = 'growl', position, listener, yaw = 0) {
      this.init();
      const spatial = this.spatialPan(position, listener, yaw);
      const gain = spatial.attenuation;
      if (kind === 'scream') {
        this._noise({duration:.35,gain:.15*gain,filter:1400,q:3.5,pan:spatial.pan});
        this._tone({frequency:480,endFrequency:130,duration:.38,gain:.09*gain,type:'sawtooth',pan:spatial.pan});
      } else if (kind === 'bell') {
        this._tone({frequency:124,endFrequency:104,duration:1.2,gain:.16*gain,type:'sine',pan:spatial.pan});
        this._tone({frequency:248,endFrequency:210,duration:.9,gain:.055*gain,type:'sine',pan:spatial.pan});
      } else if (kind === 'hook') {
        this._noise({duration:.16,gain:.09*gain,filter:2500,q:1.4,pan:spatial.pan});
        this._tone({frequency:880,endFrequency:240,duration:.17,gain:.05*gain,type:'sawtooth',pan:spatial.pan});
      } else {
        this._noise({duration:.22,gain:.09*gain,filter:260,q:1.7,pan:spatial.pan,type:'lowpass'});
        this._tone({frequency:88+Math.random()*45,endFrequency:48,duration:.25,gain:.055*gain,type:'sawtooth',pan:spatial.pan});
      }
    }
    explosion(position, listener, yaw = 0, strength = 1) {
      this.init();
      const spatial = this.spatialPan(position, listener, yaw);
      const gain = spatial.attenuation * strength;
      this._noise({duration:.42,gain:.42*gain,filter:430,q:.45,type:'lowpass',pan:spatial.pan});
      this._tone({frequency:70,endFrequency:25,duration:.48,gain:.28*gain,type:'square',pan:spatial.pan});
    }
    pickup() { this.init(); this._tone({frequency:330,endFrequency:820,duration:.16,gain:.065,type:'sine'}); }
    wave() { this.init(); this._tone({frequency:92,endFrequency:184,duration:.65,gain:.14,type:'sawtooth'}); this._tone({frequency:138,endFrequency:276,duration:.72,gain:.07,type:'sine'}); }
    ability() { this.init(); this._noise({duration:.32,gain:.18,filter:980,q:1.4}); this._tone({frequency:64,endFrequency:350,duration:.35,gain:.17,type:'sawtooth'}); }
    shield() { this.init(); this._tone({frequency:165,endFrequency:540,duration:.28,gain:.12,type:'sine'}); this._noise({duration:.22,gain:.07,filter:1800,q:4}); }
    heartbeat(intensity = 1) {
      this._tone({frequency:64,endFrequency:42,duration:.16,gain:.10*intensity,type:'sine',destination:this.ambient});
      setTimeout(() => this._tone({frequency:58,endFrequency:38,duration:.13,gain:.07*intensity,type:'sine',destination:this.ambient}), 150);
    }
    boss() {
      this.init();
      this._tone({frequency:44,endFrequency:28,duration:1.6,gain:.25,type:'sawtooth'});
      this._noise({duration:1.25,gain:.18,filter:190,q:1.1,type:'lowpass'});
    }
  }

  NT.AudioManager = AudioManager;
})();
