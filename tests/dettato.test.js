// Registrazione dettata a voce: frasi di esempio (INVENTATE) e risultato atteso.
import { test, uguale, vero, contiene } from "./mini.js";
import { interpretaFrase, numeroDaParole, cifreDalleParole, movimentoDaProposta, controllaPrimaDiConfermare } from "../js/dominio/dettato.js";
import { sottocontiIniziali } from "../js/dominio/piano.js";

const OGGI = "2026-12-06";   // domenica
const CASSA = "A02-01-01", BANCA = "A02-01-02";
const conti = new Map([...sottocontiIniziali(), { codice: BANCA, nome: "Banca Esempio", attivo: true }].map((c) => [c.codice, c]));
const leggi = (frase, opz = {}) => interpretaFrase(frase, { oggi: OGGI, conti, ...opz });
const campiDubbi = (p) => p.dubbi.map((d) => d.campo);

/** Confronta solo i campi indicati. */
function come(p, atteso) {
  const preso = Object.fromEntries(Object.keys(atteso).map((k) => [k, k === "dubbi" ? campiDubbi(p) : p[k]]));
  uguale(preso, atteso, `frase: «${p.testo}»`);
}

/* ---------- numeri in lettere ---------- */

test("dettato: numeri in lettere", () => {
  uguale(numeroDaParole("centocinquanta"), 150);
  uguale(numeroDaParole("centottanta"), 180);
  uguale(numeroDaParole("ventitré"), 23);
  uguale(numeroDaParole("ventotto"), 28);
  uguale(numeroDaParole("milleduecento"), 1200);
  uguale(numeroDaParole("duemilatrecentoquarantacinque"), 2345);
  uguale(numeroDaParole("settembre"), null, "un mese non è un numero");
  uguale(numeroDaParole("ottobre"), null);
  uguale(numeroDaParole("centesimi"), null);
});

test("dettato: importi detti a parole o con le cifre", () => {
  uguale(cifreDalleParole("duecentotrenta e cinquanta"), "230,50");
  uguale(cifreDalleParole("mille e duecento euro"), "1200 euro");
  uguale(cifreDalleParole("duemila trecento"), "2300");
  uguale(cifreDalleParole("centocinquanta virgola cinque"), "150,50");
  uguale(cifreDalleParole("230 e 50"), "230,50");
  uguale(cifreDalleParole("85 euro e 20 centesimi"), "85,20 euro");
  uguale(cifreDalleParole("una spesa"), "una spesa", "«una» da sola è un articolo");
});

/* ---------- frasi intere: almeno 10 esempi ---------- */

test("dettato 1: uscita a un fornitore, oggi", () => {
  come(leggi("uscita di 150 euro a Rossi per manutenzione tetto, oggi"), {
    tipo: "uscita", importo: 15000, data: OGGI, soggetto: "Rossi", descr: "Manutenzione tetto – Rossi", voce: "U05-01-01", dubbi: [] });
});

test("dettato 2: entrata con l'importo in lettere, ieri", () => {
  come(leggi("entrata di centocinquanta euro offerta funerale ieri"), {
    tipo: "entrata", importo: 15000, data: "2026-12-05", descr: "Offerta funerale", voce: "E01-03-05", dubbi: [] });
});

test("dettato 3: «duecentotrenta e cinquanta» = 230,50 e «il primo dicembre»", () => {
  come(leggi("uscita duecentotrenta e cinquanta per la bolletta della luce il primo dicembre"), {
    tipo: "uscita", importo: 23050, data: "2026-12-01", descr: "Bolletta della luce", voce: "U08-01-01", dubbi: [] });
});

test("dettato 4: «150,00 euro» e una data con il mese", () => {
  come(leggi("offerte battesimo 150,00 euro il 3 novembre"), {
    tipo: "entrata", importo: 15000, data: "2026-11-03", descr: "Offerte battesimo", voce: "E01-03-01", dubbi: [] });
});

test("dettato 5: migliaia e decimali, ditta, bonifico → la banca", () => {
  come(leggi("pagato 1.250,50 euro alla ditta Bianchi per riparazione caldaia, bonifico"), {
    tipo: "uscita", importo: 125050, cassa: BANCA, soggetto: "Ditta Bianchi", descr: "Riparazione caldaia – Ditta Bianchi", voce: "U05-03-01", dubbi: [] });
});

test("dettato 6: «85 euro e 20», in contanti, l'altro ieri", () => {
  come(leggi("entrata 85 euro e 20 colletta domenicale in contanti l'altro ieri"), {
    tipo: "entrata", importo: 8520, cassa: CASSA, data: "2026-12-04", descr: "Colletta domenicale", voce: "E01-02-01", dubbi: [] });
});

test("dettato 7: «lunedì scorso»", () => {
  come(leggi("uscita di 45 euro per fiori, lunedì scorso"), {
    tipo: "uscita", importo: 4500, data: "2026-11-30", descr: "Fiori", voce: "U01-02-02", dubbi: [] });
});

test("dettato 8: entrata da una famiglia, data con la barra", () => {
  come(leggi("ricevuti trecento euro dalla famiglia Verdi per il matrimonio, 12/10"), {
    tipo: "entrata", importo: 30000, data: "2026-10-12", soggetto: "Famiglia Verdi", descr: "Matrimonio – Famiglia Verdi", voce: "E01-03-04", dubbi: [] });
});

