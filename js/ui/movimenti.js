// Pagina "Movimenti": elenco con ricerca e filtri, correzione, eliminazione, esportazione CSV, caricamento da UNIO o da file salvati.

import { movimentiAnno, saldiProgressivi } from "../dominio/saldi.js";
import { entrateUsciteCSV } from "../dominio/csv.js";
import { casseInOrdine } from "../dominio/piano.js";
import { analizza } from "../dominio/scritture.js";
import { sceltePeriodo, limitiPeriodo, stessoGiorno } from "../dominio/periodi.js";
import { esc, eur, dataIt, norm, oggiISO, rendicontoInviato, scarica, toast, locale, $ } from "./util.js";
import { tabellaMovimenti, dettagliAperti, ordinaMovimenti, COLONNE } from "./elenco.js";
import { tornaDaPagare } from "../dominio/scadenzario.js";
import { salvaCopia } from "./impostazioni.js";
import { vistaCard as cardUNIO, riquadroAperto, azioni as azioniUNIO, cambia as cambiaUNIO } from "./importa.js";
import { vistaCard as cardSalvati, riquadroSalvatiAperto, azioni as azioniSalvati, cambia as cambiaSalvati } from "./movimentiSalvati.js";

/** periodo: vedi dominio/periodi.js; da e a: le date dell'intervallo, dell'anno indicato in anno. */
const filtro = { testo: "", cassa: "", periodo: "", da: "", a: "", anno: null, tipo: "" };
const limiti = (anno) => limitiPeriodo(filtro, anno, oggiISO());
/** Ordine dell'elenco, scelto cliccando sui titoli delle colonne (ricordato su questo computer). */
let ordine = locale.leggi("movimenti-ordine", { campo: "data", verso: "giu" });
let azzera = null;   // pannello "Azzera i movimenti dell'anno" aperto: { anno, capito }

function filtrati({ arch, anno }) {
  const q = norm(filtro.testo).trim();
  const { da, a, errore } = limiti(anno);
  if (errore) return [];
  return movimentiAnno(arch.movimenti(), anno).filter((m) => {
    if (q && !norm(`${m.descr} ${m.sigla ?? ""} ${m.causale ?? ""} ${m.righe.map((r) => arch.nomeConto(r.conto) + " " + r.conto + " " + (r.nota ?? "")).join(" ")}`).includes(q)) return false;
    if (filtro.cassa && !m.righe.some((r) => r.conto === filtro.cassa)) return false;
    if (m.data < da || m.data > a) return false;
    if (filtro.tipo && analizza(m).tipo !== filtro.tipo) return false;
    return true;
  });
}

