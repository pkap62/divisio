// Registrazione dettata a voce: dalla frase (già trascritta) a una PROPOSTA per il modulo di Registra.
// Divisio non salva niente da solo: la proposta riempie il modulo, l'utente controlla e preme «Conferma».
//
// Esempio: "uscita di 150 euro a Rossi per manutenzione tetto, oggi" →
//   { tipo:"uscita", importo:15000, data:oggi, soggetto:"Rossi", descr:"Manutenzione tetto – Rossi", voce:"U05-01-01", … }
//
// Regole:
//  - solo le voci (sottoconti) in uso nell'archivio: se Divisio non è sicuro, la voce resta vuota e lo dice;
//  - importo non chiaro (nessuno, o più d'uno) → resta vuoto e lo dice;
//  - numeri in lettere ("centocinquanta", "duecentotrenta e cinquanta" = 230,50) e date italiane ("il primo dicembre", "ieri").
// Questo file lavora solo sul testo: la trascrizione della voce è in dati/dettatura.js (sostituibile).

import { parseEuro, formatEuro } from "./importi.js";
import { isCassaBanca, tipoDi, casseInOrdine } from "./piano.js";
import { REGOLE } from "./suggerimenti.js";
import { scritturaPiuVoci, verificaMovimento } from "./scritture.js";

const CASSA = "A02-01-01";
const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const due = (n) => String(n).padStart(2, "0");

/* ---------------- numeri in lettere ---------------- */

// pezzi delle parole-numero ("vent" e "cent" per le parole accorciate: ventuno, centottanta)
const PEZZI = [
  ["diciassette", 17], ["diciannove", 19], ["diciotto", 18], ["quattordici", 14], ["quindici", 15], ["tredici", 13], ["dodici", 12],
  ["undici", 11], ["sedici", 16], ["dieci", 10],
  ["novanta", 90], ["ottanta", 80], ["settanta", 70], ["sessanta", 60], ["cinquanta", 50], ["quaranta", 40], ["trenta", 30], ["venti", 20],
  ["novant", 90], ["ottant", 80], ["settant", 70], ["sessant", 60], ["cinquant", 50], ["quarant", 40], ["trent", 30], ["vent", 20],
  ["milioni", "M"], ["milione", "M"], ["mille", "K1"], ["mila", "K"], ["cento", "C"], ["cent", "C"],
  ["quattro", 4], ["cinque", 5], ["sette", 7], ["otto", 8], ["nove", 9], ["zero", 0], ["uno", 1], ["una", 1], ["un", 1],
  ["due", 2], ["tre", 3], ["sei", 6],
];

function pezzi(parola) {
  if (parola === "") return [];
  for (const [p, v] of PEZZI) {
    if (!parola.startsWith(p)) continue;
    const resto = pezzi(parola.slice(p.length));
    if (resto) return [v, ...resto];
  }
  return null;
}

/** "centocinquanta" → 150, "duemilatrecento" → 2300, "ventitré" → 23; null se non è un numero. */
export function numeroDaParole(parola) {
  const p = pezzi(norm(parola).replace(/[^a-z]/g, ""));
  if (!p || !p.length) return null;
  let totale = 0, corrente = 0, ultimo = null;
  for (const v of p) {
    if (v === "C") { if (ultimo === "C") return null; corrente = (corrente || 1) * 100; }
    else if (v === "K1") { if (corrente || totale) return null; totale += 1000; }
    else if (v === "K") { if (!corrente) return null; totale += corrente * 1000; corrente = 0; }
    else if (v === "M") { totale += (corrente || 1) * 1000000; corrente = 0; }
    else {
      // dopo le unità non possono venire altre unità o decine ("tre due" non è un numero)
      if (typeof ultimo === "number" && (ultimo % 10 !== 0 || ultimo === 0 || v >= 10 && ultimo >= 10)) return null;
      corrente += v;
    }
    ultimo = v;
  }
  return totale + corrente;
}

