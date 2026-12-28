// Askr 2.0 — designsystemet, samlat.
//
// Här bor ALLA visuella beslut. Ingen komponent hittar på egna färger eller
// storlekar; hittar du en hårdkodad hex utanför den här filen är det en bugg.
// Skälet är erfarenhet: förra gången låg paletten på fyra ställen (mobilens C,
// data/tokens.js, styles/global.css och två gradienter i App.jsx) och en
// omfärgning missade två av dem tyst.
//
// KÄLLA: ASKR Performance, grafisk manual 3.5 (december 2026). Färgerna finns i
// brand/profil-3.5/ASKR_3.5.css. Samma grund som AP Klubb och AP Medlem.
//
// Kärnregler:
//   · Kolsvart, grafit och benvitt är basen. EN accent: app-avdelningens blå.
//   · Accenten som YTA, linje och ram är `accent`, med vit text (`onAccent`).
//     Accenten som TEXT är alltid `accentText`: den rena blå når bara 4,0:1 mot
//     kolsvart och 3,5:1 mot grafit, alltså under gränsen 4,5:1.
//   · Montserrat i allt: Bold i rubriker, siffror och knappar, Regular i löptext.
//   · 1 px-ram på alla kort. Inga skuggor, inga gradienter i kort och grafer.
//   · Kontrollramar (`border`) håller 3:1 mot ytan (WCAG 1.4.11). `hairline` är
//     bara dekor. `nodata` är upplyst: "för lite data" ska SYNAS.
//   · Alla övergångar: 150 ms ease-out. Valt läge är det enda som får accentram.
//
// Får gymappen en egen färg räcker det att byta accent-raderna och tint().

export const C = {
  bg: "#0B0B0D",          // Kolsvart — appens bakgrund
  card: "#191A1E",        // Grafit — kortyta, paneler
  card2: "#212227",       // upphöjda element, inputs
  border: "#74767E",      // kontrollramar — 3:1 mot alla tre ytorna
  hairline: "#2E3036",    // dekorativa kortkanter och avdelare
  track: "#2A2B30",       // spår under progress
  text: "#F5F5F2",        // Benvit — primär text och ikoner
  text2: "#A3A5AC",       // sekundär text, brödtext, etiketter
  muted: "#A3A5AC",       // = text2. Behålls som alias: halva appen pekar hit.
  text3: "#65676E",       // avstängt, metadata
  accent: "#2962FF",      // app-avdelningens blå. Ytor, linjer, ramar, CTA.
  onAccent: "#FFFFFF",    // text och ikoner PÅ accenten (4,9:1)
  accentText: "#7C9CFF",  // accenten som text på mörk yta
  accentDim: "#8FA9FF",   // sekundär datalinje
  accentDeep: "#1F2B4F",  // fyllnad i grafer

  // Statusfärger. Dessa är DATA, inte dekoration — de betyder något och får
  // aldrig bytas mot accenten för att det blir snyggare. Guiden reglerar
  // varumärkesytan; kartans återhämtningssemantik ligger utanför den.
  ready: "#39D98A",
  nearly: "#9BE85C",
  recovering: "#FFD166",
  critical: "#FF5C5C",
  undertrained: "#5B9DD9",
  nodata: "#818997",      // upplyst till AA (4.5:1) — ärlighetsprincipen: "för
                          // lite data" ska SYNAS, inte gömmas i svärtan
};

/**
 * Accenten med alfa — valda ytor. ENDA tillåtna genomskinliga accenten;
 * en rgba-sträng i en komponent är samma bugg som en hårdkodad hex.
 */
export const tint = a => `rgba(41,98,255,${Math.min(1, a * 1.8)})`;

/** Statusfärg för ett återhämtningsvärde. null = inget underlag. */
export function statusColor(status) {
  return ({ ready: C.ready, nearly_ready: C.nearly, recovering: C.recovering,
    critical: C.critical, undertrained: C.undertrained, no_data: C.nodata })[status] || C.nodata;
}

/**
 * STEGLÖS ÅTERHÄMTNINGSFÄRG. score 0-100, eller null när underlag saknas.
 *
 * Kartan färgades förut i fyra hinkar: ready, nearly_ready, recovering,
 * critical. Men motorn räknar redan ett STEGLÖST värde ur exponentiellt
 * avtagande last med muskelspecifik halveringstid — bröstet 48 h, magen 36 h.
 * Att runda det till fyra lådor kastade bort information: en muskel på 55 %
 * och en på 68 % såg identiska ut fast de inte är det.
 *
 * Nu ärver nyansen kurvan rakt av. Efter ett bröstpass går färgen röd → orange
 * → gul → grön i exakt den takt muskeln faktiskt återhämtar sig.
 *
 * NULL GER NULL, inte en grå färg. Anropande kod ska kunna välja att inte rita
 * något alls — ofärgat är signalen för "ingen data", och en grå fyllning hade
 * sett ut som ett tillstånd i skalan.
 */