test("dettato 9: «mille e duecento», «tre giorni fa», affitto", () => {
  come(leggi("entrata di mille e duecento euro per l'affitto dell'appartamento tre giorni fa"), {
    tipo: "entrata", importo: 120000, data: "2026-12-03", descr: "Affitto dell'appartamento", voce: "E03-01-01", dubbi: [] });
});

test("dettato 10: fattura con numero: il numero della fattura non è l'importo", () => {
  come(leggi("pagata fattura numero 45 di 320 euro a Idraulica Neri"), {
    tipo: "uscita", importo: 32000, soggetto: "Idraulica Neri", descr: "Fattura numero 45 – Idraulica Neri", voce: "U05-03-01", dubbi: [] });
});

test("dettato 11: senza data vale oggi; il tipo si capisce dalla voce", () => {
  come(leggi("battesimo Bruno 50 euro"), { tipo: "entrata", data: OGGI, dataDetta: false, importo: 5000, voce: "E01-03-01", dubbi: [] });
  // «candele» può essere un'entrata (lumi votivi) o un'uscita (cera): chiede
  come(leggi("candele 30 euro"), { tipo: null, importo: 3000, voce: "", dubbi: ["tipo", "voce"] });
});

test("dettato 12: soggetto già noto → la sua voce dei movimenti passati", () => {
  const movimenti = [{ data: "2026-05-02", descr: "Pulizie chiesa – Sara Gialli", tipo: "uscita",
    righe: [{ conto: "U08-02-02", dare: 8000, avere: 0 }, { conto: CASSA, dare: 0, avere: 8000 }] }];
  come(leggi("uscita di 80 euro a Sara Gialli", { movimenti }), { tipo: "uscita", importo: 8000, soggetto: "Sara Gialli", voce: "U08-02-02", dubbi: [] });
});

/* ---------- quando Divisio non è sicuro: lo dice e lascia il campo vuoto ---------- */

test("dettato: voce sconosciuta → vuota e segnalata", () => {
  const p = leggi("uscita di 60 euro per qualcosa di strano");
  come(p, { tipo: "uscita", importo: 6000, voce: "", dubbi: ["voce"] });
});

test("dettato: importo non detto → vuoto e segnalato", () => {
  come(leggi("uscita a Rossi per il tetto"), { importo: null, voce: "U05-01-01", dubbi: ["importo"] });
});

test("dettato: due importi («cinquanta o sessanta») → non sceglie da solo", () => {
  const p = leggi("spesa di cinquanta o sessanta euro per cancelleria");
  come(p, { importo: null, voce: "U08-02-01", dubbi: ["importo"] });
  contiene(p.dubbi.map((d) => d.testo), "più importi");
});

test("dettato: riconoscimento incerto → segnalato", () => {
  const p = leggi("uscita di 150 euro per fiori", { fiducia: 0.4 });
  contiene(campiDubbi(p), "riconoscimento");
});

test("dettato: due banche e «bonifico» → chiede quale", () => {
  const dueBanche = new Map([...conti, ["A02-01-03", { codice: "A02-01-03", nome: "Conto Posta", attivo: true }]]);
  const p = leggi("uscita di 20 euro per francobolli con bonifico", { conti: dueBanche });
  come(p, { cassa: "", voce: "U08-02-04", dubbi: ["cassa"] });
});

test("dettato: usa solo le voci in uso (una voce fuori uso non si propone)", () => {
  const senzaFiori = new Map([...conti].map(([k, c]) => [k, k === "U01-02-02" ? { ...c, attivo: false } : c]));
  come(leggi("uscita di 45 euro per fiori", { conti: senzaFiori }), { voce: "", dubbi: ["voce"] });
});

/* ---------- partita doppia: si conferma solo se Dare = Avere ---------- */

test("dettato: la proposta controllata diventa una registrazione in quadratura", () => {
  const p = { ...leggi("uscita di 150 euro a Rossi per manutenzione tetto, oggi"), cassa: CASSA };
  const { mov, errori } = movimentoDaProposta(p, { conti, anno: 2026 });
  uguale(errori, []);
  uguale(mov.righe, [{ conto: "U05-01-01", dare: 15000, avere: 0 }, { conto: CASSA, dare: 0, avere: 15000 }]);
});

test("dettato: partita doppia non bilanciata → bloccata", () => {
  const p = { ...leggi("uscita di 150 euro a Rossi per manutenzione tetto, oggi"), cassa: CASSA };
  const { mov } = movimentoDaProposta(p, { conti, anno: 2026 });
  const storto = { ...mov, righe: [{ ...mov.righe[0], dare: 15000 }, { ...mov.righe[1], avere: 14000 }] };
  const errori = controllaPrimaDiConfermare(storto, { conti, anno: 2026 });
  vero(errori.length > 0, "non deve potersi confermare");
  contiene(errori, "non sono uguali");
});

test("dettato: senza importo o senza voce non si conferma", () => {
  const { errori } = movimentoDaProposta({ ...leggi("uscita per qualcosa di strano"), cassa: CASSA }, { conti, anno: 2026 });
  vero(errori.length > 0);
});