const PAROLE_SOLE = new Set(["un", "una", "uno"]);   // da sole sono articoli ("una spesa"), non numeri
const parolaNumero = (w) => (PAROLE_SOLE.has(w) ? null : numeroDaParole(w));
const finisceInMille = (w) => /(mille|mila)$/.test(norm(w));

/**
 * Riscrive i numeri in lettere con le cifre, così il resto lavora solo sulle cifre.
 * "duecentotrenta e cinquanta" → "230,50"; "mille e duecento" → "1200"; "centocinquanta virgola cinque" → "150,50".
 * Anche con le cifre: "230 e 50" → "230,50", "85 euro e 20" → "85,20 euro".
 */
export function cifreDalleParole(testo) {
  const parole = String(testo).split(/(\s+)/);   // tiene gli spazi
  const out = [];
  const prossima = (i) => { let j = i + 1; while (j < parole.length && /^\s*$/.test(parole[j])) j++; return j; };
  for (let i = 0; i < parole.length; i++) {
    const w = parole[i];
    const n = /^\s*$/.test(w) ? null : parolaNumero(w);
    if (n === null) { out.push(w); continue; }
    let valore = n, ultima = w, centesimi = null, j = prossima(i);
    while (j < parole.length) {
      const x = norm(parole[j]);
      const k = prossima(j);
      const y = k < parole.length ? parolaNumero(parole[k]) : null;
      if (x === "e" && y !== null) {
        if (finisceInMille(ultima) || y >= 100) { valore += y; ultima = parole[k]; i = k; j = prossima(k); continue; }
        centesimi = y; i = k; break;                       // "duecentotrenta e cinquanta" = 230,50
      }
      if ((x === "virgola" || x === "punto") && k < parole.length) {
        const d = parolaNumero(parole[k]) ?? (/^\d{1,2}$/.test(parole[k]) ? Number(parole[k]) : null);
        if (d !== null && d < 100) { centesimi = /^\d$/.test(parole[k]) || (d < 10 && !/^zero/.test(norm(parole[k]))) ? d * 10 : d; i = k; break; }
      }
      const z = parolaNumero(parole[j]);
      if (z !== null && ((valore % 1000 === 0 && z < 1000) || (valore < 1000 && valore % 100 === 0 && z < 100))) {
        valore += z; ultima = parole[j]; i = j; j = prossima(j); continue;   // "duemila trecento", "cento venti"
      }
      break;
    }
    out.push(centesimi === null ? String(valore) : `${valore},${due(centesimi)}`);
  }
  return out.join("")
    // con le cifre: "230 e 50" e "85 euro e 20 (centesimi)" → decimali
    .replace(/\b(\d+)\s+(euro\s+)?e\s+(\d{1,2})(\s+centesimi)?\b(?![.,/]\d)/g, (t, a, euro, c) => `${a},${due(c.length === 1 && !euro ? Number(c) * 10 : Number(c))}${euro ? " euro" : ""}`)
    .replace(/\b(\d+)\s+virgola\s+(\d{1,2})\b/g, (t, a, c) => `${a},${c.length === 1 ? c + "0" : c}`);
}

/* ---------------- date ---------------- */

