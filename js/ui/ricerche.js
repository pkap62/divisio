// Pagina "Ricerche": trova i movimenti di tutti gli anni con gli stessi campi della pagina Registra.
// Con «Ometti» (come in FileMaker) si trova tutto tranne quello che si è scritto. Il calcolo è in dominio/ricerca.js.

import { cercaMovimenti, haContenuto, haCriteri, importoCercato, totaliRicerca, perCSV } from "../dominio/ricerca.js";
import { sigleUsate, stessaSigla } from "../dominio/sigle.js";
import { causaliPer, causaleDa, etichettaCausale } from "../dominio/causali.js";
import { VOCI, voceDi, isCassaBanca, casseInOrdine, contiUsati } from "../dominio/piano.js";
import { parseEuro } from "../dominio/importi.js";
import { entrateUsciteCSV } from "../dominio/csv.js";
import { esc, eur, dataIt, norm, opzioniConti, scarica, toast, $ } from "./util.js";
import { tabellaMovimenti, dettagliAperti, ordinaMovimenti } from "./elenco.js";
import { eliminaConConferma } from "./movimenti.js";
import { conCausale } from "./registra.js";

const TIPI = [["", "Tutti", "sposta"], ["entrata", "+ Entrate", "entrata"], ["uscita", "− Uscite", "uscita"], ["spostamento", "⇄ Sposta soldi", "sposta"]];
/** periodo: "" = tutti gli anni, "2026" = un anno, "date" = dal… al…; sigla: etichetta scelta; cercaVoce: testo scritto; voce: codice scelto nell'elenco. */
const vuota = () => ({ tipo: "", periodo: "", da: "", a: "", ometti: false, causale: "", sigla: "", cercaVoce: "", voce: "", descr: "", dettaglio: "",
  importo: "", importoA: "", cassa: "", daCassa: "", versoCassa: "" });
let R = vuota();
let ordine = { campo: "data", verso: "giu" };
let annoPrima = null;   // anno in alto prima di correggere un movimento di un altro anno

/** Tornati da «Modifica»: in alto si rimette l'anno che c'era. */
export function prepara(ctx, opz = {}) {
  if (opz.tornato && annoPrima !== null) ctx.scegliAnno(annoPrima);
  annoPrima = null;
}

const sposta = () => R.tipo === "spostamento";

/** Voci fra cui cercare: quelle in uso e quelle non più in uso che hanno dei movimenti. */
function contiCercabili(ctx) {
  const usati = contiUsati(ctx.arch.movimenti());
  return [...ctx.arch.conti.values()].filter((c) => !isCassaBanca(c.codice) && (c.attivo !== false || usati.has(c.codice)));
}
const contieneVoce = (c, testo) => norm(`${c.nome} ${c.codice} ${VOCI.find((x) => x.codice === voceDi(c.codice))?.nome}`).includes(norm(testo).trim());

/** I criteri per dominio/ricerca.js, oppure { errore }. I campi che non si vedono (es. la voce con «Sposta soldi») non contano. */
function criteri(ctx) {
  const numero = (s) => (s.trim() ? parseEuro(s) : null);
  const { importo, errore } = importoCercato(numero(R.importo), numero(R.importoA));
  if (errore) return { errore };
  const date = R.periodo === "date" ? { da: R.da, a: R.a } : R.periodo ? { da: `${R.periodo}-01-01`, a: `${R.periodo}-12-31` } : { da: "", a: "" };
  if (date.da && date.a && date.da > date.a) return { errore: "La data «Dal» viene dopo la data «Al»: le controlli." };
  // scelta una voce vale quella; altrimenti tutte le voci che contengono il testo scritto (es. «utenze»)
  const voci = R.voce ? [R.voce] : R.cercaVoce.trim() ? contiCercabili(ctx).filter((c) => contieneVoce(c, R.cercaVoce)).map((c) => c.codice) : null;
  return { ...date, tipo: R.tipo, ometti: R.ometti, causale: conCausale(ctx.arch) ? R.causale : "", sigla: R.sigla, descr: R.descr, importo,
    ...(sposta() ? { voci: null, dettaglio: "", cassa: "", daCassa: R.daCassa, versoCassa: R.versoCassa }
      : { voci, dettaglio: R.dettaglio, cassa: R.cassa, daCassa: "", versoCassa: "" }) };
}

