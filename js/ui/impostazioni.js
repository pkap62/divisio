// Pagina "Impostazioni": copia di sicurezza, saldi di apertura, dati della parrocchia, piano dei conti.

import { creaBackup, leggiBackup, datiPerRipristino } from "../dominio/backup.js";
import { scritturaApertura, CONTO_PATRIMONIO } from "../dominio/scritture.js";
import { parseEuro, formatDecimale } from "../dominio/importi.js";
import { GRUPPI, VOCI, isCassaBanca, casseInOrdine, prossimoCodiceCassa, crescInDare, tipoDi, nuovoCodiceSottoconto, voce, gruppo, contiUsati } from "../dominio/piano.js";
import { causaliPer, libera, causaliDelleGestioni } from "../dominio/causali.js";
import { esc, eur, oggiISO, scarica, toast, locale, opzioniConti, $ } from "./util.js";
import { vistaCard as cardCondivisione, azioni as azioniCondivisione, condivisioneImpostata } from "./condivisione.js";
import { teatro, gestioni, registraFatture, CHIAVE_REGISTRA } from "./fatture.js";
import { nuovoCodice, nomeGestione, CONTO_TEATRO } from "../dominio/gestioni.js";
import { apriRiquadro as apriCaricaUNIO } from "./importa.js";
import { VERSIONE } from "../versione.js";
import { conDettato, CHIAVE_DETTATO } from "./registra.js";
import { stessaBanca, unisciBanche } from "../dominio/unisciBanche.js";
import { ripartiDaZero, GRUPPI_IMPOSTAZIONI } from "../dominio/azzera.js";
import { pulisciSigla, problemaSigla } from "../dominio/sigle.js";
import { tornaDaPagare } from "../dominio/scadenzario.js";
import { percentualeContributo } from "../dominio/rendiconto.js";

