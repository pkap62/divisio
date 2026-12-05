// Gestioni a parte (facoltative, spente per tutti all'inizio): il teatro, i campi scuola, un cinema…
//
// Regola (indicazione dell'Economato di Firenze per il teatro, dicembre 2026):
// - costi e ricavi della gestione NON sono entrate e uscite della parrocchia: durante l'anno si registrano
//   nel conto della gestione (un sottoconto del passivo, per esempio P02-05-04 «Gestione teatro»);
// - a fine anno solo la DIFFERENZA ricavi − costi entra nel Rendiconto della parrocchia:
//   se è un utile fra le entrate, nella voce scelta per quella gestione (`voce`, per il teatro a Firenze E01-05-02);
//   se è una perdita fra le uscite, nella voce scelta per le perdite (`perdita`, per il teatro a Firenze U08-02-11).
//   Le due voci le crea ogni parrocchia, dove dice l'Economato (in Impostazioni, «Crea una voce nuova»).
//
// Impostazioni: "teatro" = {attivo, parole} (interruttore generale, nome storico) e
// "gestioni" = [{conto, nome, voce, perdita, parole, causali}] (l'elenco). causali = {entrata: {codice, descr}, uscita: {…}}:
// le causali che la parrocchia ha creato in UNIO per quella gestione (facoltative; vedi causali.js). Ogni scelta «di chi è» di una fattura o di un movimento
// della banca è {quota, conto}: quota 0 della parrocchia, 100 tutta della gestione, 50 metà e metà.

import { totaliRighe } from "./scritture.js";

export const CONTO_TEATRO = "P02-05-04";   // Debiti diversi – Gestione teatro: aggiunto in UNIO da una parrocchia, non è nel piano di partenza
export const GRUPPO_GESTIONI = "P02-05";   // Debiti diversi: qui Divisio propone i conti delle gestioni nuove

