# HitCalc

Simulateur de tir de précision à longue distance : le joueur lit ses instruments (télémètre, anémomètre, météo, clinomètre), consulte la fiche de l'arme et une table balistique standard, calcule ses corrections, les dialle sur la lunette puis tire.

## Lancer
```
npm install
npm run dev     # jeu
npm test        # moteur balistique
```

## Moteur (`src/ballistics`)
Point‑masse 3D intégré en RK4 (pas de 1 ms) : traînée G1/G7 via coefficient balistique, densité d'air humide, vent 3D, effet de la température sur la vitesse initiale, angle de site, Coriolis, dérive gyroscopique (Litz).

## Limites connues
- Les tables Cd G1/G7 et les données munitions sont saisies de mémoire : à recouper avec une source de référence.
- Vent uniforme et constant sur toute la trajectoire ; pas de saut aérodynamique.