const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const GIORNI = ["domenica", "lunedi", "martedi", "mercoledi", "giovedi", "venerdi", "sabato"];
const isoDi = (d) => `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
const daIso = (s) => { const [a, m, g] = s.split("-").map(Number); return new Date(a, m - 1, g, 12); };
const piuGiorni = (iso, n) => { const d = daIso(iso); d.setDate(d.getDate() + n); return isoDi(d); };
function dataValida(a, m, g) {
  const d = new Date(a, m - 1, g, 12);
  return d.getFullYear() === a && d.getMonth() === m - 1 && d.getDate() === g ? isoDi(d) : null;
}

/**
 * Cerca la data nel testo (già senza accenti, numeri in cifre). oggi: "AAAA-MM-GG"; anno: anno per le date senza anno.
 * Restituisce {data, trovato} (trovato = il pezzo di testo da togliere) oppure null.
 */
function leggiData(t, oggi, anno) {
  const prove = [
    [/\b(?:l')?altro\s*ieri\b|\bl'altroieri\b|\baltroieri\b|\bavant'?\s*ieri\b/, () => piuGiorni(oggi, -2)],
    [/\boggi\b/, () => oggi],
    [/\bieri\b/, () => piuGiorni(oggi, -1)],
    [/\bdomani\b/, () => piuGiorni(oggi, 1)],
    [/\b(\d{1,2}|una)\s+settimane?\s+fa\b/, (m) => piuGiorni(oggi, -7 * (m[1] === "una" ? 1 : Number(m[1])))],
    [/\b(\d{1,3}|un)\s+giorn[oi]\s+fa\b/, (m) => piuGiorni(oggi, -(m[1] === "un" ? 1 : Number(m[1])))],
    [new RegExp(`\\b(${GIORNI.join("|")})\\s+(scors[oa]|passat[oa])\\b|\\b(?:lo\\s+scorso|la\\s+scorsa)\\s+(${GIORNI.join("|")})\\b`), (m) => {
      const g = GIORNI.indexOf(m[1] || m[3]);
      const d = daIso(oggi);
      let indietro = (d.getDay() - g + 7) % 7;
      if (indietro === 0) indietro = 7;
      return piuGiorni(oggi, -indietro);
    }],
    // "il primo dicembre", "1° dicembre 2025", "3 di novembre"
    [new RegExp(`\\b(?:(?:il|l'|lo|del|dal)\\s*)?(primo|\\d{1,2})\\s*(?:°|º)?\\s+(?:di\\s+)?(${MESI.join("|")})(?:\\s+(?:del\\s+)?(\\d{4}))?\\b`), (m) =>
      dataValida(m[3] ? Number(m[3]) : anno, MESI.indexOf(m[2]) + 1, m[1] === "primo" ? 1 : Number(m[1]))],
    // "il 15/11", "15-11-2026", "15.11.26"
    [/\b(?:(?:il|l'|del|dal)\s*)?(\d{1,2})\s*[/.-]\s*(\d{1,2})(?:\s*[/.-]\s*(\d{2}|\d{4}))?\b(?![,.]?\d)(?!\s*(?:euro|eur)\b)/, (m) => {
      const a = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : anno;
      return dataValida(a, Number(m[2]), Number(m[1]));
    }],
  ];
  for (const [re, fn] of prove) {
    const m = re.exec(t);
    if (!m) continue;
    const data = fn(m);
    if (data) return { data, trovato: m[0] };
  }
  return null;
}

/* ---------------- importo ---------------- */

const NUMERO = /(?<![\d.,])(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?![\d])/g;

/** Tutti i numeri del testo che possono essere importi (non "fattura numero 12"). */
function numeriDi(t) {
  const trovati = [];
  for (const m of t.matchAll(NUMERO)) {
    const prima = t.slice(0, m.index), dopo = t.slice(m.index + m[0].length);
    if (/\b(?:numero|nr|n|num)\.?\s*$/.test(prima) || /\bn°\s*$/.test(prima)) continue;
    const cent = parseEuro(m[1]);
    if (Number.isNaN(cent)) continue;
    const euro = /^\s*(?:euro|eur)\b/.test(dopo) || /\b(?:euro|eur)\s*$/.test(prima);
    trovati.push({ cent, euro, inizio: m.index, fine: m.index + m[0].length, testo: m[0] });
  }
  return trovati;
}

/* ---------------- entrata o uscita ---------------- */

const PAROLE_USCITA = /\b(uscit[ae]|pagat[oaie]|pagamento|pagare|pago|spes[ae]|speso|spendere|acquist[oiae]?|comprat[oaie]|fattura|bolletta|versat[oa]\s+a|dat[oa]\s+a|rimborsat[oa]\s+a|addebit[oi])\b/;
const PAROLE_ENTRATA = /\b(entrat[ae]|incass[oiae]|incassat[oaie]|ricevut[oaie]|riscoss[oaie]|offert[ae]|colletta|collette|elemosin[ae]|donazion[ei]|lascito|questua)\b/;