const trovati = (ctx, f) => ordinaMovimenti(cercaMovimenti(ctx.arch.movimenti(), f), ctx.arch, ordine);

/* ---------- viste ---------- */
/** Che cosa si sta cercando, detto a parole: serve soprattutto con «Ometti». */
function aParole(ctx, f) {
  const nome = (k) => `«${esc(ctx.arch.nomeConto(k))}»`;
  const dove = { "": "Movimenti", entrata: "Entrate", uscita: "Uscite", spostamento: "Spostamenti di soldi" }[f.tipo]
    + (R.periodo === "date" ? `${f.da ? ` dal ${dataIt(f.da)}` : ""}${f.a ? ` al ${dataIt(f.a)}` : ""}` || " di tutti gli anni" : R.periodo ? ` del ${R.periodo}` : " di tutti gli anni");
  const cosa = [
    f.causale && `causale «${esc(etichettaCausale(f.causale))}»`,
    f.sigla && `sigla «${esc(f.sigla)}»`,
    f.voci && (R.voce ? `voce ${nome(R.voce)}` : `voci che contengono «${esc(R.cercaVoce.trim())}»`),
    f.descr.trim() && `descrizione con «${esc(f.descr.trim())}»`,
    f.dettaglio.trim() && `dettaglio con «${esc(f.dettaglio.trim())}»`,
    f.importo && (f.importo.min === f.importo.max ? `importo ${eur(f.importo.min)}` : f.importo.min ? `importo da ${eur(f.importo.min)} a ${eur(f.importo.max)}` : `importo fino a ${eur(f.importo.max)}`),
    f.cassa && `cassa o banca ${nome(f.cassa)}`,
    f.daCassa && `soldi usciti da ${nome(f.daCassa)}`,
    f.versoCassa && `soldi arrivati in ${nome(f.versoCassa)}`,
  ].filter(Boolean);
  if (!cosa.length) return `${dove}.`;
  return f.ometti ? `${dove}, <b>tranne</b> quelli con: ${cosa.join(" e ")}.` : `${dove} con: ${cosa.join(" e ")}.`;
}

function riepilogo(ctx, lista, f) {
  const t = totaliRicerca(lista, f), diff = t.entrate - t.uscite;
  const riga = (nome, valore, classe = "") => `<tr><td>${nome}</td><td class="n ${classe}">${valore}</td></tr>`;
  return `<table class="totali-ricerca">
      ${t.entrate ? riga("Totale entrate", `+${eur(t.entrate)}`, "pos") : ""}
      ${t.uscite ? riga("Totale uscite", `−${eur(t.uscite)}`, "neg") : ""}
      ${t.entrate && t.uscite ? riga("<b>Differenza</b> (entrate meno uscite)", `<b>${diff < 0 ? "−" : diff > 0 ? "+" : ""}${eur(Math.abs(diff))}</b>`, diff < 0 ? "neg" : "pos") : ""}
      ${t.spostati ? riga("Spostamenti tra casse e banche (né entrate né uscite)", eur(t.spostati)) : ""}
      ${t.senzaCassa ? riga("Movimenti senza cassa né banca", eur(t.senzaCassa)) : ""}</table>
    ${t.parziali ? `<p class="hint">${t.parziali === 1 ? "Un movimento trovato ha" : `${t.parziali} movimenti trovati hanno`} anche altre righe: nei totali (e nel file CSV) conta solo la parte cercata, nell'elenco si vede l'importo intero.</p>` : ""}`;
}

