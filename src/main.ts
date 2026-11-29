import "./style.css";
import { breakdown, shoot, solve, zeroAngle, STANDARD_CONDITIONS, type Conditions } from "./ballistics/solver";
import { MOA_RAD, ms2kmh, radToUnit, unitToRad, type AngleUnit } from "./ballistics/units";
import { Rng } from "./game/rng";
import { conditionsFromReadings, makeScenario, type Difficulty, type Scenario } from "./game/scenario";

interface Shot { dialElev: number; dialWind: number; vert: number; horiz: number; hit: boolean }

const app = document.getElementById("app")!;
let seed = Math.floor(Math.random() * 100000);
let difficulty: Difficulty = 1;
let sc: Scenario;
let shots: Shot[] = [];
let assist = false;
let revealed = false;

const fmt = (v: number, d = 2): string => v.toFixed(d).replace(".", ",");
const signed = (v: number, d = 2): string => (v >= 0 ? "+" : "−") + fmt(Math.abs(v), d);
const unit = (): AngleUnit => sc.loadout.scope.unit;
const toU = (rad: number): number => radToUnit(rad, unit());
const clicks = (rad: number): number => Math.round(toU(rad) / sc.loadout.scope.click);

function dopeCard(): string {
  const { bullet, rifle } = sc.loadout;
  const rows: string[] = [];
  const last = Math.ceil((sc.distM + 100) / 100) * 100;
  for (let d = 100; d <= last; d += 100) {
    const s = solve(bullet, rifle, STANDARD_CONDITIONS, d);
    const w = solve(bullet, rifle, { ...STANDARD_CONDITIONS, windSpeedMs: 10 / 3.6, windFromDeg: 90 }, d);
    rows.push(`<tr><td>${d} m</td><td>${fmt(toU(s.elevRad))}</td><td>${fmt(s.shot.tof, 2)} s</td><td>${fmt(s.shot.impactSpeed, 0)}</td><td>${fmt(toU(w.windRad))}</td></tr>`);
  }
  const u = unit();
  return `<table><tr><th>Distance</th><th>Élév. ${u}</th><th>Temps de vol</th><th>V (m/s)</th><th>Vent 10 km/h à 3 h (${u})</th></tr>${rows.join("")}</table>
  <p class="mut">Table établie en atmosphère standard (15 °C, 1013,25 hPa, air sec), sans vent, tir à plat, zéro à ${rifle.zeroRangeM} m. Elle ne tient compte ni de la dérive gyroscopique ni de Coriolis.</p>`;
}

function sheet(): string {
  const { rifle, bullet, scope } = sc.loadout;
  const q = sc.readings;
  return `
  <section><h2>Fiche arme &amp; munition</h2><dl>
    <dt>Arme</dt><dd>${rifle.name}</dd>
    <dt>Munition</dt><dd>${bullet.name}</dd>
    <dt>Masse / calibre / longueur</dt><dd>${bullet.massGr} gr · ${bullet.calibreIn} in · ${bullet.lengthIn} in</dd>
    <dt>Coef. balistique</dt><dd>${bullet.bc} (${bullet.drag})</dd>
    <dt>Vitesse initiale à 15 °C</dt><dd>${fmt(bullet.mvMs, 0)} m/s</dd>
    <dt>Sensibilité à la température</dt><dd>${fmt(bullet.mvTempCoef, 1)} m/s par °C</dd>
    <dt>Pas de rayure</dt><dd>1 tour / ${rifle.twistIn} in (${rifle.rightHandTwist ? "droite" : "gauche"})</dd>
    <dt>Hauteur de visée / zéro</dt><dd>${fmt(rifle.sightHeightM * 1000, 0)} mm · ${rifle.zeroRangeM} m</dd>
    <dt>Lunette</dt><dd>${scope.unit}, ${fmt(scope.click, 2)} ${scope.unit} par clic</dd></dl></section>
  <section><h2>Instruments</h2><dl>
    <dt>Distance (télémètre)</dt><dd>${q.distM} m</dd>
    <dt>Angle de site (clinomètre)</dt><dd>${signed(q.slopeDeg, 0)}°</dd>
    <dt>Température</dt><dd>${q.tempC} °C</dd>
    <dt>Pression (station)</dt><dd>${fmt(q.pressureHpa, 1)} hPa</dd>
    <dt>Humidité relative</dt><dd>${q.humidityPct} %</dd>
    <dt>Altitude</dt><dd>${q.altitudeM} m</dd>
    <dt>Vent (anémomètre, ±)</dt><dd>${q.windKmh} km/h · vient de ${q.windClock} h</dd>
    <dt>Latitude</dt><dd>${q.latitudeDeg}° N</dd>
    <dt>Cap de tir</dt><dd>${q.azimuthDeg}°</dd>
    <dt>Cible</dt><dd>⌀ ${fmt(sc.targetRadiusM * 200, 0)} cm</dd></dl></section>
  <section><h2>Table balistique</h2>${dopeCard()}</section>
  <section><h2>Manuel</h2>
  <details><summary>Corrections à appliquer à la table</summary><ul>
    <li><b>Densité de l'air</b> : la chute varie à peu près avec ρ / 1,225. Air chaud, altitude et humidité → moins de chute. Une vitesse initiale différente (température de la poudre) joue aussi.</li>
    <li><b>Angle de site</b> : la composante utile de la gravité est multipliée par cos(angle) ; corrigez environ élévation × cos(angle).</li>
    <li><b>Vent</b> : seule la composante perpendiculaire compte, vent × sin(angle depuis 12 h). Heure h → angle = 30° × h. Dérive ≈ composante × (temps de vol − distance / V₀).</li>
    <li><b>Sens</b> : vent qui vient de la droite → balle à gauche → corriger vers la droite.</li>
    <li><b>Coriolis</b> et <b>dérive gyroscopique</b> : petits à moyenne distance, mais pas négligeables au‑delà de ~1000 m.</li>
    <li>Table de décalage vent : dérive pour 10 km/h à 90°, à proportion de la vitesse du vent mesurée.</li></ul></details></section>`;
}

