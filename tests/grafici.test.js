// Numeri della pagina Grafici (dati inventati).
import { test, uguale, vero } from "./mini.js";
import { scritturaSemplice, scritturaApertura } from "../js/dominio/scritture.js";
import { riepilogoAnno } from "../js/dominio/saldi.js";
import { sceltePeriodoGrafici, periodoGrafici, mesiDel, totaliPeriodo, perMese, confrontoVoci, percentuale, saldoFineMese, perAnno, perSigla, scala } from "../js/dominio/grafici.js";

const CASSA = "A02-01-01", BANCA = "A02-01-02", LUCE = "U08-01-01", GAS = "U08-01-02", TETTO = "U05-01-01", OFFERTE = "E01-02-01";
let id = 0;
const m = (data, tipo, args, altro = {}) => ({ id: `g${++id}`, data, descr: "x", tipo, righe: tipo === "apertura" ? scritturaApertura(args) : scritturaSemplice({ tipo, ...args }), ...altro });
const M = [
  m("2025-01-01", "apertura", [{ conto: CASSA, importo: 10000 }]),
  m("2025-02-10", "uscita", { importo: 8000, voce: LUCE, cassa: BANCA }),
  m("2025-03-05", "entrata", { importo: 50000, voce: OFFERTE, cassa: CASSA }),
  m("2025-11-10", "uscita", { importo: 9000, voce: LUCE, cassa: BANCA }),
  m("2025-12-01", "uscita", { importo: 2000, voce: GAS, cassa: BANCA }),
  m("2026-01-01", "apertura", [{ conto: CASSA, importo: 41000 }]),
  m("2026-02-12", "uscita", { importo: 10000, voce: LUCE, cassa: BANCA }),
  m("2026-02-20", "entrata", { importo: 1500, voce: LUCE, cassa: BANCA }),                       // rimborso: riduce la spesa
  m("2026-03-01", "entrata", { importo: 40000, voce: OFFERTE, cassa: CASSA }, { sigla: "TETTO" }),
  m("2026-03-02", "spostamento", { importo: 20000, da: CASSA, verso: BANCA }),
  m("2026-03-09", "entrata", { importo: 7000, voce: "PG1-01-08", cassa: CASSA }),                // colletta da versare
  m("2026-04-15", "uscita", { importo: 100000, voce: TETTO, cassa: BANCA }, { sigla: "tetto" }),
  m("2026-05-01", "uscita", { importo: 99999, voce: TETTO, cassa: BANCA }, { eliminato: true }),
];
const ANNO = (a) => ({ da: `${a}-01-01`, a: `${a}-12-31` });

test("grafici: i totali sono quelli della pagina Inizio", () => {
  for (const a of [2025, 2026]) {
    const t = totaliPeriodo(M, ANNO(a)), r = riepilogoAnno(M, a);
    uguale([t.entrate, t.uscite, t.differenza], [r.entrate, r.uscite, r.avanzo]);
    for (const cosa of ["E", "U"]) uguale(perMese(M, ANNO(a), cosa).reduce((s, x) => s + x, 0), cosa === "E" ? r.entrate : r.uscite, `somma dei mesi ${cosa} ${a}`);
    for (const livello of ["singole", "voci", "gruppi"]) uguale(confrontoVoci(M, { tipo: "U", livello, ora: ANNO(a) }).reduce((s, v) => s + v.ora, 0), r.uscite, `somma ${livello} ${a}`);
  }
  uguale(totaliPeriodo(M, ANNO(2026)).quanti, 4);
});

test("grafici: periodo, e lo stesso periodo dell'anno prima", () => {
  uguale(periodoGrafici("oggi", 2026, "2026-04-20"), { da: "2026-01-01", a: "2026-04-20" });
  uguale(periodoGrafici("oggi", 2025, "2026-04-20"), { da: "2025-01-01", a: "2025-04-20" });
  uguale(periodoGrafici("oggi", 2027, "2028-02-29"), { da: "2027-01-01", a: "2027-02-28" });
  uguale(periodoGrafici("", 2025, "2026-04-20"), ANNO(2025));
  uguale(mesiDel(periodoGrafici("T2", 2026, "2026-04-20")), [4, 5, 6]);
  uguale(sceltePeriodoGrafici(2026, "2026-04-20").map((x) => x[0]), ["oggi", "", "T1", "T2", "T3", "T4"]);
  uguale(sceltePeriodoGrafici(2025, "2026-04-20")[0], ["", "Tutto l'anno"]);
});

test("grafici: le stesse voci dell'anno prima", () => {
  const ora = ANNO(2026), prima = ANNO(2025);
  uguale(confrontoVoci(M, { tipo: "U", ora, prima }), [
    { codice: TETTO, ora: 100000, prima: 0, differenza: 100000 },
    { codice: LUCE, ora: 8500, prima: 17000, differenza: -8500 },
    { codice: GAS, ora: 0, prima: 2000, differenza: -2000 }]);
  uguale(confrontoVoci(M, { tipo: "U", livello: "voci", ora, prima }).map((v) => [v.codice, v.ora, v.prima]), [["U05-01", 100000, 0], ["U08-01", 8500, 19000]]);
  uguale(confrontoVoci(M, { tipo: "U", livello: "gruppi", ora, prima }).map((v) => v.codice), ["U05", "U08"]);
  // ad aprile si confronta con aprile: la bolletta di novembre 2025 non conta
  const fino = (a) => periodoGrafici("oggi", a, "2026-04-20");
  uguale(confrontoVoci(M, { tipo: "U", ora: fino(2026), prima: fino(2025) }).find((v) => v.codice === LUCE), { codice: LUCE, ora: 8500, prima: 8000, differenza: 500 });
  // ordine: la più grande non è per forza quella cambiata di più
  const due = [m("2026-01-05", "uscita", { importo: 90000, voce: LUCE, cassa: CASSA }), m("2025-01-05", "uscita", { importo: 89000, voce: LUCE, cassa: CASSA }), m("2026-01-05", "uscita", { importo: 30000, voce: GAS, cassa: CASSA })];
  uguale(confrontoVoci(due, { tipo: "U", ora, prima }).map((v) => v.codice), [LUCE, GAS]);
  uguale(confrontoVoci(due, { tipo: "U", ora, prima, ordine: "differenza" }).map((v) => v.codice), [GAS, LUCE]);
  uguale([percentuale(8500, 17000), percentuale(100, 0), percentuale(0, 2000), percentuale(300, 100)], [-50, null, -100, 200]);
});

