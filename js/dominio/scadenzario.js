// Scadenzario delle fatture e collegamento con la contabilità.
//
// Regola fondamentale: in contabilità entra SOLO una rata "pagata" (sullo schermo: «Saldata»). Una rata "da pagare" non genera nulla.
// Dalla 0.15 lo scadenzario è prima di tutto un promemoria: «Da saldare» → un clic → «Saldata», senza registrare nulla
// (segnaSaldata, rata.senzaRegistrazione). Solo se è accesa l'impostazione, dopo si può registrarla in contabilità (registraSaldata).
// Ogni rata pagata ha (al massimo) un movimento collegato, con identificativo fisso "fattura-<id>-<rata>":
// - segnare pagata  → crea il movimento (stessa operazione);
// - tornare "da pagare" → elimina il movimento (stessa operazione);
// - se le due cose non coincidono (es. movimento eliminato da un altro computer) coerenza() lo segnala.

import { scritturaSemplice } from "./scritture.js";
import { nomeModalita } from "./fatture.js";

export const DA_PAGARE = "da pagare";
export const PAGATA = "pagata";
import { CONTO_TEATRO } from "./gestioni.js";
export { CONTO_TEATRO };   // conto della gestione quando non è indicato (dati di prima della 0.16): Gestione teatro

/**
 * Gestioni a parte (funzione facoltativa, spenta all'inizio; vedi dominio/gestioni.js). quota = parte che NON è della parrocchia:
 *   0   della parrocchia     → tutta fra le uscite
 *   100 della gestione       → tutta nel conto della gestione (contoTeatro): non è un'uscita della parrocchia
 *   50  al 50%               → metà (IVA compresa) fra le uscite, l'altra metà nel conto della gestione
 * Le rate pagate fra la 0.8 e la 0.15 (contoTeatro "") restano come erano: la parte della gestione non registrata.
 */
export const gestioneValida = (q) => q === 0 || q === 50 || q === 100;

const dataIt = (d) => (d ? d.split("-").reverse().join("/") : "");
const giorniTra = (da, a) => Math.round((Date.UTC(...a.split("-").map((x, i) => (i === 1 ? x - 1 : +x))) - Date.UTC(...da.split("-").map((x, i) => (i === 1 ? x - 1 : +x)))) / 864e5);

/** Record dello scadenzario da una fattura letta (XML, PDF o scritta a mano). */
export function nuovaFattura(letta, { origine, nomeFile = "" } = {}) {
  const { avvisi, incerti, scansione, ...dati } = letta;
  return {
    ...dati, origine, nomeFile,
    note: (avvisi ?? []).join(" "),
    rate: dati.rate.map((r, i) => ({ n: i + 1, scadenza: r.scadenza || "", importo: r.importo, modalita: r.modalita || "", iban: r.iban || "", stato: DA_PAGARE })),
  };
}

export const idMovimento = (fattura, n) => `fattura-${fattura.id}-${n}`;

export function descrizione(f, rata) {
  const tipo = f.notaCredito ? "Nota di credito" : "Fattura";
  const r = f.rate.length > 1 ? ` – rata ${rata.n} di ${f.rate.length}` : "";
  return `${tipo} ${f.fornitore || "fornitore"} n. ${f.numero || "?"}${f.data ? " del " + dataIt(f.data) : ""}${r}`;
}

/** Parte del teatro e parte della parrocchia di un importo, con la percentuale del teatro (0–100). */
export function dividi(importo, quotaTeatro = 0) {
  const q = Math.min(100, Math.max(0, Number(quotaTeatro) || 0));
  const teatro = Math.round((importo * q) / 100);
  return { teatro, parrocchia: importo - teatro };
}

/**
 * Righe in partita doppia del pagamento di una rata.
 *  fattura:        Dare voce / Avere cassa o banca. Parte del teatro (al 50% o tutta): Dare conto Gestione teatro.
 *  nota di credito (rimborso): l'opposto, così la spesa diminuisce.
 *  contoTeatro "" (solo rate pagate fra la 0.8 e la 0.15): la parte del teatro non si registrava.
 */
export function righePagamento(f, rata, { cassa, voce, quotaTeatro = 0, contoTeatro = CONTO_TEATRO }) {
  const { teatro, parrocchia } = dividi(rata.importo, quotaTeatro);
  if (!teatro) return scritturaSemplice({ tipo: f.notaCredito ? "entrata" : "uscita", importo: rata.importo, voce, cassa });
  if (!contoTeatro) return scritturaSemplice({ tipo: f.notaCredito ? "entrata" : "uscita", importo: parrocchia, voce, cassa });
  const costo = [];
  if (parrocchia) costo.push({ conto: voce, importo: parrocchia });
  costo.push({ conto: contoTeatro, importo: teatro });
  const righe = f.notaCredito
    ? [{ conto: cassa, dare: rata.importo, avere: 0 }, ...costo.map((c) => ({ conto: c.conto, dare: 0, avere: c.importo }))]
    : [...costo.map((c) => ({ conto: c.conto, dare: c.importo, avere: 0 })), { conto: cassa, dare: 0, avere: rata.importo }];
  return righe;
}