// Cestino rosso per eliminare un sottoconto (disegnato qui, senza file in più)
const ICONA_CESTINO = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`;

/* ---------- cassa e banche ---------- */
// La cassa è sempre presente e non si toglie; banche (e PayPal) si aggiungono, si rinominano e si tolgono.
// Nessun numero è fissato prima: come in UNIO, la banca prende un numero quando si sceglie, quello dopo l'ultima
// (oppure quello che la stessa banca ha già nei movimenti caricati da UNIO). Una banca mai usata, tolta, sparisce.
// Negli elenchi compaiono sempre in ordine di numero, cioè nell'ordine in cui sono state scelte (vedi casseInOrdine).
// «Togli» su una banca con movimenti: se è la stessa banca entrata due volte, i movimenti passano all'altro numero e questo sparisce.
const CASSA = "A02-01-01";
const VOCE_CASSE = "A02-01";
// Banche proposte (prima quelle con più sportelli in provincia di Firenze); si può sempre scrivere un altro nome.
const BANCHE_PROPOSTE = [
  "Intesa Sanpaolo", "UniCredit", "Monte dei Paschi di Siena", "Banco BPM", "BPER Banca", "BNL BNP Paribas",
  "Crédit Agricole Italia", "ChiantiBanca", "Banca Cambiano 1884", "Banco Fiorentino", "Banca di Pontassieve",
  "Banca Alta Toscana", "Banca Valdarno (Credito Cooperativo Valdarno Fiorentino)", "Banca Etica", "Banca Popolare di Sondrio",
  "Credem", "Banca Sella", "Deutsche Bank", "Fineco", "Banca Mediolanum", "BancoPosta (Poste Italiane)", "PayPal", "Satispay",
];
const stessoNome = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

function cardBanche(arch) {
  const tutti = casseInOrdine(arch.conti.values()).filter((c) => c.codice !== CASSA);
  const inUso = tutti.filter((c) => c.attivo !== false);
  const tolti = tutti.filter((c) => c.attivo === false);
  const proposte = BANCHE_PROPOSTE.filter((n) => !inUso.some((c) => stessoNome(c.nome, n)));
  return `
  <div class="card" id="cassa-banche"><h3>Cassa e banche</h3>
    <p class="hint">Dove stanno i soldi della parrocchia. La <b>cassa</b> c'è sempre; poi aggiunga una riga per ogni banca o conto di appoggio
      (anche <b>PayPal</b>, se lo usa). Compariranno nelle registrazioni, nei saldi di apertura e nella pagina Per UNIO.</p>
    <p class="hint">Come in UNIO, il numero segue l'ordine in cui le banche vengono scelte: la prima A02-01-02, poi A02-01-03 e così via.
      Se in UNIO la stessa banca ha un altro numero, quando carica i movimenti da UNIO Divisio prende quello di UNIO.</p>
    <div class="sottoconto"><span class="codice">${CASSA}</span><b class="spazio">${esc(arch.nomeConto(CASSA))}</b><span class="hint">sempre presente</span></div>
    ${inUso.map((c) => `<div class="sottoconto"><span class="codice">${c.codice}</span>
      <input type="text" value="${esc(c.nome)}" data-cambia="rinomina" data-codice="${c.codice}" aria-label="Nome della banca ${c.codice}">
      <button class="btn sec piccolo" data-azione="bancaTogli" data-codice="${c.codice}">Togli</button></div>
      ${togli?.codice === c.codice ? riquadroTogli(arch, c, inUso) : ""}`).join("")}
    ${inUso.length ? "" : `<p class="hint">Nessuna banca: per ora si usa solo la cassa.</p>`}
    <div class="riga" style="margin-top:12px">
      <input type="text" id="banca-nuova" list="banche-proposte" placeholder="Scelga dall'elenco o scriva il nome della banca" style="max-width:360px" aria-label="Nuova banca">
      <datalist id="banche-proposte">${proposte.map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
      <button class="btn sec" data-azione="bancaAggiungi">+ Aggiungi</button>
    </div>
    ${tolti.length ? `<p class="hint">Non più in uso (i movimenti già registrati restano): ${tolti.map((c) =>
      `${esc(c.nome)} <span class="codice">${c.codice}</span> <button class="btn sec piccolo" data-azione="bancaRimetti" data-codice="${c.codice}">Rimetti in uso</button>`).join(" ")}</p>` : ""}
  </div>`;
}

// «Togli» su una banca che ha movimenti: { codice, verso } (verso = la stessa banca con l'altro numero, "" se è un'altra banca).
let togli = null;
const usoBanca = (arch, codice) => ({
  movimenti: arch.movimenti().filter((m) => !m.eliminato && m.righe.some((r) => r.conto === codice)).length,
  fatture: arch.fatture().filter((f) => !f.eliminato && f.rate.some((r) => r.cassa === codice)).length,
});

function riquadroTogli(arch, c, inUso) {
  const u = usoBanca(arch, c.codice);
  const altre = inUso.filter((b) => b.codice !== c.codice);
  const uso = [u.movimenti ? `${u.movimenti} ${u.movimenti === 1 ? "movimento" : "movimenti"}` : "", u.fatture ? `${u.fatture} ${u.fatture === 1 ? "fattura pagata" : "fatture pagate"}` : ""].filter(Boolean).join(" e ");
  const verso = altre.find((b) => b.codice === togli.verso);
  return `<div class="card evidenza" style="margin:8px 0 12px 8px">
    <p>«${esc(c.nome)}» (${c.codice}) ha ${uso}.</p>
    ${altre.length ? `<label class="campo" for="togli-verso">È la stessa banca di un'altra riga dell'elenco?</label>
      <select id="togli-verso" data-cambia="togliVerso" style="max-width:360px">
        <option value="">No, è un'altra banca</option>
        ${altre.map((b) => `<option value="${b.codice}" ${b.codice === togli.verso ? "selected" : ""}>Sì, è «${esc(b.nome)}» (${b.codice})</option>`).join("")}
      </select>` : ""}
    ${verso ? `<p class="hint">I movimenti passano a «${esc(verso.nome)}» (${verso.codice}) e il numero ${c.codice} sparisce da tutto Divisio.
        Gli spostamenti fra le due diventano inutili e si cancellano. Si può annullare con «↶ Annulla».</p>`
      : `<p class="hint">Non comparirà più tra le scelte, ma i movimenti già registrati restano su ${c.codice}. Si può rimettere in uso quando si vuole.</p>`}
    <div class="riga-bottoni">${verso
      ? `<button class="btn" data-azione="togliUnisci">Sposta i movimenti su ${verso.codice} e togli ${c.codice}</button>`
      : `<button class="btn" data-azione="togliSpegni">Togli dall'elenco</button>`}
      <button class="btn sec" data-azione="togliChiudi">Annulla</button></div>
  </div>`;
}

// Nel piano dei conti, "A02-01 Cassa e Conti Correnti" mostra esattamente quello che c'è in «Cassa e banche»:
// stesso ordine, stessi nomi, prima quelle in uso e poi quelle non più in uso. Solo da vedere: si cambia di sopra.
function vocePianoCasse(arch, v) {
  const tutti = casseInOrdine(arch.conti.values());
  const riga = (c, nota) => `<div class="sottoconto ${c.attivo === false ? "spento" : ""}"><span class="codice">${c.codice}</span>
    <b class="spazio">${esc(c.nome)}</b><span class="hint">${nota}</span></div>`;
  return `<div class="voce-piano"><div class="riga"><b class="spazio">${v.codice} ${esc(v.nome)}</b>
      <button class="btn sec piccolo" data-azione="vaiCasseBanche">Cambia in «Cassa e banche»</button></div>
    ${tutti.filter((c) => c.attivo !== false).map((c) => riga(c, c.codice === CASSA ? "sempre presente" : "")).join("")}
    ${tutti.filter((c) => c.attivo === false).map((c) => riga(c, "non più in uso")).join("")}
  </div>`;
}

/* ---------- ripartire da zero ---------- */
// Scelte del riquadro "Ripartire da zero" (null = riquadro chiuso). I fornitori ricordati restano, se non si sceglie altrimenti.
let riparti = null;
const nuoveScelte = () => ({ movimenti: true, fatture: true, unio: true, previsioni: true, ricordati: false, capito: false });
const datiRiparti = (arch) => ({ movimenti: arch.movimenti(), fatture: arch.fatture(), impostazioni: arch.impostazioniCon("") });

function cardRiparti(arch) {
  if (!riparti) {
    return `<div class="card solo-schermo"><details data-chiave="riparti"><summary>Ripartire da zero</summary>
      <p>Cancella da Divisio i movimenti di <b>tutti gli anni</b> e le fatture dello scadenzario, per ricominciare da capo
        (per esempio dopo le prove). Restano i dati della parrocchia, cassa e banche, piano dei conti e impostazioni. In UNIO non cambia nulla.</p>
      <p class="hint">Per cancellare solo un anno: Movimenti → «Azzera i movimenti del …». Solo le fatture: Scadenzario → «Azzera lo scadenzario».</p>
      <button class="btn pericolo" data-azione="apriRiparti">Ripartire da zero…</button></details></div>`;
  }
  const d = datiRiparti(arch);
  const conta = (g) => d.impostazioni.filter((i) => GRUPPI_IMPOSTAZIONI[g].vale(i.chiave)).length;
  const n = (k, uno, molti) => (k === 1 ? `1 ${uno}` : `${k} ${molti}`);
  const voci = [
    ["movimenti", `Movimenti di tutti gli anni, anche i saldi di apertura (${n(d.movimenti.length, "movimento", "movimenti")})`],
    ["fatture", `Fatture dello scadenzario (${n(d.fatture.length, "fattura", "fatture")})`],
    ["unio", `Importazioni segnate per UNIO e segni «Rendiconto inviato» (${conta("unio")})`],
    ["previsioni", `Bilanci di previsione (${conta("previsioni")})`],
    ["ricordati", `Fornitori e nomi ricordati: voci proposte, PDF, estratti conto (${conta("ricordati")}). Se li tiene, Divisio continuerà a proporre le scelte già fatte.`],
  ];
  const niente = !voci.some(([k]) => riparti[k]);
  return `<div class="card evidenza solo-schermo" id="riparti"><h3>Ripartire da zero</h3>
    <p>Scelga cosa cancellare da Divisio:</p>
    ${voci.map(([k, testo]) => `<label class="spunta-riga"><input type="checkbox" class="spunta-grande" data-cambia="ripartiScelta" data-k="${k}" ${riparti[k] ? "checked" : ""}> ${esc(testo)}</label>`).join("")}
    ${riparti.fatture && !riparti.movimenti ? `<div class="nota">Le uscite delle fatture già pagate restano in contabilità come movimenti normali.</div>` : ""}
    ${riparti.movimenti && !riparti.fatture ? `<div class="nota">Le fatture restano; quelle pagate tornano «da saldare», perché la loro uscita viene cancellata.</div>` : ""}
    <div class="avviso">Restano sempre: dati della parrocchia, cassa e banche, piano dei conti, impostazioni e collegamento per lavorare insieme.
      Se Divisio è condiviso, quello che cancella sparisce anche dagli altri computer.</div>
    <p>Prima di cancellare, Divisio scarica una <b>copia di sicurezza</b> (cartella Download): con quella, o subito con «↶ Annulla», si torna indietro.</p>
    <label class="spunta-riga"><input type="checkbox" class="spunta-grande" data-cambia="ripartiCapito" ${riparti.capito ? "checked" : ""}> Ho capito: questi dati verranno cancellati da Divisio</label>
    <div class="riga-bottoni"><button class="btn pericolo" data-azione="confermaRiparti" ${riparti.capito && !niente ? "" : "disabled"}>Cancella e riparti da zero</button>
      <button class="btn sec" data-azione="chiudiRiparti">Annulla</button></div>
  </div>`;
}

/* ---------- detta registrazione (facoltativa, spenta all'inizio) ---------- */
function cardDettato(arch) {
  const attivo = conDettato(arch);
  return `<div class="card"><h3>Detta registrazione (a voce)</h3>
    <p class="hint">Nella pagina Registra compare il pulsante «🎤 Detta registrazione»: si dice per esempio «uscita di 150 euro a Rossi per manutenzione tetto, oggi»
      e Divisio riempie il modulo (tipo, data, importo, voce, descrizione). <b>Non registra niente da solo</b>: si controlla e si preme «Conferma».
      Se non è sicuro della voce o dell'importo, lascia il campo vuoto e lo segnala. L'inserimento a mano resta sempre com'è.</p>
    <label class="spunta-riga"><input type="checkbox" class="spunta-grande" data-cambia="dettatoAttivo" ${attivo ? "checked" : ""}>
      Nella pagina Registra mostra «Detta registrazione»</label>
    <div class="avviso piccola">Per trasformare la voce in testo Divisio usa il dettato del browser: in <b>Chrome la voce viene inviata ai server di Google</b>
      (in Edge a quelli di Microsoft) per essere trascritta, e serve internet. I dati della contabilità non vengono inviati.<br>
      <b>Se non vuole che quello che dice passi da server su internet, non accenda questa funzione.</b>
      L'inserimento a mano in Registra funziona come sempre, senza nessun invio.</div>
  </div>`;
}

/* ---------- causale come in UNIO (facoltativa, spenta all'inizio) ---------- */
function cardCausale(arch) {
  const attiva = Boolean(arch.impostazione("causale-unio", false));
  return `<div class="card"><h3>Causale come in UNIO</h3>
    <p class="hint">In UNIO ogni registrazione ha tre testi: la <b>causale</b> (sullo schermo di UNIO si chiama «Tipologia operazione», es. «Offerte per Sacramenti»),
      il <b>commento</b> («Descrizione», es. «Offerte funerali novembre») e il <b>commento di riga</b> («Descrizione dettaglio», es. «Esequie Mario Rossi»).
      Divisio ha sempre la descrizione e il dettaglio di ogni riga; la causale è facoltativa.</p>
    <label class="spunta-riga"><input type="checkbox" class="spunta-grande" data-cambia="causaleAttiva" ${attiva ? "checked" : ""}>
      Nella pagina Registra mostra anche la causale</label>
    ${attiva ? `<p class="hint">In Registra si sceglie la causale dall'elenco della Diocesi, come in UNIO: poi l'elenco delle voci mostra <b>solo le voci di quella causale</b>
      (es. «EOO · Offerte ordinarie» → benedizioni, lumi votivi, offerte diverse…). Con «nessuna causale» si vedono tutte le voci.
      Se si sceglie prima la voce, Divisio propone la causale (prima quella già usata per quella voce, anche nei movimenti caricati da UNIO).
      La causale compare nei Dettagli dei movimenti, nella ricerca e nel file CSV.</p>
      ${elencoCausali(arch)}` : ""}
  </div>`;
}

// Elenco delle causali con le loro voci, solo da vedere: le causali le decide la Diocesi (in UNIO la parrocchia non le può cambiare).
function elencoCausali(arch) {
  const nome = (k) => (k.length === 3 ? gruppo(k)?.nome : k.length === 6 ? voce(k)?.nome : arch.nomeConto(k)) ?? k;
  const voci = (c) => {
    if (c.modo === "spostamento") return "cassa e banche";
    if (libera(c)) return "tutti i conti";
    const v = [...c.voci, ...c.extra].map((k) => `${esc(nome(k))} <span class="codice">${k}</span>`).join(", ");
    return c.modo === "pd" ? v : `${v} + cassa o banca`;
  };
  const tutte = causaliPer("pd");
  const diGestioni = tutte.filter((c) => c.gestione).length;
  return `<details data-chiave="elenco-causali"><summary>Vedi le causali e le loro voci (${tutte.length})</summary>
    <p class="hint">Sono le causali della Diocesi di Firenze, come in UNIO. ${diGestioni
      ? "In fondo ci sono anche quelle delle gestioni a parte, scritte nel riquadro «Gestioni a parte»: in Divisio hanno anche la cassa e le banche." : ""}
      Quelle segnate «solo partita doppia» si usano con «Sono pratico: usa la partita doppia».</p>
    <div class="scorri"><table class="righe"><tr><th>Causale</th><th>Tipo</th><th>Voci</th></tr>
      ${tutte.map((c) => `<tr><td><b>${esc(c.codice)}</b> · ${esc(c.descr)}</td><td>${esc(c.tipologia)}${c.modo === "pd" ? " <span class=\"hint\">(solo partita doppia)</span>" : ""}</td><td>${voci(c)}</td></tr>`).join("")}
    </table></div></details>`;
}

/* ---------- scadenzario: registrare le fatture saldate in contabilità (facoltativo, spento per tutti all'inizio) ---------- */
function cardRegistraFatture(arch) {
  const attiva = registraFatture(arch);
  return `<div class="card"><h3>Scadenzario: registrare le fatture in contabilità</h3>
    <p class="hint">Lo Scadenzario serve prima di tutto ad avvisare quando le fatture scadono: si clicca «Da saldare» e la fattura diventa «Saldata».
      Così, però, in contabilità non entra nulla: l'uscita si registra a parte (in Registra, o dalla pagina Banca).</p>
    <label class="spunta-riga"><input type="checkbox" class="spunta-grande" data-cambia="registraFatture" ${attiva ? "checked" : ""}>
      Dopo che una fattura è saldata, permettimi di registrarla in contabilità</label>
    ${attiva ? `<p class="hint">Sotto ogni fattura «Saldata» compare il pulsante <b>«Registra in contabilità…»</b>: si scelgono la cassa o la banca e la voce di spesa
      (Divisio la propone e la ricorda per ogni fornitore), si vede cosa verrà registrato e si conferma. Si può farlo subito o più avanti.</p>` : ""}
  </div>`;
}

/* ---------- gestioni a parte (facoltativo, spento per tutti all'inizio) ---------- */
function cardTeatro(arch) {
  const t = teatro(arch);
  const gs = gestioni(arch);
  const usati = new Set(gs.map((g) => g.conto));
  const altriPassivi = arch.contiAttivi().concat([...arch.conti.values()].filter((c) => c.attivo === false))
    .filter((c) => /^P\d/.test(c.codice) && !usati.has(c.codice)).sort((a, b) => a.codice.localeCompare(b.codice));
  const voceEntrata = (g, i) => `<select data-cambia="gestioneVoce" data-i="${i}" aria-label="Voce di entrata per l'utile">${opzioniConti(arch.contiAttivi(), { tipi: ["E"], selezionato: g.voce, vuota: "— non ancora scelta —" })}</select>`;
  const voceUscita = (g, i) => `<select data-cambia="gestionePerdita" data-i="${i}" aria-label="Voce di uscita per la perdita">${opzioniConti(arch.contiAttivi(), { tipi: ["U"], selezionato: g.perdita, vuota: "— non ancora scelta —" })}</select>`;
  // «Crea una voce nuova»: tipo "voce" (entrata, per l'utile) o "perdita" (uscita, per la perdita)
  const creaVoce = (g, i, tipo) => {
    const utile = tipo === "voce";
    return `<details ${g[tipo] ? "" : "open"}><summary>Crea una voce nuova ${utile ? "di entrata (utile)" : "di uscita (perdita)"}</summary>
      <div class="griglia g2">
        <div><label class="campo" for="gv-${tipo}-${i}">Dentro la voce del Rendiconto</label>
          <select id="gv-${tipo}-${i}"><option value="">— scelga —</option>${vociDelTipo(utile ? "E" : "U")}</select></div>
        <div><label class="campo" for="gn-${tipo}-${i}">Nome della voce nuova</label>
          <input id="gn-${tipo}-${i}" type="text" value="${esc(`${utile ? "Ricavi" : "Perdita"} gestione ${g.nome.toLowerCase()}`)}"></div>
      </div>
      <p class="hint">Divisio le dà il primo numero libero dentro la voce scelta e la sceglie per questa gestione.</p>
      <div class="riga-bottoni stretta"><button class="btn sec piccolo" data-azione="creaVoceGestione" data-tipo="${tipo}" data-i="${i}">Crea la voce</button></div>
    </details>`;
  };
  return `<div class="card"><h3>Gestioni a parte</h3>
    <p class="hint">Solo per le parrocchie che hanno attività con conti propri, per esempio un <b>teatro</b>, un cinema o i <b>campi scuola</b>.
      Se non serve, la lasci spenta: non comparirà da nessuna parte.</p>
    <label class="spunta-riga"><input type="checkbox" class="spunta-grande" data-cambia="teatroAttivo" ${t.attivo ? "checked" : ""}>
      Ci sono gestioni a parte</label>
    ${t.attivo ? `<p>Come funziona:</p>
      <ol class="passi">
        <li>Ogni gestione ha <b>un conto suo</b> (per esempio «Gestione teatro», fra i Debiti diversi). Spese e incassi della gestione vanno lì:
          <b>non sono uscite né entrate della parrocchia</b>, anche se passano dalla cassa o dalla banca della parrocchia.</li>
        <li>Per ogni fattura (e per ogni movimento della banca) Divisio chiede di chi è: <b>della parrocchia</b>, <b>della gestione</b>
          oppure <b>al 50%</b> (metà fra le uscite della parrocchia, metà nel conto della gestione). Ricorda la scelta per ogni fornitore.</li>
        <li>A <b>fine anno</b>, nella pagina Rendiconto, si scrivono ricavi e costi della gestione: <b>solo la differenza</b>
          entra nel Rendiconto della parrocchia: se è un <b>utile</b> fra le entrate, se è una <b>perdita</b> fra le uscite,
          nelle due voci scelte qui sotto.</li>
      </ol>
      <p class="hint">Quali voci usare lo dice l'Economato. Se nel piano dei conti non ci sono,
        le può creare qui, con «Crea una voce nuova». Lo stesso conto e le stesse voci devono esserci anche in UNIO, con lo stesso codice:
        se in UNIO li ha già creati con un numero diverso, li aggiunga qui in «Piano dei conti» con quel numero e poi li scelga.</p>
      ${gs.map((g, i) => `<div class="voce-carico">
        <div class="griglia g2">
          <div><label class="campo" for="g-nome-${i}">Nome della gestione</label>
            <input id="g-nome-${i}" type="text" value="${esc(g.nome)}" data-cambia="gestioneNome" data-i="${i}"></div>
          <div><label class="campo">Conto della gestione</label>
            <div class="riga"><input type="text" value="${esc(arch.nomeConto(g.conto))}" data-cambia="rinomina" data-codice="${esc(g.conto)}" aria-label="Nome del conto ${esc(g.conto)}">
              <span class="codice">${esc(g.conto)}</span></div></div>
          <div><label class="campo">Se a fine anno c'è un utile: voce di entrata</label>${voceEntrata(g, i)}
            ${g.voce ? `<div class="hint">${spiegaContributo(g.voce)}</div>` : ""}</div>
          <div><label class="campo">Se a fine anno c'è una perdita: voce di uscita</label>${voceUscita(g, i)}</div>
          <div><label class="campo" for="g-parole-${i}">Parole che la indicano nelle fatture (facoltativo)</label>
            <input id="g-parole-${i}" type="text" value="${esc(g.parole.join(", "))}" placeholder="es. Sala della Comunità, teatro" data-cambia="gestioneParole" data-i="${i}"></div>
        </div>
        <details ${g.causali.entrata.codice || g.causali.uscita.codice ? "open" : ""}><summary>Causali in UNIO per questa gestione (facoltativo)</summary>
          <p class="hint">Solo se in UNIO ha creato delle causali apposta per questa gestione (per esempio per il teatro «ETE – Entrate Teatro»
            e «UTE – Uscite Teatro»): le scriva qui uguali, codice e nome. In Registra compariranno fra le causali, con il conto della gestione, la cassa e le banche.</p>
          ${[["entrata", "Per gli incassi"], ["uscita", "Per le spese"]].map(([modo, titolo]) => `<div class="griglia g2">
            <div><label class="campo" for="gc-${modo}-c-${i}">${titolo}: codice</label>
              <input id="gc-${modo}-c-${i}" type="text" maxlength="8" value="${esc(g.causali[modo].codice)}" placeholder="es. ${modo === "entrata" ? "ECS" : "UCS"}" data-cambia="gestioneCausale" data-i="${i}" data-modo="${modo}" data-campo="codice"></div>
            <div><label class="campo" for="gc-${modo}-d-${i}">${titolo}: nome</label>
              <input id="gc-${modo}-d-${i}" type="text" value="${esc(g.causali[modo].descr)}" placeholder="es. ${modo === "entrata" ? "Entrate" : "Uscite"} ${esc(g.nome.toLowerCase())}" data-cambia="gestioneCausale" data-i="${i}" data-modo="${modo}" data-campo="descr"></div>
          </div>`).join("")}
        </details>
        ${g.voce ? "" : `<div class="avviso piccola">Manca la voce di entrata: senza, a fine anno un utile non si può registrare.</div>`}
        ${g.perdita ? "" : `<div class="avviso piccola">Manca la voce di uscita: senza, a fine anno una perdita non si può registrare.</div>`}
        ${creaVoce(g, i, "voce")}
        ${creaVoce(g, i, "perdita")}
        <div class="riga-bottoni stretta"><button class="btn sec piccolo" data-azione="togliGestione" data-i="${i}">Togli dall'elenco</button></div>
      </div>`).join("") || `<p class="hint">Nessuna gestione: ne aggiunga una qui sotto.</p>`}
      <h4>Aggiungi una gestione</h4>
      <div class="griglia g2">
        <div><label class="campo" for="g-nuova">Nome</label><input id="g-nuova" type="text" placeholder="es. Campi scuola"></div>
        <div><label class="campo" for="g-conto">Conto</label><select id="g-conto">
          <option value="">Nuovo conto «Gestione …» fra i Debiti diversi (${esc(nuovoCodice(arch.conti))})</option>
          ${altriPassivi.map((c) => `<option value="${c.codice}">${esc(c.nome)} (${c.codice})</option>`).join("")}</select></div>
      </div>
      <p class="hint">Il conto nuovo prende il primo numero libero: se in UNIO ha un numero diverso, scelga quello di UNIO dopo averlo aggiunto in Piano dei conti.</p>
      <div class="riga-bottoni stretta"><button class="btn piccolo" data-azione="aggiungiGestione">Aggiungi la gestione</button></div>` : ""}
  </div>`;
}

/** Le voci del Rendiconto di un tipo (E o U); per le entrate anche la percentuale del contributo diocesano. */
const vociDelTipo = (tipo) => VOCI.filter((v) => v.tipo === tipo).map((v) => {
  const p = percentualeContributo(v.codice);
  return `<option value="${v.codice}">${v.codice} ${esc(v.nome)}${tipo === "E" ? ` — ${p ? `entra nel ${p}%` : "fuori dal contributo"}` : ""}</option>`;
}).join("");
/** Frase sul contributo diocesano per un sottoconto di entrata. */
function spiegaContributo(codice) {
  const p = percentualeContributo(codice);
  return p ? `Questa voce entra nel calcolo del ${p}% per il Fondo Comune Diocesano.` : "Questa voce non entra nel calcolo del contributo diocesano.";
}

/** Salva l'elenco delle gestioni a parte. */
const salvaGestioni = (ctx, elenco, etichetta) => ctx.arch.salvaImpostazione("gestioni", elenco, { etichetta });
/** Cambia un dato della gestione n. data-i dell'elemento. */
async function cambiaGestione(ctx, el, cambi) {
  const elenco = gestioni(ctx.arch).map((g, i) => (i === Number(el.dataset.i) ? { ...g, ...cambi } : g));
  await salvaGestioni(ctx, elenco, "Modifica di una gestione a parte");
  toast("Salvato ✓");
}

const CAMPI_PARROCCHIA = [
  ["nome", "Nome della parrocchia"], ["icsc", "Codice ICSC"], ["indirizzo", "Indirizzo"], ["comune", "Comune"],
  ["provincia", "Provincia"], ["codiceFiscale", "Codice fiscale"], ["telefono", "Telefono"], ["email", "E-mail"],
  ["parroco", "Parroco"], ["parrocoDal", "Parroco dal"],
];

/* ---------- saldi di apertura (modulo in compilazione) ---------- */
let AP = null;   // { anno, casse: {codice: testo}, altre: [{conto, importo}] }

function preparaApertura(ctx) {
  const m = ctx.arch.movimento(`apertura-${ctx.anno}`);
  const naturale = (r) => (crescInDare(r.conto) ? r.dare - r.avere : r.avere - r.dare);
  AP = { anno: ctx.anno, casse: {}, altre: [] };
  for (const r of m?.righe ?? []) {
    if (r.conto === CONTO_PATRIMONIO) continue;
    if (isCassaBanca(r.conto)) AP.casse[r.conto] = formatDecimale(naturale(r));
    else AP.altre.push({ conto: r.conto, importo: formatDecimale(naturale(r)) });
  }
}

function vociApertura() {
  return [...Object.entries(AP.casse).map(([conto, t]) => ({ conto, importo: parseEuro(t) })),
          ...AP.altre.filter((x) => x.conto).map((x) => ({ conto: x.conto, importo: parseEuro(x.importo) }))];
}

function riepilogoApertura() {
  const voci = vociApertura();
  if (voci.some((v) => Number.isNaN(v.importo))) return `<div class="errore">C'è un importo non valido.</div>`;
  const pat = scritturaApertura(voci).find((r) => r.conto === CONTO_PATRIMONIO);
  const valore = pat ? pat.avere - pat.dare : 0;
  return `<div class="nota">Patrimonio netto calcolato da Divisio: <b>${eur(valore)}</b></div>`;
}