function risultati(ctx) {
  const f = criteri(ctx);
  if (f.errore) return `<div class="avviso">${esc(f.errore)}</div>`;
  if (R.ometti && !haContenuto(f)) return `<p class="hint">Con «Ometti» scriva qui sopra che cosa va escluso: Divisio mostrerà tutti gli altri movimenti.</p>`;
  if (!haCriteri(f)) return `<p class="hint">Riempia uno o più campi: i movimenti trovati compaiono qui.</p>`;
  const lista = trovati(ctx, f);
  return `<div class="riga"><h3 class="spazio">${lista.length === 0 ? "Nessun movimento trovato" : lista.length === 1 ? "1 movimento trovato" : `${lista.length} movimenti trovati`}</h3>
      ${lista.length ? `<button class="btn sec piccolo" data-azione="csv">Scarica in CSV (Excel)</button>` : ""}</div>
    <p class="hint">${aParole(ctx, f)}</p>
    ${lista.length ? riepilogo(ctx, lista, f) + tabellaMovimenti(lista, ctx.arch, { dettagli: true, ordine }) : ""}`;
}

/** Elenco delle voci; con un testo scritto, la prima riga vuol dire «tutte quelle che lo contengono». */
function opzioniVoce(ctx) {
  const t = R.cercaVoce.trim();
  return opzioniConti(contiCercabili(ctx).map((c) => (c.attivo === false ? { ...c, nome: `${c.nome} (non in uso)` } : c)),
    { tipi: ["E", "U", "PG", "A", "P", "PAT"], cerca: t, selezionato: R.voce, vuota: t ? `— tutte le voci con «${t}» —` : "— tutte le voci —" });
}

function campoCausale(ctx) {
  if (!conCausale(ctx.arch)) return "";
  const elenco = causaliPer(R.tipo || "pd");
  const gruppi = [...new Set(elenco.map((c) => c.tipologia))];
  // causali scritte a mano nei movimenti, che non sono tra quelle di UNIO
  const altre = [...new Set(ctx.arch.movimenti().map((m) => String(m.causale ?? "").trim()).filter((c) => c && !causaleDa(c)))].sort((a, b) => a.localeCompare(b, "it"));
  const opz = (valore, nome) => `<option value="${esc(valore)}" ${valore === R.causale ? "selected" : ""}>${esc(nome)}</option>`;
  return `<label class="campo" for="r-causale">Causale</label>
    <select id="r-causale" data-cambia="causale">${opz("", "— tutte le causali —")}
      ${gruppi.map((g) => `<optgroup label="${esc(g)}">${elenco.filter((c) => c.tipologia === g).map((c) => opz(c.descr, `${c.codice} · ${c.descr}`)).join("")}</optgroup>`).join("")}
      ${altre.length ? `<optgroup label="Altre causali nei movimenti">${altre.map((c) => opz(c, c)).join("")}</optgroup>` : ""}</select>`;
}

/** Le sigle già usate nei movimenti, con quanti movimenti le hanno. */
function campoSigla(ctx) {
  const usate = sigleUsate(ctx.arch.movimenti());
  if (R.sigla && !usate.some((s) => stessaSigla(s.sigla, R.sigla))) usate.push({ sigla: R.sigla, quanti: 0 });
  return `<div><label class="campo" for="r-sigla">Sigla</label><select id="r-sigla" data-cambia="scegli" data-campo="sigla">
    <option value="">${usate.length ? "— tutte —" : "— nessuna sigla usata finora —"}</option>
    ${usate.map((s) => `<option value="${esc(s.sigla)}" ${R.sigla && stessaSigla(s.sigla, R.sigla) ? "selected" : ""}>${esc(s.sigla)} (${s.quanti})</option>`).join("")}</select></div>`;
}

function campoCassa(ctx, id, campo, nome) {
  const usati = contiUsati(ctx.arch.movimenti());
  const casse = casseInOrdine([...ctx.arch.conti.values()].filter((c) => c.attivo !== false || usati.has(c.codice)));
  return `<div><label class="campo" for="${id}">${nome}</label><select id="${id}" data-cambia="scegli" data-campo="${campo}"><option value="">Tutte</option>
    ${casse.map((c) => `<option value="${c.codice}" ${c.codice === R[campo] ? "selected" : ""}>${esc(c.nome)}${c.attivo === false ? ` (${c.codice}, non in uso)` : ""}</option>`).join("")}</select></div>`;
}

