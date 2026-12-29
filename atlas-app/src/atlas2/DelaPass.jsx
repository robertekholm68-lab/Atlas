// Dela passet: visa bilden först, dela sedan.
//
// Bilden ritas INNAN man trycker på Dela. navigator.share kräver ett färskt
// tryck, och på iPhone hinner det bli för gammalt om bilden ritas emellan.

import { useState, useEffect } from "react";
import { C, hdr, btnPrimary, btnGhost, btnText } from "./design.js";
import { passbildData, ritaPassbild } from "./passbild.js";

export function DelaPass({ session, stats, tidigare, onStäng }) {
  const [bild, setBild] = useState(null);      // { url, fil }
  const [not, setNot] = useState(null);

  useEffect(() => {
    let lever = true, url = null;
    ritaPassbild(passbildData({ session, stats, tidigare })).then(blob => {
      if (!lever) return;
      url = URL.createObjectURL(blob);
      setBild({ url, fil: new File([blob], "ap-body-pass.png", { type: "image/png" }) });
    }).catch(() => { if (lever) setNot("Bilden gick inte att skapa i den här webbläsaren."); });
    return () => { lever = false; if (url) URL.revokeObjectURL(url); };
  }, [session.id]);

  const kanDela = (() => {
    try { return !!(bild && navigator.share && navigator.canShare && navigator.canShare({ files: [bild.fil] })); } catch (e) { return false; }
  })();
  const dela = async () => {
    try { await navigator.share({ files: [bild.fil] }); }
    catch (e) { if (!e || e.name !== "AbortError") setNot("Delningen gick inte att öppna. Spara bilden i stället."); }
  };
  const spara = () => {
    const a = document.createElement("a"); a.href = bild.url; a.download = "ap-body-pass.png";
    document.body.appendChild(a); a.click(); a.remove();
    setNot("Hamnade den inte bland dina filer? Håll fingret på bilden och välj spara.");
  };

  return (
    <div data-dela-pass="1" style={{ padding: "16px 18px 96px" }}>
      <div style={{ ...hdr(18), textAlign: "center" }}>Dela passet</div>
      <div style={{ margin: "14px auto 0", maxWidth: 300, aspectRatio: "4 / 5", border: `1px solid ${C.hairline}`, borderRadius: 12, overflow: "hidden", background: C.card }}>
        {bild && <img src={bild.url} alt="Sammanfattning av passet som bild" style={{ width: "100%", display: "block" }} />}
      </div>
      <div style={{ fontSize: 12.5, color: C.muted, textAlign: "center", lineHeight: 1.5, marginTop: 10 }}>
        Puls och kroppsvikt är inte med på bilden.
      </div>
      {kanDela && <button onClick={dela} style={{ ...btnPrimary, marginTop: 14 }}>Dela</button>}
      <button onClick={spara} disabled={!bild} style={{ ...(kanDela ? btnGhost : btnPrimary), marginTop: kanDela ? 8 : 14, opacity: bild ? 1 : .5 }}>Spara bilden</button>
      {not && <div role="status" style={{ fontSize: 12.5, color: C.text2, textAlign: "center", lineHeight: 1.5, marginTop: 10 }}>{not}</div>}
      <div style={{ textAlign: "center" }}><button onClick={onStäng} style={{ ...btnText, minHeight: 44, marginTop: 4 }}>Tillbaka till kvittot</button></div>
    </div>
  );
}
