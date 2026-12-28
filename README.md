# NEXUS OF TORMENT

**Survival-horror d’action 3D — édition autonome 2.0.0 « Liturgie nerveuse »**

*Nexus of Torment* est un survival-horror d’action original jouable en solo au clavier et à la souris, à la manette ou au tactile. Le projet embarque son moteur WebGL 2, ses modèles 3D procéduraux, ses shaders, son audio synthétisé, son interface, sa progression roguelite et sa sauvegarde locale. La PWA installable reste jouable hors ligne après sa première mise en cache ; aucune API ni ressource distante n’est nécessaire pendant la partie.

**[Bible du jeu](docs/BIBLE_DU_JEU.md) · [État de production](docs/PROGRESSION.md) · [Rapport de vérification](docs/QA_REPORT.md)**

![Menu principal desktop](docs/screenshots/v1.2-desktop-menu.png)

## Lancer le jeu

Pour obtenir un **fichier HTML autonome**, lancer `npm ci`, puis `npm run build` et `npm run portable` avec Chrome installé. Ouvrir `.qa/portable/Nexus-of-Torment-2.0.0.html`. Il embarque les images et les textures de combat, même sans connexion.

L’ouverture directe du dossier brut via `index.html` conserve le rendu procédural avec des matières neutres lorsque le navigateur interdit les images locales dans WebGL. Lancer le serveur local pour la PWA. La sauvegarde dépend de l’origine et du navigateur. Pour changer de support, exporter le dossier depuis les réglages et l’importer dans la destination.

### Windows

1. Décompressez entièrement l’archive.
2. Double-cliquez sur **`start-game.bat`**.
3. Si Node.js est disponible, le lanceur démarre le serveur local et ouvre le navigateur automatiquement.
4. Sans Node.js, le lanceur ouvre directement `index.html`.

### macOS / Linux

```bash
chmod +x start-game.sh
./start-game.sh
```

Il est aussi possible d’ouvrir directement **`index.html`** dans un navigateur récent compatible WebGL 2.

### Développement et vérification

```bash
npm start
npm ci
npm run progress
npm test
npm run build
npm run qa:release
```

`npm start` ne nécessite aucune dépendance d’exécution. Pour la QA, `npm ci` installe l’outillage verrouillé. `npm test` enchaîne la syntaxe, l’audit statique, les 72 tests runtime conservés, les contrats de combat/rendu/présentation/résilience/UI et 5 tests HTTP. `npm run qa:release` construit ensuite le jeu, exécute les parcours Chrome desktop/mobile/PWA, puis valide strictement la preuve fraîche. Le serveur choisit le port `8080`, puis essaie automatiquement les ports suivants si celui-ci est occupé.

La QA utilise Chrome installé localement ; `NEXUS_CHROME_PATH` permet de choisir son binaire et `NEXUS_QA_HEADLESS=false` d’afficher la fenêtre. La release exige un rendu matériel à 1280 × 720 natif, une médiane d’au moins 30 FPS et aucun échantillon sous 24 FPS. Une URL passée à `npm run qa:browser -- <URL>` écrit ses preuves séparément dans `.qa/production/`.

Les résultats et mesures courants figurent dans [la preuve navigateur](docs/QA_BROWSER_1.2.json), avec les limites des fixtures dans [le rapport QA](docs/QA_REPORT.md). [L’audit de contenu 1.3](docs/CONTENT_AUDIT_1.3.md) distingue les ajouts réels et les limites commerciales. Les parcours mobiles sont émulés dans Chrome ; ils ne certifient ni Safari, ni un téléphone physique, ni une campagne humaine gagnée sans assistance.

## Commandes

Les commandes ci-dessous sont les valeurs par défaut. Dans **Réglages → Commandes clavier / souris**, vingt actions sont réaffectables avec détection des conflits. Les touches représentent leur position physique AZERTY/QWERTY. Échap, Tab et les raccourcis système restent réservés ; la molette conserve le changement d’arme. Les boutons tactiles ne dépendent pas de ces affectations.

| Action | Commande |
|---|---|
| Déplacement | `ZQSD` ou `WASD` |
| Regarder | Souris |
| Tirer | Clic gauche |
| Viser | Clic droit |
| Recharger | `R` |
| Changer d’arme | `1` à `6` ou molette |
| Capacité de classe | `C` |
| Grenade | `G` |
| Coup de crosse | `V` |
| Interagir | `E` |
| Sauter | `Espace` |
| Courir | `Maj` |
| Pause | `Échap` |

