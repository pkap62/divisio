// L'anno di lavoro (scelto in alto) e il periodo scelto nella pagina "Movimenti":
// tutto l'anno, il mese corrente, un trimestre o un intervallo di date.

import { TRIMESTRI } from "./ponte.js";

const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const due = (n) => String(n).padStart(2, "0");
const giorniDelMese = (anno, mese) => new Date(anno, mese, 0).getDate();

/** Voci dell'elenco "Periodo". Il mese corrente c'è solo se l'anno scelto è quello in corso. */
export function sceltePeriodo(anno, oggi) {
  const inCorso = Number(oggi.slice(0, 4)) === anno;
  return [["", "Tutto l'anno"],
    ...(inCorso ? [["mese", `Mese corrente (${MESI[Number(oggi.slice(5, 7)) - 1]})`]] : []),
    ...Object.entries(TRIMESTRI).map(([k, t]) => [k, t[2]]),
    ["date", "Intervallo di date…"]];
}

/**
 * Primo e ultimo giorno (compresi) del periodo scelto, dentro l'anno: {da, a}.
 * scelta = {periodo: "" | "mese" | "T1"…"T4" | "date", da, a}: da e a valgono solo per "date"; una data vuota vuol dire inizio o fine dell'anno.
 * Se le date non vanno bene: {errore} con la spiegazione da mostrare.
 */
export function limitiPeriodo({ periodo, da, a }, anno, oggi) {
  if (TRIMESTRI[periodo]) return { da: `${anno}-${TRIMESTRI[periodo][0]}`, a: `${anno}-${TRIMESTRI[periodo][1]}` };
  if (periodo === "mese") {
    const mese = Number(oggi.slice(5, 7));
    return { da: `${anno}-${due(mese)}-01`, a: `${anno}-${due(mese)}-${due(giorniDelMese(anno, mese))}` };
  }
  const tutto = { da: `${anno}-01-01`, a: `${anno}-12-31` };
  if (periodo !== "date") return tutto;
  if ([da, a].some((d) => d && Number(d.slice(0, 4)) !== anno)) {
    return { errore: `Le date devono essere del ${anno}. Per vedere i movimenti di un altro anno, lo scelga in alto nella pagina.` };
  }
  const scelto = { da: da || tutto.da, a: a || tutto.a };
  return scelto.da > scelto.a ? { errore: "La data «Dal» viene dopo la data «Al»: le controlli." } : scelto;
}

/** Lo stesso giorno in un altro anno (il 29 febbraio diventa 28 se l'anno non è bisestile). */
export function stessoGiorno(data, anno) {
  if (!data) return "";
  const [, mese, giorno] = data.split("-").map(Number);
  return `${anno}-${due(mese)}-${due(Math.min(giorno, giorniDelMese(anno, mese)))}`;
}

/**
 * Anni da proporre in alto, dal più recente: quello in corso, i due prima (per ricostruire anche un anno non ancora inserito), quello scelto e quelli con movimenti.
 * Da dicembre c'è anche l'anno dopo, per preparare i saldi di apertura e le prime registrazioni.
 */
export function anniDaProporre(oggi, scelto, conMovimenti = []) {
  const corrente = Number(oggi.slice(0, 4));
  const anni = new Set([corrente, corrente - 1, corrente - 2, scelto, ...conMovimenti]);
  if (oggi.slice(5, 7) === "12") anni.add(corrente + 1);
  return [...anni].sort((a, b) => b - a);
}

/**
 * Anno con cui si apre Divisio: quello scelto l'ultima volta. Ma la prima volta che si apre in un anno nuovo si passa all'anno nuovo,
 * altrimenti a gennaio si continuerebbe a registrare nell'anno prima senza accorgersene.
 * visto: anno in corso all'ultima apertura (null se non si sa).
 */
export const annoAllAvvio = (scelto, visto, corrente) => (scelto === null || (visto !== corrente && scelto < corrente) ? corrente : scelto);
