# Roadmap et extensions possibles

## État livré

### 1.0.0 — Fondation

- moteur WebGL 2 autonome ;
- premier secteur de confinement ;
- trois doctrines ;
- quatre armes ;
- Gardien du Seuil ;
- vagues, modificateurs, greffes et métaprogression.

### 1.1.0 — Liturgie nerveuse

- Vesper ;
- Sanctificateur ;
- coup de crosse ;
- L’Écorché Liturgique ;
- Archidiacre des Nerfs ;
- alternance des boss ;
- deux nouvelles armureries ;
- suite de tests fonctionnels et HTTP.

### 1.2.0 — Campagne professionnelle

- campagne de dix vagues et survie sans fin ;
- objectifs purge, maintien et chasse ;
- Sanctuaire de Fer, Nef des Sutures et Ossuaire des Crochets ;
- checkpoint, reprise, mort, extraction, victoire et continuation infinie ;
- contrôles tactiles desktop/mobile et reprise du pointeur ;
- échelle HUD, secousses, mouvement réduit, contrastes et sous-titres ;
- PWA installable, cache et redémarrage hors ligne ;
- build statique, CI et QA Chrome automatisée.

### 1.2.1 — Commandes et continuité

- vingt actions clavier/souris personnalisables et tactile indépendant ;
- entrées nettoyées au changement de focus, maintien multitouch ;
- détection des sauvegardes périmées, export brut des formats futurs et rechargement confirmé ;
- état d’installation/hors-ligne observable, réparation du cache protégée par SRI ;
- charges respectant les couverts, slam proportionnel, stations sans achat inutile et orientation de reprise préservée.

### 1.3.0 — Les voix du Nœud

- histoire originale traversant les trois secteurs existants ;
- deux décisions, trois épilogues et six archives physiques ;
- relais séquentiels et transport avec contrepartie de mobilité ;
- vingt accomplissements, journal en pause et reprise des décisions ;
- migration v3, contrats narratifs/progression et parcours Chrome étendus.

### 1.5.0 — Les veilleurs de fer

Cette édition retravaille les trois arènes, les onze silhouettes ennemies et les six armes de la première campagne. Les tirs, les zones de collision et les choix de campagne restent gérés par la simulation.

- Le dossier d’entrée montre le secteur choisi, ses lignes de fuite et vos découvertes. En mode Histoire, le point de départ est le Sanctuaire.
- Une jauge segmentée suit le chargeur et la recharge. La visée horizontale à la souris et au doigt suit désormais le mouvement vers la droite.
- Les anomalies Veille, Répons et Pénitence changent la façon de faire face à la horde, d’esquiver les salves et de choisir le coup fatal.
- Les manettes standard sont prises en charge pour le combat, la navigation et la reprise. La déconnexion de la manette active suspend le combat.

### 1.4.0 — Les dossiers du Nœud

- Six jauges de carrière et progression par accomplissement.
- Huit planches originales et quatre textures de combat disponibles hors ligne.
- Regroupement des éléments fixes de chaque arène par matériau.
- [Bible du jeu](BIBLE_DU_JEU.md) et [état de production reproductible](PROGRESSION.md).

La section 8 de la bible développe les axes suivants en une proposition de douze offices, **Le quart fantôme**. Son premier essai recommandé est Q02, pour évaluer la lecture des gaines en combat.

Les axes ci-dessous restent des extensions possibles, pas du contenu annoncé comme livré.

## Axe 1 — Secteurs supplémentaires

- **Chapelle de Chair** : nef étroite, autels destructibles et voies latérales.
- **Atelier du Supplice** : convoyeurs, presses et machines réactivables.
- **Galerie des Crochets** : verticalité, plateformes et zones de suspension.
- **Cœur du Nexus** : géométrie instable et boss final inédit.

Chaque futur secteur devra conserver les contrats de stations, points d’apparition, positions sûres et ancrages d’objectif déjà utilisés par les trois secteurs 1.2.

## Axe 2 — Variantes d’objectifs

- protéger un générateur ;
- autres variantes de relais et de transport (premières versions livrées en 1.3) ;
- extraction après un temps limité ;
- vagues sans boutique ou avec arsenal imposé.

## Axe 3 — Arsenal

Les deux anciennes pistes « lance-chaînes » et « projecteur exorciste » sont désormais livrées. Les extensions restantes pourraient être :

- scie sanctifiée de mêlée ;
- lance-grenades de confinement ;
- fusil de précision occulte ;
- variantes de munitions ;
- maîtrises propres à chaque arme ;
- rechargements alternatifs ou surchauffe.

## Axe 4 — Accessibilité et contrôles

- essais de manettes physiques sur plusieurs navigateurs et écrans de jeu
- personnalisation des commandes manette et des gestes ;
- navigation dans les dialogues système selon les limites du navigateur
- presets daltonisme supplémentaires ;
- sous-titrage directionnel des signaux audio ;
- personnalisation de la taille et de la disposition des contrôles tactiles.

## Axe 5 — Coopération

- autorité serveur sur vagues et dégâts ;
- deux à quatre opérateurs ;
- réanimation et états à terre ;
- scaling par nombre de joueurs ;
- ping contextuel ;
- Essence individuelle ou partagée ;
- synergies de doctrines.

Le réseau demanderait une refonte de la simulation et n’est pas inclus dans le cœur WebGL actuel.

## Axe 6 — Contenu long terme

- défis hors ligne déterministes ;
- contrats de doctrine ;
- mutations hebdomadaires générées par seed ;
- archives et chapitres de journal supplémentaires ;
- statistiques d’armes ;
- cosmétiques procéduraux sans microtransaction.

## Axe 7 — Durcissement Web

- budgets de frame par classe d’appareil ;
- adaptation dynamique de la résolution ;
- tests hors ligne multi-navigateurs ;
- import/export local chiffré des sauvegardes ;
- reprise après mise à jour du service worker ;
- télémétrie locale optionnelle et exportable, sans backend obligatoire.