test("grafici: mesi di una voce, soldi a fine mese, anni e sigle", () => {
  uguale(perMese(M, ANNO(2026), LUCE).slice(0, 4), [0, 8500, 0, 0]);
  uguale(perMese(M, ANNO(2025), "U08-01"), [0, 8000, 0, 0, 0, 0, 0, 0, 0, 0, 9000, 2000]);
  uguale(perMese(M, periodoGrafici("T1", 2026, ""), "U08"), [0, 8500, 0]);
  uguale(saldoFineMese(M, periodoGrafici("oggi", 2026, "2026-04-20")), [41000, 32500, 79500, -20500]);
  uguale(saldoFineMese(M, periodoGrafici("T2", 2026, ""))[0], -20500, "il trimestre parte dai soldi che c'erano già");
  uguale(perAnno(M), [{ anno: 2025, entrate: 50000, uscite: 19000, differenza: 31000 }, { anno: 2026, entrate: 40000, uscite: 108500, differenza: -68500 }]);
  uguale(perSigla(M, ANNO(2026)), [{ sigla: "TETTO", entrate: 40000, uscite: 100000, differenza: -60000 }]);
  uguale(perSigla(M, ANNO(2025)), []);
});

test("grafici: entrate e uscite divise fra cassa e banche", () => {
  const PAYPAL = "A02-01-03", r = (conto, dare, avere) => ({ conto, dare, avere });
  const piu = [...M,
    m("2026-06-01", "uscita", { importo: 3000, voce: GAS, cassa: PAYPAL }),
    { id: "x1", data: "2026-06-02", tipo: "pd", righe: [r(LUCE, 10001, 0), r(CASSA, 0, 5000), r(BANCA, 0, 5001)] },      // pagata metà e metà
    { id: "x2", data: "2026-06-03", tipo: "pd", righe: [r(GAS, 200, 0), r(CASSA, 10000, 0), r(BANCA, 0, 10200)] },       // prelievo con commissione: è della banca
    { id: "x3", data: "2026-06-04", tipo: "pd", righe: [r(GAS, 700, 0), r("P02-01-01", 0, 700)] },                        // non passa da nessuna cassa
    { id: "x4", data: "2026-06-05", tipo: "pd", righe: [r(TETTO, 100, 0), r(CASSA, 0, 33), r(BANCA, 0, 33), r(PAYPAL, 0, 34)] }];
  const ora = ANNO(2026), prima = ANNO(2025), di = (tipo, livello) => confrontoVoci(piu, { tipo, livello, ora, prima }).map((v) => [v.codice, v.ora, v.prima]);
  uguale(di("U", "casse"), [["U@A02-01-02", 8500 + 100000 + 5001 + 200 + 33, 19000], ["U@A02-01-01", 5033, 0], ["U@A02-01-03", 3034, 0], ["U@", 700, 0]]);
  uguale(di("U", "casseBanche"), [["U@banche", 113734 + 3034, 19000], ["U@A02-01-01", 5033, 0], ["U@", 700, 0]]);
  uguale(di("E", "casse"), [["E@A02-01-01", 40000, 50000]], "spostamenti, aperture e collette da versare non contano");
  for (const a of [2025, 2026]) for (const tipo of ["E", "U"]) for (const livello of ["casse", "casseBanche"]) {
    const t = totaliPeriodo(piu, ANNO(a)), v = confrontoVoci(piu, { tipo, livello, ora: ANNO(a) });
    uguale(v.reduce((s, x) => s + x.ora, 0), tipo === "E" ? t.entrate : t.uscite, `somma ${livello} ${tipo} ${a}`);
    for (const x of v) uguale(perMese(piu, ANNO(a), x.codice).reduce((s, y) => s + y, 0), x.ora, `mesi ${x.codice} ${a}`);
  }
  uguale(perMese(piu, ora, "U@banche").slice(0, 6), [0, 8500, 0, 100000, 0, 8268]);
});

test("grafici: scala con cifre tonde", () => {
  uguale(scala([0, 73000, 41000]), { min: 0, max: 80000, tacche: [0, 20000, 40000, 60000, 80000] });
  uguale(scala([-20500, 79500]), { min: -50000, max: 100000, tacche: [-50000, 0, 50000, 100000] });
  uguale(scala([]).tacche, [0, 10000]);
  uguale(scala([5]).tacche, [0, 100], "almeno un euro");
  for (const v of [1, 99, 123456, 98765432]) { const s = scala([v, -v / 3]); vero(s.max >= v && s.min <= -v / 3 && s.tacche.includes(0) && s.tacche.length <= 8, `scala ${v}`); }
});