Sur desktop, le jeu utilise le verrouillage du pointeur : cliquez dans la scène après le déploiement lorsque le navigateur le demande. Sur écran tactile, les sticks de déplacement et de visée ainsi que les actions de combat apparaissent automatiquement.

Le **Briefing** du menu, aussi accessible depuis la pause, explique objectifs, économie, sauvegarde et commandes. Le guidage de sceau/cible et l’aide initiale peuvent être désactivés dans les réglages. Pendant l’intermission, `Entrée` / `F` ou le bouton tactile « Lancer l’office » permettent d’avancer après le délai de sécurité.

### Manette standard

Relâcher les commandes au branchement. Une première pression active la navigation. Croix ou stick gauche pour le focus, A pour valider, B pour revenir et stick droit pour faire défiler. En combat, utiliser les deux sticks, LT pour viser, RT pour tirer, L3 pour sprinter, R3 pour frapper, A pour sauter, B pour interagir, X pour recharger et Y pour changer d’arme. LB active la doctrine et RB lance une grenade. Gauche et droite parcourent les armes, haut lance l’office pendant la préparation. Menu suspend la partie.

## Corps et machines · 2.0.0

Dans le **Codex**, ouvrir le Bestiaire ou l’Arsenal, puis **Examiner en 3D**. Les boss et les armes sont visibles dès le départ. Une première élimination débloque l’observation des autres castes. Tourner avec les flèches ou par glissement, agrandir avec la molette, les touches + et − ou deux doigts. La touche Début recentre la vue. La barre de lecture permet de décomposer une frappe ou un rechargement. On peut revenir au dossier sans quitter la pause.

![Le Gardien, vu dans le Codex 3D](docs/screenshots/v2.0-gardien.png)

- **Treize castes.** Masques, mâchoires, doigts, appuis et équipements ont des volumes articulés. Les traces de tir suivent la pièce touchée. La pente infléchit la marche et la chute.
- **Huit surfaces.** Le cuir et le lin rejoignent les six matières de combat. Chaque surface possède une seconde image de relief, rugosité et occlusion. La lampe projette les silhouettes proches et le sol mouillé reflète le portail.
- **Neuf armes.** La main avant suit le mécanisme pendant le rechargement. Le lanceur de confinement et la Scie de dépose conservent leurs voyants. Les armureries exposent l’arme du paquetage retenu.
- **Sept secteurs.** Chercher les conducteurs en cuivre des grilles de choc et les doubles bobines des archives parmi les débris. L’éclairage des bornes s’éteint pendant la recharge.
- **Réglages.** Le profil de rendu et la résolution dynamique réduisent le coût des ombres, du relief et des corps. La réduction des mouvements retire les chutes. Désactiver les effets sanglants masque également les traces sur les créatures.

Les [tableaux de progression](docs/PROGRESSION.md) donnent les quantités présentes et la taille réelle des modèles. Les [contrôles techniques](docs/TECHNICAL.md) décrivent les budgets de rendu et la reproduction des captures.

### Du masque à la silhouette

Les deux versions tournent dans le même studio WebGL. Chaque colonne utilise ses propres modèles, ses matières et son éclairage. Sélectionner une capture pour voir les détails en taille réelle.

| 1.9.1 | 2.0.0 |
|---|---|
| [![Visage de l’Archidiacre en 1.9.1](docs/screenshots/v1.9.1-visage.webp)](docs/screenshots/v1.9.1-visage.webp) | [![Visage de l’Archidiacre avec paupières, iris et inserts de cuivre](docs/screenshots/v2.0.0-visage.webp)](docs/screenshots/v2.0.0-visage.webp) |
| [![Silhouette du Porte-Crochet en 1.9.1](docs/screenshots/v1.9.1-crochet.webp)](docs/screenshots/v1.9.1-crochet.webp) | [![Porte-Crochet avec palan articulé, cuir et harnais](docs/screenshots/v2.0.0-crochet.webp)](docs/screenshots/v2.0.0-crochet.webp) |