const campoTesto = (id, campo, nome, esempio, altro = "") => `<div><label class="campo" for="${id}">${nome}</label>
  <input id="${id}" type="text" value="${esc(R[campo])}" placeholder="${esempio}" data-input="testo" data-campo="${campo}" autocomplete="off" ${altro}></div>`;

export function vista(ctx) {
  const anni = [...new Set([ctx.anno, ...ctx.arch.movimenti().map((m) => Number(m.data.slice(0, 4)))])].sort((a, b) => b - a).map(String);
  if (R.periodo && R.periodo !== "date" && !anni.includes(R.periodo)) anni.push(R.periodo);
  const periodi = [["", "Tutti gli anni"], ...anni.map((a) => [a, `Anno ${a}`]), ["date", "Intervallo di date…"]];
  return `
  <h2>Ricerche</h2>
  <p class="lead">Si cerca con gli stessi campi della pagina Registra, in tutti gli anni. Riempia solo quelli che servono: se sono più di uno, devono valere tutti insieme.</p>
  <div class="card modulo">
    <div class="scelta">${TIPI.map(([v, n, c]) => `<button type="button" class="${R.tipo === v ? `on ${c}` : ""}" aria-pressed="${R.tipo === v}" data-azione="tipo" data-v="${v}">${n}</button>`).join("")}</div>
    <div class="griglia g4">
      <div><label class="campo" for="r-periodo">Periodo</label><select id="r-periodo" data-cambia="periodo">${periodi.map(([v, n]) => `<option value="${v}" ${v === R.periodo ? "selected" : ""}>${n}</option>`).join("")}</select></div>
      ${R.periodo === "date" ? `<div><label class="campo" for="r-dal">Dal</label><input id="r-dal" type="date" value="${R.da}" data-cambia="data" data-campo="da"></div>
      <div><label class="campo" for="r-al">Al (compreso)</label><input id="r-al" type="date" value="${R.a}" data-cambia="data" data-campo="a"></div>` : ""}
    </div>
  </div>
  <div class="card modulo${R.ometti ? " ometti" : ""}" id="che-cosa">
    <label class="spunta-riga"><input type="checkbox" class="spunta-grande" id="r-ometti" data-cambia="ometti" ${R.ometti ? "checked" : ""}>
      <span><b>Ometti</b> <span class="hint">– ricerca inversa: trova tutti i movimenti <b>tranne</b> quelli che corrispondono ai campi di questo riquadro</span></span></label>
    ${campoCausale(ctx)}
    ${sposta() ? "" : `<label class="campo" for="r-voce">Voce</label>
    <div class="griglia voce"><input id="r-cerca-voce" type="search" value="${esc(R.cercaVoce)}" placeholder="Cerca la voce, es. funerali" data-input="cercaVoce" aria-label="Cerca la voce" autocomplete="off">
      <select id="r-voce" data-cambia="voce">${opzioniVoce(ctx)}</select></div>`}
    <div class="griglia dettaglio">
      ${campoTesto("r-descr", "descr", "Che cos'è? (descrizione)", "es. bolletta marzo")}
      ${campoSigla(ctx)}
    </div>
    ${sposta() ? "" : campoTesto("r-dettaglio", "dettaglio", "Dettaglio", "es. Rossi")}
    <div class="griglia g4">
      ${campoTesto("r-importo", "importo", "Importo (€)", "0,00", 'inputmode="decimal"')}
      ${campoTesto("r-importo-a", "importoA", `fino a (€) <span class="hint">facoltativo</span>`, "0,00", 'inputmode="decimal"')}
      ${sposta() ? campoCassa(ctx, "r-da", "daCassa", "Da dove escono i soldi") + campoCassa(ctx, "r-verso", "versoCassa", "Dove arrivano") : campoCassa(ctx, "r-cassa", "cassa", "Cassa / banca")}
    </div>
    <div class="riga-bottoni"><button class="btn sec" data-azione="svuota">Svuota la ricerca</button></div>
  </div>
  <div class="card" id="risultati">${risultati(ctx)}</div>`;
}

