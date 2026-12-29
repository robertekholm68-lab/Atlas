// PASSET SOM BILD, 1080 × 1350 — formatet Instagram visar utan att beskära.
//
// Ritas lokalt på en canvas. Ingenting lämnar telefonen förrän användaren själv
// väljer mottagare. Puls, kroppsvikt och readiness tas ALDRIG med: bilden är
// gjord för att visas för andra, och de siffrorna är ingen annans sak.

import { C, HFONT } from "./design.js";
import { PROGRAM_EXERCISES as EXERCISES } from "../engines/programs.js";
import { MUSCLES } from "../data/muscles.js";
import { formatWeight } from "../engines/index.js";
import { bästa1RM } from "../engines/utveckling.js";
import logotyp from "../assets/brand/ap-body.svg";

export const BILD_B = 1080, BILD_H = 1350;
const MAX_RADER = 6;

/** Vad bilden ska säga. Skild från ritandet så att den går att testa. */
export function passbildData({ session, stats, tidigare = [] }) {
  const grupper = new Map();
  for (const s of session.sets || []) {
    const g = grupper.get(s.exerciseId) || { set: 0, bäst: null };
    g.set++;
    if (!g.bäst || (s.weight || 0) > (g.bäst.weight || 0) || ((s.weight || 0) === (g.bäst.weight || 0) && s.reps > g.bäst.reps)) g.bäst = s;
    grupper.set(s.exerciseId, g);
  }
  const alla = [...grupper].map(([id, g]) => {
    const förr = bästa1RM(tidigare, id), nu = bästa1RM([session], id);
    return {
      namn: (EXERCISES.find(e => e.id === id) || {}).name || id,
      värde: g.bäst.weight ? `${formatWeight(g.bäst.weight)} kg × ${g.bäst.reps}` : `${g.set} × ${g.bäst.reps}`,
      // Bara mot en egen historik. Första gången är inget rekord.
      rekord: !!(förr && nu && nu.oneRM > förr.oneRM + 0.5),
    };
  });
  const muskler = session.sport ? Object.entries(session.muscleLoads || {}).sort((a, b) => b[1] - a[1]).slice(0, 4)
    .map(([id]) => (MUSCLES[id] && MUSCLES[id].name) || id) : [];
  return {
    titel: session.title || "Träningspass",
    datum: new Date(session.completedAt || Date.now()).toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric" }),
    stats, rader: alla.slice(0, MAX_RADER), fler: Math.max(0, alla.length - MAX_RADER), muskler,
  };
}

function korta(x, text, bredd) {
  if (x.measureText(text).width <= bredd) return text;
  let t = text;
  while (t.length > 1 && x.measureText(t + "…").width > bredd) t = t.slice(0, -1);
  return t.trimEnd() + "…";
}
function brytRader(x, text, bredd, max) {
  const ut = [""];
  for (const ord of text.split(/\s+/)) {
    const prov = ut[ut.length - 1] ? `${ut[ut.length - 1]} ${ord}` : ord;
    if (x.measureText(prov).width <= bredd || !ut[ut.length - 1]) ut[ut.length - 1] = prov; else ut.push(ord);
  }
  if (ut.length > max) ut.splice(max - 1, ut.length, ut.slice(max - 1).join(" "));
  return ut.map(r => korta(x, r, bredd));
}
const laddaBild = src => new Promise((ok, fel) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fel; i.src = src; });

export async function ritaPassbild(data) {
  const cv = document.createElement("canvas"); cv.width = BILD_B; cv.height = BILD_H;
  const x = cv.getContext("2d");
  const font = (px, vikt = 700) => { x.font = `${vikt} ${px}px ${HFONT}`; };
  // Canvas väntar inte på webbtypsnitt: utan detta ritas första bilden i systemfont.
  try { await Promise.all([document.fonts.load(`700 40px Montserrat`), document.fonts.load(`400 40px Montserrat`)]); } catch (e) {}
  const M = 84, B = BILD_B - 2 * M;
  x.fillStyle = C.bg; x.fillRect(0, 0, BILD_B, BILD_H);
  try { x.drawImage(await laddaBild(logotyp), M, 84, 410, 410 / 5.12); } catch (e) { font(56); x.fillStyle = C.text; x.fillText("AP BODY", M, 140); }

  x.textBaseline = "alphabetic"; x.fillStyle = C.text2; font(32, 400); x.fillText(data.datum, M, 262);
  x.fillStyle = C.text; font(76);
  let y = 346;
  for (const r of brytRader(x, data.titel.toUpperCase(), B, 2)) { x.fillText(r, M, y); y += 86; }

  y += 4;
  x.fillStyle = C.accent; x.fillRect(M, y - 34, B, 196);
  const cell = B / data.stats.length;
  x.textAlign = "center"; x.fillStyle = C.onAccent;
  data.stats.forEach(([l, v, e], i) => {
    const cx = M + cell * (i + .5);
    font(26, 400); x.fillText(l, cx, y + 14);
    font(62); x.fillText(korta(x, String(v), cell - 24), cx, y + 82);
    font(26, 400); x.fillText(korta(x, e, cell - 24), cx, y + 124);
  });
  x.textAlign = "left"; y += 238;

  data.rader.forEach(r => {
    font(36); const vb = x.measureText(r.värde).width;
    x.textAlign = "right"; x.fillStyle = r.rekord ? C.accentText : C.text; x.fillText(r.värde, M + B, y);
    x.textAlign = "left"; x.fillStyle = C.text; font(36, 400);
    const märke = r.rekord ? 200 : 0;
    const namn = korta(x, r.namn, B - vb - 40 - märke); x.fillText(namn, M, y);
    if (r.rekord) { const nb = x.measureText(namn).width; font(24); x.fillStyle = C.accentText; x.fillText("Nytt bästa", M + nb + 20, y - 3); }
    x.fillStyle = C.hairline; x.fillRect(M, y + 24, B, 2);
    y += 78;
  });
  if (data.fler) { font(30, 400); x.fillStyle = C.text2; x.fillText(`och ${data.fler} ${data.fler === 1 ? "övning" : "övningar"} till`, M, y); }
  if (data.muskler.length) {
    font(30, 400); x.fillStyle = C.text2; x.fillText("Belastade mest", M, y);
    font(44); x.fillStyle = C.text;
    data.muskler.forEach((m, i) => x.fillText(korta(x, m, B), M, y + 66 + i * 64));
  }
  font(28, 400); x.fillStyle = C.text2; x.fillText("Träna. Utvecklas. Överträffa dig själv.", M, BILD_H - 72);
  return await new Promise((ok, fel) => cv.toBlob(b => b ? ok(b) : fel(new Error("ingen bild")), "image/png"));
}
