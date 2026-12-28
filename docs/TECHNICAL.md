# Documentation technique — édition 2.0.0

### Extension 1.6

Le registre du Quart ajoute quatre arènes dans `NT.QuarterSectors` et deux boss dans `NT.QuarterBosses`. L’ordre et les identifiants des anciens registres restent stables. `NT.Quarter` gère les machines, les trajectoires des caisses et le rythme indépendant du son. Chaque entrée de secteur efface les projectiles et menaces de la salle précédente. Les acquisitions du survivant traversent les changements de plan.

Le profil conserve le format v3 et les reprises v2. Un ancien profil sans `quarter` reçoit le registre vide. Le validateur lie le prochain office du Quart au secteur attendu. Une sortie vers la survie se fait au Sanctuaire. La navigation hors ligne utilise le même manifeste d’intégrité que le jeu initial.

Le mode de mesure est désactivé sauf avec `?playtest=1`. Voir le [protocole](ESSAIS_APPAREILS.md). Les sections historiques ci-dessous décrivent les versions indiquées.

## 1. Principes

Le jeu fonctionne sans bundler et sans dépendance d’exécution. Les scripts classiques sont chargés dans un ordre déterministe et enregistrent leurs modules dans `window.NT`. Cette architecture permet :

- une ouverture directe depuis `index.html` ;
- un hébergement statique ;
- une modification sans compilation ;
- un audit simple de toutes les ressources ;
- un package autonome sans CDN.

`tools/build.mjs` recopie le cœur statique dans `dist`, normalise les fichiers texte en LF et injecte une révision de cache dans le seul `dist/sw.js`. Le SHA-256 porte sur les chemins triés, longueurs et contenus canoniques de tous les fichiers copiés, illustration et SW source compris avant injection. Les binaires et le SW source restent inchangés. Ainsi, deux builds du même contenu sont identiques malgré les fins de ligne Windows/Linux ; une modification du shell renouvelle sa clé de cache.

Ordre de chargement :

```text
math → engine → audio → data → story → quarter-arenas → quarter-art → quarter → progression → patina → sculpt → anatomy → ruins → arena → fall → entities → armory → weapons → showcase → ui → game → main → gamepad → playtest
```

## 2. Pipeline de rendu

`story.js` contient des données originales gelées : chapitres, missions, objectifs, décisions, archives et fins. `progression.js` est un réducteur pur à clés fermées, sans stockage ni temps implicite ; le jeu enregistre son résultat et ses récompenses dans la même écriture SaveStore.

La racine de sauvegarde est en version 3, le checkpoint en version 2. Les anciens checkpoints v1 sectoriels/sans fin sont migrés explicitement avant comparaison canonique ; aucune clé inconnue n’est acceptée sous prétexte de migration. Le mode Histoire sérialise les deux décisions et l’identifiant d’une décision en attente ; zones et objets temporaires sont reconstruits depuis les définitions. Les archives et épilogues sont persistants au niveau carrière. L’ancien client v2 protège le dossier v3 comme format futur.

`src/core/engine.js` fournit :

- contexte WebGL 2 ;
- compilation et liaison des shaders ;
- matrices modèle, vue et projection ;
- caméra FPS ;
- éclairage avec quatre sources ponctuelles ;
- brume avec diffusion atmosphérique approchée et faisceaux de lumière volumétrique,
- matériaux avec couleur, émissif, métal, transparence et motif procédural ;
- géométries générées : cube, plan, cylindres, cônes, sphères, tores et prisme ;
- système de particules en buffer dynamique ;
- résolution interne réglable ;
- entrées clavier, souris, verrouillage du pointeur et commandes tactiles ;
- sauvegarde locale validée selon les valeurs par défaut et les limites du schéma.

Le rendu principal réserve les seize unités de texture de WebGL 2. En mémoire, le secteur actif utilise un seul revêtement parmi `iron`, `sutures` et `grate`. Le passage d'un secteur à l'autre invalide les décodages tardifs. Le téléchargement de la PWA couvre les huit matières.

