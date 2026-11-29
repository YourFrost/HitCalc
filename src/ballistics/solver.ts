import { airDensity, speedOfSound, STANDARD_ATMOSPHERE, type Atmosphere } from "./atmosphere";
import { cd, type DragModel } from "./drag";
import { G0, GRAIN_KG, INCH_M, FPS_MS, LB_PER_IN2, OMEGA_EARTH, deg2rad } from "./units";

export interface Bullet {
  name: string;
  massGr: number;
  calibreIn: number;
  lengthIn: number;
  /** Coefficient balistique en lb/in², relatif au modèle `drag`. */
  bc: number;
  drag: DragModel;
  /** Vitesse initiale à 15 °C, m/s. */
  mvMs: number;
  /** Sensibilité de la vitesse initiale à la température de la poudre, m/s par °C. */
  mvTempCoef: number;
}

export interface Rifle {
  name: string;
  /** Pas de rayure en pouces par tour. */
  twistIn: number;
  rightHandTwist: boolean;
  /** Hauteur de l'axe optique au-dessus de l'axe du canon, m. */
  sightHeightM: number;
  zeroRangeM: number;
}

export interface Conditions {
  atmosphere: Atmosphere;
  /** Vitesse du vent, m/s. */
  windSpeedMs: number;
  /** Direction d'où vient le vent, degrés depuis l'axe de tir (0 = de face, 90 = de la droite). */
  windFromDeg: number;
  /** Angle de site (+ = cible plus haute), degrés. */
  slopeDeg: number;
  latitudeDeg: number;
  /** Cap de tir, degrés depuis le nord géographique, sens horaire. */
  azimuthDeg: number;
  coriolis: boolean;
  spinDrift: boolean;
}

export interface TrajPoint {
  t: number;
  x: number;
  y: number;
  z: number;
  speed: number;
}

export const STANDARD_CONDITIONS: Conditions = {
  atmosphere: STANDARD_ATMOSPHERE,
  windSpeedMs: 0,
  windFromDeg: 0,
  slopeDeg: 0,
  latitudeDeg: 45,
  azimuthDeg: 0,
  coriolis: false,
  spinDrift: false,
};

const DT = 0.001;

export function muzzleVelocity(b: Bullet, tempC: number): number {
  return b.mvMs + b.mvTempCoef * (tempC - 15);
}

type Vec6 = [number, number, number, number, number, number];

interface Ctx {
  k: number; // π ρ / (8 · 703,07 · BC)
  sound: number;
  drag: DragModel;
  wind: [number, number, number];
  omega: [number, number, number];
}

function makeCtx(b: Bullet, c: Conditions): Ctx {
  const rho = airDensity(c.atmosphere);
  const th = deg2rad(c.windFromDeg);
  const w = c.windSpeedMs;
  // Repère : x = vers la cible, y = haut, z = droite. Le vent « vient de » th.
  const wind: [number, number, number] = [-w * Math.cos(th), 0, -w * Math.sin(th)];
  const phi = deg2rad(c.latitudeDeg);
  const az = deg2rad(c.azimuthDeg);
  const omega: [number, number, number] = c.coriolis
    ? [OMEGA_EARTH * Math.cos(phi) * Math.cos(az), OMEGA_EARTH * Math.sin(phi), -OMEGA_EARTH * Math.cos(phi) * Math.sin(az)]
    : [0, 0, 0];
  return {
    k: (Math.PI * rho) / (8 * LB_PER_IN2 * b.bc),
    sound: speedOfSound(c.atmosphere.tempC),
    drag: b.drag,
    wind,
    omega,
  };
}

function deriv(s: Vec6, ctx: Ctx): Vec6 {
  const [, , , vx, vy, vz] = s;
  const rx = vx - ctx.wind[0];
  const ry = vy - ctx.wind[1];
  const rz = vz - ctx.wind[2];
  const vr = Math.sqrt(rx * rx + ry * ry + rz * rz);
  const f = ctx.k * cd(ctx.drag, vr / ctx.sound) * vr;
  const [ox, oy, oz] = ctx.omega;
  // a_coriolis = -2 Ω × v
  const ax = -f * rx - 2 * (oy * vz - oz * vy);
  const ay = -f * ry - G0 - 2 * (oz * vx - ox * vz);
  const az = -f * rz - 2 * (ox * vy - oy * vx);
  return [vx, vy, vz, ax, ay, az];
}

