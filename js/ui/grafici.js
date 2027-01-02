// Pagina "Grafici": le entrate e le uscite della parrocchia disegnate, e il confronto delle stesse voci con un altro anno.
// I calcoli sono in dominio/grafici.js, il disegno in disegni.js.

import { MESI, sceltePeriodoGrafici, periodoGrafici, mesiDel, totaliPeriodo, perMese, confrontoVoci, CASSA, percentuale, saldoFineMese, perAnno, perSigla } from "../dominio/grafici.js";
import { voce, gruppo, tipoDi, casseInOrdine } from "../dominio/piano.js";
import { esc, dataIt, oggiISO, $ } from "./util.js";
import { colonne, linee, barre, tabella, euroSegno, attivaSuggerimenti } from "./disegni.js";

const QUANTE = 10;   // voci mostrate subito nel confronto
/** periodo e confronta: null = quello proposto per l'anno scelto; cosa: che cosa si vede nel grafico mese per mese (vedi perMese). */
let G = { periodo: null, confronta: null, tipo: "U", livello: "singole", ordine: "importo", tutte: false, cosa: "U" };

/** Arrivando sulla pagina o cambiando l'anno in alto, periodo e anno di confronto tornano quelli proposti. */
export function prepara() { G = { ...G, periodo: null, confronta: null, tutte: false }; }

const LIVELLI = [["singole", "singole voci (come in Registra)"], ["voci", "voci del Rendiconto"], ["gruppi", "gruppi del Rendiconto"]];
/** Con una banca sola «tutte le banche insieme» e «una per una» sarebbero uguali: si propone solo la prima. */
const perDove = (arch) => (casseInOrdine(arch.conti.values()).filter((c) => !c.eliminato && c.codice !== CASSA).length > 1
  ? [["casseBanche", "cassa e banche, in tutto"], ["casse", "cassa e banche, una per una"]] : [["casseBanche", "cassa e banca"]]);
const eDove = (livello) => livello.startsWith("casse");
const nomeDove = (arch, k) => (k === "" ? "Senza cassa né banca" : k === "banche" ? "Banche" : arch.nomeConto(k));
const nomeCodice = (arch, k) => (k[1] === "@" ? nomeDove(arch, k.slice(2)) : k.length === 3 ? gruppo(k)?.nome : k.length === 6 ? voce(k)?.nome : arch.nomeConto(k)) ?? k;
const nomeCosa = (arch, k) => (k === "E" ? "Tutte le entrate" : k === "U" ? "Tutte le uscite" : k[1] === "@" ? `${k[0] === "E" ? "Entrate" : "Uscite"} – ${nomeDove(arch, k.slice(2))}` : nomeCodice(arch, k));
/** Il codice da scrivere accanto al nome: per «Banche» e «Senza cassa né banca» non c'è. */
const codiceDi = (k) => (k[1] === "@" ? (k.endsWith("@banche") ? "" : k.slice(2)) : k);
const conCodice = (nome, k) => (codiceDi(k) ? `${nome} (${codiceDi(k)})` : nome);
const colore = (tipo) => (tipo === "E" ? "entrate" : "uscite");

/** Tutto quello che serve ai grafici, con le scelte fatte in alto. */
function situazione({ arch, anno }) {
  const oggi = oggiISO(), movimenti = arch.movimenti();
  const scelte = sceltePeriodoGrafici(anno, oggi);
  const periodo = G.periodo !== null && scelte.some(([k]) => k === G.periodo) ? G.periodo : scelte[0][0];
  const anni = [...new Set([anno - 1, ...movimenti.map((m) => Number(m.data.slice(0, 4)))])].filter((a) => a !== anno).sort((a, b) => b - a);
  const confronta = G.confronta === null ? anno - 1 : G.confronta;
  const ora = periodoGrafici(periodo, anno, oggi), prima = confronta ? periodoGrafici(periodo, confronta, oggi) : null;
  const T = totaliPeriodo(movimenti, ora), P = prima && totaliPeriodo(movimenti, prima);
  const conPrima = Boolean(P?.quanti);   // senza movimenti nell'altro anno il confronto direbbe solo «+100%»
  return { arch, anno, oggi, movimenti, scelte, periodo, anni, confronta, ora, prima: conPrima ? prima : null, T, P: conPrima ? P : null, vuotoPrima: Boolean(prima) && !conPrima };
}

