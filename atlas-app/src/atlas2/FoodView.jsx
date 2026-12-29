// Askr 2.0 — mat.
//
// Tre flikar enligt skiss 3: översikt, logga, recept.
//
// Fältnamnet är `kcal`, aldrig `calories` — genomgående lag i projektet.
//
// ÄRLIGHET: utan mål visas inga procent och ingen ring som fylls. Ett mål är
// något användaren sätter, inte något appen hittar på åt hen — en påhittad
// 2000-gräns hade fått verkliga siffror att se ut som avvikelser.

import { useState, useMemo, useRef, useEffect } from "react";
import { RescueView } from "./RescueView.jsx";
import { MealPrepView } from "./MealPrepView.jsx";
import { CustomRecipe } from "./CustomRecipe.jsx";
import { SupplementsPanel } from "./SupplementsPanel.jsx";
import { filterRecipes } from "../engines/recipes.js";
import { mealSuggestions } from "../engines/mealSuggest.js";
import { searchFoods } from "../engines/index.js";
import { Streckkod } from "./Streckkod.jsx";
import { läggISkafferi, skafferiFrånPost, sorteratSkafferi, redanISkafferiet, uppdateraSkafferi, taBortUrSkafferi, läggTillPortion, taBortPortion, portionsval } from "../engines/skafferi.js";
import { FotoMaltid } from "./FotoMaltid.jsx";
import { useLayout } from "./layout.js";
import { C, HFONT, MONO, hdr, label, btnPrimary, btnGhost, btnText, card, statRow, statCell, orDash, DASH, tint } from "./design.js";
import { Ikon } from "./ikoner.jsx";
import { FOOD_INDEX } from "../data/foods.js";
import { RECIPES } from "../data/recipes.js";
import { grupperaMåltider, måltidAvTid, MÅLTID_SV, MÅLTID_ORDNING } from "../engines/recipes.js";
import { MAT_SYSTEM, tolkaMatsvar, behöverAI } from "../engines/aiMat.js";
import { receptBild } from "../data/recipeImages.js";
import { dagensNutrition, nyId } from "./store.js";
import { mealDecision, estimateMeal, rensaSökfras, gramUrText } from "../engines/index.js";
import { createDictation, voiceSupport } from "../engines/voice.js";
import { buildEstimatedEntry, stämplaDag, sammaDygn, dagStart, flyttaPost, dagarMedLogg } from "./foodlog.js";

const idag = ts => sammaDygn(ts, Date.now());

/** "26 aug", eller "Idag"/"Igår" när det är de dagarna. */
function dagNamn(ts, nu = Date.now()) {
  if (sammaDygn(ts, nu)) return "Idag";
  if (sammaDygn(ts, nu - 864e5)) return "Igår";
  return new Date(ts).toLocaleDateString("sv-SE", { weekday: "short", day: "numeric", month: "short" });
}