En gros plan, l’Archidiacre passe de 9 898 à 55 986 triangles et le Porte-Crochet de 7 358 à 47 592. Le moteur réserve ce niveau de détail aux créatures proches. [Voir les mesures des treize castes et le coût de la horde](docs/QA_2.0.json).

## Matières · 1.9.1

Le Sanctuaire est dallé de plaques oxydées. Les agrafes de la Nef maintiennent les pierres fendues et les grilles de l’Ossuaire laissent deviner les évacuations. Sur les créatures, les fibres musculaires suivent les mouvements des membres. Le masque en os garde sa surface mate. L’acier des neuf armes laisse apparaître les traces d’usinage. Le mode de contraste renforcé conserve les silhouettes unies.

## L’atelier de dépose · 1.9.0

Dans **Arsenal**, comparez les paires 2, 3 et 4. La scie remplace le fusil à pompe au départ. Les deux autres variantes occupent les mêmes armureries, aux mêmes prix que les armes remplacées aux offices 3 et 5. Les choix sont mémorisés pour la prochaine tentative. Reprendre une partie restaure son propre équipement.

La scie arrache un plastron en quatre contacts. Le confinement freine un groupe au sol ou contre un mur. La lunette récompense un deuxième tir dans le même axe. Chaque outil dispose d’un modèle 3D articulé, d’une vue d’atelier, d’effets en combat et d’un indicateur lisible son coupé. Les déclenchements sonores passent par le mixeur du jeu.

## Contenu de la version 2.0.0

- **3 doctrines jouables** : Rempart, Exécuteur et Occultiste.
- **4 modes** dont deux campagnes indépendantes, une intervention sectorielle en dix vagues et la survie sans fin.
- **22 offices narratifs** répartis entre Les voix du Nœud et Le Quart fantôme. Deux décisions, quatre épilogues, quatorze archives et deux journaux consultables depuis la pause.
- **7 secteurs** dont quatre propres au Quart fantôme.
- **8 objectifs** de purge, maintien, chasse, relais, transport, rupture sélective, dérivation et contretemps.
- **9 armes et 8 équipements** sur six emplacements. WARD-9, Absolution, Spine Ripper, Cloueur Rituel, Vesper et Sanctificateur sont rejoints par la Scie de dépose, le Lance-grenades de confinement et la Lunette d’écho.
- **Coup de crosse** avec portée, dégâts, recul, étourdissement et animation dédiée.
- **13 castes au total** dont neuf adversaires standards et quatre boss distincts.
- En intervention et en survie, le Gardien et l’Archidiacre alternent tous les cinq offices. Dans le Quart, le Contremaître de fonte et la Pointeuse occupent les offices 6 et 12.
- **4 niveaux de difficulté** avec multiplicateurs de santé, vitesse, pression, Souillure et récompenses.
- **10 configurations de vagues** incluant Standard, Extinction, Frénésie, Hémorragie, Pluie de chaînes, Sacrement noir, Silence liturgique, Veille, Répons et Pénitence.
- **20 greffes de run** cumulables avec rangs et synergies.
- **6 améliorations persistantes** achetées avec les fragments gagnés.
- **20 accomplissements** : objectifs, boss, extractions sectorielles, doctrines, difficultés, six archives, trois fins et vingtième office sans fin. Récompenses uniques totalisant 41 fragments, sans bonus de puissance cachés.
- **7 stations diégétiques par secteur** : surcharge électrique, munitions, purification médicale et quatre armureries.
- Dégâts localisés, tirs à la tête, pénétration, recul, dispersion, chute de dégâts, grenades et arcs électriques.
- IA de meute, contrôle, vol, tir rituel, charge, blindage frontal, soutien, assassinat, corruption et boss multi-phase.
- Particules, traces de tir, impacts, sang procédural optionnel, brouillard, éclairage dynamique et hallucinations de Souillure.
- Audio généré en temps réel avec Web Audio : armes, coups, impacts, entités, alarmes, drones et pulsations.
- Checkpoint inter-vague, reprise validée après rechargement, mort, résultats, victoire puis continuation optionnelle en mode infini.
- Codex, statistiques de carrière, réglages, pause, sauvegarde locale et options d’accessibilité : échelle du HUD, secousses, mouvement réduit, contrastes et sous-titres.
- Interface responsive, commandes tactiles, manifeste installable, service worker et démarrage hors ligne.