function controls(): string {
  const u = unit();
  return `<section><h2>Lunette — correction à partir du zéro</h2>
    <div class="row"><label>Élévation (${u}) <input id="elev" type="number" step="${sc.loadout.scope.click}" value="0"></label>
    <label>Dérive (${u}, + droite) <input id="wind" type="number" step="${sc.loadout.scope.click}" value="0"></label></div>
    <div class="row"><button class="fire" id="fire">Tirer</button><span id="shotsLeft" class="mut"></span></div></section>
    <section><h2>Résultat</h2><canvas id="cv" width="440" height="440"></canvas><div id="log"></div></section>
    <section id="sol" hidden><h2>Solution</h2><div id="solbody"></div></section>
    <div class="row"><button id="reveal">Révéler la solution</button></div>`;
}

function draw(): void {
  const cv = document.getElementById("cv") as HTMLCanvasElement;
  const g = cv.getContext("2d")!;
  const W = cv.width;
  const ext = Math.max(sc.targetRadiusM * 3, ...shots.map((s) => Math.max(Math.abs(s.vert), Math.abs(s.horiz)) * 1.2));
  const px = (m: number): number => (m / ext) * (W / 2);
  const cs = getComputedStyle(document.documentElement);
  const tok = (n: string): string => cs.getPropertyValue(n).trim();
  g.clearRect(0, 0, W, W);
  g.strokeStyle = tok("--cv-grid");
  g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, W); g.moveTo(0, W / 2); g.lineTo(W, W / 2); g.stroke();
  g.fillStyle = tok("--cv-target"); g.globalAlpha = 0.9;
  g.beginPath(); g.arc(W / 2, W / 2, px(sc.targetRadiusM), 0, 2 * Math.PI); g.fill(); g.globalAlpha = 1;
  g.strokeStyle = tok("--cv-cross"); g.beginPath(); g.moveTo(W / 2 - 12, W / 2); g.lineTo(W / 2 + 12, W / 2); g.moveTo(W / 2, W / 2 - 12); g.lineTo(W / 2, W / 2 + 12); g.stroke();
  shots.forEach((s, i) => {
    const x = W / 2 + px(s.horiz), y = W / 2 - px(s.vert);
    g.fillStyle = s.hit ? tok("--ok") : tok("--bad");
    g.beginPath(); g.arc(x, y, 6, 0, 2 * Math.PI); g.fill();
    g.fillStyle = tok("--fg"); g.fillText(String(i + 1), x + 9, y - 6);
  });
}

function logShots(): void {
  const u = unit();
  document.getElementById("log")!.innerHTML = shots
    .map((s, i) => `<p>Tir ${i + 1} : <b class="${s.hit ? "hit" : "miss"}">${s.hit ? "TOUCHÉ" : "manqué"}</b> — impact ${fmt(Math.abs(radToUnit(s.vert / sc.distM, u)))} ${u} ${s.vert >= 0 ? "haut" : "bas"}, ${fmt(Math.abs(radToUnit(s.horiz / sc.distM, u)))} ${u} ${s.horiz >= 0 ? "droite" : "gauche"}</p>`)
    .join("");
  const left = sc.maxShots - shots.length;
  document.getElementById("shotsLeft")!.textContent = `${left} coup(s) restant(s)`;
  (document.getElementById("fire") as HTMLButtonElement).disabled = left <= 0;
}

