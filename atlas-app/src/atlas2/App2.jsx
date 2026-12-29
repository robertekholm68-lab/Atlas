// Askr 2.0 — nytt gränssnitt, samma sanning.
//
// Bygger på engines/ och data/ precis som nuvarande appen. Det som är nytt är
// allt du SER; ingenting av det appen VET har skrivits om. Det är en medveten
// gräns: motorerna bär 550 tester och flera års domänbeslut, utseendet bär noll.

import { useState, useEffect, useMemo, useRef } from "react";
import { C, tint, HFONT, BFONT, hdr, label, btnPrimary, btnGhost, btnText, statRow, statCell, statusColor, orDash, DASH } from "./design.js";
import { load, save, bodyState, weekSessions, lastSessionLabel, legacyAvailable, nextWorkout, identitet, migrera, stämplaLista, stämplaPost, identitetSync } from "./store.js";
import { dagensBesked } from "../engines/dagsbesked.js";
import { AskrWordmark, AskrLogo, FeatureIcon } from "../components/brand.jsx";
import { BodyMap2 } from "./BodyMap2.jsx";
import { BottomNav } from "./Nav.jsx";
import { CoachView } from "./CoachView.jsx";
import { coachFacts, målfokus } from "./facts.js";
import { normaliseraProfil } from "../engines/profil.js";
import { ProfileSheet } from "./ProfileSheet.jsx";
import { ProgressView } from "./ProgressView.jsx";
import { UtvecklingView } from "./UtvecklingView.jsx";
import { WorkoutView, DoneView, buildLive } from "./WorkoutView.jsx";
import { SportView } from "./SportView.jsx";
import { PROGRAM_EXTRAS } from "../engines/programs.js";
import { datesText } from "./programfil.js";
import { ProgramSheet } from "./ProgramSheet.jsx";
import { ExerciseBank } from "./ExerciseBank.jsx";
import { MuskelgruppsVy } from "./MuskelgruppsVy.jsx";
import { ÖvningsSida } from "./OvningsSida.jsx";
import { FeedbackSheet } from "./FeedbackSheet.jsx";
import { MachineGuide } from "./MachineGuide.jsx";
import { KnowledgeView } from "./KnowledgeView.jsx";
import { MuscleSplit } from "./MuscleSplit.jsx";
import { FoodView } from "./FoodView.jsx";
import { ImportSheet } from "./ImportSheet.jsx";
import { MuscleSheet } from "./MuscleSheet.jsx";
import { GoalSheet } from "./GoalSheet.jsx";
import { NutritionSheet } from "./NutritionSheet.jsx";
import { Shell } from "./Shell.jsx";
import { ReadinessSheet } from "./ReadinessSheet.jsx";
import { nutritionRecoveryModifier, logReliability } from "../engines/index.js";
import { buildNudges, activeNudges, pruneDismissed } from "../engines/nudges.js";
import { toggleToday, pruneLog } from "../engines/supplements.js";
import { SessionSheet } from "./SessionSheet.jsx";
import { replaceSession, removeSession } from "../engines/session.js";
import { backAction } from "./backnav.js";
import { useLayout, UTAN_NAV, MOBIL_MAX, PANEL_BREDD, INNEHÅLL_MAX, FULL_HÖJD } from "./layout.js";
import { nextWorkout as nästaPass, passetÄndrat, sparaPassTillProgram, ärInbyggt, kopieraSomEget } from "../engines/programs.js";
import { EXERCISES } from "../data/exercises.js";
import { DEMO_SESSIONS, DEMO_PROGRAMS, DEMO_PROGRAM } from "../data/demo.js";
import { vikterUrMätningar } from "../engines/utveckling.js";

/* ══════════ STARTSIDA ══════════ */

function Start({ onNext }) {
  const [sex, setSex] = useState(null);
  const [bildOk, setBildOk] = useState({ m: true, f: true });
  const bild = k => new URL(`startsida-${k === "m" ? "man" : "kvinna"}.webp`, document.baseURI).href;
  const visa = k => sex === null || sex === k;

  // MAXBREDD PÅ SKRIVBORD.
  //
  // Startsidan är komponerad för mobilbredd. Utan tak sträcktes hjälteytan
  // över hela fönstret — 720×330 px vid 1440, där object-fit: cover beskär bort
  // allt utom hjässorna — och rubriken hamnade ensam i vänsterkanten. 520 px
  // ger samma bildutsnitt som på telefon; kroppen syns, inte bara huvudet.
  // Hem-vyn har en EGEN skrivbordslayout (kartan bredvid besluten); det här är
  // en startsida man passerar en gång, och där räcker den centrerade kolumnen.
  return (
    <div style={{ minHeight: "100vh", background: C.bg, display: "flex", flexDirection: "column",
      width: "100%", maxWidth: 520, margin: "0 auto" }}>
      <div style={{ padding: "28px 20px 14px", display: "flex", justifyContent: "center" }}><AskrLogo höjd={64} /></div>

      <div style={{ position: "relative", height: 330, marginTop: 10, display: "flex", justifyContent: "center", overflow: "hidden" }}>
        {["m", "f"].map(k => (bildOk[k] && visa(k)) ? (
          <img key={k} src={bild(k)} alt="" onError={() => setBildOk(b => ({ ...b, [k]: false }))}
            style={{
              width: sex ? "78%" : "50%", height: "100%", objectFit: "cover",
              // RYGG MOT RYGG. Båda originalbilderna är vända åt vänster, så
              // kvinnan speglas för att vändas utåt åt höger. Då möts ryggarna
              // i mitten i stället för att figurerna tittar mot varandra.
              transform: k === "f" ? "scaleX(-1)" : "none",
              // Bilderna är beskurna till figuren, så högerkanten ÄR ryggen.
              // Den läggs mot mitten; för kvinnan hamnar den till vänster i
              // och med speglingen, vilket är samma sömn.
              objectPosition: "right top",
              transition: "width .35s ease", filter: "contrast(1.12) brightness(0.9)",
            }} />
        ) : null)}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg,#0B0B0D 0%,transparent 18%,transparent 82%,#0B0B0D 100%)" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(11,11,13,.45) 0%,transparent 22%,transparent 55%,rgba(11,11,13,.85) 88%,#0B0B0D 100%)" }} />
        <div style={{ position: "absolute", bottom: 20, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 14 }}>
          {[["m", "Man"], ["f", "Kvinna"]].map(([k, l]) => (
            <button key={k} onClick={() => setSex(sex === k ? null : k)} style={{
              minWidth: 132, padding: "13px 8px", borderRadius: 999, cursor: "pointer",
              fontFamily: HFONT, fontSize: 14.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: 1.6,
              border: `1.5px solid ${sex === k ? C.accent : "rgba(255,255,255,.75)"}`,
              background: "rgba(11,11,13,.35)", color: sex === k ? C.accentText : C.text,
            }}>{l}</button>
          ))}
        </div>
      </div>
      <div style={{ textAlign: "center", fontSize: 12.5, color: C.muted, marginTop: 12 }}>Styr kroppskartan och beräkningarna i appen.</div>

      <div style={{ padding: "26px 20px 0" }}>
        <div style={hdr(40)}>Träna.</div>
        <div style={hdr(40, C.accentText)}>Utvecklas.</div>
        <div style={hdr(40)}>Överträffa dig själv.</div>
        <div style={{ width: 62, height: 4, background: C.accent, margin: "20px 0 18px", borderRadius: 2 }} />
        <div style={{ fontSize: 15, color: C.text2, lineHeight: 1.75, maxWidth: 330 }}>
          Se vilka muskler som är återhämtade, vad de tål idag, och när nästa pass
          gör nytta. Byggt på vad du faktiskt loggar — inte på gissningar.
        </div>
      </div>

      <div style={{ display: "flex", margin: "30px 16px 0" }}>
        {[["body", "Muskelkarta", "Se återhämtning per muskelgrupp, inte bara en totalsiffra."],
          ["bars", "Veckovolym", "Vet när en muskel fått tillräckligt — och när det blir för mycket."],
          ["shield", "Ärliga siffror", "Saknas underlag säger appen det, i stället för att gissa."]].map(([ic, t, b], i) => (
          <div key={t} style={{ flex: 1, padding: "0 11px", borderLeft: i ? `1px solid ${C.border}` : "none", textAlign: "center" }}>
            <div style={{ height: 54, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <FeatureIcon name={ic} size={ic === "body" ? 30 : 38} accent={C.accent} />
            </div>
            <div style={{ ...hdr(13), letterSpacing: .9, margin: "9px 0 7px" }}>{t}</div>
            <div style={{ fontSize: 11.5, color: C.muted, lineHeight: 1.65 }}>{b}</div>
          </div>
        ))}
      </div>

      <div style={{ padding: "30px 20px 26px", marginTop: "auto" }}>
        <button onClick={() => onNext(sex)} style={btnPrimary}>Kom igång <span style={{ fontSize: 20 }}>→</span></button>
      </div>
    </div>
  );
}

/* ══════════ LÄGESVAL ══════════ */
// Får aldrig designas bort. Demo och verklig historik hålls åtskilda, och valet
// ska göras medvetet — inte glidas förbi.

function ModeChoice({ onPick }) {
  const legacy = legacyAvailable();
  return (
    <div style={{ padding: "44px 20px", minHeight: "100vh", background: C.bg }}>
      <div style={hdr(26)}>Hur vill du börja?</div>
      <div style={{ fontSize: 13.5, color: C.muted, margin: "10px 0 26px", lineHeight: 1.6 }}>
        Valet går att ändra senare, men lägena hålls helt åtskilda — exempeldata
        kan aldrig blandas in i din egen historik.
      </div>

      {[["real", "Riktig profil", "Appen startar tom och bygger allt på det du själv loggar."],
        ["demo", "Demo", "Fylld med exempeldata så du kan se hur appen fungerar. Inget av det är dina siffror."]].map(([m, t, b]) => (
        <button key={m} onClick={() => onPick(m)} style={{
          width: "100%", textAlign: "left", padding: 17, marginBottom: 11, borderRadius: 16,
          border: `1px solid ${C.border}`, background: C.card, color: C.text, cursor: "pointer",
        }}>
          <div style={{ ...hdr(15), color: C.accentText }}>{t}</div>
          <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.55, marginTop: 5 }}>{b}</div>
        </button>
      ))}

      {legacy && (
        <div style={{ marginTop: 20, padding: 15, borderRadius: 14, border: `1px dashed ${C.border}` }}>
          <div style={{ fontSize: 13, color: C.text, marginBottom: 5 }}>Data hittad från tidigare version</div>
          <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.55 }}>
            {legacy.sessions} loggade pass ligger kvar i den gamla appen. AP Body
            rör dem inte — överföringen byggs som ett eget, bekräftat steg.
          </div>
        </div>
      )}
    </div>
  );
}

