// HÅLL SKÄRMEN TÄND UNDER PASSET.
//
// Webbläsaren släpper låset själv varje gång sidan göms. Det måste därför tas
// på nytt när den syns igen — mobilkompanjonens version gjorde inte det, så där
// slocknade skärmen efter första appbytet.
//
// Efter 15 minuter utan beröring släpps låset. Glömmer man att avsluta passet
// ska telefonen inte ligga och lysa ur batteriet i skåpet.

import { useEffect } from "react";

const PAUS_EFTER_MS = 15 * 60e3;

export function useSkärmTänd(aktiv = true) {
  useEffect(() => {
    if (!aktiv || typeof navigator === "undefined" || !navigator.wakeLock) return;
    let lås = null, lever = true, begär = false, timer = null;
    const släpp = () => { const l = lås; lås = null; if (l) l.release().catch(() => {}); };
    const ta = async () => {
      if (!lever || begär || (lås && !lås.released) || document.visibilityState !== "visible") return;
      begär = true;
      try {
        const l = await navigator.wakeLock.request("screen");
        if (lever) lås = l; else l.release().catch(() => {});
      } catch (e) { /* nekat, t.ex. batterisparläge — appen fungerar ändå */ }
      begär = false;
    };
    const rörd = () => { clearTimeout(timer); timer = setTimeout(släpp, PAUS_EFTER_MS); ta(); };
    const syns = () => { if (document.visibilityState === "visible") rörd(); };
    rörd();
    document.addEventListener("visibilitychange", syns);
    document.addEventListener("pointerdown", rörd);
    return () => {
      lever = false; clearTimeout(timer); släpp();
      document.removeEventListener("visibilitychange", syns);
      document.removeEventListener("pointerdown", rörd);
    };
  }, [aktiv]);
}