function rk4(s: Vec6, ctx: Ctx, h: number): Vec6 {
  const add = (a: Vec6, d: Vec6, m: number): Vec6 => a.map((v, i) => v + d[i]! * m) as Vec6;
  const k1 = deriv(s, ctx);
  const k2 = deriv(add(s, k1, h / 2), ctx);
  const k3 = deriv(add(s, k2, h / 2), ctx);
  const k4 = deriv(add(s, k3, h), ctx);
  return s.map((v, i) => v + (h / 6) * (k1[i]! + 2 * k2[i]! + 2 * k3[i]! + k4[i]!)) as Vec6;
}

/**
 * Trajectoire point-masse 3D (RK4, pas de 1 ms) depuis la bouche du canon.
 * `elevRad` : angle de l'axe du canon au-dessus de l'horizontale.
 * `azimRad` : écart latéral de l'axe du canon (+ = droite).
 */
export function fly(b: Bullet, c: Conditions, elevRad: number, azimRad: number, maxX: number): TrajPoint[] {
  const ctx = makeCtx(b, c);
  const v0 = muzzleVelocity(b, c.atmosphere.tempC);
  let s: Vec6 = [
    0, 0, 0,
    v0 * Math.cos(elevRad) * Math.cos(azimRad),
    v0 * Math.sin(elevRad),
    v0 * Math.cos(elevRad) * Math.sin(azimRad),
  ];
  const pts: TrajPoint[] = [{ t: 0, x: 0, y: 0, z: 0, speed: v0 }];
  let t = 0;
  while (s[0] < maxX && t < 20) {
    s = rk4(s, ctx, DT);
    t += DT;
    pts.push({ t, x: s[0], y: s[1], z: s[2], speed: Math.hypot(s[3], s[4], s[5]) });
  }
  return pts;
}

export interface Sample {
  t: number;
  y: number;
  z: number;
  speed: number;
}

export function sampleAtX(pts: TrajPoint[], x: number): Sample {
  let i = 1;
  while (i < pts.length - 1 && pts[i]!.x < x) i++;
  const a = pts[i - 1]!;
  const bP = pts[i]!;
  const u = bP.x === a.x ? 0 : (x - a.x) / (bP.x - a.x);
  const lerp = (p: number, q: number): number => p + (q - p) * u;
  return { t: lerp(a.t, bP.t), y: lerp(a.y, bP.y), z: lerp(a.z, bP.z), speed: lerp(a.speed, bP.speed) };
}

/** Facteur de stabilité gyroscopique de Miller, corrigé vitesse et atmosphère. */
export function stabilityFactor(b: Bullet, r: Rifle, atm: Atmosphere): number {
  const d = b.calibreIn;
  const t = r.twistIn / d;
  const l = b.lengthIn / d;
  const sg = (30 * b.massGr) / (t * t * Math.pow(d, 3) * l * (1 + l * l));
  const vFps = muzzleVelocity(b, atm.tempC) / FPS_MS;
  const tempF = atm.tempC * 1.8 + 32;
  const pInHg = atm.pressureHpa / 33.8639;
  return sg * Math.cbrt(vFps / 2800) * ((tempF + 460) / 519) * (29.92 / pInHg);
}

/** Dérive gyroscopique (m, + = droite) selon la formule empirique de Litz. */
export function spinDriftM(b: Bullet, r: Rifle, atm: Atmosphere, tof: number): number {
  const sg = stabilityFactor(b, r, atm);
  const inches = 1.25 * (sg + 1.2) * Math.pow(tof, 1.83);
  return (r.rightHandTwist ? 1 : -1) * inches * INCH_M;
}

