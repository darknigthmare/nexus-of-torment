# Rapport QA — 2.0.0 · Corps et machines

28 décembre 2026 · Windows · WebGL 2 sur Radeon RX 6800 XT · [Mesures détaillées](QA_2.0.json) · [Rapport Chrome](QA_BROWSER_1.2.json) · [Périmètre de la bible](PROGRESSION.md)

Le build local contient **57 fichiers** pour **13 606 768 octets**. Son cache porte la révision `nexus-of-torment-build-6f9d86871b32a6e30b64ade2dcc2495f81f8c38d2bec41d5b7ce2fc78ed69d6b`. Le jeu autonome pèse 17 673 585 octets. Les empreintes des éditions autonomes et les paramètres des six comparaisons figurent dans les mesures.

### Parcours de jeu

| Navigateur | Contrôles | Tampon de rendu | Trois échantillons, en images/s | Médiane |
|---|---:|---|---|---:|
| Chrome 159.0.8154.113 | 308 / 308 | 1280 × 720 | 54,8 · 55,1 · 53,5 | 54,8 |
| Edge 159.0.4402.55 | 308 / 308 | 1280 × 720 | 51,9 · 57,1 · 55,1 | 55,1 |
| Chrome avec SwiftShader 159.0.8154.113 | 311 / 311 | 896 × 504 | Fonctionnel | — |

La validation matérielle exige au moins 30 images/s en médiane et 24 pour chaque échantillon de 60 images. Le moteur logiciel vérifie les fonctionnalités au profil Performance. Les deux parcours du Quart utilisent un clavier et des contacts tactiles simulés. Ils vérifient les boss Q06 et Q12, la reprise Q08, les huit pièces et la sortie. La première campagne couvre aussi la mort, une nouvelle tentative, les choix et la victoire. Les parcours assistés ne mesurent pas la difficulté d’une première partie humaine.

Les tests locaux incluent 72 comportements du moteur, 41 contrôles de combat et progression, 87 assertions de commandes et 51 contrats de stockage et de PWA. Les campagnes de dix vagues couvrent trois secteurs sur quatre difficultés. Le build reproductible sous Node 22.24.0 passe ses 9 contrôles et l’audit de livraison en valide 198. Les suites se recoupent.

Deux parcours automatisés de l’édition autonome n’ont utilisé que les commandes du jeu avec une visée calculée sur les positions observées. Les dégâts, les ressources et le temps sont ceux du jeu. Tous deux ont atteint la greffe, lancé la vague 2, suspendu et repris le combat, attendu la mort puis sélectionné **Nouvelle tentative**. Le clavier utilise le verrouillage réel du pointeur. Le tactile passe du portrait au paysage, puis revient en portrait durant la pause. La coupure réseau est contrôlée à chaque étape.

| Parcours dans le Sanctuaire | Tirs | Touches | Éliminations | Nouvelle tentative |
|---|---:|---:|---:|---|
| Clavier et souris, Brèche instable | 32 | 18 | 9 | Vague 1, 105 PV, 30 cartouches |
| Tactile, Confinement local | 19 | 17 | 8 | Vague 1, 125 PV, 30 cartouches |

### Corps, armes et matières

Les treize modèles proches totalisent 552 894 triangles contre 89 233 en 1.9.1. Ce total compte un représentant de chaque caste à pleine résolution. Les 236 maillages de proximité et de moyenne distance sont partagés entre les ennemis. Le pré-calcul de l’occlusion couvre 471 036 sommets sur 140 pièces des corps et de l’arsenal.

Les tests mesurent 1 248 appuis au sol, 26 chutes en terrain plat ou incliné, 840 impacts et autant de tirs bloqués. Parmi les touches, 165 sont isolées sur un bras ou une jambe. Cinq salves de douze tirs à la tête reproduisent les plafonds de corps simulés et les transitions de qualité, y compris sans chute en mouvement réduit.

Chrome vérifie séparément les huit cartes de relief et l’humidité des sept secteurs. Sur le Suturé, l’ombre de la lampe modifie 9 501 pixels. Revenir au réglage initial laisse 0 pixel différent. Le rendu du même impact est stable et couper le sang rétablit la surface propre. Les 9 426 éléments fixes de détail conservent les parcours de collision.

Le cadrage de 22 modèles sur 9 formats et 91 poses chacun reste sous la limite de 0,989 en coordonnées normalisées. Les 26 vues du Codex complètent les 68 rendus d’atelier, 145 poses et six scènes en jeu. Les 15 étapes à la manette simulée contrôlent aussi le retour au dossier et la conservation de la sauvegarde.

Dans Chrome, sept rendus stéréo avec OfflineAudioContext à 48 kHz isolent les pas et les chutes. Ils comparent le canal dominant à gauche et à droite, la traîne sur sol humide, le centrage sans spatialisation et le silence à volume nul. Les sondes numériques ne remplacent pas une écoute au casque.

### Nef des Sutures avec 46 ennemis

La comparaison change de version dans l’ordre 1.9.1, 2.0.0, 2.0.0 et 1.9.1. Deux séries indépendantes utilisent une caméra oscillante à 1 280 × 720, avec 80 images de chauffe puis 300 images mesurées par passage, sans IA. Chaque ligne donne les quatre passages de la version concernée.

| Version | Images/s | Plage des médianes GPU | Appels de dessin |
|---|---|---:|---:|
| 1.9.1 | 56,15 · 53,33 · 53,38 · 52,58 | 3,39–3,77 ms | 156 |
| 2.0.0 | 51,64 · 54,86 · 52,87 · 54,92 | 6,36–7,12 ms | 208 |

Avec IA active, deux essais par mode alternent contraste standard et renforcé pendant quatre créneaux de huit secondes. Le profil tactile simulé obtient 48,65–54,16 i/s à définition fixe, et 45,99–55,53 i/s en mode adaptatif. L’échelle relevée en fin de créneau varie entre 68 et 100 %. Ces mesures sur PC dépendent du pilote et de la charge de la machine.

### Vingt minutes hors ligne

Chrome émule un écran de 844 × 390 à densité double. Le test fait durer la vague 20 en mode sans fin, avec invulnérabilité, renforts, munitions, visée assistée et dégâts multipliés par quatre pour provoquer des chutes. Il alterne les six armes de base.

