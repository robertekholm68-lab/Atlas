// Endast träningsplaner. Läs aldrig in profil, historik, råa nycklar eller främmande id:n.
import { PROGRAM_EXERCISES as EXERCISES } from "../engines/programs.js";
import { WEEKDAYS } from "../engines/programs.js";

function krav(ok, message) {
  if (!ok) throw new Error(message);
}
function text(value, max) {
  krav(typeof value === "string" && value.trim() && value.length <= max && !/[\u0000-\u001f]/.test(value), "Kontrollera namn och instruktioner.");
  return value.trim();
}
function antal(n, min, max) {
  krav(Number.isInteger(n) && n >= min && n <= max, "Ogiltigt antal set, repetitioner eller sekunder.");
  return n;
}
function exercise(x) {
  krav(x && EXERCISES.some(e => e.id === x.exId), "Filen innehåller en okänd övning.");
  const repMin = antal(x.repMin, 1, 100);
  return { exId: x.exId, sets: antal(x.sets, 1, 10), repMin, repMax: antal(x.repMax, repMin, 100),
    restSec: antal(x.restSec ?? 90, 10, 600), rir: antal(x.rir ?? 2, 0, 10),
    warmup: antal(x.warmup ?? 0, 0, 6), perSide: x.perSide === true,
    shortName: x.shortName ? text(x.shortName, 32) : "", note: x.note ? text(x.note, 100) : "" };
}

// En veckas mallar + valfria datum per mall. En månad får inte räknas som en veckas volym.
export function readPlan(raw) {
  krav(typeof raw === "string" && raw.length <= 100000, "Välj en programfil på högst 100 kB.");
  let data;
  try { data = JSON.parse(raw.replace(/^\uFEFF/, "")); } catch { throw new Error("Filen är inte giltig JSON."); }
  krav(data?.format === "askr-program-1" && Array.isArray(data.workouts) &&
    data.workouts.length >= 1 && data.workouts.length <= 7, "Välj en AP Body-programfil med 1 till 7 pass per vecka.");
  const seen = new Set();
  const workouts = data.workouts.map(w => {
    krav(Array.isArray(w?.exercises) && w.exercises.length && w.exercises.length <= 24, "Varje pass behöver 1 till 24 övningar.");
    const dates = w.dates ?? [];
    krav(Array.isArray(dates) && dates.length <= 53, "Kontrollera datumen.");
    const days = new Set();
    for (const date of dates) {
      krav(typeof date === "string" && /^20\d\d-\d\d-\d\d$/.test(date) &&
        Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date &&
        !seen.has(date), "Kontrollera att alla datum finns och är unika.");
      days.add((new Date(date).getUTCDay()+6)%7);
      seen.add(date);
    }
    krav(days.size <= 1, "Använd en passmall per veckodag.");
    return { name: text(w.name, 50), dates: dates.slice().sort(), exercises: w.exercises.map(exercise) };
  });
  const weekdays = workouts.filter(w => w.dates.length).map(w => WEEKDAYS[(new Date(w.dates[0]).getUTCDay()+6)%7]);
  krav(!seen.size || new Set(weekdays).size === workouts.length, "Ange olika veckodagar för passen eller utelämna alla datum.");
  return { name: text(data.name, 60), workouts, weekdays, instructions: data.instructions ? text(data.instructions, 350) : "" };
}

export function asProgram(plan, now = Date.now()) {
  const id = "prog_fil_" + now.toString(36);
  return { id, name: plan.name, family: "Eget", split: "custom", level: null, goal: null,
    isTemplate: false, templateId: null, active: true, archived: false, version: 3,
    createdAt: now, updatedAt: now, daysPerWeek: plan.workouts.length,
    weekdays: plan.weekdays, sessionDuration: null, equipmentWarnings: [],
    equipment: [...new Set(plan.workouts.flatMap(w => w.exercises.map(x => EXERCISES.find(e => e.id === x.exId).equipment)))],
    workouts: plan.workouts.map((w, i) => ({ ...w, id: id + "_" + i })),
    instructions: plan.instructions, importSource: JSON.stringify(plan) };
}

export function datesText(w) {
  return (w.dates || []).map(x => Number(x.slice(8)) + "/" + Number(x.slice(5, 7))).join(" · ");
}

export function planLog(program, sessions) {
  const rows = sessions.filter(s => s?.programId === program.id && s.completedAt && s.sets?.length)
    .sort((a,b) => a.completedAt - b.completedAt);
  return rows.map(s => {
    const title = program.workouts.find(w => w.id === s.workoutId)?.name || "Pass";
    const sets = new Map();
    for (const t of s.sets) {
      const name = EXERCISES.find(e => e.id === t.exerciseId)?.name || "Övning";
      if (!sets.has(name)) sets.set(name, []);
      sets.get(name).push((t.weight ?? "-") + " kg × " + (t.reps ?? "-"));
    }
    return [new Date(s.completedAt).toLocaleDateString("sv-SE") + "  " + title,
      ...Array.from(sets, ([name, values]) => name + " · " + values.join(", "))].join("\n");
  }).join("\n\n");
}
