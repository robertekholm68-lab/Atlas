import { useState } from "react";
import { C, hdr, btnGhost, btnPrimary, card } from "./design.js";
import { PROGRAM_EXERCISES as EXERCISES } from "../engines/programs.js";
import { readPlan, asProgram, datesText, planLog } from "./programfil.js";

const small = { fontSize: 13, lineHeight: 1.55, color: C.text2, overflowWrap: "anywhere" };
const button = { ...btnGhost, marginTop: 10, width: "100%", minHeight: 44 };

export function ProgramFile({ programs, active, sessions, live, setPrograms, setActiveProgramId }) {
  const [plan, setPlan] = useState(null);
  const [message, setMessage] = useState("");
  const [reading, setReading] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const existing = plan && programs.find(p => !p.archived && p.importSource === JSON.stringify(plan));
  const other = programs.filter(p => !p.archived && p.id !== active?.id);
  const log = showLog && active ? planLog(active, sessions) : "";
  async function pick(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";
    setPlan(null); setMessage(""); setReading(true); setShowLog(false);
    try {
      if (file.size > 100000) throw new Error("Filen får vara högst 100 kB.");
      setPlan(readPlan(await file.text()));
    } catch (e) { setMessage(e.message || "Kunde inte läsa filen."); }
    finally { setReading(false); }
  }
  function activate(p, add) {
    if (live || reading) return;
    if (add) setPrograms(ps => [...ps, p]);
    setActiveProgramId(p.id);
    setPlan(null); setShowLog(false); setMessage("Valt program: " + p.name);
  }

  return <div style={{ ...card, marginTop: 16, textAlign: "left", overflowWrap: "anywhere" }}>
    <div style={hdr(16)}>Importera program</div>
    {live ? <div style={small}>Avsluta det pågående passet innan du importerar.</div> : <>
      <p style={small}>Välj en JSON-fil för att granska den på din enhet. Din historik ligger kvar.</p>
      <input type="file" accept=".json,application/json" aria-label="Välj programfil" disabled={reading}
        onChange={pick} style={{ maxWidth: "100%", color: C.text, minHeight: 42, fontSize: 14 }} />
      {plan && <div style={small}>
        <strong style={{ color: C.accentText }}>{plan.name}</strong>
        <div>{plan.workouts.length} pass i veckan</div>
        {plan.instructions && <p>{plan.instructions}</p>}
        {plan.workouts.map((w, i) => <details key={i} style={{ padding: "8px 0" }}>
          <summary style={{ cursor: "pointer", color: C.text }}>{w.name} · {w.exercises.length} övningar
            <div style={{ color: C.muted }}>{datesText(w)}</div>
          </summary>
          {w.exercises.map((x, j) => <p key={j}>{EXERCISES.find(e => e.id === x.exId).name}
            {" · "}{x.sets} × {x.repMin}–{x.repMax}{x.perSide ? " per sida" : ""}
            {x.warmup ? " · " + x.warmup + " uppvärmningsset" : ""} {x.note}</p>)}
        </details>)}
        {existing && <div>Filen finns redan. Din sparade version behålls.</div>}
        <button style={{ ...btnPrimary, marginTop: 10 }} onClick={() => activate(existing || asProgram(plan), !existing)}>
          {existing ? "Använd sparat program" : "Lägg till och aktivera"}</button>
        <button style={button} onClick={() => setPlan(null)}>Avbryt</button>
      </div>}
      {!plan && other.length > 0 && <details style={small}>
        <summary style={{ padding: "8px 0", cursor: "pointer" }}>Tidigare program</summary>
        {other.map(p => <button key={p.id} style={button} onClick={() => activate(p, false)}>{p.name}</button>)}
      </details>}
    </>}
    {message && <div role="status" style={{ ...small, marginTop: 8 }}>{message}</div>}
    {active && !plan && <button style={button} onClick={() => setShowLog(!showLog)}>
      {showLog ? "Dölj träningslogg" : "Visa träningslogg för kopiering"}</button>}
    {active && showLog && (log ? <>
      <p style={small}>Bara pass i {active.name}. Markera och kopiera det du vill dela.</p>
      <textarea aria-label="Träningslogg" readOnly value={log} onFocus={e => e.target.select()} rows={8}
        style={{ ...small, boxSizing: "border-box", width: "100%", background: C.card2, padding: 8, border: "none" }} />
    </> : <p style={small}>Inga loggade set i programmet ännu.</p>)}
  </div>;
}
