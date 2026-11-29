import { workedExample } from "./example";

const f = (v: number, d = 2): string => v.toFixed(d).replace(".", ",");

export function manualHtml(): string {
  const e = workedExample();
  return `
<article class="manual">
<h1>Manuel du tireur</h1>
<p class="lead">Tirer loin, c'est deviner où ira la balle, puis déplacer la ligne de visée de la lunette pour compenser. Ce manuel explique ce que représente chaque valeur, comment calculer la correction et dans quel ordre procéder.</p>

<h2>1. L'idée en trente secondes</h2>
<ul>
<li>La <b>gravité</b> fait tomber la balle pendant son vol. Plus la cible est loin, plus le vol est long, donc plus la chute est grande. On compense en <b>relevant</b> la visée (correction d'élévation).</li>
<li>L'<b>air</b> freine la balle. Dans un air froid ou à basse altitude (dense), elle ralentit davantage et tombe plus. Dans un air chaud ou en altitude (peu dense), elle tombe moins.</li>
<li>Le <b>vent</b> pousse la balle de côté. On compense en décalant la visée (correction de dérive) du côté d'où vient le vent.</li>
<li>Des effets plus petits s'ajoutent à longue distance : angle de site, rotation de la Terre, rotation de la balle.</li>
</ul>
<p>Le jeu vous donne une <b>table balistique</b> pour des conditions « de référence ». Votre travail consiste à corriger cette table avec les conditions mesurées sur place.</p>

<h2>2. Les unités</h2>
<table>
<tr><th>Unité</th><th>Sens</th><th>À retenir</th></tr>
<tr><td>MOA (minute d'angle)</td><td>1/60 de degré</td><td>1 MOA ≈ 2,9 cm à 100 m, ≈ 29 cm à 1000 m</td></tr>
<tr><td>MRAD (milliradian)</td><td>1/1000 de radian</td><td>1 MRAD = 10 cm à 100 m = 1 m à 1000 m</td></tr>
<tr><td>Clic</td><td>Un cran de la molette</td><td>Typiquement 0,25 MOA ou 0,1 MRAD. Le jeu arrondit au clic le plus proche.</td></tr>
</table>
<p>Passer de l'un à l'autre : <code>1 MRAD ≈ 3,44 MOA</code>.<br>
Transformer un écart en correction : <code>correction (MRAD) = écart (m) × 1000 ÷ distance (m)</code>. Exemple : un impact 0,30 m trop bas à 600 m demande 0,30 × 1000 ÷ 600 = 0,5 MRAD vers le haut.</p>
<p><b>Signes dans le jeu</b> : élévation positive = vers le haut. Dérive positive = vers la droite, négative = vers la gauche.</p>

<h2>3. Les valeurs à l'écran : à quoi servent-elles ?</h2>
<h3>Arme et munition</h3>
<table>
<tr><th>Valeur</th><th>Ce qu'elle change</th></tr>
<tr><td>Vitesse initiale</td><td>Plus la balle part vite, moins elle tombe et moins le vent la dévie. Elle dépend de la température de la poudre : la fiche donne la vitesse à 15 °C et sa variation par °C.</td></tr>
<tr><td>Coefficient balistique (BC)</td><td>Mesure l'aptitude de la balle à fendre l'air. Un BC élevé conserve mieux la vitesse. G1 et G7 sont deux formes de référence ; la table du jeu en tient déjà compte.</td></tr>
<tr><td>Masse, calibre, longueur</td><td>Servent surtout à la stabilité de la balle et à sa dérive gyroscopique. Vous n'avez pas à les utiliser pour la table.</td></tr>
<tr><td>Pas de rayure</td><td>Sens de rotation de la balle. Rayures à droite : la balle dérive lentement vers la droite.</td></tr>
<tr><td>Hauteur de visée et distance de zéro</td><td>La lunette est au‑dessus du canon, donc la ligne de visée et la trajectoire se croisent. Le « zéro » est la distance où le tir touche le point visé avec la lunette non corrigée. La table en tient compte.</td></tr>
<tr><td>Lunette (MOA ou MRAD, valeur d'un clic)</td><td>Fixe l'unité de vos corrections et leur précision.</td></tr>
</table>
<h3>Instruments</h3>
<table>
<tr><th>Valeur</th><th>Ce qu'elle change</th><th>Poids</th></tr>
<tr><td>Distance (télémètre)</td><td>Premier facteur : la chute croît plus vite que la distance. Une erreur de 25 m compte.</td><td>Très fort</td></tr>
<tr><td>Vent (vitesse et heure)</td><td>Dérive latérale. C'est la plus grande source d'erreur en pratique. L'heure donne la direction : 12 h = de face, 3 h = de la droite, 6 h = de dos, 9 h = de la gauche.</td><td>Très fort</td></tr>
<tr><td>Température</td><td>Air chaud = moins dense = moins de chute. Elle change aussi la vitesse initiale.</td><td>Moyen</td></tr>
<tr><td>Pression (station)</td><td>Pression forte = air dense = plus de chute. C'est la pression mesurée sur place, déjà liée à l'altitude.</td><td>Moyen</td></tr>
<tr><td>Altitude</td><td>Donnée d'information : son effet est déjà inclus dans la pression. Ne la comptez pas une seconde fois.</td><td>Aucun si la pression est lue</td></tr>
<tr><td>Humidité</td><td>L'air humide est un peu moins dense. Effet faible, à ignorer au début.</td><td>Faible</td></tr>
<tr><td>Angle de site (clinomètre)</td><td>Tir en montée ou en descente : la gravité agit moins sur la trajectoire, donc il faut moins d'élévation, dans les deux cas.</td><td>Moyen à fort</td></tr>
<tr><td>Latitude et cap de tir</td><td>Servent uniquement à l'effet Coriolis (rotation de la Terre). Négligeable avant environ 1000 m.</td><td>Faible</td></tr>
<tr><td>Taille de la cible</td><td>Dit la marge d'erreur permise. Une cible de 30 cm à 1000 m fait environ 1 MOA.</td><td>Informatif</td></tr>
</table>

<h2>4. Méthode pas à pas</h2>
<ol>
<li><b>Relevez les données.</b> Distance, angle de site, température, pression, vent (vitesse en km/h et heure).</li>
<li><b>Lisez la table</b> à votre distance. Si elle tombe entre deux lignes, interpolez. Notez l'élévation (colonne Élév.), le temps de vol et la vitesse.</li>
<li><b>Corrigez la densité de l'air</b> : calculez le rapport <code>ρ/1,225</code>, puis multipliez l'élévation par ce rapport élevé à une puissance <code>n</code>.</li>
<li><b>Corrigez l'angle de site</b> : multipliez l'élévation par cos(angle).</li>
<li><b>Calculez le vent</b> : composante utile, retard, dérive, puis conversion en angle.</li>
<li><b>Ajoutez les petits effets</b> si la distance dépasse 800 m : dérive gyroscopique et Coriolis.</li>
<li><b>Arrondissez au clic</b>, saisissez élévation et dérive, tirez.</li>
<li><b>Lisez l'impact</b> et corrigez le coup suivant : voir le chapitre 7.</li>
</ol>

<h2>5. Les formules</h2>
<h3>Densité de l'air (étape 3)</h3>
<p><code>ρ/1,225 = (P ÷ 1013,25) × (288,15 ÷ (T + 273,15))</code> avec P en hPa et T en °C.<br>
<code>élévation corrigée = élévation table × (ρ/1,225)<sup>n</sup></code></p>
<p>Le moteur du jeu montre que la bonne puissance <code>n</code> dépend de la distance : environ <b>0,6 à 500 m</b>, <b>0,7 à 800 m</b>, <b>0,9 à 1100 m</b> (interpolez entre ces points). C'est une règle approchée : elle mène à quelques pour cent de la correction exacte.</p>
<h3>Angle de site (étape 4)</h3>
<p><code>élévation corrigée × cos(angle)</code>. Le signe de l'angle n'a pas d'importance : en montée comme en descente, on corrige moins.<br>
Ne lisez pas la table à la distance « horizontale » : cette astuce courante est moins fiable que le cosinus.</p>
<h3>Vent (étape 5)</h3>
<ol>
<li>Angle du vent = 30° × heure. Composante latérale : <code>vitesse × sin(angle)</code>. À 3 h ou 9 h, tout compte. À 12 h ou 6 h, rien. À 1, 5, 7 et 11 h, la moitié ; à 2, 4, 8 et 10 h, 87 %.</li>
<li>Vitesse en m/s = km/h ÷ 3,6.</li>
<li><b>Retard</b> = (temps de vol de la table − distance ÷ vitesse initiale de la fiche) × ρ/1,225. Le retard est le temps que la balle a perdu à cause de la traînée. Seul ce retard laisse le vent agir.</li>
<li><code>dérive (m) = composante (m/s) × retard (s)</code>. Puis <code>correction (MRAD) = dérive (m) × 1000 ÷ distance (m)</code>.</li>
<li><b>Sens</b> : le vent qui vient de la droite pousse la balle à gauche, donc on corrige vers la droite (dérive positive). Le vent qui vient de la gauche demande une correction négative.</li>
</ol>
<h3>Petits effets (étape 6)</h3>
<ul>
<li><b>Dérive gyroscopique</b> : environ <code>10 cm × (temps de vol)<sup>1,83</sup></code> vers la droite pour une rayure à droite. Elle <i>s'ajoute</i> à la dérive de la balle, donc on la corrige vers la gauche (on la retranche d'une correction vers la droite).</li>
<li><b>Coriolis</b> : environ <code>0,000073 × sin(latitude) × distance × temps de vol</code> (mètres), vers la droite dans l'hémisphère nord, quel que soit le cap. Un effet vertical existe aussi (plus petit) : ignorez‑le au début.</li>
</ul>

<h2>6. Exemple chiffré</h2>
<p>Arme : .308 Win, balle 175 gr. Cible à <b>${e.distM} m</b>, <b>${e.tempC} °C</b>, <b>${e.pressureHpa} hPa</b>, pente de <b>+${e.slopeDeg}°</b>, vent de <b>${e.windKmh} km/h</b> venant de <b>${e.windClock} h</b>. Unité : MOA.</p>
<table>
<tr><th>Étape</th><th>Calcul</th><th>Résultat</th></tr>
<tr><td>Table à ${e.distM} m</td><td>lecture</td><td>${f(e.tableElev)} MOA · vol ${f(e.tableTof, 3)} s</td></tr>
<tr><td>Densité</td><td>(${e.pressureHpa} ÷ 1013,25) × (288,15 ÷ ${e.tempC + 273.15}) = ${f(e.rhoRatio, 3)}</td><td>ρ/1,225 = ${f(e.rhoRatio, 3)}</td></tr>
<tr><td>Élévation, air</td><td>${f(e.tableElev)} × ${f(e.rhoRatio, 3)}<sup>${f(e.n)}</sup></td><td>${f(e.afterAir)} MOA</td></tr>
<tr><td>Élévation, pente</td><td>${f(e.afterAir)} × cos(${e.slopeDeg}°)</td><td><b>${f(e.afterSlope)} MOA</b></td></tr>
<tr><td>Vent latéral</td><td>${e.windKmh} ÷ 3,6 × sin(${e.windClock * 30}°)</td><td>${f(e.windComp)} m/s</td></tr>
<tr><td>Retard</td><td>(${f(e.tableTof, 3)} − ${e.distM} ÷ ${f(e.v0, 0)}) × ${f(e.rhoRatio, 3)}</td><td>${f(e.lag, 3)} s</td></tr>
<tr><td>Dérive du vent</td><td>${f(e.windComp)} × ${f(e.lag, 3)} = ${f(e.driftM, 2)} m, soit ${f(e.driftM, 2)} ÷ ${e.distM} en angle</td><td>${f(e.windMoa)} MOA à droite</td></tr>
<tr><td>Dérive gyro</td><td>10 cm × ${f(e.tableTof, 3)}<sup>1,83</sup></td><td>−${f(e.spinMoa)} MOA</td></tr>
<tr><td>Dérive finale</td><td>${f(e.windMoa)} − ${f(e.spinMoa)}</td><td><b>${f(e.handWind)} MOA à droite</b></td></tr>
</table>
<p>Solution exacte du moteur pour le même tir : élévation <b>${f(e.exactElev)} MOA</b>, dérive <b>${f(e.exactWind)} MOA</b>. L'écart vient des règles simplifiées : il représente environ un clic de 0,25 MOA, acceptable sur une cible de 1,5 à 2 MOA.</p>

<h2>7. Après le tir : lire et corriger</h2>
<ul>
<li>Le jeu indique l'écart de l'impact en MOA ou MRAD (« 0,6 MOA bas, 0,3 MOA gauche »).</li>
<li>Corrigez le coup suivant de cette valeur, dans le sens inverse de l'erreur : impact trop bas, ajoutez de l'élévation ; trop à gauche, ajoutez de la dérive vers la droite.</li>
<li>Gardez en tête la <b>dispersion</b> : même parfaite, l'arme n'a pas un groupe nul (environ 0,6 MOA de groupe ici). Un écart de 0,3 MOA sur un seul tir ne prouve pas que votre calcul est faux. Ne sur‑corrigez pas.</li>
<li>Le vent mesuré a une marge d'erreur (5 à 15 % selon le niveau). Si l'impact est systématiquement décalé de côté, c'est souvent lui.</li>
</ul>

<h2>8. Erreurs fréquentes</h2>
<ul>
<li>Corriger l'altitude <i>et</i> la pression : la pression contient déjà l'altitude.</li>
<li>Confondre km/h et m/s dans le calcul du vent.</li>
<li>Se tromper de sens pour le vent : il vient <i>d'un côté</i>, la balle va de l'autre, vous corrigez vers le côté d'où il vient.</li>
<li>Oublier que l'angle de site réduit l'élévation à la montée comme à la descente.</li>
<li>Mélanger MOA et MRAD entre la table et la lunette. Ils sont dans l'unité de la lunette de l'arme choisie.</li>
<li>Arrondir trop tôt. Gardez les décimales jusqu'à la conversion en clics.</li>
</ul>

<h2>9. Ordres de grandeur</h2>
<p>Pour savoir où concentrer vos efforts : à 500 m, le vent et la distance dominent ; l'air et la pente suivent. À 1000 m, tout compte et les petits effets (rotation de la balle, Coriolis) atteignent plusieurs dixièmes de MOA. En cas de doute, commencez par le vent et l'air.</p>

<h2>10. Limites du jeu</h2>
<ul>
<li>Le vent est le même sur toute la trajectoire : en réalité il varie avec la distance.</li>
<li>Les données des armes et munitions sont approximatives.</li>
<li>Les règles du manuel sont des approximations calibrées sur le moteur du jeu, pas des lois exactes.</li>
</ul>
</article>`;
}