/* ══════════ HEM ══════════ */

function Home({ sessions, activeProgram, onStart, onOpen, layout, nutRec, nudge, onAvfärda, onNudgeCta, mål, weights = [], mätningar = [], onMål, onVikt, sex = null }) {
  const now = Date.now();
  const { states } = useMemo(() => bodyState(sessions, now), [sessions.length]);
  // Readiness-siffran hämtas ur §13 (samma källa som coachen och progress-vyn),
  // så hela appen visar EN readiness — lastviktad, inte ett platt snitt.
  // EN readiness i hela appen, och nu med kosten inräknad. `nutRec` kommer
  // uppifrån så att hem, coach och framsteg matas med exakt samma ingredienser
  // — räknades den lokalt skulle vyerna kunna glida isär.
  const kropp = useMemo(
    () => coachFacts({ sessions, activeProgram, nutRec }, now).kropp,
    [sessions.length, nutRec]
  );
  const rd = kropp.readiness;
  // Beskedet läser hela historiken, inte bara kartan: vad du gjorde senast är
  // det som gör meningen ny från en dag till nästa.
  const besked = dagensBesked({ states, sessions, now });
  const nw = activeProgram ? nextWorkout(activeProgram, sessions) : null;
  const vecka = weekSessions(sessions, now).length;
  const senast = lastSessionLabel(sessions, now);
  const senasteVikt = (() => {
    const m = (mätningar || []).filter(x => x && x.kg != null).sort((a, b) => b.ts - a.ts)[0];
    if (m) return m.kg;
    const w = (weights || []).filter(x => x && x.kg != null).sort((a, b) => b.ts - a.ts)[0];
    return w ? w.kg : null;
  })();
  const osäkert = rd != null && sessions.length < 3;

  const datum = new Date(now).toLocaleDateString("sv-SE", { weekday: "long", day: "numeric", month: "long" });

  const mobil = layout.mobil;

  // Nyckeltalen och beskedet är samma innehåll i båda lägena — bara möblerat
  // olika. De ligger som funktioner för att slippa två kopior av samma JSX;
  // två kopior är hur en vy börjar glida isär.
  // EN plats, det mest angelägna vinner. En påminnelse som hänger på en
  // händelse just nu är mer relevant än dagens allmänna besked — och att lägga
  // den som ett EXTRA kort hade brutit hemskärmens scrollfrihet, som ligger på
  // marginalen redan. Samma slot, inget tillägg i höjd.
  // ── MÅLRADEN ─────────────────────────────────────────────────────────────
  // Låg med flit: hemvyn är låst till skärmhöjden och kartan är `flex: 1`, så
  // varje pixel här tas från kroppen. En rad räcker — målet ska synas, inte
  // förklaras. Utan mål är det en uppmaning, med mål ett läge.
  //
  // Den ligger UNDER kartan eftersom kroppen är gränssnittet: målet är vad
  // kroppen ska bli, och läses därför efter den, inte före.
  const MålRad = () => {
    const fokus = mål && mål.plan ? målfokus(coachFacts({ sessions, activeProgram, nutRec, weights, goal: mål }, now)) : null;
    const nästa = fokus && fokus.rader.length ? fokus.rader[0] : null;
    return (
      <button onClick={onMål} style={{
        width: "100%", display: "flex", alignItems: "center", gap: 10, flexShrink: 0,
        marginTop: 9, padding: "9px 12px", borderRadius: 12, cursor: "pointer",
        border: `1px solid ${mål ? C.border : C.accent}`,
        background: mål ? C.card2 : tint(.05), textAlign: "left",
      }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: HFONT, fontSize: 11, letterSpacing: .8, textTransform: "uppercase",
            color: mål ? C.muted : C.accentText }}>
            {mål ? mål.namn : "Sätt ett mål"}
          </div>
          <div style={{ fontSize: 12, color: C.text2, marginTop: 2, overflow: "hidden",
            textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {nästa || (mål ? "Öppna målresan" : "Coachen planerar träning, kost och vila mot ett datum")}
          </div>
        </div>
        <span style={{ color: mål ? C.muted : C.accentText, fontSize: 17, flexShrink: 0 }}>→</span>
      </button>
    );
  };

  const Besked = () => (nudge ? (
    <div style={{
      display: "flex", alignItems: "flex-start", gap: 10, flexShrink: 0,
      margin: mobil ? "8px 0 0" : "0 0 18px", padding: "11px 13px",
      borderRadius: 14, border: `1px solid ${C.recovering}`,
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, color: C.text, lineHeight: 1.5, textAlign: "left" }}>{nudge.text}</div>
        {nudge.cta && onNudgeCta && (
          <button onClick={onNudgeCta} style={{
            marginTop: 8, padding: "8px 13px", borderRadius: 999, minHeight: 44, cursor: "pointer",
            border: `1px solid ${C.accent}`, background: "transparent", color: C.accentText, fontSize: 12.5,
          }}>{nudge.cta}</button>
        )}
      </div>
      <button onClick={() => onAvfärda(nudge.id)} aria-label="Avfärda påminnelsen" style={{
        background: "none", border: "none", color: C.muted, fontSize: 19, cursor: "pointer",
        padding: "0 2px", minHeight: 44, flexShrink: 0,
      }}>×</button>
    </div>
  ) : (
    <div style={{ textAlign: "center", fontSize: besked.empty ? 15.5 : 17.5, fontWeight: 600, lineHeight: 1.4, margin: mobil ? "8px 4px 0" : "0 0 18px", color: C.text, flexShrink: 0 }}>
      {besked.text}
    </div>
  ));

  const Nyckeltal = ({ kompakt = false }) => (
    <div style={{ ...statRow, marginTop: kompakt ? 9 : (mobil ? 12 : 20), flexShrink: 0 }}>
      {[["Readiness", orDash(rd), osäkert ? "osäkert underlag" : null,
          rd == null ? C.muted : rd >= 76 ? C.ready : rd >= 56 ? C.recovering : C.critical, true],
        // VECKANS PASS UTGÅR I KOMPAKT LÄGE. Den är den minst brådskande av
        // de tre och siffran står redan i passfliken.
        ...(kompakt ? [] : [["Veckans pass", sessions.length ? vecka : DASH, null, C.text, false]]),
        // VIKTEN EN TRYCKNING FRÅN HEM. Den är det mest loggade efter set, men
        // låg fyra tryck bort: Framsteg → Utveckling → Kropp → Ny mätning.
        // "Senast" fick lämna plats — passdatumet står ändå i passlistan.
        ["Vikt", senasteVikt != null ? `${senasteVikt}` : DASH, senasteVikt != null ? "kg" : null, C.text, "vikt"]].map(([l, v, sub, col, tryckbar], i) => {
        const innehåll = (
          <>
            <div style={label()}>{l}</div>
            <div style={{ ...hdr(kompakt ? 17 : (mobil ? 19 : 21), col), marginTop: kompakt ? 1 : 3 }}>{v}</div>
            {sub && <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>{sub}</div>}
          </>
        );
        const stil = { ...statCell(i), padding: kompakt ? "7px 4px" : (mobil ? "10px 4px" : "14px 4px") };
        // Readiness är det enda talet som går att fråga varför. De andra två är
        // räknade fakta utan uppdelning — en knapp där hade lovat något som
        // inte finns.
        if (tryckbar === "vikt") return (
          <button key={l} onClick={onVikt} data-hem-vikt="1" aria-label="Logga vikt"
            style={{ ...stil, background: "none", cursor: "pointer", minHeight: 44, color: C.text }}>
            {innehåll}
            <div style={{ ...label(C.accentText), marginTop: 3, fontSize: 8 }}>Logga</div>
          </button>
        );
        return tryckbar ? (
          <button key={l} onClick={() => onOpen("readiness")} aria-label="Varför den här readiness-siffran?"
            style={{ ...stil, background: "none", cursor: "pointer", minHeight: 44, color: C.text }}>
            {innehåll}
            <div style={{ ...label(C.accentText), marginTop: 3, fontSize: 8 }}>Varför?</div>
          </button>
        ) : <div key={l} style={stil}>{innehåll}</div>;
      })}
    </div>
  );

  const Start = () => (
    <>
      <button onClick={activeProgram ? onStart : () => onOpen("program")} style={{ ...btnPrimary, marginTop: mobil ? 10 : 0, flexShrink: 0 }}>
        {!activeProgram ? "Välj program" : besked.empty ? "Starta första passet" : "Starta pass"}
        <span style={{ fontSize: 20 }}>→</span>
      </button>
      <div style={{ textAlign: "center", fontSize: 12, color: C.muted, marginTop: 7, flexShrink: 0 }}>
        {nw ? `Föreslaget: ${nw.workout.name}` : activeProgram ? "Inga pass kvar i veckan." : "Inget program valt än."}
      </div>
    </>
  );

  // ── MOBIL: en skärm, ingen scroll ────────────────────────────────────────
  // Höjden låses till skärmen minus bottennaven, och kartan är `flex: 1`.
  // Webbläsaren räknar då ut kartans höjd åt oss vid varje skärmstorlek —
  // säkrare än en pixelbudget som blir fel på nästa telefon.
  // TVÅ LÄGEN, INTE TRE — OCH SVEP I STÄLLET FÖR CYKEL.
  //
  // Tre lägen betydde att ett klick gick från minimerat till halvt till helt,
  // och man fick trycka två gånger för att se allt. Robert: kortet ska
  // "komma upp hela i stället för i två steg".
  //
  //   0  minimerat   handtag + startknapp        (~117 px)
  //   1  uppfällt    allt: mål, nyckeltal, besked
  //
  // Ett klick växlar mellan dem. Svep upp öppnar, svep ner stänger — samma
  // gest som i kart- och musikappar, och den som redan har kortet uppe ska
  // inte stänga det genom att svepa åt fel håll.
  const [kortläge, setKortläge] = useState(1);
  useEffect(() => { load("kortlage", 1).then(v => { if (v === 0 || v === 1 || v === 2) setKortläge(v); }); }, []);
  const sättKortläge = v => { setKortläge(v); save("kortlage", v); };
  const uppdraget = kortläge === 1;

  // SVEP. Vertikal rörelse över 40 px räknas; mindre är en darrning eller ett
  // klick som gled. Riktningen bestämmer, inte var man släpper: svep upp
  // öppnar alltid, svep ner stänger alltid.
  const svep = useRef(null);
  const svepStart = e => {
    const t = e.touches && e.touches[0];
    svep.current = t ? { y: t.clientY, tid: Date.now() } : null;
  };
  const svepSlut = e => {
    const s = svep.current; svep.current = null;
    if (!s) return;
    const t = e.changedTouches && e.changedTouches[0];
    if (!t) return;
    const d = s.y - t.clientY;
    if (Math.abs(d) < 40) return;      // för kort — låt klicket gälla i stället
    e.preventDefault();
    sättKortläge(d > 0 ? 1 : 0);
  };
  if (mobil) return (
    <div style={{
      padding: "12px 18px 8px", boxSizing: "border-box",
      height: UTAN_NAV,
      display: "flex", flexDirection: "column",
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
        <div style={{ minWidth: 0 }}>
          <AskrWordmark höjd={24} />
          <div style={{ fontSize: 11.5, color: C.muted, marginTop: 6, textTransform: "capitalize" }}>{datum}</div>
        </div>
        <button aria-label="Meny" onClick={() => onOpen("import")} style={{ background: "none", border: "none", padding: 10, cursor: "pointer", flexShrink: 0 }}>
          {[0, 1, 2].map(i => <div key={i} style={{ width: 21, height: 2, background: C.text, marginBottom: i < 2 ? 5 : 0 }} />)}
        </button>
      </div>

      {/* KARTAN TAR HELA YTAN, resten ligger ÖVER den.
          Förut delade kartan skärmen med fyra staplade element och fick
          hälften. Nu fyller den allt från header till nav, och startknappen
          med nyckeltalen ligger som ett kort ovanpå nederkanten.

          Ingen bakgrund, ingen ljuskägla, ingen platta. Kroppen står mot
          svärtan och det enda som lyser är muskler med faktiskt underlag. */}
      <div style={{ position: "relative", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
        <BodyMap2 muscleStates={states} onSelect={id => onOpen("muskel:" + id)} sex={sex}
          fyll enVy legend={false} kompakt={layout.kompaktNyckel} />

        {/* KORTET. Det som alltid syns är beslutet — starta pass — och
            readiness. Resten når man genom att dra upp, för det är sådant man
            läser ibland, inte varje gång.

            Bakgrunden är nästan ogenomskinlig med oskärpa: figurens ben syns
            svagt igenom, så man förstår att kortet ligger ÖVER kartan och går
            att flytta. Helt täckt hade sett ut som en vägg. */}
        <div
          onClick={() => sättKortläge(kortläge === 1 ? 0 : 1)}
          onTouchStart={svepStart}
          onTouchEnd={svepSlut}
          data-hemkort="1" data-kortlage={kortläge} role="button" tabIndex={0}
          aria-expanded={uppdraget}
          aria-label={uppdraget ? "Visa bara kroppen" : "Visa mål, nyckeltal och besked"}
          onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sättKortläge(kortläge === 1 ? 0 : 1); } }}
          style={{
            // Kortet får inte täcka figurens fötter helt. -8 lät det gå
            // utanför skärmkanten; 0 låter det sluta där navigationen börjar.
            position: "absolute", left: -18, right: -18, bottom: 0,
            padding: "10px 18px 12px",
            borderRadius: "20px 20px 0 0",
            border: `1px solid ${C.border}`, borderBottom: "none",
            background: "rgba(14,14,14,0.93)", backdropFilter: "blur(14px)",
            cursor: "pointer", transition: "transform 220ms cubic-bezier(.2,.8,.2,1)",
            maxHeight: "72%", overflowY: uppdraget ? "auto" : "hidden",
          }}>
          {/* Draghandtaget säger att kortet går att flytta. Utan det ser en
              rundad kant bara ut som en kant. */}
          <div aria-hidden style={{
            width: 38, height: 4, borderRadius: 999, background: C.border,
            margin: "0 auto 12px",
          }} />

          {/* UTAN MÅL SYNS MÅLRADEN ALLTID.
              Målet driver hela appen — coachens rekommendation, delmålen,
              kostplanen. Att gömma "Sätt ett mål" bakom en dragning för den
              som ännu inte satt ett är att gömma nästa steg. Verifieraren
              fångade det: "målraden syns direkt på hemvyn utan mål".

              MED mål satt räcker det i uppfällt läge: då är det en statusrad
              man läser ibland, inte en uppmaning. */}
          {/* ALLT I ETT STEG.
              Förut kom nyckeltalen i mellanläget och målet först i det tredje —
              man fick trycka två gånger för att se allt. Nu är kortet antingen
              minimerat (handtag + startknapp) eller helt uppe.

              Nyckeltalen är STATUS, inte handling: readiness syns redan som
              färg på kroppen ovanför. Därför ligger de i det uppfällda läget,
              inte i det minimerade. */}
          {uppdraget && <MålRad />}

          <Start visaFörslag={uppdraget} />

          {uppdraget && (
            <>
              <Nyckeltal kompakt />
              <div style={{ marginTop: 14 }}><Besked /></div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  // ── DESKTOP: kartan får ytan, besluten står bredvid ───────────────────────
  return (
    <div style={{ padding: "8px 0 40px" }}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.05fr) minmax(0,.95fr)", gap: 48, alignItems: "center", minHeight: "72vh" }}>
        <div style={{ display: "flex", flexDirection: "column", height: "76vh", minHeight: 460 }}>
          <BodyMap2 muscleStates={states} onSelect={id => onOpen("muskel:" + id)} sex={sex} fyll />
        </div>
        <div>
          <div style={{ ...label(C.accentText), marginBottom: 10 }}>Idag</div>
          <div style={{ ...hdr(30), marginBottom: 16, textTransform: "capitalize" }}>{datum}</div>
          <MålRad />
          <Besked />
          <Start />
          <Nyckeltal />
        </div>
      </div>
    </div>
  );
}

/* ══════════ APP ══════════ */

/**
 * TONAR IN VYN VID FLIKBYTE.
 *
 * Allt hoppade: man tryckte på en flik och nästa vy fanns bara där. Skillnaden
 * mellan "fungerar" och "känns dyrt" ligger ofta i 170 ms.
 *
 * key={flik} tvingar React att montera om vid varje byte, så animationen
 * startar på nytt. Utan det körs den bara första gången.
 *
 * askrIn fanns definierad i design.js men användes INGENSTANS — rörelsen var
 * planerad men aldrig inkopplad. prefers-reduced-motion nollar den, vilket
 * KEYFRAMES redan sköter globalt.
 *
 * Vyerna sätter egen höjd via flex; omslaget måste därför ärva den, annars
 * kollapsar hemvyns karta.
 */
function Flikbyte({ flik, children }) {
  return (
    <div key={flik} style={{
      animation: "askrIn 170ms cubic-bezier(.2,.8,.2,1)",
      display: "flex", flexDirection: "column", flex: 1, minHeight: 0,
    }}>
      {children}
    </div>
  );
}

export function Atlas2() {
  // ── LAGRING: async hydrering ──────────────────────────────────────────────
  // store.load/save är asynkrona (förberedelse för enhetssynk). Tillståndet kan
  // därför inte längre initieras synkront ur load() — det hydreras EN gång efter
  // montering. Alla hooks MÅSTE ligga före de villkorade returerna nedan (React
  // räknar hooks per render; en useState efter en return ger error #310).
  const [hydrated, setHydrated] = useState(false);
  const [step, setStep] = useState("start");
  const [mode, setMode] = useState(null);
  const [profile, setProfile] = useState({});
  // KÖNET LÄSES UR PROFILEN, det lagras inte separat.
  //
  // Tidigare fanns ett eget `sex`-state som bara sattes vid hydrering och i
  // onboardingen. Profilarket skriver `profile.sex` utan att röra det, så den
  // som bytte kön där fick rätt värde sparat men FEL figur på kartan — ända
  // tills appen laddades om. Ett värde på två ställen glider isär.
  const sex = profile.sex || null;
  const [sessions, setSessions] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [activeProgramId, setActiveProgramId] = useState(null);
  const [weights, setWeights] = useState([]);
  // Kroppsmätningar med fler fält än vikt (kroppsfett, muskel, visceralt).
  // Egen nyckel: weights är { ts, kg } och läses av coach, framsteg och
  // backup — att bygga om den formen skulle tyst skriva om historik.
  const [mätningar, setMätningar] = useState([]);
  // Hälsodagar ur klock-export: sömn, vilopuls, HRV. Egen lista, inte ett fält
  // på mätningarna — en vägning är en tidpunkt, en natt är ett dygn.
  const [hälsa, setHälsa] = useState([]);
  const sättHälsa = f => setHälsa(xs => { const ny = typeof f === "function" ? f(xs) : f; save("halsa", ny); return ny; });
  // Förvald grupp när övningsbanken öppnas från muskelgruppsvyn.
  const [bankGrupp, setBankGrupp] = useState(null);
  // Vilken underflik Utveckling ska öppna på. Hem → vikt sätter "kropp".
  const [utvecklingsflik, setUtvecklingsflik] = useState(null);
  // Listan övningssidan kom ifrån, så nästa/föregående kan bläddra i den —
  // samma mönster som passets Nästa övning.
  const [ovningsLista, setOvningsLista] = useState(null);
  const sättMätningar = f => setMätningar(xs => {
    const ny = typeof f === "function" ? f(xs) : f;
    save("matningar", ny);
    // VIKTEN MÅSTE NÅ weights, annars ser resten av appen den aldrig.
    // `mätningar` bär kg tillsammans med fett och muskel; `weights` är den
    // enkla formen profilen, coachen, framstegsvyn, målplanen och backupen
    // läser. Utan den här raden loggade man sin vikt och "Om dig" visade
    // fortfarande streck.
    setWeights(w => {
      const uppd = vikterUrMätningar(w, ny);
      save("weights", uppd);
      return uppd;
    });
    return ny;
  });
  const [live, setLive] = useState(null);   // pågående pass; persisteras av WorkoutView
  const [foodLog, setFoodLog] = useState([]);
  const [mål, setMål] = useState(null);
  const [nutritionTargets, setNutritionTargets] = useState(null);
  // Rena UI-tillstånd (lagras inte).
  const [sheet, setSheet] = useState(null);
  const [flik, setFlik] = useState("hem");
  // Målradens klick: finns ett mål öppnas målresan, annars startas intervjun i
  // coachvyn. Signalen kvitteras av CoachView så den bara utlöses en gång —
  // annars skulle intervjun startas om varje gång man återvänder till fliken.
  const [autoIntervju, setAutoIntervju] = useState(false);
  const [klart, setKlart] = useState(null);
  // NY VERSION PUBLICERAD — ladda om själv, utom mitt i ett pass.
  //
  // Testare ska ligga på samma version som utvecklaren utan att behöva göra
  // något. Kravet krockar med ett annat: att aldrig kasta bort loggade set. En
  // omladdning mitt i ett pass tar användaren tillbaka till hemvyn, och även om
  // passet ligger kvar i atlas.v3.live känns det som att appen tappade det.
  //
  // Därför två utfall av samma händelse: pågår inget pass laddas appen om direkt
  // och tystnaden är hela poängen — testaren märker aldrig att något hände. Står
  // ett pass eller ett kvitto uppe visas raden i stället och användaren avgör.
  const [nyVersion, setNyVersion] = useState(false);
  const [nyVersionRad, setNyVersionRad] = useState(false);
  // Layoutläget är en hook och MÅSTE ligga före de villkorade returerna nedan.
  const layout = useLayout();

  useEffect(() => {
    const på = () => setNyVersion(true);
    window.addEventListener("atlas:update-ready", på);
    return () => window.removeEventListener("atlas:update-ready", på);
  }, []);

  // Egen effekt, inte inbakad i lyssnaren ovan: lyssnaren registreras en gång
  // och skulle då läsa `live` och `klart` ur en stängning från första rendret —
  // alltid null. Beslutet måste tas när händelsen inträffar, med färska värden.
  useEffect(() => {
    if (!nyVersion) return;
    if (live || klart) { setNyVersionRad(true); return; }
    // SPÄRR MOT OMLADDNINGSSNURRA. Normalt kan den inte uppstå: efter en
    // omladdning styr den nya versionen och `updatefound` slutar utlösas. Men
    // om installationen faller om och om igen skulle varje återkomst till
    // appen ge en ny omladdning, och appen vore obrukbar. En omladdning per
    // flik räcker; därefter får raden ta över.
    let redanLaddat = false;
    try { redanLaddat = sessionStorage.getItem("atlas.uppdaterad") === "1"; } catch (e) { /* privat läge */ }
    if (redanLaddat) { setNyVersionRad(true); return; }
    try { sessionStorage.setItem("atlas.uppdaterad", "1"); } catch (e) { /* privat läge */ }
    window.location.reload();
  }, [nyVersion, live, klart]);

  // Kostens påverkan på readiness. Grindad på loggens tillförlitlighet — med
  // för få loggade dagar går det inte att skilja en vana från en tillfällighet,
  // och då lämnas faktorn utanför i stället för att gissa. Samma hållning som
  // gamla appen: opt-in och logg-bekräftad.
  // Händelsedrivna påminnelser. Avfärdanden lagras per HÄNDELSE (id:t bär
  // passets id), så ett "nej tack" gäller det passet — inte påminnelsen för
  // all framtid.
  const [avfärdade, setAvfärdade] = useState({});
  // Dagliga tillskott: vad användaren tar (på profilen) och vad som bockats
  // av per dag. Kryssrutor, inte alarm — kunskapsbanken säger att det är det
  // dagliga intaget över tid som räknas, inte klockslaget.
  const [suppLog, setSuppLog] = useState([]);
  // Egna recept. Samma form som bankens, så de fungerar överallt bankens gör.
  const [egnaRecept, setEgnaRecept] = useState([]);
  // Skafferiet: livsmedel användaren själv sparat. Söks tillsammans med
  // Livsmedelsverkets bank i Logga-fliken.
  const [skafferi, setSkafferi] = useState([]);
  const sättSkafferi = f => setSkafferi(xs => {
    const ny = typeof f === "function" ? f(xs) : f;
    save("skafferi", ny);
    return ny;
  });
  // Sparas vid ändring, som resten av appen — inte via effekt. En effekt skulle
  // skriva tomma listan över den sparade under hydreringen.
  const sättEgnaRecept = f => setEgnaRecept(xs => {
    const ny = typeof f === "function" ? f(xs) : f;
    save("egnaRecept", ny);
    return ny;
  });
  // Pass som legat öppet för länge — visas som fråga, inte som pågående.
  const [övergivet, setÖvergivet] = useState(null);
  // Sätts när användaren valt "Spara det som loggades" — WorkoutView avslutar då
  // passet direkt i stället för att visa det som pågående.
  const [avslutaDirekt, setAvslutaDirekt] = useState(false);
  // Vilket pass som är uppfällt i passvyn. Ett tryck visar innehållet; att
  // starta kräver ett andra, uttryckligt tryck.
  const [förhandsvisat, setFörhandsvisat] = useState(null);
  const bockaSupp = id => setSuppLog(l => {
    const ny = pruneLog(toggleToday(l, id));
    save("supplementLog", ny);
    return ny;
  });
  const nudge = useMemo(() => {
    // Frånvaro-nudgen behöver readiness per muskel: "4 dagar sedan senaste
    // passet, quadriceps och bröst är återhämtade". Utan muscleStates
    // triggar den aldrig — vilket är rätt, inte fel: hellre tyst än gissning.
    const muscleStates = sessions.length ? bodyState(sessions, Date.now()).states : null;
    // MÅLET MATAS IN HÄR. Utan det vet påminnelserna bara vad kroppen tål —
    // inte vart du är på väg. `goal` och `weights` är allt motorn behöver;
    // avvikelserna räknar den via samma `planLäge` som coachvyn använder.
    const alla = buildNudges({ sessions, foodLog, nutritionTargets, muscleStates, goal: mål, weights });
    return activeNudges(alla, avfärdade)[0] || null;
  }, [sessions, foodLog, nutritionTargets, avfärdade, mål, weights]);
  // Varje nudge säger vart dess knapp ska. Protein → mat, rekord → utveckling,
  // frånvaro → pass. Förut gick alla till mat, eftersom protein var den enda.
  const nudgeCta = () => {
    const vart = nudge && nudge.ctaMål;
    if (vart === "utveckling") { setUtvecklingsflik("styrka"); setFlik("utveckling"); }
    else if (vart === "pass") setFlik("pass");
    else if (vart === "program") setSheet("program");
    else if (vart === "ovningar") setSheet("muskelgrupper");
    // Vikten loggas i Utveckling → Kropp, samma väg som hemvyns viktruta.
    else if (vart === "vikt") { setUtvecklingsflik("kropp"); setFlik("utveckling"); }
    else if (vart === "mal") setSheet("mal");
    else setFlik("mat");
  };
  const avfärda = id => setAvfärdade(d => {
    const ny = pruneDismissed({ ...d, [id]: Date.now() });
    save("nudgesDismissed", ny);
    return ny;
  });

  // PROFILEN SOM MOTORERNA SER DEN.
  //
  // v3 lagrar `sex`, men bodyfat.js och mikronäringsreferenserna läser
  // `gender` — en kvinna fick därför manliga referensvärden i tysthet
  // (`profile.gender || "male"`). Normaliseringen är bron, och den sitter HÄR
  // så att ingen vy kan glömma den: allt nedströms får den härledda formen,
  // vikten hämtad ur den loggade vikthistoriken.
  //
  // MÅSTE stå före nutRec: den läser profilN, och en const i TDZ ger
  // "Cannot access before initialization" — inte undefined. Ordningen är alltså
  // inte kosmetisk.
  const profilN = useMemo(() => normaliseraProfil(profile, { weights }), [profile, weights]);

  const loggTillit = useMemo(() => logReliability(foodLog), [foodLog]);
  const nutRec = useMemo(
    () => (loggTillit.reliable
      ? nutritionRecoveryModifier({ foodLog, nutritionTargets, profile: profilN })
      : { mod: 0, factors: [] }),
    [foodLog, nutritionTargets, profilN, loggTillit.reliable]
  );


  // Profiländringar från vyerna (t.ex. tonläget i matakuten) skrivs igenom till
  // lagringen med en gång; annars överlever de inte en omladdning.
  const uppdatera = uppd => setProfile(p => {
    const ny = typeof uppd === "function" ? uppd(p) : uppd;
    save("profile", ny);
    return ny;
  });

  const ändraSupp = id => uppdatera(p => {
    const nu = p.supplements || [];
    return { ...p, supplements: nu.includes(id) ? nu.filter(x => x !== id) : [...nu, id] };
  });

  useEffect(() => {
    let alive = true;
    (async () => {
      const [m, prof, sess, progs, apid, w, lv, fl, g, nt, nd, sl, egna, skaff, mät, hälsoLista] = await Promise.all([
        load("mode", null), load("profile", {}), load("sessions", []), load("programs", []),
        load("activeProgramId", null), load("weights", []), load("live", null),
        load("foodLog", []), load("goal", null), load("nutritionTargets", null),
        load("nudgesDismissed", {}), load("supplementLog", []), load("egnaRecept", []),
        load("skafferi", []), load("matningar", []), load("halsa", []),
      ]);
      if (!alive) return;
      const p = prof || {};
      // Synk-form: hämta identitet och migrera in id/userId/deviceId/updatedAt på
      // befintlig data. Idempotent — körs vid varje boot utan att ändra något
      // andra gången. Skrivvägens save-effekter stämplar sedan nya poster.
      const idn = await identitet();
      if (!alive) return;
      const migr = migrera({ sessions: sess, weights: w, foodLog: fl, goal: g }, idn);
      setMode(m); setProfile(p);
      setSessions(migr.sessions); setPrograms(progs); setActiveProgramId(apid);
      setEgnaRecept(Array.isArray(egna) ? egna : []);
      setSkafferi(Array.isArray(skaff) ? skaff : []);
      const mätLista = Array.isArray(mät) ? mät : [];
      setMätningar(mätLista);
      setHälsa(Array.isArray(hälsoLista) ? hälsoLista : []);
      // Vägningar som loggades innan de två listorna kopplades ihop ligger bara
      // i `matningar`. Slås de in här blir de synliga för profilen och coachen
      // utan att användaren behöver göra om något. Sparas bara när det faktiskt
      // tillkom något — annars skrivs lagringen vid varje start.
      const vikter = vikterUrMätningar(migr.weights, mätLista);
      if (vikter.length !== (migr.weights || []).length) save("weights", vikter);
      setWeights(vikter); setFoodLog(migr.foodLog); setMål(migr.goal); setNutritionTargets(nt);

      // ÖVERGIVET PASS: fråga i stället för att tyst räkna vidare.
      //
      // Ett pass som startats och lämnats ligger kvar i lagringen. Förut
      // återupptogs det utan ett ord, med klockan fortfarande igång — Robert såg
      // "PASSTID 9746 min", nästan sju dygn.
      //
      // Gränsen är åtta timmar från sista aktivitet. Under den kan man rimligen
      // ha lagt ifrån sig telefonen mitt i ett pass; över den har man gått hem.
      // Passet raderas ALDRIG automatiskt — det kan innehålla riktiga set som
      // användaren vill ha kvar.
      if (lv) {
        const sista = (lv.items || []).reduce((max, x) =>
          (x.loggade || []).reduce((m, l) => (l.ts && l.ts > m ? l.ts : m), max), 0) || lv.startad || 0;
        // TVÅ GRÄNSER, för två olika situationer.
        //
        // Har man loggat set är passet igång på riktigt: åtta timmar, så att
        // man kan lägga ifrån sig telefonen mitt i ett pass utan att bli
        // avbruten av en fråga.
        //
        // Har man INTE loggat något är det inte ett pass man är mitt i — det är
        // ett man startat och glömt. Robert såg "PASSTID 3 tim, 0 av 15 set"
        // och kom inte åt passlistan, eftersom ett pågående pass tar över hela
        // vyn. En timme räcker där: ett pass utan ett enda set efter en timme
        // har ingen pågår-karaktär kvar.
        const harSet = (lv.items || []).some(x => (x.loggade || []).length > 0);
        const gräns = (harSet ? 8 : 1) * 3600e3;
        if (sista && Date.now() - sista > gräns) setÖvergivet(lv);
        else setLive(lv);
      }
      // Städa avfärdanden vid boot — annars växer listan med id:n som aldrig
      // kan återkomma, eftersom de bär passets id.
      setAvfärdade(pruneDismissed(nd || {}));
      setSuppLog(pruneLog(sl || []));
      // step sätts EFTER laddningen så en befintlig användare aldrig blinkar
      // förbi onboarding innan lagringen hunnit läsas.
      setStep(m ? "app" : "start");
      setHydrated(true);
    })();
    return () => { alive = false; };
  }, []);

  // Persistens — gatad på `hydrated` så att de tomma start-defaulterna ALDRIG
  // skriver över lagrad data innan den hunnit läsas in. Poster (pass, vikt,
  // matlogg, mål) stämplas på vägen ut så att NYA poster får synkfälten; redan
  // stämplade rörs inte (stämplingen är idempotent).
  const idn = identitetSync();
  useEffect(() => { if (hydrated) save("sessions", stämplaLista(sessions, "session", idn)); }, [hydrated, sessions]);
  useEffect(() => { if (hydrated) save("programs", programs); }, [hydrated, programs]);
  useEffect(() => { if (hydrated) save("activeProgramId", activeProgramId); }, [hydrated, activeProgramId]);
  useEffect(() => { if (hydrated) save("weights", stämplaLista(weights, "weight", idn)); }, [hydrated, weights]);
  useEffect(() => { if (hydrated) save("goal", mål ? stämplaPost(mål, "goal", idn) : mål); }, [hydrated, mål]);
  useEffect(() => { if (hydrated) save("foodLog", stämplaLista(foodLog, "food", idn)); }, [hydrated, foodLog]);
  useEffect(() => { if (hydrated) save("nutritionTargets", nutritionTargets); }, [hydrated, nutritionTargets]);

  // ── OS-bakåtknappen mot webbhistoriken ────────────────────────────────────
  // popstate-lyssnaren läser HELA navigeringen (step/flik/sheet) ur en ref så att
  // den alltid ser aktuellt tillstånd utan att bindas om vid varje byte.
  const navRef = useRef({ step, sheet, flik });
  useEffect(() => { navRef.current = { step, sheet, flik }; }, [step, sheet, flik]);

  // EN enda vaktpost i historiken hålls så länge vi är i ett "guardat" steg
  // (onboarding "mode" eller appen). `guardRef` speglar om vaktposten ligger
  // uppe. Fram-och-tillbaka mellan flikar bygger ALDRIG upp historik — bakåt
  // behöver aldrig tryckas tio gånger för att komma ut.
  const guardRef = useRef(false);
  const tryckVakt = () => { window.history.pushState({ askr: true }, ""); guardRef.current = true; };

  // Lägg vaktposten när vi kliver in i ett guardat steg (mode/app) och den inte
  // redan finns. "start" är oguardat — där ska bakåt lämna appen direkt.
  useEffect(() => {
    if ((step === "mode" || step === "app") && !guardRef.current) tryckVakt();
  }, [step]);

  // Lyssnaren registreras EN gång för hela livscykeln (onboarding → app).
  useEffect(() => {
    const onPop = () => {
      guardRef.current = false;   // webbläsaren har just poppat vår vaktpost
      const åtgärd = backAction(navRef.current);
      if (åtgärd === "stäng-ark") { setSheet(null); tryckVakt(); }
      else if (åtgärd === "till-hem") {
        // Behåller live-passet (ligger kvar i state och atlas.v3.live) — detta
        // pausar ett pågående pass i stället för att kasta det.
        setFlik("hem"); tryckVakt();
      } else if (åtgärd === "till-start") {
        // Backa ett onboarding-steg. "start" är oguardat → ingen ny vaktpost;
        // nästa bakåt lämnar appen.
        setStep("start");
      } else {
        // Lämna appen. Vaktposten är redan borttagen av webbläsaren, så ett extra
        // steg bakåt tar oss ut.
        window.history.back();
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Global a11y-CSS, injiceras en gång i head:
  //  · Synlig tangentbordsfokus GENOMGÅENDE (även onboarding-skärmarna, som
  //    ligger utanför app-roten). :focus-visible → bara vid tangentbord, inte
  //    musklick, så accenten inte blinkar vid varje tap.
  //  · prefers-reduced-motion: nollar transitions/animationer för den som bett
  //    om mindre rörelse. `!important` krävs för att slå inline-transitions
  //    (t.ex. vilo-ringen och startbildens bredd).
  useEffect(() => {
    const ID = "askr-a11y";
    if (document.getElementById(ID)) return;
    const st = document.createElement("style");
    st.id = ID;
    st.textContent =
      `:focus-visible{outline:2px solid ${C.accent};outline-offset:2px;border-radius:6px}` +
      `@media (prefers-reduced-motion:reduce){*{animation-duration:.001ms !important;animation-iteration-count:1 !important;transition-duration:.001ms !important;scroll-behavior:auto !important}}`;
    document.head.appendChild(st);
  }, []);

  // ── Ark som dialog: fokus in vid öppning + Escape stänger ─────────────────
  // Tillgänglighet: ett öppet ark ska ta emot fokus (skärmläsare/tangentbord)
  // och gå att stänga med Escape, inte bara med bakgrundsklick (som kräver mus).
  const arkRef = useRef(null);
  useEffect(() => {
    if (!sheet) return;
    if (arkRef.current) { try { arkRef.current.focus(); } catch (e) {} }
    const onKey = e => { if (e.key === "Escape") setSheet(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet]);

  const activeProgram = programs.find(p => p.id === activeProgramId && !p.archived) || null;

  // EN readiness i hela appen — samma §13-källa som hemvyn och coachen.
  // Programförslaget läser den för att kunna föredra färre dagar när kroppen
  // ligger lågt; räknades den lokalt skulle två vyer kunna visa olika tal.
  //
  // MÅSTE stå EFTER activeProgram: const i TDZ ger "Cannot access before
  // initialization", inte undefined. Samma fälla som profilN/nutRec.
  const öppnaMål = () => {
    if (mål) { setSheet("mal"); return; }
    setAutoIntervju(true);
    setFlik("coachen");
  };

  const readinessNu = useMemo(
    () => coachFacts({ sessions, activeProgram, nutRec }).kropp.readiness,
    [sessions.length, activeProgram, nutRec]
  );
  // Läsbar etikett för arket (aria-label på dialogen).
  const arkEtikett = s =>
    s === "readiness" ? "Din readiness"
    : s === "profil" ? "Om dig" : s === "mal" ? "Målresa" : s === "kost" ? "Näringsmål" : s === "ovningar" ? "Övningar" : s === "maskiner" ? "Maskiner" : s === "muskelgrupper" ? "Muskelgrupper" : s === "feedback" ? "Feedback" : String(s).startsWith("ovning:") ? "Övning" : s === "kunskap" ? "Kunskap" : s === "utveckling" ? "Utveckling" : s === "fordelning" ? "Muskelfördelning"
    : s === "import" ? "Historik"
    : s === "program" ? "Program" : (typeof s === "string" && s.startsWith("muskel:")) ? "Muskeldetalj"
    : (typeof s === "string" && s.startsWith("pass:")) ? "Redigera pass" : "Ark";

  const pickMode = m => {
    setMode(m); save("mode", m);
    // Demo seedar allt; verklig profil startar TOM. Ingen fixtur läcker in.
    setSessions(m === "demo" ? DEMO_SESSIONS.slice() : []);
    setPrograms(m === "demo" ? DEMO_PROGRAMS.slice() : []);
    setActiveProgramId(m === "demo" ? DEMO_PROGRAM.id : null);
    setStep("app");
  };

  // Kort laddskärm tills lagringen hydrerats — annars skulle en befintlig
  // användare se onboarding blinka förbi innan datan lästs in.
  if (!hydrated) return (
    <div style={{ minHeight: "100vh", background: C.bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <AskrWordmark höjd={30} />
    </div>
  );
  if (step === "start") return <Start onNext={(s) => { const p = { ...profile, sex: s }; setProfile(p); save("profile", p); setStep("mode"); }} />;
  if (step === "mode") return <ModeChoice onPick={pickMode} />;

  /**
   * Startar ett pass. Utan argument tas det som står på tur.
   *
   * `pass` gör det möjligt att välja ett ANNAT pass i programmet. Förut fanns
   * bara "Starta pass" och appen bestämde vilket — ett program med Pass A och B
   * visade bara "Nästa: Pass A", och B gick inte att nå. Man kunde varken se
   * vad som ingick eller köra i en annan ordning än den appen räknat fram.
   */
  const startaPass = (pass) => {
    if (live) { setFlik("pass"); return; }        // återuppta i stället för att kasta
    if (!activeProgram) { setSheet("program"); return; }
    // VAKTA MOT KLICK-EVENTET. `onClick={startaPass}` skickar med Reacts
    // SyntheticEvent som första argument, och utan den här kontrollen tolkades
    // det som ett valt pass — buildLive fick ett event i stället för ett
    // träningspass och renderade tomt. Skärmen blev blank så när som på
    // bottennavet, utan felmeddelande.
    const ärPass = pass && typeof pass === "object" && Array.isArray(pass.exercises);
    const valt = ärPass ? pass : (nästaPass(activeProgram, sessions) || {}).workout;
    if (!valt) return;
    setLive(buildLive(activeProgram, valt, sessions));
    setSheet(null);
    setFlik("pass");
  };

  /**
   * STARTAR ETT FRITT PASS ur valda övningar — utan program.
   *
   * Ett program är rätt när man följer en plan, men ibland går man till gymmet
   * och tar det som är ledigt, eller kör bara en enda övning. Utan den här
   * vägen tvingades man skapa ett program för att logga ett pass, och då
   * loggade man inte alls.
   *
   * Passet byggs med samma buildLive som ett programpass, så progression,
   * viktförslag och muskellast räknas identiskt. Skillnaden är bara att
   * programmet är null — och det får inte läcka: DoneView och statistiken
   * måste tåla ett pass utan program.
   *
   * 3x8 är förvalet. Den som mixar fritt vill komma igång, inte fylla i ett
   * formulär; set och reps går att ändra i passvyn som vanligt.
   */
  /**
   * TOMT PASS — övningarna väljs efterhand.
   *
   * Skiljer sig från fritt pass, där man plockar allt i förväg. På gymmet vet
   * man ofta inte: man tar det som är ledigt och bestämmer nästa övning när
   * den förra är klar.
   *
   * Passet byggs med samma buildLive, bara utan övningar. Progression och
   * muskellast räknas identiskt när övningarna väl läggs till.
   */
  const startaTomtPass = () => {
    setLive(buildLive(null, { name: "Fritt pass", exercises: [] }, sessions));
    setSheet(null);
    setFlik("pass");
  };

  /**
   * Lägger till en övning i ett PÅGÅENDE pass.
   *
   * Går till samma övningsbank som fritt pass, men i stället för att starta
   * ett nytt pass fylls det som redan är igång på. Loggade set rörs inte.
   */
  const läggTillÖvningIPass = exIds => {
    // VILLKORET FÅR INTE LÄSA `live` FRÅN STÄNGNINGEN.
    //
    // Arket renderas i samma träd som passet; funktionen skapades i en render
    // där live kunde vara null, och `!live` slog då ut hela tillägget tyst —
    // övningen försvann utan felmeddelande. setLive får i stället avgöra
    // utifrån det AKTUELLA värdet.
    if (!exIds || !exIds.length) return;
    // buildLive bygger items med progression, viktförslag och muskellast. Att
    // återanvända den för de nya övningarna ger exakt samma behandling som om
    // de stått i passet från början — en övning tillagd mitt i passet ska inte
    // vara en andra klassens post.
    const tillägg = buildLive(null, {
      name: "tillägg",
      exercises: exIds.map(id => ({ exId: id, sets: 3, repMin: 6, repMax: 12, restSec: 90 })),
    }, sessions);
    setLive(l => (l ? { ...l, items: [...l.items, ...tillägg.items] } : l));
    setSheet(null);
    setFlik("pass");
  };

  const startaFrittPass = exIds => {
    if (!exIds || !exIds.length) return;
    const workout = {
      name: exIds.length === 1 ? "Fritt pass" : "Fritt pass",
      exercises: exIds.map(id => ({ exId: id, sets: 3, repMin: 6, repMax: 12, restSec: 90 })),
    };
    setLive(buildLive(null, workout, sessions));
    setSheet(null);
    setFlik("pass");
  };

  const vy = () => {
    if (klart) return (
      <DoneView resultat={klart} sessions={sessions}
        // Svaret på varför-frågan sparas på passet självt. replaceSession bumpar
        // updatedAt men behåller id — synken ska se en ÄNDRING, inte en ny post.
        onReason={uppdaterat => setSessions(s => replaceSession(s, uppdaterat))}
        onHome={() => { setKlart(null); setFlik("hem"); }}
        // SPARA ÄNDRADE ÖVNINGAR. Ett inbyggt program rörs aldrig — det
        // kopieras till ett eget som blir aktivt. Historiken pekar på
        // programId + workoutId, och kopian får nya id:n, så progressionen
        // startar om för den. Det är priset för att inte skriva över ett
        // program andra också använder.
        ändrat={!!(klart && klart.live && activeProgram && passetÄndrat(klart.live, activeProgram))}
        passnamn={klart && klart.live ? klart.live.namn : ""}
        // Målet, vikterna och programmet matar kvittots målrad. Utan dem kan
        // den bara räkna veckans pass — och utan program inte ens det.
        mål={mål} weights={weights} activeProgram={activeProgram}
        onSparaÄndring={() => {
          if (!klart || !klart.live || !activeProgram) return;
          if (ärInbyggt(activeProgram)) {
            const kopia = sparaPassTillProgram(klart.live, kopieraSomEget(activeProgram));
            setPrograms(ps => [...ps, kopia]);
            setActiveProgramId(kopia.id);
          } else {
            setPrograms(ps => ps.map(x => x.id === activeProgram.id ? sparaPassTillProgram(klart.live, x) : x));
          }
        }} />
    );
    if (flik === "pass") {
      // ÖVERGIVET PASS — fråga innan något händer.
      //
      // Tre svar, och alla tre är riktiga. "Fortsätt" behåller passet som det
      // är. "Spara" avslutar det med den tid som faktiskt loggades, inte den tid
      // det legat öppet. "Kasta" raderar — men bara efter att användaren sett
      // hur många set som står på spel, och aldrig automatiskt.
      if (övergivet) {
        const antalSet = (övergivet.items || []).reduce((n, x) => n + (x.loggade || []).length, 0);
        const sedan = Math.round((Date.now() - (övergivet.startad || Date.now())) / 3600e3);
        return (
          <div style={{ padding: "28px 20px 72px" }}>
            <div style={label(C.recovering)}>Oavslutat pass</div>
            <div style={{ ...hdr(20), marginTop: 8 }}>{övergivet.namn}</div>
            <div style={{ fontSize: 13.5, color: C.text2, lineHeight: 1.6, marginTop: 12 }}>
              Startades för {sedan < 48 ? `${sedan} timmar` : `${Math.round(sedan / 24)} dygn`} sedan
              och avslutades aldrig. {antalSet
                ? `${antalSet} ${antalSet === 1 ? "set är" : "set är"} loggade.`
                : "Inga set hann loggas."}
            </div>
            <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.6, marginTop: 10 }}>
              Sparar du det räknas tiden fram till sista loggade set — inte tiden
              det legat öppet.
            </div>
            <button onClick={() => { setLive(övergivet); setÖvergivet(null); }}
              style={{ ...btnPrimary, marginTop: 22 }}>Fortsätt passet</button>
            {antalSet > 0 && (
              <button onClick={() => { setLive(övergivet); setÖvergivet(null); setAvslutaDirekt(true); }}
                style={{ ...btnGhost, marginTop: 10 }}>Spara det som loggades</button>
            )}
            <button onClick={() => { save("live", null); setÖvergivet(null); }}
              style={{ ...btnGhost, marginTop: 10, color: C.muted }}>
              {antalSet ? "Kasta passet" : "Kasta"}
            </button>
          </div>
        );
      }
      if (live) return (
        <WorkoutView live={live} setLive={setLive} sessions={sessions} setSessions={setSessions} profile={profile}
          avslutaDirekt={avslutaDirekt}
          onLäggTillÖvning={() => setSheet("ovningar")}
          onDone={r => { setLive(null); setAvslutaDirekt(false); setKlart(r); }}
          // AVSLUTA I FÖRTID MÅSTE RENSA PASSET, inte bara byta flik.
          //
          // Förut satte onAbort bara flik till "hem". Passet låg kvar i
          // lagringen, så nästa gång man öppnade Pass var man tillbaka i exakt
          // samma pass — och kom aldrig åt passlistan. Knappen såg ut att göra
          // något men gjorde ingenting bestående.
          //
          // Inget kastas som är värt att spara: avsluta() lägger passet i
          // historiken när det finns loggade set, och anropar onAbort BARA när
          // listan är tom. Ett pass utan set har inget innehåll att förlora.
          onAbort={() => { setLive(null); save("live", null); setFlik("hem"); }} />
      );
      return (
        <div style={{ padding: "70px 24px", textAlign: "center" }}>
          <div style={hdr(20)}>Inget pågående pass</div>
          <div style={{ fontSize: 13.5, color: C.muted, lineHeight: 1.6, margin: "12px 0 22px" }}>
            {activeProgram ? `Nästa pass i ${activeProgram.name} väntar.` : "Välj ett program först, så vet AP Body vad som kommer härnäst."}
          </div>
          {/* PASSEN LIGGER HÄR, INTE BARA I PROGRAMARKET.
              Listan byggdes först inuti ProgramSheet, som stängs så fort man
              går därifrån — så i praktiken fanns valet ingenstans.

              ETT TRYCK ÖPPNAR PASSET, DET STARTAR DET INTE. Robert: "istället
              för att direkt köra igång passet som man valt vill jag se vilka
              övningar som ingår först". Rimligt: man väljer pass i
              omklädningsrummet och vill veta vad som väntar innan man går ut på
              golvet — och att av misstag starta ett pass man bara ville titta
              på är dyrt, eftersom klockan börjar gå. */}
          {activeProgram && (activeProgram.workouts || []).length > 0 ? (
            <div style={{ textAlign: "left", maxWidth: 420, margin: "0 auto" }}>
              {activeProgram.importSource && activeProgram.instructions && (
                <p style={{ color: C.text2, fontSize: 13, lineHeight: 1.5, overflowWrap: "anywhere" }}>{activeProgram.instructions}</p>
              )}
              {(activeProgram.workouts || []).map((w, i) => {
                const nästaW = (nästaPass(activeProgram, sessions) || {}).workout;
                const påTur = nästaW && nästaW.id === w.id;
                const övningar = w.exercises || [];
                const öppet = förhandsvisat === (w.id || i);
                return (
                  <div key={w.id || i} style={{
                    marginBottom: 8, borderRadius: 14, overflow: "hidden",
                    border: `1px solid ${påTur ? C.accent : C.border}`,
                    background: påTur ? tint(.07) : C.card2,
                  }}>
                    <button onClick={() => setFörhandsvisat(öppet ? null : (w.id || i))}
                      data-pass="1" aria-expanded={öppet}
                      aria-label={`${w.name}, pass ${i + 1} av ${activeProgram.workouts.length}, ${övningar.length} övningar`}
                      style={{
                        display: "flex", alignItems: "center", justifyContent: "space-between",
                        gap: 12, width: "100%", textAlign: "left", padding: "13px 15px",
                        cursor: "pointer", minHeight: 44, background: "none", border: "none", color: C.text,
                      }}>
                      <span style={{ minWidth: 0 }}>
                        <span style={{ ...hdr(14), display: "block" }}>{w.name}</span>
                        {activeProgram.importSource && Array.isArray(w.dates) && <span style={{ display: "block", color: C.text2, fontSize: 12, marginTop: 4 }}>{datesText(w)}</span>}
                        <span style={{ display: "block", fontSize: 11.5, color: C.muted, marginTop: 3 }}>
                          Pass {i + 1} · {övningar.length} övning{övningar.length === 1 ? "" : "ar"}{påTur ? " · står på tur" : ""}
                        </span>
                      </span>
                      <span style={{ color: påTur ? C.accentText : C.muted, fontSize: 15, flexShrink: 0,
                        transform: öppet ? "rotate(180deg)" : "none", transition: "transform 150ms ease-out" }}>⌄</span>
                    </button>

                    {öppet && (
                      <div style={{ padding: "0 15px 14px" }}>
                        {övningar.map((ex, n) => {
                          // Övningens namn slås upp ur banken. Passet bär bara id
                          // och volym; namnet hör hemma på ett ställe.
                          const info = EXERCISES.find(e => e.id === (ex.exerciseId || ex.exId || ex.id)) || PROGRAM_EXTRAS.find(e => e.id === ex.exId) || {};
                          const reps = ex.repMin && ex.repMax && ex.repMin !== ex.repMax
                            ? `${ex.repMin}–${ex.repMax}` : (ex.reps || ex.repMin || "");
                          return (
                            <div key={n} style={{
                              display: "flex", alignItems: "baseline", justifyContent: "space-between",
                              gap: 10, padding: "6px 0",
                              borderTop: n ? `1px solid ${C.hairline}` : "none",
                            }}>
                              <span style={{ fontSize: 12.5, color: C.text2, minWidth: 0 }}>
                                {info.name || ex.exerciseId || "—"}
                                {activeProgram.importSource && <span style={{ display: "block", color: C.muted, overflowWrap: "anywhere" }}>
                                  {ex.warmup ? ex.warmup + " uppvärmningsset. " : ""}{ex.note || ""}
                                </span>}
                              </span>
                              <span style={{ fontSize: 11.5, color: C.muted, flexShrink: 0, whiteSpace: "nowrap" }}>
                                {[ex.sets ? `${ex.sets} set` : null, reps ? `${reps} reps` + (ex.perSide ? "/sida" : "") : null]
                                  .filter(Boolean).join(" · ")}
                              </span>
                            </div>
                          );
                        })}
                        <button onClick={() => startaPass(w)} data-starta="1"
                          style={{ ...btnPrimary, marginTop: 13 }}>
                          Starta {w.name} <span style={{ fontSize: 18 }}>→</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <button onClick={startaPass} style={btnPrimary}>
              {activeProgram ? "Starta pass" : "Välj program"} <span style={{ fontSize: 19 }}>→</span>
            </button>
          )}
          {/* Sport och kondition belastar kroppen lika mycket som gympass.
              Loggas de inte ligger readiness kvar för högt. */}
          {/* Vägen till övningsbanken. Den ligger i passvyn eftersom det är
              där frågan uppstår: "vad tränar egentligen den här övningen?" */}
          {/* BYTA PROGRAM MÅSTE GÅ NÄR MAN REDAN HAR ETT.
              "Välj program"-knappen låg bara i else-grenen, alltså när man
              SAKNADE program. Så fort ett var valt fylldes passvyn med dess
              pass och vägen till programlistan försvann helt — Robert såg
              "Helkropp A, B, C" och trodde att det var alla program som fanns.

              Ett val man gjort en gång måste gå att göra om. */}
          {/* BYT PROGRAM — lång knapp, men den får INTE se ut som passen
              ovanför. De är kort med volt-kant och hör till det aktiva
              programmet; den här lämnar det. Streckad kant och dämpad text
              säger "annan sorts handling" utan att gömma den. */}
          {activeProgram && (
            <button onClick={() => setSheet("program")} data-byt="1"
              style={{
                width: "100%", marginTop: 14, padding: "12px 14px", minHeight: 44,
                borderRadius: 12, cursor: "pointer", textAlign: "left",
                display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10,
                border: `1px dashed ${C.border}`, background: "transparent", color: C.text2,
                fontSize: 13,
              }}>
              <span>Byt program <span style={{ color: C.muted }}>· nu: {activeProgram.name}</span></span>
              <span style={{ color: C.muted, fontSize: 16 }}>›</span>
            </button>
          )}

          {/* IKONRUTNÄT I STÄLLET FÖR TEXTRADER.
              Fem rader med "Något — förklaring →" tog 220 px och lästes som
              en lista att skanna, inte som val att trycka på. Ikoner på två
              rader tar 150 px och varje ruta är en tydlig knapp.

              SVG, inte emoji: emoji renderas olika per telefon och ser ut som
              chatt, inte gränssnitt. Linjeikoner i volt på mörk yta följer
              guiden. Varje ruta har fortfarande sin etikett — en ikon utan ord
              är en gissning. */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 14 }}>
            {[
              { id: "tomt", namn: "Tomt pass", data: "starta-tomt", gör: startaTomtPass,
                ikon: <><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M12 9v6M9 12h6" /></> },
              // ÖVNINGSBANKEN HADE TRE INGÅNGAR: den här knappen, Muskelgrupper,
              // och "+" i passvyn. De två första var samma sak med olika första
              // steg. Nu är muskelgruppsvyn DEN ingången — med "Alla" som första
              // kort för den som inte vill välja grupp.
              { id: "grupper", namn: "Övningar", data: "muskelgrupper", gör: () => setSheet("muskelgrupper"),
                ikon: <><circle cx="12" cy="5" r="2" /><path d="M8 9h8l1 5-2 1v6h-2v-5h-2v5H9v-6l-2-1z" /></> },


              // SPORT. Låg förut under en rubrik "Tränat något annat?" som såg ut
              // som text, inte som ett val — Robert trodde den var oklickbar.
              // In i rutnätet som sjätte knapp: sex rutor på två rader är
              // dessutom jämnare än fem.
              { id: "sport", namn: "Sport", data: "sport", gör: () => setSheet("sport"),
                ikon: <><path d="M13 4l2 3 3 1-1 3 2 4-3 1-1 4-3-2-4 1v-3l-3-2 2-3-1-3 3-1z" /><circle cx="12" cy="12" r="2" /></> },

            ].map(k => (
              <button key={k.id} onClick={k.gör} data-ikon={k.data}
                {...(k.data === "starta-tomt" ? { "data-starta-tomt": "1" } : {})}
                {...(k.data === "muskelgrupper" ? { "data-muskelgrupper": "1" } : {})}
                aria-label={k.namn}
                style={{
                  display: "flex", flexDirection: "column", alignItems: "center", gap: 7,
                  padding: "13px 6px 11px", minHeight: 44, borderRadius: 14, cursor: "pointer",
                  border: `1px solid ${C.border}`, background: C.card2, color: C.text,
                }}>
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke={C.accent}
                  strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  {k.ikon}
                </svg>
                <span style={{ fontSize: 11, fontFamily: HFONT, fontWeight: 700, letterSpacing: .3 }}>{k.namn}</span>
              </button>
            ))}
          </div>

        </div>
      );
    }
    if (flik === "hem") return (
      <Home sessions={sessions} activeProgram={activeProgram}
        onStart={startaPass} onOpen={setSheet} layout={layout} nutRec={nutRec}
        nudge={nudge} onAvfärda={avfärda} onNudgeCta={nudgeCta}
        mål={mål} weights={weights} mätningar={mätningar} onMål={öppnaMål} sex={sex}
        onVikt={() => { setUtvecklingsflik("kropp"); setFlik("utveckling"); }} />
    );
    if (flik === "coachen") return (
      <CoachView autoIntervju={autoIntervju} onAutoIntervjuKvitterad={() => setAutoIntervju(false)}
        nästaPassNamn={activeProgram ? ((nästaPass(activeProgram, sessions) || {}).workout || {}).name || null : null}
        sessions={sessions} activeProgram={activeProgram} weights={weights} nutRec={nutRec}
        profile={profilN} foodLog={foodLog} goal={mål} nutritionTargets={nutritionTargets}
        onStart={startaPass} onOpenGoal={() => setSheet("mal")} setMål={setMål} />
    );
    if (flik === "utveckling") return (
      // FRAMSTEG OCH UTVECKLING ÄR NU EN FLIK. Båda svarade på "hur går det?"
      // — den ena visade pass och volym, den andra kropp och styrka. Att den
      // ena var flik och den andra undervy var historia, inte logik.
      // ProgressView lever kvar som innehåll i underfliken Pass.
      <UtvecklingView mätningar={mätningar} setMätningar={sättMätningar} hälsa={hälsa} setHälsa={sättHälsa}
        sessions={sessions} profile={profilN}
        startFlik={utvecklingsflik}
        passInnehåll={
          <ProgressView sessions={sessions} weights={weights} mätningar={mätningar}
            activeProgram={activeProgram} nutRec={nutRec}
            onOpenUtveckling={id => { if (id) setSheet("utveckling:" + id); }}
            onOpenSession={id => setSheet("pass:" + id)}
            onOpenFordelning={() => setSheet("fordelning")} />
        } />
    );
    return (
      <FoodView foodLog={foodLog} setFoodLog={setFoodLog}
        egnaRecept={egnaRecept} setEgnaRecept={sättEgnaRecept}
        skafferi={skafferi} setSkafferi={sättSkafferi}
        nutritionTargets={nutritionTargets} onSätta={() => setSheet("kost")}
        profile={profile} setProfile={uppdatera} weights={weights}
        supplements={{ mina: profile.supplements || [], logg: suppLog, onBocka: bockaSupp, onÄndra: ändraSupp }} />
    );
  };

  const desktop = layout.desktop;

  return (
    <div className="askr-app" style={{
      minHeight: FULL_HÖJD, background: C.bg, color: C.text, fontFamily: BFONT,
      // TEXTVIKT PÅ MÖRK BAKGRUND.
      //
      // Grundvikten var 400 och sattes ingenstans — knapparna deklarerade 600
      // men de 367 småtexterna ärvde webbläsarens normalvikt. Vid 11-12 px på
      // svart blir 400 märkbart tunt: ljus text på mörk botten uppfattas alltid
      // tunnare än tvärtom, eftersom ljuset "äter" in i kanterna.
      //
      // 500 (Medium), inte 450: Inter laddas i fasta vikter och 450 finns inte
      // bland dem — webbläsaren faller då tillbaka på 400 och ändringen gör
      // ingenting alls. Det upptäcktes genom att jämföra skärmbilder före och
      // efter: de var pixelidentiska.
      //
      // 500 mot knapparnas 600 lämnar hierarkin intakt.
      fontWeight: 500,
      // Utan detta renderar Safari och Chrome ljus text på mörk botten med
      // extra fetma som varierar mellan webbläsare — antialiased ger samma
      // tunnhet överallt, och då kan vikten ovan göra jobbet konsekvent.
      WebkitFontSmoothing: "antialiased",
      MozOsxFontSmoothing: "grayscale",
      // Telefonkolumnen gäller bara i mobilläget. På desktop bär Shell ytan.
      maxWidth: desktop ? "none" : MOBIL_MAX, margin: "0 auto",
    }}>
      {/* Syns BARA när ett pass eller ett kvitto står uppe — i övrigt har appen
          redan laddat om sig själv och det finns inget att meddela. Raden är
          alltså inte den vanliga vägen till en ny version, utan undantaget som
          skyddar loggade set. */}
      {nyVersionRad && (
        <div style={{
          position: "sticky", top: 0, zIndex: 70, display: "flex", alignItems: "center",
          justifyContent: "space-between", gap: 10, padding: "10px 14px",
          background: C.accent, color: C.onAccent,
        }}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>Ny version av AP Body finns</span>
          <button onClick={() => window.location.reload()} style={{
            padding: "6px 14px", borderRadius: 999, border: "none",
            background: "#FFFFFF", color: "#0B0B0D", fontSize: 12.5, fontWeight: 700, cursor: "pointer",
            minHeight: 32,
          }}>Ladda om</button>
        </div>
      )}
      {desktop
        ? <Shell aktiv={flik} onChange={setFlik} onMeny={() => setSheet("import")}>
            <Flikbyte flik={flik}>{vy()}</Flikbyte>
          </Shell>
        : <><Flikbyte flik={flik}>{vy()}</Flikbyte><BottomNav aktiv={flik} onChange={setFlik} /></>}
      {sheet && (
        <div onClick={() => setSheet(null)} style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,.65)", zIndex: 60,
          display: "flex", alignItems: desktop ? "center" : "flex-end", justifyContent: "center", padding: desktop ? 24 : 0,
          animation: "askrTona 180ms ease-out",
        }}>
          <div ref={arkRef} role="dialog" aria-modal="true" aria-label={arkEtikett(sheet)} tabIndex={-1}
            onClick={e => e.stopPropagation()} style={{
              width: "100%", maxWidth: desktop ? 560 : MOBIL_MAX, margin: "0 auto", background: C.card,
              // Modaler har radie 28 i guiden; bottenarket behåller sin rundade
              // överkant och sitter kvar mot skärmkanten.
              borderRadius: desktop ? 28 : "22px 22px 0 0",
              border: desktop ? `1px solid ${C.hairline}` : "none",
              padding: "18px 18px 26px", maxHeight: "86vh", overflowY: "auto",
              // ARKET GLIDER UPP, det hoppar inte fram.
              //
              // 220 ms med en kurva som bromsar in mot slutet — samma känsla som
              // ett fysiskt ark man drar upp. Kortare än 150 ms märks knappt,
              // längre än 300 ms känns trögt. På desktop tonar det i stället
              // fram: ett centrerat modalfönster som glider underifrån ser ut
              // som ett misstag.
              animation: desktop
                ? "askrTona 160ms ease-out"
                : "askrUpp 220ms cubic-bezier(.16,1,.3,1)",
              // ARKET SCROLLAR — OCH DET SKA SYNAS ATT DET GÖR DET.
              //
              // Programlistan är 1202 px hög i ett ark på 726 px. Alla elva
              // upplägg finns i DOM:en, men Robert såg tre och trodde att det
              // var alla. En scrollyta utan kant ser ut som ett slut.
              //
              // Gradienten i nederkant är en mjuk skugga som avslöjar att det
              // finns mer under. Den ligger som bakgrund, inte som ett element,
              // så den kostar ingen höjd och fångar inga tryck.
              backgroundImage: `linear-gradient(${C.card} 30%, transparent),
                linear-gradient(transparent, ${C.card} 70%) 0 100%,
                radial-gradient(farthest-side at 50% 0, rgba(0,0,0,.4), transparent),
                radial-gradient(farthest-side at 50% 100%, rgba(0,0,0,.4), transparent) 0 100%`,
              backgroundRepeat: "no-repeat",
              backgroundSize: "100% 34px, 100% 34px, 100% 11px, 100% 11px",
              backgroundAttachment: "local, local, scroll, scroll",
            }}>
            {!desktop && <div style={{ width: 40, height: 4, borderRadius: 2, background: C.border, margin: "0 auto 16px" }} />}
            {sheet === "sport" ? (
              // Sportpasset läggs i samma lista som gympassen och stämplas med
              // id av stämplaLista i effekten — utan det tappar v3-backupen det.
              <SportView profile={profile}
                onLogg={p => {
                  setSessions(s => [...s, p]);
                  setSheet(null);
                  // Samma kvitto som efter ett gympass. Passet bär redan sitt
                  // id från buildSession, så varför-frågan kan fästas på rätt
                  // post om motorn ställer en.
                  setKlart({ session: p, minuter: p.minutes });
                }}
                onClose={() => setSheet(null)} />
            ) : sheet === "profil" ? (
              <ProfileSheet profile={profile} setProfile={uppdatera} weights={weights}
                onClose={() => setSheet(null)} />
            ) : sheet === "mal" ? (
              <GoalSheet mål={mål} setMål={setMål} sessions={sessions} weights={weights} onClose={() => setSheet(null)} />
            ) : sheet === "kost" ? (
              <NutritionSheet mål={nutritionTargets} setMål={setNutritionTargets}
                weights={weights} profile={profilN} onClose={() => setSheet(null)} />
            ) : typeof sheet === "string" && sheet.startsWith("muskel:") ? (
              <MuscleSheet regionId={sheet.slice(7)} sessions={sessions} onClose={() => setSheet(null)} />
            ) : typeof sheet === "string" && sheet.startsWith("pass:") ? (
              <SessionSheet
                session={sessions.find(s => s && s.id === sheet.slice(5)) || null}
                onSpara={p => { setSessions(s => replaceSession(s, p)); setSheet(null); }}
                onRadera={id => { setSessions(s => removeSession(s, id)); setSheet(null); }}
                onClose={() => setSheet(null)} />
            ) : sheet === "readiness" ? (
              <ReadinessSheet
                why={coachFacts({ sessions, activeProgram, nutRec }).kropp.readinessWhy}
                readiness={coachFacts({ sessions, activeProgram, nutRec }).kropp.readiness}
                logg={loggTillit}
                onKost={() => { setSheet(null); setFlik("mat"); }}
                onClose={() => setSheet(null)} />
            ) : sheet === "ovningar" ? (
              <ExerciseBank onClose={() => setSheet(null)} startGrupp={bankGrupp}
                onStarta={live ? läggTillÖvningIPass : startaFrittPass}
                iPågåendePass={!!live}
                onÖppna={(id, lista) => { setOvningsLista(lista || null); setSheet("ovning:" + id); }} />
            ) : typeof sheet === "string" && sheet.startsWith("ovning:") ? (
              // ÖVNINGSSIDAN. Stäng → tillbaka till banken, inte till fliken:
              // man bläddrar bland flera övningar, och att hamna på passfliken
              // efter varje vore att börja om.
              <ÖvningsSida exId={sheet.slice(7)} sessions={sessions}
                lista={ovningsLista}
                onByt={id => setSheet("ovning:" + id)}
                onClose={() => setSheet("ovningar")}
                onStarta={id => { if (live) läggTillÖvningIPass([id]); else startaFrittPass([id]); }}
                iPågåendePass={!!live} />
            ) : sheet === "feedback" ? (
              <FeedbackSheet profile={profile} läge={mode} onClose={() => setSheet(null)} />
            ) : sheet === "muskelgrupper" ? (
              <MuskelgruppsVy muscleStates={bodyState(sessions, Date.now()).states}
                onVälj={g => { setBankGrupp(g); setSheet("ovningar"); }}
                onClose={() => setSheet(null)} />
            ) : sheet === "maskiner" ? (
              <MachineGuide onClose={() => setSheet(null)} />
            ) : (sheet === "utveckling" || String(sheet).startsWith("utveckling:")) ? (
              <UtvecklingView mätningar={mätningar} setMätningar={sättMätningar} hälsa={hälsa} setHälsa={sättHälsa}
                startDetalj={String(sheet).startsWith("utveckling:") ? String(sheet).slice(11) : null}
                sessions={sessions} profile={profilN} onClose={() => setSheet(null)} />
            ) : sheet === "kunskap" ? (
              <KnowledgeView onClose={() => setSheet(null)} />
            ) : sheet === "fordelning" ? (
              <MuscleSplit sessions={sessions} onClose={() => setSheet(null)} />
            ) : sheet === "import" ? (
              <ImportSheet profile={profile} onOpenProfil={() => setSheet("profil")} onOpen={setSheet} sessions={sessions} setSessions={setSessions}
                setWeights={setWeights} setFoodLog={setFoodLog}
                onClose={() => setSheet(null)} />
            ) : sheet === "program" ? (
              <ProgramSheet aktiv={activeProgram} sessions={sessions} programs={programs} mode={mode} live={live}
                setPrograms={setPrograms} setActiveProgramId={setActiveProgramId}
                nästa={activeProgram ? nästaPass(activeProgram, sessions) : null}
                onStarta={startaPass}
                mål={mål} profile={profilN} readiness={readinessNu}
                onClose={() => setSheet(null)} />
            ) : (
              <>
                <div style={hdr(18)}>{sheet}</div>
                <div style={{ fontSize: 13, color: C.muted, marginTop: 10, lineHeight: 1.6 }}>
                  Den här vyn är inte byggd än.
                </div>
                <button onClick={() => setSheet(null)} style={{ ...btnGhost, marginTop: 18 }}>Stäng</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Atlas2;