const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Elenco delle gestioni. impGestioni: impostazione "gestioni" (può mancare: fino alla 0.15 c'era solo il teatro).
 * impTeatro: impostazione "teatro" {attivo, parole}. conti: Map codice → sottoconto.
 * Chi aveva già acceso la funzione del teatro ritrova il teatro come prima gestione, con le sue parole e,
 * se esiste, la voce di entrata che ha «teatr» nel nome.
 */
export function elencoGestioni(impGestioni, impTeatro = {}, conti = new Map()) {
  // Un conto (o una voce) eliminato dal piano dei conti non vale più: la gestione sparisce dall'elenco, la voce torna da scegliere.
  // (conti: quelli visibili, senza gli eliminati; se l'elenco è vuoto non si controlla nulla)
  const tolto = (codice) => Boolean(codice) && conti.size > 0 && (!conti.has(codice) || Boolean(conti.get(codice).eliminato));
  if (Array.isArray(impGestioni)) {
    return impGestioni.filter((g) => g && g.conto && !tolto(g.conto)).map(pulita)
      .map((g) => ({ ...g, voce: tolto(g.voce) ? "" : g.voce, perdita: tolto(g.perdita) ? "" : g.perdita }));
  }
  if (!impTeatro.attivo) return [];
  const voce = [...conti.values()].find((c) => c.codice.startsWith("E") && !c.eliminato && /teatr/i.test(c.nome))?.codice ?? "";
  return [pulita({ conto: CONTO_TEATRO, nome: "Teatro", voce, parole: impTeatro.parole ?? [] })];
}
const pulita = (g) => ({ conto: g.conto, nome: String(g.nome || g.conto).trim(), voce: g.voce || "", perdita: g.perdita || "", parole: Array.isArray(g.parole) ? g.parole : [],
  causali: causaliPulite(g) });
const causalePulita = (c) => ({ codice: String(c?.codice ?? "").trim().toUpperCase(), descr: String(c?.descr ?? "").trim() });
/** Fino alla 0.16 Divisio dava a tutti le causali ETE e UTE per il conto P02-05-04: chi le aveva le ritrova finché non le cambia. */
function causaliPulite(g) {
  if (!g.causali && g.conto === CONTO_TEATRO) return { entrata: { codice: "ETE", descr: "Entrate Teatro" }, uscita: { codice: "UTE", descr: "Uscite Teatro" } };
  return { entrata: causalePulita(g.causali?.entrata), uscita: causalePulita(g.causali?.uscita) };
}

/** Nome da mostrare: «Teatro» → «gestione Teatro». */
export const nomeGestione = (g) => `gestione ${g.nome}`;

/**
 * Le scelte «di chi è» per un elenco di gestioni: prima la parrocchia, poi per ogni gestione «tutta» e «al 50%».
 * Ogni scelta: {quota, conto, nome, spiega}. chiave(scelta) = "quota|conto".
 */
export function scelteGestione(gestioni) {
  const s = [{ quota: 0, conto: "", nome: "Della parrocchia", spiega: "entra tutta fra le uscite della parrocchia" }];
  for (const g of gestioni) {
    s.push({ quota: 100, conto: g.conto, nome: `Della ${nomeGestione(g)}`, spiega: `va a parte, nel conto della ${nomeGestione(g)}: non è un'uscita della parrocchia` });
    s.push({ quota: 50, conto: g.conto, nome: `Al 50% con la ${nomeGestione(g)}`, spiega: `metà (IVA compresa) è uscita della parrocchia, l'altra metà va nel conto della ${nomeGestione(g)}` });
  }
  return s;
}
export const chiaveScelta = (quota, conto) => (quota ? `${quota}|${conto}` : "0|");
export function leggiChiave(k) {
  const [q, conto = ""] = String(k ?? "").split("|");
  const quota = Number(q) || 0;
  return { quota, conto: quota ? conto : "" };
}

/** Conto della gestione di una fattura o proposta: quello salvato, altrimenti la prima gestione (dati di prima della 0.16). */
export const contoDi = (x, gestioni) => (x?.quotaTeatro ? x.gestione || gestioni[0]?.conto || CONTO_TEATRO : "");

/** Nome della scelta (per i messaggi): «della parrocchia», «della gestione Teatro», «al 50% con la gestione Teatro». */
export function nomeScelta(quota, conto, gestioni) {
  if (!quota) return "della parrocchia";
  const g = gestioni.find((x) => x.conto === conto) ?? { nome: conto };
  return quota >= 100 ? `della ${nomeGestione(g)}` : `al ${quota}% con la ${nomeGestione(g)}`;
}

/** Gestione proposta dalle parole scritte nelle Impostazioni: {gestione, parola} oppure null. */
export function gestioneDalleParole(testo, gestioni) {
  const t = norm(testo);
  for (const g of gestioni) {
    const parola = g.parole.map((p) => String(p).trim()).filter(Boolean).find((p) => t.includes(norm(p)));
    if (parola) return { gestione: g, parola };
  }
  return null;
}

/** Primo codice libero per il conto di una gestione nuova (P02-05-05, P02-05-06…). */
export function nuovoCodice(conti) {
  for (let n = 1; n < 100; n++) {
    const codice = `${GRUPPO_GESTIONI}-${String(n).padStart(2, "0")}`;
    const c = conti.get(codice);
    if (!c || c.eliminato) return codice;
  }
  throw new Error("Non ci sono più numeri liberi in Debiti diversi.");
}

/* ---------- l'anno di una gestione ---------- */

export const idChiusura = (conto, anno) => `chiusura-${conto}-${anno}`;

/**
 * Situazione di una gestione nell'anno, dai movimenti registrati nel suo conto (senza la chiusura):
 * {incassi, spese, differenza, chiusura}. incassi = soldi entrati per la gestione (Avere del conto),
 * spese = soldi usciti (Dare del conto). chiusura = il movimento di fine anno, se c'è.
 */
export function situazioneGestione(movimenti, anno, conto) {
  const id = idChiusura(conto, anno);
  let incassi = 0, spese = 0, chiusura = null;
  for (const m of movimenti) {
    if (m.eliminato || m.data.slice(0, 4) !== String(anno)) continue;
    if (m.id === id) { chiusura = m; continue; }
    if (m.tipo === "apertura") continue;
    for (const r of m.righe) if (r.conto === conto) { incassi += r.avere; spese += r.dare; }
  }
  return { incassi, spese, differenza: incassi - spese, chiusura };
}

/**
 * Movimento di fine anno: la differenza ricavi − costi esce dal conto della gestione ed entra nel Rendiconto.
 *  Utile:   Dare conto della gestione / Avere voce di entrata (gestione.voce).
 *  Perdita: Dare voce di uscita (gestione.perdita) / Avere conto della gestione.
 * ricavi e costi sono quelli definitivi (per il teatro quelli dati dalla commercialista), in centesimi.
 */
export function movimentoChiusura({ gestione, anno, ricavi, costi, data }) {
  if (![ricavi, costi].every((x) => Number.isInteger(x) && x >= 0)) throw new Error("Scriva i ricavi e i costi (anche zero).");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data ?? "") || data.slice(0, 4) !== String(anno)) throw new Error(`La data deve essere nell'anno ${anno}.`);
  const differenza = ricavi - costi;
  if (differenza === 0) throw new Error("Ricavi e costi sono uguali: non c'è nessuna differenza da registrare.");
  const nome = nomeGestione(gestione ?? { nome: "" });
  if (differenza > 0 && !gestione?.voce) throw new Error(`È un utile: scelga prima, nelle Impostazioni, la voce di entrata dove va la differenza della ${nome}.`);
  if (differenza < 0 && !gestione?.perdita) throw new Error(`È una perdita: scelga prima, nelle Impostazioni, la voce di uscita dove va la perdita della ${nome}.`);
  const righe = differenza > 0
    ? [{ conto: gestione.conto, dare: differenza, avere: 0 }, { conto: gestione.voce, dare: 0, avere: differenza }]
    : [{ conto: gestione.perdita, dare: -differenza, avere: 0 }, { conto: gestione.conto, dare: 0, avere: -differenza }];
  return {
    id: idChiusura(gestione.conto, anno), data, tipo: "pd", origine: "chiusura-gestione",
    descr: `${gestione.nome}: ${differenza > 0 ? "utile" : "perdita"} (differenza fra ricavi e costi) del ${anno}`,
    chiusura: { conto: gestione.conto, anno, ricavi, costi },
    righe,
  };
}

/** Quanto resta nel conto della gestione dopo la chiusura (Avere − Dare): ricavi e costi non ancora incassati o pagati. */
export function restoDopoChiusura(situazione) {
  const conto = situazione.chiusura?.chiusura?.conto;
  const righe = situazione.chiusura ? situazione.chiusura.righe.filter((r) => !conto || r.conto === conto) : [];
  const t = totaliRighe(righe);
  return situazione.differenza + t.avere - t.dare;
}

/** La chiusura registrata è un utile (true) o una perdita (false)? */
export const chiusuraInUtile = (m) => ((m?.chiusura?.ricavi ?? 0) - (m?.chiusura?.costi ?? 0)) >= 0;
