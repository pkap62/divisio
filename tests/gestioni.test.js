import { test, uguale, vero, contiene } from "./mini.js";
import { elencoGestioni, scelteGestione, chiaveScelta, leggiChiave, contoDi, situazioneGestione, movimentoChiusura, restoDopoChiusura, nuovoCodice, idChiusura } from "../js/dominio/gestioni.js";
import { sottocontiIniziali } from "../js/dominio/piano.js";
import { verificaMovimento } from "../js/dominio/scritture.js";
import { calcolaRendiconto } from "../js/dominio/rendiconto.js";
import { riepilogoAnno } from "../js/dominio/saldi.js";

const BANCA = "A02-01-02";
const conti = new Map([...sottocontiIniziali(), { codice: BANCA, nome: "Banca di prova", attivo: true },
  { codice: "P02-05-04", nome: "Gestione teatro", attivo: true },   // aggiunto dalla parrocchia (non è nel piano di partenza)
  { codice: "E01-05-02", nome: "Ricavi gestione attività teatrale", attivo: true },
  { codice: "U08-02-11", nome: "Perdita gestione di prova", attivo: true }].map((c) => [c.codice, c]));
const teatro = { conto: "P02-05-04", nome: "Teatro", voce: "E01-05-02", perdita: "U08-02-11", parole: [] };
const ETE_UTE = { entrata: { codice: "ETE", descr: "Entrate Teatro" }, uscita: { codice: "UTE", descr: "Uscite Teatro" } };
const NESSUNA = { entrata: { codice: "", descr: "" }, uscita: { codice: "", descr: "" } };
const mov = (id, data, righe, tipo = "pd") => ({ id, data, descr: id, tipo, righe });

test("gestioni a parte: chi usava il teatro lo ritrova; chi accende la prima volta parte vuoto", () => {
  uguale(elencoGestioni(undefined, { attivo: false }, conti), []);
  uguale(elencoGestioni(undefined, { attivo: true, parole: ["sala"] }, conti), [{ conto: "P02-05-04", nome: "Teatro", voce: "E01-05-02", perdita: "", parole: ["sala"], causali: ETE_UTE }], "con le causali ETE e UTE che aveva");
  uguale(elencoGestioni([], { attivo: true }, conti), []);
  uguale(elencoGestioni([{ conto: "P02-05-03", nome: "Campi scuola" }], { attivo: true }, conti), [{ conto: "P02-05-03", nome: "Campi scuola", voce: "", perdita: "", parole: [], causali: NESSUNA }]);
  uguale(nuovoCodice(conti), "P02-05-05", "primo numero libero fra i Debiti diversi");
  uguale(nuovoCodice(new Map(sottocontiIniziali().map((c) => [c.codice, c]))), "P02-05-04", "parrocchia nuova: dopo «Debiti diversi»");
});

test("gestioni a parte: scelte e chiavi", () => {
  const s = scelteGestione([teatro, { conto: "P02-05-05", nome: "Campi scuola" }]);
  uguale(s.map((x) => chiaveScelta(x.quota, x.conto)), ["0|", "100|P02-05-04", "50|P02-05-04", "100|P02-05-05", "50|P02-05-05"]);
  uguale(leggiChiave("50|P02-05-05"), { quota: 50, conto: "P02-05-05" });
  uguale(leggiChiave("0|"), { quota: 0, conto: "" });
  uguale([contoDi({ quotaTeatro: 100 }, [teatro]), contoDi({ quotaTeatro: 50, gestione: "P02-05-05" }, [teatro]), contoDi({ quotaTeatro: 0 }, [teatro])], ["P02-05-04", "P02-05-05", ""]);
});

test("gestioni a parte: a fine anno solo la differenza entra fra le entrate (e nel 3%)", () => {
  const movimenti = [
    mov("biglietti", "2026-03-10", [{ conto: BANCA, dare: 500000, avere: 0 }, { conto: "P02-05-04", dare: 0, avere: 500000 }], "entrata"),
    mov("luci", "2026-04-02", [{ conto: "P02-05-04", dare: 120000, avere: 0 }, { conto: BANCA, dare: 0, avere: 120000 }], "uscita"),
    mov("vecchio", "2025-12-01", [{ conto: BANCA, dare: 9900, avere: 0 }, { conto: "P02-05-04", dare: 0, avere: 9900 }], "entrata"),
  ];
  const s = situazioneGestione(movimenti, 2026, "P02-05-04");
  uguale([s.incassi, s.spese, s.differenza, s.chiusura], [500000, 120000, 380000, null]);
  uguale(riepilogoAnno(movimenti, 2026).entrate, 0, "durante l'anno: né entrate né uscite");

  const m = movimentoChiusura({ gestione: teatro, anno: 2026, ricavi: 520000, costi: 150000, data: "2026-12-31" });
  uguale(m.id, idChiusura("P02-05-04", 2026));
  uguale(m.righe, [{ conto: "P02-05-04", dare: 370000, avere: 0 }, { conto: "E01-05-02", dare: 0, avere: 370000 }]);
  uguale(verificaMovimento(m, { conti, anno: 2026 }), []);
  const tutti = [...movimenti, m];
  const R = calcolaRendiconto(tutti, 2026, { conti });
  uguale(R.entrate, 370000, "entra solo la differenza");
  uguale(R.contributo.totale, 11100, "3% di 3.700,00");
  const dopo = situazioneGestione(tutti, 2026, "P02-05-04");
  uguale([dopo.differenza, dopo.chiusura?.id, restoDopoChiusura(dopo)], [380000, m.id, 10000]);
});