/**
 * Segna pagata la rata n. pagamento = {data, modalita, cassa, voce, quotaTeatro, contoTeatro, fuori}
 * fuori = true → nessuna registrazione (solo rate vecchie). La parte del teatro va nel conto Gestione teatro.
 * Restituisce {fattura, movimento} (movimento = null se fuori dalla contabilità).
 */
export function segnaPagata(f, n, pagamento) {
  const rata = f.rate.find((r) => r.n === n);
  if (!rata) throw new Error("Rata inesistente.");
  if (rata.stato === PAGATA) throw new Error("Questa rata è già segnata come pagata.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(pagamento.data ?? "")) throw new Error("Manca la data del pagamento.");
  const quota = Math.min(100, Math.max(0, Number(pagamento.quotaTeatro) || 0));
  const contoTeatro = pagamento.contoTeatro ?? CONTO_TEATRO;
  const fuori = Boolean(pagamento.fuori) || (quota >= 100 && !contoTeatro);
  if (!fuori && !pagamento.cassa) throw new Error("Indichi la cassa o la banca da cui è stata pagata.");
  if (!fuori && dividi(rata.importo, pagamento.quotaTeatro).parrocchia && !pagamento.voce) throw new Error("Scelga la voce di spesa.");
  if (!(rata.importo > 0)) throw new Error("L'importo della rata deve essere maggiore di zero.");

  const movimento = fuori ? null : {
    id: idMovimento(f, n), data: pagamento.data, descr: descrizione(f, rata) + (quota && !contoTeatro ? ` – quota della parrocchia ${100 - quota}%` : ""),
    tipo: f.notaCredito ? "entrata" : "uscita", origine: "fattura", fattura: { id: f.id, rata: n },
    righe: righePagamento(f, rata, pagamento),
  };
  const nuovaRata = { ...rata, stato: PAGATA, pagataIl: pagamento.data, modalitaPagamento: pagamento.modalita || rata.modalita || "",
    cassa: fuori ? "" : pagamento.cassa, voce: pagamento.voce || "", quotaTeatro: quota,
    contoTeatro, fuori, movimentoId: movimento?.id ?? null };
  return { fattura: { ...f, rate: f.rate.map((r) => (r.n === n ? nuovaRata : r)) }, movimento };
}

/**
 * Segna «Saldata» la rata n come semplice promemoria: in contabilità non entra nulla.
 * Se l'impostazione lo permette, più avanti la si può registrare con registraSaldata.
 */
export function segnaSaldata(f, n, { data, modalita = "" } = {}) {
  const rata = f.rate.find((r) => r.n === n);
  if (!rata) throw new Error("Rata inesistente.");
  if (rata.stato === PAGATA) throw new Error("Questa rata è già segnata come saldata.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data ?? "")) throw new Error("Manca la data del pagamento.");
  const nuovaRata = { ...rata, stato: PAGATA, pagataIl: data, modalitaPagamento: modalita || rata.modalita || "", cassa: "", voce: "",
    quotaTeatro: 0, contoTeatro: "", fuori: false, senzaRegistrazione: true, movimentoId: null };
  return { ...f, rate: f.rate.map((r) => (r.n === n ? nuovaRata : r)) };
}

/** Rata saldata ma non (ancora) registrata in contabilità. */
export const daRegistrare = (rata) => rata?.stato === PAGATA && Boolean(rata.senzaRegistrazione);

/** Registra in contabilità una rata già saldata senza registrazione: come segnaPagata (pagamento = {data, cassa, voce, …}). */
export function registraSaldata(f, n, pagamento) {
  const rata = f.rate.find((r) => r.n === n);
  if (!daRegistrare(rata)) throw new Error("Questa rata non è da registrare.");
  return segnaPagata(tornaDaPagare(f, n).fattura, n, pagamento);
}

/** Cambia la data in cui una rata saldata (non registrata) è stata pagata. */
export function cambiaDataSaldata(f, n, data) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data ?? "")) throw new Error("La data non è valida.");
  if (!daRegistrare(f.rate.find((r) => r.n === n))) throw new Error("Questa rata non è saldata senza registrazione.");
  return { ...f, rate: f.rate.map((r) => (r.n === n ? { ...r, pagataIl: data } : r)) };
}

