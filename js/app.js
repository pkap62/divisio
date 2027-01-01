// Avvio di Divisio: apre l'archivio, disegna le pagine e smista i clic.

import { apriArchivio } from "./dati/archivio.js";
import { esc, locale, oggiISO, toast, $ } from "./ui/util.js";
import * as inizio from "./ui/inizio.js";
import * as registra from "./ui/registra.js";
import * as movimenti from "./ui/movimenti.js";
import * as ricerche from "./ui/ricerche.js";
import * as grafici from "./ui/grafici.js";
import * as rendiconto from "./ui/rendiconto.js";
import * as fatture from "./ui/fatture.js";
import * as banca from "./ui/banca.js";
import * as unio from "./ui/unio.js";
import * as impostazioni from "./ui/impostazioni.js";
import * as condivisione from "./ui/condivisione.js";

import { VERSIONE } from "./versione.js";
import { anniDaProporre, annoAllAvvio } from "./dominio/periodi.js";
import { impostaCausaliGestioni } from "./dominio/causali.js";
import { banchePerUnire, bancheInutili, unisciBanche } from "./dominio/unisciBanche.js";
export { VERSIONE };

const PAGINE = {
  inizio: { modulo: inizio, nome: "Inizio" },
  registra: { modulo: registra, nome: "Registra" },
  movimenti: { modulo: movimenti, nome: "Movimenti" },
  ricerche: { modulo: ricerche, nome: "Ricerche" },
  grafici: { modulo: grafici, nome: "Grafici" },
  fatture: { modulo: fatture, nome: "Scadenzario" },
  banca: { modulo: banca, nome: "Banca" },
  rendiconto: { modulo: rendiconto, nome: "Rendiconto" },
  unio: { modulo: unio, nome: "Per UNIO" },
  impostazioni: { modulo: impostazioni, nome: "Impostazioni" },
};

const ctx = {
  arch: null,
  pagina: "inizio",
  anno: annoAllAvvio(locale.leggi("anno", null), locale.leggi("anno-visto", null), new Date().getFullYear()),
  vai(pagina, opz = {}) {
    ctx.pagina = PAGINE[pagina] ? pagina : "inizio";
    PAGINE[ctx.pagina].modulo.prepara?.(ctx, opz);
    disegna();
    window.scrollTo(0, 0);
    $("#principale").focus({ preventScroll: true });
  },
  scegliAnno(anno) { ctx.anno = anno; locale.scrivi("anno", anno); },
  aggiorna() { disegna(true); },
  aggiornaIntestazione() { disegnaIntestazione(); },
};

// da qui in poi vale l'anno scelto, fino al prossimo anno nuovo (vedi annoAllAvvio)
locale.scrivi("anno", ctx.anno);
locale.scrivi("anno-visto", new Date().getFullYear());

const anniDisponibili = () => anniDaProporre(oggiISO(), ctx.anno, ctx.arch.movimenti().map((m) => Number(m.data.slice(0, 4))));

function disegnaIntestazione() {
  const nome = ctx.arch.impostazione("parrocchia", {}).nome || "La mia parrocchia";
  $("#nome-parrocchia").textContent = nome;
  $("#versione-app").textContent = `versione ${VERSIONE}`;
  $("#anno").innerHTML = anniDisponibili().map((a) => `<option value="${a}" ${a === ctx.anno ? "selected" : ""}>Anno ${a}</option>`).join("");
  $("#menu").innerHTML = Object.entries(PAGINE).map(([k, p]) =>
    `<button data-pagina="${k}" ${k === ctx.pagina ? 'class="on" aria-current="page"' : ""}>${p.nome}</button>`).join("")
    + `<span class="posto-annulla" id="posto-annulla">${bottoneAnnulla()}</span>`;
  disegnaStatoCondivisione();
}