function fire(): void {
  const { bullet, rifle, scope } = sc.loadout;
  const snap = (v: number): number => Math.round(v / scope.click) * scope.click;
  const e = unitToRad(snap(Number((document.getElementById("elev") as HTMLInputElement).value) || 0), scope.unit);
  const w = unitToRad(snap(Number((document.getElementById("wind") as HTMLInputElement).value) || 0), scope.unit);
  const r = shoot(bullet, rifle, sc.truth, sc.distM, e, w, zeroAngle(bullet, rifle));
  const rng = new Rng(sc.seed * 31 + shots.length + 1);
  const vert = r.vertM + rng.gauss() * sc.sigmaRad * sc.distM;
  const horiz = r.horizM + rng.gauss() * sc.sigmaRad * sc.distM;
  shots.push({ dialElev: e, dialWind: w, vert, horiz, hit: Math.hypot(vert, horiz) <= sc.targetRadiusM });
  logShots(); draw();
  if (shots.length >= sc.maxShots || shots[shots.length - 1]!.hit) { revealed = true; }
  showSolution();
}

function showSolution(): void {
  const box = document.getElementById("sol") as HTMLElement;
  if (!assist && !revealed) { box.hidden = true; return; }
  box.hidden = false;
  const { bullet, rifle, scope } = sc.loadout;
  const u = scope.unit;
  const real = solve(bullet, rifle, sc.truth, sc.distM);
  const mine = solve(bullet, rifle, conditionsFromReadings(sc), sc.distM);
  const cell = (rad: number): string => `${signed(toU(rad))} ${u} (${clicks(rad) >= 0 ? "+" : "−"}${Math.abs(clicks(rad))} clics)`;
  const steps = breakdown(bullet, rifle, sc.truth as Conditions, sc.distM);
  const rows = steps.map((s, i) => {
    const pe = i ? steps[i - 1]!.elevRad : 0, pw = i ? steps[i - 1]!.windRad : 0;
    return `<tr><td>${s.label}</td><td>${i ? signed(toU(s.elevRad - pe)) : fmt(toU(s.elevRad))}</td><td>${i ? signed(toU(s.windRad - pw)) : fmt(toU(s.windRad))}</td></tr>`;
  }).join("");
  document.getElementById("solbody")!.innerHTML = `
    <dl><dt>Solution avec les mesures réelles</dt><dd>élév. ${cell(real.elevRad)} · dérive ${cell(real.windRad)}</dd>
    <dt>Solution avec vos instruments</dt><dd>élév. ${cell(mine.elevRad)} · dérive ${cell(mine.windRad)}</dd>
    <dt>Vent réel</dt><dd>${fmt(ms2kmh(sc.truth.windSpeedMs), 1)} km/h (mesuré ${sc.readings.windKmh})</dd>
    <dt>Impact</dt><dd>${fmt(real.shot.impactSpeed, 0)} m/s · ${fmt(real.shot.tof, 2)} s · ${fmt(real.shot.impactEnergyJ, 0)} J</dd></dl>
    <h2 style="margin-top:10px">Apport de chaque facteur (${u})</h2>
    <table><tr><th>Étape</th><th>Élév.</th><th>Dérive</th></tr>${rows}</table>
    <p class="mut">Dispersion intrinsèque de l'arme ≈ ${fmt((sc.sigmaRad * 2.5) / MOA_RAD, 1)} MOA de groupe.</p>`;
}

function newScenario(): void {
  sc = makeScenario(seed, difficulty);
  shots = []; revealed = false;
  document.getElementById("left")!.innerHTML = sheet();
  document.getElementById("right")!.innerHTML = controls();
  document.getElementById("fire")!.addEventListener("click", fire);
  document.getElementById("reveal")!.addEventListener("click", () => { revealed = true; showSolution(); });
  (document.getElementById("seed") as HTMLElement).textContent = `#${seed}`;
  logShots(); draw(); showSolution();
}

app.innerHTML = `<header><h1>HITCALC</h1>
  <label>Niveau <select id="diff"><option value="1">1 · À plat, vent de côté</option><option value="2">2 · Atmosphère &amp; vent complet</option><option value="3">3 · Site, Coriolis, longue distance</option></select></label>
  <label><input type="checkbox" id="assist"> Mode assisté (affiche la solution)</label>
  <button id="new">Nouveau scénario</button><span class="mut" id="seed"></span></header>
  <main><div id="left"></div><div id="right"></div></main>`;
document.getElementById("diff")!.addEventListener("change", (e) => { difficulty = Number((e.target as HTMLSelectElement).value) as Difficulty; seed++; newScenario(); });
document.getElementById("assist")!.addEventListener("change", (e) => { assist = (e.target as HTMLInputElement).checked; showSolution(); });
document.getElementById("new")!.addEventListener("click", () => { seed = Math.floor(Math.random() * 100000); newScenario(); });
newScenario();
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", draw);
