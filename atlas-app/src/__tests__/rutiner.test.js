import { describe, it, expect } from "vitest";
import { uppvärmning, nedvarvning, regioner } from "../engines/rutiner.js";
import { passbildData } from "../atlas2/passbild.js";

const summa = s => s.reduce((a, x) => a + x.sek, 0);
const PASS = [["Chest", "Triceps"], ["Legs", "Glutes"], ["Back", "Legs", "Core"], ["Core"], []];

describe("uppvärmning och nedvarvning", () => {
  it("håller exakt den tid som står på knappen", () => {
    for (const grupper of PASS) for (const minuter of [5, 10]) {
      expect(summa(uppvärmning({ minuter, grupper }))).toBe(minuter * 60);
      expect(summa(uppvärmning({ minuter, grupper, första: { namn: "Knäböj", yttreVikt: true } }))).toBe(minuter * 60);
      expect(summa(nedvarvning({ minuter, grupper }))).toBe(minuter * 60);
    }
  });
  it("upprepar ingen rörelse och ger hela sekunder", () => {
    for (const grupper of PASS) for (const minuter of [5, 10]) for (const s of [uppvärmning({ minuter, grupper }), nedvarvning({ minuter, grupper })]) {
      expect(new Set(s.map(x => x.namn)).size).toBe(s.length);
      expect(s.every(x => Number.isInteger(x.sek) && x.sek >= 30 && x.gör)).toBe(true);
    }
  });
  it("följer passet: bröstpass värmer överkroppen, benpass underkroppen", () => {
    expect(regioner(["Chest"])).toEqual(["övre"]);
    expect(uppvärmning({ grupper: ["Chest"] }).map(x => x.namn)).toContain("Armcirklar");
    expect(uppvärmning({ grupper: ["Legs"] }).map(x => x.namn)).not.toContain("Armcirklar");
  });
  it("slutar i passets första övning, utan att lova en vikt på kroppsviktsövningar", () => {
    const med = uppvärmning({ första: { namn: "Bänkpress", yttreVikt: true } }).at(-1);
    expect(med.namn).toBe("Bänkpress"); expect(med.gör).toMatch(/Tom stång/);
    expect(uppvärmning({ första: { namn: "Chins", yttreVikt: false } }).at(-1).gör).not.toMatch(/stång|vikt/);
  });
  it("stretchar det som tränats först", () => {
    expect(nedvarvning({ grupper: ["Calves"] })[1].namn).toBe("Vad mot vägg");
  });
});

describe("passbilden", () => {
  const set = (weight, reps) => ({ exerciseId: "bench_press", weight, reps });
  const session = { id: "b", title: "Push", completedAt: 2, avgHr: 141, maxHr: 180, sets: [set(60, 8), set(80, 5)] };
  it("visar tyngsta setet och rekord bara mot egen historik", () => {
    const första = passbildData({ session, stats: [], tidigare: [] }).rader[0];
    expect(första.värde).toBe("80 kg × 5"); expect(första.rekord).toBe(false);
    expect(passbildData({ session, stats: [], tidigare: [{ completedAt: 1, sets: [set(70, 5)] }] }).rader[0].rekord).toBe(true);
    expect(passbildData({ session, stats: [], tidigare: [{ completedAt: 1, sets: [set(100, 5)] }] }).rader[0].rekord).toBe(false);
  });
  it("visar namnet även på kompletterande övningar", () => {
    const s = { ...session, sets: [{ exerciseId: "cable_external_rotation", weight: 5, reps: 12 }] };
    expect(passbildData({ session: s, stats: [], tidigare: [] }).rader[0].namn).toBe("Utåtrotation i kabel");
  });
  it("tar aldrig med puls", () => {
    expect(JSON.stringify(passbildData({ session, stats: [], tidigare: [] }))).not.toMatch(/141|180/);
  });
});