/* ---------------- cassa o banca ---------------- */

const PAROLE_CASSA = /\b(in\s+contanti|contanti|in\s+cassa|dalla\s+cassa|nella\s+cassa|cassa)\b/;
const PAROLE_BANCA = /\b(con\s+(?:un\s+)?bonifico|bonifico|in\s+banca|dalla\s+banca|sulla\s+banca|banca|bancomat|con\s+(?:la\s+)?carta|carta\s+di\s+credito|assegno|addebito|pos)\b/;

/* ---------------- voci (sottoconti) dalle parole ---------------- */

// Parole tipiche delle entrate (le uscite usano le regole delle fatture, dominio/suggerimenti.js, più quelle qui sotto).
const REGOLE_ENTRATE = [
  ["E01-03-05", "funerali", /funeral|esequie/],
  ["E01-03-01", "battesimi", /battesim/],
  ["E01-03-02", "prime comunioni", /comunion/],
  ["E01-03-03", "cresime", /cresim/],
  ["E01-03-04", "matrimoni", /matrimoni|nozze|\bsposi\b/],
  ["E01-01-02", "intenzioni di messe", /intenzion|suffragio|messa\s+per\b|messe\s+per\b/],
  ["E01-01-01", "legati", /\blegat[oi]\b/],
  ["E01-02-01", "collette domenicali", /collett[ae]\s+(?:della\s+)?domenic|questua/],
  ["E01-02-02", "collette feriali", /collett[ae]\s+ferial/],
  ["E01-04-01", "benedizioni", /benedizion/],
  ["E01-04-02", "lumi votivi", /\blumi\b|lumin|candel/],
  ["E01-04-03", "caritas", /caritas/],
  ["E01-04-04", "uso dei locali", /uso\s+(?:dei\s+|della\s+|del\s+)?(?:locali|sala|salone|campo)|affitto\s+(?:della\s+|del\s+)?(?:sala|salone|campo)/],
  ["E03-01-01", "affitti", /affitt[oi](?!\s+(?:della\s+|del\s+)?(?:sala|salone|campo))|locazion|pigione/],
  ["E04-01-01", "interessi", /interessi\s+attivi/],
];
const REGOLE_USCITE = [
  ...REGOLE,
  ["U02-01-01", "stipendi", /stipendi|busta\s+paga/],
  ["U02-02-01", "remunerazione del parroco", /remunerazion/],
  ["U01-01-01", "catechesi", /catechesi|catechism|catechist/],
  ["U01-01-04", "pellegrinaggi", /pellegrinagg/],
  ["U01-01-05", "feste parrocchiali", /festa\s+(?:parrocchial|patronal|della\s+parrocchia)|sagra/],
  ["U01-02-04", "lavanderia dei paramenti", /lavanderia|lavaggio\s+(?:dei\s+)?paramenti/],
  ["U08-02-04", "spese postali", /francobolli|raccomandat|spese\s+postali|\bposte\b/],
  ["U08-02-07", "spese bancarie", /spese\s+bancarie|commissioni|canone\s+(?:del\s+)?conto/],
  ["U09-01-01", "IMU", /\bimu\b/],
  ["U09-03-01", "tassa diocesana", /tassa\s+diocesana/],
];

// parole che non dicono niente sulla voce
const VUOTE = new Set(("di del della dello dei degli delle da dal dalla per con in su il lo la i gli le un una uno e ed o a al alla ai alle " +
  "offerte offerta uscite entrate spese spesa acquisto acquisti diverse diversi varie vari altri altre altro altra quota annuale " +
  "euro oggi ieri pagato pagata pagamento uscita entrata ricevuto ricevuta incasso").split(" "));
const radice = (w) => (w.length >= 5 ? w.replace(/[aeiou]+$/, "") : w);
const paroleDi = (testo) => norm(testo).replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length >= 3 && !VUOTE.has(w)).map(radice);

const tipiAmmessi = (tipo) => (tipo === "entrata" ? ["E", "PG"] : tipo === "uscita" ? ["U", "PG"] : ["E", "U", "PG"]);

