import { solve, STANDARD_CONDITIONS, type Conditions } from "../ballistics/solver";
import { MOA_RAD, deg2rad, kmh2ms } from "../ballistics/units";
import { LOADOUTS } from "../data/equipment";

/** Exposant n de la règle « élévation × (ρ/1,225)^n », selon la distance (valeurs ajustées sur le moteur). */
export const densityExponent = (distM: number): number => Math.min(0.9, Math.max(0.5, 0.6 + ((distM - 500) * 0.3) / 600));

export interface Example {
  distM: number; tempC: number; pressureHpa: number; windKmh: number; windClock: number; slopeDeg: number;
  tableElev: number; tableTof: number; rhoRatio: number; n: number; v0: number;
  afterAir: number; afterSlope: number;
  windComp: number; lag: number; driftM: number; windMoa: number; spinMoa: number;
  handElev: number; handWind: number;
  exactElev: number; exactWind: number;
}

/** Exemple chiffré : méthode à la main (règles simples) comparée à la solution exacte du moteur. */
export function workedExample(): Example {
  const { bullet, rifle } = LOADOUTS[0]!;
  const distM = 600, tempC = 25, pressureHpa = 980, windKmh = 12, windClock = 3, slopeDeg = 10;
  const std = solve(bullet, rifle, STANDARD_CONDITIONS, distM);
  const tableElev = std.elevRad / MOA_RAD;
  const tableTof = std.shot.tof;
  const rhoRatio = (pressureHpa / 1013.25) * (288.15 / (tempC + 273.15));
  const n = densityExponent(distM);
  const afterAir = tableElev * Math.pow(rhoRatio, n);
  const afterSlope = afterAir * Math.cos(deg2rad(slopeDeg));
  const v0 = bullet.mvMs;
  const windComp = kmh2ms(windKmh) * Math.abs(Math.sin(deg2rad(windClock * 30)));
  // Le retard dû à la traînée est à peu près proportionnel à la densité de l'air.
  const lag = (tableTof - distM / v0) * rhoRatio;
  const driftM = windComp * lag;
  const spinM = 0.1 * Math.pow(tableTof, 1.83);
  const windMoa = driftM / distM / MOA_RAD;
  const spinMoa = spinM / distM / MOA_RAD;
  const c: Conditions = {
    ...STANDARD_CONDITIONS,
    atmosphere: { tempC, pressureHpa, humidity: 0.5 },
    windSpeedMs: kmh2ms(windKmh), windFromDeg: windClock * 30, slopeDeg,
    coriolis: true, latitudeDeg: 45, azimuthDeg: 0, spinDrift: true,
  };
  const exact = solve(bullet, rifle, c, distM);
  return {
    distM, tempC, pressureHpa, windKmh, windClock, slopeDeg, tableElev, tableTof, rhoRatio, n, v0, afterAir, afterSlope,
    windComp, lag, driftM, windMoa, spinMoa,
    handElev: afterSlope,
    // vent de droite (3 h) : la balle part à gauche, on corrige à droite ; la dérive gyroscopique pousse à droite, donc se retranche.
    handWind: windMoa - spinMoa,
    exactElev: exact.elevRad / MOA_RAD, exactWind: exact.windRad / MOA_RAD,
  };
}