![Combat desktop](docs/screenshots/v1.2-desktop-gameplay.png)

![Combat tactile](docs/screenshots/v1.2-mobile-gameplay.png)

## Rendu de la 1.8

- Une carte de profondeur WebGL 2 projette les ombres du décor depuis le portail. Une seule carte reste en mémoire. Les ennemis gardent leurs contacts au sol.
- La brume de contre-jour complète les rayons volumétriques des lampes. Les réglages séparent ces effets des ombres du portail.
- Les teintes et textures d’albédo restent distinctes du reflet, de l’émission et de la transmission rouge des tissus organiques. La courbe filmique agit avant la sortie écran du monde et des armes.
- L’instanciation GPU transporte les paramètres des tissus et les deux matrices des pièces articulées. Les projections directionnelles réagissent aux surfaces et aux réglages d’accessibilité.

## Apports de la 1.7

- Le menu affiche les totaux du récit sélectionné. La reprise nomme la campagne, le secteur, l’office et la difficulté. La transmission de l’office se relit en pause.
- En fin de vague, après huit secondes sans élimination ni renfort, le guidage signale les dernières cibles. **PISTE** indique un détour autour du décor. Avec le mouvement réduit, le texte et la distance suffisent à suivre la piste. L’aide se désactive dans les réglages.
- Le cadran de la pointeuse se lit aussi sur quatre segments du HUD. Maintenez **Interagir** sur place jusqu’au quatrième temps. Sur écran tactile, le pictogramme de la main s’éclaire à portée.
- La **résolution dynamique** est facultative. Elle adapte le rendu 3D pendant le combat. Le menu et le HUD restent nets. La cible de 60 images/s dépend du matériel.
- Le moteur déforme les tissus proches par pondération de deux os. Chaque secteur fait entendre sa machine, de la pompe de la Chapelle au ruban du Cœur. Le contretemps garde la priorité sur l’ambiance.

## Le Quart fantôme — 1.6

Choisissez **Histoire — Le Quart fantôme**. La relève continue d’enregistrer des heures de travail après l’évacuation. Interceptez le ruban maître avant que le prochain site ne reçoive le protocole. Les quatre secteurs se débloquent dans l’ordre. Le dossier du premier récit reste intact. Les modes partagent un seul emplacement de reprise.

- Visez la gaine à trois bagues ou approchez pour la briser à la crosse. La presse de l’Atelier possède deux fixations.
- Réglez le levier sur Quai avant le passage de la caisse à la bifurcation. Le lot revient après une mauvaise livraison. Contre le Contremaître, ce geste expose les vérins.
- Sur la pointeuse, intervenez après les trois coups ou maintenez la commande d’interaction. Le quatrième temps se lit sur l’appareil et sur le HUD.
- Dans le Codex, **Quart fantôme** conserve les transmissions écrites, les huit pièces et l’épilogue. Leurs gravures restent accessibles hors ligne.
- Les options de rayons volumétriques et d’ambiance spatialisée sont indépendantes. [Protocole des essais sur appareils](docs/ESSAIS_APPAREILS.md).

## Les veilleurs de fer — 1.5

Cette édition retravaille les trois arènes, les onze silhouettes ennemies et les six armes de la première campagne. Les tirs, les zones de collision et les choix de campagne restent gérés par la simulation.

- Le dossier d’entrée montre le secteur choisi, ses lignes de fuite et vos découvertes. En mode Histoire, le point de départ est le Sanctuaire.
- Une jauge segmentée suit le chargeur et la recharge. La visée horizontale à la souris et au doigt suit désormais le mouvement vers la droite.
- Les anomalies Veille, Répons et Pénitence changent la façon de faire face à la horde, d’esquiver les salves et de choisir le coup fatal.
- Les manettes standard sont prises en charge pour le combat, la navigation et la reprise. La déconnexion de la manette active suspend le combat.

![Vue de la Nef dans Chrome](docs/screenshots/v1.2-desktop-gameplay.png)

## Les dossiers du Nœud — 1.4

Le dossier s’étoffe au fil des descentes. Ouvrez **Codex & greffes → Accomplissements** pour suivre les offices, les archives, les issues, les castes, les doctrines et le mode Sans fin. Chaque objectif indique son propre avancement. Une mort conserve les preuves découvertes.

