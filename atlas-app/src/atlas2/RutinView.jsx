// Uppvärmning och nedvarvning: välj längd, följ stegen.
//
// Stegen räknas mot ett klockslag, inte med en nedräknare — samma skäl som
// vilotimern i passvyn: timers fryser när skärmen släcks.

import { useState, useEffect, useMemo, useRef } from "react";
import { C, HFONT, hdr, label, btnPrimary, btnGhost, btnText, card, tint } from "./design.js";
import { load } from "./store.js";
import { stegCue, DEFAULT_CUES } from "../engines/cues.js";
import { uppvärmning, nedvarvning } from "../engines/rutiner.js";
import { useSkärmTänd } from "./skarmlas.js";

const tid = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function RutinView({ typ, grupper = [], första = null, onKlar }) {
  const värm = typ === "uppvärmning";
  const [minuter, setMinuter] = useState(5);
  const [idx, setIdx] = useState(-1);          // -1 = inte startad
  const [kvar, setKvar] = useState(0);
  const [paus, setPaus] = useState(false);
  const slut = useRef(0);
  const signaler = useRef(DEFAULT_CUES);
  useSkärmTänd(idx >= 0);

  const steg = useMemo(
    () => (värm ? uppvärmning({ minuter, grupper, första }) : nedvarvning({ minuter, grupper })),
    [värm, minuter, grupper.join(), första && första.namn]
  );

  useEffect(() => {
    let lever = true;
    load("cues", DEFAULT_CUES).then(c => { if (lever && c && typeof c === "object") signaler.current = { ...DEFAULT_CUES, ...c }; });
    return () => { lever = false; };
  }, []);

  const gåTill = (i, signal) => {
    if (i >= steg.length) { if (signal) stegCue(signaler.current, "Klart"); onKlar(); return; }
    slut.current = Date.now() + steg[i].sek * 1000;
    setIdx(i); setKvar(steg[i].sek); setPaus(false);
    if (signal) stegCue(signaler.current, steg[i].namn);
  };

  useEffect(() => {
    if (idx < 0 || paus) return;
    const t = setInterval(() => {
      const k = Math.max(0, Math.ceil((slut.current - Date.now()) / 1000));
      if (k > 0) { setKvar(k); return; }
      // Appen kan ha legat i bakgrunden över flera steg. Räkna vidare från det
      // gamla klockslaget, annars blir rutinen längre än den lovar.
      let i = idx + 1, gräns = slut.current;
      while (i < steg.length && gräns + steg[i].sek * 1000 <= Date.now()) { gräns += steg[i].sek * 1000; i++; }
      if (i >= steg.length) { gåTill(i, true); return; }
      slut.current = gräns + steg[i].sek * 1000;
      setIdx(i); setKvar(Math.ceil((slut.current - Date.now()) / 1000));
      stegCue(signaler.current, steg[i].namn);
    }, 250);
    return () => clearInterval(t);
  }, [idx, paus, steg]);

  const växlaPaus = () => {
    if (paus) slut.current = Date.now() + kvar * 1000;
    setPaus(p => !p);
  };

  const rubrik = värm ? "Uppvärmning" : "Nedvarvning";
  const huvud = (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <button onClick={onKlar} aria-label="Tillbaka" style={{ background: "none", border: "none", color: C.text, fontSize: 22, cursor: "pointer", padding: 6, minWidth: 44, minHeight: 44, textAlign: "left" }}>‹</button>
      <div style={hdr(15)}>{rubrik}</div>
      <span style={{ width: 44 }} />
    </div>
  );

  if (idx < 0) return (
    <div data-rutin={typ} style={{ padding: "14px 18px 96px" }}>
      {huvud}
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
        {[5, 10].map(m => (
          <button key={m} onClick={() => setMinuter(m)} aria-pressed={minuter === m} style={{
            flex: 1, minHeight: 52, borderRadius: 12, cursor: "pointer", fontFamily: HFONT, fontSize: 15, fontWeight: 700,
            border: `1px solid ${minuter === m ? C.accent : C.border}`,
            background: minuter === m ? tint(.12) : C.card2, color: minuter === m ? C.accentText : C.text2,
          }}>{m} min</button>
        ))}
      </div>
      <button onClick={() => gåTill(0, false)} style={{ ...btnPrimary, marginTop: 12 }}>Starta {rubrik.toLowerCase()}</button>
      <div style={{ ...card, marginTop: 14, padding: "4px 16px" }}>
        {steg.map((s, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "11px 0", borderTop: i ? `1px solid ${C.hairline}` : "none", fontSize: 13.5 }}>
            <span>{s.namn}</span><span style={{ color: C.muted }}>{tid(s.sek)}</span>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.55, marginTop: 12 }}>
        {värm ? "Rörelserna är valda efter vad passet belastar."
          : "En lugn avslutning. Den tar inte bort träningsvärken, men den är skön."}
      </div>
    </div>
  );

  const s = steg[idx], nästa = steg[idx + 1];
  const R = 86, O = 2 * Math.PI * R;
  return (
    <div data-rutin={typ} data-rutin-steg={idx} style={{ padding: "14px 18px 96px", textAlign: "center" }}>
      {huvud}
      <div style={{ display: "flex", gap: 3, marginTop: 10 }}>
        {steg.map((_, i) => <div key={i} style={{ flex: 1, height: 4, borderRadius: 2, background: i < idx ? C.accent : i === idx ? C.text2 : C.track }} />)}
      </div>
      <div style={{ ...label(), marginTop: 18 }}>Steg {idx + 1} av {steg.length}</div>
      <div style={{ ...hdr(24), marginTop: 6 }}>{s.namn}</div>
      <div style={{ fontSize: 14.5, color: C.text2, lineHeight: 1.55, margin: "8px auto 0", maxWidth: 330, minHeight: 68 }}>{s.gör}</div>
      <svg width="190" height="190" viewBox="0 0 190 190" role="timer" aria-label={`${tid(kvar)} kvar`} style={{ display: "block", margin: "10px auto 0" }}>
        <circle cx="95" cy="95" r={R} fill="none" stroke={C.track} strokeWidth="9" />
        <circle cx="95" cy="95" r={R} fill="none" stroke={C.accent} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={O} strokeDashoffset={O * (1 - kvar / s.sek)} transform="rotate(-90 95 95)" />
        <text x="95" y="97" textAnchor="middle" dominantBaseline="middle" style={{ fontFamily: HFONT, fontSize: 44, fontWeight: 700, fill: C.text }}>{tid(kvar)}</text>
      </svg>
      <div style={{ fontSize: 12.5, color: C.muted, marginTop: 10, minHeight: 18 }}>{nästa ? `Sedan: ${nästa.namn}` : "Sista steget"}</div>
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
        <button onClick={växlaPaus} style={{ ...btnGhost, flex: 1, marginTop: 0 }}>{paus ? "Fortsätt" : "Pausa"}</button>
        <button onClick={() => gåTill(idx + 1, false)} style={{ ...btnPrimary, flex: 1, marginTop: 0 }}>{nästa ? "Nästa" : "Klar"}</button>
      </div>
      <button onClick={onKlar} style={{ ...btnText, marginTop: 6, minHeight: 44 }}>{värm ? "Till passet" : "Avsluta"}</button>
    </div>
  );
}
