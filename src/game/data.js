(function () {
  'use strict';

  const NT = window.NT = window.NT || {};

  const COLORS = {
    bone: 0xd8c4b5,
    flesh: 0x7c252c,
    fleshBright: 0xc44745,
    iron: 0x34393c,
    ironLight: 0x697277,
    black: 0x09090a,
    amber: 0xd28b46,
    ritual: 0xbd202c,
    cyan: 0x4cabb0,
    violet: 0x8e3f73,
    bile: 0x798348,
    white: 0xf1e8df
  };

  const CLASSES = {
    bulwark: {
      id: 'bulwark', name: 'Rempart', icon: '▰', abilityName: 'Égide cinétique',
      description: 'Opérateur blindé capable d’absorber une rupture brutale.',
      health: 125, armor: 80, speed: 5.15, damage: 1.0, corruptionResist: .12,
      abilityCooldown: 28, abilityDuration: 6,
      passive: 'Les dégâts reçus sous 35 % de santé sont réduits de 18 %.'
    },
    executioner: {
      id: 'executioner', name: 'Exécuteur', icon: '✣', abilityName: 'Frénésie balistique',
      description: 'Spécialiste du démembrement et des enchaînements meurtriers.',
      health: 105, armor: 45, speed: 5.65, damage: 1.15, corruptionResist: .04,
      abilityCooldown: 25, abilityDuration: 7,
      passive: 'Les éliminations rapprochées rendent 3 points d’armure.'
    },
    occultist: {
      id: 'occultist', name: 'Occultiste', icon: '◈', abilityName: 'Nova d’exorcisme',
      description: 'Technicien rituel utilisant la Souillure contre le Nexus.',
      health: 92, armor: 38, speed: 5.45, damage: 1.02, corruptionResist: .38,
      abilityCooldown: 22, abilityDuration: 1.2,
      passive: 'Plus la Souillure est élevée, plus la capacité inflige de dégâts.'
    }
  };

  const DIFFICULTIES = {
    containment: { id:'containment', name:'Confinement local', enemyHealth:.82, enemyDamage:.75, count:.82, speed:.95, reward:1.05, corruption:.8, shardRate:.8 },
    unstable: { id:'unstable', name:'Brèche instable', enemyHealth:1, enemyDamage:1, count:1, speed:1, reward:1, corruption:1, shardRate:1 },
    red: { id:'red', name:'Liturgie rouge', enemyHealth:1.22, enemyDamage:1.25, count:1.15, speed:1.08, reward:1.18, corruption:1.22, shardRate:1.35 },
    nexus: { id:'nexus', name:'Nexus ouvert', enemyHealth:1.52, enemyDamage:1.5, count:1.28, speed:1.15, reward:1.38, corruption:1.5, shardRate:1.8 }
  };

  const WEAPONS = {
    rifle: {
      id:'rifle', slot:1, name:'WARD-9', subtitle:'AUTO · BALISTIQUE', icon:'W9',
      damage:24, fireRate:10.2, pellets:1, spread:.009, movingSpread:.014, range:72,
      magazine:30, reserve:180, reload:1.75, recoil:.024, kick:.075, automatic:true,
      headMultiplier:1.75, penetration:0, falloffStart:30, falloffEnd:68,
      color:0x59656a, emissive:0xb92931, unlockWave:1, price:0
    },
    shotgun: {
      id:'shotgun', slot:2, name:'ABSOLUTION', subtitle:'POMPE · CONCUSSIF', icon:'SG',
      damage:16, fireRate:1.06, pellets:10, spread:.071, movingSpread:.022, range:34,
      magazine:8, reserve:56, reload:2.35, recoil:.085, kick:.19, automatic:false,
      headMultiplier:1.35, penetration:0, falloffStart:8, falloffEnd:30,
      color:0x4d3b34, emissive:0xd47d3e, unlockWave:1, price:0
    },
    smg: {
      id:'smg', slot:3, name:'SPINE RIPPER', subtitle:'AUTO · SUPPRESSION', icon:'SR',
      damage:14, fireRate:15.5, pellets:1, spread:.018, movingSpread:.018, range:52,
      magazine:45, reserve:270, reload:1.55, recoil:.017, kick:.045, automatic:true,
      headMultiplier:1.6, penetration:0, falloffStart:22, falloffEnd:50,
      color:0x4e5257, emissive:0x8b3f70, unlockWave:3, price:420
    },
    nailgun: {
      id:'nailgun', slot:4, name:'CLOUEUR RITUEL', subtitle:'SEMI · PERFORANT', icon:'CR',
      damage:88, fireRate:2.25, pellets:1, spread:.004, movingSpread:.008, range:90,
      magazine:12, reserve:72, reload:2.15, recoil:.055, kick:.13, automatic:false,
      headMultiplier:2.05, penetration:2, falloffStart:48, falloffEnd:90,
      color:0x363c3f, emissive:0x4caab0, tracerColor:0x65e4e8,
      mechanic:'Traverse plusieurs corps et récompense les tirs de précision.',
      unlockWave:5, price:760
    },
    chainlance: {
      id:'chainlance', slot:5, name:'VESPER', subtitle:'LANCE-CHAÎNES · ENTRAVE', icon:'VS',
      damage:132, fireRate:1.35, pellets:1, spread:.0035, movingSpread:.007, range:58,
      magazine:6, reserve:36, reload:2.55, recoil:.072, kick:.18, automatic:false,
      headMultiplier:1.65, penetration:1, falloffStart:34, falloffEnd:58,
      color:0x3c3438, emissive:0xb94f86, tracerColor:0xe268b1, special:'chain_pull',
      mechanic:'Harponne les castes non boss, les attire et ralentit leur fuite.',
      unlockWave:7, price:1080
    },
    exorcist: {
      id:'exorcist', slot:6, name:'SANCTIFICATEUR', subtitle:'FAISCEAU · PURIFICATEUR', icon:'SX',
      damage:18, fireRate:12.5, pellets:1, spread:.006, movingSpread:.011, range:66,
      magazine:52, reserve:260, reload:2.05, recoil:.012, kick:.035, automatic:true,
      headMultiplier:1.45, penetration:0, falloffStart:40, falloffEnd:66,
      color:0x273f42, emissive:0x65e6df, tracerColor:0x7ffbf1, special:'purifier',
      mechanic:'Convertit la Souillure en dégâts et brûle les entités psychiques.',
      unlockWave:9, price:1420
    },
    saw: {
      id:'saw', slot:2, name:'SCIE DE DÉPOSE', subtitle:'CONTACT · DÉMONTAGE', icon:'SD',
      damage:36, fireRate:9, pellets:1, spread:0, movingSpread:0, range:2.45,
      magazine:36, reserve:180, reload:1.9, recoil:.002, kick:.022, automatic:true,
      headMultiplier:1.2, penetration:0, falloffStart:2.45, falloffEnd:2.45,
      color:0x544235, emissive:0xffb05d, tracerColor:0xffb15e, special:'strip',
      mechanic:'Maintenez quatre contacts sur le plastron de l’Écorché pour le retirer. Relâchez avant le douzième cycle pour éviter 1,4 s de blocage.',
      unlockWave:1, price:0
    },
    capsule: {
      id:'capsule', slot:3, name:'LANCE-GRENADES DE CONFINEMENT', subtitle:'CAPSULE · ENTRAVE', icon:'LC',
      damage:108, fireRate:1.4, pellets:1, spread:.004, movingSpread:.006, range:70,
      magazine:4, reserve:24, reload:2.1, recoil:.05, kick:.137, automatic:false,
      headMultiplier:1.25, penetration:0, falloffStart:28, falloffEnd:70,
      color:0x304642, emissive:0x45e9b5, tracerColor:0x45e9b5, special:'contain',
      mechanic:'Visez le sol ou une cible. Après 0,32 s, une zone de 3,8 m ralentit les ennemis hors boss pendant 3,2 s. Un nouveau tir remplace la zone.',
      unlockWave:3, price:420
    },
    echo: {
      id:'echo', slot:4, name:'LUNETTE D’ÉCHO', subtitle:'PRÉCISION · RÉSONANCE', icon:'LE',
      damage:96, fireRate:1.4, pellets:1, spread:.001, movingSpread:.006, range:90,
      magazine:8, reserve:48, reload:2.25, recoil:.046, kick:.126, automatic:false,
      headMultiplier:2, penetration:0, falloffStart:60, falloffEnd:90,
      color:0x443b50, emissive:0xcb9cff, tracerColor:0xcb9cff, special:'echo',
      mechanic:'Le premier tir garde son axe jusqu’au premier mur pendant 4 s. Touchez une cible sur cet axe au tir suivant pour multiplier ses dégâts par 2,5.',
      unlockWave:5, price:760
    }
  };

  function loadout(options={}) {
    const active=id=>options!=null && Object.hasOwn(options,id) && options[id]===true;
    return ['rifle',active('saw')?'saw':'shotgun',active('capsule')?'capsule':'smg',
      active('echo')?'echo':'nailgun','chainlance','exorcist'];
  }

  const ENEMIES = {
    sutured: {
      id:'sutured', name:'Le Suturé', icon:'☷', role:'Meute', description:'Ouvrier de chair recousu, rapide et presque dépourvu d’instinct de conservation.',
      unlockWave:1, cost:1, weight:10, health:82, speed:2.85, radius:.42, height:1.68,
      damage:10, attackRange:1.15, attackCooldown:1.05, reward:16, score:100,
      color:0x7c2a2e, emissive:0x320006, pattern:2, corruptionAura:0
    },
    hookbearer: {
      id:'hookbearer', name:'Le Porte-Crochet', icon:'⌁', role:'Contrôle', description:'Geôlier émacié qui arrache les opérateurs à leur position par une chaîne vivante.',
      unlockWave:2, cost:3, weight:5, health:205, speed:1.95, radius:.48, height:2.25,
      damage:15, attackRange:1.5, attackCooldown:1.4, reward:42, score:260,
      color:0x6f3435, emissive:0x6d151d, pattern:2, corruptionAura:.012,
      abilityCooldown:5.3, abilityRange:14
    },
    cherub: {
      id:'cherub', name:'Chérubin de Chair', icon:'♢', role:'Harceleur aérien', description:'Petite entité ailée dont les aiguilles osseuses saturent les lignes de tir.',
      unlockWave:3, cost:2, weight:6, health:72, speed:3.35, radius:.34, height:.8,
      damage:8, attackRange:16, attackCooldown:1.65, reward:28, score:180,
      color:0x9d5b58, emissive:0x8c2731, pattern:2, corruptionAura:.02, flying:true
    },
    confessor: {
      id:'confessor', name:'Le Confesseur', icon:'▥', role:'Tireur rituel', description:'Liturgiste masqué qui projette des sentences perforantes à longue portée.',
      unlockWave:4, cost:4, weight:4, health:250, speed:1.35, radius:.46, height:2.18,
      damage:17, attackRange:24, attackCooldown:2.55, reward:55, score:360,
      color:0x373a3c, emissive:0xa22d39, pattern:1, corruptionAura:.018
    },
    grinder: {
      id:'grinder', name:'Ascète Broyeur', icon:'▰', role:'Brute', description:'Masse blindée soudée à un mécanisme d’écrasement. Sa charge rompt les formations.',
      unlockWave:5, cost:7, weight:2.7, health:820, speed:1.28, radius:.78, height:2.65,
      damage:30, attackRange:1.75, attackCooldown:1.85, reward:120, score:800,
      color:0x3c3333, emissive:0x7b2028, pattern:1, corruptionAura:.025,
      abilityCooldown:7.5, abilityRange:15
    },
    flayed: {
      id:'flayed', name:'L’Écorché Liturgique', icon:'◫', role:'Avant-garde blindée', description:'Guerrier sans peau portant un reliquaire frontal. Son plastron détourne les tirs qui ne visent pas ses points faibles.',
      unlockWave:5, cost:5, weight:3.8, health:460, speed:1.72, radius:.58, height:2.32,
      damage:22, attackRange:1.55, attackCooldown:1.25, reward:76, score:510,
      color:0x8d3034, emissive:0xa01827, pattern:2, corruptionAura:.018,
      abilityCooldown:5.8, abilityRange:11, frontalArmor:.58
    },
    bell: {
      id:'bell', name:'La Cloche Vivante', icon:'◒', role:'Support', description:'Reliquaire ambulant dont la résonance accélère et renforce les entités voisines.',
      unlockWave:6, cost:6, weight:2.4, health:510, speed:.95, radius:.66, height:2.5,
      damage:13, attackRange:1.4, attackCooldown:1.6, reward:105, score:700,
      color:0x443a36, emissive:0xd08a44, pattern:1, corruptionAura:.045,
      abilityCooldown:6.2, abilityRange:12
    },
    twin: {
      id:'twin', name:'Jumelle du Voile', icon:'⋈', role:'Assassin', description:'Prédateur synchronisé qui traverse brièvement le voile pour frapper dans le dos.',
      unlockWave:7, cost:5, weight:3, health:285, speed:4.15, radius:.4, height:1.85,
      damage:19, attackRange:1.25, attackCooldown:.9, reward:78, score:520,
      color:0x59334f, emissive:0xad4d88, pattern:4, corruptionAura:.025,
      abilityCooldown:4.7, abilityRange:10
    },
    choir: {
      id:'choir', name:'Chœur des Plaies', icon:'◉', role:'Psychique', description:'Agrégat vocal semi-immatériel qui nourrit la Souillure et crée des signatures trompeuses.',
      unlockWave:8, cost:6, weight:2.1, health:390, speed:1.6, radius:.62, height:2.1,
      damage:11, attackRange:18, attackCooldown:2.1, reward:96, score:660,
      color:0x553040, emissive:0xc0578b, pattern:4, corruptionAura:.09, flying:true
    },
    gatekeeper: {
      id:'gatekeeper', name:'Gardien du Seuil', icon:'♜', role:'Boss', description:'Geôlier cardinal couronné de clous. Il exécute l’ordre de fermeture et traite chaque opérateur resté à l’intérieur comme une intrusion.',
      unlockWave:5, cost:0, weight:0, health:3900, speed:1.48, radius:1.15, height:3.9,
      damage:34, attackRange:2.2, attackCooldown:1.4, reward:700, score:6000,
      color:0x312f31, emissive:0xc12632, pattern:1, corruptionAura:.12,
      abilityCooldown:5.2, abilityRange:24, boss:true
    },
    archdeacon: {
      id:'archdeacon', name:'Archidiacre des Nerfs', icon:'☿', role:'Boss psychique', description:'Prélat suspendu à un réseau de tendons conducteurs. Il condamne des zones entières avant de siphonner la Souillure des survivants.',
      unlockWave:10, cost:0, weight:0, health:4750, speed:1.18, radius:1.05, height:3.55,
      damage:29, attackRange:26, attackCooldown:1.75, reward:900, score:8200,
      color:0x54233e, emissive:0xd54b9a, pattern:4, corruptionAura:.16,
      abilityCooldown:5.7, abilityRange:28, boss:true, flying:true
    }
  };

  const WAVE_MODIFIERS = [
    { id:'standard', name:'STANDARD', minWave:1, weight:8, description:'Aucune anomalie supplémentaire.', enemySpeed:1, enemyDamage:1, corruption:1 },
    { id:'blackout', name:'EXTINCTION', minWave:3, weight:2.7, description:'Le brouillard se resserre et la lumière du casque devient vitale.', enemySpeed:1.04, enemyDamage:1, corruption:1.12, fogNear:13, fogFar:43 },
    { id:'frenzy', name:'FRÉNÉSIE', minWave:4, weight:2.2, description:'Les entités se déplacent et attaquent plus vite.', enemySpeed:1.27, enemyDamage:1.08, corruption:1.05 },
    { id:'hemorrhage', name:'HÉMORRAGIE', minWave:5, weight:1.8, description:'Les morts violentes peuvent provoquer une rupture organique.', enemySpeed:1, enemyDamage:1.08, corruption:1.1, volatileDeaths:.22 },
    { id:'chains', name:'PLUIE DE CHAÎNES', minWave:6, weight:1.5, description:'Le plafond du Nexus marque périodiquement une zone d’impact.', enemySpeed:1, enemyDamage:1, corruption:1.1, chainStorm:true },
    { id:'sacrament', name:'SACREMENT NOIR', minWave:7, weight:1.4, description:'Les castes d’élite reçoivent une onction supplémentaire.', enemySpeed:1.08, enemyDamage:1.18, corruption:1.22, eliteHealth:1.3 },
    { id:'silence', name:'SILENCE LITURGIQUE', minWave:8, weight:1.2, description:'Les capacités se rechargent plus lentement et les soins sont réduits.', enemySpeed:1, enemyDamage:1.12, corruption:1.18, abilityRate:.65, healingRate:.65 },
    { id:'vigil', name:'VEILLE', minWave:4, weight:1.9, description:'Au sol, la meute accélère dans votre dos. Regardez-la pour la freiner.' },
    { id:'responsory', name:'RÉPONS', minWave:6, weight:1.7, description:'Les tirs se séparent, sauf les crochets. À distance, passez entre les deux.' },
    { id:'penance', name:'PÉNITENCE', minWave:8, weight:1.6, description:'Un tir mortel au corps souille. Achevez à la tête ou à la crosse pour purifier.' }
  ];

  const UPGRADES = [
    { id:'ballistic_oath', name:'Serment balistique', icon:'✦', rarity:'GREFFE OFFENSIVE', description:'+12 % de dégâts avec toutes les armes.', max:5, effects:{ damageMul:.12 } },
    { id:'deep_mag', name:'Chargeur profond', icon:'▥', rarity:'MODIFICATION D’ARME', description:'+20 % de capacité de chargeur et recharge immédiate.', max:3, effects:{ magazineMul:.20, refill:true } },
    { id:'rapid_cycle', name:'Cycle accéléré', icon:'»', rarity:'MODIFICATION D’ARME', description:'+10 % de cadence de tir.', max:4, effects:{ fireRateMul:.10 } },
    { id:'quick_hands', name:'Mains de greffeur', icon:'⌁', rarity:'GREFFE NEURALE', description:'Temps de rechargement réduit de 15 %.', max:4, effects:{ reloadMul:-.15 } },
    { id:'steady_hands', name:'Ligaments stabilisés', icon:'⌖', rarity:'GREFFE NEURALE', description:'Dispersion et recul réduits de 14 %.', max:4, effects:{ spreadMul:-.14, recoilMul:-.14 } },
    { id:'field_surgery', name:'Sutures de campagne', icon:'+', rarity:'GREFFE VITALE', description:'+24 santé maximale et rend 24 santé.', max:4, effects:{ maxHealth:24, heal:24 } },
    { id:'plate_graft', name:'Plaques sous-cutanées', icon:'▰', rarity:'GREFFE DÉFENSIVE', description:'+22 armure maximale et rend 22 armure.', max:4, effects:{ maxArmor:22, armor:22 } },
    { id:'fleet_foot', name:'Tendons de fuite', icon:'↟', rarity:'GREFFE MOTRICE', description:'+8 % de vitesse de déplacement.', max:3, effects:{ speedMul:.08 } },
    { id:'salvage', name:'Dîme du récupérateur', icon:'◆', rarity:'PROTOCOLE LOGISTIQUE', description:'+18 % d’essence gagnée.', max:3, effects:{ essenceMul:.18 } },
    { id:'blood_tithe', name:'Dîme sanguine', icon:'♥', rarity:'PACTE INTERDIT', description:'Les dégâts infligés rendent 1,5 % de santé.', max:3, effects:{ lifesteal:.015 } },
    { id:'chain_arc', name:'Arc de condamnation', icon:'ϟ', rarity:'MUNITIONS RITUELLES', description:'12 % de chance d’arc électrique vers une cible proche.', max:3, effects:{ chainChance:.12, chainDamage:.38 } },
    { id:'rupture', name:'Rupture posthume', icon:'✹', rarity:'MUNITIONS RITUELLES', description:'10 % de chance qu’une élimination explose et blesse les proches.', max:3, effects:{ ruptureChance:.10, ruptureDamage:62 } },
    { id:'head_hunter', name:'Doctrine céphalique', icon:'◎', rarity:'PROTOCOLE OFFENSIF', description:'+22 % aux multiplicateurs de point faible.', max:3, effects:{ headMul:.22 } },
    { id:'purity', name:'Filtre de pureté', icon:'◇', rarity:'GREFFE OCCULTE', description:'Gain de Souillure réduit de 18 %.', max:4, effects:{ corruptionResist:.18 } },
    { id:'overcharge', name:'Nerf surchargé', icon:'Q', rarity:'GREFFE OCCULTE', description:'Recharge de capacité accélérée de 15 %.', max:4, effects:{ abilityRate:.15 } },
    { id:'grenadier', name:'Ceinture d’exorciste', icon:'●', rarity:'PROTOCOLE EXPLOSIF', description:'+1 grenade maximale et remplit les charges.', max:2, effects:{ maxGrenades:1, refillGrenades:true } },
    { id:'elite_plates', name:'Plaques de trophée', icon:'♜', rarity:'PACTE DE CHASSE', description:'Une élimination d’élite rend 18 armure.', max:3, effects:{ armorOnElite:18 } },
    { id:'penetrator', name:'Pieux à âme creuse', icon:'⇥', rarity:'MODIFICATION D’ARME', description:'+1 cible traversée par les projectiles.', max:2, effects:{ penetration:1 } },
    { id:'last_rite', name:'Dernier rite', icon:'†', rarity:'GREFFE UNIQUE', description:'Une fois par vague, un coup fatal vous laisse à 1 santé.', max:1, unique:true, effects:{ lastRite:true } },
    { id:'execution_protocol', name:'Protocole d’agonie', icon:'!', rarity:'PACTE INTERDIT', description:'+28 % de dégâts lorsque votre santé est sous 35 %.', max:1, unique:true, effects:{ lowHealthDamage:.28 } }
  ];

  const META_UPGRADES = {
    vitalSeal: { id:'vitalSeal', name:'Sceau vital', icon:'+', max:5, baseCost:3, description:'+5 % de santé maximale par rang.' },
    ordinance: { id:'ordinance', name:'Doctrine d’ordonnance', icon:'✦', max:5, baseCost:4, description:'+3 % de dégâts par rang.' },
    reinforced: { id:'reinforced', name:'Plaque mémorielle', icon:'▰', max:5, baseCost:3, description:'+8 armure de départ par rang.' },
    scavenger: { id:'scavenger', name:'Droit de récupération', icon:'◆', max:5, baseCost:3, description:'+35 essence au départ par rang.' },
    ward: { id:'ward', name:'Paroi mentale', icon:'◇', max:5, baseCost:4, description:'Souillure reçue réduite de 4 % par rang.' },
    munitions: { id:'munitions', name:'Réserve scellée', icon:'▥', max:5, baseCost:3, description:'+6 % de munitions de réserve par rang.' }
  };

  const STATIONS = {
    shock: { id:'shock', name:'SURCHARGER LE RÉSEAU', cost:180, cooldown:28, description:'Électrocute les entités proches du noyau.' },
    ammo: { id:'ammo', name:'RÉQUISITIONNER DES MUNITIONS', cost:120, cooldown:4, description:'Rend 55 % des réserves de toutes les armes.' },
    med: { id:'med', name:'PURIFICATION MÉDICALE', cost:140, cooldown:8, description:'Rend 55 santé et retire de la Souillure.' },
    armory: { id:'armory', name:'DÉVERROUILLER L’ARME', cost:0, cooldown:0, instances:4, description:'Ajoute l’arme au cycle de sélection.' }
  };

  // Plans sérialisables : Arena reconstruit chaque secteur sans partager d'état mutable.
  // geometry: [mesh, material, x, y, z, sx, sy, sz, collider?, tag?]
  // cover: [x, y, z, sx, sy, sz, material] ; pillars: [x, z, ringMaterial]
  // stations: [id, type, x, z, material, weapon?]
  const SECTORS = {
    sanctum: {
      id:'sanctum', name:'Sanctuaire de Fer',
      description:'Le nœud originel, un autel mécanique encerclé de cages et de reliquaires industriels.',
      objectiveAccent:'ritual', startPosition:[0,0,13],
      objectiveAnchors:{ hold:[0,0,-7], extraction:[0,0,18] },
      bounds:{ minX:-24.7,maxX:24.7,minZ:-24.7,maxZ:24.7 },
      floor:{ width:52,depth:52,grooveStep:5,sigilStep:10 },
      gate:{ position:[0,3.8,-7],outer:10.2,middle:7.9,inner:5.8,disc:7.8 },
      lighting:[
        { position:[0,3.2,-8],color:0xd92f42,power:7 },
        { position:[-11,2.2,5],color:0x4ac1c8,power:4.2 },
        { position:[12,2,-9],color:0xd08742,power:3.5 }
      ],
      geometry:[
        ['cylinder12','wallDark',0,.3,-7,10,.6,10,true,'dais'],
        ['cylinder12','rust',0,.66,-7,7.7,.16,7.7,false,'dais-ring'],
        ['cube','wallDark',-4.9,3.2,-7,1.25,6.5,2.1,true,'gate-pillar'],
        ['cube','wallDark',4.9,3.2,-7,1.25,6.5,2.1,true,'gate-pillar'],
        ['cube','rust',-20,.25,17,5,.5,5,true,'cage-base'],
        ['cube','rust',20,.25,17,5,.5,5,true,'cage-base']
      ],
      cover:[
        [-8,1,7,4,2,1.4,'fleshDark'],[8,1,7,4,2,1.4,'rust'],[-8,1,-17,4,2,1.4,'rust'],[8,1,-17,4,2,1.4,'fleshDark'],
        [-18,1,-8,1.4,2,4,'rust'],[18,1,-8,1.4,2,4,'rust'],[-18,1,9,1.4,2,4,'fleshDark'],[18,1,9,1.4,2,4,'rust'],
        [-5,.8,17,3,1.6,2.1,'rust'],[5,.8,17,3,1.6,2.1,'fleshDark']
      ],
      pillars:[[-13,-13,'ritual'],[13,-13,'rust'],[-13,13,'rust'],[13,13,'ritual'],[-17,0,'rust'],[17,0,'ritual'],[0,16,'rust']],
      stations:[
        ['shock','shock',0,2.2,'cyan'],['ammo','ammo',-9,2,'amber'],['med','med',9,2,'ritual'],
        ['armory-smg','armory',-9,-11.5,'portal','smg'],['armory-nailgun','armory',9,-11.5,'cyan','nailgun'],
        ['armory-chainlance','armory',-14.5,-4,'portal','chainlance'],['armory-exorcist','armory',14.5,-4,'cyan','exorcist']
      ],
      spawns:[[-22,-21],[-14,-22],[-5,-22],[5,-22],[14,-22],[22,-21],[-22,-12],[-22,-3],[-22,7],[-22,12],[-21,22],[22,-12],[22,-3],[22,7],[22,12],[21,22],[-14,22],[-5,22],[5,22],[14,22]]
    },
    nave: {
      id:'nave', name:'Nef des Sutures',
      description:'Une nef axiale scandée de piliers-côtes et de couvertures latérales qui imposent des tirs croisés.',
      objectiveAccent:'amber', startPosition:[0,0,25],
      objectiveAnchors:{ hold:[0,0,-23], extraction:[0,0,24] },
      bounds:{ minX:-19.7,maxX:19.7,minZ:-30.7,maxZ:30.7 },
      floor:{ width:42,depth:64,grooveStep:5,sigilStep:10 },
      gate:{ position:[0,3.8,-25],outer:11.2,middle:8.7,inner:6.2,disc:8.6 },
      lighting:[
        { position:[0,3.5,-25],color:0xe4a554,power:7.2 },
        { position:[-14,2.7,3],color:0xd44051,power:4 },
        { position:[14,2.7,13],color:0x4ac1c8,power:3.8 }
      ],
      geometry:[
        ['cube','floorAlt',0,.12,-25,17,.24,10,false,'chancel'],
        ['cube','ritual',0,.27,-25,15,.04,.18,false,'axial-sigil'],
        ['cube','wallDark',-6,3.2,-25,1.35,6.6,2.2,true,'gate-pillar'],
        ['cube','wallDark',6,3.2,-25,1.35,6.6,2.2,true,'gate-pillar'],
        ['cube','wallDark',-14.5,2.1,-14,1.2,4.2,8,true,'side-chapel'],
        ['cube','wallDark',14.5,2.1,-14,1.2,4.2,8,true,'side-chapel'],
        ['cube','wallDark',-14.5,2.1,14,1.2,4.2,8,true,'side-chapel'],
        ['cube','wallDark',14.5,2.1,14,1.2,4.2,8,true,'side-chapel'],
        ['cube','rust',0,6,-14,28,.55,.8,false,'rib-arch'],
        ['cube','rust',0,6,0,28,.55,.8,false,'rib-arch'],
        ['cube','rust',0,6,14,28,.55,.8,false,'rib-arch']
      ],
      cover:[
        [-6.5,1,21,4.8,2,1.25,'rust'],[6.5,1,21,4.8,2,1.25,'fleshDark'],[-8.5,1,11,5.2,2,1.25,'steel'],[8.5,1,11,5.2,2,1.25,'rust'],
        [-6.5,1,1,4.8,2,1.25,'fleshDark'],[6.5,1,1,4.8,2,1.25,'rust'],[-8.5,1,-9,5.2,2,1.25,'rust'],[8.5,1,-9,5.2,2,1.25,'steel'],
        [-6.5,1,-19,4.8,2,1.25,'rust'],[6.5,1,-19,4.8,2,1.25,'fleshDark']
      ],
      pillars:[[-11,-24,'amber'],[11,-24,'ritual'],[-11,-12,'rust'],[11,-12,'amber'],[-11,0,'amber'],[11,0,'rust'],[-11,12,'rust'],[11,12,'amber'],[-11,24,'amber'],[11,24,'ritual']],
      stations:[
        ['shock','shock',0,-2,'cyan'],['ammo','ammo',-17,24,'amber'],['med','med',17,24,'ritual'],
        ['armory-smg','armory',-17,-22,'portal','smg'],['armory-nailgun','armory',17,-22,'cyan','nailgun'],
        ['armory-chainlance','armory',-17,5,'portal','chainlance'],['armory-exorcist','armory',17,-5,'cyan','exorcist']
      ],
      spawns:[[-18,-29],[-9,-28],[0,-28],[9,-28],[18,-29],[-18.2,-19],[-18.2,-10],[-17,0],[-18.2,10],[-18.2,20],[18.2,-19],[18.2,-10],[17,0],[18.2,10],[18.2,20],[-18,29],[-9,28],[0,28],[9,28],[18,29]]
    },
    ossuary: {
      id:'ossuary', name:'Ossuaire des Crochets',
      description:'Un anneau funéraire lacéré par deux croisements, refermant les lignes de fuite autour d’un charnier conducteur.',
      objectiveAccent:'cyan', startPosition:[-4.2,0,20], startFacing:[-4.2,0,0],
      objectiveAnchors:{ hold:[0,0,0], extraction:[0,0,20] },
      bounds:{ minX:-26.7,maxX:26.7,minZ:-26.7,maxZ:26.7 },
      floor:{ width:56,depth:56,grooveStep:7,sigilStep:14 },
      gate:{ position:[0,3.8,-21],outer:9.6,middle:7.4,inner:5.3,disc:7.2 },
      lighting:[
        { position:[0,3.4,-21],color:0x68d9df,power:7 },
        { position:[-17,2.4,0],color:0xa163ae,power:4.5 },
        { position:[16,2.1,12],color:0xd49e63,power:3.8 }
      ],
      geometry:[
        ['cylinder12','floorAlt',0,.16,0,15,.32,15,false,'ossuary-ring'],
        ['torus','cyan',0,.34,0,15.2,15.2,15.2,false,'ossuary-ring'],
        ['cube','floorAlt',0,.04,0,50,.08,3.2,false,'crossing'],
        ['cube','floorAlt',0,.045,0,3.2,.09,50,false,'crossing'],
        ['cube','wallDark',-4.8,3.1,-21,1.2,6.3,2,true,'gate-pillar'],
        ['cube','wallDark',4.8,3.1,-21,1.2,6.3,2,true,'gate-pillar'],
        ['cylinder8','fleshDark',-18,.5,-18,5,1,5,true,'bone-vault'],
        ['cylinder8','fleshDark',18,.5,-18,5,1,5,true,'bone-vault'],
        ['cylinder8','fleshDark',-18,.5,18,5,1,5,true,'bone-vault'],
        ['cylinder8','fleshDark',18,.5,18,5,1,5,true,'bone-vault']
      ],
      cover:[
        [-7,1,0,4,2.2,1.2,'bone'],[7,1,0,4,2.2,1.2,'bone'],[0,1,-7,1.2,2.2,4,'rust'],[0,1,7,1.2,2.2,4,'rust'],
        [-14,1,-7,5,2,1.2,'fleshDark'],[14,1,7,5,2,1.2,'fleshDark'],[-7,1,14,1.2,2,5,'rust'],[7,1,-14,1.2,2,5,'rust'],
        [-20,.8,0,2.5,1.6,3.5,'steel'],[20,.8,0,2.5,1.6,3.5,'steel']
      ],
      pillars:[[11,0,'cyan'],[7.8,7.8,'rust'],[0,11,'cyan'],[-7.8,7.8,'ritual'],[-11,0,'cyan'],[-7.8,-7.8,'rust'],[0,-11,'cyan'],[7.8,-7.8,'ritual'],[-21,-10,'rust'],[21,10,'cyan']],
      stations:[
        ['shock','shock',0,0,'cyan'],['ammo','ammo',-22,18,'amber'],['med','med',22,18,'ritual'],
        ['armory-smg','armory',-18,-22,'portal','smg'],['armory-nailgun','armory',18,-22,'cyan','nailgun'],
        ['armory-chainlance','armory',-22,-4,'portal','chainlance'],['armory-exorcist','armory',22,4,'cyan','exorcist']
      ],
      spawns:[[-24,-24],[-14,-25],[-5,-25],[5,-25],[14,-25],[24,-24],[-25,-14],[-25,-5],[-25,5],[-25,14],[-24,24],[25,-14],[25,-5],[25,5],[25,14],[24,24],[-14,25],[-5,25],[5,25],[14,25],[-18,-10],[18,10],[-10,18],[10,-18]]
    }
  };

  NT.Data = { COLORS, CLASSES, DIFFICULTIES, WEAPONS, loadout, ENEMIES, WAVE_MODIFIERS, UPGRADES, META_UPGRADES, STATIONS, SECTORS };
})();