/** Scritta in testata e, se la condivisione non funziona, avviso ben visibile sotto il menu. */
function disegnaStatoCondivisione() {
  $("#stato-condivisione").innerHTML = condivisione.indicatore();
  const b = $("#banner-condivisione"), testo = condivisione.problemaCondivisione();
  if (b.innerHTML !== testo) b.innerHTML = testo;
  b.hidden = !testo;
}

/* ---------- annullare l'ultima operazione ---------- */
const ora = (iso) => new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
function bottoneAnnulla() {
  const u = ctx.arch.ultimaAnnullabile;
  return u ? `<button type="button" class="annulla" data-annulla title="Annulla l'ultima operazione: ${esc(u.etichetta)} (alle ${ora(u.quando)})">↶ Annulla</button>` : "";
}
const aggiornaAnnulla = () => { const p = $("#posto-annulla"); if (p) p.innerHTML = bottoneAnnulla(); };

async function annulla() {
  const u = ctx.arch.ultimaAnnullabile;
  if (!u) { toast("Non c'è nessuna operazione da annullare"); return; }
  if (!confirm(`Annullare l'ultima operazione?\n\n${u.etichetta} (alle ${ora(u.quando)})\n\nI dati torneranno com'erano prima.`)) return;
  const r = await ctx.arch.annullaUltima();
  if (!r.ok) { toast(r.motivo); aggiornaAnnulla(); return; }
  PAGINE[ctx.pagina].modulo.prepara?.(ctx, {});
  disegna(true);
  const prossima = ctx.arch.ultimaAnnullabile;
  toast(`Annullato: ${r.etichetta} ✓${prossima ? " (si può annullare anche l'operazione prima)" : ""}`);
}

/** Quando arrivano dati dagli altri computer: ridisegna, ma non mentre si sta scrivendo in un campo. */
function dopoCondivisione(esito = {}) {
  disegnaStatoCondivisione();
  if (!esito.arrivati) {   // cambia solo il riquadro della condivisione: il resto della pagina non si tocca
    const card = $("#card-condivisione");
    if (card) card.outerHTML = condivisione.vistaCard();
    return;
  }
  mostraDatiArrivati("degli altri computer");
}

/** I dati sono cambiati senza che l'utente abbia fatto niente qui (altri computer, o un'altra finestra di Divisio). */
function mostraDatiArrivati(diChi) {
  if (ctx.pagina === "registra" || staScrivendo()) {
    // non si ridisegna mentre si scrive: lo si fa appena si lascia il campo (vedi collega)
    daAggiornare = diChi;
    toast(`Sono arrivati aggiornamenti ${diChi.replace(/^de/, "da")}`);
    return;
  }
  ridisegnaDaSolo(diChi);
}

/** Ridisegno non chiesto dall'utente: quello che ha scritto nei campi e non ha ancora salvato resta. */
function ridisegnaDaSolo(diChi) {
  const main = $("#principale"), scritti = [];
  for (const el of main.querySelectorAll("input[id], select[id], textarea[id]")) {
    if (el.dataset.input || el.dataset.cambia || el.type === "file") continue;   // questi li ricorda già la pagina
    if (/^(checkbox|radio)$/.test(el.type)) { if (el.checked !== el.defaultChecked) scritti.push([el.id, "checked", el.checked]); }
    else if (el.tagName === "SELECT" ? el.selectedIndex !== Math.max(0, [...el.options].findIndex((o) => o.defaultSelected)) : el.value !== el.defaultValue) scritti.push([el.id, "value", el.value]);
  }
  disegna(true);
  for (const [id, cosa, valore] of scritti) { const el = document.getElementById(id); if (el && main.contains(el)) el[cosa] = valore; }
  toast(`Aggiornato con i dati ${diChi} ✓`);
}
let daAggiornare = "";   // sono arrivati dati mentre si scriveva: la pagina va ridisegnata appena possibile
const staScrivendo = () => { const a = document.activeElement; return a && $("#principale").contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName); };