function elenco(ctx) {
  const { errore } = limiti(ctx.anno);
  if (errore) return `<div class="avviso">${esc(errore)}</div>`;
  const lista = ordinaMovimenti(filtrati(ctx), ctx.arch, ordine);
  const nomeOrdine = COLONNE.find(([c]) => c === ordine.campo)?.[1] ?? "Data";
  const diverso = ordine.campo !== "data" || ordine.verso !== "giu";
  // scelta una sola cassa o banca: saldo dopo ogni movimento, calcolato su tutto l'anno (anche se si cerca o si sceglie un periodo)
  const progressivo = filtro.cassa ? saldiProgressivi(movimentiAnno(ctx.arch.movimenti(), ctx.anno), filtro.cassa) : null;
  const finale = progressivo?.size ? [...progressivo.values()].at(-1) : null;
  return `${diverso ? `<p class="hint">In ordine di <b>${esc(nomeOrdine.toLowerCase())}</b> (${ordine.verso === "su" ? "▲" : "▼"}).
      <a href="#" data-azione="ordina" data-campo="data" data-verso="giu">Torna all'ordine di data</a></p>` : ""}
    ${tabellaMovimenti(lista, ctx.arch, { dettagli: true, progressivo, totali: true, ordine })}
    ${progressivo ? `<p class="hint">«Saldo dopo»: quanto c'era in ${esc(ctx.arch.nomeConto(filtro.cassa))} dopo ogni movimento, partendo dal saldo di inizio anno.
      Saldo dopo l'ultimo movimento del ${ctx.anno}: <b>${eur(finale ?? 0)}</b>. Serve per confrontarlo con i contanti contati o con l'estratto conto della banca.</p>` : ""}`;
}

/** Cambiato l'anno in alto: l'intervallo di date passa agli stessi giorni del nuovo anno; il mese corrente vale solo per l'anno in corso. */
function adattaPeriodo(anno) {
  if (filtro.anno !== anno) {
    filtro.da = stessoGiorno(filtro.da, anno);
    filtro.a = stessoGiorno(filtro.a, anno);
    filtro.anno = anno;
  }
  if (!sceltePeriodo(anno, oggiISO()).some(([k]) => k === filtro.periodo)) filtro.periodo = "";
}

export function vista(ctx) {
  adattaPeriodo(ctx.anno);
  // anche le casse e banche non più in uso, se hanno movimenti nell'anno: altrimenti quei movimenti non si potrebbero filtrare
  const usate = new Set(movimentiAnno(ctx.arch.movimenti(), ctx.anno).flatMap((m) => m.righe.map((r) => r.conto)));
  const casse = casseInOrdine([...ctx.arch.conti.values()].filter((c) => c.attivo !== false || usate.has(c.codice)))
    .map((c) => ({ ...c, nome: c.attivo === false ? `${c.nome} (${c.codice}, non in uso)` : c.nome }));
  // la cassa scelta prima non è più nell'elenco (es. banca non in uso, cambiando anno): si torna a «Tutte»
  if (filtro.cassa && !casse.some((c) => c.codice === filtro.cassa)) filtro.cassa = "";
  const opz = (valori, scelto) => valori.map(([v, n]) => `<option value="${v}" ${v === scelto ? "selected" : ""}>${esc(n)}</option>`).join("");
  return `
  <div class="riga"><h2 class="spazio">Movimenti ${ctx.anno}</h2>
    <button class="btn sec piccolo" data-azione="apriUNIO">Carica da UNIO…</button>
    <button class="btn sec piccolo" data-azione="apriSalvati" title="Da una copia di sicurezza di Divisio o da un file scaricato con «Scarica in CSV»">Carica movimenti salvati…</button>
    <button class="btn sec piccolo" data-azione="csv" title="Scarica solo i movimenti mostrati qui sotto (con la ricerca e i filtri scelti)">Scarica in CSV (Excel)</button></div>
  <p class="lead">Tutto quello che è stato registrato. Apra "Dettagli" per vedere la partita doppia, correggere, eliminare o registrare di nuovo lo stesso movimento.
    Per ordinare l'elenco clicchi sul titolo di una colonna (Data, Descrizione, Voce, Cassa / banca, Importo); un secondo clic inverte l'ordine.
    Scegliendo una sola cassa o banca compare anche il saldo dopo ogni movimento. «Scarica in CSV» scarica solo i movimenti mostrati, come entrate e uscite;
    «Carica da UNIO» porta in Divisio i movimenti già inseriti in UNIO; «Carica movimenti salvati» li riprende da una copia di sicurezza o da un CSV scaricato prima.</p>
  ${riquadroAperto() ? cardUNIO(ctx) : ""}
  ${riquadroSalvatiAperto() ? cardSalvati(ctx) : ""}
  ${rendicontoInviato(ctx.arch, ctx.anno) ? `<div class="nota">Il Rendiconto ${ctx.anno} risulta già inviato da UNIO il ${dataIt(rendicontoInviato(ctx.arch, ctx.anno))}:
    le correzioni ai movimenti del ${ctx.anno} vanno fatte anche in UNIO.</div>` : ""}
  <div class="card"><div class="griglia g4">
    <div><label class="campo" for="m-cerca">Cerca</label><input id="m-cerca" type="search" value="${esc(filtro.testo)}" placeholder="es. funerale" data-input="testo"></div>
    <div><label class="campo" for="m-cassa">Cassa / banca</label><select id="m-cassa" data-cambia="cassa">${opz([["", "Tutte"], ...casse.map((c) => [c.codice, c.nome])], filtro.cassa)}</select></div>
    <div><label class="campo" for="m-periodo">Periodo</label><select id="m-periodo" data-cambia="periodo">${opz(sceltePeriodo(ctx.anno, oggiISO()), filtro.periodo)}</select></div>
    <div><label class="campo" for="m-tipo">Tipo</label><select id="m-tipo" data-cambia="tipo">${opz([["", "Tutti"], ["entrata", "Entrate"], ["uscita", "Uscite"], ["spostamento", "Spostamenti"], ["senzaCassa", "Senza cassa"], ["apertura", "Saldi di apertura"]], filtro.tipo)}</select></div>
  </div>
  ${filtro.periodo === "date" ? `<div class="griglia g4">
    <div><label class="campo" for="m-dal">Dal</label><input id="m-dal" type="date" value="${filtro.da}" min="${ctx.anno}-01-01" max="${ctx.anno}-12-31" data-cambia="dal"></div>
    <div><label class="campo" for="m-al">Al (compreso)</label><input id="m-al" type="date" value="${filtro.a}" min="${ctx.anno}-01-01" max="${ctx.anno}-12-31" data-cambia="al"></div>
  </div>` : ""}</div>
  <div class="card" id="elenco">${elenco(ctx)}</div>
  ${vistaAzzera(ctx)}`;
}

/** Cosa cancella "Azzera": tutti i movimenti dell'anno (anche i saldi di apertura) e le fatture che tornano da pagare. */
function daAzzerare(ctx) {
  const movimenti = movimentiAnno(ctx.arch.movimenti(), ctx.anno);
  const fatture = new Map();
  for (const m of movimenti) {
    if (!m.fattura) continue;
    const f = fatture.get(m.fattura.id) ?? ctx.arch.fattura(m.fattura.id);
    if (f?.rate.some((r) => r.n === m.fattura.rata)) fatture.set(f.id, tornaDaPagare(f, m.fattura.rata).fattura);
  }
  return { movimenti, fatture: [...fatture.values()], daUNIO: movimenti.filter((m) => m.origine === "UNIO").length };
}

function vistaAzzera(ctx) {
  const anno = ctx.anno;
  if (!azzera || azzera.anno !== anno) {
    return `<div class="card solo-schermo"><details data-chiave="azzera"><summary>Azzera i movimenti del ${anno}</summary>
      <p>Cancella da Divisio <b>tutti i movimenti del ${anno}</b>, compresi i saldi di apertura, per ricominciare l'anno da capo
        (per esempio prima di caricare di nuovo i movimenti da UNIO). Gli altri anni, le fatture, i conti e le impostazioni restano. In UNIO non cambia nulla.</p>
      <button class="btn pericolo" data-azione="apriAzzera">Azzera i movimenti del ${anno}…</button></details></div>`;
  }
  const { movimenti, fatture, daUNIO } = daAzzerare(ctx);
  if (!movimenti.length) return `<div class="card solo-schermo"><h3>Azzera i movimenti del ${anno}</h3><p class="hint">Nel ${anno} non ci sono movimenti.</p>
    <button class="btn sec" data-azione="chiudiAzzera">Chiudi</button></div>`;
  return `<div class="card evidenza solo-schermo" id="azzera"><h3>Azzera i movimenti del ${anno}</h3>
    <div class="avviso">Verranno cancellati <b>${movimenti.length === 1 ? "1 movimento" : `${movimenti.length} movimenti`}</b> del ${anno}${daUNIO ? ` (di cui ${daUNIO} caricati da UNIO)` : ""},
      compresi i saldi di apertura. Se Divisio è condiviso, spariranno anche dagli altri computer.</div>
    ${fatture.length ? `<div class="nota">${fatture.length === 1 ? "1 fattura pagata nel" : `${fatture.length} fatture pagate nel`} ${anno} ${fatture.length === 1 ? "tornerà" : "torneranno"} «da saldare» nello scadenzario,
      perché la loro uscita viene cancellata.</div>` : ""}
    <p>Prima di azzerare, Divisio scarica una <b>copia di sicurezza</b> (cartella Download): con quella, da Impostazioni, si può tornare indietro.</p>
    <label class="spunta-riga"><input type="checkbox" class="spunta-grande" data-cambia="azzeraCapito" ${azzera.capito ? "checked" : ""}>
      Ho capito: i movimenti del ${anno} verranno cancellati da Divisio</label>
    <div class="riga-bottoni"><button class="btn pericolo" data-azione="confermaAzzera" ${azzera.capito ? "" : "disabled"}>Azzera i movimenti del ${anno}</button>
      <button class="btn sec" data-azione="chiudiAzzera">Annulla</button></div>
  </div>`;
}

/** Elimina un movimento dopo aver chiesto conferma (anche dalla pagina Ricerche). Restituisce true se è stato eliminato. */
export async function eliminaConConferma(ctx, id) {
  const m = ctx.arch.movimento(id);
  if (!m) return false;
  const f = m.fattura ? ctx.arch.fattura(m.fattura.id) : undefined;
  const inviato = rendicontoInviato(ctx.arch, Number(m.data.slice(0, 4)));
  const ancheUNIO = inviato ? `\n\nAttenzione: il Rendiconto ${m.data.slice(0, 4)} risulta già inviato da UNIO il ${dataIt(inviato)}; l'eliminazione va fatta anche in UNIO.` : "";
  if (f) {
    // movimento nato da una fattura pagata: la fattura torna "da pagare", nella stessa operazione
    if (!confirm(`Eliminare il movimento «${m.descr}» del ${dataIt(m.data)}?\n\nViene da una fattura segnata come pagata: la fattura tornerà «Da saldare» nello scadenzario.${ancheUNIO}`)) return false;
    await ctx.arch.salvaInsieme({ fatture: [tornaDaPagare(f, m.fattura.rata).fattura], movimentiDaEliminare: [m.id], etichetta: `Eliminazione del movimento «${m.descr}»` });
    toast("Movimento eliminato; la fattura è di nuovo da saldare");
  } else {
    if (!confirm(`Eliminare il movimento «${m.descr}» del ${dataIt(m.data)}?${ancheUNIO}`)) return false;
    await ctx.arch.eliminaMovimento(m.id);
    toast("Movimento eliminato");
  }
  return true;
}

