// FastPaketz price check: calculation core.
// Faithful copy of the price logic of the FastPaketz listing bot (plattform/src/bot/preis.mjs, as of 10 Dec 2026),
// reduced to what the website asks for. Pure arithmetic: no network, no storage, no market data.
// pruefung/preis-vergleich.mjs checks that it gives the same numbers as the bot for thousands of inputs.
// Condition keys stay German on purpose, so they match the bot one to one.

export const ZUSTAENDE = Object.freeze(['Neu mit Etikett', 'Neu ohne Etikett', 'Sehr gut', 'Gut', 'Zufriedenstellend']);
export const ARTEN = Object.freeze(['T-Shirt', 'Pullover', 'Hoodie', 'Jacke', 'Jeans', 'Hose', 'Kleid', 'Rock', 'Schuhe', 'Tasche', 'Accessoire']);
export const HERKUNFT = Object.freeze(['weiterverkauf', 'selbst']);
export const MAX_CENT = 10_000_000; // 100,000 EUR, as in the app

export const ANNAHMEN = Object.freeze({
  aufschlag: { faktor: 0.9, bezugCent: 500, exponent: -0.33, min: 0.12, max: 1 },
  mindestGewinnCent: 200,
  anteilNeupreis: Object.freeze({ 'Neu mit Etikett': 0.8, 'Neu ohne Etikett': 0.7, 'Sehr gut': 0.55, Gut: 0.42, Zufriedenstellend: 0.28 }),
  spanne: Object.freeze({
    eng: { schnell: 0.85, mutig: 1.15, arten: ['T-Shirt', 'Accessoire'] },
    weit: { schnell: 0.8, mutig: 1.28, arten: ['Jacke', 'Schuhe', 'Tasche', 'Kleid'] },
    normal: { schnell: 0.82, mutig: 1.22 },
  }),
  mindestPreisCent: 100,
});

const istCent = (x) => Number.isInteger(x) && x >= 0 && x <= MAX_CENT;

export function rasterVon(cent) {
  if (cent < 1000) return 50;
  if (cent < 6000) return 100;
  if (cent < 15000) return 500;
  return 1000;
}
export function runde(cent, richtung = 'nah') {
  const r = rasterVon(Math.max(0, cent));
  const f = richtung === 'ab' ? Math.floor : richtung === 'auf' ? Math.ceil : Math.round;
  return Math.max(ANNAHMEN.mindestPreisCent, f(cent / r) * r);
}
export function aufschlagSatz(einkaufCent) {
  const a = ANNAHMEN.aufschlag;
  if (einkaufCent <= 0) return a.max;
  return Math.min(a.max, Math.max(a.min, a.faktor * (einkaufCent / a.bezugCent) ** a.exponent));
}
function spanneFuer(art) {
  const s = ANNAHMEN.spanne;
  if (s.eng.arten.includes(art)) return s.eng;
  if (s.weit.arten.includes(art)) return s.weit;
  return s.normal;
}

/** Reads a euro amount typed by a person ("12", "12,50", "12.50", "1.200", "1,200.50") into cents, or null. */
export function centAus(eingabe) {
  let s = String(eingabe ?? '').replace(/[\s €]|EUR/gi, '');
  if (!s) return null;
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const komma = s.lastIndexOf(',');
  const punkt = s.lastIndexOf('.');
  const letztes = Math.max(komma, punkt);
  let ganz = s;
  let bruch = '';
  if (letztes >= 0) {
    const rest = s.slice(letztes + 1);
    const beide = komma >= 0 && punkt >= 0;
    // A single separator followed by exactly three digits is a thousands separator ("1.200", "1,200").
    const istDezimal = beide || rest.length === 1 || rest.length === 2 || (rest.length === 0);
    if (istDezimal) { ganz = s.slice(0, letztes); bruch = rest; }
    else if (rest.length !== 3) return null;
  }
  ganz = ganz.replace(/[.,]/g, '');
  if (!/^\d+$/.test(ganz) || !/^\d{0,2}$/.test(bruch)) return null;
  const cent = Number(ganz) * 100 + Number((bruch + '00').slice(0, 2));
  return Number.isSafeInteger(cent) && cent <= MAX_CENT ? cent : null;
}

/**
 * Price suggestion with three named points, exactly as the bot computes it (without comparison prices).
 * Input: { bezahltCent, herkunft: 'weiterverkauf'|'selbst', zustand, art?, neupreisCent? }
 * Output: { ok:false, fehler } | { ok:true, vorschlag:false, fehlt } | { ok:true, vorschlag:true, punkte, warnungen, ... }
 * Warnings are codes, the page turns them into sentences in its own language.
 */
