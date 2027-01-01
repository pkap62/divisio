// Disegno dei grafici con HTML e CSS (nessuna libreria): si adattano da soli alla larghezza, anche sul telefono e in stampa.
// Le misure sono in percentuale della scala (dominio/grafici.js, «scala»). Passando sopra, toccando o con Tab si vedono le cifre esatte.

import { scala } from "../dominio/grafici.js";
import { esc, eur } from "./util.js";

/** Cifre tonde dell'asse: 200000 → "2.000 €". */
const euroTondi = (c) => eur(c).replace(/,00(?= €)/, "");
/** Con il segno meno tipografico, come negli elenchi. */
export const euroSegno = (c, piu = false) => `${c < 0 ? "−" : piu && c > 0 ? "+" : ""}${eur(Math.abs(c))}`;

/** Legenda: [{ nome, classe }]. Con una serie sola non serve: lo dice già il titolo. */
export const legenda = (serie, forma = "") => (serie.length < 2 ? "" : `<div class="legenda">${serie.map((s) => `<span><i class="segno ${forma} ${s.classe}"></i>${esc(s.nome)}</span>`).join("")}</div>`);

const suggerimento = (titolo, righe) => `data-sugg="${esc(JSON.stringify({ titolo, righe }))}" aria-label="${esc(`${titolo}: ${righe.map((r) => `${r.nome} ${r.valore}`).join("; ")}`)}"`;

/** Assi e righe di fondo comuni; dentro() disegna i segni con y(valore) = altezza in percentuale. */
function cornice({ classe = "", categorie, serie, descrizione, dentro }) {
  const { min, max, tacche } = scala(serie.flatMap((s) => s.valori));
  const y = (v) => ((v - min) / (max - min)) * 100;
  const larga = tacche.map(euroTondi).reduce((a, b) => (b.length > a.length ? b : a), "");
  return `<div class="grafico${classe}" role="group" aria-label="${esc(descrizione)}">
    <div class="asse-y" aria-hidden="true"><span class="misura">${larga}</span>${tacche.map((t) => `<span class="tacca" style="bottom:${y(t)}%">${euroTondi(t).replace("-", "−")}</span>`).join("")}</div>
    <div class="campo-grafico">${tacche.map((t) => `<i class="linea-fondo${t === 0 ? " zero" : ""}" style="bottom:${y(t)}%"></i>`).join("")}${dentro(y)}</div>
    <div class="asse-x" aria-hidden="true">${categorie.map((c) => `<span><span class="lungo">${esc(c.breve)}</span><span class="corto">${esc(c.minima ?? c.breve)}</span></span>`).join("")}</div>
  </div>`;
}

const fasce = (categorie, serie, contenuto = () => "") => `<div class="fasce">${categorie.map((c, i) =>
  `<div class="fascia" tabindex="0" role="img" ${suggerimento(c.nome, serie.map((s) => ({ nome: s.nome, classe: s.classe, valore: euroSegno(s.valori[i]) })))}>${contenuto(i)}</div>`).join("")}</div>`;

/** Colonne affiancate. categorie: [{ nome, breve, minima }]; serie: [{ nome, classe, valori }]. */
export const colonne = ({ categorie, serie, descrizione }) => legenda(serie) + cornice({ categorie, serie, descrizione,
  dentro: (y) => fasce(categorie, serie, (i) => serie.map((s) => {
    const v = s.valori[i], sotto = Math.min(y(0), y(v));
    return `<span class="posto">${v ? `<i class="colonna ${s.classe}${v < 0 ? " giu" : ""}" style="bottom:${sotto}%;height:${Math.abs(y(v) - y(0))}%"></i>` : ""}</span>`;
  }).join("")) });