const ridisegnaElenco = (ctx) => { $("#elenco").innerHTML = elenco(ctx); };

function cambiaData(quale, el, ctx) {
  filtro[quale] = el.value;
  el.defaultValue = el.value;   // se poi si scrive una data incompleta, si torna a questa (vedi app.js)
  ridisegnaElenco(ctx);
}

export const input = { testo(el, ev, ctx) { filtro.testo = el.value; ridisegnaElenco(ctx); } };
export const cambia = {
  ...cambiaUNIO,
  ...cambiaSalvati,
  cassa(el, ev, ctx) { filtro.cassa = el.value; ridisegnaElenco(ctx); },
  periodo(el, ev, ctx) {
    // aprendo l'intervallo la prima volta, le date partono dal periodo che si stava guardando
    if (el.value === "date" && !filtro.da && !filtro.a) { const { da, a } = limiti(ctx.anno); filtro.da = da; filtro.a = a; }
    filtro.periodo = el.value;
    ctx.aggiorna();   // compaiono o spariscono i campi «Dal» e «Al»
    $("#m-periodo").focus({ preventScroll: true });
  },
  dal(el, ev, ctx) { cambiaData("da", el, ctx); },
  al(el, ev, ctx) { cambiaData("a", el, ctx); },
  tipo(el, ev, ctx) { filtro.tipo = el.value; ridisegnaElenco(ctx); },
  azzeraCapito(el, ev, ctx) { azzera.capito = el.checked; ctx.aggiorna(); },
};

