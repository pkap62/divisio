// Pagina "Ricerche": trova i movimenti di tutti gli anni con gli stessi campi della pagina Registra.
//
// I criteri hanno due parti:
//  - dove cercare: tipo ("" | "entrata" | "uscita" | "spostamento") e date (da, a; vuote = tutti gli anni);
//  - che cosa cercare: causale, sigla, voci, descr, dettaglio, importo (min, max), cassa, daCassa, versoCassa.
// Devono valere tutti insieme. ometti (come in FileMaker): si tengono i movimenti che NON corrispondono a "che cosa cercare",
// restando nel tipo e nelle date scelte. I saldi di apertura non si cercano: non vengono da Registra.

import { analizza } from "./scritture.js";
import { causaleDa } from "./causali.js";
import { stessaSigla } from "./sigle.js";

const semplice = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
/** Tutte le parole cercate sono nel testo (in qualunque ordine, anche solo una parte della parola). */
const contieneParole = (testo, cercate) => { const t = semplice(testo); return semplice(cercate).split(" ").every((p) => t.includes(p)); };
const pieno = (s) => semplice(s) !== "";

/** La stessa causale, scritta con il codice o con la descrizione. */
function stessaCausale(a, b) {
  const x = causaleDa(a), y = causaleDa(b);
  return x && y ? x.codice === y.codice : semplice(a) === semplice(b);
}

/** C'è almeno un criterio in "che cosa cercare"? (voci: elenco di codici; un elenco vuoto è un criterio che non trova niente) */
export const haContenuto = (f) => Boolean(f.causale || pieno(f.sigla) || f.voci || pieno(f.descr) || pieno(f.dettaglio) || f.importo || f.cassa || f.daCassa || f.versoCassa);

/** C'è almeno un criterio, di qualunque genere? */
export const haCriteri = (f) => Boolean(f.tipo || f.da || f.a || haContenuto(f));

/** Righe del movimento (non casse e banche) con la voce e il dettaglio cercati: devono stare sulla stessa riga. */
function righeTrovate(voci, f) {
  return voci.filter((r) => (!f.voci || f.voci.includes(r.conto)) && (!pieno(f.dettaglio) || contieneParole(r.nota, f.dettaglio)));
}

function corrisponde(m, a, f) {
  if (f.causale && !stessaCausale(m.causale, f.causale)) return false;
  if (pieno(f.sigla) && !stessaSigla(m.sigla, f.sigla)) return false;
  if (pieno(f.descr) && !contieneParole(m.descr, f.descr)) return false;
  if (f.cassa && !a.casse.some((r) => r.conto === f.cassa)) return false;
  if (f.daCassa && !a.casse.some((r) => r.conto === f.daCassa && r.avere)) return false;
  if (f.versoCassa && !a.casse.some((r) => r.conto === f.versoCassa && r.dare)) return false;
  const righe = righeTrovate(a.voci, f);
  if ((f.voci || pieno(f.dettaglio)) && !righe.length) return false;
  if (f.importo) {
    // il totale del movimento, o l'importo di una delle sue righe
    const dentro = (c) => c >= f.importo.min && c <= f.importo.max;
    if (!dentro(a.importo) && !righe.some((r) => dentro(r.dare || r.avere))) return false;
  }
  return true;
}

/** Movimenti trovati (senza un ordine particolare). */
export function cercaMovimenti(movimenti, f) {
  const inverti = Boolean(f.ometti) && haContenuto(f);
  return movimenti.filter((m) => {
    if (m.eliminato || m.tipo === "apertura") return false;
    if ((f.da && m.data < f.da) || (f.a && m.data > f.a)) return false;
    const a = analizza(m);
    if (f.tipo && a.tipo !== f.tipo) return false;
    return corrisponde(m, a, f) !== inverti;
  });
}

/**
 * Importo cercato, dai due campi in centesimi (null = vuoto): solo il primo = esattamente quello; tutti e due = da… a…; solo il secondo = fino a.
 * Restituisce { importo: {min, max} | null } oppure { errore }.
 */
export function importoCercato(primo, secondo) {
  if ([primo, secondo].some((x) => Number.isNaN(x) || x < 0)) return { errore: "Importo non valido: scriva per esempio 50 oppure 1.250,50" };
  if (primo === null && secondo === null) return { importo: null };
  if (primo !== null && secondo !== null && primo > secondo) return { errore: "Il primo importo è più grande del secondo: li controlli." };
  return { importo: { min: primo ?? 0, max: secondo ?? primo } };
}

/** Si cerca una voce o un dettaglio: dei movimenti con più righe contano solo le righe trovate. */
const soloRighe = (f) => !f.ometti && Boolean(f.voci || pieno(f.dettaglio));

/**
 * Totali dei movimenti trovati: { entrate, uscite, spostati, senzaCassa, parziali }.
 * parziali: quanti movimenti hanno anche altre voci, che non sono contate.
 */
export function totaliRicerca(trovati, f) {
  const t = { entrate: 0, uscite: 0, spostati: 0, senzaCassa: 0, parziali: 0 };
  for (const m of trovati) {
    const a = analizza(m);
    const righe = soloRighe(f) ? righeTrovate(a.voci, f) : a.voci;
    if (righe.length < a.voci.length) t.parziali++;
    if (a.tipo === "spostamento") t.spostati += a.importo;
    else if (a.tipo === "senzaCassa") t.senzaCassa += soloRighe(f) ? righe.reduce((s, r) => s + r.dare + r.avere, 0) : a.importo;
    else if (soloRighe(f)) for (const r of righe) { t.entrate += r.avere; t.uscite += r.dare; }
    else if (a.segno > 0) t.entrate += a.importo;
    else t.uscite += a.importo;
  }
  return t;
}

/** I movimenti trovati per il file CSV: con una voce o un dettaglio cercati restano solo quelle righe, così il totale è quello della ricerca. */
export function perCSV(trovati, f) {
  if (!soloRighe(f)) return trovati;
  return trovati.map((m) => {
    const a = analizza(m);
    return a.tipo === "entrata" || a.tipo === "uscita" ? { ...m, righe: [...a.casse, ...righeTrovate(a.voci, f)] } : m;
  });
}
