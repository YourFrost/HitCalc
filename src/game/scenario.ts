import { isaPressureHpa } from "../ballistics/atmosphere";
import type { Conditions } from "../ballistics/solver";
import { MOA_RAD, kmh2ms } from "../ballistics/units";
import { LOADOUTS, type Loadout } from "../data/equipment";
import { Rng } from "./rng";

export type Difficulty = 1 | 2 | 3;

/** Ce que le joueur lit sur ses instruments (le vent est mesuré avec une erreur). */
export interface Readings {
  distM: number;
  tempC: number;
  pressureHpa: number;
  humidityPct: number;
  altitudeM: number;
  windKmh: number;
  windClock: number;
  slopeDeg: number;
  latitudeDeg: number;
  azimuthDeg: number;
}

export interface Scenario {
  seed: number;
  difficulty: Difficulty;
  loadout: Loadout;
  distM: number;
  /** Conditions réelles, inconnues du joueur. */
  truth: Conditions;
  readings: Readings;
  targetRadiusM: number;
  /** Dispersion intrinsèque (écart‑type par axe), rad. */
  sigmaRad: number;
  maxShots: number;
}

const clockToDeg = (h: number): number => ((h % 12) * 30 + 360) % 360;

export function makeScenario(seed: number, difficulty: Difficulty): Scenario {
  const r = new Rng(seed * 7919 + difficulty);
  const loadout = difficulty === 1 ? LOADOUTS[0]! : r.pick(LOADOUTS);
  const cfg = {
    1: { dist: [300, 600], tempC: [8, 22], alt: [0, 300], dp: 5, hum: [0.4, 0.7], wind: [0, 16], windErr: 0.05, targetMoa: 2.0, slope: 0 },
    2: { dist: [600, 1000], tempC: [-5, 35], alt: [0, 1800], dp: 15, hum: [0.2, 0.9], wind: [0, 28], windErr: 0.1, targetMoa: 1.5, slope: 0 },
    3: { dist: [900, 1500], tempC: [-10, 38], alt: [0, 2500], dp: 20, hum: [0.1, 0.95], wind: [5, 36], windErr: 0.15, targetMoa: 1.2, slope: 25 },
  }[difficulty];

  const distM = Math.round(r.range(cfg.dist[0]!, cfg.dist[1]!) / 25) * 25;
  const altitudeM = Math.round(r.range(cfg.alt[0]!, cfg.alt[1]!) / 10) * 10;
  const tempC = Math.round(r.range(cfg.tempC[0]!, cfg.tempC[1]!));
  const pressureHpa = Math.round((isaPressureHpa(altitudeM) + r.range(-cfg.dp, cfg.dp)) * 10) / 10;
  const humidityPct = Math.round(r.range(cfg.hum[0]!, cfg.hum[1]!) * 100);
  const windKmh = Math.round(r.range(cfg.wind[0]!, cfg.wind[1]!));
  const windClock = difficulty === 1 ? r.pick([3, 9]) : r.int(1, 12);
  const slopeDeg = cfg.slope ? Math.round(r.range(-cfg.slope, cfg.slope)) : 0;
  const latitudeDeg = Math.round(r.range(25, 60));
  const azimuthDeg = Math.round(r.range(0, 359));

  const truth: Conditions = {
    atmosphere: { tempC, pressureHpa, humidity: humidityPct / 100 },
    windSpeedMs: kmh2ms(windKmh),
    windFromDeg: clockToDeg(windClock),
    slopeDeg,
    latitudeDeg,
    azimuthDeg,
    coriolis: true,
    spinDrift: true,
  };
  const measuredWind = Math.max(0, Math.round(windKmh * (1 + r.range(-cfg.windErr, cfg.windErr))));
  return {
    seed,
    difficulty,
    loadout,
    distM,
    truth,
    readings: { distM, tempC, pressureHpa, humidityPct, altitudeM, windKmh: measuredWind, windClock, slopeDeg, latitudeDeg, azimuthDeg },
    targetRadiusM: (cfg.targetMoa * MOA_RAD * distM) / 2,
    sigmaRad: 0.25 * MOA_RAD,
    maxShots: 3,
  };
}

/** Conditions que le joueur peut reconstituer à partir de ses instruments. */
export function conditionsFromReadings(s: Scenario): Conditions {
  const q = s.readings;
  return {
    ...s.truth,
    atmosphere: { tempC: q.tempC, pressureHpa: q.pressureHpa, humidity: q.humidityPct / 100 },
    windSpeedMs: kmh2ms(q.windKmh),
    windFromDeg: clockToDeg(q.windClock),
  };
}
