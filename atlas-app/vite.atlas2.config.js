import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
import { resolve } from "path";

// Askr 2.0 — eget byggmål. Nytt gränssnitt, samma motorer.
// Egen entrépunkt betyder att 2.0 kan växa utan att röra den fungerande appen;
// blir det fel är rollbacken att helt enkelt inte skeppa filen.
const BUILD = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 12);

// Service workern MÅSTE vara en riktig fil på http(s) — specifikationen förbjuder
// registrering från blob:-adresser och webbläsaren avvisar den tyst. Samma
// lärdom som mobilbygget: därför emitteras sw-atlas2.js som egen fil.
//
// Network-first för dokumentet: annars fastnar man på en gammal version. Bilder
// och övrigt går cache-first så att anatomifigurerna inte hämtas om vid varje
// start.
//
// Dokumentet hämtas med { cache: "no-cache" }: en ren fetch(e.request) lyder
// webbläsarens HTTP-cache, och GitHub Pages serverar med max-age=600. Då kunde
// en ny publicering döljas i upp till 10 minuter (man såg gammalt app-skal tills
// man HÅRD-laddade om). "no-cache" revaliderar mot servern varje navigering —
// oförändrad HTML ger 304 (småbytes), ny HTML slår igenom direkt. Offlinestödet
// är orört: .catch() faller fortfarande tillbaka på cachen, sedan atlas2.html.
const SW = `
const CACHE = "atlas2-${BUILD}";
self.addEventListener("install", () => { self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("message", (e) => { if (e.data === "skipWaiting") self.skipWaiting(); });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const doc = e.request.mode === "navigate" || e.request.destination === "document";
  if (doc) {
    e.respondWith(
      // no-cache: revalidera dokumentet mot servern, kringgå HTTP-cachens max-age.
      fetch(e.request, { cache: "no-cache" }).then((res) => {
        const kopia = res.clone();
        caches.open(CACHE).then(c => { try { c.put(e.request, kopia); } catch (x) {} });
        return res;
      }).catch(() => caches.match(e.request).then(h => h || caches.match("./atlas2.html")))
    );
    return;
  }
  e.respondWith(
    caches.open(CACHE).then(c =>
      c.match(e.request).then(hit =>
        hit || fetch(e.request).then(res => { try { c.put(e.request, res.clone()); } catch (x) {} return res; }).catch(() => hit)
      )
    )
  );
});
`;

const MANIFEST = JSON.stringify({
  name: "AP Body",
  short_name: "AP Body",
  start_url: "./atlas2.html",
  scope: "./",
  display: "standalone",
  orientation: "portrait",
  background_color: "#0B0B0D",
  theme_color: "#0B0B0D",
  icons: [
    // ?v= måste höjas när ikonen byts: telefonen hämtar bara en ny ikon om
    // adressen i manifestet ändrats.
    { src: "./atlas-icon-192.png?v=ap1", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "./atlas-icon-512.webp?v=ap1", sizes: "512x512", type: "image/webp", purpose: "any" },
    { src: "./atlas-icon-512-mask.webp?v=ap1", sizes: "512x512", type: "image/webp", purpose: "maskable" },
  ],
}, null, 2);

const emitPwa = () => ({
  name: "atlas2-pwa",
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "sw-atlas2.js", source: SW });
    this.emitFile({ type: "asset", fileName: "atlas2.webmanifest", source: MANIFEST });
  },
});

export default defineConfig({
  base: "./",
  define: { __ATLAS_BUILD__: JSON.stringify(BUILD) },
  plugins: [react(), viteSingleFile({ useRecommendedBuildConfig: false }), emitPwa()],
  build: {
    // Bilder hålls utanför bygget, som i de andra målen: en ny appversion ska
    // inte tvinga fram en ny nedladdning av hela bildbanken.
    // Identitetsbilderna (ordmärke, symbol, kroppsfigurerna) bäddas IN i bygget.
    // De syns på varje skärm, och som systerfiler hann de aldrig laddas innan
    // vyn ritades — headern blinkade förbi som textfallback, och muskelkartan
    // ritade färgformerna utan anatomin under. En fristående HTML-fil visade
    // dem aldrig alls.
    //
    // Receptbilderna ligger kvar UTANFÖR bygget: de är ~150 stycken och skulle
    // spränga HTML:en. Det är hela skälet till att den här funktionen finns.
    // Skillnaden är alltså inte filformat utan ROLL: identitet bäddas in,
    // innehåll ligger utanför.
    assetsInlineLimit: (filePath) =>
      /assets[\\/]brand[\\/]/i.test(filePath) || !/\.(webp|png|jpe?g|avif)$/i.test(filePath),
    assetsDir: "",
    chunkSizeWarningLimit: 100000000,
    cssCodeSplit: false,
    outDir: "dist-atlas2",
    rollupOptions: { input: resolve(process.cwd(), "atlas2.html"), output: { inlineDynamicImports: true } },
  },
});