**1 154 gestes à deux contacts**, dont 88 annulations, 4 571 tirs et 160 éliminations sur 66 767 images. La cadence sur une minute va de 53,41 à 56,52 images/s. Le relevé final compte 0 commande maintenue. Aucun relevé ne signale de perte de contexte ni d’erreur WebGL. Le navigateur est resté hors ligne sur les vingt relevés, avec 0 requête HTTP. La résolution automatique utilise des échelles de 65 à 100 % et termine à 960 × 444 pixels. Les compteurs de ressources sont ceux du PC de test.

### Mise à jour hors ligne

Le banc local reconstruit la 1.6.0 publique depuis `6080422e9a49c5d90ebdd94ef21216ec0679108e`. Dans le second essai, la carte de relief de l’ivoire renvoie volontairement HTTP 503. Le navigateur conserve alors le jeu et la sauvegarde précédente. Après une installation réussie et la fermeture de l’ancien onglet, le cache unique de la 2.0.0 contient 17 WebP et 8 cartes. Hors ligne, les deux profils retrouvent l’Ossuaire en difficulté Nexus entre les vagues 3 et 4 avec 61 PV, 777 essences, 19 éliminations et 4 321 points.

### Reproduire les mesures

Après `npm ci`, lancer `npm run qa:release` et `npm run portable`. Les contrôles de migration demandent l’historique Git de la version 1.6.0. Pour la comparaison des versions, placer également le HTML autonome de la 1.9.1 dans `.qa/portable/`. Exécuter les essais de cadence séparément. La variable `NEXUS_CHROME_PATH` désigne le navigateur installé.

```sh
node tools/browser-migration.mjs
node tools/browser-horde.mjs --compare
node tools/browser-horde.mjs
node tools/browser-horde.mjs --adaptive
node tools/browser-inspection-pad.mjs .qa/portable/Nexus-of-Torment-2.0.0.html
node tools/browser-endurance.mjs .qa/portable/Nexus-of-Torment-2.0.0.html 20
```

Ces résultats concernent le build local. Le déploiement sur le domaine public se vérifie séparément. Le tactile, la manette et le casque restent à éprouver sur du matériel physique.

## Historique — 1.9.1 · Matières