export function prepara(ctx) { preparaApertura(ctx); }

export function vista(ctx) {
  const { arch, anno } = ctx;
  if (!AP || AP.anno !== anno) preparaApertura(ctx);
  const par = arch.impostazione("parrocchia", {});
  const casse = casseInOrdine(arch.contiAttivi());
  const ultimaCopia = locale.leggi("ultimaCopia", null);
  const altriConti = arch.contiAttivi();
  const usati = contiUsati(arch.movimenti());   // sottoconti usati da movimenti (di tutti gli anni): non si possono eliminare

  return `
  <h2>Impostazioni</h2>
  <p class="lead">Copie di sicurezza, saldi iniziali, dati della parrocchia e piano dei conti.</p>

  <div class="card"><h3>Copia di sicurezza</h3>
    <p>Salvi spesso una copia su file, per esempio su una chiavetta o in una cartella di Google Drive. Se il computer si rompe, con quel file si riparte.</p>
    <p class="hint">${ultimaCopia ? `Ultima copia da questo computer: ${new Date(ultimaCopia).toLocaleString("it-IT")}` : "Da questo computer non è ancora stata fatta nessuna copia."}</p>
    <div class="riga-bottoni"><button class="btn" data-azione="salvaCopia">Salva una copia su file</button>
      <label class="btn sec">Ripristina da file…<input type="file" accept=".json,application/json" hidden data-cambia="ripristina"></label></div>
  </div>

  ${cardCondivisione()}

  ${cardBanche(arch)}

  <div class="card"><h3>Saldi di apertura al 1° gennaio ${anno}</h3>
    <p class="hint">Quanto c'era davvero in cassa e in banca all'inizio dell'anno, ed eventuali collette, crediti o debiti rimasti dall'anno prima.
      Si possono inserire o correggere anche più avanti: i conti si aggiornano da soli. Per una banca "in rosso" scriva il segno meno.</p>
    <div class="griglia g4">${casse.map((c) => `<div><label class="campo" for="ap-${c.codice}">${esc(c.nome)}</label>
      <input id="ap-${c.codice}" type="text" inputmode="decimal" placeholder="0,00" value="${esc(AP.casse[c.codice] ?? "")}" data-input="apCassa" data-conto="${c.codice}"></div>`).join("")}</div>
    ${AP.altre.length ? `<table class="pd"><tr><th>Altro (collette da versare, crediti, debiti…)</th><th class="n">Importo</th><th></th></tr>
      ${AP.altre.map((x, i) => `<tr><td><select data-cambia="apConto" data-i="${i}" aria-label="Conto">${opzioniConti(altriConti, { tipi: ["PG", "A", "P"], escludi: (c) => isCassaBanca(c) || tipoDi(c) === "PAT", selezionato: x.conto, vuota: "— scegli —" })}</select></td>
        <td><input type="text" inputmode="decimal" class="n" value="${esc(x.importo)}" data-input="apImporto" data-i="${i}" aria-label="Importo"></td>
        <td><button class="btn pericolo piccolo" data-azione="apTogli" data-i="${i}" aria-label="Togli">✕</button></td></tr>`).join("")}</table>` : ""}
    <button class="btn sec piccolo" data-azione="apAggiungi">+ Aggiungi collette, crediti o debiti</button>
    <div id="ap-riepilogo">${riepilogoApertura()}</div>
    <div class="riga-bottoni"><button class="btn" data-azione="apSalva">Salva i saldi di apertura</button></div>
  </div>

  <div class="card"><h3>Caricare i movimenti da UNIO</h3>
    <p class="hint">Si fa dalla pagina <b>Movimenti</b>, con il pulsante «Carica da UNIO…».</p>
    <button class="btn sec" data-azione="vaiCaricaUNIO">Vai a Movimenti → Carica da UNIO</button></div>

  ${cardCausale(arch)}
  ${cardDettato(arch)}
  ${cardRegistraFatture(arch)}
  ${cardTeatro(arch)}

  <div class="card"><h3>Chi usa questo computer</h3>
    <p class="hint">Il nome resta su questo computer e compare accanto ai movimenti che inserisce.</p>
    <input type="text" value="${esc(locale.leggi("autore", ""))}" placeholder="es. don Mario" data-cambia="autore" style="max-width:320px" aria-label="Nome">
  </div>

  <div class="card"><h3>Dati della parrocchia</h3>
    <p class="hint">Serviranno per l'intestazione del Rendiconto.</p>
    <div class="griglia g2">${CAMPI_PARROCCHIA.map(([k, n]) => `<div><label class="campo" for="par-${k}">${n}</label>
      <input id="par-${k}" type="text" value="${esc(par[k] ?? "")}" data-cambia="parrocchia" data-campo="${k}"></div>`).join("")}</div>
  </div>

  <div class="card"><h3>Piano dei conti</h3>
    <p class="hint">Gruppi e voci sono quelli della Diocesi e non si cambiano. I sottoconti si possono rinominare (es. "Offerte diverse" → "Offerte per il presepe"),
      aggiungere, mettere "fuori uso" (non compaiono più negli elenchi, ma i movimenti già registrati restano) oppure <b>eliminare</b>, se nessun movimento li usa.
      I sottoconti aggiunti valgono solo per questa parrocchia; con la cartella condivisa i collaboratori vedono lo stesso piano dei conti.
      Cassa e banche si cambiano più sopra, in «Cassa e banche»: qui si vedono nello stesso ordine.</p>
    <p class="hint"><b>Sigla</b> (facoltativa): una parola breve, es. FUN per i funerali. Scritta nel campo «Sigla» di Registra o di Ricerche richiama subito quella voce.</p>
    ${GRUPPI.map((g) => `<details data-chiave="gruppo-${g.codice}"><summary>${g.codice} · ${esc(g.nome)}</summary>
      ${g.voci.map((v) => v.codice === VOCE_CASSE ? vocePianoCasse(arch, v) : `<div class="voce-piano"><div class="riga"><b class="spazio">${v.codice} ${esc(v.nome)}</b>
          <button class="btn sec piccolo" data-azione="aggiungiSottoconto" data-voce="${v.codice}">+ Sottoconto</button></div>
        ${[...arch.conti.values()].filter((c) => c.codice.startsWith(v.codice + "-")).sort((a, b) => a.codice.localeCompare(b.codice)).map((c) => `
          <div class="sottoconto con-sigla ${c.attivo === false ? "spento" : ""}"><span class="codice">${c.codice}</span>
            <input type="text" value="${esc(c.nome)}" data-cambia="rinomina" data-codice="${c.codice}" aria-label="Nome del sottoconto ${c.codice}">
            <input type="text" class="sigla" value="${esc(c.sigla ?? "")}" placeholder="sigla" data-cambia="sigla" data-codice="${c.codice}" aria-label="Sigla del sottoconto ${c.codice}">
            <label class="spunta"><input type="checkbox" ${c.attivo === false ? "" : "checked"} ${c.codice === CASSA ? "disabled" : ""} data-cambia="attivo" data-codice="${c.codice}"> in uso</label>
            ${isCassaBanca(c.codice) ? "" : usati.has(c.codice)
              ? `<span class="hint" title="Un sottoconto usato da movimenti si può solo mettere fuori uso">usato nei movimenti</span>`
              : `<button class="cestino" data-azione="eliminaSottoconto" data-codice="${c.codice}" title="Elimina il sottoconto" aria-label="Elimina il sottoconto ${c.codice}">${ICONA_CESTINO}</button>`}</div>`).join("")}
      </div>`).join("")}</details>`).join("")}
  </div>

  ${cardRiparti(arch)}

  <div class="card"><h3>Informazioni</h3>
    <p><a href="guida.html" target="_blank" rel="noopener">Apri la guida di Divisio</a> (si può stampare o salvare in PDF).</p>
    <p class="hint">Divisio versione ${VERSIONE}. Per leggere i PDF usa il lettore di Mozilla (pdf.js), che lavora su questo computer.</p>
    <p class="hint" id="info-memoria">Controllo della memoria…</p>
    <p class="hint">I dati sono salvati in questo browser, su questo computer, e, se attivata, nella cartella condivisa del Google Drive della parrocchia. Nessun altro invio su internet${conDettato(arch) ? ", tranne la voce di «Detta registrazione», trascritta dal dettato del browser" : ""}.</p>
  </div>`;
}