/**
 * La voce del piano dei conti dalle parole della frase. Solo voci in uso; mai casse, banche o patrimonio.
 * Restituisce {voce, motivo, possibili}: voce "" se Divisio non è sicuro (possibili = le voci fra cui scegliere).
 */
export function voceDalleParole(testo, tipo, { conti, movimenti = [], soggetto = "" }) {
  const usabili = new Map([...conti.values()].filter((c) => c.attivo !== false && !isCassaBanca(c.codice) && tipiAmmessi(tipo).includes(tipoDi(c.codice))).map((c) => [c.codice, c]));
  const t = norm(`${testo} ${soggetto}`);   // anche il soggetto: «Idraulica Neri», «Fioreria…»
  // 1. parole tipiche (es. «tetto» → manutenzione immobili, «funerale» → offerte per funerali)
  const regole = [...(tipo !== "uscita" ? REGOLE_ENTRATE : []), ...(tipo !== "entrata" ? REGOLE_USCITE : [])];
  const daRegole = [];
  for (const [codice, nome, re] of regole) {
    const m = t.match(re);
    if (m && usabili.has(codice) && !daRegole.some((x) => x.codice === codice)) daRegole.push({ codice, nome, parola: m[0] });
  }
  if (daRegole.length === 1) return { voce: daRegole[0].codice, motivo: `la frase parla di ${daRegole[0].nome} («${daRegole[0].parola.trim()}»)`, possibili: [] };
  if (daRegole.length > 1) return { voce: "", motivo: "la frase potrebbe riguardare più voci", possibili: daRegole.map((x) => x.codice) };

  // 2. parole del nome della voce (vale anche per le voci aggiunte dalla parrocchia, es. «Spese per software»)
  const parole = new Set(paroleDi(testo));
  const punti = [...usabili.values()].map((c) => {
    const comuni = paroleDi(c.nome).filter((w) => parole.has(w));
    return { codice: c.codice, punti: new Set(comuni).size, lunghe: comuni.some((w) => w.length >= 4) };
  }).filter((x) => x.punti > 0 && x.lunghe).sort((a, b) => b.punti - a.punti);
  if (punti.length && (punti.length === 1 || punti[0].punti > punti[1].punti)) {
    return { voce: punti[0].codice, motivo: `il nome della voce è nella frase`, possibili: [] };
  }
  if (punti.length > 1) {
    const migliori = punti.filter((x) => x.punti === punti[0].punti).map((x) => x.codice);
    return { voce: "", motivo: "più voci hanno nomi simili alla frase", possibili: migliori.slice(0, 6) };
  }

  // 3. la voce già usata con lo stesso soggetto (es. "a Rossi" → la voce dei movimenti con "Rossi")
  if (soggetto) {
    const s = new RegExp(`\\b${norm(soggetto).replace(/[^a-z0-9 ]/g, "").trim().replace(/\s+/g, "\\s+")}\\b`);
    const conta = new Map();
    for (const m of movimenti) {
      if (m.eliminato || !s.test(norm(`${m.descr} ${m.righe.map((r) => r.nota ?? "").join(" ")}`))) continue;
      for (const r of m.righe) if (usabili.has(r.conto)) conta.set(r.conto, (conta.get(r.conto) ?? 0) + 1);
    }
    const voci = [...conta.keys()];
    if (voci.length === 1) return { voce: voci[0], motivo: `è la voce già usata per «${soggetto}»`, possibili: [] };
    if (voci.length > 1) return { voce: "", motivo: `per «${soggetto}» sono state usate voci diverse`, possibili: voci.slice(0, 6) };
  }
  return { voce: "", motivo: "nella frase non c'è niente che indichi la voce", possibili: [] };
}

/* ---------------- frase intera ---------------- */

