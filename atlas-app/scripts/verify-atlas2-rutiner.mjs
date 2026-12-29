// Uppvärmning, nedvarvning, skärmlås och delning i en riktig webbläsare.
//   PW_CHROMIUM=/usr/bin/google-chrome node scripts/verify-atlas2-rutiner.mjs
import { chromium } from "playwright-core";
import http from "http";
import { readFileSync } from "fs";

const html = readFileSync("dist-atlas2/atlas2.html");
const srv = http.createServer((q, s) => {
  if (q.url === "/") { s.setHeader("Content-Type", "text/html"); s.end(html); } else { s.statusCode = 404; s.end(); }
});
await new Promise(r => srv.listen(8981, r));
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
let fel = 0;
const kolla = (namn, ok) => { console.log(`${ok ? "OK " : "FEL"} ${namn}`); if (!ok) fel++; };

for (const [w, h] of [[375, 667], [390, 844]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block" });
  await c.addInitScript(() => {
    window.__lås = { tagna: 0, släppta: 0 };
    Object.defineProperty(navigator, "wakeLock", { value: { request: async () => {
      window.__lås.tagna++; const l = { released: false, release: async () => { if (!l.released) { l.released = true; window.__lås.släppta++; } } };
      window.__sista = l; return l;
    } } });
    window.__delat = null;
    navigator.canShare = () => true;
    navigator.share = async d => { window.__delat = { namn: d.files[0].name, typ: d.files[0].type, storlek: d.files[0].size }; };
  });
  const p = await c.newPage();
  const sidfel = []; p.on("pageerror", e => sidfel.push(e.message));
  await p.clock.install();
  const klick = async t => {
    const ok = await p.evaluate(x => { const k = [...document.querySelectorAll("button")].find(k => (k.innerText || "").trim().toLowerCase().startsWith(x.toLowerCase())); if (k) k.click(); return !!k; }, t);
    if (!ok) throw new Error(`saknar knapp "${t}"`);
    await p.clock.runFor(400);
  };
  const text = () => p.evaluate(() => document.body.innerText);
  const steg = () => p.evaluate(() => { const e = document.querySelector("[data-rutin-steg]"); return e ? +e.dataset.rutinSteg : null; });
  const sidscroll = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const ryms = () => p.evaluate(() => document.documentElement.scrollHeight - innerHeight);

  await p.goto("http://localhost:8981/"); await p.clock.runFor(1200);
  await klick("Kom igång"); await klick("Demo"); await p.clock.runFor(800);
  kolla(`${w}: inget skärmlås på hemvyn`, await p.evaluate(() => window.__lås.tagna) === 0);
  await klick("Starta pass");
  kolla(`${w}: skärmen hålls tänd i passet`, await p.evaluate(() => window.__lås.tagna - window.__lås.släppta) === 1);
  kolla(`${w}: passvyn ryms med uppvärmningsknappen (${await ryms()} px)`, await ryms() <= 4);
  await p.evaluate(() => { window.__sista.released = true; window.__lås.släppta++; document.dispatchEvent(new Event("visibilitychange")); });
  await p.clock.runFor(50);
  kolla(`${w}: låset tas igen när appen syns på nytt`, await p.evaluate(() => window.__lås.tagna) === 2);

  await klick("Värm upp");
  await klick("10 min"); kolla(`${w}: tio minuter ger fler steg`, (await p.evaluate(() => document.querySelectorAll("[data-rutin] svg, [data-rutin] span").length)) > 14);
  await klick("5 min"); await klick("Starta uppvärmning");
  kolla(`${w}: första steget igång`, await steg() === 0);
  kolla(`${w}: ingen sidscroll i rutinen`, await sidscroll() <= 1);
  await p.clock.runFor(91000); kolla(`${w}: byter steg av sig själv`, await steg() === 1);
  await klick("Pausa"); await p.clock.runFor(120000); kolla(`${w}: paus står still`, await steg() === 1);
  await klick("Fortsätt"); await p.clock.runFor(230000);
  kolla(`${w}: uppvärmningen landar i passet`, await steg() === null && /avsluta set/i.test(await text()));
  await p.evaluate(() => { for (let i = 0; i < 1; i++) document.querySelector('[aria-label="Öka"]').click(); });
  await klick("Avsluta set");
  kolla(`${w}: uppvärmning erbjuds inte efter första setet`, !/värm upp/i.test(await text()));
  await klick("Avsluta i förtid"); await p.clock.runFor(500);
  kolla(`${w}: låset släpps efter passet`, await p.evaluate(() => window.__lås.tagna - window.__lås.släppta) === 0);

  await klick("Varva ner"); kolla(`${w}: nedvarvning öppnas`, /nedvarvning/i.test(await text()));
  await klick("Starta nedvarvning"); await p.clock.fastForward(150000); await p.clock.runFor(300);
  kolla(`${w}: två och en halv minut bort hoppar till rätt steg (${await steg()})`, await steg() === 3);
  await p.evaluate(() => document.querySelector('[aria-label="Tillbaka"]').click()); await p.clock.runFor(300);
  await klick("Dela passet");
  await p.waitForSelector('[data-dela-pass] img', { timeout: 8000 });
  const mått = await p.evaluate(async () => { const i = document.querySelector("[data-dela-pass] img"); await i.decode(); return [i.naturalWidth, i.naturalHeight]; });
  kolla(`${w}: bilden är 1080 × 1350`, mått[0] === 1080 && mått[1] === 1350);
  if (process.env.BILD) { const d = await p.evaluate(async () => { const r = await fetch(document.querySelector("[data-dela-pass] img").src); const a = new Uint8Array(await r.arrayBuffer()); let s = ""; a.forEach(x => s += String.fromCharCode(x)); return btoa(s); }); (await import("fs")).writeFileSync(process.env.BILD, Buffer.from(d, "base64")); }
  await klick("Dela"); const d = await p.evaluate(() => window.__delat);
  kolla(`${w}: delas som PNG`, !!d && d.typ === "image/png" && d.storlek > 5000);
  kolla(`${w}: inga sidfel ${sidfel.join("; ").slice(0, 200)}`, sidfel.length === 0);
  await c.close();
}
await b.close(); srv.close();
console.log(fel ? `\n${fel} fel` : "\nAlla steg OK.");
process.exit(fel ? 1 : 0);