const categorieMesi = (p) => mesiDel(p).map((n) => ({ nome: MESI[n - 1][0].toUpperCase() + MESI[n - 1].slice(1), breve: MESI[n - 1].slice(0, 3), minima: MESI[n - 1][0].toUpperCase() }));
const date = (p) => `dal ${dataIt(p.da)} al ${dataIt(p.a)}`;

/** «▲ 120,00 € in più (+12%)»: a parole, così non serve il colore per capire. */
function variazione(ora, prima) {
  const d = ora - prima, perc = percentuale(ora, prima);
  if (!d) return "= uguale";
  return `${d > 0 ? "▲" : "▼"} ${euroSegno(Math.abs(d))} in ${d > 0 ? "più" : "meno"}${perc !== null && Math.abs(perc) <= 999 ? ` (${perc > 0 ? "+" : perc < 0 ? "−" : ""}${Math.abs(perc)}%)` : ""}`;
}

/* ---------- riquadri ---------- */
function scelteInAlto(S) {
  const opz = (elenco, scelto) => elenco.map(([v, n]) => `<option value="${v}" ${String(v) === String(scelto) ? "selected" : ""}>${esc(n)}</option>`).join("");
  const parrocchia = S.arch.impostazione("parrocchia", {}).nome;
  return `<div class="card modulo solo-schermo"><div class="griglia g2">
      <div><label class="campo" for="g-periodo">Periodo del ${S.anno}</label><select id="g-periodo" data-cambia="periodo">${opz(S.scelte, S.periodo)}</select></div>
      <div><label class="campo" for="g-confronta">Confronta con lo stesso periodo del</label><select id="g-confronta" data-cambia="confronta">${opz([...S.anni.map((a) => [a, a]), [0, "— nessun confronto —"]], S.confronta)}</select></div>
    </div>
    <p class="hint piede">L'anno da guardare si sceglie in alto nella pagina. <button class="btn sec piccolo" data-azione="stampa">Stampa / PDF</button></p></div>
  <p class="solo-stampa">${parrocchia ? `<b>${esc(parrocchia)}</b> – periodo` : "Periodo"} ${date(S.ora)}${S.prima ? `, confronto ${date(S.prima)}` : ""}</p>`;
}

function cifre(S) {
  const una = (nome, campo) => `<div class="card saldo"><div class="etichetta">${nome}</div><div class="valore ${campo === "differenza" && S.T.differenza < 0 ? "neg" : ""}">${euroSegno(S.T[campo])}</div>
    ${S.P ? `<div class="hint">${campo === "differenza" ? `nel ${S.confronta}: ${euroSegno(S.P.differenza)}` : `${esc(variazione(S.T[campo], S.P[campo]))} rispetto al ${S.confronta}`}</div>` : ""}</div>`;
  return `<div class="griglia g3">${una("Entrate", "entrate")}${una("Uscite", "uscite")}${una("Differenza (entrate meno uscite)", "differenza")}</div>`;
}

function cardMesi(S) {
  const categorie = categorieMesi(S.ora), E = perMese(S.movimenti, S.ora, "E"), U = perMese(S.movimenti, S.ora, "U");
  return `<div class="card"><h3>Entrate e uscite del ${S.anno}, mese per mese</h3>
    ${colonne({ categorie, descrizione: `Entrate e uscite del ${S.anno} mese per mese`, serie: [{ nome: "Entrate", classe: "entrate", valori: E }, { nome: "Uscite", classe: "uscite", valori: U }] })}
    ${tabella("g-mesi", ["Mese", "Entrate", "Uscite", "Differenza"], [...categorie.map((c, i) => ({ celle: [c.nome, E[i], U[i], E[i] - U[i]] })), { totale: true, celle: ["Totale", S.T.entrate, S.T.uscite, S.T.differenza] }])}</div>`;
}