| Unités | Données |
|---|---|
| 0, 1 | Albédo du secteur et métal de la culasse |
| 2, 3 | Éclairage indirect et contacts au sol |
| 4 | Atlas de profondeur du portail et de la lampe |
| 5, 6 | Membrane et ivoire |
| 7 à 12 | Normales XY, rugosité et occlusion du secteur, du métal, de la membrane, de l’ivoire, du cuir et du lin |
| 13, 14 | Cuir et lin |
| 15 | Humidité des dalles |

Les huit PNG de données proviennent de `npm run bake:relief`. Le décodeur conserve les quatre canaux sans prémultiplier les couleurs par l'occlusion. Les pentes sont corrigées au retour de chaque tuile miroir. Le shader reconstruit les tangentes à partir des dérivées de l’UV et de la position. La réflexion directe utilise une distribution GGX, la visibilité de Smith et une approximation de Fresnel par Schlick. Les ouvertures et les reflets du portail sont des approximations analytiques. La diffusion dans la chair dépend de la lumière incidente et de la densité estimée du tissu.

Les champs au sol couvrent 72 mètres sur 288 × 288 pixels. L’unité 2 contient les contributions des lanternes et l’ombre au pied des solides. Les unités 3 et 15 portent chacune un masque R8 pour les contacts et les zones humides. Les chevilles et les dépouilles utilisent la pose de la trame. Les motifs 7 et 15 décrivent le centre du portail et sa mécanique. Le motif 9 habille les os. Les motifs 10 et 11 différencient cuir et textile. Le motif 12 est une flaque de sang. Les motifs 13 et 14 donnent leur relief aux yeux et lentilles. Le motif 16 mesure la durée de vie d’une réserve. Le motif 17 traite la sclérotique et le film humide autour de l’iris. Les gencives et les dents suivent les mâchoires animées.

La carte d’ombre fixe et celle des silhouettes proches partagent une texture de profondeur. Le second rendu réemploie le tampon d’instances, y compris les poids des articulations. Le profil de qualité ajoute une occlusion en espace écran. Il conserve deux intervalles de profondeur distincts pour le monde et l’arme. Après la scène, le lissage et le halo utilisent temporairement des unités déjà disponibles, puis le moteur rétablit les liaisons WebGL avant l’image suivante. Le HUD reste en HTML et ne passe jamais dans ces filtres.

Le moteur regroupe les géométries opaques fixes par matériau à la construction du secteur. Les pièces transparentes gardent leur ordre et les collisions conservent leurs objets. Le changement de secteur libère les tampons du précédent. Le premier appel WebGL crée un canevas opaque sans anticrénelage multisample. Le lissage lit une texture RGB8 compatible avec ce canevas. Le mélange alpha est réservé aux objets transparents et aux particules. Les textes HTML restent à la définition de l’écran.

L’affiche du menu recouvre le canevas. Tant qu’elle est affichée, le jeu ne soumet aucune géométrie à l’écran et ne simule ni ennemis ni particules. Les entrées, l’audio et la préparation des moules restent actifs. L’inspection dispose de sa propre caméra et suspend le temps du monde. Le premier démarrage d’une partie prépare l’éclairage et la carte des ombres du secteur.

La caméra teste le volume des ennemis ordinaires contre les plans du champ de vision avant de préparer les matrices de chaque membre. Le calcul inclut le recul, la secousse et une marge pour les membres en mouvement. Les boss et cibles marquées conservent leurs effets. L’IA, les collisions et les dégâts sont évalués indépendamment du rendu.