test("gestioni a parte: in perdita la differenza entra fra le uscite (fuori dal 3%)", () => {
  const movimenti = [
    mov("biglietti", "2026-03-10", [{ conto: BANCA, dare: 100000, avere: 0 }, { conto: "P02-05-04", dare: 0, avere: 100000 }], "entrata"),
    mov("luci", "2026-04-02", [{ conto: "P02-05-04", dare: 250000, avere: 0 }, { conto: BANCA, dare: 0, avere: 250000 }], "uscita"),
  ];
  const m = movimentoChiusura({ gestione: teatro, anno: 2026, ricavi: 100000, costi: 250000, data: "2026-12-31" });
  uguale(m.righe, [{ conto: "U08-02-11", dare: 150000, avere: 0 }, { conto: "P02-05-04", dare: 0, avere: 150000 }]);
  contiene([m.descr], "perdita");
  uguale(verificaMovimento(m, { conti, anno: 2026 }), []);
  const tutti = [...movimenti, m];
  const R = calcolaRendiconto(tutti, 2026, { conti });
  uguale([R.entrate, R.uscite, R.avanzo], [0, 150000, -150000], "entra solo la perdita, fra le uscite");
  uguale(R.contributo.totale, 0, "la perdita non cambia il 3%");
  const dopo = situazioneGestione(tutti, 2026, "P02-05-04");
  uguale([dopo.differenza, restoDopoChiusura(dopo)], [-150000, 0], "il conto della gestione torna a zero");
});

test("gestioni a parte: pareggio, data sbagliata o voce mancante non si registrano", () => {
  const prova = (x, g = teatro) => { try { movimentoChiusura({ gestione: g, anno: 2026, data: "2026-12-31", ...x }); return ""; } catch (e) { return e.message; } };
  contiene([prova({ ricavi: 100, costi: 100 })], "uguali");
  contiene([prova({ ricavi: 100, costi: 0, data: "2025-12-31" })], "2026");
  contiene([prova({ ricavi: 1, costi: 0 }, { ...teatro, voce: "" })], "voce di entrata");
  contiene([prova({ ricavi: 0, costi: 1 }, { ...teatro, perdita: "" })], "voce di uscita");
  uguale(prova({ ricavi: 0, costi: 1 }, { ...teatro, voce: "" }), "", "per una perdita basta la voce di uscita");
  vero(true);
});

test("gestioni a parte: un conto o una voce eliminati dal piano dei conti non restano nell'elenco", () => {
  // P02-05-06 manca del tutto (l'archivio non dà i conti eliminati), P02-05-05 ed E01-05-03 sono segnati come eliminati
  const conti = new Map([
    ["P02-05-04", { codice: "P02-05-04", nome: "Gestione teatro" }],
    ["P02-05-05", { codice: "P02-05-05", nome: "Gestione campi scuola", eliminato: true }],
    ["E01-05-03", { codice: "E01-05-03", nome: "Ricavi campi", eliminato: true }],
  ]);
  const imp = [{ conto: "P02-05-05", nome: "Campi scuola", voce: "", parole: [] }, { conto: "P02-05-06", nome: "Cinema", voce: "", parole: [] }, { conto: "P02-05-04", nome: "Teatro", voce: "E01-05-03", parole: [] }];
  uguale(elencoGestioni(imp, { attivo: true }, conti), [{ conto: "P02-05-04", nome: "Teatro", voce: "", perdita: "", parole: [], causali: ETE_UTE }]);
});

test("gestioni a parte: le causali le sceglie ogni parrocchia (anche diverse da ETE e UTE)", () => {
  const imp = [{ conto: "P02-05-04", nome: "Teatro", causali: { entrata: { codice: "ecs ", descr: " Entrate cinema" }, uscita: {} } }];
  uguale(elencoGestioni(imp, { attivo: true }, new Map())[0].causali, { entrata: { codice: "ECS", descr: "Entrate cinema" }, uscita: { codice: "", descr: "" } });
});
