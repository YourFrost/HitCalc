import { expect, it } from "vitest";
import { workedExample } from "../src/ui/example";

it("l'exemple du manuel : la méthode à la main reste proche de la solution exacte", () => {
  const e = workedExample();
  expect(Math.abs(e.handElev - e.exactElev)).toBeLessThan(0.1 * e.exactElev);
  expect(Math.abs(e.handWind - e.exactWind)).toBeLessThan(0.1 * Math.abs(e.exactWind) + 0.15);
});