function cardConfronto(S) {
  const voci = confrontoVoci(S.movimenti, { tipo: G.tipo, livello: G.livello, ora: S.ora, prima: S.prima, ordine: G.ordine });
  const dove = eDove(G.livello), livelli = [...LIVELLI, ...perDove(S.arch)];
  const viste = G.tutte ? voci : voci.slice(0, QUANTE), cosa = colore(G.tipo);
  const serie = [{ nome: String(S.anno), classe: cosa }, ...(S.prima ? [{ nome: String(S.confronta), classe: "prima" }] : [])];
  const scelta = (v, n) => `<button type="button" class="${G.tipo === v ? `on ${v === "E" ? "entrata" : "uscita"}` : ""}" aria-pressed="${G.tipo === v}" data-azione="tipo" data-v="${v}">${n}</button>`;
  const opz = (elenco, scelto) => elenco.map(([v, n]) => `<option value="${v}" ${v === scelto ? "selected" : ""}>${n}</option>`).join("");
  return `<div class="card modulo" id="g-voci"><h3>${G.tipo === "E" ? "Entrate" : "Uscite"}: ${dove ? `cassa e banche nel ${S.anno}${S.prima ? ` e nel ${S.confronta}` : ""}` : S.prima ? `le stesse voci nel ${S.anno} e nel ${S.confronta}` : `le voci del ${S.anno}`}</h3>
    <div class="solo-schermo"><div class="scelta">${scelta("E", "+ Entrate")}${scelta("U", "− Uscite")}</div>
    <div class="griglia g2"><div><label class="campo" for="g-livello">Mostra</label><select id="g-livello" data-cambia="scegli" data-campo="livello">${opz(livelli, G.livello)}</select></div>
      ${S.prima ? `<div><label class="campo" for="g-ordine">In ordine</label><select id="g-ordine" data-cambia="scegli" data-campo="ordine">${opz([["importo", "dalle più grandi"], ["differenza", "da quelle cambiate di più"]], G.ordine)}</select></div>` : ""}</div></div>
    ${voci.length ? `${barre({ serie, azione: "mesiDi", suggerimentoAzione: `Vedi ${dove ? "questa riga" : "questa voce"} mese per mese`,
      righe: viste.map((v) => ({ codice: v.codice, nome: nomeCodice(S.arch, v.codice), sotto: codiceDi(v.codice), valori: S.prima ? [v.ora, v.prima] : [v.ora], ...(S.prima ? { nota: variazione(v.ora, v.prima) } : {}) })) })}
      ${voci.length > QUANTE ? `<div class="riga-bottoni stretta"><button class="btn sec piccolo" data-azione="tutte">${G.tutte ? `Mostra solo le prime ${QUANTE}` : `Mostra tutte le ${voci.length} voci`}</button></div>` : ""}
      <p class="hint solo-schermo">${dove ? "Premendo il nome si vede mese per mese, qui sotto." : "Premendo il nome di una voce la si vede mese per mese, qui sotto."}</p>
      ${dove ? `<p class="hint">Conta dove sono entrati o da dove sono usciti i soldi; gli spostamenti fra cassa e banca non contano.${G.livello === "casseBanche" ? " «Banche» sono tutti i conti tranne la cassa contanti, compresi PayPal e simili." : ""}</p>` : ""}
      ${tabella("g-voci", [dove ? "Cassa o banca" : "Voce", String(S.anno), ...(S.prima ? [String(S.confronta), "Differenza"] : [])],
        [...voci.map((v) => ({ celle: [conCodice(nomeCodice(S.arch, v.codice), v.codice), v.ora, ...(S.prima ? [v.prima, v.differenza] : [])] })),
          { totale: true, celle: ["Totale", S.T[cosa], ...(S.prima ? [S.P[cosa], S.T[cosa] - S.P[cosa]] : [])] }])}`
      : `<p class="hint">Nessuna ${G.tipo === "E" ? "entrata" : "uscita"} in questo periodo.</p>`}</div>`;
}

/** Elenco di che cosa guardare mese per mese: i totali, poi solo gruppi e voci con movimenti in uno dei due periodi. */
function opzioniCosa(S) {
  const una = (k, n) => `<option value="${k}" ${k === G.cosa ? "selected" : ""}>${esc(n)}</option>`;
  const di = (livello) => ["E", "U"].flatMap((tipo) => confrontoVoci(S.movimenti, { tipo, livello, ora: S.ora, prima: S.prima }).map((v) => v.codice)).sort();
  const gruppi = [["Cassa e banche", [...new Set(perDove(S.arch).flatMap(([livello]) => di(livello)))].sort()], ["Singole voci", di("singole")], ["Voci del Rendiconto", di("voci")], ["Gruppi del Rendiconto", di("gruppi")]];
  const assente = G.cosa.length > 1 && !gruppi.some(([, e]) => e.includes(G.cosa));   // scelta prima, con un altro periodo
  return una("E", nomeCosa(S.arch, "E")) + una("U", nomeCosa(S.arch, "U")) + (assente ? una(G.cosa, conCodice(nomeCosa(S.arch, G.cosa), G.cosa)) : "")
    + gruppi.filter(([, e]) => e.length).map(([n, e]) => `<optgroup label="${n}">${e.map((k) => una(k, conCodice(nomeCosa(S.arch, k), k))).join("")}</optgroup>`).join("");
}

