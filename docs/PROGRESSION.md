# État de production · Nexus of Torment 1.5.0

[Lire la bible du jeu](BIBLE_DU_JEU.md) · [Voir la QA](QA_REPORT.md) · [Consulter les créations originales](ASSET_PROVENANCE.md)

## Ce que couvre le jeu

**Les voix du Nœud** possède sa campagne entière. **Le quart fantôme** reste une proposition de la section 8 de la bible. Les pourcentages comparent les unités présentes dans les registres du jeu aux cibles des deux campagnes réunies. Ces ratios mesurent le volume de contenu, sans estimer les coûts, le temps restant ni une certification commerciale.

| Famille | Présent / cible initiale | Présent / cible élargie | Couverture élargie | Écart | À produire pour la suite |
|---|---:|---:|---:|---:|---|
| Secteurs | 3 / 3 | 3 / 7 | 42,9 % | 4 | 4 lieux, de la Chapelle au Cœur |
| Offices narratifs | 10 / 10 | 10 / 22 | 45,5 % | 12 | Q01 à Q12 |
| Boss distincts | 2 / 2 | 2 / 4 | 50,0 % | 2 | Contremaître de fonte et Pointeuse |
| Archives physiques | 6 / 6 | 6 / 14 | 42,9 % | 8 | Deux pièces par nouveau secteur |
| Armes | 6 / 6 | 6 / 9 | 66,7 % | 3 | Scie, lance-grenades et Lunette d’écho |
| Objectifs hors boss et sortie | 5 / 5 | 5 / 8 | 62,5 % | 3 | Rupture sélective, Dérivation et Contretemps |

Les 2 boss font partie des 11 castes. Les mêmes offices rejoués en 4 difficultés restent dix offices. Le mode sectoriel et la survie prolongent la boucle sans créer de chapitre narratif.

## Réalisation de la 1.5

Les 11 silhouettes de combat et les 6 armes de vue ont été reconstruites en 3D. Les 3 secteurs disposent chacun d’une architecture et d’une implantation lumineuse propres. Ces refontes conservent les mêmes identifiants de sauvegarde. Le directeur dispose de 9 anomalies en plus de Standard, dont Veille, Répons et Pénitence. La navigation à la manette couvre l’entrée, les menus et le combat. Le contrôle automatisé utilise une manette simulée.

Le détail des essais se trouve dans [le rapport](QA_REPORT.md). La validation sur appareil mobile, avec une manette physique et par des joueurs découvrant la campagne reste ouverte.

## De la version 1.3 à la version 1.5.0

La 1.3 avait déjà les trois modes, 2 décisions et 3 fins. Les deux variantes mixtes partagent une entrée. La 1.4 a ajouté les planches et les matières suivantes. Les combats restent en 3D. Les portraits du Codex ne remplacent ni les modèles ni leurs zones de collision.

| Nouveaux supports | Cases ou matières | Octets WebP |
|---|---:|---:|
| [Doctrines et interlocuteurs](../assets/faces.webp) | 6 | 222566 |
| [Castes et polyèdre](../assets/bestiary.webp) | 12 | 308366 |
| [Arsenal](../assets/weapons.webp) | 6 | 155400 |
| [Greffes de tentative](../assets/grafts.webp) | 20 | 242892 |
| [Greffes permanentes](../assets/meta.webp) | 6 | 232684 |
| [Pièces à conviction](../assets/evidence.webp) | 6 | 468758 |
| [Paysages de chapitre](../assets/chapters.webp) | 3 | 334502 |
| [Épilogues](../assets/endings.webp) | 3 | 269662 |
| [Acier du Sanctuaire](../assets/iron.webp) | 1 | 313232 |
| [Plaques de la Nef](../assets/sutures.webp) | 1 | 343506 |
| [Grilles de l’Ossuaire](../assets/grate.webp) | 1 | 344166 |
| [Carcasses des six armes](../assets/receiver.webp) | 1 | 305862 |

**62 cases sur 8 planches et 4 matières 3D** dans 12 fichiers, soit 3541596 octets ajoutés avant compression HTTP. L’affiche de la 1.3 est conservée à part. Les dossiers masqués se débloquent par les actions du joueur. Les surfaces sont vérifiées dans les tests de rendu et de cache. Le tableau seul ne valide pas leur qualité artistique.

## Progression personnelle

Ouvrir **Codex & greffes**, puis **Accomplissements**. Le pourcentage principal dépend des 20 accomplissements. Les six jauges détaillent séparément le plus haut office atteint, les pièces, les issues, les castes abattues, les doctrines ayant réussi une extraction et le cap des vingt offices terminés en Sans fin. Un portrait de boss visible ne compte pas comme un boss vaincu. La jauge de campagne peut atteindre 10 avant l’extraction. L’épilogue confirme la sortie.

## Prochaines décisions

1. Observer des parties sans assistance au premier boss, puis pendant le transport. Relever les réserves, les achats, les causes de décès et les erreurs de lecture de la borne.
2. Tester Q02 dans la Chapelle. La gaine doit indiquer la fixation active sans texte. Une erreur laisse une deuxième tentative sans munitions obligatoires.
3. Vérifier la lisibilité et la stabilité sur téléphone physique, puis étudier le doublage des trois voix avec sous-titres synchronisés.

## Reproduire les chiffres

Lancer **npm run progress** après une modification des registres, des images ou des cibles. **npm test** vérifie que ce fichier reste à jour. La couverture fonctionnelle relève des scénarios de **npm run qa:release**. Les limites des parcours assistés sont consignées dans le [rapport QA](QA_REPORT.md).