export const azioni = {
  ...azioniUNIO,
  ...azioniSalvati,
  ordina(el, ev, ctx) {
    ordine = { campo: el.dataset.campo, verso: el.dataset.verso === "su" ? "su" : "giu" };
    locale.scrivi("movimenti-ordine", ordine);
    ridisegnaElenco(ctx);
    document.querySelector(`#elenco [data-azione="ordina"][data-campo="${CSS.escape(ordine.campo)}"]`)?.focus();
  },
  apriAzzera(el, ev, ctx) { azzera = { anno: ctx.anno, capito: false }; ctx.aggiorna(); },
  chiudiAzzera(el, ev, ctx) { azzera = null; ctx.aggiorna(); },
  async confermaAzzera(el, ev, ctx) {
    if (!azzera?.capito || azzera.anno !== ctx.anno) return;
    const { movimenti, fatture } = daAzzerare(ctx);
    el.disabled = true;
    salvaCopia(ctx, `prima-di-azzerare-${ctx.anno}`);
    await ctx.arch.salvaInsieme({ fatture, movimentiDaEliminare: movimenti.map((m) => m.id), etichetta: `Azzeramento dei movimenti del ${ctx.anno}` });
    azzera = null;
    toast(`Movimenti del ${ctx.anno} azzerati (${movimenti.length}) ✓ Copia di sicurezza nella cartella Download`);
    ctx.aggiorna();
  },
  dettagli(el, ev, ctx) {
    // apre o chiude i Dettagli del movimento, in una riga larga quanto tutta la tabella
    const id = el.dataset.id;
    if (dettagliAperti.has(id)) dettagliAperti.delete(id); else dettagliAperti.add(id);
    ridisegnaElenco(ctx);
    document.querySelector(`[data-azione="dettagli"][data-id="${CSS.escape(id)}"]`)?.focus();
  },
  modifica: (el, ev, ctx) => ctx.vai("registra", { modifica: el.dataset.id }),
  copia: (el, ev, ctx) => ctx.vai("registra", { copia: el.dataset.id }),
  async elimina(el, ev, ctx) { if (await eliminaConConferma(ctx, el.dataset.id)) ridisegnaElenco(ctx); },
  csv(el, ev, ctx) {
    // solo i movimenti mostrati (ricerca e filtri), come entrate e uscite (non in partita doppia)
    const lista = filtrati(ctx);
    if (!lista.length) { toast("Nessun movimento da scaricare: cambi la ricerca o i filtri."); return; }
    const testo = entrateUsciteCSV(lista, (c) => ctx.arch.nomeConto(c));
    const filtrato = filtro.testo.trim() || filtro.cassa || filtro.periodo || filtro.tipo;
    scarica(`Divisio_movimenti_${ctx.anno}${filtrato ? "_ricerca" : ""}.csv`, "﻿" + testo, "text/csv;charset=utf-8");
    toast(lista.length === 1 ? "Scaricato 1 movimento" : `Scaricati ${lista.length} movimenti${filtrato ? " (quelli della ricerca)" : ""}`);   // ﻿: Excel riconosce le lettere accentate
  },
};
