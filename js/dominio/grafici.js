// Numeri per la pagina «Grafici»: entrate e uscite della parrocchia (voci E e U), come nella pagina Inizio.
// Collette da versare, spostamenti, saldi di apertura e gestioni a parte non sono entrate né uscite: qui non contano.
// Importi in centesimi. Un periodo è { da, a }: primo e ultimo giorno, compresi.

import { tipoDi, isCassaBanca, voceDi, gruppoDi } from "./piano.js";
import { TRIMESTRI } from "./ponte.js";
import { stessoGiorno } from "./periodi.js";
import { pulisciSigla, stessaSigla } from "./sigle.js";

export const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const due = (n) => String(n).padStart(2, "0");

/** Quanto pesa una riga: nelle entrate (voci E) o nelle uscite (voci U) è positiva, un rimborso o una restituzione è negativo. */
const peso = (r) => (tipoDi(r.conto) === "U" ? r.dare - r.avere : r.avere - r.dare);
const nelPeriodo = (movimenti, p) => movimenti.filter((m) => !m.eliminato && m.data >= p.da && m.data <= p.a);

/** La cassa contanti ha sempre questo codice; gli altri conti di A02-01 sono banche (o PayPal e simili). */
export const CASSA = "A02-01-01";

/**
 * Da quale cassa o banca passa una riga di entrata o di uscita: [[conto, importo]], con conto "" se nel movimento non ci sono.
 * Con più casse nello stesso movimento l'importo si divide fra quelle dove i soldi vanno nello stesso verso, in proporzione.
 */
function doveEPassata(m, r) {
  const importo = peso(r), verso = Math.sign(r.avere - r.dare), casse = new Map();
  for (const x of m.righe) if (isCassaBanca(x.conto)) casse.set(x.conto, (casse.get(x.conto) ?? 0) + x.dare - x.avere);
  const mosse = [...casse].filter(([, v]) => v), giuste = mosse.filter(([, v]) => Math.sign(v) === verso);
  const fra = giuste.length ? giuste : mosse;
  if (!fra.length) return [[casse.size === 1 ? [...casse.keys()][0] : "", importo]];
  const totale = fra.reduce((s, [, v]) => s + Math.abs(v), 0);
  let somma = 0, dato = 0;
  return fra.map(([conto, v]) => {   // arrotondando la somma progressiva non si perde nessun centesimo
    somma += Math.abs(v);
    const parte = Math.round((importo * somma) / totale) - dato;
    dato += parte;
    return [conto, parte];
  });
}

/** Codici per cassa e banche: "U@A02-01-02" (uscite di quella banca), "U@banche" (di tutte le banche), "U@" (senza cassa né banca). */
const DOVE = { casseBanche: (c) => (c && c !== CASSA ? "banche" : c), casse: (c) => c };
const parti = (m, r, livello) => (DOVE[livello] ? doveEPassata(m, r).map(([c, v]) => [`${tipoDi(r.conto)}@${DOVE[livello](c)}`, v]) : [[LIVELLI[livello](r.conto), peso(r)]]);

/** Scelte del campo «Periodo». «oggi» c'è solo per l'anno in corso: confronta la stessa parte di due anni. */
export function sceltePeriodoGrafici(anno, oggi) {
  return [
    ...(Number(oggi.slice(0, 4)) === anno ? [["oggi", `Da gennaio a oggi (${Number(oggi.slice(8))} ${MESI[Number(oggi.slice(5, 7)) - 1]})`]] : []),
    ["", "Tutto l'anno"],
    ...Object.entries(TRIMESTRI).map(([k, t]) => [k, t[2]]),
  ];
}

/** Il periodo scelto in un certo anno: con «oggi» arriva allo stesso giorno di quell'anno. */
export function periodoGrafici(scelta, anno, oggi) {
  if (TRIMESTRI[scelta]) return { da: `${anno}-${TRIMESTRI[scelta][0]}`, a: `${anno}-${TRIMESTRI[scelta][1]}` };
  return { da: `${anno}-01-01`, a: scelta === "oggi" ? stessoGiorno(oggi, anno) : `${anno}-12-31` };
}

/** Numeri dei mesi (1-12) che stanno nel periodo. */
export function mesiDel(p) {
  const primo = Number(p.da.slice(5, 7)), ultimo = Number(p.a.slice(5, 7));
  return Array.from({ length: ultimo - primo + 1 }, (_, i) => primo + i);
}

/** { entrate, uscite, differenza, quanti } del periodo; quanti = movimenti con almeno una voce di entrata o di uscita. */
export function totaliPeriodo(movimenti, p) {
  let entrate = 0, uscite = 0, quanti = 0;
  for (const m of nelPeriodo(movimenti, p)) {
    let conta = false;
    for (const r of m.righe) {
      const t = tipoDi(r.conto);
      if (t === "E") { entrate += peso(r); conta = true; }
      else if (t === "U") { uscite += peso(r); conta = true; }
    }
    if (conta) quanti++;
  }
  return { entrate, uscite, differenza: entrate - uscite, quanti };
}

/**
 * Un importo per ogni mese del periodo. cosa: "E" tutte le entrate, "U" tutte le uscite,
 * l'inizio di un codice: gruppo ("U08"), voce del Rendiconto ("U08-01") o singola voce ("U08-01-01"); oppure cassa e banche (vedi DOVE).
 */