27 décembre 2026 · Windows · WebGL 2 sur Radeon RX 6800 XT · [Mesures et empreintes](QA_1.9.1.json) · [Rapport Chrome de la 1.9.1](https://github.com/darknigthmare/nexus-of-torment/blob/f22a59c916263065acffcbe2816c027a1cc350a9/docs/QA_BROWSER_1.2.json)

La version de 7 695 941 octets répartis sur 40 fichiers porte l’empreinte `683db41cea3171b65ab6f303197211cd3f041aea721ad02edd53713fc29a142b`. Les six matières et la planche d’armes sont présentes dans le dossier de livraison, le cache PWA et l’édition autonome. Les sept secteurs ont été chargés hors ligne.

| Dernier passage local | Contrôles | Cadences à 1280 × 720, en images/s | Médiane |
|---|---:|---|---:|
| Chrome 159.0.8154.113 | 282/282 | 60 · 57,1 · 46 | 57,1 |
| Edge 159.0.4402.55 | 282/282 | 54,4 · 60 · 34,7 | 54,4 |

Des passages antérieurs ont échoué sur la cadence, dont une médiane de 17,3 sur cette révision. La mesure porte sur trois fenêtres de 60 images. Le seuil de 30 images/s en médiane et de 24 au minimum reste bloquant. Ces passages ne garantissent pas une cadence soutenue. Le tactile et la manette sont simulés sur PC.

Deux contrôles de lumière à instant fixe ont confirmé la stabilité des sept secteurs. Le banc de test fige désormais aussi le temps de rendu pour éviter que les faisceaux ne changent entre deux images. L’audit de livraison a validé 164 contrôles.

### Reproduire les cadrages

Après `node tools/portable.mjs`, exécuter `node tools/material-scenes.mjs .qa/portable/Nexus-of-Torment-1.9.1.html .qa/matieres`. La variable `NEXUS_CHROME_PATH` permet d’indiquer le navigateur. Les six poses contrôlées emploient la même horloge, les mêmes acteurs et le même équipement dans les deux versions. Cinq vues sont prises en 1440 × 810 et une en 390 × 844. Les reflets dépendent du GPU.

[Plaques de fer](screenshots/v1.9.1-fer.png) · [Pierre de la nef](screenshots/v1.9.1-pierre.png) · [Grilles](screenshots/v1.9.1-grilles.png) · [Os, chair et métal](screenshots/v1.9.1-masque.png)

## Historique — 1.9.0 · L’atelier de dépose

27 décembre 2026 · Chrome 159.0.8154.113 sur Windows · WebGL 2 sur Radeon RX 6800 XT.

## Version vérifiée localement

La suite de livraison a validé 38 fichiers pour 6 187 445 octets. Les étapes Chrome et audit final ont été relancées après une mesure de cadence sous le seuil. La révision du build est `nexus-of-torment-build-bd937d8daec245fa0b77bcc5565a0bab96c0084f465fd64ea2ebc9c61fdbdec8`. Le nom du [rapport Chrome](https://github.com/darknigthmare/nexus-of-torment/blob/9ac731fbe033b44954a12e69e59483698f135cc8/docs/QA_BROWSER_1.2.json) est historique. Les [mesures de fidélité, du mixage et des reprises](QA_1.9.json) complètent les parcours du navigateur.

| Contrôle | Constat |
|---|---|
| Jeu et dossier | 72 comportements, 65 contrôles de progression, 73 de résilience et 51 de stockage et PWA réussis |
| Entrées et affichage | 87 assertions d’entrée et 60 contrôles UI. 33 de rendu et 33 de présentation |
| Atelier | Les huit équipements ont les bonnes armureries dans les sept secteurs. Contrôles de contact, blocage et refroidissement, Q02 à la crosse, boss, pente, mur, remplacement de la zone et second tir d’écho |
| Campagne du Quart | Q01 à Q12 avec onze rechargements dans chacune des quatre difficultés, en simulation assistée |
| HTTP et build | 5 et 9 contrôles réussis |
| Chrome | 281 sur 281, dont 70 sur le Quart et 27 sur l’atelier. Aucune erreur inattendue |
| Audit final | 158 contrôles sur 158. `npm audit` ne signalait aucune vulnérabilité connue |

Sur trois échantillons de 60 images à 1280 × 720, la cadence du combat initial atteint 42,6, 34 et 26,8 images/s. La médiane vaut 34. Une première mesure de ce build a donné 34, 29,2 et 21,8 images/s et a échoué. Les mêmes seuils de 30 en médiane et 24 au minimum ont été conservés. Le résultat varie sur cette machine. Il ne garantit pas une cadence stable sur une partie entière.

Le premier passage Linux sur `676289b` a détecté un débordement à 320 pixels. Le titre du Codex débordait aussi localement avec Verdana. La nouvelle disposition a été contrôlée avec trois polices et des commandes d’au moins 44 pixels. Les 27 contrôles d’atelier passent également sur Edge 159 et sur Chrome en rendu logiciel à 70 % sous Windows.

Un contrôle complémentaire de la simulation de `676289b` a croisé les huit équipements avec les quatre difficultés, les quatre branches des Voix et le Quart. Les 160 parcours assistés ont terminé 1 664 offices avec 1 504 reprises conformes. Les achats sont financés pour le test et les ennemis sont éliminés par dégâts de scénario. Les reprises comparent notamment les emplacements, les armes achetées, le chargeur et la réserve de chacune. Le correctif du Codex n’a pas modifié le code de simulation.

[Arsenal](screenshots/v1.9-arsenal.png) · [Portrait](screenshots/v1.9-portrait.png) · [Scie](screenshots/v1.9-saw.png) · [Confinement](screenshots/v1.9-capsule.png) · [Écho](screenshots/v1.9-echo.png) · [Paysage tactile](screenshots/v1.9-tactile.png)

## Ce que vérifient les comparaisons

- **Géométrie et image.** Les six armes historiques sont isolées du décor et du HUD avec la même graine et la même caméra que dans le HTML 1.8.0. Repos, visée, recharge, tir, mêlée et tir avec effets réduits sont comparés à 1280 × 720 et 390 × 844. Les 72 tampons RGBA sont identiques, sur 180 109 440 octets. Ce résultat exclut les animations entre les poses. Les trois nouveaux modèles disposent de vues propres. Au repos, ils nécessitent respectivement 16, 14 et 13 appels de dessin.
- **Son.** Le banc Web Audio dans Chrome couvre 17 mesures dont la stéréo, le gain et le silence. Le niveau de crête du tir de confinement passe de 0,15361 à 0,07682 entre 70 et 35 %. Le mélange simultané testé atteint 0,311. La séquence assistée avec cibles préparées produit les 15 tirs et les 7 signaux attendus.
- **Atelier et reprise.** La sélection, le lancement, la sélection directe ou le cycle, le tir et la reprise utilisent les commandes du navigateur. Les deux achats sont préparés à l’office 5 avec 1 180 unités d’Essence. La simulation avance à pas fixe pour comparer les jauges. Les chargeurs contiennent 28, 3 et 7 munitions après la reprise, malgré le changement de l’emplacement 2 au menu. La page provient du service worker et son accès direct au réseau échoue.
- **Migration locale.** Le profil de test commence avec le build 1.6.0 issu de `6080422e`. Après installation et fermeture du client, les 37 URL du cache 1.9 correspondent à l’inventaire. La licence et le worker sont hors précache et la racine est également conservée. Le dossier est repris hors connexion dans l’Ossuaire, difficulté Nexus, avant l’office 4. Le score de 6 277, la santé de 67, les 811 unités d’Essence et les 18 éliminations sont conservés sans réparation.
- **HTML autonome.** Le fichier de 7 987 173 octets démarre sans réseau. Les sept secteurs chargent leurs matériaux. Les deux formats de reprise contrôlés sont 1280 × 720 et 390 × 844.

Le matériel tactile et la manette sont émulés. Les scénarios assistés couvrent notamment mort, reprise, boss, victoire et prolongation sans fin. Une session longue sur téléphone, un essai à la manette physique, l’écoute au casque et les parcours sans aide de nouveaux joueurs restent à mesurer. La simulation économique de 640 scénarios conserve le paquetage standard pour comparer les versions. Elle ne classe pas les huit équipements en combat humain.

# Historique — 1.8.0

27 décembre 2026 · Chrome 159 sur Windows · WebGL 2 sur Radeon RX 6800 XT.

## Résultats locaux

`npm run qa:release` a validé le build de 37 fichiers (6 019 646 octets). Sa révision est `31efdffc238ea1816f93249cc91cdae37160e92f8354e4094242ded77f400217`. Le [rapport Chrome archivé de la 1.8](https://github.com/darknigthmare/nexus-of-torment/blob/b8dc2d9ca9cf5ea7aa2aad18dbf87aa35c2cb6ca/docs/QA_BROWSER_1.2.json) garde son nom historique. Les [mesures de lumière, de cadence et de reprise](QA_1.8.json) concernent la même version.

| Parcours | Résultat |
|---|---|
| Jeu, combat et progression | 72 comportements, 41 contrôles de combat et 65 de progression réussis |
| Résilience et hors-ligne | 73 contrôles de résilience et 51 de stockage et PWA réussis |
| Le Quart fantôme | Q01 à Q12 en parcours assisté dans les quatre difficultés, 11 rechargements par parcours. Mort et invalidation vérifiées séparément |
| Serveur local et build | 5 et 9 contrôles réussis |
| Chrome | 253 sur 253 dont 70 sur le Quart. Aucune erreur inattendue |
| Audit final | 153 sur 153 |

Chrome couvre la mort, une nouvelle tentative, la victoire par extraction et le passage en survie infinie. Le Quart vérifie Q08 hors ligne, l’état du réglage des ombres, le Contremaître et la Pointeuse au clavier et au tactile émulé. Les sauts d’office et les positions préparées servent à vérifier les transitions. Ils ne mesurent pas la difficulté d’une partie humaine.

[Pointage en portrait](screenshots/v1.8-portrait.png) · [Contremaître](screenshots/v1.8-clavier-foreman.png) · [Pointeuse en paysage](screenshots/v1.8-tactile-clock.png) · [Journal](screenshots/v1.8-journal.png)

## Lumière, matières et impacts

Sur sept vues à 960 × 540, la carte de profondeur assombrit de 1 128 à 26 603 pixels selon le secteur. La mesure compte les écarts d’au moins trois unités sur la somme des canaux RVB. À ce seuil, les sept vues sont stables à la seconde image et identiques avec ou sans limitation du calcul des rayons à leur zone visible. La carte est réutilisée et recalculée à l’ouverture du raccourci de la Chapelle. La désactivation de la brume lumineuse et des rayons ensemble modifie de 191 279 à 246 913 pixels.

[Sanctuaire](screenshots/v1.8-sanctum.png) · [Chapelle avec projection](screenshots/v1.8-chapel.png) · [Sans projection](screenshots/v1.8-chapel-sans-ombres.png) · [Créature témoin](screenshots/v1.8-tissu.png)

La transmission sous la surface est une approximation sur les chairs de dix castes. Sur la pose témoin, elle éclaircit 3 325 pixels. Les coques métalliques et le contraste renforcé restent exclus. Les tests de particules couvrent le canon, les rebonds sur une rampe, les impacts organiques et mécaniques, le plafond de particules et les réglages de confort. La carte d’ombres ne représente que les objets opaques du décor sélectionnés et la porte du raccourci. Les ennemis conservent leurs ombres de contact. La courbe filmique est appliquée dans les shaders, sans tampon HDR intermédiaire.

Pour reproduire les comparaisons, exécuter `npm run build`, `npm run portable`, puis `node tools/light-smoke.mjs` avec Chrome. Les images et données sont écrites dans `.qa/lumiere-1.8.0/`.

## Cadence

Le premier candidat a échoué avec une médiane de 21,9 images/s. Après limitation de la zone de calcul des rayons, les trois mesures natives à 1 280 × 720 donnent 24,4, 31,3 et 40,4 images/s. La médiane de **31,3 images/s** et le minimum de **24,4** dépassent de peu les seuils inchangés de 30 et 24. La charge de la machine a varié. Ces essais ne permettent pas d’attribuer l’écart à la seule optimisation. La scène de charge distincte de la Nef réunit 46 ennemis dont l’Archidiacre, 288 instances en 55 lots et 140 appels de dessin sans erreur WebGL.

Dans le HTML autonome, huit rotations de caméra de 180 intervalles avec renforts accélérés et invulnérabilité donnent les valeurs suivantes. Le nombre d’ennemis et la charge système varient. Chaque cellule correspond à un essai indépendant.

| Office | 1 280 × 720, carte 1 024² | 896 × 504, carte 512² |
|---|---:|---:|
| Q03 | 47,87 images/s | 24,48 images/s |
| Q06 · Contremaître | 44,19 images/s | 35 images/s |
| Q09 | 25,35 images/s | 18,80 images/s |
| Q12 · Pointeuse | 23,93 images/s | 50,93 images/s |

Les huit scènes restent jouables au sens fonctionnel et sans erreur WebGL. Des saccades sont visibles dans les mesures, en particulier en Q09. La cadence soutenue de 60 images/s reste à atteindre.

## Sauvegarde et limites

Un même profil Chrome a chargé la PWA 1.6.0 puis la 1.8.0 sur la même origine locale. Seul le nouveau cache subsiste. Après coupure réseau, l’Occultiste retrouve l’intermission avant la vague 4 de l’Ossuaire en difficulté Nexus, avec 6 277 points, 67 PV, 811 essences et 18 éliminations. Le fichier autonome est testé séparément hors ligne à 1 280 × 720 et 390 × 844 avec décodage de neuf images et reprise du même scénario.

Le tactile et la manette sont émulés. [Les essais physiques](ESSAIS_APPAREILS.md), Safari, les premières parties à l’aveugle et une mesure prolongée sur machine au repos restent à réaliser. Le contrôle de l’URL publique est indépendant et s’exécute avec `npm run qa:production`.

---

# Historique — 1.7.0

26 décembre 2026 · Chrome sur Windows · WebGL 2 sur Radeon RX 6800 XT · tests automatisés.

## Bilan de la version

`npm run qa:release` a terminé sans échec. Le build contient 37 fichiers de 6 007 392 octets au total. Sa révision est `66d55db8407e959aff45b75a40141fcece043498b2dfda03d60989b509282a85`. Le [relevé de Chrome](https://github.com/darknigthmare/nexus-of-torment/blob/82ad148fef6f7d22298a64754dea4e0b930cbc2d/docs/QA_BROWSER_1.2.json) conserve son nom historique. Les [mesures complémentaires](QA_1.7.json) portent sur le HTML autonome de cette même version.

| Vérification locale | Résultat |
|---|---|
| Gameplay historique et contrats de combat | 72 et 41 vérifications réussies |
| Scénarios narratifs et progression | 31 et 65 vérifications réussies |
| Quart fantôme | 4 campagnes assistées avec 11 reprises par campagne, plus 1 scénario de mort et d’invalidation |
| Contremaître et Pointeuse | 3 phases et élimination dans chacune des 4 difficultés |
| Réseau local et build | 5 et 9 vérifications réussies |
| Chrome, bureau, émulation tactile, sauvegardes et PWA | 248 sur 248, dont 66 sur le Quart. Aucune erreur d’exécution inattendue |
| Audit final | 152 sur 152 |

### Orientation et lisibilité

Les contrôles de poursuite couvrent une cible masquée en Q10, le délai de huit secondes, le contournement des obstacles, le retour en vue et la suppression de l’aide pendant un objectif prioritaire. Ils vérifient le passage au nettoyage en Q06 et la priorité de l’extraction en Q12. Les 144 points d’apparition des sept secteurs sont dégagés avec un rayon de 1,20 m.

Chrome a repris Q08 hors ligne, vérifié la commande de pointage et mesuré la séparation entre le viseur, l’invite, le stick et les groupes de boutons aux formats 320 × 568, 375 × 667, 390 × 844 et 844 × 390. Les parcours ciblés du Quart utilisent un positionnement assisté et des sauts d’office. Ils ne mesurent pas la difficulté d’un parcours humain.

[Pointage en portrait](screenshots/v1.7-portrait.png) · [La Pointeuse en paysage](screenshots/v1.7-tactile-clock.png) · [Le Contremaître au clavier](screenshots/v1.7-clavier-foreman.png) · [Journal](screenshots/v1.7-journal.png)

### Rendu et son

Les tests de géométrie vérifient 21 moules pondérés, les coutures et le niveau de détail de secours. Un essai complémentaire dans le HTML autonome place chacune des 13 castes en mouvement à courte distance. Il a relevé deux transformations distinctes sur les pièces déformables de chacune et aucune erreur WebGL. Les pièces rigides restent utilisées à distance et en mode de rendu allégé.

Les sept ambiances de machines sont contrôlées dans le moteur audio. En Q01, Chrome confirme deux ancrages, le démarrage de la source puis sa coupure avec l’option spatiale. Les [24 répliques françaises](DIRECTION_VOIX.md) sont contrôlées contre les textes du jeu. Aucun enregistrement de voix n’est intégré.

À 1280 × 720 natif, Chrome mesure 49,4, 49 et 42,4 images/s, soit une médiane de **49 images/s**. Un autre essai avec adaptation activée dans le HTML autonome mesure **52,04 images/s** sur 329 intervalles. Les onze relevés du tampon sont restés à 1280 × 720 pendant cet essai. Les seuils de baisse, de remontée, de pause et de plafonnement sont testés séparément avec des durées simulées. Les deux scènes sont différentes. Ces résultats ne prouvent ni un gain de vitesse ni une cadence stable de 60 images/s.

### Sauvegardes et limites

Le fichier autonome de 7 763 282 octets démarre sans réseau. Les essais à 1280 × 720 et 390 × 844 décodent neuf illustrations et rechargent un point de reprise préparé dans l’Ossuaire en difficulté Nexus. L’intermission avant la vague 4 restitue 6 277 points, 67 PV, 811 essences et 18 éliminations.

Les vérifications portent sur un ordinateur, avec tactile et manette émulés. Les [essais sur appareils physiques](ESSAIS_APPAREILS.md), Safari et les sessions humaines à l’aveugle restent à réaliser. Le contrôle distinct de la version publiée se lance avec `npm run qa:production`. Ses rapports sont locaux dans `.qa/production/`.

---

# Historique — 1.6.0 « Le Quart fantôme »

Les observations qui suivent décrivent la version précédente. Consulter [ses résultats et captures d’origine](https://github.com/darknigthmare/nexus-of-torment/tree/6080422e9a49c5d90ebdd94ef21216ec0679108e/docs).

26 décembre 2026 · Jeu solo WebGL 2 · Chrome sur ordinateur et tactile émulé.

## Résultats locaux

Les étapes de `npm run qa:release` ont été exécutées sur la même révision. Après deux rejets de cadence, la présentation basse latence du canevas et le calcul des faisceaux ont changé. `npm test`, `npm run build`, `node tools/build-smoke.mjs`, `npm run qa:browser` et `npm run audit:release` sont passés sur cette dernière version. Les résultats se trouvent dans [le relevé Chrome](https://github.com/darknigthmare/nexus-of-torment/blob/6080422e9a49c5d90ebdd94ef21216ec0679108e/docs/QA_BROWSER_1.2.json) et [les mesures complémentaires](QA_1.6.json).

| Suite | Résultat |
|---|---:|
| Scripts de jeu : syntaxe | 17/17 |
| Audit statique | 141/141 |
| Gameplay historique, inchangé | 72/72 |
| Combat, accessibilité ennemie et progression | 41/41 |
| Animation sans dérive | 33/33 |
| Lumières, télégraphes et flashes | 27/27 |
| Sauvegarde, audio, cycle de vie et PWA | 73/73 |
| Interface et transactions | 60/60 |
| Commandes et entrées physiques/tactiles | 87/87 |
| Stockage concurrent, versions futures et intégrité PWA | 51/51 |
| Contact des hordes, charges, slam, stations et orientation de reprise | 36/36 |
| Registre narratif et cohérence des données | 36/36 |
| Progression, accomplissements et migration | 65/65 |
| Histoire jouable, décisions et complétion intégrale | 31/31 |
| Chargement des matières et changements de secteur | 6/6 |
| Géométrie, regroupement des décors, libération GPU et champ de vision | 6/6 |
| Arènes et réseaux de lampes | 7 secteurs |
| Modèles, corps articulés et armes | 13 castes et 6 armes |
| Orientation, ombres, données d’instance et libération | 8 groupes |
| Manette avec entrées simulées | 3 groupes |
| Éligibilité et effets des nouvelles anomalies | 4 groupes |
| Serveur HTTP local | 5/5 |
| Build et intégrité de révision | 9/9 |
| Quart fantôme, campagne et stockage | 5 scénarios dont 4 campagnes |
| Boss du Quart, points faibles et élimination | 8 couples boss et difficulté |
| Chrome réel, parcours desktop/mobile/PWA/histoire | 221/221 |
| Audit final de la preuve navigateur | 152/152 |

Chaque groupe peut couvrir plusieurs variantes. Les suites sont indiquées séparément pour éviter de cumuler les mêmes vérifications dans les tests unitaires, le navigateur et les audits.

## Ce qui est réellement testé

### Le Quart fantôme

Quatre parcours automatisés sous Node accomplissent Q01 à Q12 avec les vrais systèmes de jeu. Ils déplacent le personnage vers les objets et assistent l’élimination des ennemis. Chaque parcours recharge onze points de reprise. Les variantes couvrent rupture à la crosse et au tir, erreur répétée, retour de caisse, contretemps anticipé, intervention pendant les boss et extraction sans aucune archive. Une cinquième épreuve contrôle mort et invalidation d’un dossier impossible.

Les 39 contrôles Chrome du Quart se déroulent en deux parcours ciblés avec sélection au menu, positionnement assisté, collecte des huit pièces par clavier et par événements tactiles, nouvelle navigation, coupure réseau, reprise de Q08, contretemps par maintien en sourdine, présentation de chaque boss, extraction assistée et lecture du dossier. Les parcours sautent des offices. Ils ne mesurent pas la difficulté d’une partie complète. Le test du carnet vérifie son export JSON local sans déclaration manuelle. Le test mobile vérifie son absence par défaut et l’absence de chevauchement entre les touches et la barre du boss.

Un essai distinct dans le HTML autonome a piloté une partie en Confinement local par événements clavier et souris. L’automate lit les positions internes pour viser, choisir les chemins et effectuer des achats. Aucun dégât forcé, ajout de munitions, saut d’office ou déplacement instantané dans cet essai. Après la victoire sur le Contremaître et le transport en Q07, le personnage meurt en Q08 pendant le nettoyage, après les deux contretemps. Le relevé compte 69 éliminations, 1 084 tirs et une moyenne de 52,05 images/s sur 14 373 intervalles visibles. Ce parcours automatisé ne remplace pas un essai à l’aveugle.

Le premier passage Linux du Quart a expiré avant la première collecte. Le scénario attend désormais que Chrome ait réellement capturé le pointeur et que la pièce soit la cible active. Il contrôle ensuite le dossier et l’objet en jeu.

Les deux niveaux de détail utilisent des squelettes de pièces rigides. Les sept cartes ont des faisceaux adaptatifs. Deux ancrages d’ambiance utilisent la distance, la rotation et l’occlusion. Les [24 répliques de direction de voix](DIRECTION_VOIX.md) sont contrôlées contre les registres du jeu. Aucun doublage enregistré n’est embarqué.

### Rendu et contrôles

La Nef est sélectionnée par son menu illustré. Le scénario de charge crée 46 ennemis dont l’Archidiacre à la vague 100. Le rendu a soumis 313 pièces en 53 appels instanciés, pour 135 appels au total sur cette image. Les 10 points de lumière de la Nef sont présents et WebGL ne signale aucune erreur.

Le navigateur utilise une manette standard simulée. La sélection de difficulté, le déplacement, la rotation vers la droite, le tir, la pause, le journal, le relais tactile puis la déconnexion sont exercés sur le jeu chargé. Le contrôle de déconnexion impose la pause et la fin du tir.

### Édition autonome et reprise après mise à jour

La commande `npm run portable` exécutée après le build produit un fichier HTML unique et vérifie son démarrage hors ligne dans Chrome. L’affiche, les huit planches et les quatre matières sont intégrées. Le dossier brut ouvert en double-cliquant sur `index.html` garde la matière de secours du shader. Les deux variantes démarrent sans serveur. Le service worker reste réservé à la version servie.

Un contrôle supplémentaire du HTML autonome en 1 280 × 720 et 390 × 844 avec émulation tactile a vérifié le démarrage de l’histoire et la reprise d’une tentative de test après rechargement. Une vérification séparée sur la même origine locale a remplacé le build 1.5.0 par la 1.6.0, dans un profil Chrome persistant. Le nouveau cache a pris le relais. Hors ligne, le bouton Continuer a restauré l’intermission avant la vague 4 de l’Ossuaire en difficulté Nexus, avec 6 277 points, 67 de santé, 811 d’essence et 18 éliminations. La préparation du point de reprise est assistée. Cette vérification sur serveur local ne valide pas une mise à jour du domaine public.

### Dossiers illustrés et progression 1.4

Les tests d’interface passent les vingt greffes et les onze castes du premier récit en revue. Chrome vérifie les jauges au premier office sur écran tactile émulé, puis après quatre campagnes assistées sur ordinateur. Le scénario vérifie aussi le masquage des révélations futures, les planches du journal, les trois matières successives sur le GPU et le décodage hors ligne des douze fichiers WebP. Les jauges dépendent uniquement du dossier local. Le [tableau de production](PROGRESSION.md) relève les volumes de contenu de la version et les compare à la [bible](BIBLE_DU_JEU.md).

### Histoire, variété et complétion 1.3

Le registre est original : dix offices, trois chapitres, six archives et deux décisions donnant trois fins. Les tests de données vérifient immutabilité, liens, coûts, doctrine/choix et refus des identifiants inconnus. La progression possède vingt accomplissements et une récompense bornée à 41 fragments uniques ; aucune victoire historique absente n’est reconstruite artificiellement.

Les trente et un contrats de gameplay Histoire comprennent seize campagnes assistées : quatre difficultés × quatre combinaisons de choix, avec changements de secteur, relais, prise/portage/livraison, boss, greffes, décision non résolue, checkpoint, extraction et épilogue. Les dégâts et déplacements sont injectés dans les vraies méthodes. La date de sauvegarde du banc est déterministe pour éviter une différence de milliseconde entre deux snapshots autrement identiques.

Un scénario distinct part d’un dossier vierge et traverse 90 offices assistés : trois interventions sectorielles, trois histoires, vingt offices sans fin, puis une histoire rejouée. Il observe les vrais événements du runtime, atteint 20/20 accomplissements, vérifie chaque versement une seule fois et recharge le dossier à 100 %. Aucun flag d’accomplissement n’est coché directement dans ce scénario. Ce n’est pas un playtest humain.

Dans Chrome, quatre histoires vont de leur lancement par les contrôles visibles à leur extraction : Confinement/Rempart, Instable/Exécuteur, Liturgie rouge/Occultiste et Nexus ouvert/Rempart. Les six archives sont prises avec E ; le portage s’active avec E et réduit bien le déplacement. Les combats et positions sont assistés. Les quatre choix combinés débloquent les trois fins ; le dossier demeure identique après rechargement. La capture de carrière montre honnêtement 17/20 : les extractions du Sanctuaire/de la Nef et le seuil sans fin ne sont pas attribués par ces histoires.

Les décisions affichent bénéfice et coût, ne se valident ni au délai ni par Échap et restaurent le focus après lecture du journal. Journal, réglages et décision passent aussi par de vrais taps à 390 × 844. La reprise d’un choix non résolu ne verse pas ses effets deux fois. Deux onglets Chrome reproduisent le conflit pendant une décision, puis dans un contexte distinct pendant la greffe précédente : clic et raccourci refusés sans mutation, export téléchargé exact, retour au même choix. Le chrono optionnel d’une greffe est suspendu pendant les réglages, le conflit et la perte graphique.

Le banc attend désormais la fin réelle du verrouillage du pointeur avant ses interactions clavier en mode tactile simulé. Sans cette synchronisation, sa sortie asynchrone pouvait effacer E via la protection normale anti-touches collées. Les protections du jeu sur perte de focus n’ont pas été affaiblies.

La racine du dossier passe à v3, les checkpoints à v2. Les dossiers v1/v2 sont migrés ; les interventions et survies anciennes conservent leurs champs et prennent `story:null`. Un diagnostic indépendant a aussi chargé 24 checkpoints produits par le vrai code du commit `1783b5d` : trois doctrines × quatre difficultés × deux modes historiques. Migration et import restent exacts sans fausse réparation ; l’ancien moteur refuse à son tour le format v3 et conserve le brut.

### Gameplay et combat

Le vrai code est chargé dans une VM avec un service de rendu simulé. Les tests préexistants restent inchangés. Les nouvelles régressions reproduisent les têtes intouchables de plusieurs castes, l’entrave résiduelle et la mêlée à travers un couvert, puis vérifient les corrections. Les onze castes et variantes élites gardent une animation bornée, des matériaux réversibles et leurs silhouettes de base. Le cercle du Gardien apparaît avant l’impact, au rayon exact des dégâts.

Douze campagnes couvrent trois secteurs et quatre difficultés : dix vagues, objectifs, deux boss, greffes, stations, checkpoint, extraction et victoire. Les éliminations et déplacements d’objectif sont injectés : ces scénarios prouvent les contrats du directeur, pas une campagne gagnée par un joueur ni une mesure de difficulté.

### Sauvegarde et récupération

La passe 1.2.1 reproduit aussi une écriture depuis un onglet périmé : deux pages Chrome partagent une base de 19 fragments, la première en enregistre 21, la seconde reçoit le vrai événement storage et bloque ses écritures sans écraser les 21 fragments. Son brouillon reste exportable octet pour octet, puis le rechargement confirmé adopte la nouvelle base. Une sauvegarde de version 999 conserve son brut, ses CRLF, son Unicode et son secours préexistant ; le démarrage et l’import restent interdits dans l’ancienne application.

Le garde compare la dernière valeur lue juste avant l’écriture. Il détecte un état périmé ; localStorage ne fournit pas de transaction atomique entre processus. Un seul onglet de jeu actif reste conseillé. Ce n’est pas une sauvegarde cloud.

Les tests emploient le vrai `SaveStore` : sous-objets invalides, JSON corrompu, champs bornés, version future, identifiants hérités (`constructor`, `toString`, `__proto__`), import/export, reprise et refus d’écriture. L’import ne remplace jamais le dossier en mémoire si la persistance échoue. Les achats échoués rendent les fragments et le rang.

Dans Chrome, un stockage corrompu est réparé avec copie de secours et avertissement visible. Une construction d’AudioContext volontairement refusée n’empêche pas de jouer. L’extension WebGL réelle provoque une perte puis une restauration du contexte : simulation figée, bouton de rechargement conservé, checkpoint intact puis reprise proposée après reconstruction.

### Interface et mobile

Les vingt actions clavier/souris sont accessibles depuis les réglages. Chrome vérifie le conflit R/grenade, l’annulation, l’enregistrement de I/T, leur restauration après reload, le vrai déplacement avec I, l’absence de déplacement avec l’ancien W et le retour aux valeurs par défaut via confirmation UI. La mesure du déplacement isole temporairement impulsions et dégâts ; hordes et directeur restent présents. Le dialogue mobile est défilable et ses vingt cibles font au moins 44 pixels CSS.

Menus, briefing, réglages, export téléchargé, import confirmé/annulé/refusé, focus, confirmation d’abandon/redémarrage, nouveau run et reprise passent par leurs contrôles visibles. Les greffes n’ont plus de délai par défaut ; le chrono est optionnel et suspendu quand l’onglet est caché.

Le tactile est exercé en Chrome à **390 × 844**, puis **844 × 390** : menus secondaires accessibles, tir réellement transmis au système d’arme, stick, pause, greffe, lancement manuel de l’intermission, guidage et perte de focus. Les boutons testés mesurent au moins 44 pixels CSS. Le HUD paysage a été corrigé après inspection des captures réelles.

### PWA et réseau

La build contient les SHA-256 SRI attendus pour chaque ressource précachée. Chrome retire deux fichiers de son cache QA, puis vérifie la réparation complète des 19 entrées, dont Histoire et Progression. Une interception isolée altère ensuite réellement un module distant : Fetch refuse son intégrité, le lot reste incomplet sans écriture partielle et renvoie 503. Après retrait de l’interception et délai anti-boucle, le shell se répare. Ces opérations touchent seulement un profil de test temporaire.

Le statut hors ligne/installable/installé est distinct dans les réglages. Le dialogue natif d’installation n’a pas été validé par une installation humaine sur appareil ; ses événements sont couverts par des contrats. Une erreur technique reste dans les diagnostics, jamais dans le texte joueur.

Le serveur de QA reproduit la redirection Vercel `/index.html → /`. Cela a révélé un vrai `net::ERR_FAILED` lors de la reprise : la réponse HTML redirigée était mise en cache. Le service worker reconstruit désormais cette réponse sans perdre son contenu ni ses en-têtes.

La QA coupe réellement le serveur, recharge la PWA, vérifie WebGL puis un cache-miss contrôlé en 503. Tous les modules connus proviennent de la même révision installée. Le nouveau worker ne prend pas le contrôle des anciens onglets de force ; il faut fermer les onglets du jeu pour appliquer sa mise à jour.

Pour une URL de production, Playwright 1.55 nécessite l’activation de son inspection réseau des service workers pour que `setOffline(true)` les déconnecte aussi. Le banc active cette option uniquement dans son processus, puis exige qu’un fetch direct du worker, sans cache HTTP, échoue avant le redémarrage hors ligne. Un 404 réellement obtenu de Vercel ne peut donc plus être confondu avec une coupure réseau. Le jeu et le réseau de la machine ne sont pas modifiés par ce réglage de test.

### Build

Le build comprend 37 fichiers statiques, soit 5 976 772 octets. Sa révision est `c660ae81feefd0ab42640fa9e964e81835e6da5b737c64a461578e5d9e249d54`. Les textes sont normalisés en LF et les binaires restent intacts. Le contrôle compare deux builds et teste le changement du nom de cache après modification de la source.

## Console et performances

Aucune erreur inattendue n’est admise. Les signaux explicitement provoqués sont archivés à part : 503 hors ligne, refus SRI dans le profil de réparation et message exact de perte WebGL volontaire. Les erreurs d’audio ou de pointeur ne sont pas ignorées par une expression générale.

En 1 280 × 720 natif sur Radeon RX 6800 XT, les trois mesures de 60 images donnent **41,2 / 40,7 / 34,7 images/s**. La médiane est 40,7. Le rendu témoin soumet 58 appels et 26 516 triangles. Avant le passage du canevas en présentation basse latence, les deux premières médianes de développement étaient 26,4 et 23,8. Les seuils de la suite restent 30 de médiane et 24 pour chaque échantillon. La variabilité exclut une garantie de 60 images/s.

**Charge extrême, relevé complémentaire.** Dans le HTML autonome, Chrome a exécuté directement la vague 100 en difficulté Nexus avec invulnérabilité, file accélérée et rotation de caméra. Sur chaque secteur, 46 adversaires dont l’Archidiacre étaient actifs. Sur 150 images consécutives par secteur, le Sanctuaire, la Nef et l’Ossuaire ont donné respectivement **53,2 / 33,6 / 42,2 images/s**. Le contexte WebGL n’a signalé aucune erreur. Les résultats varient selon les castes tirées, leur position et la charge du système. Ces mesures ponctuelles ne garantissent pas une cadence minimale sur une partie entière.

Le second passage Linux en rendu logiciel SwiftShader à 1 280 × 720 natif a relevé 1,0 / 1,0 / 0,9 image/s. Le dernier échantillon a échoué au seuil de 1. Pour les contrôles fonctionnels Linux, le test de cadence et le parcours du Quart utilisent désormais le réglage Performance du jeu (70 % de la résolution par axe). Les seuils restent inchangés. Le relevé matériel local conserve la résolution native.

## Captures inspectées

[Contremaître sur ordinateur](screenshots/v1.6-clavier-foreman.png) · [Pointeuse sur ordinateur](screenshots/v1.6-clavier-clock.png) · [Contremaître tactile](screenshots/v1.6-tactile-foreman.png) · [Pointeuse tactile](screenshots/v1.6-tactile-clock.png) · [Dossier du Quart](screenshots/v1.6-journal.png)

Les nouvelles captures montrent le [bestiaire](screenshots/v1.4-bestiary.png), les [armes](screenshots/v1.4-arsenal.png), une [archive sur mobile](screenshots/v1.4-mobile-archive.png) et les [six jauges](screenshots/v1.3-completion.png).

![Dossier desktop](screenshots/v1.2-desktop-menu.png)

![Combat desktop](screenshots/v1.2-desktop-gameplay.png)

![Combat tactile paysage](screenshots/v1.2-mobile-landscape.png)

Autres captures : menu mobile, combat portrait, briefing, outils de sauvegarde et choix de greffes dans `docs/screenshots/`.

La passe 1.2.1 ajoute les commandes desktop/mobile et les dossiers protégés : `v1.2-bindings.png`, `v1.2-mobile-bindings.png`, `v1.2-storage-conflict.png`, `v1.2-future-save.png`. Les noms de preuves restent dans la famille 1.2 ; le JSON précise la version exacte et son empreinte de build.

La passe 1.3 ajoute sept captures : journal neuf, relais, décision desktop, épilogue, accomplissements, journal mobile et décision mobile. Les boutons secondaires de la décision restent accessibles par défilement ; le parcours tactile les active réellement. La caméra de fixture du relais utilise un point libre et se synchronise avec le joueur avant la capture, sans retouche d’image. Les nouvelles captures sont préfixées `v1.3-`.

L’inspection du paysage a révélé une fausse alerte « dossier réparé ». Le parcours Chrome complet a isolé un seul champ : un yaw de 0,00022822839394567797 devenait 0,00022822839394567794. La normalisation conserve désormais les angles canoniques exactement et intervient dès la création du snapshot. Le contrôle navigateur exige une sauvegarde valide sans réparation ; la capture finale confirme la disparition de l’alerte.

Les parcours ont été exécutés avec Playwright dans Google Chrome headless. Les captures locales sont issues des scénarios, avec une mise en place assistée des combats.

## Équilibrage : preuve distincte

Les quatre correctifs de gameplay 1.2.1, leurs références et limites sont détaillés dans [GAMEPLAY_POLISH_1.2.1.md](GAMEPLAY_POLISH_1.2.1.md). Le noyau de 30 contrats passe 30/30 contre 16/30 sur la référence précédente ; trois régressions supplémentaires couvrent la précision des angles et le vrai SaveStore. Les tests de vague 9995 instancient le vrai boss et exécutent son impact, sans prétendre simuler 9995 vagues complètes.

[Audit analytique du budget](BALANCE_AUDIT.md) : 640 scénarios de tir/achat modélisés. Les 384 scénarios à 25 % / 50 % d’impacts corporels ou 65 % de tirs à la tête sont financés dans les hypothèses déclarées. À faible précision, le premier boss est le principal point de risque.

Ce modèle n’est pas un playtest : il exclut notamment les dégâts reçus en navigation réelle et plusieurs synergies. Il ne justifie pas une promesse de durée, de taux de victoire ou d’absence totale de panne sèche.

## Limites et publication

Le périmètre couvre deux histoires indépendantes, une intervention sectorielle et une survie sans fin. Les registres recensent sept secteurs, six armes et treize castes dont quatre boss. La progression et la sauvegarde restent locales. Les [essais sur appareils](ESSAIS_APPAREILS.md) disposent d’un carnet à activer explicitement.

Les parcours utilisent des combats assistés et une émulation tactile. Les tests sur manette physique, téléphone physique, Safari, les parties humaines complètes sans assistance et les certifications de plateforme ou d’accessibilité restent à réaliser. Les illustrations du Codex et les matières sont documentées dans [la provenance des visuels](ASSET_PROVENANCE.md).

Après déploiement, `npm run qa:production` compare les octets des 37 fichiers avec `dist`, contrôle le type MIME, les en-têtes HTTP et les réponses 404, puis rejoue les parcours Chrome. Les résultats se trouvent dans `.qa/production/`. Le présent rapport couvre la vérification locale.