/** Angle de relèvement du canon (rad) qui amène la balle sur la ligne de visée à la distance de zéro, en atmosphère standard. */
export function zeroAngle(b: Bullet, r: Rifle): number {
  const c = STANDARD_CONDITIONS;
  const f = (el: number): number => {
    const pts = fly(b, c, el, 0, r.zeroRangeM);
    return sampleAtX(pts, r.zeroRangeM).y - r.sightHeightM;
  };
  let lo = -0.01;
  let hi = 0.05;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export interface ShotResult {
  /** Écart vertical par rapport au point visé, perpendiculaire à la ligne de visée, m (+ = haut). */
  vertM: number;
  /** Écart horizontal, m (+ = droite). */
  horizM: number;
  tof: number;
  impactSpeed: number;
  impactEnergyJ: number;
}

/**
 * Tir sur une cible à `distM` (distance mesurée sur la ligne de visée).
 * `dialElev` / `dialWind` : correction ajoutée à la lunette par rapport au zéro (rad ; + = haut / droite).
 */
export function shoot(b: Bullet, r: Rifle, c: Conditions, distM: number, dialElev: number, dialWind: number, zero: number = zeroAngle(b, r)): ShotResult {
  const beta = deg2rad(c.slopeDeg);
  const xT = distM * Math.cos(beta);
  const yT = r.sightHeightM + distM * Math.sin(beta);
  const pts = fly(b, c, beta + zero + dialElev, dialWind, xT);
  const s = sampleAtX(pts, xT);
  const spin = c.spinDrift ? spinDriftM(b, r, c.atmosphere, s.t) : 0;
  const mass = b.massGr * GRAIN_KG;
  return {
    vertM: (s.y - yT) * Math.cos(beta),
    horizM: s.z + spin,
    tof: s.t,
    impactSpeed: s.speed,
    impactEnergyJ: 0.5 * mass * s.speed * s.speed,
  };
}

export interface Solution {
  elevRad: number;
  windRad: number;
  shot: ShotResult;
}

/** Correction de lunette qui amène le point d'impact au point visé. */
export function solve(b: Bullet, r: Rifle, c: Conditions, distM: number): Solution {
  const zero = zeroAngle(b, r);
  let el = 0;
  let wd = 0;
  let res = shoot(b, r, c, distM, el, wd, zero);
  for (let i = 0; i < 12; i++) {
    if (Math.abs(res.vertM) < 1e-5 && Math.abs(res.horizM) < 1e-5) break;
    el -= res.vertM / distM;
    wd -= res.horizM / distM;
    res = shoot(b, r, c, distM, el, wd, zero);
  }
  return { elevRad: el, windRad: wd, shot: res };
}

export interface BreakdownStep {
  label: string;
  /** Correction cumulée à cette étape (rad). */
  elevRad: number;
  windRad: number;
}

/** Décompose la solution : contribution de chaque facteur, ajouté l'un après l'autre. */
export function breakdown(b: Bullet, r: Rifle, c: Conditions, distM: number): BreakdownStep[] {
  const stage = (label: string, cc: Conditions): BreakdownStep => {
    const s = solve(b, r, cc, distM);
    return { label, elevRad: s.elevRad, windRad: s.windRad };
  };
  const s0 = { ...STANDARD_CONDITIONS };
  const s1: Conditions = { ...s0, atmosphere: c.atmosphere };
  const s2: Conditions = { ...s1, slopeDeg: c.slopeDeg };
  const s3: Conditions = { ...s2, windSpeedMs: c.windSpeedMs, windFromDeg: c.windFromDeg };
  const s4: Conditions = { ...s3, latitudeDeg: c.latitudeDeg, azimuthDeg: c.azimuthDeg, coriolis: c.coriolis };
  const s5: Conditions = { ...s4, spinDrift: c.spinDrift };
  return [
    stage("Conditions standard (table)", s0),
    stage("+ Atmosphère (température, pression, humidité)", s1),
    stage("+ Angle de site", s2),
    stage("+ Vent", s3),
    stage("+ Coriolis", s4),
    stage("+ Dérive gyroscopique", s5),
  ];
}