/** Linee, una per serie; la prima ha la cifra scritta sull'ultimo punto. */
export const linee = ({ categorie, serie, descrizione }) => legenda(serie, "tratto") + cornice({ classe: " con-cifra", categorie, serie, descrizione,
  dentro: (y) => {
    const x = (i) => ((i + 0.5) / categorie.length) * 100, ultimo = categorie.length - 1, principale = serie[0];
    const alto = y(principale.valori[ultimo]);
    const sotto = ultimo > 0 && principale.valori[ultimo - 1] > principale.valori[ultimo] && alto > 15;   // se la linea scende la cifra va sotto, per non coprirla
    return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${[...serie].reverse().map((s) =>
      `<polyline class="${s.classe}" points="${s.valori.map((v, i) => `${x(i)},${100 - y(v)}`).join(" ")}"/>`).join("")}</svg>
      ${[...serie].reverse().flatMap((s) => s.valori.map((v, i) => `<i class="punto ${s.classe}" style="left:${x(i)}%;bottom:${y(v)}%"></i>`)).join("")}
      <span class="cifra${ultimo > 0 ? " a-destra" : ""}${sotto ? " sotto" : ""}" style="left:${x(ultimo)}%;bottom:${alto}%">${euroSegno(principale.valori[ultimo])}</span>
      ${fasce(categorie, serie)}`;
  } });

/**
 * Barre orizzontali, una riga per voce. righe: [{ nome, codice, valori: [..una per serie], nota }]; serie: [{ nome, classe }].
 * azione: se c'è, il nome è un pulsante (data-azione) con data-v = codice.
 */
export function barre({ righe, serie, azione = "", suggerimentoAzione = "" }) {
  const max = Math.max(1, ...righe.flatMap((r) => r.valori));
  return `${legenda(serie)}<div class="barre">${righe.map((r) => `<div class="riga-barre">
    <div class="nome-barre">${azione ? `<button type="button" class="nome-voce" data-azione="${azione}" data-v="${esc(r.codice)}" title="${esc(suggerimentoAzione)}">${esc(r.nome)}</button>` : `<b>${esc(r.nome)}</b>`}${r.sotto ? ` <span class="codice">${esc(r.sotto)}</span>` : ""}</div>
    <div class="coppia">${serie.map((s, i) => `<div class="pista"><i class="barra ${s.classe}" style="width:calc((100% - 7.5em) * ${Math.max(0, r.valori[i]) / max})"></i><span class="${s.classe === "prima" ? "seconda" : ""}"><span class="nascosto">${esc(s.nome)}: </span>${euroSegno(r.valori[i])}</span></div>`).join("")}</div>
    ${r.nota === undefined ? "" : `<div class="nota-barre">${esc(r.nota)}</div>`}</div>`).join("")}</div>`;
}

/** Le stesse cifre in tabella, da aprire. chiave: per ricordare se era aperta. */
export const tabella = (chiave, intestazioni, righe) => `<details class="numeri" data-chiave="${chiave}"><summary>Vedi i numeri in tabella</summary>
  <div class="scorri"><table><tr>${intestazioni.map((t, i) => `<th class="${i ? "n" : ""}">${esc(t)}</th>`).join("")}</tr>
  ${righe.map((r) => `<tr class="${r.totale ? "tot" : ""}">${r.celle.map((c, i) => `<td class="${i ? "n" : ""}">${typeof c === "number" ? euroSegno(c) : esc(c)}</td>`).join("")}</tr>`).join("")}</table></div></details>`;

let attuale = null;
/** Riquadro con le cifre esatte: segue il puntatore, e con la tastiera sta sopra la colonna scelta. */
export function attivaSuggerimenti(radice) {
  const box = document.createElement("div");
  box.className = "suggerimento";
  box.hidden = true;
  box.setAttribute("aria-hidden", "true");   // chi usa un lettore di schermo sente già le stesse cifre
  radice.append(box);
  const mostra = (el, x, y) => {
    const { titolo, righe } = JSON.parse(el.dataset.sugg);
    const t = document.createElement("div");
    t.className = "titolo";
    t.textContent = titolo;
    box.replaceChildren(t, ...righe.map((r) => {
      const d = document.createElement("div"), segno = document.createElement("i"), b = document.createElement("b"), nome = document.createElement("span");
      segno.className = `segno tratto ${r.classe}`;
      b.textContent = r.valore;
      nome.textContent = r.nome;
      d.append(segno, b, nome);
      return d;
    }));
    box.hidden = false;
    const q = box.getBoundingClientRect();
    box.style.left = `${Math.max(8, Math.min(x + 14, window.innerWidth - q.width - 8))}px`;
    box.style.top = `${y - q.height - 12 < 8 ? y + 18 : y - q.height - 12}px`;
  };
  const nascondi = () => { box.hidden = true; };
  const fascia = (ev) => ev.target.closest?.("[data-sugg]");
  const colPuntatore = (ev) => { const el = fascia(ev); if (el) mostra(el, ev.clientX, ev.clientY); else nascondi(); };
  radice.addEventListener("pointermove", colPuntatore);
  radice.addEventListener("pointerdown", colPuntatore);
  radice.addEventListener("pointerleave", (ev) => { if (ev.pointerType === "mouse") nascondi(); });
  radice.addEventListener("focusin", (ev) => {
    const el = fascia(ev);
    if (!el || !el.matches(":focus-visible")) return;
    const q = el.getBoundingClientRect();
    mostra(el, q.left + q.width / 2, q.top + 40);
  });
  radice.addEventListener("focusout", nascondi);
  attuale?.abort();   // la pagina è stata ridisegnata: si toglie l'ascolto di prima
  attuale = new AbortController();
  window.addEventListener("scroll", nascondi, { passive: true, signal: attuale.signal });
}