export function preisVorschlag(roh = {}) {
  if (!istCent(roh.bezahltCent)) return { ok: false, fehler: 'bezahlt' };
  if (!HERKUNFT.includes(roh.herkunft)) return { ok: false, fehler: 'herkunft' };
  if (!ZUSTAENDE.includes(roh.zustand)) return { ok: false, fehler: 'zustand' };
  const neu = roh.neupreisCent === undefined || roh.neupreisCent === null ? null : roh.neupreisCent;
  if (neu !== null && !(istCent(neu) && neu > 0)) return { ok: false, fehler: 'neupreis' };
  const bezahlt = roh.bezahltCent;
  const { herkunft, zustand } = roh;
  const art = typeof roh.art === 'string' ? roh.art.trim().slice(0, 40) : '';
  const anteil = ANNAHMEN.anteilNeupreis[zustand];
  const warnungen = [];

  let eigen = null;
  let deckel = neu !== null ? Math.round(neu * anteil) : null;
  if (herkunft === 'weiterverkauf' && bezahlt > 0) {
    const satz = aufschlagSatz(bezahlt);
    eigen = Math.max(bezahlt + Math.round(bezahlt * satz), bezahlt + ANNAHMEN.mindestGewinnCent);
  } else if (herkunft === 'selbst' && bezahlt > 0) {
    const basis = neu !== null ? Math.min(bezahlt, neu) : bezahlt;
    eigen = Math.round(basis * anteil);
    deckel = Math.min(deckel ?? Infinity, bezahlt);
  } else if (neu !== null) {
    eigen = Math.round(neu * anteil);
  }

  if (eigen === null) return { ok: true, vorschlag: false, fehlt: 'neupreis' };
  let fair = eigen;

  if (neu !== null && neu < ANNAHMEN.mindestPreisCent) return { ok: true, vorschlag: false, fehlt: 'neupreisZuKlein' };

  const obergrenze = neu;
  let gedeckelt = false;
  if (deckel !== null && fair > deckel) { fair = deckel; gedeckelt = true; }
  const sp = spanneFuer(art);
  const kappe = (x) => (obergrenze !== null ? Math.min(x, obergrenze) : x);
  const selbstDeckel = herkunft === 'selbst' && bezahlt >= ANNAHMEN.mindestPreisCent ? runde(bezahlt, 'ab') : Infinity;
  const fairR = Math.min(runde(fair), obergrenze !== null ? runde(obergrenze, 'ab') : Infinity, selbstDeckel);
  let schnell = runde(fair * sp.schnell, 'ab');
  if (herkunft === 'weiterverkauf' && bezahlt > 0 && fairR > bezahlt) schnell = Math.max(schnell, Math.min(runde(bezahlt, 'auf'), fairR));
  schnell = Math.min(schnell, fairR);
  let mutigRoh = fair * sp.mutig;
  if (herkunft === 'selbst' && bezahlt > 0) mutigRoh = Math.min(mutigRoh, bezahlt);
  else if (deckel !== null) mutigRoh = Math.min(mutigRoh, deckel * 1.3);
  let mutig = Math.max(fairR, runde(kappe(mutigRoh), 'ab'));
  if (obergrenze !== null) mutig = Math.min(mutig, Math.max(fairR, runde(obergrenze, 'ab')));
  if (herkunft === 'selbst' && bezahlt > 0) mutig = Math.min(mutig, Math.max(fairR, runde(bezahlt, 'ab')));
  if (mutig === fairR && herkunft === 'weiterverkauf') {
    const eins = fairR + rasterVon(fairR);
    if ((obergrenze === null || eins <= obergrenze) && (deckel === null || eins <= deckel * 1.3)) mutig = eins;
  }

  if (herkunft === 'selbst' && bezahlt > 0 && bezahlt < ANNAHMEN.mindestPreisCent) warnungen.push('unterMindestpreis');
  if (herkunft === 'weiterverkauf' && bezahlt > 0 && fairR < bezahlt) warnungen.push('fairUnterEinkauf');
  if (obergrenze !== null && bezahlt > obergrenze && herkunft === 'weiterverkauf') warnungen.push('mehrAlsNeupreis');

  const gewinnArt = herkunft === 'selbst' && bezahlt > 0 ? 'rueckfluss' : 'gewinn';
  const punkt = (id, cent) => ({ id, cent, gewinnCent: cent - bezahlt });
  return {
    ok: true, vorschlag: true, gewinnArt, warnungen, gedeckelt, anteil,
    aufschlag: herkunft === 'weiterverkauf' && bezahlt > 0 ? (eigen - bezahlt) / bezahlt : null,
    punkte: [punkt('schnell', schnell), punkt('fair', fairR), punkt('mutig', mutig)],
    grundlage: { bezahltCent: bezahlt, herkunft, zustand, art, neupreisCent: neu },
  };
}