Les pièces opaques de même géométrie partagent un appel `drawElementsInstanced`. Les instances utilisent 27 flottants ou 43 avec une seconde matrice. Une ligne affine réservée transmet le point d’impact en coordonnées du moule et son rayon. La projection couleur et la passe d’ombre restituent explicitement la coordonnée homogène. Sur les instances opaques, une valeur alpha supérieure à un code une variation de patine et redevient un au rendu. Les pièces transparentes passent ensuite dans leur ordre d’origine. Un VAO distinct isole le rendu instancié du décor et de l’arme.

Les surfaces de `sculpt.js` génèrent positions, normales, UV, peinture par sommet et poids. Les géométries partagées ont deux résolutions de proximité. À distance, le moteur réutilise les deux niveaux de silhouette. `npm run bake:patina` mesure la visibilité autour des pièces assemblées, y compris les gants. Après toute édition de la géométrie, lancer cette commande, `node tools/weapon-plates.mjs`, puis `npm run progress`. La CI valide l’empreinte des moules et le nombre d’octets des poids d’occlusion.

Les neuf armes utilisent des groupes rigides et des mains à déformation pondérée. Culasse, alimentation et témoins conservent leur animation. Le module `src/core/gamepad.js` échantillonne les contrôleurs standard au début de la trame et utilise les commandes virtuelles existantes. L’activation exige le retour au neutre. La perte du contrôleur actif suspend la tentative.

Les trois lumières décrites par `SECTORS.lighting` complètent celle du joueur. En combat de boss, le dernier accent suit le boss au lieu d’ajouter une source. Le contraste ennemi utilise des matériaux précalculés à la demande, avec des têtes distinctes ; les matériaux du décor ne sont pas remplacés. Le mode flashs réduits supprime le blanc plein corps des impacts et atténue le flash des armes.

## 3. Mathématiques et collisions

`src/core/math.js` contient :

- `Vec3` ;
- matrices 4 × 4 ;
- interpolation amortie ;
- base de caméra ;
- rayons contre sphères et AABB ;
- résolution cercle/AABB ;
- sélection pondérée et utilitaires aléatoires.

Le joueur et les ennemis utilisent des collisions horizontales adaptées aux secteurs de horde. Les tirs sont des raycasts triés par distance, limités par le premier obstacle du monde et capables de pénétrer plusieurs cibles.

### Hitboxes

Les calculs de tir utilisent des ellipsoïdes orientés pour le tronc, les masques et les six voix du Chœur. Des capsules suivent les bras, les jambes et le reliquaire amovible. Les corps ordinaires gardent une sphère de tolérance en pleine apparition. La zone d’impact de la Jumelle suit sa taille à l’écran quand elle se matérialise. Le test du décor borne tous les rayons, y compris les vérins et les points faibles des boss. Un impact visuel sur un modèle proche est ensuite projeté sur la face visible. Son ancre barycentrique permet de conserver la trace sur la pièce qui bouge. Cette opération cosmétique ne participe jamais au choix de la cible ni au calcul des dégâts.

La distance parcourue pilote le cycle de marche. Les pieds en appui sont orientés selon la pente. Après élimination, `fall.js` résout les distances entre les points du corps et les collisions avec le sol et les obstacles à 90 Hz. Les chutes se dissipent sans bloquer la progression. Le mouvement réduit les désactive. L’option de violence graphique retire les traces sur les corps et au sol.

## 4. Entités

### Joueur

`Player` gère :

- déplacement, sprint, saut et collisions ;
- santé, armure et Souillure ;
- recul et tremblement de caméra ;
- doctrines et capacités ;
- modificateurs de run ;
- ralentissement, traction et invulnérabilité.

L’expiration du ralentissement remet aussi son intensité à zéro, chez le joueur comme chez les ennemis ; un ralentissement faible ultérieur n’hérite plus de l’ancien maximum.

### Ennemis

`Enemy` est data-driven. Le comportement est sélectionné par caste et fonctionne par petits états : poursuite, maintien de distance, charge, téléportation, slam, invocation et contrôle de zone.

Le socle bestiaire livré en 1.1 comprend :