export function perMese(movimenti, p, cosa) {
  const mesi = mesiDel(p), valori = mesi.map(() => 0);
  const mette = (m, v) => { valori[Number(m.data.slice(5, 7)) - mesi[0]] += v; };
  if (cosa[1] === "@") {
    const livello = cosa.endsWith("@banche") ? "casseBanche" : "casse";
    for (const m of nelPeriodo(movimenti, p)) for (const r of m.righe) {
      if (tipoDi(r.conto) === cosa[0]) for (const [k, v] of parti(m, r, livello)) if (k === cosa) mette(m, v);
    }
    return valori;
  }
  const vale = cosa === "E" || cosa === "U" ? (c) => tipoDi(c) === cosa : (c) => c === cosa || c.startsWith(`${cosa}-`);
  for (const m of nelPeriodo(movimenti, p)) {
    for (const r of m.righe) if (vale(r.conto)) mette(m, peso(r));
  }
  return valori;
}

const LIVELLI = { singole: (c) => c, voci: voceDi, gruppi: gruppoDi };

/**
 * Le stesse voci in due periodi. tipo "E" o "U"; livello "singole" | "voci" | "gruppi", o "casseBanche" (cassa e tutte le banche insieme) | "casse" (una per una); prima può essere null (nessun confronto).
 * ordine "importo": dalle più grandi; "differenza": da quelle cambiate di più.
 * Restituisce [{ codice, ora, prima, differenza }].
 */
export function confrontoVoci(movimenti, { tipo, livello = "singole", ora, prima = null, ordine = "importo" }) {
  const voci = new Map();
  const somma = (p, campo) => {
    for (const m of nelPeriodo(movimenti, p)) for (const r of m.righe) {
      if (tipoDi(r.conto) !== tipo) continue;
      for (const [k, v] of parti(m, r, livello)) {
        if (!voci.has(k)) voci.set(k, { codice: k, ora: 0, prima: 0 });
        voci.get(k)[campo] += v;
      }
    }
  };
  somma(ora, "ora");
  if (prima) somma(prima, "prima");
  const grandezza = (v) => (ordine === "differenza" && prima ? Math.abs(v.differenza) : Math.max(Math.abs(v.ora), Math.abs(v.prima)));
  return [...voci.values()].filter((v) => v.ora || v.prima).map((v) => ({ ...v, differenza: v.ora - v.prima }))
    .sort((a, b) => grandezza(b) - grandezza(a) || a.codice.localeCompare(b.codice));
}

/** Variazione in percentuale, arrotondata; null se prima non c'era niente (o era negativo) e la percentuale non avrebbe senso. */
export const percentuale = (ora, prima) => (prima > 0 ? Math.round(((ora - prima) / prima) * 100) : null);

/** Soldi in cassa e nelle banche alla fine di ogni mese del periodo (l'ultimo mese, all'ultimo giorno del periodo). */
export function saldoFineMese(movimenti, p) {
  const anno = p.da.slice(0, 4);
  const dellAnno = nelPeriodo(movimenti, { da: `${anno}-01-01`, a: p.a });
  return mesiDel(p).map((mese) => {
    const fine = `${anno}-${due(mese)}-31`;   // confronto fra testi: va bene anche per i mesi più corti
    return dellAnno.reduce((s, m) => (m.data > fine ? s : m.righe.reduce((t, r) => (isCassaBanca(r.conto) ? t + r.dare - r.avere : t), s)), 0);
  });
}

/** Entrate e uscite di ogni anno che ha movimenti, dal più vecchio: [{ anno, entrate, uscite, differenza }]. */
export function perAnno(movimenti) {
  const anni = [...new Set(movimenti.filter((m) => !m.eliminato).map((m) => m.data.slice(0, 4)))].sort();
  return anni.map((anno) => ({ anno: Number(anno), ...totaliPeriodo(movimenti, { da: `${anno}-01-01`, a: `${anno}-12-31` }) }))
    .filter((x) => x.quanti).map(({ quanti, ...x }) => x);
}

/** Entrate e uscite per sigla nel periodo, dalle più grandi: [{ sigla, entrate, uscite, differenza }]. */
export function perSigla(movimenti, p) {
  const gruppi = [];
  for (const m of nelPeriodo(movimenti, p)) {
    if (!pulisciSigla(m.sigla)) continue;
    let g = gruppi.find((x) => stessaSigla(x.sigla, m.sigla));
    if (!g) gruppi.push(g = { sigla: pulisciSigla(m.sigla), suoi: [] });
    g.suoi.push(m);
  }
  return gruppi.map((g) => { const { quanti, ...t } = totaliPeriodo(g.suoi, p); return { sigla: g.sigla, ...t }; })
    .filter((g) => g.entrate || g.uscite)
    .sort((a, b) => Math.max(b.entrate, b.uscite) - Math.max(a.entrate, a.uscite) || a.sigla.localeCompare(b.sigla, "it"));
}

/** Scala di un grafico: { min, max, tacche } con cifre tonde (1, 2 o 5 seguiti da zeri); lo zero c'è sempre. */
export function scala(valori, quante = 4) {
  const alto = Math.max(0, ...valori), basso = Math.min(0, ...valori);
  if (alto === basso) return { min: 0, max: 10000, tacche: [0, 10000] };
  const grezzo = Math.max((alto - basso) / quante, 100);   // mai meno di un euro
  const decina = 10 ** Math.floor(Math.log10(grezzo));
  const passo = [1, 2, 5, 10].map((x) => x * decina).find((x) => x >= grezzo);
  const min = Math.floor(basso / passo) * passo + 0, max = Math.ceil(alto / passo) * passo;
  return { min, max, tacche: Array.from({ length: Math.round((max - min) / passo) + 1 }, (_, i) => min + i * passo) };
}
