export interface Atmosphere {
  tempC: number;
  /** Pression de la station (pas ramenée au niveau de la mer), en hPa. */
  pressureHpa: number;
  /** Humidité relative 0..1. */
  humidity: number;
}

export const STANDARD_ATMOSPHERE: Atmosphere = { tempC: 15, pressureHpa: 1013.25, humidity: 0 };

const R_DRY = 287.058;
const R_VAPOR = 461.495;

/** Pression de vapeur saturante (Pa), formule de Buck. */
export function saturationVaporPressure(tempC: number): number {
  return 611.21 * Math.exp((18.678 - tempC / 234.5) * (tempC / (257.14 + tempC)));
}

/** Masse volumique de l'air humide (kg/m³). */
export function airDensity(a: Atmosphere): number {
  const tk = a.tempC + 273.15;
  const p = a.pressureHpa * 100;
  const pv = a.humidity * saturationVaporPressure(a.tempC);
  return (p - pv) / (R_DRY * tk) + pv / (R_VAPOR * tk);
}

/** Vitesse du son (m/s), air sec (l'effet de l'humidité est < 0,3 %). */
export function speedOfSound(tempC: number): number {
  return 331.3 * Math.sqrt((tempC + 273.15) / 273.15);
}

/** Pression de la station (hPa) en atmosphère standard ISA à l'altitude donnée (m). */
export function isaPressureHpa(altitudeM: number): number {
  return 1013.25 * Math.pow(1 - 2.25577e-5 * altitudeM, 5.25588);
}
