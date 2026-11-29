export const G0 = 9.80665; // m/s²
export const GRAIN_KG = 6.479891e-5;
export const INCH_M = 0.0254;
export const FPS_MS = 0.3048;
export const OMEGA_EARTH = 7.2921159e-5; // rad/s
/** 1 lb/in² exprimé en kg/m² (unité du coefficient balistique). */
export const LB_PER_IN2 = 703.0696;

export const MOA_RAD = Math.PI / (180 * 60);
export const MRAD_RAD = 1e-3;

export const deg2rad = (d: number): number => (d * Math.PI) / 180;
export const rad2deg = (r: number): number => (r * 180) / Math.PI;
export const kmh2ms = (k: number): number => k / 3.6;
export const ms2kmh = (m: number): number => m * 3.6;

export type AngleUnit = "MOA" | "MRAD";
export const unitRad = (u: AngleUnit): number => (u === "MOA" ? MOA_RAD : MRAD_RAD);
export const radToUnit = (r: number, u: AngleUnit): number => r / unitRad(u);
export const unitToRad = (v: number, u: AngleUnit): number => v * unitRad(u);