export async function dopo() {
  const el = $("#info-memoria");
  if (!el || !navigator.storage?.persisted) { if (el) el.textContent = ""; return; }
  const protetta = await navigator.storage.persisted();
  el.textContent = protetta
    ? "✓ Memoria protetta: il browser non cancellerà i dati da solo."
    : "La memoria non è ancora protetta: installi Divisio come app (menu del browser → \"Installa\") e faccia spesso la copia di sicurezza.";
}

export const input = {
  apCassa(el) { AP.casse[el.dataset.conto] = el.value; $("#ap-riepilogo").innerHTML = riepilogoApertura(); },
  apImporto(el) { AP.altre[el.dataset.i].importo = el.value; $("#ap-riepilogo").innerHTML = riepilogoApertura(); },
};

export const cambia = {
  togliVerso(el, ev, ctx) { if (togli) togli.verso = el.value; ctx.aggiorna(); },
  ripartiScelta(el, ev, ctx) { riparti[el.dataset.k] = el.checked; ctx.aggiorna(); },
  ripartiCapito(el, ev, ctx) { riparti.capito = el.checked; ctx.aggiorna(); },
  apConto(el) { AP.altre[el.dataset.i].conto = el.value; $("#ap-riepilogo").innerHTML = riepilogoApertura(); },
  async causaleAttiva(el, ev, ctx) {
    await ctx.arch.salvaImpostazione("causale-unio", el.checked, { etichetta: el.checked ? "Causale come in UNIO accesa" : "Causale come in UNIO spenta" });
    toast(el.checked ? "Causale come in UNIO: attivata ✓ (la trova nella pagina Registra)" : "Causale come in UNIO: spenta");
    ctx.aggiorna();
  },
  async dettatoAttivo(el, ev, ctx) {
    await ctx.arch.salvaImpostazione(CHIAVE_DETTATO, el.checked, { etichetta: el.checked ? "Detta registrazione accesa" : "Detta registrazione spenta" });
    toast(el.checked ? "Detta registrazione: attivata ✓ (la trova nella pagina Registra)" : "Detta registrazione: spenta");
    ctx.aggiorna();
  },
  async registraFatture(el, ev, ctx) {
    await ctx.arch.salvaImpostazione(CHIAVE_REGISTRA, el.checked, { etichetta: el.checked ? "Registrazione delle fatture in contabilità accesa" : "Registrazione delle fatture in contabilità spenta" });
    toast(el.checked ? "Scadenzario: registrazione in contabilità attivata ✓" : "Scadenzario: registrazione in contabilità spenta (le fatture già registrate restano)");
    ctx.aggiorna();
  },
  async teatroAttivo(el, ev, ctx) {
    // chi la accende per la prima volta parte con l'elenco vuoto (chi usava già il teatro lo ritrova: vedi elencoGestioni)
    const primaVolta = el.checked && !teatro(ctx.arch).attivo && !Array.isArray(ctx.arch.impostazione("gestioni")) && !ctx.arch.movimenti().some((m) => m.righe.some((r) => r.conto === CONTO_TEATRO));
    if (primaVolta) await salvaGestioni(ctx, [], "Gestioni a parte");
    await ctx.arch.salvaImpostazione("teatro", { ...teatro(ctx.arch), attivo: el.checked }, { etichetta: el.checked ? "Gestioni a parte accese" : "Gestioni a parte spente" });
    toast(el.checked ? "Gestioni a parte: attivate ✓" : "Gestioni a parte: spente (i movimenti già registrati restano)");
    ctx.aggiorna();
  },
  async gestioneNome(el, ev, ctx) { await cambiaGestione(ctx, el, { nome: el.value.trim() || "senza nome" }); },
  async gestioneVoce(el, ev, ctx) { await cambiaGestione(ctx, el, { voce: el.value }); ctx.aggiorna(); },
  async gestioneCausale(el, ev, ctx) {
    const g = gestioni(ctx.arch)[Number(el.dataset.i)];
    if (!g) return;
    const { modo, campo } = el.dataset;
    const valore = campo === "codice" ? el.value.trim().toUpperCase() : el.value.trim();
    const causali = { ...g.causali, [modo]: { ...g.causali[modo], [campo]: valore } };
    await cambiaGestione(ctx, el, { causali });
    if (causali[modo].codice && causali[modo].descr && !causaliDelleGestioni([{ ...g, causali }]).some((c) => c.modo === modo))
      toast("Questa causale ha lo stesso codice o nome di una della Diocesi: ne scelga un altro");
    ctx.aggiorna();
  },
  async gestionePerdita(el, ev, ctx) { await cambiaGestione(ctx, el, { perdita: el.value }); ctx.aggiorna(); },
  async gestioneParole(el, ev, ctx) { await cambiaGestione(ctx, el, { parole: el.value.split(",").map((p) => p.trim()).filter(Boolean) }); },
  autore(el, ev, ctx) { const n = el.value.trim(); locale.scrivi("autore", n); ctx.arch.impostaAutore(n); toast("Nome salvato ✓"); },
  async parrocchia(el, ev, ctx) {
    const par = { ...ctx.arch.impostazione("parrocchia", {}), [el.dataset.campo]: el.value.trim() };
    await ctx.arch.salvaImpostazione("parrocchia", par, { etichetta: "Dati della parrocchia" });
    toast("Salvato ✓");
    ctx.aggiornaIntestazione();
  },
  async rinomina(el, ev, ctx) {
    const nome = el.value.trim();
    if (!nome) { el.value = ctx.arch.nomeConto(el.dataset.codice); return; }
    await ctx.arch.salvaConto({ codice: el.dataset.codice, nome });
    toast("Nome cambiato ✓");
  },
  async sigla(el, ev, ctx) {
    const c = ctx.arch.conti.get(el.dataset.codice), sigla = pulisciSigla(el.value);
    const problema = problemaSigla(ctx.arch.conti.values(), c.codice, sigla);
    if (problema) { toast(problema); el.value = c.sigla ?? ""; return; }
    el.value = sigla;
    if (sigla === (c.sigla ?? "")) return;
    await ctx.arch.salvaConto({ codice: c.codice, sigla });
    toast(sigla ? `Sigla ${sigla} salvata ✓` : "Sigla tolta ✓");
  },
  async attivo(el, ev, ctx) {
    await ctx.arch.salvaConto({ codice: el.dataset.codice, attivo: el.checked });
    el.closest(".sottoconto").classList.toggle("spento", !el.checked);
  },
  async ripristina(el, ev, ctx) {
    const file = el.files[0];
    el.value = "";
    if (!file) return;
    const r = leggiBackup(await file.text());
    if (!r.ok) { alert("Impossibile ripristinare:\n\n" + r.errori.join("\n")); return; }
    const quando = r.salvatoIl ? new Date(r.salvatoIl).toLocaleString("it-IT") : "data sconosciuta";
    const n = r.dati.movimenti.filter((m) => !m.eliminato).length;
    const condivisa = condivisioneImpostata();
    if (!confirm(`La copia del ${quando} contiene ${n} movimenti.\n\nSostituire TUTTI i dati attuali con quelli della copia?`
      + (condivisa ? "\n\nDivisio è condiviso con altri computer: anche loro riceveranno i dati della copia." : "")
      + "\n\nPer sicurezza Divisio scaricherà prima una copia dei dati di adesso.")) return;
    salvaCopia(ctx, "prima-del-ripristino");
    // date di modifica nuove: così la condivisione non riporta indietro i dati (vedi datiPerRipristino)
    await ctx.arch.sostituisci(datiPerRipristino(r.dati, ctx.arch.esporta(), { autore: locale.leggi("autore", "") || "Utente" }));
    AP = null;
    toast(`Copia ripristinata ✓ (${n} movimenti)`);
    ctx.aggiorna();
  },
};

