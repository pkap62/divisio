import { test, uguale, vero } from "./mini.js";
import { cercaMovimenti, totaliRicerca, perCSV, importoCercato, haCriteri, haContenuto } from "../js/dominio/ricerca.js";
import { pulisciSigla, stessaSigla, sigleUsate } from "../js/dominio/sigle.js";
import { scritturaSemplice, scritturaPiuVoci } from "../js/dominio/scritture.js";
import { entrateUsciteCSV } from "../js/dominio/csv.js";

const CASSA = "A02-01-01", BANCA = "A02-01-02", FUNERALI = "E01-03-01", ORDINARIE = "E01-04-01", LUCE = "U08-01-01";
const M = [
  { id: "f25", data: "2025-03-10", descr: "Funerale Rossi", causale: "Offerte per Sacramenti", tipo: "entrata", righe: scritturaSemplice({ tipo: "entrata", importo: 10000, voce: FUNERALI, cassa: CASSA }) },
  { id: "misto", data: "2026-02-01", descr: "Offerte di febbraio", tipo: "entrata", righe: scritturaPiuVoci({ tipo: "entrata", cassa: BANCA,
    voci: [{ voce: FUNERALI, importo: 5000, nota: "esequie di Mario Bianchi" }, { voce: ORDINARIE, importo: 20000, nota: "domenica" }] }) },
  { id: "luce", data: "2026-03-05", descr: "Bolletta luce di marzo", tipo: "uscita", righe: scritturaSemplice({ tipo: "uscita", importo: 15050, voce: LUCE, cassa: BANCA }) },
  { id: "sposta", data: "2026-03-06", descr: "Versamento contanti", tipo: "spostamento", righe: scritturaSemplice({ tipo: "spostamento", importo: 30000, da: CASSA, verso: BANCA }) },
  { id: "apertura-2026", data: "2026-01-01", descr: "Saldi di apertura", tipo: "apertura", righe: [{ conto: CASSA, dare: 100, avere: 0 }, { conto: "PAT-01-01", dare: 0, avere: 100 }] },
  { id: "tolto", eliminato: true, data: "2026-03-07", descr: "Funerale tolto", tipo: "entrata", righe: scritturaSemplice({ tipo: "entrata", importo: 1, voce: FUNERALI, cassa: CASSA }) },
];
const F = (x = {}) => ({ tipo: "", da: "", a: "", ometti: false, causale: "", sigla: "", voci: null, descr: "", dettaglio: "", importo: null, cassa: "", daCassa: "", versoCassa: "", ...x });
const cerca = (x) => cercaMovimenti(M, F(x)).map((m) => m.id);

test("ricerca: voce in tutti gli anni, anche nei movimenti con più righe", () => {
  uguale(cerca({ voci: [FUNERALI] }), ["f25", "misto"]);
  uguale(cerca({ voci: [] }), [], "nessuna voce contiene il testo scritto");
});

test("ricerca: periodo, tipo, descrizione (accenti, maiuscole, ordine delle parole)", () => {
  uguale(cerca({ da: "2026-01-01", a: "2026-12-31" }), ["misto", "luce", "sposta"], "senza saldi di apertura né movimenti eliminati");
  uguale(cerca({ da: "2026-03-05", a: "2026-03-05" }), ["luce"], "giorni compresi");
  uguale(cerca({ tipo: "uscita" }), ["luce"]);
  uguale(cerca({ descr: "MARZO bollètta" }), ["luce"]);
});

test("ricerca: voce e dettaglio devono essere sulla stessa riga", () => {
  uguale(cerca({ voci: [FUNERALI], dettaglio: "bianchi" }), ["misto"]);
  uguale(cerca({ voci: [ORDINARIE], dettaglio: "bianchi" }), []);
});

test("ricerca: importo del movimento o di una riga", () => {
  uguale(cerca({ importo: { min: 25000, max: 25000 } }), ["misto"], "totale");
  uguale(cerca({ importo: { min: 5000, max: 5000 } }), ["misto"], "una riga");
  uguale(cerca({ voci: [ORDINARIE], importo: { min: 5000, max: 5000 } }), [], "l'importo è di un'altra riga");
  uguale(importoCercato(5000, null), { importo: { min: 5000, max: 5000 } });
  uguale(importoCercato(null, 5000), { importo: { min: 0, max: 5000 } });
  uguale(importoCercato(1000, 5000), { importo: { min: 1000, max: 5000 } });
  uguale(importoCercato(null, null), { importo: null });
  vero(importoCercato(NaN, null).errore && importoCercato(5000, 1000).errore);
});