const PAROLE_SOGGETTO = /\b(?:a\s+favore\s+di|da\s+parte\s+di|per\s+conto\s+di|ad|al|alla|allo|ai|agli|alle|a|dal|dalla|dallo|dai|dagli|dalle|da)\s+(?:(?:il|la|lo|l')\s*)?((?:(?:signor[ae]?|sig\.?|sig\.ra|ditta|impresa|dott(?:or)?\.?|dottoressa|famiglia|fam\.?|don|suor|padre|avvocato|avv\.?|geometra|geom\.?|architetto|arch\.?|ingegner[e]?|ing\.?)\s+)?[a-zà-ÿ][\wà-ÿ'.&-]*(?:\s+(?!(?:per|di|del|della|dei|delle|il|la|lo|le|in|con|e|oggi|ieri|euro|numero|tramite|dalla|dal|alla|al|da|a)\b)[a-zà-ÿ][\wà-ÿ'.&-]*){0,2})/;
// parole che dopo "a"/"da" NON sono un soggetto ("da cassa", "a favore", "a mano"…)
const NON_SOGGETTO = /^(?:cassa|banca|contanti|bonifico|carta|euro|oggi|ieri|domani|mese|settimana|giorno|parte|mano|nome|carico|titolo|saldo|conto|pagare|incassare|versare|per|di|il|la|lo|le|un|una|uno|quest[oa]|quell[oa])(?![\w'])|^\d/;
const TITOLI = /^(?:signor[ae]?|sig\.?|sig\.ra|ditta|impresa|dott(?:or)?\.?|dottoressa|famiglia|fam\.?|don|suor|padre|avvocato|avv\.?|geometra|geom\.?|architetto|arch\.?|ingegner[e]?|ing\.?)$/;
const maiuscole = (s) => s.replace(/(^|[\s'-])([a-zà-ÿ])/g, (t, a, b) => a + b.toUpperCase());
const primaMaiuscola = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Interpreta la frase dettata.
 * opz: {oggi:"AAAA-MM-GG", anno (per le date senza anno; di solito l'anno di oggi), conti: Map codice → sottoconto,
 *       movimenti (per ricordare la voce di un soggetto), fiducia (0–1, dal riconoscimento vocale; 0 = non nota)}.
 * Restituisce la proposta con i dubbi: [{campo, testo}] — campi: riconoscimento, importo, tipo, voce, cassa, descr.
 */
export function interpretaFrase(frase, { oggi, anno, conti, movimenti = [], fiducia = 0 } = {}) {
  const originale = String(frase ?? "").replace(/\s+/g, " ").trim();
  const dubbi = [];
  const dubbio = (campo, testo) => dubbi.push({ campo, testo });
  anno = anno ?? Number(oggi.slice(0, 4));
  if (fiducia > 0 && fiducia < 0.6) dubbio("riconoscimento", `Il riconoscimento della voce è incerto (${Math.round(fiducia * 100)}%): rilegga la frase e controlli tutti i campi.`);

  // testo di lavoro: minuscolo, € → euro, numeri in cifre
  // la punteggiatura si stacca dalle parole (non dentro i numeri: "1.250,50")
  let t = cifreDalleParole(norm(originale.replace(/€/g, " euro ")).replace(/([,;:!?])(?!\d)/g, " $1 ").replace(/\.(?!\d)/g, " ").replace(/\s+/g, " ").trim());
  const togli = (pezzo) => { t = t.replace(pezzo, " ").replace(/\s+/g, " ").trim(); };

  // data (prima dell'importo, così "il 3/12" non diventa un importo)
  const d = leggiData(t, oggi, anno);
  if (d) togli(d.trovato);
  const data = d?.data ?? oggi;

  // importo
  let importo = null;
  const numeri = numeriDi(t);
  const conEuro = numeri.filter((n) => n.euro);
  const indeciso = /\d\s*(?:euro\s+)?(?:o|oppure|forse|cioe|anzi)\s+\d/.test(t);   // "50 o 60 euro": non si sceglie a caso
  const scelto = indeciso ? null : conEuro.length === 1 ? conEuro[0] : conEuro.length === 0 && numeri.length === 1 ? numeri[0] : null;
  if (scelto && scelto.cent > 0) {
    importo = scelto.cent;
    const prima = t.slice(0, scelto.inizio).replace(/\b(?:di|da|per|euro|eur|un\s+importo\s+di|importo|pari\s+a)\s*$/, "").replace(/\b(?:di|da)\s*$/, "");
    const dopo = t.slice(scelto.fine).replace(/^\s*(?:euro|eur)\b/, "");
    t = `${prima} ${dopo}`.replace(/\s+/g, " ").trim();
  } else if (!numeri.length) {
    dubbio("importo", "Non ho capito l'importo: lo scriva lei.");
  } else {
    const elenco = [...new Set(numeri.map((n) => formatEuro(n.cent)))];
    dubbio("importo", elenco.length > 1 ? `Nella frase ci sono più importi (${elenco.join(", ")}): scriva lei quello giusto.` : "L'importo non è chiaro: lo scriva lei.");
  }

  // cassa o banca
  const casse = casseInOrdine([...conti.values()].filter((c) => c.attivo !== false));
  const banche = casse.filter((c) => c.codice !== CASSA);
  let cassa = "";
  const perNome = banche.find((b) => paroleDi(b.nome).some((w) => w.length >= 3 && !["banc", "conto", "corrent"].includes(w) && new RegExp(`\\b${w}`).test(t)));
  if (perNome) cassa = perNome.codice;
  else if (PAROLE_BANCA.test(t)) {
    if (banche.length === 1) cassa = banche[0].codice;
    else if (banche.length > 1) dubbio("cassa", "Ha detto banca: quale? La scelga lei.");
  } else if (PAROLE_CASSA.test(t) && casse.some((c) => c.codice === CASSA)) cassa = CASSA;
  t = t.replace(new RegExp(PAROLE_BANCA.source, "g"), " ").replace(new RegExp(PAROLE_CASSA.source, "g"), " ")
    .replace(perNome ? new RegExp(`\\b(?:con|tramite|su|sul|dal|dalla)?\\s*${norm(perNome.nome).replace(/[^a-z0-9 ]/g, "")}\\b`) : /$^/, " ").replace(/\s+/g, " ").trim();

  // entrata o uscita
  const parolaE = t.match(PAROLE_ENTRATA)?.[0], parolaU = t.match(PAROLE_USCITA)?.[0];
  let tipo = /\bentrat[ae]\b/.test(t) && !/\buscit[ae]\b/.test(t) ? "entrata" : /\buscit[ae]\b/.test(t) && !/\bentrat[ae]\b/.test(t) ? "uscita"
    : parolaE && !parolaU ? "entrata" : parolaU && !parolaE ? "uscita" : null;

  // soggetto ("a Rossi", "dalla famiglia Verdi")
  // dopo la prima parola (o dopo «ditta», «famiglia»…) si prendono solo le parole con la maiuscola, come i nomi: "a Mario Rossi", non "da Rossi offerta funerale"
  let soggetto = "";
  const ms = t.match(PAROLE_SOGGETTO);
  if (ms && !NON_SOGGETTO.test(ms[1])) {
    const conMaiuscola = new Set(originale.split(/\s+/).slice(1).filter((w) => /^[A-ZÀ-Ý]/.test(w)).map((w) => norm(w).replace(/[.,;:!?]+$/, "")));
    const parole = ms[1].replace(/[.,;]+$/, "").trim().split(" ");
    const tenute = [parole[0]];
    if (TITOLI.test(parole[0]) && parole[1]) tenute.push(parole[1]);
    for (const w of parole.slice(tenute.length)) { if (!conMaiuscola.has(w)) break; tenute.push(w); }
    soggetto = maiuscole(tenute.join(" "));
    const prep = ms[0].slice(0, ms[0].length - ms[1].length);
    t = t.replace(prep + tenute.join(" "), " ").replace(/\s+/g, " ").trim();
  }

  // descrizione: quel che resta della frase, senza i verbi ("pagato", "ricevuti"…) e le parole vuote all'inizio ("uscita per la…")
  // via le parole "vuote" all'inizio ("uscita di", "per la", "l'") e la punteggiatura
  const pulisci = (s) => {
    let x = s.replace(/\s+/g, " ").replace(/\s+([,;:])/g, "$1").trim();
    for (let prima = ""; prima !== x;) {
      prima = x;
      x = x.replace(/^[\s,.;:]+/, "").replace(/^(?:uscit[ae]|entrat[ae]|registra(?:re)?|registrazione|nuova|una|un|uno|di|per|il|lo|la|i|gli|le|del|della|dello|dei|degli|delle)\b\s*/, "").replace(/^l'\s*/, "");
    }
    return x.replace(/[\s,.;:]+$/, "");
  };
  if (importo === null) t = t.replace(/\b(?:di\s+|da\s+)?\d[\d.,]*(?:\s+(?:o|oppure|forse)\s+\d[\d.,]*)*(?:\s+euro)?\b/g, " ");   // importi non scelti: non nella descrizione
  let motivo = pulisci(t.replace(/\b(?:uscit[ae]|entrat[ae]|pagat[oaie]|pagamento|pago|ricevut[oaie]|incassat[oaie]|incasso|riscoss[oaie]|speso|spes[ae]\s+(?=per\b))\b/g, " ").split(/[,;]/).filter((x) => x.trim()).join(" "));
  // la descrizione si scrive con le parole dette, con i loro accenti e le maiuscole ("Messa", "TARI")
  const dette = new Map(originale.split(/\s+/).map((w) => [norm(w).replace(/[^a-z0-9'.-]/g, ""), w.replace(/[,;:!?]+$/, "").replace(/\.$/, "")]));
  motivo = motivo.split(" ").map((w) => dette.get(w) ?? w).join(" ");

  // voce: dal motivo e dal resto della frase (non dal soggetto: "Rossi" non dice la voce)
  let v = voceDalleParole(`${motivo} ${t}`, tipo, { conti, movimenti, soggetto });
  if (!tipo && v.voce) tipo = tipoDi(v.voce) === "E" ? "entrata" : tipoDi(v.voce) === "U" ? "uscita" : null;
  if (!tipo && !v.voce && v.possibili.length) {
    const tipi = new Set(v.possibili.map(tipoDi));
    if (tipi.size === 1 && (tipi.has("E") || tipi.has("U"))) tipo = tipi.has("E") ? "entrata" : "uscita";
  }
  if (!tipo) dubbio("tipo", "Non ho capito se è un'entrata o un'uscita: lo scelga lei.");
  if (!v.voce) dubbio("voce", `Non sono sicuro della voce (${v.motivo}): la scelga lei dall'elenco.`);

  let descr = motivo ? primaMaiuscola(motivo) : "";
  if (soggetto) descr = descr ? `${descr} – ${soggetto}` : soggetto;
  if (!descr) dubbio("descr", "Manca la descrizione: la scriva lei.");

  return { testo: originale, tipo, data, dataDetta: Boolean(d), importo, cassa, soggetto, descr, voce: v.voce, motivoVoce: v.motivo, possibili: v.possibili, dubbi };
}

/**
 * Il movimento che si registrerebbe con la proposta (dopo i controlli dell'utente), e gli errori che lo bloccano.
 * Si registra solo se errori è vuoto: fra i controlli, Dare = Avere (partita doppia).
 */
export function movimentoDaProposta(p, { conti, anno } = {}) {
  const pronto = (p.tipo === "entrata" || p.tipo === "uscita") && p.voce && p.importo > 0 && p.cassa;
  const righe = pronto ? scritturaPiuVoci({ tipo: p.tipo, cassa: p.cassa, voci: [{ voce: p.voce, importo: p.importo }] }) : [];
  const mov = { data: p.data, descr: String(p.descr ?? "").trim(), tipo: p.tipo ?? "", righe };
  return { mov, errori: controllaPrimaDiConfermare(mov, { conti, anno }) };
}

/** Controlli prima di «Conferma»: gli stessi della registrazione a mano (Dare = Avere, conti esistenti, data, descrizione). */
export const controllaPrimaDiConfermare = (mov, opz) => verificaMovimento(mov, opz);