Le bestiaire, les armes, les greffes et le journal utilisent 65 illustrations sur neuf planches. Les sept secteurs, les créatures et les armes emploient désormais huit textures de couleur et huit cartes de relief. [Voir les illustrations et les textes de génération](docs/ASSET_PROVENANCE.md).

Le [relevé de progression](docs/PROGRESSION.md) compare la campagne jouable avec les objectifs de la [bible](docs/BIBLE_DU_JEU.md). **Le Quart fantôme** est jouable depuis la version 1.6. Exécuter `npm run progress` pour actualiser les compteurs après modification du contenu. `npm test` détecte un relevé périmé.

![Dossiers des armes](docs/screenshots/v1.4-arsenal.png)

## Les voix du Nœud — 1.3

La Régie affirme qu’aucun salarié ne reste dans l’installation. Les transmissions de la maintenance et de la neurophysiologie racontent autre chose. Le parcours traverse le Sanctuaire (offices 1–3), la Nef (4–6) puis l’Ossuaire (7–10), en conservant vos armes, greffes et ressources.

Après les offices 3 et 6, une décision suspend le combat : chaque option annonce son bénéfice et son coût, sans limite de lecture. Le checkpoint conserve aussi une décision encore non résolue. Six reliquaires facultatifs sont récupérables avec Interagir ; leurs indices de localisation figurent au Journal. Les transmissions et épilogues futurs ne sont pas dévoilés avant leur découverte.

Le dossier v3 migre les anciennes sauvegardes et checkpoints sans supprimer les ressources ou réglages. Une ancienne PWA 1.2.1 refuse de réécrire ce nouveau format. Les compteurs de complétion ne prétendent pas reconstituer des victoires que les anciennes versions n’enregistraient pas.

Le récit et ses limites sont détaillés dans [le complément de canon](docs/STORY_CANON.md). Les voix sont des **transmissions textuelles**, pas des dialogues doublés ; le combat conserve son audio procédural et ses créations visuelles originales.

## Socle conservé de la 1.2

### Campagne et survie sans fin

La campagne « Liturgie nerveuse » impose dix vagues, deux offices de boss puis un maintien dans le sceau d’extraction. La victoire clôt proprement le résultat et permet, au choix, de recommencer, de revenir au dossier ou de prolonger la même tentative en survie sans fin.

### Secteurs et objectifs

Le Sanctuaire de Fer, la Nef des Sutures et l’Ossuaire des Crochets possèdent leurs propres limites, couvertures, piliers, départs, stations, apparitions et ancrages d’objectif. Les vagues alternent purge, maintien d’une zone et chasse de cibles marquées, avec renforts anti-blocage.

### Reprise, mobile et accessibilité

Un checkpoint validé est écrit entre les vagues et restaure la doctrine, la difficulté, le secteur, l’économie et la progression du run. Le même jeu expose des commandes tactiles complètes et un briefing lisible sur petit écran. Les greffes n’imposent aucun délai de lecture par défaut ; le choix automatique après 24 secondes est une option, suspendue lorsque l’onglet est caché.

Le contraste ennemi agit sur les matériaux et distingue les têtes ; les flashs réduits suppriment l’éclair blanc plein corps et atténuent celui des armes. Le redémarrage, l’abandon et le remplacement d’un checkpoint demandent confirmation. Perdre le focus suspend le combat et l’audio ; une perte WebGL impose un rechargement explicite, sans effacer le dernier checkpoint.

### Présentation et cohérence du combat

Chaque secteur possède trois lumières d’ambiance, dans le budget total existant de quatre sources. Le slam du Gardien annonce sa zone réelle avant impact. Les silhouettes gardent leurs proportions au fil des dessins, les têtes suivent les pièces visibles, les ralentissements expirent proprement et la mêlée ennemie respecte les couvertures.

L’affiche du menu est une illustration originale. En jeu, les modèles 3D procéduraux partagent les mêmes maillages et matériaux que les études du Codex.

### PWA autonome

Le manifeste et le service worker mettent en cache le cœur statique du jeu, illustration comprise. La build dérive le nom du cache d’une empreinte SHA-256 du contenu : modifier un script ou un asset crée une nouvelle révision. Un onglet conserve un ensemble cohérent de fichiers ; pour actualiser une installation, fermez tous les onglets du jeu puis rouvrez-le en ligne. La suite Chrome vérifie le cache, le redémarrage hors ligne et les ressources absentes.