test("ricerca: causale con la descrizione o con il codice; casse degli spostamenti", () => {
  uguale(cerca({ causale: "ESA" }), ["f25"]);
  uguale(cerca({ cassa: BANCA }), ["misto", "luce", "sposta"]);
  uguale(cerca({ tipo: "spostamento", daCassa: CASSA, versoCassa: BANCA }), ["sposta"]);
  uguale(cerca({ tipo: "spostamento", daCassa: BANCA }), []);
});

test("ricerca inversa (Ometti): tutto tranne quello che si è scritto, dentro il tipo e il periodo scelti", () => {
  uguale(cerca({ voci: [FUNERALI], ometti: true }), ["luce", "sposta"]);
  uguale(cerca({ voci: [LUCE], ometti: true, da: "2026-01-01", a: "2026-12-31" }), ["misto", "sposta"]);
  uguale(cerca({ voci: [FUNERALI], ometti: true, tipo: "entrata" }), []);
  uguale(cerca({ voci: [FUNERALI], descr: "rossi", ometti: true }), ["misto", "luce", "sposta"], "si omette solo ciò che corrisponde a tutti i campi");
  uguale(cerca({ tipo: "uscita", ometti: true }), ["luce"], "niente da omettere: il tipo non si inverte");
  for (const x of [{ voci: [FUNERALI] }, { descr: "luce" }, { cassa: BANCA }]) {
    uguale([...cerca(x), ...cerca({ ...x, ometti: true })].sort(), cerca().sort(), "trovati + omessi = tutti");
  }
});

test("ricerca: i totali contano solo le righe cercate", () => {
  const f = F({ voci: [FUNERALI] }), lista = cercaMovimenti(M, f);
  uguale(totaliRicerca(lista, f), { entrate: 15000, uscite: 0, spostati: 0, senzaCassa: 0, parziali: 1 });
  const tutti = F({ da: "2026-01-01" });
  uguale(totaliRicerca(cercaMovimenti(M, tutti), tutti), { entrate: 25000, uscite: 15050, spostati: 30000, senzaCassa: 0, parziali: 0 });
  const senza = F({ voci: [LUCE], ometti: true });
  uguale(totaliRicerca(cercaMovimenti(M, senza), senza).entrate, 35000, "con Ometti i movimenti contano interi");
  vero(entrateUsciteCSV(perCSV(lista, f), (c) => c).trim().endsWith(";150,00;0,00;;"), "il CSV ha lo stesso totale");
});

test("ricerca: campi vuoti", () => {
  vero(!haCriteri(F()) && !haCriteri(F({ descr: "  " })));
  vero(haCriteri(F({ tipo: "uscita" })) && !haContenuto(F({ tipo: "uscita" })));
  vero(haContenuto(F({ voci: [] })));
});

test("sigle: etichetta dei movimenti, anche di voci diverse", () => {
  const con = (id, sigla) => ({ ...M.find((m) => m.id === id), sigla });
  const lista = [con("luce", "TETTO"), con("misto", "tetto"), con("f25", "Caritá"), con("sposta", ""), con("tolto", "VECCHIA")];
  const ids = (x) => cercaMovimenti(lista, F(x)).map((m) => m.id);
  uguale(ids({ sigla: "tetto" }), ["luce", "misto"]);
  uguale(ids({ sigla: "TETTO", ometti: true }), ["f25", "sposta"]);
  uguale(ids({ sigla: "TET" }), [], "solo la sigla intera");
  vero(haContenuto(F({ sigla: "TETTO" })));
  uguale(sigleUsate(lista), [{ sigla: "CARITÁ", quanti: 1 }, { sigla: "TETTO", quanti: 2 }], "senza movimenti eliminati né sigle vuote");
  uguale(pulisciSigla("  tetto   2026 "), "TETTO 2026");
  uguale(pulisciSigla("a".repeat(30)).length, 20);
  vero(stessaSigla("carita", "CARITÀ") && !stessaSigla("TETTO", "TETTO 2026"));
});