function disegna(mantieni = false) {
  daAggiornare = "";
  const main = $("#principale");
  // ricorda quali sezioni erano aperte e dove si era arrivati
  const aperte = mantieni ? new Set([...main.querySelectorAll("details[data-chiave][open]")].map((d) => d.dataset.chiave)) : new Set();
  const y = window.scrollY;
  disegnaIntestazione();
  impostaCausaliGestioni(fatture.gestioni(ctx.arch));   // le causali delle gestioni a parte (es. ETE, UTE per il teatro)
  const m = PAGINE[ctx.pagina].modulo;
  main.innerHTML = m.vista(ctx);
  for (const d of main.querySelectorAll("details[data-chiave]")) if (aperte.has(d.dataset.chiave)) d.open = true;
  if (mantieni) window.scrollTo(0, y);
  m.dopo?.(ctx);
}

/* ---------- campi data ----------
 * Mentre si scrive una data con la tastiera il browser la considera «cambiata» a ogni tasto (3/12/0002, 3/12/0020…).
 * Se la si sta scrivendo, la si passa alla pagina solo quando si esce dal campo; scelta dal calendario, subito. */
let dataInCorso = null;   // { el, esegui } campo data in cui si sta scrivendo
const dataIncompleta = (v) => v !== "" && Number(v.slice(0, 4)) < 1900;
function chiudiData() {
  const d = dataInCorso;
  dataInCorso = null;
  if (!d?.esegui) return;
  if (dataIncompleta(d.el.value)) { d.el.value = d.el.defaultValue; toast("La data non era completa: è rimasta quella di prima"); return; }
  setTimeout(d.esegui, 250);   // dopo il clic che ha fatto uscire dal campo, che altrimenti andrebbe perso
}

/* ---------- smistamento degli eventi verso la pagina attiva ---------- */
function collega() {
  const main = $("#principale");
  const gestisci = (tipo, attributo) => (ev) => {
    const el = ev.target.closest(`[${attributo}]`);
    if (!el || !main.contains(el)) return;
    const fn = PAGINE[ctx.pagina].modulo[tipo]?.[el.getAttribute(attributo)];
    if (!fn) return;
    if (tipo === "azioni") ev.preventDefault();
    const esegui = () => {
      let esito;
      try { esito = Promise.resolve(fn(el, ev, ctx)); } catch (e) { esito = Promise.reject(e); }
      esito.catch((e) => {
        console.error(e);
        toast("Si è verificato un errore: " + e.message);
        if (tipo === "azioni" && el.disabled) el.disabled = false;   // si può riprovare
      });
    };
    if (tipo === "cambia" && dataInCorso?.el === el) dataInCorso.esegui = esegui;
    else esegui();
  };
  main.addEventListener("keydown", (ev) => {
    if (ev.target.type !== "date") return;
    if (ev.key === "Enter") chiudiData();
    else if (/^(\d|Arrow(Up|Down)|Backspace|Delete)$/.test(ev.key) && dataInCorso?.el !== ev.target) dataInCorso = { el: ev.target, esegui: null };
  });
  main.addEventListener("focusout", (ev) => { if (dataInCorso?.el === ev.target) chiudiData(); });
  main.addEventListener("click", gestisci("azioni", "data-azione"));
  main.addEventListener("input", gestisci("input", "data-input"));
  main.addEventListener("change", gestisci("cambia", "data-cambia"));

  const clicCondivisione = async (ev) => {
    const b = ev.target.closest("[data-condivisione]");
    if (!b) return;
    if (b.dataset.condivisione === "riattiva") { await condivisione.riattiva(); disegna(true); }
    else ctx.vai("impostazioni");
  };
  $("#stato-condivisione").addEventListener("click", clicCondivisione);
  $("#banner-condivisione").addEventListener("click", clicCondivisione);
  // Arrivati dati mentre si scriveva in un campo: quando si esce dal campo (e non si è già in un altro) la pagina si aggiorna.
  document.addEventListener("focusout", () => setTimeout(() => {
    if (daAggiornare && ctx.pagina !== "registra" && !staScrivendo()) ridisegnaDaSolo(daAggiornare);
  }, 300));
  $("#menu").addEventListener("click", (ev) => {
    if (ev.target.closest("[data-annulla]")) { annulla().catch((e) => { console.error(e); toast("Non è stato possibile annullare: " + e.message); }); return; }
    const b = ev.target.closest("[data-pagina]");
    if (b) ctx.vai(b.dataset.pagina);
  });
  // Ctrl+Z (Cmd+Z sul Mac) fuori dai campi di testo: annulla l'ultima operazione (nei campi resta l'annulla del testo scritto)
  document.addEventListener("keydown", (ev) => {
    if (ev.key.toLowerCase() !== "z" || !(ev.ctrlKey || ev.metaKey) || ev.shiftKey || ev.altKey) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName ?? "") || document.activeElement?.isContentEditable) return;
    ev.preventDefault();
    annulla().catch((e) => { console.error(e); toast("Non è stato possibile annullare: " + e.message); });
  });
  $("#anno").addEventListener("change", (ev) => {
    ctx.scegliAnno(Number(ev.target.value));
    ctx.vai(ctx.pagina);
  });
}