- `_updateFlayed()` : préparation, lunge, impact et ralentissement ;
- `_updateArchdeacon()` : maintien aérien, tirs multi-projectiles, zones de chaîne, Souillure, slow, transitions et invocations ;
- `ignite()` : brûlure avec DPS, durée et tick indépendant ;
- blindage frontal directionnel dans `takeDamage()`.

La 1.2 complète la robustesse de simulation avec :

- plafond global des renforts invoqués par les boss ;
- surveillance des ennemis bloqués et repositionnement dans une zone sûre ;
- exclusion offensive des ennemis encore protégés par leur invulnérabilité d’apparition ;
- nettoyage des hostiles, projectiles et dangers lors de la transition victoire → survie infinie.

Les visuels sont des listes de pièces locales rattachées à une matrice racine. Position, rotation et `baseScale` sont réappliquées avant chaque dessin : la respiration ne s’accumule pas entre les frames. L’Archidiacre comporte 22 pièces procédurales. Les attaques de mêlée ennemies vérifient la ligne de vue avant les dégâts.

### Projectiles et pickups

`Projectile` supporte :

- tirs hostiles ;
- crochets ;
- projectiles de corruption ;
- grenades rebondissantes ;
- explosion radiale.

Les explosions de grenade testent les obstacles du monde et atténuent les dégâts lorsque la cible est protégée par une couverture.

`Pickup` gère santé, armure, munitions et Essence avec durée de vie et collecte de proximité.

## 5. Système d’armes

`WeaponSystem` centralise :

- état chargeur/réserve par arme ;
- changement de slot ;
- rechargement ;
- tir automatique ou semi-automatique ;
- dispersion et recul ;
- ADS ;
- raycast et pénétration ;
- traceurs, impacts et hitmarkers ;
- viewmodels procéduraux ;
- grenade ;
- mêlée.

### Mécaniques spéciales

Les armes peuvent définir `special` dans `data.js`.

```javascript
special: 'chain_pull'
special: 'purifier'
```

`chain_pull` applique stun, slow, arc visuel et déplacement contrôlé de la cible. `purifier` augmente les dégâts selon la Souillure, applique un bonus de type et déclenche `Enemy.ignite()`.

### Mêlée

La mêlée cherche la cible vivante la plus proche dans un cône frontal, vérifie la ligne de vue, applique les dégâts puis déclenche une animation du root matrix du viewmodel. Elle est indépendante de l’arme courante et annule le rechargement.

## 6. Données

Tout le tuning est centralisé dans `src/game/data.js` :

```javascript
NT.Data = {
  COLORS,
  CLASSES,
  DIFFICULTIES,
  WEAPONS,
  ENEMIES,
  WAVE_MODIFIERS,
  UPGRADES,
  META_UPGRADES,
  STATIONS,
  SECTORS
};
```

Le socle et le Quart se comptent séparément dans `version.json`. Le [relevé de progression](PROGRESSION.md) additionne les contenus distincts. Il recense 3 doctrines, 9 armes, 13 castes dont 4 boss, 7 secteurs et 8 types d’objectifs. Les deux campagnes totalisent 22 offices. L’intervention sectorielle dure 10 vagues. Les 10 modificateurs, 20 greffes, 6 améliorations permanentes et 4 difficultés appartiennent aux systèmes partagés.

### Ajouter une caste

1. Ajouter sa définition dans `ENEMIES`.
2. Ajouter ses pièces dans `buildEnemyVisual()`.
3. Raccorder son comportement dans `Enemy.update()` ou réutiliser une famille existante.
4. Vérifier `cost`, `weight`, `unlockWave` et `boss`.
5. Ajouter son entrée narrative dans `docs/CODEX.md`.
6. Étendre `runtime-smoke.mjs` pour sa mécanique particulière.

### Ajouter une arme

