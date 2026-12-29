// MOTOR: uppvärmning och nedvarvning, 5 eller 10 minuter.
//
// Ren funktion: samma pass ger samma rutin. Rörelserna väljs efter vad passet
// belastar, och uppvärmningen slutar alltid i passets första övning — först
// allmänt, sedan specifikt, samma ordning som kunskapsartikeln beskriver.
//
// ÄRLIGHET: nedvarvning och stretch påstås inte minska träningsvärk. Forskningen
// visar ingen effekt som spelar roll, så texten säger att det är skönt — inte
// att det hjälper.

const ÖVRE = ["Chest", "Back", "Shoulders", "Biceps", "Triceps"];
const NEDRE = ["Legs", "Glutes", "Calves"];

const RÖRELSER = {
  övre: [
    { namn: "Armcirklar", gör: "Börja små och gör dem större. Byt riktning halvvägs." },
    { namn: "Bröstryggsrotation", gör: "Stå på alla fyra med ena handen bakom huvudet. Vrid armbågen mot taket. Byt sida halvvägs." },
    { namn: "Armhävning mot vägg", gör: "Lugnt tempo, raka linjer. Luta dig mer om det känns för lätt." },
    { namn: "Skulderdrag", gör: "Armarna rakt fram. Dra ihop skulderbladen och släpp fram dem igen, utan att böja armbågarna." },
  ],
  nedre: [
    { namn: "Benpendling", gör: "Håll i något stadigt. Sväng benet fram och tillbaka, utan ryck. Byt ben halvvägs." },
    { namn: "Knäböj utan vikt", gör: "Så djupt som känns bra, med hela foten i golvet." },
    { namn: "Höftcirklar", gör: "Stå på ett ben med stöd och rita cirklar med knät. Byt ben halvvägs." },
    { namn: "Utfallssteg bakåt", gör: "Växla ben. Korta steg först, längre när höften släpper." },
  ],
  bål: [
    { namn: "Katt och ko", gör: "På alla fyra. Runda ryggen, svanka sedan. Följ andningen." },
    { namn: "Fågelhund", gör: "På alla fyra. Sträck motsatt arm och ben, håll kort och byt." },
  ],
};

const STRETCH = {
  Chest: { namn: "Bröst i dörrpost", gör: "Underarmen mot karmen, vrid bort kroppen. Byt sida halvvägs." },
  Back: { namn: "Barnets position", gör: "Sitt på hälarna och sträck armarna långt fram i golvet." },
  Shoulders: { namn: "Arm över bröstet", gör: "Dra in armen med den andra handen. Byt sida halvvägs." },
  Biceps: { namn: "Underarm och biceps", gör: "Sträck armen, handflatan uppåt, och dra fingrarna nedåt. Byt sida halvvägs." },
  Triceps: { namn: "Triceps bakom huvudet", gör: "Armbågen mot taket, tryck lätt med andra handen. Byt sida halvvägs." },
  Core: { namn: "Kobran", gör: "Ligg på mage och pressa upp överkroppen så långt det är skönt." },
  Legs: { namn: "Framsida lår", gör: "Stå på ett ben med stöd och dra hälen mot rumpan. Byt ben halvvägs." },
  Hamstrings: { namn: "Baksida lår", gör: "Hälen på en låg bänk, fäll fram med rak rygg. Byt ben halvvägs." },
  Glutes: { namn: "Sittande fyra", gör: "Lägg foten över andra knät och luta dig fram. Byt sida halvvägs." },
  Calves: { namn: "Vad mot vägg", gör: "Bakre benet rakt, hälen i golvet. Byt ben halvvägs." },
};
const STRETCH_ORDNING = ["Legs", "Hamstrings", "Glutes", "Chest", "Back", "Shoulders", "Calves", "Triceps", "Core", "Biceps"];

/** Vilka delar av kroppen passet belastar, ur övningarnas grupper. */
export function regioner(grupper) {
  const g = new Set(grupper || []);
  const ut = [];
  if (NEDRE.some(x => g.has(x))) ut.push("nedre");
  if (ÖVRE.some(x => g.has(x))) ut.push("övre");
  if (g.has("Core")) ut.push("bål");
  // Inget känt om passet: hela kroppen, hellre än en gissning.
  return ut.length ? ut : ["nedre", "övre"];
}

function väljRörelser(grupper, antal) {
  const köer = [...regioner(grupper).map(r => RÖRELSER[r]), RÖRELSER.bål, RÖRELSER.övre, RÖRELSER.nedre];
  const primära = regioner(grupper).length;
  const ut = [];
  // Varannan ur de regioner passet belastar; resten fyller på först när de är slut.
  for (let varv = 0; varv < 4 && ut.length < antal; varv++)
    for (let k = 0; k < primära && ut.length < antal; k++) {
      const r = köer[k][varv];
      if (r && !ut.includes(r)) ut.push(r);
    }
  for (const kö of köer.slice(primära)) for (const r of kö)
    if (ut.length < antal && !ut.includes(r)) ut.push(r);
  return ut;
}

/**
 * @param minuter  5 eller 10
 * @param grupper  övningsgrupperna i passet ("Chest", "Legs" …)
 * @param första   { namn, yttreVikt } — passets första övning, om den finns
 * @returns [{ namn, gör, sek }] som summerar till exakt minuter × 60
 */
export function uppvärmning({ minuter = 5, grupper = [], första = null } = {}) {
  const lång = minuter >= 10;
  const steg = [{
    namn: "Få upp värmen", sek: lång ? 180 : 90,
    gör: "Cykel, roddmaskin eller rask gång. Finns inget ledigt: marschera på stället med höga knän.",
  }];
  const specifika = första ? (lång ? 2 : 1) : 0;
  const specSek = lång ? 60 : 50;
  const antal = lång ? 6 : 4;
  const kvar = minuter * 60 - steg[0].sek - specifika * specSek;
  const rör = väljRörelser(grupper, antal);
  const bas = Math.floor(kvar / rör.length);
  rör.forEach((r, i) => steg.push({ ...r, sek: i === rör.length - 1 ? kvar - bas * (rör.length - 1) : bas }));
  if (första) {
    const lätt = första.yttreVikt ? "Tom stång eller väldigt lätt vikt, 8–10 lugna reps." : "Några lugna reps, långt ifrån trött.";
    steg.push({ namn: första.namn, sek: specSek, gör: lätt });
    if (lång) steg.push({
      namn: första.namn, sek: specSek,
      gör: första.yttreVikt ? "Ungefär halva arbetsvikten, 5 reps." : "Ett set till, lite närmare arbetstempot.",
    });
  }
  return steg;
}

export function nedvarvning({ minuter = 5, grupper = [] } = {}) {
  const lång = minuter >= 10;
  const först = lång ? 120 : 60;
  const antal = lång ? 8 : 6;
  const g = new Set(grupper);
  if (g.has("Legs")) g.add("Hamstrings");
  const ordning = [...STRETCH_ORDNING.filter(x => g.has(x)), ...STRETCH_ORDNING.filter(x => !g.has(x))].slice(0, antal);
  const sek = (minuter * 60 - först) / antal;
  return [
    { namn: "Gå lugnt", sek: först, gör: "Låt andningen och pulsen komma ner." },
    ...ordning.map(x => ({ ...STRETCH[x], sek })),
  ];
}