/** "ÅÅÅÅ-MM-DD" ur ett ts — formatet <input type="date"> vill ha. */
function datumFält(ts) {
  const d = new Date(ts), p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function tidFält(ts) {
  const d = new Date(ts), p = n => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

function Makro({ namn, värde, mål, färg }) {
  const andel = mål ? Math.min(1, värde / mål) : 0;
  return (
    <div style={{ marginBottom: 13 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 5 }}>
        <span style={{ ...label(), color: C.text2 }}>{namn}</span>
        <span style={{ fontSize: 13, fontFamily: HFONT, fontWeight: 700 }}>
          {/* Streck, inte nolla — samma regel som kaloriringen. Tre rader
              "0 g" bredvid varandra läser som ett underkänt, inte som en
              tom dag. */}
          <span style={{ color: värde > 0 ? färg : C.muted }}>{värde > 0 ? Math.round(värde) : DASH}</span>
          <span style={{ color: C.muted }}> {mål ? `/ ${mål} g` : "g"}</span>
        </span>
      </div>
      <div style={{ height: 6, borderRadius: 3, background: C.track, overflow: "hidden" }}>
        {mål ? <div style={{ width: `${andel * 100}%`, height: "100%", background: färg, borderRadius: 3 }} /> : null}
      </div>
    </div>
  );
}

function Ring({ kcal, mål }) {
  const storlek = 150, r = 66, omkrets = 2 * Math.PI * r;
  const andel = mål ? Math.min(1, kcal / mål) : 0;
  return (
    <svg width={storlek} height={storlek} aria-label={`${kcal} kcal`}>
      <circle cx={storlek / 2} cy={storlek / 2} r={r} fill="none" stroke={C.track} strokeWidth="9" />
      {mål > 0 && (
        <circle cx={storlek / 2} cy={storlek / 2} r={r} fill="none" stroke={C.accent} strokeWidth="9"
          strokeLinecap="round" strokeDasharray={omkrets} strokeDashoffset={omkrets * (1 - andel)}
          transform={`rotate(-90 ${storlek / 2} ${storlek / 2})`} />
      )}
      <text x="50%" y="46%" textAnchor="middle" dominantBaseline="middle"
        // STRECK NÄR INGET LOGGATS, inte en nolla. Appens genomgående regel:
        // en nolla påstår att något är mätt och blev noll. Ett stort "0" mitt
        // på matfliken läser dessutom som ett misslyckande innan dagen börjat.
        style={{ fontFamily: HFONT, fontSize: 31, fontWeight: 800, fill: kcal > 0 ? C.text : C.muted }}>{kcal > 0 ? kcal : DASH}</text>
      <text x="50%" y="62%" textAnchor="middle"
        style={{ fontFamily: HFONT, fontSize: 11, letterSpacing: 1.4, fill: C.muted }}>
        {mål ? `/ ${mål} KCAL` : "KCAL"}
      </text>
    </svg>
  );
}

/* ── ÖVERSIKT ── */

function Oversikt({ dagensLogg, totaler, mål, dagTs, visarIdag, onByt, dagarMed, onLogga, onSätta, onÄndra, onÄndraNamn, onSättGram, onSättMåltid, onSkala, onSättKcal, onTaBort, onFlytta, onSpara }) {
  const [redigerar, setRedigerar] = useState(null);

  const stegKnapp = {
    width: 40, height: 40, borderRadius: 999, flexShrink: 0, fontSize: 17, cursor: "pointer",
    border: `1px solid ${C.border}`, background: C.card2, color: C.text,
  };

  // Mängden ändras i femgramssteg, som i streckkoden och fotovyn — samma
  // finhet överallt man justerar mat.
  const ändraGram = (id, delta) => onÄndra && onÄndra(id, delta);
  const ändraNamn = (id, namn) => onÄndraNamn && onÄndraNamn(id, namn);
  const sättGram = (id, värde) => onSättGram && onSättGram(id, värde);
  const skalaPost = (id, andel) => onSkala && onSkala(id, andel);
  const sättKcal = (id, värde) => onSättKcal && onSättKcal(id, värde);
  const sättMåltid = (id, typ) => onSättMåltid && onSättMåltid(id, typ);
  const taBort = id => { setRedigerar(null); onTaBort && onTaBort(id); };

  // Samma summering (dagensNutrition → computeNutrition) som coachen läser — en
  // sanning, inte två.
  const t = totaler;
  const kvar = mål && mål.kcal ? mål.kcal - t.kcal : null;

  // PILARNA GÅR EN DAG I TAGET, inte till närmaste dag med loggning.
  //
  // Förut hoppade de över tomma dagar: hade man loggat idag och för fem dagar
  // sedan tog ett tryck bakåt en fem dagar tillbaka. Mätt.
  //
  // Det gör två saker omöjliga. Man kan inte se VILKA dagar man missat — och
  // det är ofta just det man vill veta. Och man kan inte logga i efterhand på
  // en tom dag, eftersom man aldrig kommer dit.
  //
  // dagarMed används fortfarande, men till att MARKERA vilka dagar som har
  // loggning — inte till att styra vart pilen går.
  const föreDag = dagStart(dagTs) - 864e5;
  const efterDag = dagStart(dagTs) + 864e5;
  const harLogg = d => dagarMed.some(x => x === dagStart(d));

  return (
    <div>
      <div style={{ ...card, display: "flex", gap: 16, alignItems: "center" }}>
        <Ring kcal={t.kcal} mål={mål && mål.kcal} />
        <div style={{ flex: 1 }}>
          {/* Guiden: max två accentnivåer i samma graf. Protein är hjälten
              (volt), kolhydrater sekundär datalinje (volt dim), fett neutral. */}
          <Makro namn="Protein" värde={t.protein} mål={mål && mål.protein} färg={C.accent} />
          <Makro namn="Kolhydrater" värde={t.carbs} mål={mål && mål.carbs} färg={C.accentDim} />
          <Makro namn="Fett" värde={t.fat} mål={mål && mål.fat} färg={C.text2} />
        </div>
      </div>

      {kvar !== null ? (
        <div style={{ textAlign: "center", marginTop: 12, fontSize: 13 }}>
          <span style={{ color: C.muted }}>Återstående </span>
          <span style={{ color: kvar >= 0 ? C.accentText : C.critical, fontWeight: 700 }}>{Math.round(kvar)} kcal</span>
          {onSätta && <button onClick={onSätta} style={{ background: "none", border: "none", color: C.muted, fontSize: 12, cursor: "pointer", textDecoration: "underline", display: "inline-block", minHeight: 44, padding: "12px 10px", verticalAlign: "middle" }}>Ändra mål</button>}
        </div>
      ) : (
        <div style={{ textAlign: "center", marginTop: 12, fontSize: 12.5, color: C.muted, lineHeight: 1.55 }}>
          Inget kalorimål satt. {onSätta
            ? <button onClick={onSätta} style={{ background: "none", border: "none", color: C.accentText, fontSize: 12.5, cursor: "pointer", textDecoration: "underline", display: "inline-block", minHeight: 44, padding: "12px 3px", verticalAlign: "middle" }}>Sätt ett mål</button>
            : "Sätt ett i profilen"} så visas vad som återstår.
        </div>
      )}

      {/* LOGGKNAPPEN STÅR FÖRE LISTAN, INTE EFTER.
          Efter listan vandrar den nedåt för varje loggad måltid: en dag med
          sex poster kräver att man scrollar förbi allt man redan gjort för att
          komma åt det man vill göra. Handlingen ska inte bli svårare att nå ju
          mer man använt appen.

          Listan är dessutom en historik man LÄSER; knappen är det man KOMMER
          hit för. Det som ska tryckas står överst. */}
      <button onClick={onLogga} data-logga-maltid="1"
        style={{ ...btnPrimary, marginTop: 24 }}>
        Logga måltid <span style={{ fontSize: 19 }}>+</span>
      </button>

      {/* DAGSVÄLJAREN SITTER I RUBRIKRADEN, INTE PÅ EN EGEN RAD.
          Som egen rad överst kostade den 52 px, och matvyn blev 31 px för hög
          på iPhone SE — en av vyerna som enligt layoutlöftet aldrig får
          scrolla (verify-atlas2-layout.mjs fångade det i CI). Rubriken säger
          ändå redan vilken dag man ser, så pilarna hör hemma just där: dagen
          ÄR rubriken, inte en etikett ovanför den.

          Den som bara loggar idag ser "Idag" och behöver aldrig röra dem. */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "16px 0 4px" }}>
        <button onClick={() => onByt(föreDag)}
          data-dag-bak="1" aria-label="Föregående dag" style={stegKnapp}>‹</button>
        <div style={{ flex: 1, textAlign: "center", minWidth: 0 }}>
          <div style={{ ...label() }} data-dag-namn="1">{dagNamn(dagTs)}</div>
          {/* En prick visar att dagen bär loggning. Utan den ser en tom dag
              likadan ut som en dag man inte hunnit fram till än. */}
          {harLogg(dagTs) && (
            <div aria-hidden style={{
              width: 4, height: 4, borderRadius: 999, background: C.accent,
              margin: "3px auto 0",
            }} />
          )}
          {!visarIdag && (
            <button onClick={() => onByt(null)} data-till-idag="1"
              style={{ ...btnText, padding: "2px 8px", minHeight: 26, fontSize: 11.5, color: C.accentText }}>
              Tillbaka till idag
            </button>
          )}
        </div>
        <button onClick={() => onByt(efterDag)}
          disabled={visarIdag} data-dag-fram="1" aria-label="Nästa dag"
          style={{ ...stegKnapp, opacity: visarIdag ? 0.4 : 1, cursor: visarIdag ? "default" : "pointer" }}>›</button>
      </div>
      {dagensLogg.length === 0 ? (
        // TOMT LÄGE SOM BJUDER IN, INTE KONSTATERAR.
        //
        // "Inget loggat idag" är sant men dött — det beskriver ett
        // misslyckande innan dagen ens börjat. En fråga öppnar i stället för
        // att stänga, och den som läser den vet redan vad nästa steg är.
        //
        // Gäller BARA idag. För en gången dag är konstaterandet rätt: då finns
        // inget att göra åt saken, och en uppmaning vore påträngande.
        <div style={{ padding: "26px 16px", textAlign: "center", border: `1px dashed ${C.border}`, borderRadius: 14, fontSize: 13, color: C.muted, lineHeight: 1.55 }}>
          {visarIdag
            ? <span style={{ color: C.text2 }}>Vad har du ätit idag?</span>
            : `Inget loggat ${dagNamn(dagTs).toLowerCase()}.`}
        </div>
      ) : grupperaMåltider(dagensLogg, e => {
        const f = e.foodId ? FOOD_INDEX.find(x => x.id === e.foodId) : null;
        return f
          ? { kcal: f.kcal * (Number(e.grams) || 0) / 100, protein: f.protein * (Number(e.grams) || 0) / 100 }
          : e;
      }).map(grupp => (
        <div key={grupp.typ}>
          {/* MÅLTIDSRUBRIKEN BÄR SIN EGEN SUMMA.
              En lista på sex poster säger inte var kalorierna ligger; fyra
              rubriker med summor gör det på en blick. Proteinet står med
              eftersom fördelningen över dagen är det enda här som har verkligt
              träningsvärde — 130 g på fyra måltider bygger mer än samma mängd
              på två. */}
          <div style={{
            display: "flex", justifyContent: "space-between", alignItems: "baseline",
            gap: 10, margin: "16px 0 2px", paddingTop: 10, borderTop: `1px solid ${C.hairline}`,
          }}>
            <span style={{ ...label(), color: C.muted }}>{grupp.namn}</span>
            <span style={{ fontFamily: MONO, fontSize: 11, color: C.muted }}>
              {grupp.kcal} kcal · P {grupp.protein} g
            </span>
          </div>
          {grupp.rader.map((e) => {
        const f = e.foodId ? FOOD_INDEX.find(x => x.id === e.foodId) : null;
        const k = f ? Math.round(f.kcal * (Number(e.grams) || 0) / 100) : Math.round(e.kcal || 0);
        const p = f ? Math.round(f.protein * (Number(e.grams) || 0) / 100) : Math.round(e.protein || 0);
        const öppen = redigerar === e.id;
        return (
          // NYCKELN ÄR POSTENS ID, INTE INDEX.
          //
          // Med key={i} återanvänder React fel rad när en post tas bort mitt i
          // listan: den utfällda redigeringen skulle följa med till nästa post.
          // Buggen var latent så länge inget gick att ta bort — nu gör det det.
          <div key={e.id} style={{ borderBottom: `1px solid ${C.border}` }}>
            <button onClick={() => setRedigerar(öppen ? null : e.id)}
              data-post="1" aria-expanded={öppen}
              aria-label={`${e.name || (f && f.name) || "Måltid"}, ${k} kcal — ändra`}
              style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                width: "100%", textAlign: "left", padding: "13px 2px", minHeight: 44,
                background: "none", border: "none", color: C.text, cursor: "pointer",
              }}>
              {/* KOLUMNER, INTE LÖPANDE TEXT.
                  "100 g · P 12 g · uppskattat" tvingar ögat att läsa en mening
                  för att hitta ett tal. Med mängden i egen kolumn kan man skanna
                  listan lodrätt: namn, mängd, kalorier.

                  Mängden visas som den ANGAVS — "2 st" för det man räknade,
                  "100 g" för det man vägde. Gramtalet bakom styckräkningen är
                  motorns mellansteg, inte något användaren sagt. */}
              <span style={{ minWidth: 0, flex: 1, fontSize: 14, overflow: "hidden",
                textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {e.name || (f && f.name) || "Måltid"}
              </span>
              <span style={{
                fontFamily: MONO, fontSize: 12, color: C.text2, flexShrink: 0,
                width: 58, textAlign: "right", whiteSpace: "nowrap",
              }}>
                {/* TILLITEN SYNS PÅ RADEN, MEN SOM TECKEN INTE SOM MENING.
                    Orden "uppskattat" och "ur foto" flyttades till detaljvyn
                    för att kolumnen skulle gå att skanna — men då försvann all
                    markering av att talet är osäkert, och DOM-verifieringen
                    fångade det. En tilde före mängden säger samma sak utan att
                    kosta en rad: ~ betyder ungefär. */}
                {e.quality === "estimated" || e.quality === "photo" ? "~" : ""}
                {e.antal ? `${e.antal} st` : e.grams ? `${e.grams} g` : ""}
              </span>
              <span style={{ fontFamily: HFONT, fontWeight: 700, fontSize: 15, color: C.accentText, flexShrink: 0, marginLeft: 12 }}>
                {k}<span style={{ fontSize: 11, color: C.muted }}> kcal</span>
              </span>
            </button>

            {öppen && (
              <div style={{ padding: "0 2px 14px" }}>
                {/* ALLA FYRA MAKRON, inte bara protein.
                    Posten har burit carbs och fat hela tiden — motorn räknar
                    dem, buildEstimatedEntry sparar dem — men detaljvyn visade
                    bara P. Robert jämförde med en annan app och trodde att
                    AP Body räknade fel; det var ett VISNINGSfel, siffrorna fanns.

                    Kolhydrater och fett räknas ur livsmedlet när posten bär ett
                    (samma väg som kcal och protein ovan), annars ur postens
                    egna tal. */}
                <div style={{ fontFamily: MONO, fontSize: 11.5, color: C.muted, marginBottom: 10 }}>
                  P {p} g · K {f ? Math.round(f.carbs * (Number(e.grams) || 0) / 100) : Math.round(e.carbs || 0)} g
                  {" · F "}{f ? Math.round(f.fat * (Number(e.grams) || 0) / 100) : Math.round(e.fat || 0)} g
                  {e.quality === "estimated" ? " · uppskattat" : ""}
                  {e.quality === "photo" ? " · ur foto" : ""}
                  {e.quality === "ai" ? " · ur coachen" : ""}
                </div>
                {/* NAMNET GÅR ATT RÄTTA.
                    Man loggar "kyckl" i farten, eller får "Fotad måltid" ur
                    fotovyn. Utan ett fält står felstavningen kvar i historiken
                    för alltid — och historiken är det man bläddrar i när man
                    försöker minnas vad man åt.

                    Näringen rörs inte. Namnet är en etikett; att låta det styra
                    kalorierna vore att gissa att en omdöpt post också fick nytt
                    innehåll. */}
                <input value={e.name || ""} aria-label="Namn på måltiden"
                  onChange={ev => ändraNamn(e.id, ev.target.value)}
                  placeholder="Vad var det?"
                  data-namn="1"
                  style={{
                    width: "100%", padding: "10px 12px", borderRadius: 10, minHeight: 44,
                    marginBottom: 12, fontSize: 13.5,
                    border: `1px solid ${C.border}`, background: C.card2, color: C.text,
                  }} />

                {/* MÄNGD GÅR ATT ÄNDRA BARA NÄR POSTEN BÄR ETT LIVSMEDEL.
                    En post från snabbloggen eller ett foto har en summa, inte
                    ett gramtal att skala — att erbjuda en gramknapp där hade
                    varit en kontroll som inte gör något. */}
                {f ? (
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <button onClick={() => ändraGram(e.id, -5)} aria-label="Minska mängd"
                      style={stegKnapp}>−</button>
                    {/* TALET ÄR ETT FÄLT, INTE EN ETIKETT.
                        Från 100 till 250 g är trettio tryck på plusknappen.
                        Knapparna är rätt för finjustering, fältet för att byta
                        storleksordning — båda behövs. */}
                    <span style={{ display: "flex", alignItems: "baseline", gap: 3 }}>
                      <input value={e.grams} inputMode="numeric" data-gram="1"
                        aria-label="Mängd i gram"
                        onChange={ev => sättGram(e.id, ev.target.value)}
                        style={{
                          fontFamily: MONO, fontSize: 14, width: 52, textAlign: "center",
                          padding: "8px 4px", borderRadius: 8, minHeight: 40,
                          border: `1px solid ${C.border}`, background: C.card2, color: C.text,
                        }} />
                      <span style={{ fontFamily: MONO, fontSize: 12, color: C.muted }}>g</span>
                    </span>
                    <button onClick={() => ändraGram(e.id, 5)} aria-label="Öka mängd"
                      style={stegKnapp}>+</button>
                    <span style={{ fontFamily: MONO, fontSize: 11.5, color: C.muted, marginLeft: "auto" }}>
                      {Math.round(f.kcal * (Number(e.grams) || 0) / 100)} kcal
                    </span>
                  </div>
                ) : (
                  /* EN FÄRDIG SUMMA GÅR OCKSÅ ATT JUSTERA.
                     En AI-post eller uppskattning bär inget livsmedel att räkna
                     ur, men kalorierna är det man vill rätta: åt man halva
                     burgaren ska 760 bli 380. Tidigare stod det bara "ta bort
                     och logga om", vilket är fel svar på "jag åt lite mindre".

                     Makrona skalas i samma förhållande. Att låta kcal ändras
                     ensamt hade gjort posten inkonsekvent — 380 kcal med 46 g
                     protein finns inte. */
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 11.5, color: C.muted, width: 34 }}>kcal</span>
                      <button onClick={() => skalaPost(e.id, -0.1)} aria-label="Minska mängd"
                        style={stegKnapp}>−</button>
                      <input value={Math.round(e.kcal || 0)} inputMode="numeric" data-kcal="1"
                        aria-label="Kalorier"
                        onChange={ev => sättKcal(e.id, ev.target.value)}
                        style={{
                          fontFamily: MONO, fontSize: 14, width: 62, textAlign: "center",
                          padding: "8px 4px", borderRadius: 8, minHeight: 40,
                          border: `1px solid ${C.border}`, background: C.card2, color: C.text,
                        }} />
                      <button onClick={() => skalaPost(e.id, 0.1)} aria-label="Öka mängd"
                        style={stegKnapp}>+</button>
                    </div>
                    <div style={{ fontSize: 11, color: C.muted, marginTop: 7, lineHeight: 1.5 }}>
                      Ändras kalorierna skalas protein, kolhydrater och fett i samma
                      förhållande.
                    </div>
                  </div>
                )}

                {/* MÅLTIDEN GÅR ATT RÄTTA.
                    Klockslaget är en schablon: den som jobbar natt äter middag
                    klockan fyra på morgonen, och då är etiketten fel. Man
                    behöver aldrig sätta den, men ska kunna. */}
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
                  {MÅLTID_ORDNING.map(t => {
                    const nu = e.meal || måltidAvTid(e.ts);
                    return (
                      <button key={t} onClick={() => sättMåltid(e.id, t)} data-maltid={t}
                        style={{
                          padding: "6px 11px", minHeight: 38, borderRadius: 999, fontSize: 11.5, cursor: "pointer",
                          border: `1px solid ${nu === t ? C.accent : C.border}`,
                          color: nu === t ? C.accentText : C.muted,
                          background: nu === t ? tint(.08) : C.card2,
                        }}>{MÅLTID_SV[t]}</button>
                    );
                  })}
                </div>

                {/* SPARA I SKAFFERIET. Det man äter ofta ska inte behöva sökas
                    fram varje gång. Knappen sitter i detaljvyn för att den är
                    ett sällan-val — man sparar en gång, sedan använder man den. */}
                {onSpara && (
                  <button onClick={() => onSpara(e)} data-spara-skafferi="1"
                    style={{
                      width: "100%", marginTop: 12, padding: "11px 0", minHeight: 44,
                      borderRadius: 999, border: `1px solid ${C.border}`,
                      background: "transparent", color: C.text2, fontSize: 12.5, cursor: "pointer",
                    }}>
                    Spara i skafferiet
                  </button>
                )}

                {/* FLYTTA I TIDEN. Loggade man middagen först dagen efter,
                    eller på fel dag, ska posten kunna hamna rätt utan att
                    raderas och skrivas in på nytt.

                    Klockslaget är med, inte bara datumet: måltidstypen härleds
                    ur timmen, så en post som flyttas utan tid hade bytt från
                    middag till frukost på köpet. */}
                {onFlytta && (
                  <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.hairline}` }}>
                    <div style={{ ...label(), marginBottom: 6 }}>Tidpunkt</div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input type="date" defaultValue={datumFält(e.ts)} data-flytta-datum={e.id}
                        max={datumFält(Date.now())}
                        aria-label="Datum"
                        style={{ flex: 2, minWidth: 0, padding: "10px 11px", minHeight: 44, borderRadius: 10,
                          border: `1px solid ${C.border}`, background: C.card2, color: C.text, fontSize: 13.5, fontFamily: MONO }} />
                      <input type="time" defaultValue={tidFält(e.ts)} data-flytta-tid={e.id}
                        aria-label="Tid"
                        style={{ flex: 1, minWidth: 0, padding: "10px 11px", minHeight: 44, borderRadius: 10,
                          border: `1px solid ${C.border}`, background: C.card2, color: C.text, fontSize: 13.5, fontFamily: MONO }} />
                    </div>
                    <button data-flytta={e.id} onClick={() => {
                      const rot = document.querySelector(`[data-flytta-datum="${e.id}"]`);
                      const kl = document.querySelector(`[data-flytta-tid="${e.id}"]`);
                      onFlytta(e.id, rot && rot.value, kl && kl.value);
                      setRedigerar(null);
                    }} style={{
                      width: "100%", marginTop: 8, padding: "10px 0", minHeight: 44, borderRadius: 999,
                      border: `1px solid ${C.border}`, background: C.card2, color: C.text,
                      fontSize: 12.5, cursor: "pointer",
                    }}>
                      Flytta måltiden
                    </button>
                  </div>
                )}

                <button onClick={() => taBort(e.id)} data-tabort="1"
                  style={{
                    width: "100%", marginTop: 12, padding: "11px 0", minHeight: 44, borderRadius: 999,
                    border: `1px solid ${C.border}`, background: "transparent",
                    color: C.recovering, fontSize: 12.5, cursor: "pointer",
                  }}>
                  Ta bort
                </button>
              </div>
            )}
          </div>
        );
      })}
        </div>
      ))}


    </div>
  );
}

/* ── SNABBLOGG: beskriv eller säg ── */

/**
 * Samma Quick Log-motor som nuvarande appen (mealDecision/estimateMeal) — en
 * regelbaserad estimator, ingen AI-modell. Den frågar vidare när beskrivningen
 * är vag och redovisar antaganden och intervall i stället för att låta en
 * gissning se exakt ut. Rösten FYLLER bara textfältet; ingenting loggas utan
 * att användaren tryckt Lägg till.
 */
function SnabbLogg({ onLägg, onLoggad, skafferi = [] }) {
  const [text, setText] = useState("");
  const [fråga, setFråga] = useState(null);
  const [est, setEst] = useState(null);
  const [estText, setEstText] = useState("");
  const [portion, setPortion] = useState("normal");
  const [lyssnar, setLyssnar] = useState(false);
  const [nivå, setNivå] = useState(0);
  const [röstNote, setRöstNote] = useState(null);
  const [valdProdukt, setValdProdukt] = useState(null);
  const [aiLäge, setAiLäge] = useState(null);      // frågar | klar | vet-inte | fel
  const [aiSvar, setAiSvar] = useState(null);
  const [aiNotering, setAiNotering] = useState("");
  const [skafferiTräff, setSkafferiTräff] = useState(null);
  const förslag = useMemo(() => mealSuggestions(text), [text]);
  const stoppa = useRef(null);
  const stöd = useMemo(() => voiceSupport(), []);

  // Lyssningen får aldrig överleva vyn — en mikrofon som står på i bakgrunden
  // är värre än ingen mikrofon.
  useEffect(() => () => { if (stoppa.current) stoppa.current(); }, []);

  const nollställ = () => { setText(""); setEst(null); setFråga(null); setEstText(""); setPortion("normal"); setValdProdukt(null); setAiSvar(null); setAiLäge(null); setAiNotering(""); };

  /**
   * Frågar Claude när databasen inte räcker.
   *
   * Livsmedelsverket har råvaror: "hamburgare" är köttbiten på 200 kcal, inte
   * en Max-burgare på 540. Sökningen hittade något som HETTE rätt och var fel
   * med en faktor tre, utan att något avslöjade det.
   *
   * Svaret ersätter aldrig en databasträff — det används bara när behöverAI
   * säger att träffen inte duger.
   */
  const frågaAI = async (fråga) => {
    setAiLäge("frågar");
    try {
      const r = await fetch("https://askr-coach.vercel.app/api/coach", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ system: MAT_SYSTEM, meddelande: fråga }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.fel || "kunde inte fråga");
      const t = tolkaMatsvar(d.text);
      if (!t.ok) {
        // "Vet inte" är ett giltigt svar, inte ett fel att dölja. Databasens
        // uppskattning står kvar och användaren får veta varför.
        setAiSvar(null);
        setAiLäge(t.skäl === "vet-inte" ? "vet-inte" : "fel");
        setAiNotering(t.notering || "");
        // den ger åtminstone en portionsskalning att utgå från.
        return;
      }
      setAiSvar(t);
      setAiLäge("klar");
    } catch (e) {
      setAiSvar(null);
      setAiLäge("fel");
      setAiNotering("");
    }
  };

  const uppskatta = () => {
    if (!text.trim()) return;
    setAiSvar(null); setAiLäge(null); setAiNotering(""); setSkafferiTräff(null);

    // SKAFFERIET SÖKS FÖRST — även från mikrofonen.
    //
    // Snabbloggen skrev bara fritext och gick rakt till uppskattning; en vara
    // man själv sparat kunde aldrig hittas den vägen. Säger man "kvarg" och har
    // en favoritsort i skafferiet är det nästan säkert den man menar, med exakta
    // värden från förpackningen i stället för en uppskattning.
    //
    // Bara vid TYDLIG träff: namnet ska börja med det man sagt. Annars skulle
    // "kycklinggryta" fastna på en sparad "kyckling" och ge fel mat.
    const rent = rensaSökfras(text) || text;
    const ord = rent.trim().toLowerCase();
    if (ord.length >= 3 && skafferi.length) {
      const träff = skafferi.find(v => {
        const n = String(v.name || "").toLowerCase();
        return n.startsWith(ord) || ord.startsWith(n);
      });
      if (träff) {
        setSkafferiTräff({ vara: träff, gram: gramUrText(text) || träff.portion || 100 });
        setEst(null); setFråga(null);
        return;
      }
    }

    const d = mealDecision(text);
    if (d.kind === "described") {
      const e = estimateMeal(text, portion);
      setEstText(text); setEst(e); setFråga(null);
      if (behöverAI(text, e)) frågaAI(text, e);
      return;
    }

    // OKÄND MAT GÅR TILL AI:N, INTE TILL STORLEKSFRÅGAN.
    //
    // "dubbel orginalmål på max" gav kind=unknown — ingen komponent kändes
    // igen — och appen svarade med "Ungefär hur stor måltid?". Men storleken
    // är inte det okända där; RÄTTEN är det. Att fråga liten/normal/stor om
    // något appen inte vet vad det är ger ett tal ur tomma luften.
    //
    // Och det är precis de här fraserna som Claude klarar bäst: kedjornas
    // menyer, färdigrätter, det man beställer och inte lagar.
    //
    // Storleksfrågan står kvar som fallback när AI:n inte vet heller.
    // INGEN KLICKAR FRAM AI:N. Hittar databasen inte maten frågas modellen
    // direkt. Storleksrutorna liten/normal/stor var det bästa som fanns innan
    // AI:n, och är nu ett gissningssteg som kostar ett tryck och ger ett sämre
    // svar: "ungefär hur stor måltid?" om något appen inte vet vad det är ger
    // ett tal ur tomma luften — och det talet hamnar i dagens summa som om det
    // vore mätt.
    //
    // Även måltidsord som "lunch" går hit. Modellen får svara att den inte vet,
    // och det är ärligare än att skala en gissad genomsnittsmåltid.
    setEstText(text); setEst(estimateMeal(text, portion)); setFråga(null);
    frågaAI(text);
  };
  const välj = val => {
    const t = /^__/.test(val) ? val : text + " " + val;
    setEstText(t); setEst(estimateMeal(t, portion)); setFråga(null);
  };
  const byting = p => { setPortion(p); setEst(estimateMeal(estText || text, p)); };

  // Valt produkt: texten skrivs om med produktens fulla namn, så uppskattningen
  // görs om mot rätt vara. Ordet ersätts i stället för att läggas till —
  // "lätta lättmargarin 39%" hade matchat två gånger.
  const väljProdukt = a => {
    setValdProdukt(a);
    const bas = estText || text;
    const ny = bas.replace(new RegExp(est.produktval.ord, "i"), a.name);
    setEstText(ny);
    setEst(estimateMeal(ny, portion));
  };
  /**
   * Loggar AI-svaret. Märks med quality "ai" hela vägen, så dataConfidence kan
   * skilja det från en vägd portion och från databasens egen uppskattning.
   */
  const läggAI = a => {
    const post = {
      id: nyId("f_"), name: a.namn,
      kcal: a.kcal, protein: a.protein, carbs: a.carbs, fat: a.fat,
      ...(a.gram ? { grams: a.gram } : {}),
      // Ett menyalternativ bär ingen egen säkerhet — den gäller hela svaret,
      // alltså modellens tillit till kedjans näringsvärden.
      ts: Date.now(), quality: "ai", source: "ai",
      säkerhet: a.säkerhet || (aiSvar && aiSvar.säkerhet) || "medel",
    };
    onLägg(post);
    // FRÅGAN KOMMER EFTER LOGGNINGEN, inte före. Maten är redan registrerad när
    // erbjudandet dyker upp — annars vore det ett hinder mellan användaren och
    // det hen kom för att göra.
    if (onLoggad) onLoggad(post);
    nollställ();
  };

  const lägg = () => {
    const e = estimateMeal(estText || text, portion);
    const post = buildEstimatedEntry(text, e);
    let sparad = null;
    if (post) onLägg(sparad = {
      id: nyId("f_"), ...post,
      // MÄNGDEN SPARAS SOM DEN ANGAVS.
      //
      // "2 knäckebröd" räknades om till 22 g för näringen, men listan visade
      // sedan "22 g" — ett tal användaren aldrig sagt och inte känner igen.
      // Antalet är det man minns; gramtalet är motorns mellansteg.
      ...(e.angivetAntal ? { antal: e.angivetAntal.antal, antalOrd: e.angivetAntal.ord } : {}),
      ...(e.angivenMängd && !e.angivetAntal ? { grams: e.angivenMängd } : {}),
    });
    if (sparad && onLoggad) onLoggad(sparad);
    nollställ();
  };

  const lyssna = () => {
    if (lyssnar) { if (stoppa.current) stoppa.current(); setLyssnar(false); return; }
    if (!stöd.ok) { setRöstNote(stöd.note); return; }
    setRöstNote(null); setLyssnar(true); setNivå(0);
    stoppa.current = createDictation({
      onResult: t => setText(t),
      onError: (kod, note) => setRöstNote(note),
      onLevel: n => setNivå(n),
      onEnd: () => { setLyssnar(false); setNivå(0); },
    });
  };

  return (
    <div style={{ ...card, marginBottom: 18 }}>
      <div style={{ ...label(), marginBottom: 9 }}>Beskriv eller säg vad du åt</div>
      <div style={{ display: "flex", gap: 8 }}>
        <input value={text} onChange={e => { setText(e.target.value); setEst(null); setFråga(null); }}
          onKeyDown={e => { if (e.key === "Enter") uppskatta(); }}
          placeholder={lyssnar ? "Lyssnar…" : "t.ex. kyckling med ris och broccoli"}
          style={{ flex: 1, minWidth: 0, background: C.card2, color: C.text, border: `1px solid ${lyssnar ? C.accent : C.border}`, borderRadius: 12, padding: "12px 14px", fontSize: 14, boxSizing: "border-box" }} />
        <button onClick={lyssna} aria-label={lyssnar ? "Sluta lyssna" : "Säg måltiden"} style={{
          width: 46, minHeight: 44, flexShrink: 0, borderRadius: 12, cursor: "pointer",
          border: `1px solid ${lyssnar ? C.accent : C.border}`,
          background: lyssnar ? tint(.12) : C.card2,
          color: stöd.ok ? (lyssnar ? C.accentText : C.text) : C.muted, fontSize: 19,
          // Ringen växer med ljudnivån. Det är den enda återkopplingen som
          // fungerar på håll: man ser att mikrofonen hör en utan att läsa text.
          boxShadow: lyssnar && nivå > 0.05
            ? `0 0 0 ${Math.round(2 + nivå * 7)}px ${tint(0.16)}` : "none",
          transition: "box-shadow 90ms linear",
        }}>
          <Ikon name={lyssnar ? "stopp" : "mikrofon"} size={19}
            color={stöd.ok ? (lyssnar ? C.accentText : C.text) : C.muted} />
        </button>
      </div>
      {röstNote && <div style={{ fontSize: 11.5, color: C.recovering, lineHeight: 1.5, marginTop: 8 }}>{röstNote}</div>}

      {/* Vanliga helheter. Skriver man "köttbullar" åt man sällan bara
          köttbullar — potatis, sås och lingon följde med, och utan dem blir
          måltiden systematiskt underskattad. Förslagen FYLLER bara fältet;
          ingenting loggas och ingenting antas. Man ser meningen och kan ändra
          den innan något sparas. */}
      {!est && !fråga && förslag.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 10 }}>
          {förslag.map(f => (
            <button key={f} onClick={() => { setText(f); setEst(null); setFråga(null); }} style={{
              padding: "8px 12px", borderRadius: 999, minHeight: 44, cursor: "pointer", fontSize: 12.5,
              border: `1px solid ${C.border}`, background: C.card2, color: C.text2, textAlign: "left",
            }}>{f}</button>
          ))}
        </div>
      )}

      {!est && !fråga && (
        <button onClick={uppskatta} disabled={!text.trim()}
          style={{ ...btnGhost, marginTop: 12, opacity: text.trim() ? 1 : 0.4 }}>Uppskatta måltiden</button>
      )}

      {fråga && (
        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: 13, marginBottom: 9 }}>{fråga.q}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
            {fråga.opts.map(([val, l]) => (
              <button key={val} onClick={() => välj(val)} style={{
                padding: "10px 14px", minHeight: 44, borderRadius: 999, cursor: "pointer",
                border: `1px solid ${C.border}`, background: C.card2, color: C.text2, fontSize: 12.5,
              }}>{l}</button>
            ))}
          </div>
        </div>
      )}

      {/* TRÄFF I SKAFFERIET. Exakta värden från förpackningen slår alltid en
          uppskattning — och det man sparat är nästan alltid det man menar. */}
      {skafferiTräff && (
        <div style={{ ...card, padding: 15, marginTop: 14, borderColor: C.accent }}>
          <div style={{ ...label(C.accentText), marginBottom: 7 }}>Ur ditt skafferi</div>
          <div style={{ ...hdr(15), marginBottom: 4 }}>{skafferiTräff.vara.name}</div>
          <div style={{ fontFamily: MONO, fontSize: 13, color: C.text2 }}>
            {Math.round((skafferiTräff.vara.kcal || 0) * (skafferiTräff.vara.portionsMat ? 1 : skafferiTräff.gram / 100))} kcal
            {" · P "}{Math.round((skafferiTräff.vara.protein || 0) * (skafferiTräff.vara.portionsMat ? 1 : skafferiTräff.gram / 100))} g
            {!skafferiTräff.vara.portionsMat && ` · ${skafferiTräff.gram} g`}
          </div>

          {/* Portionsknappar: dina egna först, sedan förpackningens och 100 g. */}
          {!skafferiTräff.vara.portionsMat && portionsval(skafferiTräff.vara).length > 1 && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 11 }}>
              {portionsval(skafferiTräff.vara).map(pt => (
                <button key={pt.namn + pt.gram}
                  onClick={() => setSkafferiTräff(t => ({ ...t, gram: pt.gram }))}
                  data-skafferi-portion="1"
                  style={{
                    padding: "7px 12px", minHeight: 38, borderRadius: 999, cursor: "pointer", fontSize: 12,
                    border: `1px solid ${skafferiTräff.gram === pt.gram ? C.accent : C.border}`,
                    color: skafferiTräff.gram === pt.gram ? C.accentText : C.muted,
                    background: skafferiTräff.gram === pt.gram ? tint(.08) : C.card2,
                  }}>{pt.namn}</button>
              ))}
            </div>
          )}

          <button onClick={() => {
            const v = skafferiTräff.vara;
            onLägg({
              id: nyId("f_"), foodId: v.id, name: v.name,
              ...(v.portionsMat ? {} : { grams: skafferiTräff.gram }),
              ts: Date.now(),
            });
            setSkafferiTräff(null); nollställ();
          }} data-logga-skafferi="1" style={{ ...btnPrimary, marginTop: 12 }}>
            Lägg till <span style={{ fontSize: 18 }}>+</span>
          </button>
          <button onClick={() => { setSkafferiTräff(null); setEst(estimateMeal(text, portion)); setEstText(text); }}
            style={{ ...btnText, marginTop: 6, minHeight: 40 }}>
            Nej, uppskatta i stället
          </button>
        </div>
      )}

      {est && (
        <div style={{ marginTop: 14 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
            <span style={{ ...hdr(24) }}>{est.kcal}</span>
            <span style={{ fontSize: 12, color: C.muted }}>kcal · troligen {est.estimateLow}–{est.estimateHigh}</span>
          </div>
          <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>
            P {est.protein} g · K {est.carbs} g · F {est.fat} g
          </div>
          <div style={{ fontSize: 11.5, color: C.muted, lineHeight: 1.55, marginTop: 7 }}>{est.assumptions}</div>
          {/* PORTIONSFRÅGAN GÖMS NÄR MÄNGDEN STÅR I TEXTEN.
              Skriver man "100 g keso" har man mätt. Att då fråga om
              liten/normal/stor är att erbjuda sig att skala om ett tal
              användaren redan vet — och knapparna såg ut som ett obligatoriskt
              steg innan man fick logga. */}
          {/* PRODUKTVALET KOMMER FÖRE PORTIONSFRÅGAN.
              Skriver man "2 knäckebröd med lätta" är storleken inte det osäkra
              — sorten är det. Lätta 39 % och Mini Lätta 30 % ligger 17 % isär i
              energi, och det är en större skillnad än liten/normal/stor gör.

              Frågan ställs bara när alternativen faktiskt skiljer sig, och
              aldrig om råvaror: den som skriver "kyckling" menar kyckling och
              vill inte gå igenom en produktkatalog. */}
          {est.produktval ? (
            <div style={{ marginTop: 12 }}>
              <div style={{ ...label(), color: C.muted, marginBottom: 7 }}>
                Vilken {est.produktval.ord}?
              </div>
              {est.produktval.alternativ.map(a => (
                <button key={a.id} onClick={() => väljProdukt(a)} data-produkt="1"
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10,
                    width: "100%", textAlign: "left", padding: "10px 12px", marginBottom: 6,
                    borderRadius: 12, minHeight: 44, cursor: "pointer",
                    border: `1px solid ${valdProdukt && valdProdukt.id === a.id ? C.accent : C.border}`,
                    background: valdProdukt && valdProdukt.id === a.id ? tint(.08) : C.card2,
                    color: C.text,
                  }}>
                  <span style={{ fontSize: 12.5, minWidth: 0 }}>{a.name}</span>
                  <span style={{ fontFamily: MONO, fontSize: 11, color: C.muted, flexShrink: 0 }}>
                    {a.kcal} kcal/100 g
                  </span>
                </button>
              ))}
            </div>
          ) : est.angivenMängd ? (
            <div style={{ fontSize: 11.5, color: C.muted, marginTop: 10 }}>
              {est.angivetAntal
                ? `Räknat på ${est.angivetAntal.antal} ${est.angivetAntal.ord} (${est.angivenMängd} g).`
                : `Räknat på ${est.angivenMängd} g som du angav.`}
            </div>
          ) : null}
          {/* AI-SVARET ÄR ETT ALTERNATIV, INTE EN ERSÄTTNING.
              Databasens tal står kvar ovanför. Den som skrev "hamburgare från
              max" ser båda: 620 kcal ur råvarutabellen och 540 ur Claudes
              kunskap om kedjans meny — och väljer själv.

              Att byta ut talet tyst hade gjort appen omöjlig att lita på: man
              skulle inte veta om siffran var mätt eller minnd. */}
          {aiLäge === "frågar" && (
            <div style={{ ...label(C.accentText), marginTop: 14, textAlign: "center" }}>
              Frågar coachen om rätten…
            </div>
          )}

          {/* MENYN NÄR FRASEN ÄR TVETYDIG.
              "max hamburgare" kan vara Original på 449 kcal eller Dubbel
              Classic på 840 — nästan dubbelt. Att låta modellen välja åt
              användaren vore att logga en gissning som ser ut som ett svar.

              Korten är valbara, inte informativa: ett tryck loggar. Ett extra
              bekräftelsesteg för något man redan pekat på är ett steg för
              mycket i en logg man gör flera gånger om dagen. */}
          {aiLäge === "klar" && aiSvar && aiSvar.flera && (
            <div style={{ marginTop: 14 }}>
              <div style={{ ...label(C.accentText), marginBottom: 8 }}>{aiSvar.fråga}</div>
              {aiSvar.alternativ.map(a => (
                <button key={a.namn} onClick={() => läggAI(a)} data-ai-alt="1"
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10,
                    width: "100%", textAlign: "left", padding: "12px 14px", marginBottom: 7,
                    borderRadius: 12, minHeight: 44, cursor: "pointer",
                    border: `1px solid ${C.border}`, background: C.card2, color: C.text,
                  }}>
                  <span style={{ fontSize: 13, minWidth: 0 }}>{a.namn}</span>
                  <span style={{ fontFamily: MONO, fontSize: 11.5, color: C.muted, flexShrink: 0, whiteSpace: "nowrap" }}>
                    ~{a.kcal} kcal · P {a.protein}
                  </span>
                </button>
              ))}
              <div style={{ fontSize: 11.5, color: C.muted, marginTop: 4, lineHeight: 1.5 }}>
                Ingen passar? Skriv rätten närmare — till exempel "dubbel original på max".
              </div>
            </div>
          )}

          {aiLäge === "klar" && aiSvar && !aiSvar.flera && (
            <button onClick={() => läggAI(aiSvar)} data-ai-svar="1"
              style={{
                width: "100%", textAlign: "left", marginTop: 14, padding: "14px 15px",
                borderRadius: 14, minHeight: 44, cursor: "pointer",
                border: `1px solid ${C.accent}`, background: tint(.07), color: C.text,
              }}>
              <div style={{ ...label(C.accentText), marginBottom: 7 }}>Coachen känner igen rätten</div>
              <div style={{ ...hdr(15), marginBottom: 4 }}>{aiSvar.namn}</div>
              <div style={{ fontFamily: MONO, fontSize: 13, color: C.text2 }}>
                ~{aiSvar.kcal} kcal · P {aiSvar.protein} g · K {aiSvar.carbs} g · F {aiSvar.fat} g
              </div>
              <div style={{ fontSize: 11.5, color: C.muted, marginTop: 7, lineHeight: 1.5 }}>
                {aiSvar.gram ? `Ca ${aiSvar.gram} g. ` : ""}
                {aiSvar.säkerhet === "hög" ? "Bygger på kedjans egna näringsvärden."
                  : aiSvar.säkerhet === "medel" ? "Rätten känns igen, men inte exakt vilken variant."
                  : "Uppskattat ur liknande rätter — osäkert."}
                {aiSvar.notering ? ` ${aiSvar.notering}` : ""}
              </div>
            </button>
          )}

          {/* NÄR MODELLEN INTE VET säger vyn vad man kan göra, i stället för
              att bara konstatera. Storleksrutorna satt här förut. */}
          {(aiLäge === "vet-inte" || aiLäge === "fel") && (
            <div style={{ ...card, padding: 13, marginTop: 14, fontSize: 12.5, color: C.muted, lineHeight: 1.55 }}>
              {aiLäge === "fel"
                ? "Kunde inte nå coachen. "
                : `Coachen känner inte igen rätten${aiNotering ? `: ${aiNotering}` : "."} `}
              Talet ovan bygger på databasens råvaror och kan vara lågt för
              restaurangmat — skriv mängden ("200 g kyckling") eller rätten
              närmare, så räknar AP Body om.
            </div>
          )}

          <button onClick={lägg} style={{ ...btnPrimary, marginTop: 13 }}>Lägg till — uppskattat <span style={{ fontSize: 18 }}>+</span></button>
        </div>
      )}
    </div>
  );
}

/* ── LOGGA ── */

function Logga({ onLägg, foodLog, skafferi = [], setSkafferi, onLoggad, onErbjud }) {
  const [skannar, setSkannar] = useState(false);
  const [visarSkafferi, setVisarSkafferi] = useState(false);
  const [redigerar, setRedigerar] = useState(null);
  const [nyPortion, setNyPortion] = useState({ namn: "", gram: "" });
  const fältStil = {
    width: "100%", padding: "10px 12px", borderRadius: 10, minHeight: 40,
    border: `1px solid ${C.border}`, background: C.card, color: C.text, fontSize: 13,
  };
  const [fotar, setFotar] = useState(false);
  const [sök, setSök] = useState("");
  const [vald, setVald] = useState(null);
  const [gram, setGram] = useState(100);

  // MOTORNS sökning, inte en egen. Matvyn hade en egen name.includes(), som
  // matchade inuti ord och gav "läsk" → Fläskfilé. Motorns searchFoods har
  // funnits hela tiden med stavfelstolerans, trigram-likhet, synonymer och
  // historikvikt — 2.0 anropade den bara aldrig. En andra sökning hade blivit
  // en andra sanning om vad maten heter.
  const träffar = useMemo(() => {
    const q = sök.trim();
    return q.length < 2 ? [] : (searchFoods(q, null, foodLog, 25, skafferi) || []);
  }, [sök, foodLog]);

  // OPEN FOOD FACTS SOM TILLÄGG, EFTER LIVSMEDELSVERKET.
  //
  // Livsmedelsverket har 2 679 poster men NOLL märkesvaror. Mätt: "lindahls",
  // "oatly", "barebells" och "nocco" ger 0 träffar. OFF har 27 164 svenska
  // produkter — Barebells 66, Nocco 59, Oatly 41.
  //
  // Söks live via proxyn, ALDRIG inbakat: 27 000 poster hade fördubblat
  // appbundeln. Och söks först efter 400 ms paus — OFF rate-limitar globalt,
  // och en sökning per tangenttryck vore fem anrop för ett ord.
  //
  // Träffarna märks "Open Food Facts · overifierad", samma som streckkoden.
  // Datan är folkbidragen; Livsmedelsverkets är analyserad.
  const [offTräffar, setOffTräffar] = useState([]);
  const [offLäge, setOffLäge] = useState(null);   // söker | klar | offline
  useEffect(() => {
    const q = sök.trim().toLowerCase();
    if (q.length < 3) { setOffTräffar([]); setOffLäge(null); return; }
    let lever = true;
    setOffLäge("söker");
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`https://askr-coach.vercel.app/api/foods?q=${encodeURIComponent(q)}`);
        const d = await r.json();
        if (!lever) return;
        // Skafferiet och Livsmedelsverket vinner: en OFF-träff med samma
        // streckkod som en sparad vara är en dubblett.
        const kända = new Set((skafferi || []).map(v => v.barcode).filter(Boolean));
        setOffTräffar((d.träffar || []).filter(f => !kända.has(f.barcode)));
        setOffLäge(d.otillgänglig ? "offline" : "klar");
      } catch (e) {
        if (lever) { setOffTräffar([]); setOffLäge("offline"); }
      }
    }, 400);
    return () => { lever = false; clearTimeout(t); };
  }, [sök]);

  if (vald) {
    // Number() så ett tomt fält under redigering ger 0 i förhandsvisningen,
    // inte NaN.
    const k = n => Math.round(n * (Number(gram) || 0) / 100);
    return (
      <div>
        <button onClick={() => setVald(null)} style={{ ...btnGhost, marginBottom: 16 }}>‹ Tillbaka till sökningen</button>
        <div style={hdr(19)}>{vald.name}</div>
        <div style={{ fontSize: 12.5, color: C.muted, marginTop: 5 }}>Per 100 g: {vald.kcal} kcal · P {vald.protein} · K {vald.carbs} · F {vald.fat}</div>

        <div style={{ ...card, marginTop: 18 }}>
          <div style={{ ...label(), textAlign: "center", marginBottom: 10 }}>Mängd</div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14 }}>
            <button onClick={() => setGram(g => Math.max(5, (Number(g) || 0) - 25))} style={{ width: 46, height: 46, borderRadius: 999, border: `1px solid ${C.border}`, background: C.card2, color: C.text, fontSize: 22, cursor: "pointer" }} aria-label="Minska">−</button>
            {/* GRAMTALET GÅR ATT SKRIVA, inte bara stega.
                Steget är 25 g: vill man ha 165 g krävs sju tryck från 100, och
                träffar man fel får man börja om. Ett fält löser det på en
                sekund, och stegknapparna finns kvar för finjustering.

                Samma mönster som streckkoden och fotologgningen redan använder
                — det här var den enda gramväljaren utan skrivbart fält. */}
            <div style={{ minWidth: 92, textAlign: "center" }}>
              <input value={gram} inputMode="numeric" data-gram="1" aria-label="Mängd i gram"
                onChange={e => {
                  const r = e.target.value.replace(/\D/g, "").slice(0, 4);
                  // Tomt fält tillåts under redigering — annars hoppar det
                  // tillbaka till 0 så fort man raderar för att skriva om.
                  setGram(r === "" ? "" : Math.min(5000, Number(r)));
                }}
                onBlur={() => { if (gram === "" || Number(gram) < 1) setGram(100); }}
                style={{
                  ...hdr(29), width: 92, textAlign: "center", padding: 0,
                  background: "none", border: "none", borderBottom: `1px solid ${C.border}`,
                  color: C.text, outline: "none",
                }} />
              <div style={label()}>gram</div>
            </div>
            <button onClick={() => setGram(g => (Number(g) || 0) + 25)} style={{ width: 46, height: 46, borderRadius: 999, border: `1px solid ${C.border}`, background: C.card2, color: C.text, fontSize: 22, cursor: "pointer" }} aria-label="Öka">+</button>
          </div>
        </div>

        <div style={{ ...statRow, marginTop: 16 }}>
          {[["kcal", k(vald.kcal)], ["Protein", k(vald.protein) + " g"], ["Kolh.", k(vald.carbs) + " g"], ["Fett", k(vald.fat) + " g"]].map(([l, v], i) => (
            <div key={l} style={statCell(i)}>
              <div style={label()}>{l}</div>
              <div style={{ ...hdr(17), marginTop: 3 }}>{v}</div>
            </div>
          ))}
        </div>

        {/* NaN-SKYDD. Fältet får vara tomt under redigering, men en post med
            grams: "" ger NaN i näringsräkningen och förgiftar dagssumman tyst. */}
        <button onClick={() => {
          const g = Number(gram) || 100;
          // EN OFF-VARA BÄR SINA EGNA TAL. foodId "off_…" finns inte i
          // FOOD_INDEX, och utan egna tal hade computeNutrition räknat den som
          // noll — samma fel som skafferiet hade en gång. Posten får kcal och
          // makron direkt, skalade till gram, och märks med källan.
          const post = vald.källa === "off"
            ? { id: nyId("f_"), name: vald.name, grams: g, ts: Date.now(), source: "off",
                kcal: Math.round(vald.kcal * g / 100), protein: Math.round(vald.protein * g / 10) / 10,
                carbs: vald.carbs != null ? Math.round(vald.carbs * g / 10) / 10 : null,
                fat: vald.fat != null ? Math.round(vald.fat * g / 10) / 10 : null,
                barcode: vald.barcode || null }
            : { id: nyId("f_"), foodId: vald.id, name: vald.name, grams: g, ts: Date.now() };
          onLägg(post); setVald(null); setSök("");
        }}
          style={{ ...btnPrimary, marginTop: 20 }}>Lägg till <span style={{ fontSize: 19 }}>+</span></button>
      </div>
    );
  }

  // Skanningen ersätter loggvyn medan den pågår i stället för att ligga i ett
  // ark ovanpå — kameran ska inte kunna bli kvar bakom något annat.
  if (skannar) return <Streckkod
    onLägg={p => { onLägg(p); setSkannar(false); }}
    onStäng={() => setSkannar(false)}
    // Erbjudandet i stället för tyst sparning: posten läggs i erbjudande-läget
    // och användaren väljer. Redan sparade varor frågas inte om igen.
    onSpara={ny => {
      if (!setSkafferi || !ny) return;
      if (redanISkafferiet(skafferi, ny)) return;
      if (onErbjud) onErbjud({ ...ny, _skafferipost: true });
    }} />;

  // Samma skäl som för skanningen: fotovyn ersätter loggvyn i stället för att
  // ligga i ett ark, så kameran aldrig blir kvar bakom något annat.
  if (fotar) return <FotoMaltid onLägg={p => { onLägg(p); setFotar(false); }} onClose={() => setFotar(false)} />;

  return (
    <div>
      <SnabbLogg onLägg={onLägg} onLoggad={onLoggad} skafferi={skafferi} />

      <button onClick={() => setSkannar(true)} style={{
        display: "flex", alignItems: "center", justifyContent: "center", gap: 9,
        width: "100%", marginBottom: 12, padding: "12px 14px", borderRadius: 12, minHeight: 44,
        border: `1px solid ${C.border}`, background: C.card2, color: C.text, cursor: "pointer",
        fontFamily: HFONT, fontSize: 12, fontWeight: 700, letterSpacing: 1.1, textTransform: "uppercase",
      }}>
        <Ikon name="streckkod" size={16} color="currentColor" /> Skanna streckkod
      </button>

      {/* SKAFFERIET. Varorna gick bara att nå via sökning — vill man rätta ett
          näringsvärde fanns ingen väg alls. Knappen visas bara när det finns
          något att visa; en tom lista är brus. */}
      {skafferi.length > 0 && (
        <button onClick={() => setVisarSkafferi(v => !v)} data-skafferi-knapp="1"
          aria-expanded={visarSkafferi} style={{
          display: "flex", alignItems: "center", justifyContent: "center", gap: 9,
          width: "100%", marginBottom: 12, padding: "12px 14px", borderRadius: 12, minHeight: 44,
          border: `1px solid ${visarSkafferi ? C.accent : C.border}`,
          background: visarSkafferi ? tint(.08) : C.card2,
          color: visarSkafferi ? C.accentText : C.text, cursor: "pointer",
          fontFamily: HFONT, fontSize: 12, fontWeight: 700, letterSpacing: 1.1, textTransform: "uppercase",
        }}>
          <Ikon name="skafferi" size={16} color="currentColor" /> Skafferiet ({skafferi.length})
        </button>
      )}

      {visarSkafferi && (
        <div style={{ marginBottom: 14 }}>
          {sorteratSkafferi(skafferi, foodLog).map(v => {
            const öppen = redigerar === v.id;
            const enhet = v.portionsMat ? "per portion" : "per 100 g";
            return (
              <div key={v.id} style={{
                border: `1px solid ${C.border}`, background: C.card2,
                borderRadius: 12, marginBottom: 7, overflow: "hidden",
              }}>
                <button onClick={() => setRedigerar(öppen ? null : v.id)}
                  data-skafferi-post="1" aria-expanded={öppen}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10,
                    width: "100%", textAlign: "left", padding: "12px 14px", minHeight: 44,
                    background: "none", border: "none", color: C.text, cursor: "pointer",
                  }}>
                  {/* Produktbild som miniatyr: känns igen på en blick, till
                      skillnad från ett namn man kanske inte minns. */}
                  {v.bild && (
                    <img src={v.bild} alt="" style={{
                      width: 38, height: 38, objectFit: "cover", borderRadius: 8,
                      flexShrink: 0, marginRight: 2,
                    }} />
                  )}
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span style={{ fontSize: 13.5, display: "block" }}>{v.name}</span>
                    <span style={{ fontFamily: MONO, fontSize: 11, color: C.muted }}>
                      {Math.round(v.kcal)} kcal · P {v.protein} · {enhet}
                    </span>
                  </span>
                  <span style={{ color: C.muted, fontSize: 15, flexShrink: 0,
                    transform: öppen ? "rotate(180deg)" : "none", transition: "transform 150ms" }}>⌄</span>
                </button>

                {öppen && (
                  <div style={{ padding: "0 14px 14px" }}>
                    <div style={{ fontSize: 11.5, color: C.muted, marginBottom: 9, lineHeight: 1.5 }}>
                      Värdena gäller {enhet}. Rätta dem om förpackningen säger något annat.
                    </div>
                    <input value={v.name} data-skafferi-namn="1" aria-label="Namn"
                      onChange={e => setSkafferi(x => uppdateraSkafferi(x, v.id, { name: e.target.value }))}
                      style={fältStil} />
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7, marginTop: 8 }}>
                      {[["kcal", "kcal"], ["protein", "Protein"], ["carbs", "Kolhydrater"], ["fat", "Fett"],
                        ...(v.fiber != null ? [["fiber", "Fiber"]] : []),
                        ...(v.saturated != null ? [["saturated", "varav mättat"]] : []),
                        ...(v.sugar != null ? [["sugar", "varav socker"]] : []),
                        ...(v.salt != null ? [["salt", "Salt"]] : [])].map(([nyckel, etikett]) => (
                        <label key={nyckel} style={{ fontSize: 11, color: C.muted }}>
                          {etikett}
                          <input value={v[nyckel] ?? 0} inputMode="decimal"
                            data-skafferi-falt={nyckel} aria-label={etikett}
                            onChange={e => setSkafferi(x => uppdateraSkafferi(x, v.id, { [nyckel]: e.target.value }))}
                            style={{ ...fältStil, marginTop: 3, fontFamily: MONO, fontSize: 13 }} />
                        </label>
                      ))}
                    </div>
                    {/* EGNA PORTIONER. Förpackningen anger en portion; du äter
                        en annan. En skopa proteinpulver är 30 g för
                        tillverkaren men 45 g i din shaker, och att skriva om
                        gramtalet varje gång är precis det slitage som gör att
                        man slutar logga. */}
                    <div style={{ ...label(), color: C.muted, margin: "16px 0 7px" }}>
                      Mina portioner
                    </div>
                    {(v.portioner || []).length > 0 && (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                        {v.portioner.map(pt => (
                          <button key={pt.namn} onClick={() => setSkafferi(x => taBortPortion(x, v.id, pt.namn))}
                            data-portion-chip="1"
                            aria-label={`Ta bort portionen ${pt.namn}`}
                            style={{
                              padding: "6px 11px", minHeight: 36, borderRadius: 999, cursor: "pointer",
                              border: `1px solid ${C.border}`, background: C.card, color: C.text2, fontSize: 12,
                            }}>{pt.namn} · {pt.gram} g <span style={{ opacity: .5 }}>×</span></button>
                        ))}
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 6 }}>
                      <input value={nyPortion.namn} placeholder="t.ex. Skopa"
                        aria-label="Portionens namn" data-portion-namn="1"
                        onChange={e => setNyPortion(n => ({ ...n, namn: e.target.value }))}
                        style={{ ...fältStil, flex: 1 }} />
                      <input value={nyPortion.gram} placeholder="g" inputMode="numeric"
                        aria-label="Portionens gram" data-portion-gram="1"
                        onChange={e => setNyPortion(n => ({ ...n, gram: e.target.value.replace(/\D/g, "") }))}
                        style={{ ...fältStil, width: 72, fontFamily: MONO }} />
                      <button onClick={() => {
                        setSkafferi(x => läggTillPortion(x, v.id, nyPortion.namn, nyPortion.gram));
                        setNyPortion({ namn: "", gram: "" });
                      }} data-portion-spara="1"
                        style={{
                          padding: "0 15px", minHeight: 40, borderRadius: 10, cursor: "pointer",
                          border: "none", background: C.accent, color: C.onAccent, fontSize: 13, fontWeight: 600,
                        }}>+</button>
                    </div>

                    <button onClick={() => { setSkafferi(x => taBortUrSkafferi(x, v.id)); setRedigerar(null); }}
                      data-skafferi-tabort="1"
                      style={{
                        width: "100%", marginTop: 12, padding: "10px 0", minHeight: 44,
                        borderRadius: 999, border: `1px solid ${C.border}`,
                        background: "transparent", color: C.muted, fontSize: 12.5, cursor: "pointer",
                      }}>Ta bort ur skafferiet</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <button onClick={() => setFotar(true)} data-fotoknapp="1" style={{
        display: "flex", alignItems: "center", justifyContent: "center", gap: 9,
        width: "100%", marginBottom: 12, padding: "12px 14px", borderRadius: 12, minHeight: 44,
        border: `1px solid ${C.border}`, background: C.card2, color: C.text, cursor: "pointer",
        fontFamily: HFONT, fontSize: 12, fontWeight: 700, letterSpacing: 1.1, textTransform: "uppercase",
      }}>
        <Ikon name="kamera" size={16} color="currentColor" /> Fota måltiden
      </button>

      <input value={sök} onChange={e => setSök(e.target.value)} placeholder="Sök livsmedel…"
        style={{ width: "100%", background: C.card2, color: C.text, border: `1px solid ${C.border}`, borderRadius: 14, padding: "14px 16px", fontSize: 15, boxSizing: "border-box" }} />
      <div style={{ fontSize: 11.5, color: C.muted, marginTop: 8 }}>
        {FOOD_INDEX.length} livsmedel, i huvudsak från Livsmedelsverkets databas.
      </div>

      {sök.trim().length >= 2 && träffar.length === 0 && (
        <div style={{ padding: "22px 12px", textAlign: "center" }}>
          <div style={{ fontSize: 13.5, color: C.text, lineHeight: 1.6 }}>
            Inget i Livsmedelsverkets register heter ”{sök.trim()}”.
          </div>
          <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.6, marginTop: 8 }}>
            Registret namnger som ett register, inte som folk pratar. Beskriv
            måltiden med fältet överst i stället — då uppskattas den, och
            uppskattningen redovisas som en uppskattning.
          </div>
        </div>
      )}

      {träffar.map(f => (
        <button key={f.id} onClick={() => { setVald(f); setGram(100); }}
          style={{ width: "100%", textAlign: "left", padding: "14px 4px", minHeight: 44, boxSizing: "border-box", background: "none", border: "none", borderBottom: `1px solid ${C.border}`, color: C.text, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 14, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
          <span style={{ fontSize: 12, color: C.muted, flexShrink: 0 }}>{f.kcal} kcal · P {f.protein}</span>
        </button>
      ))}

      {/* OFF-TRÄFFAR EFTER LIVSMEDELSVERKETS, under egen rubrik. Källan syns
          — datan är folkbidragen och kan ha fel. */}
      {offTräffar.length > 0 && (
        <>
          <div style={{ ...label(), color: C.muted, margin: "16px 0 4px", display: "flex", alignItems: "center", gap: 8 }}>
            Märkesvaror
            <span style={{ fontSize: 9.5, color: C.recovering, fontWeight: 400, letterSpacing: .5 }}>
              Open Food Facts · overifierad
            </span>
          </div>
          {offTräffar.map(f => (
            <button key={f.id} onClick={() => { setVald(f); setGram(100); }} data-off-traff="1"
              style={{ width: "100%", textAlign: "left", padding: "14px 4px", minHeight: 44, boxSizing: "border-box", background: "none", border: "none", borderBottom: `1px solid ${C.border}`, color: C.text, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span style={{ minWidth: 0, overflow: "hidden" }}>
                <span style={{ fontSize: 14, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
                {f.brand && <span style={{ fontSize: 11, color: C.muted }}>{f.brand}</span>}
              </span>
              <span style={{ fontSize: 12, color: C.muted, flexShrink: 0 }}>{f.kcal} kcal · P {f.protein}</span>
            </button>
          ))}
        </>
      )}

      {/* ÄRLIGT OM NÄTET. Livsmedelsverket fungerar offline; OFF gör det inte.
          En tom lista utan förklaring ser ut som "finns inte". */}
      {sök.trim().length >= 3 && offLäge === "söker" && offTräffar.length === 0 && (
        <div style={{ fontSize: 11.5, color: C.muted, textAlign: "center", padding: "12px 0" }}>
          Söker märkesvaror…
        </div>
      )}
      {sök.trim().length >= 3 && offLäge === "offline" && (
        <div style={{ fontSize: 11.5, color: C.muted, textAlign: "center", padding: "12px 0", lineHeight: 1.5 }}>
          Märkesvaror kräver nät och kunde inte hämtas just nu.
        </div>
      )}
    </div>
  );
}

/* ── RECEPT ── */

/**
 * Recepten bär ingredienser (`i: [{id, g}]`), inte färdiga näringsvärden.
 * Näringen räknas därför ur livsmedelsdatabasen, per portion. Saknas en
 * ingrediens i databasen hoppas den över och receptet markeras som ofullständigt
 * — hellre en ärlig lucka än en tyst för låg siffra.
 */
function receptNäring(r) {
  const per = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  let saknas = 0;
  (r.i || []).forEach(ing => {
    const f = FOOD_INDEX.find(x => x.id === ing.id);
    if (!f) { saknas++; return; }
    const k = (ing.g || 0) / 100;
    per.kcal += f.kcal * k; per.protein += f.protein * k;
    per.carbs += f.carbs * k; per.fat += f.fat * k;
  });
  const portioner = r.servings || 1;
  return {
    kcal: Math.round(per.kcal / portioner),
    protein: Math.round(per.protein / portioner),
    carbs: Math.round(per.carbs / portioner),
    fat: Math.round(per.fat / portioner),
    saknas,
  };
}

const lägesknapp = på => ({
  flex: 1, padding: "11px 10px", borderRadius: 12, minHeight: 44, cursor: "pointer",
  border: `1px solid ${på ? C.accent : C.border}`, background: på ? tint(0.06) : C.card2,
  color: på ? C.accentText : C.text2, fontFamily: HFONT, fontSize: 12,
  fontWeight: 700, letterSpacing: 1.1, textTransform: "uppercase",
});

function Recept({ onLägg, nutritionTargets, profile = {}, setProfile, bred, foodLog = [], egnaRecept = [], setEgnaRecept }) {
  const [sök, setSök] = useState("");
  const [läge, setLäge] = useState("lista");
  // Receptlistan respekterar samma kostval som veckomenyn. Utan det skulle en
  // vegan få en vegansk vecka men en allätande sökträfflista — samma app som
  // säger två olika saker om vad hen äter.
  // EGNA RECEPT FILTRERAS INTE PÅ KOST.
  //
  // filterRecipes bedömer bankens recept utifrån taggade ingredienser. Ett eget
  // recept har inga sådana taggar och skulle falla bort ur varje filtrerad lista
  // — vilket vore fel: den som lagt in rätten vet själv vad den innehåller, och
  // att gömma användarens egen mat bakom en gissning om kost är övertramp.
  //
  const passande = useMemo(
    () => [
      // Egna recept först — man letar efter det man själv lagt in.
      ...(egnaRecept || []),
      ...filterRecipes({ diet: profile.diet || "omnivore", restrictions: profile.restrictions || [], dietApproach: profile.dietApproach || null }),
    ],
    [egnaRecept, profile.diet, (profile.restrictions || []).join(","), profile.dietApproach]
  );
  const lista = useMemo(() => {
    const q = sök.trim().toLowerCase();
    return (q ? passande.filter(r => (r.name || "").toLowerCase().includes(q)) : passande).slice(0, 40);
  }, [sök, passande]);

  if (läge === "eget") return (
    <CustomRecipe
      onClose={() => setLäge("lista")}
      onSpara={r => {
        // Sparas som vilket recept som helst — samma form som bankens, så det
        // fungerar i veckomenyn, inköpslistan och preferensberäkningen.
        setEgnaRecept(xs => [...(xs || []).filter(x => x.id !== r.id), r]);
        setLäge("lista");
      }} />
  );

  if (läge === "vecka") return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        <button onClick={() => setLäge("lista")} style={{ ...lägesknapp(false) }}>Alla recept</button>
        <button style={{ ...lägesknapp(true) }}>Veckomeny</button>
      </div>
      <MealPrepView nutritionTargets={nutritionTargets} profile={profile}
        setProfile={setProfile} onLägg={onLägg} bred={bred} foodLog={foodLog} />
    </div>
  );

  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        <button style={{ ...lägesknapp(true) }}>Alla recept</button>
        <button onClick={() => setLäge("vecka")} style={{ ...lägesknapp(false) }}>Veckomeny</button>
        {setEgnaRecept && (
          <button onClick={() => setLäge("eget")} data-nyttrecept="1"
            style={{ ...lägesknapp(false), marginLeft: "auto" }}>+ Eget</button>
        )}
      </div>
      <input value={sök} onChange={e => setSök(e.target.value)} placeholder="Sök recept…"
        style={{ width: "100%", background: C.card2, color: C.text, border: `1px solid ${C.border}`, borderRadius: 14, padding: "14px 16px", fontSize: 15, boxSizing: "border-box", marginBottom: 14 }} />
      {lista.length === 0 && (
        <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.6, padding: "18px 2px" }}>
          Inga recept matchar sökningen inom din kost. Ändra kosten under
          Veckomeny, eller sök på något annat.
        </div>
      )}
      {lista.map(r => {
        const n = receptNäring(r);
        return (
        <div key={r.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "11px 2px", borderBottom: `1px solid ${C.border}` }}>
          {/* MINIATYR, INTE STORT KORT. Listan är till för att hitta en rätt
              man redan tänkt på; bilden hjälper igenkänningen utan att göra
              varje rad tre gånger så hög. Saknas bilden lämnas ingen ruta —
              en tom platshållare drar mer uppmärksamhet än den förtjänar. */}
          {receptBild(r) && (
            <img src={receptBild(r)} alt="" loading="lazy"
              style={{ width: 48, height: 48, borderRadius: 10, objectFit: "cover", flexShrink: 0 }} />
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14 }}>{r.name}</div>
            <div style={{ fontSize: 11.5, color: C.muted, marginTop: 2 }}>
              {n.kcal} kcal · P {n.protein} g{r.time ? ` · ${r.time} min` : ""}
              {n.saknas ? " · ofullständig näring" : ""}
            </div>
          </div>
          <button onClick={() => onLägg({ id: nyId("f_"), name: r.name, kcal: n.kcal, protein: n.protein, carbs: n.carbs, fat: n.fat, ts: Date.now(), recipeId: r.id })}
            style={{ padding: "0 18px", minHeight: 44, borderRadius: 999, border: `1px solid ${C.accent}`, background: "transparent", color: C.accentText, fontSize: 12.5, cursor: "pointer", flexShrink: 0 }}>
            Logga
          </button>
        </div>
        );
      })}
    </div>
  );
}

/* ── VYN ── */

export function FoodView({ foodLog = [], setFoodLog, nutritionTargets, onSätta, profile, setProfile, weights = [], supplements, egnaRecept = [], setEgnaRecept, skafferi = [], setSkafferi }) {
  const [flik, setFlik] = useState("oversikt");
  const layout = useLayout();
  /**
   * VILKEN DAG SOM VISAS OCH LOGGAS PÅ.
   *
   * null = idag, och då används `Date.now()` rakt av — vanligaste fallet ska
   * inte kosta något. Ett valt datum är midnatt den dagen; klockslaget på en ny
   * post kommer från `stämplaDag`, som behåller nuvarande tid på det dygnet.
   */
  const [valdDag, setValdDag] = useState(null);
  const dagTs = valdDag != null ? valdDag : Date.now();
  const visarIdag = sammaDygn(dagTs, Date.now());

  const dagens = foodLog.filter(e => e && e.ts && sammaDygn(e.ts, dagTs));
  const totaler = dagensNutrition(foodLog, dagTs, skafferi);

  /**
   * EN CENTRAL OMSTÄMPLING, inte fem.
   *
   * Snabbloggen, sökningen, skafferiet, recepten, streckkoden, fotot och
   * AI-svaret bygger alla sin post med `ts: Date.now()` och skickar den hit.
   * Att låta var och en känna till den valda dagen hade betytt sju ställen att
   * glömma på — och en åttonde loggväg i framtiden hade tyst hamnat på fel dag.
   *
   * Här skrivs stämpeln om EN gång. Visas idag är `stämplaDag` en no-op.
   */
  const lägg = post => {
    setFoodLog(l => [...l, { ...post, ts: stämplaDag(valdDag, post.ts || Date.now()) }]);
    setFlik("oversikt");
  };

  // Erbjudandet att spara i skafferiet: posten som just loggades, eller null.
  const [erbjudande, setErbjudande] = useState(null);

  // Dagar med minst en post, nyast först — så pilarna hoppar till nästa dag som
  // faktiskt har något, i stället för att stega genom en tom vecka.
  const dagarMedLoggLista = useMemo(() => dagarMedLogg(foodLog), [foodLog]);

  /**
   * ERBJUDER ATT SPARA när maten inte fanns i databasen.
   *
   * Robert: "så slipper man komma ihåg". Att spara är annars något man måste
   * minnas att göra i efterhand, i en annan vy — och då gör man det inte.
   *
   * LIGGER I FoodView, INTE I LOGGA-FLIKEN. Loggning byter flik till Idag, så
   * en ruta i Logga-vyn hade aldrig synts. Första försöket gjorde precis det
   * felet; webbläsarkontrollen visade att erbjudandet aldrig nådde skärmen.
   *
   * BARA FÖR MAT DATABASEN INTE HADE. En keso som slogs upp i FOOD_INDEX finns
   * redan sökbar; att erbjuda ett skafferi för den vore brus.
   */
  const erbjudSpara = post => {
    if (!setSkafferi || !post || !post.name) return;
    if (post.foodId) return;
    // EN AI-POST ERBJUDS ALLTID — den kommer per definition från mat databasen
    // inte hade.
    //
    // För en uppskattad post räcker inte hits > 0 som villkor. "mormors
    // köttbullelåda" får hits 1 eftersom "köttbulle" matchar som DELORD, precis
    // som "hamburgare från max" matchade råvaran. Träffen finns men är svag, och
    // rätten går ändå inte att söka fram nästa gång.
    //
    // Villkoret är i stället om HELA texten redan är sökbar: hittar searchFoods
    // en post vars namn börjar med det man skrev, finns varan och erbjudandet
    // vore brus. "100 g keso" -> "Keso" stoppas; "mormors köttbullelåda" -> ingen
    // post börjar så, alltså erbjuds den.
    if (post.quality === "estimated") {
      const rent = String(post.name || "").toLowerCase()
        .replace(/\d+([.,]\d+)?\s*(gram|g|kg|dl|cl|ml|st)\b/g, "").trim();
      const träff = (searchFoods(rent, null, [], 1, skafferi) || [])[0];
      if (träff && träff.name.toLowerCase().startsWith(rent.split(" ")[0])) return;
    }
    if (redanISkafferiet(skafferi, { name: post.name })) return;
    setErbjudande(post);
  };

  // ÄNDRING OCH BORTTAGNING AV LOGGAD MAT.
  //
  // Man skriver fel mängd eller loggar fel sak, och utan de här två fanns
  // ingen väg tillbaka — dagens summa var fel resten av dygnet, och allt som
  // läser den (coachen, readiness-modifieraren, näringsmålen) räknade på det.
  const ändraPost = (id, delta) => setFoodLog(l => l.map(e => {
    // Poster utan gramtal (fotade, uppskattade) har inget att stega. Ett TOMT
    // fält är däremot en post mitt i en inskrivning — den ska gå att stega från,
    // och utan Number() ger "" + 5 strängen "5" i stället för talet 5.
    if (e.id !== id || e.grams == null || e.foodId == null) return e;
    const grams = Math.max(5, (Number(e.grams) || 0) + delta);
    // Näringen räknas om ur livsmedlet, inte skalas ur den gamla summan.
    // Skalning av ett redan avrundat tal driver iväg efter några ändringar.
    const f = e.foodId ? FOOD_INDEX.find(x => x.id === e.foodId) : null;
    if (!f) return { ...e, grams };
    const k = grams / 100;
    return { ...e, grams,
      kcal: Math.round((f.kcal || 0) * k), protein: Math.round((f.protein || 0) * k),
      carbs: Math.round((f.carbs || 0) * k), fat: Math.round((f.fat || 0) * k) };
  }));

  const taBortPost = id => setFoodLog(l => l.filter(e => e.id !== id));

  /**
   * Flyttar en post till ett annat datum och klockslag.
   *
   * Går datumet inte att tolka returnerar `flyttaPost` posten oförändrad — en
   * felskriven tid ska inte kunna kasta en måltid till 1970.
   */
  const flyttaPostITiden = (id, datum, tid) =>
    setFoodLog(l => l.map(e => (e.id === id ? flyttaPost(e, datum, tid) : e)));

  // Namnet är en etikett och rör inte näringen. Att låta en omdöpning räkna om
  // kalorierna vore att gissa att posten också fick nytt innehåll — och den som
  // rättar "kyckl" till "kyckling" har inte ätit något annat.
  const ändraNamnPost = (id, namn) => setFoodLog(l => l.map(e => e.id === id ? { ...e, name: namn } : e));

  // Sätter måltid uttryckligen. Postens egen meal vinner sedan över klockslaget
  // — en rättelse ska stå kvar.
  const sättMåltidPost = (id, typ) => setFoodLog(l => l.map(e => e.id === id ? { ...e, meal: typ } : e));

  /**
   * Skalar en post utan livsmedel med en andel: -0,1 tar bort tio procent.
   *
   * ALLA MAKRON FÖLJER MED. Att låta kcal ändras ensamt hade gjort posten
   * inkonsekvent — 380 kcal med 46 g protein finns inte som mat.
   */
  const skalaPost = (id, andel) => setFoodLog(l => l.map(e => {
    if (e.id !== id || e.foodId) return e;
    const f = Math.max(0.1, 1 + andel);
    const r = v => Math.round((Number(v) || 0) * f);
    return { ...e, kcal: r(e.kcal), protein: r(e.protein), carbs: r(e.carbs), fat: r(e.fat),
      ...(e.grams ? { grams: r(e.grams) } : {}) };
  }));

  /** Sätter kalorierna direkt och skalar makrona i samma förhållande. */
  const sättKcalPost = (id, värde) => setFoodLog(l => l.map(e => {
    if (e.id !== id || e.foodId) return e;
    const rensat = String(värde).replace(/\D/g, "").slice(0, 5);
    const nyKcal = rensat === "" ? 0 : Number(rensat);
    const gammal = Number(e.kcal) || 0;
    // Utan en tidigare summa finns inget förhållande att skala efter; då sätts
    // bara kalorierna och makrona lämnas som de är.
    if (!gammal) return { ...e, kcal: nyKcal };
    const f = nyKcal / gammal;
    const r = v => Math.round((Number(v) || 0) * f);
    return { ...e, kcal: nyKcal, protein: r(e.protein), carbs: r(e.carbs), fat: r(e.fat),
      ...(e.grams ? { grams: r(e.grams) } : {}) };
  }));

  /**
   * Sätter mängden till ett skrivet tal i stället för att stega.
   *
   * TOMT FÄLT TILLÅTS UNDER SKRIVANDET. Raderar man 100 för att skriva 250
   * passerar fältet genom tomt, och att då tvinga tillbaka en etta gör det
   * omöjligt att skriva. Näringen räknas på 0 så länge, och första siffran
   * rättar summan.
   */
  const sättGramPost = (id, värde) => setFoodLog(l => l.map(e => {
    if (e.id !== id) return e;
    const rensat = String(värde).replace(/\D/g, "").slice(0, 4);
    const grams = rensat === "" ? "" : Math.min(5000, Number(rensat));
    const f = e.foodId ? FOOD_INDEX.find(x => x.id === e.foodId) : null;
    if (!f) return { ...e, grams };
    const k = (Number(grams) || 0) / 100;
    return { ...e, grams,
      kcal: Math.round((f.kcal || 0) * k), protein: Math.round((f.protein || 0) * k),
      carbs: Math.round((f.carbs || 0) * k), fat: Math.round((f.fat || 0) * k) };
  }));

  return (
    <div style={{ padding: "16px 18px 72px" }}>
      <div style={{ textAlign: "center", ...hdr(20) }}>Mat</div>

      <div style={{ display: "flex", gap: 7, justifyContent: "center", margin: "16px 0 20px", borderBottom: `1px solid ${C.border}`, overflowX: "auto" }}>
        {[["oversikt", "Idag"], ["logga", "Logga"], ["recept", "Recept"], ["akut", "Akut"], ["tillskott", "Tillskott"]].map(([id, l]) => (
          <button key={id} onClick={() => setFlik(id)} style={{
            background: "none", border: "none", cursor: "pointer", padding: "15px 4px 12px", minHeight: 44,
            fontFamily: HFONT, fontSize: 11, fontWeight: 700, letterSpacing: 0.5, textTransform: "uppercase", whiteSpace: "nowrap",
            color: flik === id ? C.accentText : C.muted,
            borderBottom: `2px solid ${flik === id ? C.accent : "transparent"}`, marginBottom: -1,
          }}>{l}</button>
        ))}
      </div>

      {/* Erbjudandet står överst i Idag-vyn, dit man skickas efter loggning.
          Det är ett erbjudande, inte en fråga som blockerar — trycker man inte
          försvinner det vid nästa loggning. */}
      {flik === "oversikt" && erbjudande && (
        <div style={{ ...card, padding: 14, marginBottom: 14, borderColor: C.accent }}>
          <div style={{ ...label(C.accentText), marginBottom: 6 }}>Sparad i loggen</div>
          <div style={{ fontSize: 13, color: C.text, lineHeight: 1.55 }}>
            {erbjudande._skafferipost
              ? `Spara ”${erbjudande.name}” i skafferiet så hittar du den på namn nästa gång — utan att skanna om.`
              : `”${erbjudande.name}” fanns inte i livsmedelsdatabasen. Spara den i skafferiet så hittar du den på namn nästa gång.`}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button onClick={() => {
              // En skannad vara är redan en färdig skafferipost (per 100 g från
              // förpackningen). En loggad måltid måste räknas om först.
              setSkafferi(x => läggISkafferi(x,
                erbjudande._skafferipost ? erbjudande : skafferiFrånPost(erbjudande)));
              setErbjudande(null);
            }} data-spara-erbjudande="1"
              style={{
                flex: 1, padding: "11px 0", minHeight: 44, borderRadius: 999, cursor: "pointer",
                border: "none", background: C.accent, color: C.onAccent, fontSize: 12.5, fontWeight: 600,
              }}>Spara</button>
            <button onClick={() => setErbjudande(null)}
              style={{
                flex: 1, padding: "11px 0", minHeight: 44, borderRadius: 999, cursor: "pointer",
                border: `1px solid ${C.border}`, background: "transparent", color: C.muted, fontSize: 12.5,
              }}>Nej tack</button>
          </div>
        </div>
      )}

      {flik === "oversikt" && <Oversikt dagensLogg={dagens} totaler={totaler} mål={nutritionTargets}
        dagTs={dagTs} visarIdag={visarIdag} onByt={setValdDag} dagarMed={dagarMedLoggLista}
        onFlytta={flyttaPostITiden}
        onLogga={() => setFlik("logga")} onSätta={onSätta}
        onÄndra={ändraPost} onÄndraNamn={ändraNamnPost} onSättGram={sättGramPost}
        onSättMåltid={sättMåltidPost} onSkala={skalaPost} onSättKcal={sättKcalPost}
        onTaBort={taBortPost}
        onSpara={setSkafferi ? (post => setSkafferi(x => läggISkafferi(x, skafferiFrånPost(post)))) : null} />}
      {flik === "logga" && <Logga onLägg={lägg} foodLog={foodLog} skafferi={skafferi} setSkafferi={setSkafferi} onLoggad={erbjudSpara} onErbjud={setErbjudande} />}
      {flik === "recept" && (
        <Recept onLägg={lägg} nutritionTargets={nutritionTargets}
          profile={profile} setProfile={setProfile} bred={layout.desktop} foodLog={foodLog}
          egnaRecept={egnaRecept} setEgnaRecept={setEgnaRecept} />
      )}
      {/* Matakuten ligger som flik och inte som ark: skyddsräcket ber en
          registrera valet direkt, och då ska loggen vara ett tryck bort. */}
      {flik === "tillskott" && supplements && <SupplementsPanel {...supplements} />}
      {flik === "akut" && (
        <RescueView foodLog={foodLog} nutritionTargets={nutritionTargets}
          profile={profile} setProfile={setProfile} weights={weights}
          onLogga={() => setFlik("logga")} />
      )}
    </div>
  );
}