## Arsenal et bestiaire consolidés depuis la 1.1

### Vesper — lance-chaînes

Un projectile lourd qui traverse une cible supplémentaire, applique un ralentissement et attire vers le joueur les créatures non boss. Son faible chargeur oblige à choisir les cibles capables de rompre la formation.

### Sanctificateur — projecteur purificateur

Une arme automatique énergétique dont les dégâts augmentent avec la Souillure de l’Occultiste. Elle inflige une brûlure persistante et reçoit un bonus contre les castes volantes ou psychiques.

### L’Écorché Liturgique

Une avant-garde capable de charger. Son reliquaire frontal absorbe une grande partie des tirs corporels venant de face ; la tête, les flancs et le dos restent vulnérables.

### Archidiacre des Nerfs

Un boss suspendu qui projette de la corruption, condamne plusieurs zones avec des chaînes, ralentit l’opérateur, augmente sa Souillure et invoque de nouvelles castes à 66 % et 33 % de santé.

## Boucle de jeu

1. Choisir une doctrine, un mode, un secteur d’entrée et un niveau de brèche.
2. Remplir l’objectif de vague construit par le directeur : purge, maintien ou chasse.
3. Récupérer de l’Essence et acheter soins, munitions, armes ou surcharge du réseau.
4. Choisir une greffe, utiliser l’intermission jouable de 20 secondes ou lancer immédiatement la vague suivante.
5. Affronter le Gardien du Seuil à la vague 5 puis l’Archidiacre des Nerfs à la vague 10.
6. En campagne, tenir le sceau d’extraction pour obtenir la victoire, puis quitter ou continuer en survie infinie.
7. En cas de mort, recevoir le bilan et les fragments ; un abandon ne verse pas de récompense.

## Sauvegarde

La progression est enregistrée automatiquement dans le stockage local du navigateur sous la clé :

```text
nexus-of-torment-save-v1
```

La sauvegarde comprend les réglages, fragments, améliorations persistantes, entrées du bestiaire, records de carrière et checkpoint de tentative active. La clé historique reste compatible ; les données sont validées et bornées avant restauration. La reprise revient au dernier checkpoint inter-vague, pas à la dernière seconde jouée.

Dans les réglages, **Exporter** prépare un fichier JSON de secours. **Importer**, réservé au menu et limité à 256 Ko, exige confirmation et ne remplace le dossier qu’après une écriture réussie. Un import invalide ou un achat non enregistré conserve la progression précédente. Une alerte signale un stockage indisponible ou des données réparées ; dans ce cas, exportez une copie avant de fermer. Une sauvegarde corrompue conserve aussi une copie de récupération locale lorsque le stockage le permet. Il n’existe pas de synchronisation cloud.

### Plusieurs onglets et mises à jour

Un dossier modifié dans un autre onglet bloque les écritures et suspend la tentative : exportez au besoin le brouillon, puis utilisez **Recharger le dossier** dans les réglages. Une version de sauvegarde plus récente n’est jamais rétrogradée ; sa **copie originale** reste exportable. La protection détecte un instantané périmé, elle ne constitue pas un verrou atomique entre processus : gardez un seul onglet de jeu actif.

Les réglages indiquent lorsque le jeu est prêt hors ligne. Si des fichiers du cache disparaissent, le shell complet est retéléchargé et vérifié par SHA-256 ; des octets d’une autre révision sont refusés. Pour appliquer une mise à jour prête, fermez tous les onglets du jeu et rouvrez-le en ligne.

## Architecture

