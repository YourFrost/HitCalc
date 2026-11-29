import { describe, expect, it } from "vitest";
import { airDensity, STANDARD_ATMOSPHERE } from "../src/ballistics/atmosphere";
import { cd } from "../src/ballistics/drag";
import { breakdown, shoot, solve, STANDARD_CONDITIONS, zeroAngle, type Bullet, type Conditions, type Rifle } from "../src/ballistics/solver";
import { MOA_RAD } from "../src/ballistics/units";

const smk175: Bullet = {
  name: "175gr SMK", massGr: 175, calibreIn: 0.308, lengthIn: 1.24,
  bc: 0.243, drag: "G7", mvMs: 792, mvTempCoef: 0.5,
};
const rifle: Rifle = { name: "t", twistIn: 11.25, rightHandTwist: true, sightHeightM: 0.045, zeroRangeM: 100 };
const cond = (o: Partial<Conditions> = {}): Conditions => ({ ...STANDARD_CONDITIONS, ...o });

describe("atmosphère", () => {
  it("densité standard ≈ 1,225 kg/m³", () => {
    expect(airDensity(STANDARD_ATMOSPHERE)).toBeCloseTo(1.225, 3);
  });
  it("l'air chaud est moins dense, l'air humide aussi", () => {
    const base = airDensity(STANDARD_ATMOSPHERE);
    expect(airDensity({ ...STANDARD_ATMOSPHERE, tempC: 35 })).toBeLessThan(base);
    expect(airDensity({ ...STANDARD_ATMOSPHERE, humidity: 1 })).toBeLessThan(base);
  });
});

describe("traînée", () => {
  it("Cd G7 saute au passage de Mach 1", () => {
    expect(cd("G7", 1.05)).toBeGreaterThan(2.5 * cd("G7", 0.8));
  });
  it("interpole entre deux points", () => {
    expect(cd("G1", 0.775)).toBeCloseTo(0.2417, 4);
    expect(cd("G1", 0.7875)).toBeCloseTo((0.2417 + 0.2546) / 2, 4);
  });
});

describe("balistique .308 175gr", () => {
  const zero = zeroAngle(smk175, rifle);
  it("le zéro touche le point visé à la distance de zéro", () => {
    const r = shoot(smk175, rifle, cond(), 100, 0, 0, zero);
    expect(Math.abs(r.vertM)).toBeLessThan(1e-3);
  });
  it("chute à 1000 yd (914,4 m) : ordre de grandeur publié pour la 175gr SMK (≈ 36-43 MOA, ≈ 1,7-1,9 s)", () => {
    const s = solve(smk175, rifle, cond(), 914.4);
    const moa = s.elevRad / MOA_RAD;
    expect(moa).toBeGreaterThan(36);
    expect(moa).toBeLessThan(43);
    expect(s.shot.tof).toBeGreaterThan(1.6);
    expect(s.shot.tof).toBeLessThan(1.95);
    expect(s.shot.impactSpeed).toBeGreaterThan(300);
    expect(s.shot.impactSpeed).toBeLessThan(360);
  });
  it("vent de 90° de 4,47 m/s (10 mph) à 500 m : dérive de 0,5-0,8 m, à l'opposé du côté d'où vient le vent", () => {
    const base = shoot(smk175, rifle, cond(), 500, 0, 0, zero);
    const w = shoot(smk175, rifle, cond({ windSpeedMs: 4.47, windFromDeg: 90 }), 500, 0, 0, zero);
    const drift = w.horizM - base.horizM;
    expect(drift).toBeLessThan(-0.5); // vent de droite → balle à gauche
    expect(drift).toBeGreaterThan(-0.8);
  });
  it("le vent de face n'a presque aucun effet latéral", () => {
    const base = shoot(smk175, rifle, cond(), 500, 0, 0, zero);
    const w = shoot(smk175, rifle, cond({ windSpeedMs: 5, windFromDeg: 0 }), 500, 0, 0, zero);
    expect(Math.abs(w.horizM - base.horizM)).toBeLessThan(1e-6);
  });
  it("la solution corrige exactement le tir", () => {
    const c = cond({
      atmosphere: { tempC: 30, pressureHpa: 900, humidity: 0.6 },
      windSpeedMs: 6, windFromDeg: 60, slopeDeg: 15, coriolis: true, latitudeDeg: 48, azimuthDeg: 120, spinDrift: true,
    });
    const s = solve(smk175, rifle, c, 800);
    const r = shoot(smk175, rifle, c, 800, s.elevRad, s.windRad, zero);
    expect(Math.abs(r.vertM)).toBeLessThan(1e-3);
    expect(Math.abs(r.horizM)).toBeLessThan(1e-3);
  });
  it("air moins dense → moins de chute ; tir en pente → moins de correction", () => {
    const std = solve(smk175, rifle, cond(), 800).elevRad;
    const thin = solve(smk175, rifle, cond({ atmosphere: { tempC: 15, pressureHpa: 800, humidity: 0 } }), 800).elevRad;
    const slope = solve(smk175, rifle, cond({ slopeDeg: 30 }), 800).elevRad;
    expect(thin).toBeLessThan(std);
    expect(slope).toBeLessThan(std);
  });
  it("la dérive gyroscopique va à droite avec un pas à droite", () => {
    const a = shoot(smk175, rifle, cond(), 900, 0, 0, zero).horizM;
    const b = shoot(smk175, rifle, cond({ spinDrift: true }), 900, 0, 0, zero).horizM;
    expect(b - a).toBeGreaterThan(0.05);
  });
  it("Coriolis : tir vers le nord (hémisphère nord) dévie à droite", () => {
    const a = shoot(smk175, rifle, cond(), 1000, 0, 0, zero).horizM;
    const b = shoot(smk175, rifle, cond({ coriolis: true, latitudeDeg: 45, azimuthDeg: 0 }), 1000, 0, 0, zero).horizM;
    expect(b - a).toBeGreaterThan(0);
  });
  it("breakdown : la somme des étapes égale la solution complète", () => {
    const c = cond({ windSpeedMs: 5, windFromDeg: 90, slopeDeg: 10, spinDrift: true });
    const steps = breakdown(smk175, rifle, c, 700);
    const full = solve(smk175, rifle, c, 700);
    expect(steps[steps.length - 1]!.elevRad).toBeCloseTo(full.elevRad, 6);
    expect(steps[steps.length - 1]!.windRad).toBeCloseTo(full.windRad, 6);
  });
});
