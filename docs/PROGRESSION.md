# État de production · Nexus of Torment 2.0.0

[Lire la bible du jeu](BIBLE_DU_JEU.md) · [Voir la QA](QA_REPORT.md) · [Consulter les créations originales](ASSET_PROVENANCE.md)

## Ce que couvre le jeu

**Les voix du Nœud** et **Le Quart fantôme** sont deux campagnes jouables. Le tableau distingue le socle initial et les ajouts du Quart. Les neuf armes sont communes aux deux parcours. Les choix des emplacements 2, 3 et 4 donnent huit équipements possibles. Les ratios comparent les registres aux cibles de la bible. Ils ne mesurent ni la durée des parties ni la qualité commerciale.

| Famille | Socle initial | Ajouts du Quart | Total / cible | Couverture | Écart |
|---|---:|---:|---:|---:|---|
| Secteurs | 3 | 4 | 7 / 7 | 100,0 % | 0 |
| Offices narratifs | 10 | 12 | 22 / 22 | 100,0 % | 0 |
| Castes, boss compris | 11 | 2 | 13 / 13 | 100,0 % | 0 |
| Boss distincts | 2 | 2 | 4 / 4 | 100,0 % | 0 |
| Archives physiques | 6 | 8 | 14 / 14 | 100,0 % | 0 |
| Épilogues | 3 | 1 | 4 / 4 | 100,0 % | 0 |
| Objectifs hors boss et sortie | 5 | 3 | 8 / 8 | 100,0 % | 0 |
| Armes partagées | 9 | 0 | 9 / 9 | 100,0 % | 0 |

Les 4 boss font partie des 13 castes. Rejouer les offices dans les 4 difficultés ne change pas leur nombre. Les quatre modes réunissent deux histoires, l’intervention sectorielle et la survie sans fin.

## Les cinq chantiers de la 2.0

| Élément contrôlé | Présent / prévu | Couverture | Vérifier |
|---|---:|---:|---|
| Castes en gros plan et à mi-distance | 13 / 13 | 100,0 % | [Test](../tools/sculpt-smoke.mjs) |
| Matières avec normale, rugosité et occlusion | 8 / 8 | 100,0 % | [Test](../tools/relief-smoke.mjs) |
| Armes avec deux mains et mécanisme lié | 9 / 9 | 100,0 % | [Test](../tools/weapon-art-smoke.mjs) |
| Secteurs habillés avec masque d’humidité | 7 / 7 | 100,0 % | [Test](../tools/environment-smoke.mjs) |
| Castes avec simulation de chute | 13 / 13 | 100,0 % | [Test](../tools/motion-smoke.mjs) |

La géométrie se mesure en triangles par individu. Le décompte des pièces précède le regroupement des maillages identiques en un seul appel au GPU. Le moteur partage les maillages entre individus et privilégie ceux qui approchent le viseur. La [vue 3D du Codex](../src/game/showcase.js) présente les mêmes pièces sur un fond neutre.

| Caste | Gros plan | Mi-distance | Pièces soumises |
|---|---:|---:|---:|
| Le Suturé | 55269 | 15531 | 13 |
| Le Porte-Crochet | 47592 | 11996 | 14 |
| Chérubin de Chair | 24547 | 6846 | 6 |
| Le Confesseur | 32457 | 8203 | 9 |
| Ascète Broyeur | 52189 | 13500 | 15 |
| L’Écorché Liturgique | 42850 | 10195 | 14 |
| La Cloche Vivante | 19783 | 5666 | 5 |
| Jumelle du Voile | 50056 | 12907 | 14 |
| Chœur des Plaies | 42524 | 10460 | 15 |
| Gardien du Seuil | 54227 | 12849 | 18 |
| Archidiacre des Nerfs | 55986 | 14420 | 17 |
| Le Contremaître de fonte | 39515 | 13746 | 12 |
| La Pointeuse | 35899 | 11554 | 14 |

Les 13 gros plans réunissent 552894 triangles. Avec les mains, une arme au premier plan emploie de 35214 à 44482 triangles. Les sept décors comportent 9426 pièces fixes supplémentaires. Le test de mouvement vérifie aussi les impacts, le sol en pente et le mode de mouvement réduit. Ces ratios mesurent le contenu implémenté. Le photoréalisme, le confort sur appareil physique et l’équilibre en première partie nécessitent un jugement humain.

## Du premier pointage à l’extraction

| Secteur du Quart | Offices | Pièces | Dernier office du secteur |
|---|---|---|---|
| Chapelle de Chair | Q01 à Q03 | Gant de pointage · Avenant de nuit | En service détaché |
| Atelier du Supplice | Q04 à Q06 | Gabarit de pesée · Bon de rebut | Le chef de ligne |
| Galerie des Crochets | Q07 à Q09 | Sangle à quatre nœuds · Registre des retards | Consigne à vide |
| Cœur du Nexus | Q10 à Q12 | Ruban rabouté · Bordereau de transfert | Fin de validité |