function cardVoceMesi(S) {
  const categorie = categorieMesi(S.ora), nome = nomeCosa(S.arch, G.cosa), classe = colore(G.cosa.length === 1 || G.cosa[1] === "@" ? G.cosa[0] : tipoDi(G.cosa));
  const ora = perMese(S.movimenti, S.ora, G.cosa), prima = S.prima && perMese(S.movimenti, S.prima, G.cosa);
  const serie = [{ nome: String(S.anno), classe, valori: ora }, ...(prima ? [{ nome: String(S.confronta), classe: "prima", valori: prima }] : [])];
  const somma = (v) => v.reduce((s, x) => s + x, 0);
  return `<div class="card modulo" id="g-voce-mesi"><h3>${esc(nome)}: ${prima ? `ogni mese del ${S.anno} accanto al ${S.confronta}` : `mese per mese nel ${S.anno}`}</h3>
    <div class="solo-schermo"><label class="campo" for="g-cosa">Che cosa guardare</label><select id="g-cosa" data-cambia="scegli" data-campo="cosa">${opzioniCosa(S)}</select></div>
    ${colonne({ categorie, serie, descrizione: `${nome}, mese per mese` })}
    ${tabella("g-voce-mesi", ["Mese", String(S.anno), ...(prima ? [String(S.confronta), "Differenza"] : [])],
      [...categorie.map((c, i) => ({ celle: [c.nome, ora[i], ...(prima ? [prima[i], ora[i] - prima[i]] : [])] })),
        { totale: true, celle: ["Totale", somma(ora), ...(prima ? [somma(prima), somma(ora) - somma(prima)] : [])] }])}</div>`;
}