/**
 * Colore del pulsante nello scadenzario:
 *  "saldata" (verde) · "rosso": scaduta da più di una settimana · "arancio": scaduta da 1 a 7 giorni · "blu": non ancora scaduta (o senza data)
 */
export function colore({ rata, giorni }) {
  if (rata.stato === PAGATA) return "saldata";
  if (giorni === null || giorni === undefined || giorni >= 0) return "blu";
  return giorni < -7 ? "rosso" : "arancio";
}

/** La rata torna "da pagare": restituisce {fattura, movimentoDaEliminare} (id o null). */
export function tornaDaPagare(f, n) {
  const rata = f.rate.find((r) => r.n === n);
  if (!rata) throw new Error("Rata inesistente.");
  const { stato, pagataIl, modalitaPagamento, cassa, voce, quotaTeatro, contoTeatro, fuori, senzaRegistrazione, movimentoId, ...resto } = rata;
  return { fattura: { ...f, rate: f.rate.map((r) => (r.n === n ? { ...resto, stato: DA_PAGARE } : r)) }, movimentoDaEliminare: movimentoId || null };
}

/**
 * Elenco delle rate per lo scadenzario: [{fattura, rata, giorni, urgenza}] ordinate per scadenza.
 * urgenza: "pagata" | "scaduta" | "presto" (entro 7 giorni) | "senza-data" | "normale"
 */
export function scadenze(fatture, oggi) {
  const out = [];
  for (const f of fatture) {
    if (f.eliminato) continue;
    for (const rata of f.rate) {
      let urgenza = "normale", giorni = null;
      if (rata.stato === PAGATA) urgenza = "pagata";
      else if (!rata.scadenza) urgenza = "senza-data";
      else {
        giorni = giorniTra(oggi, rata.scadenza);
        urgenza = giorni < 0 ? "scaduta" : giorni <= 7 ? "presto" : "normale";
      }
      out.push({ fattura: f, rata, giorni, urgenza });
    }
  }
  const chiave = (x) => (x.rata.stato === PAGATA ? "2" + (x.rata.pagataIl || "") : x.rata.scadenza ? "1" + x.rata.scadenza : "0");
  return out.sort((a, b) => chiave(a).localeCompare(chiave(b)) || String(a.fattura.fornitore ?? "").localeCompare(String(b.fattura.fornitore ?? "")));
}

export function riepilogo(elenco) {
  const daPagare = elenco.filter((x) => x.rata.stato !== PAGATA);
  const somma = (l) => l.reduce((s, x) => s + (x.fattura.notaCredito ? 0 : x.rata.importo), 0);
  const scadute = daPagare.filter((x) => x.urgenza === "scaduta"), presto = daPagare.filter((x) => x.urgenza === "presto");
  return { daPagare: daPagare.length, totale: somma(daPagare), scadute: scadute.length, totaleScadute: somma(scadute), presto: presto.length, totalePresto: somma(presto),
    senzaData: daPagare.filter((x) => x.urgenza === "senza-data").length };
}

/**
 * Controlla che scadenzario e contabilità coincidano. movimento(id) → movimento valido o undefined.
 * Restituisce [{fattura, rata, problema, testo}].
 */
export function coerenza(fatture, movimento, movimentiConFattura = []) {
  const out = [];
  for (const f of fatture) {
    if (f.eliminato) continue;
    for (const rata of f.rate) {
      const id = idMovimento(f, rata.n);
      if (rata.stato === PAGATA && !rata.fuori && !rata.senzaRegistrazione && !movimento(id)) {
        out.push({ fattura: f, rata, problema: "manca", testo: `${descrizione(f, rata)} risulta pagata, ma la sua registrazione in contabilità non c'è più.` });
      }
      if (rata.stato !== PAGATA && movimento(id)) {
        out.push({ fattura: f, rata, problema: "in-piu", testo: `${descrizione(f, rata)} risulta da pagare, ma in contabilità c'è ancora la sua uscita.` });
      }
    }
  }
  // movimenti che puntano a fatture tolte dallo scadenzario
  const ids = new Set(fatture.filter((f) => !f.eliminato).map((f) => f.id));
  for (const m of movimentiConFattura) if (!ids.has(m.fattura.id)) out.push({ fattura: null, rata: null, movimento: m, problema: "orfano", testo: `Il movimento «${m.descr}» è collegato a una fattura che non è più nello scadenzario.` });
  return out;
}

export const testoModalita = (r) => nomeModalita(r.modalitaPagamento || r.modalita) || "—";