1. Définir ses statistiques dans `WEAPONS`.
2. Utiliser un slot unique.
3. Créer son viewmodel dans `_createVisuals()`.
4. Ajouter son son dans `AudioManager.gun()`.
5. Ajouter une station ou une autre condition de déblocage.
6. Vérifier HUD, réserve, chargeur, portée et mécanique spéciale.

### Ajouter une greffe

1. Ajouter l’objet dans `UPGRADES` avec `id`, `name`, `description`, `max` et `effects`.
2. Raccorder les nouveaux effets dans `NexusGame.applyUpgrade()` si nécessaire.
3. Tester le cumul jusqu’au rang maximal.

## 7. Secteurs

`Arena` construit le décor, les colliders, les spawn points, les dangers et les stations depuis l’entrée `SECTORS` sélectionnée. `setSector()` nettoie puis reconstruit l’espace sans conserver les éléments du secteur précédent. Les éléments sont répartis entre pièces statiques et dynamiques.

Le socle et le Quart fournissent sept espaces.

- `sanctum` — Sanctuaire de Fer ;
- `nave` — Nef des Sutures ;
- `ossuary` — Ossuaire des Crochets
- `chapel` — Chapelle de Chair
- `works` — Atelier du Supplice
- `gallery` — Galerie des Crochets
- `heart` — Cœur du Nexus

Chaque définition contient limites, sol, géométrie, couvertures, piliers, sept stations, apparitions, position de départ, ancrages d’objectif et trois lumières. `setObjectiveZone()` matérialise les sceaux de maintien et d’extraction. `findSafePosition()` et `repositionSafely()` fournissent une solution contrôlée aux entités immobilisées. Les frappes de chaînes restent planifiées sous forme de hazards télégraphiés avant impact.

## 8. Directeur de partie

`src/game/game.js` orchestre :

- états menu, jeu, pause, greffe, mort, résultat et victoire ;
- directeur de vagues et file d’apparition ;
- sélection de modificateur ;
- économie et récompenses ;
- effets temporaires ;
- progression de carrière ;
- rendu global et éclairage ;
- objectifs purge/maintien/chasse, intermission et extraction ;
- checkpoint, reprise, redémarrage et retour au menu ;
- conversion contrôlée de la victoire en survie sans fin.

### Sélection des boss

```javascript
wave % 10 === 0 ? 'archdeacon' : 'gatekeeper'
```

En intervention et en survie, cette condition s’applique aux vagues multiples de cinq. Le Quart sélectionne le Contremaître au sixième office et la Pointeuse au douzième. Le boss est placé au début de la file, puis les renforts restants sont mélangés.

Pendant `slamWindup`, `_drawBossTelegraphs()` trace un cercle stable dont le rayon vient du même `bossSlamRadius()` que les dégâts. L’entrée de cet état appelle `telegraphBossSlam()` pour le son spatial et le sous-titre. Ce signal coûte un dessin pendant la préparation, sans timer ou collection à nettoyer après la mort du boss.

## 9. Interface

`UIManager` ne dépend pas du moteur de rendu 3D. Le HUD est en HTML/CSS afin de conserver une typographie nette et une mise à l’échelle flexible. La 1.2 expose les sélecteurs de mode et de secteur, la reprise d’un run, l’écran de victoire, la reprise explicite du pointeur et les contrôles tactiles.

Les réglages appliquent échelle du HUD, intensité des secousses, mouvement réduit, contrastes UI/ennemi et sous-titres. Le briefing est accessible au menu et depuis la pause, y compris sur petit écran. `guidedHints` active l’aide initiale et la direction/distance du sceau ou de la cible marquée vivante la plus proche.

`timedUpgrades` vaut `false` par défaut : choisir une greffe n’impose aucune limite de lecture. L’option active le choix automatique après 24 secondes, dont le compteur ne diminue pas lorsque `document.hidden` est vrai. L’intermission jouable conserve séparément ses 20 secondes et son lancement manuel/tactile.