La Rupture sélective, la Dérivation et le Contretemps s’ajoutent aux cinq gestes de la première campagne. Les boss du Quart disposent de trois phases chacun. Le levier et la console prolongent l’ouverture des points faibles. Le joueur peut aussi gagner au tir seul.

Les 15 [gravures SVG originales](../src/game/quarter-art.js) représentent 4 secteurs, 2 boss, 8 archives et l’épilogue **Solde de tout compte**. Le générateur vérifie les titres, le rattachement des offices aux cartes, les entrées de version.json, le caractère distinct des SVG et l’inscription des scripts dans le précache. Chaque caste dispose de pièces de proximité déformées par deux os. La diffusion sous-cutanée est réservée aux tissus de dix castes. Les sept cartes utilisent les ombres projetées du portail et la brume lumineuse, désactivables séparément. Les modèles lointains utilisent la silhouette légère. Les sept secteurs disposent de machines audibles avec le son spatial. Les transmissions restent écrites et consultables en pause.

Le [rapport de QA](QA_REPORT.md) précise les scénarios exécutés. La validation sur téléphone physique, avec une manette réelle, au casque et par des joueurs découvrant la campagne reste ouverte.

## De la version 1.3 à la version 2.0.0

La 1.3 avait déjà les trois modes, 2 décisions et 3 fins. Les deux variantes mixtes partagent une entrée. Le tableau réunit les planches du Codex et les matières des secteurs, des armes et des créatures. Les combats restent en 3D. Les portraits du Codex ne remplacent ni les modèles ni leurs zones de collision.

Les 8 cartes de relief occupent 4332861 octets supplémentaires. Leurs canaux séparent la normale de surface, la rugosité et l’occlusion.

| Supports WebP | Cases ou matières | Octets WebP |
|---|---:|---:|
| [Doctrines et interlocuteurs](../assets/faces.webp) | 6 | 222566 |
| [Castes et polyèdre](../assets/bestiary.webp) | 12 | 308366 |
| [Arsenal initial](../assets/weapons.webp) | 6 | 155400 |
| [Armes de l’atelier](../assets/variants.webp) | 3 | 149738 |
| [Greffes de tentative](../assets/grafts.webp) | 20 | 242892 |
| [Greffes permanentes](../assets/meta.webp) | 6 | 232684 |
| [Pièces à conviction](../assets/evidence.webp) | 6 | 468758 |
| [Paysages de chapitre](../assets/chapters.webp) | 3 | 334502 |
| [Épilogues](../assets/endings.webp) | 3 | 269662 |
| [Acier du Sanctuaire](../assets/iron.webp) | 1 | 505710 |
| [Pierre agrafée de la Nef](../assets/sutures.webp) | 1 | 528332 |
| [Grilles de l’Ossuaire](../assets/grate.webp) | 1 | 498910 |
| [Carcasses des neuf armes](../assets/receiver.webp) | 1 | 424756 |
| [Chairs](../assets/membrane.webp) | 1 | 406492 |
| [Os](../assets/ivory.webp) | 1 | 430772 |
| [Cuir des gants et des sangles](../assets/hide.webp) | 1 | 474588 |
| [Lin des voiles et des manches](../assets/weave.webp) | 1 | 492866 |

**65 cases sur 9 planches et 8 matières 3D** dans 17 fichiers, soit 6146994 octets avant compression HTTP. L’affiche de la 1.3 est conservée à part. Les dossiers masqués se débloquent par les actions du joueur. Les surfaces sont vérifiées dans les tests de rendu et de cache. Le tableau seul ne valide pas leur qualité artistique.

## Progression personnelle

Ouvrir **Codex & greffes**, puis **Accomplissements** pour consulter les 20 accomplissements du socle initial. Les six jauges détaillent séparément le plus haut office atteint, les pièces, les issues, les castes abattues, les doctrines ayant réussi une extraction et le cap des vingt offices terminés en Sans fin.

L’onglet **Quart fantôme** indique séparément le plus haut des 12 offices atteints, les 8 pièces retrouvées et l’état du ruban. Atteindre Q12 ouvre la dernière transmission. Seule l’extraction déverrouille le dénouement.

## Prochaines décisions

1. Sur un téléphone après vingt minutes de combat, relever les changements de niveau de détail, la précision des appuis et les pertes d’entrée pendant une horde.
2. Observer des premières parties en Q02 puis Q08 avec l’audio coupé. Repérer l’indice qui fait reconnaître la bonne conduite et le quatrième temps.
3. Mesurer la marge d’esquive en Q06 et Q12 sur téléphone et avec une manette physique. Comparer les tentatives avec et sans usage des machines.
4. Comparer les huit équipements en Q06 et Q12. Relever les blocages de lame, les entraves utiles et les seconds tirs d’écho réussis par difficulté.

## Reproduire les chiffres

Lancer **npm run progress** après une modification des registres, des images ou des cibles. **npm test** vérifie que ce fichier reste à jour. La couverture fonctionnelle relève des scénarios de **npm run qa:release**. Les limites des parcours assistés sont consignées dans le [rapport QA](QA_REPORT.md).