/* ---------- eventi ---------- */
const mostra = (ctx) => { $("#risultati").innerHTML = risultati(ctx); };

export const input = {
  testo(el, ev, ctx) { R[el.dataset.campo] = el.value; mostra(ctx); },
  cercaVoce(el, ev, ctx) {
    R.cercaVoce = el.value;
    // la voce scelta prima non contiene il testo nuovo: si torna a «tutte le voci con…»
    if (R.voce && !contieneVoce(ctx.arch.conti.get(R.voce), R.cercaVoce)) R.voce = "";
    $("#r-voce").innerHTML = opzioniVoce(ctx);
    mostra(ctx);
  },
};

export const cambia = {
  scegli(el, ev, ctx) { R[el.dataset.campo] = el.value; mostra(ctx); },
  causale(el, ev, ctx) { R.causale = el.value; mostra(ctx); },
  voce(el, ev, ctx) { R.voce = el.value; mostra(ctx); },
  periodo(el, ev, ctx) {
    R.periodo = el.value;
    ctx.aggiorna();   // compaiono o spariscono «Dal» e «Al»
    $("#r-periodo").focus({ preventScroll: true });
  },
  data(el, ev, ctx) { R[el.dataset.campo] = el.value; el.defaultValue = el.value; mostra(ctx); },
  ometti(el, ev, ctx) { R.ometti = el.checked; $("#che-cosa").classList.toggle("ometti", R.ometti); mostra(ctx); },
};

export const azioni = {
  tipo(el, ev, ctx) {
    R.tipo = el.dataset.v;
    const c = causaleDa(R.causale);
    if (c && R.tipo && c.modo !== R.tipo) R.causale = "";   // una causale di entrata non vale cercando le uscite
    ctx.aggiorna();
    document.querySelector(`[data-azione="tipo"][data-v="${R.tipo}"]`)?.focus({ preventScroll: true });
  },
  svuota(el, ev, ctx) { R = vuota(); ctx.aggiorna(); },
  ordina(el, ev, ctx) {
    ordine = { campo: el.dataset.campo, verso: el.dataset.verso === "su" ? "su" : "giu" };
    mostra(ctx);
    document.querySelector(`#risultati [data-azione="ordina"][data-campo="${CSS.escape(ordine.campo)}"]`)?.focus();
  },
  dettagli(el, ev, ctx) {
    const id = el.dataset.id;
    if (dettagliAperti.has(id)) dettagliAperti.delete(id); else dettagliAperti.add(id);
    mostra(ctx);
    document.querySelector(`#risultati [data-azione="dettagli"][data-id="${CSS.escape(id)}"]`)?.focus();
  },
  modifica(el, ev, ctx) {
    // Registra lavora sull'anno scelto in alto: per correggere un movimento di un altro anno si passa a quell'anno, e al ritorno si rimette quello di prima
    const m = ctx.arch.movimento(el.dataset.id);
    if (!m) return;
    const anno = Number(m.data.slice(0, 4));
    annoPrima = anno !== ctx.anno ? ctx.anno : null;
    if (annoPrima !== null) ctx.scegliAnno(anno);
    ctx.vai("registra", { modifica: m.id, torna: "ricerche" });
  },
  copia: (el, ev, ctx) => ctx.vai("registra", { copia: el.dataset.id }),
  async elimina(el, ev, ctx) { if (await eliminaConConferma(ctx, el.dataset.id)) mostra(ctx); },
  csv(el, ev, ctx) {
    const f = criteri(ctx);
    if (f.errore) return;
    const lista = trovati(ctx, f);
    scarica("Divisio_ricerca.csv", "\uFEFF" + entrateUsciteCSV(perCSV(lista, f), (c) => ctx.arch.nomeConto(c)), "text/csv;charset=utf-8");   // \uFEFF: Excel riconosce le lettere accentate
    toast(lista.length === 1 ? "Scaricato 1 movimento" : `Scaricati ${lista.length} movimenti`);
  },
};