Les modales piègent le focus et le restituent, y compris après une confirmation imbriquée. Redémarrage, abandon et remplacement de checkpoint sont confirmés puis exécutés une seule fois. La lecture de fichier vérifie l’état menu avant et après l’attente asynchrone, puis encore lors de la confirmation d’import.

Dans `main.js`, perte de focus ou onglet caché suspendent le combat, effacent les entrées maintenues et suspendent l’audio. Une perte WebGL bloque simulation et rendu dans `graphics-lost`. Une restauration du contexte ne reconstitue pas les buffers : le bouton de rechargement reste nécessaire, sans réécriture du checkpoint.

## 10. Audio

`AudioManager` utilise Web Audio : oscillateurs, bruit généré, filtres, enveloppes, panoramique stéréo et bus séparés. Le contexte n’est créé qu’après une interaction. Le socle sonore comprend notamment :

- impulsion métallique et tension de chaîne pour Vesper ;
- faisceau aigu filtré pour le Sanctificateur ;
- impact court pour la mêlée.

Un compresseur modéré sur le bus final limite les superpositions lorsqu’il est disponible. Construction, suspension et reprise du contexte gèrent les erreurs/refus sans interrompre le gameplay ; le jeu peut continuer sans sortie audio. Il ne s’agit pas d’une mesure de niveau sonore ni d’une certification du mix.

## 11. Sauvegarde

`SaveStore._normalize()` valide types, bornes, identifiants, profondeur et taille des données selon le schéma ; les clés de prototype et champs inconnus sont refusés ou réparés selon le mode. La clé reste `nexus-of-torment-save-v1`. `activeRun` porte le checkpoint inter-vague ; `_validateActiveRun()` contrôle les identifiants, positions, inventaires et statistiques avant reprise. Mort, victoire et abandon suppriment ce checkpoint.

Un chargement corrompu préserve la valeur d’origine en mémoire et tente une copie sous `nexus-of-torment-save-v1:recovery`. Les états `available`, `dirty`, `recovered` et `error` sont communiqués à l’UI par `nt-save-status` ; une écriture échouée ne vaut jamais confirmation de sauvegarde.

`exportJSON()` fournit un dossier canonique. `importJSON()` rejette les données invalides et les contenus supérieurs à 262 144 caractères ; l’UI limite aussi le fichier à 256 Kio. L’écriture du candidat précède son remplacement en mémoire, donc un échec conserve le dossier précédent. Les achats de greffes persistantes restaurent fragments et rang si `save()` échoue ; cette méthode conserve l’identité de la racine pour permettre le rollback. Aucun stockage cloud n’intervient.

## 12. Budgets de performance

La version vise :

- 24 à 46 ennemis actifs selon la vague ;
- 2 100 particules au maximum ;
- environ 300 à 500 appels de dessin dans une scène dense ;
- 56 000 triangles au plus par caste en gros plan et 45 000 au plus pour une arme avec ses gants,
- quatre modèles de proximité et onze modèles détaillés au total sur ordinateur à pleine définition, deux et six au tactile,
- six dépouilles au maximum, deux au tactile ou à définition réduite,
- résolution interne à 70 %, 100 % ou 135 % ;
- aucun appel API ni ressource distante obligatoire pendant la partie.

La porte locale exige 1280 × 720 natif, un renderer matériel, trois échantillons d’au moins 24 FPS et une médiane d’au moins 30 FPS. Les mesures exactes et le binaire réellement utilisé sont conservés dans `docs/QA_BROWSER_1.2.json` ; elles ne constituent pas une garantie pour d’autres appareils.

## 13. Validation

```bash
npm run check
npm run audit
npm run runtime-smoke
npm run contracts
npm run http-smoke
npm test
npm run build
node tools/build-smoke.mjs
npm run qa:browser
npm run qa:release
```

