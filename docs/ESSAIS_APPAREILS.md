# Essais du Quart fantôme sur appareils

Ouvrir le jeu avec **?playtest=1** après l’adresse, puis jouer. La pause, la défaite et la victoire proposent un fichier **nexus-essai-local.json**. Exporter le relevé avant de recharger ou fermer l’onglet. Il reste local. La case de déclaration manuelle est facultative et décochée par défaut. Un essai automatisé la laisse vide.

Les relevés portent sur les intervalles entre deux images demandées par le navigateur pendant le jeu visible. La médiane donne le rythme habituel. Le p95 indique le délai que dépassent les 5 % d’intervalles les plus longs. À 60 images/s, le budget est d’environ 16,7 ms. Noter à part la résolution, le réglage de rendu et les conditions thermiques. Un export donne des chiffres de cadence et de commandes, sans établir l’identité du joueur ni la nature physique du contrôleur.

## Parcours d’observation

| Support | Gestes à observer | Signes de défaut |
| --- | --- | --- |
| PC avec souris et clavier | Démarrer à froid, changer une touche, lire la gaine en Q02, la frapper sans munitions, mourir, relancer et couper le convoyeur en Q04. | Perte de verrouillage, cible cachée, achat involontaire ou nouvelle carrière écrasée. |
| Téléphone | Installer en ligne, fermer, rouvrir en mode avion, reprendre Q07. Passer du portrait au paysage, tenir la commande aux deux pointeuses sans son, puis suspendre et reprendre. | Cible sous une encoche, appui relâché après rotation, barre de boss sous une commande, forte chauffe ou perte de la reprise. |
| Manette physique | Naviguer depuis le menu, viser et tirer simultanément, débrancher pendant un tir, reconnecter, finir Q06 et Q12 sans souris, consulter les pièces dans le Codex. | Tir bloqué, dérive au repos, reprise sans action explicite ou bouton inaccessible. |

## Deuxième passage

Répéter avec mouvement réduit, contraste renforcé et rayons désactivés. Vérifier si un joueur qui découvre les lieux identifie le chemin sûr pendant chaque phase des deux boss. Comparer les relevés après dix minutes puis après une session longue. Le carnet conserve les 512 dernières transitions de la session et compte les transitions écartées. Il exclut menus et pauses.

Les résultats automatisés et les limites matérielles de la version sont décrits dans [le rapport](QA_REPORT.md).