export function salvaCopia(ctx, suffisso = "") {
  const ora = new Date();
  scarica(`Divisio-copia-${oggiISO()}${suffisso ? "-" + suffisso : ""}.json`, JSON.stringify(creaBackup(ctx.arch.esporta(), ora)), "application/json");
  locale.scrivi("ultimaCopia", ora.toISOString());
}

export const azioni = {
  async aggiungiGestione(el, ev, ctx) {
    const nome = $("#g-nuova")?.value.trim();
    if (!nome) { toast("Scriva il nome della gestione"); return; }
    const conti = ctx.arch.conti;
    let conto = $("#g-conto")?.value;
    if (!conto) {
      conto = nuovoCodice(conti);
      await ctx.arch.salvaConto({ codice: conto, nome: `Gestione ${nome.toLowerCase()}`, attivo: true });
    } else if (conti.get(conto)?.attivo === false) await ctx.arch.salvaConto({ codice: conto, attivo: true });
    await salvaGestioni(ctx, [...gestioni(ctx.arch), { conto, nome, voce: "", perdita: "", parole: [], causali: { entrata: { codice: "", descr: "" }, uscita: { codice: "", descr: "" } } }], `Gestione a parte «${nome}» aggiunta`);
    toast(`Aggiunta la ${nomeGestione({ nome })} ✓ Scelga le voci per l'utile e per la perdita.`);
    ctx.aggiorna();
  },
  async creaVoceGestione(el, ev, ctx) {
    const i = Number(el.dataset.i);
    const tipo = el.dataset.tipo === "perdita" ? "perdita" : "voce";
    const g = gestioni(ctx.arch)[i];
    const dentro = $(`#gv-${tipo}-${i}`)?.value;
    const nome = $(`#gn-${tipo}-${i}`)?.value.trim();
    if (!g) return;
    if (!dentro) { toast("Scelga dentro quale voce del Rendiconto crearla"); return; }
    if (!nome) { toast("Scriva il nome della voce nuova"); return; }
    const codice = nuovoCodiceSottoconto(dentro, ctx.arch.conti.keys());
    if (!codice) { toast("Questa voce ha già 99 sottoconti"); return; }
    const nota = tipo === "voce" ? `${spiegaContributo(codice)}\n` : "È una voce di uscita: la perdita della gestione entrerà fra le uscite.\n";
    if (!confirm(`Creare la voce «${nome}» con il codice ${codice}?\n\n${nota}Ricordi di crearla anche in UNIO, con lo stesso codice.`)) return;
    await ctx.arch.salvaConto({ codice, nome, attivo: true });
    await cambiaGestione(ctx, el, { [tipo]: codice });
    toast(`Voce ${codice} creata e scelta per la ${nomeGestione(g)} ✓`);
    ctx.aggiorna();
  },
  async togliGestione(el, ev, ctx) {
    const elenco = gestioni(ctx.arch);
    const g = elenco[Number(el.dataset.i)];
    if (!g || !confirm(`Togliere la ${nomeGestione(g)} dall'elenco?\n\nIl conto ${g.conto} e i movimenti già registrati restano.`)) return;
    await salvaGestioni(ctx, elenco.filter((x) => x !== g), `Gestione a parte «${g.nome}» tolta`);
    toast("Tolta dall'elenco ✓");
    ctx.aggiorna();
  },
  ...azioniCondivisione,
  vaiCaricaUNIO(el, ev, ctx) { apriCaricaUNIO(); ctx.vai("movimenti"); },
  vaiCasseBanche() {
    const card = document.getElementById("cassa-banche");
    if (!card) return;
    const barra = document.querySelector("nav")?.getBoundingClientRect().bottom ?? 0;   // la barra in alto resta ferma: il titolo va subito sotto
    window.scrollTo({ top: window.scrollY + card.getBoundingClientRect().top - barra - 12 });
    $("#banca-nuova")?.focus({ preventScroll: true });
  },
  salvaCopia(el, ev, ctx) { salvaCopia(ctx); toast("Copia scaricata ✓ (cartella Download)"); ctx.aggiorna(); },
  apAggiungi(el, ev, ctx) { AP.altre.push({ conto: "", importo: "" }); ctx.aggiorna(); },
  apTogli(el, ev, ctx) { AP.altre.splice(Number(el.dataset.i), 1); ctx.aggiorna(); },
  async apSalva(el, ev, ctx) {
    const voci = vociApertura();
    if (voci.some((v) => Number.isNaN(v.importo))) { toast("C'è un importo non valido"); return; }
    const righe = scritturaApertura(voci);
    const id = `apertura-${ctx.anno}`;
    if (!righe.length) {
      if (ctx.arch.movimento(id)) await ctx.arch.eliminaMovimento(id);
      toast("Saldi di apertura azzerati");
    } else {
      await ctx.arch.salvaMovimento({ id, data: `${ctx.anno}-01-01`, descr: `Saldi di apertura ${ctx.anno}`, tipo: "apertura", righe });
      toast("Saldi di apertura salvati ✓");
    }
    preparaApertura(ctx);
    ctx.aggiorna();
  },
  async bancaAggiungi(el, ev, ctx) {
    const campo = $("#banca-nuova");
    const nome = campo.value.trim();
    if (!nome) { toast("Scelga o scriva il nome della banca"); campo.focus(); return; }
    const banche = [...ctx.arch.conti.values()].filter((c) => isCassaBanca(c.codice) && c.codice !== CASSA);
    const inUso = banche.find((c) => c.attivo !== false && stessoNome(c.nome, nome));
    if (inUso) { toast(`"${inUso.nome}" c'è già`); return; }
    // la stessa banca c'è già, non in uso (per esempio dai movimenti caricati da UNIO): si usa il suo numero
    const esistente = banche.find((c) => c.attivo === false && stessoNome(c.nome, nome))
      ?? banche.filter((c) => c.attivo === false && stessaBanca(c.nome, nome)).at(0);
    if (esistente) {
      await ctx.arch.salvaConto({ codice: esistente.codice, nome, attivo: true });
    } else {
      const codice = prossimoCodiceCassa(ctx.arch.conti.keys());
      if (!codice) { toast("Non si possono aggiungere altre banche"); return; }
      await ctx.arch.salvaConto({ codice, nome, attivo: true });
    }
    toast(`${nome} aggiunta ✓`);
    ctx.aggiorna();
  },
  async bancaTogli(el, ev, ctx) {
    const codice = el.dataset.codice, nome = ctx.arch.nomeConto(codice);
    if (codice === CASSA) return;
    const u = usoBanca(ctx.arch, codice);
    if (!u.movimenti && !u.fatture) {
      if (!confirm(`Togliere "${nome}"?\n\nNessun movimento la usa: sparisce da tutto Divisio.`)) return;
      togli = null;
      await ctx.arch.eliminaConto(codice);
      toast(`${nome} tolta ✓`);
      ctx.aggiorna();
      return;
    }
    // ha movimenti: si chiede se è la stessa banca di un'altra riga (proposta quella con lo stesso nome)
    const altra = [...ctx.arch.conti.values()].find((c) => isCassaBanca(c.codice) && c.codice !== codice && c.codice !== CASSA
      && c.attivo !== false && stessaBanca(c.nome, nome));
    togli = { codice, verso: altra?.codice ?? "" };
    ctx.aggiorna();
  },
  togliChiudi(el, ev, ctx) { togli = null; ctx.aggiorna(); },
  async togliSpegni(el, ev, ctx) {
    if (!togli) return;
    const { codice } = togli, nome = ctx.arch.nomeConto(codice);
    togli = null;
    await ctx.arch.salvaConto({ codice, attivo: false });
    toast(`${nome} tolta dall'elenco`);
    ctx.aggiorna();
  },
  async togliUnisci(el, ev, ctx) {
    if (!togli?.verso) return;
    const { codice, verso } = togli, a = ctx.arch, nomeDa = a.nomeConto(codice), nome = a.nomeConto(verso);
    let u;
    try { u = unisciBanche({ conti: a.conti, movimenti: a.movimenti(), fatture: a.fatture(), impostazioni: [...a.impostazioniCon("banca:"), ...a.impostazioniCon("formato-banca:")] }, codice, verso, nome); }
    catch (e) { toast(e.message); return; }
    el.disabled = true;
    await a.salvaInsieme({ conti: u.conti, movimenti: u.movimenti, movimentiDaEliminare: u.movimentiDaEliminare, fatture: u.fatture, impostazioni: u.impostazioni,
      etichetta: `«${nomeDa}» (${codice}) unita a «${nome}» (${verso})` });
    togli = null;
    preparaApertura(ctx);
    toast(`«${nomeDa}» (${codice}) tolta: i suoi movimenti ora sono su «${nome}» (${verso}) ✓`);
    ctx.aggiorna();
  },
  apriRiparti(el, ev, ctx) { riparti = nuoveScelte(); ctx.aggiorna(); document.getElementById("riparti")?.scrollIntoView({ block: "start" }); },
  chiudiRiparti(el, ev, ctx) { riparti = null; ctx.aggiorna(); },
  async confermaRiparti(el, ev, ctx) {
    if (!riparti?.capito) return;
    const r = ripartiDaZero(datiRiparti(ctx.arch), riparti, tornaDaPagare);
    el.disabled = true;
    salvaCopia(ctx, "prima-di-ripartire-da-zero");
    await ctx.arch.salvaInsieme({ fatture: r.fatture, movimenti: r.movimenti, movimentiDaEliminare: r.movimentiDaEliminare, impostazioni: r.impostazioni,
      etichetta: "Ripartire da zero" });
    riparti = null;
    preparaApertura(ctx);
    toast(`Fatto: Divisio riparte da zero ✓ (${r.conta.movimenti} movimenti, ${r.conta.fatture} fatture cancellati). Copia di sicurezza nella cartella Download`);
    ctx.aggiorna();
  },
  async bancaRimetti(el, ev, ctx) {
    await ctx.arch.salvaConto({ codice: el.dataset.codice, attivo: true });
    toast(`${ctx.arch.nomeConto(el.dataset.codice)} di nuovo in uso ✓`);
    ctx.aggiorna();
  },
  async eliminaSottoconto(el, ev, ctx) {
    const codice = el.dataset.codice, nome = ctx.arch.nomeConto(codice);
    if (contiUsati(ctx.arch.movimenti()).has(codice)) { toast(`«${nome}» è usato da movimenti: si può solo mettere fuori uso`); return; }
    const g = gestioni(ctx.arch).find((x) => x.conto === codice);
    const nota = g ? `\nÈ il conto della ${nomeGestione(g)}: anche la gestione sparirà dall'elenco delle Gestioni a parte.\n` : "";
    if (!confirm(`Eliminare il sottoconto «${nome}» (${codice})?\n${nota}\nNessun movimento lo usa. Sparirà dal piano dei conti di questa parrocchia (anche sugli altri computer collegati).\nSe servirà di nuovo, lo potrà aggiungere con «+ Sottoconto».`)) return;
    await ctx.arch.eliminaConto(codice);
    toast(`«${nome}» eliminato ✓`);
    ctx.aggiorna();
  },
  async aggiungiSottoconto(el, ev, ctx) {
    const codice = nuovoCodiceSottoconto(el.dataset.voce, ctx.arch.conti.keys());
    if (!codice) { toast("Questa voce ha già 99 sottoconti"); return; }
    const nome = prompt(`Nome del nuovo sottoconto (${codice}):`);
    if (!nome?.trim()) return;
    await ctx.arch.salvaConto({ codice, nome: nome.trim(), attivo: true });
    toast("Sottoconto aggiunto ✓");
    ctx.aggiorna();
  },
};
