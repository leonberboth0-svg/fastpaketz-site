// FastPaketz price check: page logic. Runs only in your browser.
// No requests, no cookies, no storage, nothing in the address bar. Numbers come from preis-kern.js.
import { preisVorschlag, centAus, ZUSTAENDE, ARTEN } from './preis-kern.js';

const DE = document.documentElement.lang === 'de';
const T = DE ? {
  zustand: { 'Neu mit Etikett': 'Neu mit Etikett', 'Neu ohne Etikett': 'Neu ohne Etikett', 'Sehr gut': 'Sehr gut', Gut: 'Gut', Zufriedenstellend: 'Zufriedenstellend' },
  art: { 'T-Shirt': 'T-Shirt', Pullover: 'Pullover', Hoodie: 'Hoodie', Jacke: 'Jacke', Jeans: 'Jeans', Hose: 'Hose', Kleid: 'Kleid', Rock: 'Rock', Schuhe: 'Schuhe', Tasche: 'Tasche', Accessoire: 'Accessoire' },
  punkte: { schnell: 'Schnell weg', fair: 'Fair', mutig: 'Mutig' },
  titel: 'Dein Vorschlag',
  gewinn: (c) => (c >= 0 ? `${euro(c)} Gewinn` : `${euro(-c)} Verlust`),
  zurueck: (c, b) => `${euro(c)} von ${euro(b)} zurück`,
  geschenkt: (c) => `${euro(c)} Gewinn (geschenkt)`,
  fehler: {
    bezahlt: 'Trag ein, was du bezahlt hast, zum Beispiel 12 oder 12,50 (0 € bei einem Geschenk, höchstens 100.000 €).',
    neupreis: 'Trag den Neupreis als Zahl ein, zum Beispiel 40, oder lass das Feld leer.',
  },
  fehlt: { neupreis: 'Für ein geschenktes Teil brauche ich den Neupreis. Trag ihn unten ein.', neupreisZuKlein: 'Unter 1 € schlage ich keinen Preis vor. Prüf den Neupreis noch einmal.' },
  warn: {
    unterMindestpreis: 'Unter 1 € schlage ich keinen Preis vor, deshalb liegt der Vorschlag hier über deinem Kaufpreis.',
    fairUnterEinkauf: (b) => `Bei diesem Zustand und Neupreis liegt ein fairer Preis unter deinem Einkauf von ${euro(b)}.`,
    mehrAlsNeupreis: 'Du hast mehr bezahlt als den Neupreis. Prüf den Neupreis noch einmal.',
  },
  wie: (v, z) => {
    const g = v.grundlage;
    const teile = [];
    if (g.herkunft === 'weiterverkauf' && g.bezahltCent > 0) teile.push(`${euro(g.bezahltCent)} Einkauf plus ${pz(v.aufschlag)} Aufschlag (bei kleinen Preisen mehr, bei großen weniger)`);
    else if (g.herkunft === 'selbst' && g.bezahltCent > 0) teile.push(`selbst getragen, bei Zustand „${z}“ ${pz(v.anteil)} von ${euro(g.neupreisCent !== null ? Math.min(g.bezahltCent, g.neupreisCent) : g.bezahltCent)}`);
    else teile.push(`geschenkt, deshalb ${pz(v.anteil)} vom Neupreis ${euro(g.neupreisCent)} bei Zustand „${z}“`);
    if (v.gedeckelt) teile.push(g.herkunft === 'selbst' && g.neupreisCent === null ? 'höchstens dein Kaufpreis' : `gedeckelt bei ${pz(v.anteil)} des Neupreises oder deinem Kaufpreis`);
    return `So gerechnet: ${teile.join(', ')}. „Schnell weg“ und „Mutig“ liegen je nach Art etwas darunter und darüber.`;
  },
} : {
  zustand: { 'Neu mit Etikett': 'New with tags', 'Neu ohne Etikett': 'New without tags', 'Sehr gut': 'Very good', Gut: 'Good', Zufriedenstellend: 'Satisfactory' },
  art: { 'T-Shirt': 'T-shirt', Pullover: 'Jumper', Hoodie: 'Hoodie', Jacke: 'Jacket', Jeans: 'Jeans', Hose: 'Trousers', Kleid: 'Dress', Rock: 'Skirt', Schuhe: 'Shoes', Tasche: 'Bag', Accessoire: 'Accessory' },
  punkte: { schnell: 'Quick sale', fair: 'Fair', mutig: 'Bold' },
  titel: 'Your suggestion',
  gewinn: (c) => (c >= 0 ? `${euro(c)} profit` : `${euro(-c)} loss`),
  zurueck: (c, b) => `${euro(c)} of ${euro(b)} back`,
  geschenkt: (c) => `${euro(c)} profit (gift)`,
  fehler: {
    bezahlt: 'Enter what you paid, for example 12 or 12.50 (0 for a gift, at most 100,000).',
    neupreis: 'Enter the retail price as a number, for example 40, or leave the field empty.',
  },
  fehlt: { neupreis: 'For a gift I need the retail price. Enter it below.', neupreisZuKlein: 'I don’t suggest prices under €1. Please check the retail price.' },
  warn: {
    unterMindestpreis: 'I don’t suggest prices under €1, so the suggestion is above what you paid.',
    fairUnterEinkauf: (b) => `With this condition and retail price, a fair price is below the ${euro(b)} you paid.`,
    mehrAlsNeupreis: 'You paid more than the retail price. Please check the retail price.',
  },
  wie: (v, z) => {
    const g = v.grundlage;
    const teile = [];
    if (g.herkunft === 'weiterverkauf' && g.bezahltCent > 0) teile.push(`${euro(g.bezahltCent)} paid plus a ${pz(v.aufschlag)} markup (higher for small amounts, lower for large ones)`);
    else if (g.herkunft === 'selbst' && g.bezahltCent > 0) teile.push(`worn yourself, so in “${z}” condition ${pz(v.anteil)} of ${euro(g.neupreisCent !== null ? Math.min(g.bezahltCent, g.neupreisCent) : g.bezahltCent)}`);
    else teile.push(`a gift, so ${pz(v.anteil)} of the ${euro(g.neupreisCent)} retail price in “${z}” condition`);
    if (v.gedeckelt) teile.push(g.herkunft === 'selbst' && g.neupreisCent === null ? 'at most what you paid' : `capped at ${pz(v.anteil)} of the retail price or what you paid`);
    return `How it was worked out: ${teile.join(', ')}. “Quick sale” and “Bold” sit a little below and above, depending on the type of item.`;
  },
};