function cardSoldi(S) {
  const categorie = categorieMesi(S.ora), ora = saldoFineMese(S.movimenti, S.ora);
  const apertura = (a) => Boolean(S.arch.movimento(`apertura-${a}`));
  const prima = S.prima && apertura(S.confronta) ? saldoFineMese(S.movimenti, S.prima) : null;   // senza saldi di apertura partirebbe da zero
  return `<div class="card"><h3>Soldi in cassa e in banca alla fine di ogni mese</h3>
    ${apertura(S.anno) ? "" : `<div class="avviso">Mancano i saldi di apertura del ${S.anno}: la linea parte da zero. <a href="#" data-azione="vai" data-pagina="impostazioni">Inseriscili</a></div>`}
    ${linee({ categorie, descrizione: `Soldi in cassa e in banca alla fine di ogni mese del ${S.anno}`, serie: [{ nome: String(S.anno), classe: "soldi", valori: ora }, ...(prima ? [{ nome: String(S.confronta), classe: "prima", valori: prima }] : [])] })}
    ${S.prima && !prima ? `<p class="hint">Il ${S.confronta} qui non c'è: mancano i suoi saldi di apertura.</p>` : ""}
    ${tabella("g-soldi", ["Alla fine di", String(S.anno), ...(prima ? [String(S.confronta), "Differenza"] : [])], categorie.map((c, i) => ({ celle: [c.nome, ora[i], ...(prima ? [prima[i], ora[i] - prima[i]] : [])] })))}</div>`;
}

function cardSigle(S) {
  const sigle = perSigla(S.movimenti, S.ora);
  if (!sigle.length) return "";
  return `<div class="card"><h3>Entrate e uscite per sigla nel ${S.anno}</h3>
    ${barre({ serie: [{ nome: "Entrate", classe: "entrate" }, { nome: "Uscite", classe: "uscite" }], righe: sigle.map((s) => ({ nome: s.sigla, valori: [s.entrate, s.uscite], nota: `differenza ${euroSegno(s.differenza, true)}` })) })}
    ${tabella("g-sigle", ["Sigla", "Entrate", "Uscite", "Differenza"], sigle.map((s) => ({ celle: [s.sigla, s.entrate, s.uscite, s.differenza] })))}</div>`;
}

function cardAnni(S) {
  const anni = perAnno(S.movimenti);
  if (anni.length < 2) return "";
  const corrente = Number(S.oggi.slice(0, 4));
  return `<div class="card"><h3>Un anno dopo l'altro</h3>
    <p class="hint">Anni interi: qui il periodo scelto in alto non conta.${anni.some((a) => a.anno === corrente) ? ` Il ${corrente} è ancora in corso.` : ""}</p>
    ${colonne({ categorie: anni.map((a) => ({ nome: `Anno ${a.anno}`, breve: String(a.anno) })), descrizione: "Entrate e uscite di ogni anno",
      serie: [{ nome: "Entrate", classe: "entrate", valori: anni.map((a) => a.entrate) }, { nome: "Uscite", classe: "uscite", valori: anni.map((a) => a.uscite) }] })}
    ${tabella("g-anni", ["Anno", "Entrate", "Uscite", "Differenza"], anni.map((a) => ({ celle: [String(a.anno), a.entrate, a.uscite, a.differenza] })))}</div>`;
}

export function vista(ctx) {
  const S = situazione(ctx);
  const testa = `<h2>Grafici <span class="solo-stampa">${S.anno}</span></h2>
    <p class="lead">Le entrate e le uscite della parrocchia, con le stesse cifre della pagina Inizio: collette da versare, spostamenti e gestioni a parte non contano.</p>`;
  if (!S.T.quanti && !S.P) {
    const conDati = perAnno(S.movimenti).map((a) => a.anno).filter((a) => a !== S.anno).reverse();
    return `<div id="grafici">${testa}${S.T.quanti === 0 && S.periodo !== "" ? scelteInAlto(S) : ""}<div class="card"><h3>Nel ${S.anno} non c'è ancora niente da disegnare</h3>
      <p>I grafici compaiono da soli appena si registrano entrate e uscite${S.periodo !== "" ? " in questo periodo" : ""}.</p>
      ${conDati.length ? `<div class="riga-bottoni">${conDati.map((a) => `<button class="btn sec" data-azione="anno" data-v="${a}">Vedi i grafici del ${a}</button>`).join("")}</div>` : ""}</div>
      ${cardAnni(S)}</div>`;
  }
  return `<div id="grafici">${testa}${scelteInAlto(S)}
    ${S.vuotoPrima ? `<div class="avviso">Nel ${S.confronta}, in questo periodo, non ci sono entrate né uscite in Divisio: il confronto comparirà da solo quando saranno registrate.</div>` : ""}
    ${cifre(S)}${cardConfronto(S)}${cardVoceMesi(S)}${cardMesi(S)}${cardSoldi(S)}${cardSigle(S)}${cardAnni(S)}</div>`;
}

export function dopo() { attivaSuggerimenti($("#grafici")); }

/* ---------- eventi ---------- */
/** Ridisegna e rimette il cursore sul campo appena usato. */
const ridisegna = (ctx, campo) => { ctx.aggiorna(); if (campo) $(campo)?.focus({ preventScroll: true }); };

export const cambia = {
  periodo(el, ev, ctx) { G.periodo = el.value; ridisegna(ctx, "#g-periodo"); },
  confronta(el, ev, ctx) { G.confronta = Number(el.value); ridisegna(ctx, "#g-confronta"); },
  scegli(el, ev, ctx) { G[el.dataset.campo] = el.value; ridisegna(ctx, `#${el.id}`); },
};

export const azioni = {
  tipo(el, ev, ctx) { G.tipo = el.dataset.v; G.tutte = false; ridisegna(ctx, `#g-voci [data-azione="tipo"][data-v="${G.tipo}"]`); },
  tutte(el, ev, ctx) { G.tutte = !G.tutte; ridisegna(ctx, '#g-voci [data-azione="tutte"]'); },
  mesiDi(el, ev, ctx) {
    G.cosa = el.dataset.v;
    ridisegna(ctx, "#g-cosa");
    $("#g-voce-mesi").scrollIntoView({ block: "start" });
  },
  anno(el, ev, ctx) { ctx.scegliAnno(Number(el.dataset.v)); ctx.vai("grafici"); },
  vai: (el, ev, ctx) => ctx.vai(el.dataset.pagina),
  stampa() { window.print(); },
};