```text
Nexus-of-Torment/
├── index.html                 Écrans, HUD et structure de l’interface
├── styles.css                 Direction UI/UX responsive
├── manifest.webmanifest       Métadonnées d’installation PWA
├── sw.js                      Cache du cœur statique et fallback hors ligne
├── assets/                    Affiche, planches illustrées et matières WebGL
├── server.mjs                 Serveur local sans dépendance
├── src/
│   ├── core/
│   │   ├── math.js            Vecteurs, matrices, collisions et utilitaires
│   │   ├── engine.js          WebGL 2, géométries, rendu, particules, entrées, save
│   │   ├── gamepad.js         Manette standard et navigation des menus
│   │   └── audio.js           Synthèse Web Audio
│   └── game/
│       ├── data.js            Arsenal, classes, castes, vagues et greffes
│       ├── patina.js          Occlusion calculée sur les pièces assemblées
│       ├── sculpt.js          Surfaces, couleurs et maillages simplifiés
│       ├── anatomy.js         Modèles des 13 castes et traces d’impact
│       ├── fall.js            Corps articulés et contacts avec le décor
│       ├── ruins.js           Débris fixes et zones humides
│       ├── armory.js          Armes, gants, vitrines et objets
│       ├── showcase.js        Examen 3D du bestiaire et de l’arsenal
│       ├── arena.js           Secteurs, collisions, stations et dangers
│       ├── entities.js        Joueur, IA, boss, projectiles et pickups
│       ├── weapons.js         Gunplay, mêlée et modèles de vue FPS
│       ├── ui.js              Menus, HUD, Codex et progression
│       └── game.js            Directeur de partie et boucle principale
├── tools/
│   ├── check.mjs              Validation syntaxique
│   ├── audit.mjs              Audit des ressources et inventaires
│   ├── runtime-smoke.mjs      Tests déterministes des mécaniques
│   ├── *-contract-smoke.mjs   Contrats combat, rendu, UI et résilience
│   ├── http-smoke.mjs         Tests du serveur local et de sa sécurité
│   ├── browser-qa.mjs         Parcours Chrome desktop/mobile/hors-ligne
│   ├── build.mjs              Production statique et révision SHA-256 dans dist
│   └── build-smoke.mjs        Deux builds identiques, cache et assets
├── docs/                      GDD, documentation, Codex, QA et roadmap
└── screenshots/               Captures des builds vérifiées
```

## Configuration recommandée

- Ordinateur avec clavier-souris, ou appareil mobile tactile assez récent.
- Chrome, Edge, Firefox ou navigateur mobile récent compatible WebGL 2.
- Accélération matérielle activée.
- Résolution de 1280 × 720 ou supérieure.
- Casque conseillé pour le mixage spatial.

## Résolution des problèmes

**Écran « WebGL 2 requis »** : activez l’accélération matérielle, mettez à jour le pilote graphique et relancez le navigateur.

**La souris reste visible sur desktop** : cliquez dans le canvas après le lancement et autorisez le verrouillage du pointeur.

**Le son ne démarre pas** : une interaction utilisateur est imposée par les navigateurs ; cliquez sur « Entrer dans le Nexus ».

**« Signal graphique interrompu »** : le jeu a suspendu simulation et rendu. Utilisez « Recharger le jeu » ; le dernier checkpoint enregistré reste disponible, mais le combat en cours n’est pas sauvegardé à la seconde.

**« Sauvegarde non confirmée »** : exportez le dossier depuis les réglages avant de fermer. Le stockage local peut être bloqué ou saturé.

**Performances faibles** : choisissez le rendu « Performance », activez les flashs réduits et désactivez le gore procédural.

**Le double-clic sur le HTML est refusé par une politique d’entreprise** : lancez `start-game.bat` avec Node.js afin de servir le jeu sur `127.0.0.1`.

**Le mode hors ligne n’est pas encore disponible** : ouvrez une première fois la version servie avec une connexion active afin que le service worker termine la mise en cache.

L’installation PWA nécessite HTTPS ou le serveur local ; l’ouverture directe en `file://` ne bénéficie pas du service worker.

## Périmètre

Cette édition est un **survival-horror WebGL 2 autonome** pour navigateur desktop et mobile. Elle comprend sept secteurs, deux campagnes, le mode Intervention et un mode infini. Le multijoueur réseau, la sauvegarde cloud, le matchmaking, un backend et une boutique en ligne restent hors de cette build.

## Identité et droits

Les personnages, lieux, dialogues et équipements sont originaux. Les illustrations et matières générées avec OpenAI Image Generation sont décrites dans [la provenance des visuels](docs/ASSET_PROVENANCE.md). Le code est distribué sous licence MIT (voir `LICENSE`).

## Avertissement de contenu

Le jeu contient une esthétique d’horreur corporelle, des créatures mutilées stylisées, des effets de sang procéduraux, des flashs lumineux et des sons oppressants. Les options permettent de réduire les flashs et de désactiver le gore.