const fmt = new Intl.NumberFormat(DE ? 'de-DE' : 'en-IE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
function euro(cent) {
  const e = cent / 100;
  return Number.isInteger(e) ? fmt.format(e) : new Intl.NumberFormat(DE ? 'de-DE' : 'en-IE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 }).format(e);
}
const pz = (x) => `${Math.round(x * 100)}${DE ? ' %' : '%'}`;

const $ = (id) => document.getElementById(id);
const form = $('pc-form');
if (form) start();

function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text !== undefined) e.textContent = text;
  return e;
}

function start() {
  const zustand = $('pc-zustand');
  const art = $('pc-art');
  for (const z of ZUSTAENDE) zustand.append(new Option(T.zustand[z], z, z === 'Sehr gut', z === 'Sehr gut'));
  for (const a of ARTEN) art.append(new Option(T.art[a], a));
  form.hidden = false;
  const ohneJs = $('pc-ohne-js');
  if (ohneJs) ohneJs.hidden = true;

  let gezeigt = false;
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    gezeigt = true;
    rechnen(true);
  });
  form.addEventListener('input', () => { if (gezeigt) rechnen(false); });
  form.addEventListener('change', () => { if (gezeigt) rechnen(false); });
}

function feldFehler(id, text) {
  const feld = $(id);
  const hilfe = $(`${id}-fehler`);
  feld.setAttribute('aria-invalid', text ? 'true' : 'false');
  hilfe.textContent = text || '';
  hilfe.hidden = !text;
}

function rechnen(fokus) {
  const ziel = $('pc-ergebnis');
  const bezahltRoh = $('pc-bezahlt').value;
  const neuRoh = $('pc-neu').value.trim();
  const bezahltCent = centAus(bezahltRoh);
  const neupreisCent = neuRoh ? centAus(neuRoh) : null;
  feldFehler('pc-bezahlt', bezahltCent === null ? T.fehler.bezahlt : '');
  feldFehler('pc-neu', neuRoh && (neupreisCent === null || neupreisCent === 0) ? T.fehler.neupreis : '');
  ziel.replaceChildren();
  ziel.hidden = false;
  if (bezahltCent === null || (neuRoh && !neupreisCent)) {
    ziel.hidden = true;
    if (fokus) (bezahltCent === null ? $('pc-bezahlt') : $('pc-neu')).focus();
    return;
  }
  const herkunft = form.elements.herkunft.value;
  const zustand = $('pc-zustand').value;
  const v = preisVorschlag({ bezahltCent, herkunft, zustand, art: $('pc-art').value, neupreisCent });
  const titel = el('h2', 'pc-titel', T.titel);
  titel.id = 'pc-titel';
  titel.tabIndex = -1;
  ziel.append(titel);
  if (!v.ok || !v.vorschlag) {
    ziel.append(el('p', 'pc-warn', v.ok ? T.fehlt[v.fehlt] : T.fehler.bezahlt));
    if (fokus) titel.focus();
    return;
  }
  const liste = el('ul', 'pc-punkte');
  for (const p of v.punkte) {
    const li = el('li', `pc-punkt pc-${p.id}`);
    li.append(el('span', 'pc-name', T.punkte[p.id]), el('span', 'pc-preis', euro(p.cent)));
    const unter = v.gewinnArt === 'rueckfluss' ? T.zurueck(p.cent, bezahltCent) : bezahltCent === 0 ? T.geschenkt(p.cent) : T.gewinn(p.gewinnCent);
    li.append(el('span', 'pc-gewinn', unter));
    liste.append(li);
  }
  ziel.append(liste);
  for (const w of v.warnungen) ziel.append(el('p', 'pc-warn', typeof T.warn[w] === 'function' ? T.warn[w](bezahltCent) : T.warn[w]));
  ziel.append(el('p', 'pc-wie', T.wie(v, T.zustand[zustand])));
  if (fokus) titel.focus();
}
