import { describe, it, expect } from "vitest";
import { readPlan, asProgram, datesText, planLog } from "../atlas2/programfil.js";
import { workoutExercises, nextWorkout } from "../engines/programs.js";
const ex = { exId: "leg_press", sets: 3, repMin: 5, repMax: 7 };
const plan = { name: "Test", format: "askr-program-1", workouts: [
  { name: "Första", dates: ["2030-04-01", "2030-04-08"], exercises: [ex] },
  { name: "Andra", dates: ["2030-04-03", "2030-04-10"], exercises: [ex] }
] };
const parse = x => readPlan(JSON.stringify(x));
describe("Lokala programfiler", () => {
  it("räknar bara en veckas pass och håller isär datumen", () => {
    const p = asProgram(parse(plan));
    expect(p.weekdays).toEqual(["Mån", "Ons"]);
    expect(p.daysPerWeek).toBe(2);
    expect(datesText(p.workouts[0])).toBe("1/4 · 8/4");
    expect(nextWorkout(p, []).workout.id).toBe(p.workouts[0].id);
    expect(workoutExercises(p.workouts[0])).toHaveLength(1);
  });
  it("importerar aldrig historik, egna id:n eller backupnycklar", () => {
    expect(parse({ ...plan, id: "x", sessions: [{}], data: { a: 2 } })).toEqual(parse(plan));
    expect(() => parse({ app: "Askr", scope: "v3", data: {} })).toThrow();
  });
  it("avvisar ogiltiga värden utan ett halvt program", () => {
    for (const change of [{ exId: "saknas" }, { sets: 0 }, { repMax: 2 }, { restSec: -1 }, { repMin: "3" }]) {
      expect(() => parse({ ...plan, workouts: [{ name: "A", exercises: [ex, { ...ex, ...change }] }] })).toThrow();
    }
    for (const dates of [["2028-02-31"], ["2029-01-02","2029-01-02"]]) {
      expect(() => parse({ ...plan, workouts: [{ ...plan.workouts[0], dates }] })).toThrow();
    }
  });
  it("hittar båda kabelrotationerna i passmotorn", () => {
    const exercises = ["cable_internal_rotation","cable_external_rotation"].map(exId => ({ ...ex, exId }));
    const p = asProgram(parse({ ...plan, workouts: [{ name: "Axlar", exercises }] }));
    expect(workoutExercises(p.workouts[0])).toHaveLength(2);
  });
  it("visar bara sparade set ur valt program", () => {
    const p = asProgram(parse(plan));
    const s = { programId: p.id, workoutId: p.workouts[0].id, completedAt: Date.now(),
      sets: [{ exerciseId: ex.exId, weight: 30, reps: 6 }] };
    const log = planLog(p, [s, { ...s, programId: "annat", sets: [{ exerciseId: ex.exId, weight: 42, reps: 5 }] }]);
    expect(log).toContain("30 kg × 6");
    expect(log).not.toContain("42 kg");
    expect(planLog(p, [])).toBe("");
  });
});