/**
 * All'apertura Divisio mette a posto i numeri delle banche (vedi dominio/unisciBanche.js):
 * la stessa banca con due numeri (uno dai movimenti di UNIO, uno aggiunto in Divisio) si unisce sul numero di UNIO,
 * e le banche non in uso che nessuno usa spariscono. Si può annullare con «↶ Annulla».
 */
async function sistemaBanche(arch) {
  const unite = [];
  for (let giro = 0; giro < 10; giro++) {
    const [c] = banchePerUnire(arch.conti, arch.movimenti());
    if (!c) break;
    const u = unisciBanche({ conti: arch.conti, movimenti: arch.movimenti(), fatture: arch.fatture(),
      impostazioni: [...arch.impostazioniCon("banca:"), ...arch.impostazioniCon("formato-banca:")] }, c.da, c.verso, c.nome);
    await arch.salvaInsieme({ conti: u.conti, movimenti: u.movimenti, movimentiDaEliminare: u.movimentiDaEliminare, fatture: u.fatture, impostazioni: u.impostazioni,
      etichetta: `Unione delle banche ${c.da} e ${c.verso} in «${c.nome}» (${c.verso})` });
    unite.push(c);
  }
  for (const c of bancheInutili(arch.conti, arch.movimenti(), arch.fatture())) await arch.eliminaConto(c.codice);
  if (unite.length) toast(unite.map((c) => `«${c.nome}» aveva due numeri: ora usa solo quello di UNIO, ${c.verso} ✓`).join(" "));
}

async function avvia() {
  try {
    ctx.arch = await apriArchivio({ autore: locale.leggi("autore", "") });
  } catch (e) {
    console.error(e);
    $("#principale").innerHTML = `<div class="card errore"><h3>Divisio non riesce a salvare i dati in questo browser</h3>
      <p>Succede con le finestre "in incognito" o se il browser blocca i dati dei siti. Apra Divisio in una finestra normale di Chrome o Edge.</p>
      <p class="hint">${esc(e.message)}</p></div>`;
    return;
  }
  await sistemaBanche(ctx.arch).catch((e) => console.error("Sistemazione delle banche non riuscita", e));
  collega();
  ctx.arch.ascolta(aggiornaAnnulla);
  ctx.arch.ascoltaAltreFinestre(() => mostraDatiArrivati("dell'altra finestra"));
  ctx.vai("inizio");
  condivisione.inizializza(ctx, dopoCondivisione).catch((e) => { console.error(e); toast("Condivisione non disponibile: " + e.message); });
  // chiede al browser di non cancellare mai i dati da solo
  navigator.storage?.persist?.().catch(() => {});
  // funzionamento senza internet e installazione come app (solo da indirizzo sicuro, o in prova con ?app)
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.search.includes("app"))) {
    navigator.serviceWorker.register("./sw.js").catch((e) => console.warn("Service worker non attivo", e));
  }
}

avvia();