export function recoveryColor(score) {
  if (score == null || Number.isNaN(score)) return null;
  const t = Math.max(0, Math.min(100, score)) / 100;
  // 6° (röd) → 142° (grön). Mättnaden sjunker något mot grönt så en vilad
  // kropp inte skriker; ljusheten stiger för att grönt uppfattas mörkare.
  const h = 6 + t * 136;
  const s = 0.62 - t * 0.10;
  const l = 0.52 + t * 0.04;
  const f = n => {
    const k = (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  const hex = n => Math.round(255 * f(n)).toString(16).padStart(2, "0");
  return `#${hex(0)}${hex(8)}${hex(4)}`;
}

// Typografi: Montserrat i allt (manual 3.5). Filen är incheckad och bäddas in i
// bygget — ingen extern typsnittstjänst, och rätt typsnitt även offline.
// MONO finns kvar som namn: den bär etiketter, enheter och tidtagning. Siffrorna
// får fast bredd via font-variant-numeric på body (atlas2.html).
const MONTSERRAT = "'Montserrat',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
export const HFONT = MONTSERRAT;
export const BFONT = MONTSERRAT;
export const MONO = MONTSERRAT;

/** Rubrik/nyckeltal i Display. En sak ska vara störst på varje skärm. */
export const hdr = (size = 22, color = C.text) => ({
  fontFamily: HFONT, fontSize: size, fontWeight: 700,
  textTransform: "uppercase", letterSpacing: "0.02em",
  lineHeight: 1.1, color,
});

/** Mikroetikett i Mono över ett värde — versaler, tracking +8 %. */
export const label = (color = C.text2) => ({
  fontFamily: MONO, fontSize: 10, fontWeight: 600,
  textTransform: "uppercase", letterSpacing: "0.08em", color,
});

/** Enhet/metadata i Mono intill ett nyckeltal ("kg", "kcal", "02:30"). */
export const unit = (color = C.text2, size = 11) => ({
  fontFamily: MONO, fontSize: size, letterSpacing: "0.04em", color,
});

// Knappar: radie 12, Bold, inga versaler.
// Primär CTA är accentfylld med vit text — EN per vy. btnGhost behåller den
// ljusa kontrollramen (border), inte hairline: kanten ÄR knappens avgränsning.
export const btnPrimary = {
  width: "100%", padding: "16px 16px", borderRadius: 12, border: "none",
  background: C.accent, color: C.onAccent, cursor: "pointer",
  fontFamily: BFONT, fontSize: 15.5, fontWeight: 700, letterSpacing: 0,
  display: "flex", alignItems: "center", justifyContent: "center", gap: 12,
  minHeight: 44,
  transition: "background 150ms ease-out, opacity 150ms ease-out",
};

export const btnGhost = {
  width: "100%", padding: "14px 16px", borderRadius: 12,
  border: `1px solid ${C.border}`, background: "transparent", color: C.text,
  cursor: "pointer", fontFamily: BFONT, fontSize: 14, fontWeight: 600,
  minHeight: 44,
  transition: "background 150ms ease-out, border-color 150ms ease-out",
};

export const btnText = {
  background: "none", border: "none", color: C.text2,
  fontSize: 13, cursor: "pointer", padding: 10, minHeight: 44,
};

// Kortanatomi: padding 18, radie 20, 1 px-border. Aldrig skugga.
// Kortkanten är dekorativ (hairline); klickbara kort som behöver synlig ram
// sätter borderColor själva (t.ex. valt = accent).
export const card = {
  background: C.card, border: `1px solid ${C.hairline}`,
  borderRadius: 20, padding: 18,
};

/** Kolumnrad med tunna avdelare — nyckeltal, som i skisserna. */
export const statRow = {
  display: "flex",
  borderTop: `1px solid ${C.hairline}`,
  borderBottom: `1px solid ${C.hairline}`,
};
export const statCell = (i) => ({
  flex: 1, textAlign: "center", padding: "14px 4px",
  borderLeft: i ? `1px solid ${C.hairline}` : "none",
});

/**
 * Streck i stället för noll.
 *
 * Genomgående regel i Askr: en nolla påstår att något är mätt och blev noll.
 * Ett streck säger att vi inte vet. Skillnaden är hela produktens själ.
 */
export const DASH = "—";
export const orDash = v => (v === null || v === undefined || Number.isNaN(v)) ? DASH : v;

/**
 * RÖRELSE.
 *
 * Appen hoppade: ark dök upp färdiga, flikar byttes utan mellanläge. Det
 * fungerar, men det är skillnaden mellan en sida och en produkt — hjärnan
 * läser en rörelse som ett samband ("det här kom därifrån") och ett hopp som
 * en ny bild utan förklaring.
 *
 * TRE KURVOR RÄCKER. Fler blir en zoo av tider som ingen håller ordning på.
 *
 * prefers-reduced-motion respekteras: den som stängt av rörelse i systemet får
 * samma innehåll utan animation. Det är inte en artighet — rörelse utlöser
 * illamående hos en del människor.
 */
export const KEYFRAMES = `
@keyframes askrTona { from { opacity: 0 } to { opacity: 1 } }
@keyframes askrUpp {
  from { opacity: 0; transform: translateY(16px) }
  to   { opacity: 1; transform: translateY(0) }
}
@keyframes askrIn {
  from { opacity: 0; transform: translateY(6px) }
  to   { opacity: 1; transform: translateY(0) }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }
}
`;

/** Injicerar keyframes en gång. Idempotent — dubbla anrop lägger inte till två. */
export function monteraRörelse() {
  if (typeof document === "undefined") return;
  if (document.getElementById("askr-rorelse")) return;
  const el = document.createElement("style");
  el.id = "askr-rorelse";
  el.textContent = KEYFRAMES;
  document.head.appendChild(el);
}
