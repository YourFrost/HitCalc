import type { AngleUnit } from "../ballistics/units";
import type { Bullet, Rifle } from "../ballistics/solver";
import { FPS_MS } from "../ballistics/units";

/**
 * Valeurs approximatives, du même ordre que les données constructeur.
 * À recouper avec les fiches officielles avant de les considérer comme exactes.
 */
export interface Scope {
  unit: AngleUnit;
  /** Valeur d'un clic, dans l'unité de la lunette. */
  click: number;
}

export interface Loadout {
  id: string;
  rifle: Rifle;
  scope: Scope;
  bullet: Bullet;
}

export const LOADOUTS: Loadout[] = [
  {
    id: "308",
    rifle: { name: ".308 Win · canon 24\"", twistIn: 11.25, rightHandTwist: true, sightHeightM: 0.045, zeroRangeM: 100 },
    scope: { unit: "MOA", click: 0.25 },
    bullet: { name: "175 gr HPBT (G7 0,243)", massGr: 175, calibreIn: 0.308, lengthIn: 1.24, bc: 0.243, drag: "G7", mvMs: 2600 * FPS_MS, mvTempCoef: 0.5 },
  },
  {
    id: "65cm",
    rifle: { name: "6,5 Creedmoor · canon 26\"", twistIn: 8, rightHandTwist: true, sightHeightM: 0.048, zeroRangeM: 100 },
    scope: { unit: "MRAD", click: 0.1 },
    bullet: { name: "140 gr ELD‑M (G7 0,326)", massGr: 140, calibreIn: 0.264, lengthIn: 1.365, bc: 0.326, drag: "G7", mvMs: 2710 * FPS_MS, mvTempCoef: 0.5 },
  },
  {
    id: "338",
    rifle: { name: ".338 Lapua Magnum · canon 27\"", twistIn: 10, rightHandTwist: true, sightHeightM: 0.055, zeroRangeM: 100 },
    scope: { unit: "MRAD", click: 0.1 },
    bullet: { name: "250 gr Scenar (G7 0,337)", massGr: 250, calibreIn: 0.338, lengthIn: 1.5, bc: 0.337, drag: "G7", mvMs: 2970 * FPS_MS, mvTempCoef: 0.5 },
  },
];