- `check` compile syntaxiquement chaque script avec `vm.Script`.
- `audit` contrôle les fichiers, ressources, IDs HTML, versions, inventaires et contrats PWA sans dépendre d’une ancienne preuve navigateur.
- `runtime-smoke` charge le vrai code dans une VM et teste 72 comportements déterministes ; les éliminations de progression sont injectées, sans prétention de mesure d’équilibrage.
- `contracts` complète ce socle par les comportements de combat, transformations de rendu, présentation, sauvegarde/audio et UI. Les tests UI exécutent les vrais `UIManager`/`SaveStore` sur un DOM minimal construit depuis `index.html`, sans prétendre vérifier la mise en page.
- `http-smoke` lance le serveur sur un port libre et vérifie 5 comportements HTTP.
- `build` produit l’artefact statique `dist`.
- `build-smoke.mjs` exécute deux builds et vérifie leur identité octet par octet, le SHA-256, LF/CRLF, les assets, le shell complet et l’absence de modification du SW source.
- `qa:browser` exécute les parcours Google Chrome desktop, mobile tactile émulé, menus, import/export, reprise graphique, PWA et hors-ligne. Le décompte courant vient du rapport JSON, pas d’une valeur figée dans la documentation.
- `qa:release` enchaîne les contrôles locaux, la build, Chrome, puis `audit:release` sur la preuve fraîche (parcours critiques, captures, absence d’erreurs et performance matérielle native).
- la preuve structurée active est consignée dans `docs/QA_BROWSER_1.2.json`.

Les scénarios de progression injectent des états/éliminations pour couvrir les transitions. Ils ne constituent ni une campagne humaine sans assistance, ni un essai sur téléphone physique/Safari, ni une certification commerciale.

La CI installe les dépendances verrouillées avec `npm ci`, vérifie le manifeste et exécute les parcours sur ordinateur, mobile émulé et PWA. Elle conserve ses preuves dans `.qa/ci/`. `NEXUS_QA_SOFTWARE_RENDERER=1` sélectionne le pilote logiciel SwANGLE de Chrome. Le profil Performance à 70 % s’applique au combat de référence, aux campagnes et à l’atelier. L’histoire vérifie que le profil reste actif au rechargement. Le contrôle d’image des huit matières conserve sa résolution dédiée à 100 %. Le seuil de CI de 1 image/s mesure la capacité à terminer le parcours sur processeur. La livraison exige séparément le contrôle sur carte graphique à 1 280 × 720, avec au moins 30 images/s en médiane et 24 sur la fenêtre la plus lente.

Une URL explicite écrit les preuves dans `.qa/production/`. Après la dernière QA, `npm run manifest` puis `npm run manifest:check` figent et vérifient l’intégrité des fichiers suivis ou destinés au commit. Les fichiers ignorés et secrets `.env*` sont exclus. Les empreintes portent sur les contenus Git canoniques, avec les textes déclarés dans `.gitattributes` en LF et les binaires inchangés.

## 14. Hébergement statique

Le déploiement publie `dist` sur un hébergeur statique. Aucun secret, backend, compte, base de données ou variable d’environnement n’est nécessaire. `server.mjs` est uniquement un confort local et applique une protection contre la traversée de répertoire.

`manifest.webmanifest` décrit l’installation autonome. Le service worker produit utilise `nexus-of-torment-build-<sha256>` comme nom de cache. `cache.addAll(APP_SHELL)` installe ensemble HTML, CSS, scripts, icône et illustration. Sans `skipWaiting`, les onglets existants conservent leur révision ; fermer tous les onglets puis rouvrir en ligne permet l’activation suivante.

Les navigations et ressources connues viennent du shell installé, même en ligne. Un cache-miss renvoie un 503 textuel contrôlé plutôt que de mélanger un module distant plus récent. Les requêtes hors shell restent réseau avec fallback 503. Le SW est servi sans cache HTTP ; HTTPS ou localhost est requis pour son enregistrement, pas l’ouverture directe en `file://`.
