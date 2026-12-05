import { test, uguale, vero, contiene, casuale } from "./mini.js";
import { scritturaSemplice, scritturaPiuVoci, scritturaApertura, verificaMovimento, quadra, totaliRighe, analizza, CONTO_PATRIMONIO } from "../js/dominio/scritture.js";
import { riepilogoAnno } from "../js/dominio/saldi.js";
import { sottocontiIniziali, isCassaBanca, tipoDi } from "../js/dominio/piano.js";
import { causaleProposta, causaleDa, causaliPer, contoAmmesso, causalePerSpostamento, etichettaCausale, libera, CAUSALI, impostaCausaliGestioni, causaliDelleGestioni } from "../js/dominio/causali.js";

const CASSA = "A02-01-01", BANCA = "A02-01-02";
// gestioni a parte con le loro causali (come le scrive la parrocchia in Impostazioni)
const TEATRO = { conto: "P02-05-04", nome: "Teatro", causali: { entrata: { codice: "ETE", descr: "Entrate Teatro" }, uscita: { codice: "UTE", descr: "Uscite Teatro" } } };
const CAMPI = { conto: "P02-05-05", nome: "Campi scuola", causali: { entrata: { codice: "ECS", descr: "Entrate campi scuola" }, uscita: { codice: "", descr: "" } } };
// Di partenza c'è solo la cassa: per le prove si aggiunge una banca, come farebbe la parrocchia.
const conti = new Map([...sottocontiIniziali(), { codice: "A02-01-02", nome: "Banca di prova", attivo: true }].map((c) => [c.codice, c]));
const mov = (tipo, righe, extra = {}) => ({ data: "2026-03-01", descr: "prova", tipo, righe, ...extra });

test("entrata: Dare cassa / Avere voce", () => {
  const r = scritturaSemplice({ tipo: "entrata", importo: 5000, voce: "E01-03-05", cassa: CASSA });
  uguale(r, [{ conto: CASSA, dare: 5000, avere: 0 }, { conto: "E01-03-05", dare: 0, avere: 5000 }]);
  vero(quadra(r));
});

test("uscita: Dare voce / Avere banca", () => {
  const r = scritturaSemplice({ tipo: "uscita", importo: 18640, voce: "U08-01-01", cassa: BANCA });
  uguale(r, [{ conto: "U08-01-01", dare: 18640, avere: 0 }, { conto: BANCA, dare: 0, avere: 18640 }]);
  vero(quadra(r));
});

test("spostamento: Dare conto che riceve / Avere conto da cui escono", () => {
  const r = scritturaSemplice({ tipo: "spostamento", importo: 70000, da: CASSA, verso: BANCA });
  uguale(r, [{ conto: BANCA, dare: 70000, avere: 0 }, { conto: CASSA, dare: 0, avere: 70000 }]);
});

test("colletta imperata: raccolta e versamento si annullano sul debito verso la Diocesi", () => {
  const ms = [
    mov("entrata", scritturaSemplice({ tipo: "entrata", importo: 56000, voce: "PG1-01-08", cassa: CASSA })),
    mov("uscita", scritturaSemplice({ tipo: "uscita", importo: 56000, voce: "PG1-01-08", cassa: BANCA })),
  ];
  const r = riepilogoAnno(ms, 2026);
  uguale(r.colletteDaVersare, 0);
  uguale(r.entrate, 0, "una colletta imperata non è un'entrata della parrocchia");
});

test("verifica: un movimento corretto non ha errori", () => {
  const m = mov("entrata", scritturaSemplice({ tipo: "entrata", importo: 100, voce: "E01-02-01", cassa: CASSA }));
  uguale(verificaMovimento(m, { conti, anno: 2026 }), []);
});

test("verifica: Dare diverso da Avere viene rifiutato", () => {
  const m = mov("pd", [{ conto: "U08-01-01", dare: 10000, avere: 0 }, { conto: BANCA, dare: 0, avere: 8000 }]);
  contiene(verificaMovimento(m, { conti }), "mancano 20,00 € in Avere");
});

test("verifica: tutti gli altri errori", () => {
  const ok = [{ conto: CASSA, dare: 100, avere: 0 }, { conto: "E01-02-01", dare: 0, avere: 100 }];
  contiene(verificaMovimento({ ...mov("entrata", ok), descr: "  " }), "descrizione");
  contiene(verificaMovimento({ ...mov("entrata", ok), data: "" }), "data");
  contiene(verificaMovimento(mov("entrata", ok), { anno: 2025 }), "nell'anno 2025");
  contiene(verificaMovimento(mov("pd", [ok[0]])), "almeno due righe");
  contiene(verificaMovimento(mov("pd", [{ conto: "X99-01-01", dare: 100, avere: 0 }, ok[1]])), "non esiste");
  contiene(verificaMovimento(mov("pd", [{ conto: "U08-01-99", dare: 100, avere: 0 }, ok[1]]), { conti }), "non esiste");
  contiene(verificaMovimento(mov("pd", [{ conto: CASSA, dare: 100, avere: 100 }, ok[1], { conto: "E01-02-02", dare: 0, avere: 0 }])), "sia Dare sia Avere");
  contiene(verificaMovimento(mov("pd", [...ok, { conto: "E01-02-02", dare: 0, avere: 0 }])), "senza importo");
  contiene(verificaMovimento(mov("pd", [{ conto: CASSA, dare: 10.5, avere: 0 }, ok[1]])), "non valido");
  contiene(verificaMovimento(mov("pd", [{ conto: CASSA, dare: -100, avere: 0 }, { conto: "E01-02-01", dare: -100, avere: 0 }])), "non valido");
  contiene(verificaMovimento(mov("spostamento", scritturaSemplice({ tipo: "spostamento", importo: 100, da: CASSA, verso: CASSA }))), "due conti diversi");
  contiene(verificaMovimento(mov("entrata", [{ conto: "A03-03-02", dare: 100, avere: 0 }, ok[1]])), "cassa o la banca");
});

test("apertura: la differenza va nel Patrimonio netto", () => {
  const r = scritturaApertura([{ conto: CASSA, importo: 85000 }, { conto: BANCA, importo: 1240000 }, { conto: "PG1-01-08", importo: 30000 }]);
  vero(quadra(r));
  uguale(r.find((x) => x.conto === CONTO_PATRIMONIO), { conto: CONTO_PATRIMONIO, dare: 0, avere: 1295000 });
  uguale(r.find((x) => x.conto === "PG1-01-08"), { conto: "PG1-01-08", dare: 0, avere: 30000 });
});

test("apertura: banca in rosso e patrimonio negativo restano in quadratura", () => {
  const r = scritturaApertura([{ conto: BANCA, importo: -50000 }, { conto: "P02-05-03", importo: 10000 }]);
  vero(quadra(r));
  uguale(r, [
    { conto: BANCA, dare: 0, avere: 50000 },
    { conto: "P02-05-03", dare: 0, avere: 10000 },
    { conto: CONTO_PATRIMONIO, dare: 60000, avere: 0 },
  ]);
  uguale(scritturaApertura([{ conto: CASSA, importo: 0 }]), [], "importi a zero ignorati");
});

test("analizza: tipo e importo per gli elenchi", () => {
  uguale(analizza(mov("entrata", scritturaSemplice({ tipo: "entrata", importo: 500, voce: "E01-02-01", cassa: CASSA }))).segno, 1);
  const u = analizza(mov("uscita", scritturaSemplice({ tipo: "uscita", importo: 500, voce: "U08-01-01", cassa: BANCA })));
  uguale([u.tipo, u.importo, u.segno], ["uscita", 500, -1]);
  const s = analizza(mov("spostamento", scritturaSemplice({ tipo: "spostamento", importo: 700, da: CASSA, verso: BANCA })));
  uguale([s.tipo, s.importo, s.da, s.verso], ["spostamento", 700, CASSA, BANCA]);
  uguale(analizza(mov("pd", [{ conto: "U10-01-01", dare: 900, avere: 0 }, { conto: "P03-01-01", dare: 0, avere: 900 }])).tipo, "senzaCassa");
});

test("quadratura su 2000 movimenti casuali: Dare = Avere e stato patrimoniale in equilibrio", () => {
  const rnd = casuale(7);
  const tutti = [...conti.keys()];
  const casse = tutti.filter(isCassaBanca);
  const voci = { entrata: tutti.filter((c) => tipoDi(c) !== "U" && !isCassaBanca(c) && tipoDi(c) !== "PAT"),
                 uscita: tutti.filter((c) => tipoDi(c) !== "E" && !isCassaBanca(c) && tipoDi(c) !== "PAT") };
  const pick = (l) => l[Math.floor(rnd() * l.length)];
  const ms = [{ ...mov("apertura", scritturaApertura([{ conto: CASSA, importo: 85000 }, { conto: BANCA, importo: -1200 }, { conto: "PG1-01-03", importo: 30000 }])), data: "2026-01-01" }];
  for (let i = 0; i < 2000; i++) {
    const tipo = pick(["entrata", "uscita", "spostamento", "pd"]);
    const importo = 1 + Math.floor(rnd() * 500000);
    let righe;
    if (tipo === "pd") {
      const a = 1 + Math.floor(rnd() * 100000), b = 1 + Math.floor(rnd() * 100000);
      righe = [{ conto: pick(tutti), dare: a + b, avere: 0 }, { conto: pick(tutti), dare: 0, avere: a }, { conto: pick(tutti), dare: 0, avere: b }];
    } else if (tipo === "spostamento") {
      const da = pick(casse); righe = scritturaSemplice({ tipo, importo, da, verso: pick(casse.filter((c) => c !== da)) });
    } else righe = scritturaSemplice({ tipo, importo, voce: pick(voci[tipo]), cassa: pick(casse) });
    const m = { id: i + 2, data: `2026-${String(1 + Math.floor(rnd() * 12)).padStart(2, "0")}-15`, descr: `mov ${i}`, tipo, righe };
    uguale(verificaMovimento(m, { conti, anno: 2026 }), [], `movimento ${i}`);
    ms.push(m);
  }
  const t = totaliRighe(ms.flatMap((m) => m.righe));
  uguale(t.dare, t.avere, "somma Dare = somma Avere");
  const r = riepilogoAnno(ms, 2026);
  vero(r.quadra, `Attività ${r.attivita} ≠ Passività ${r.passivita} + Patrimonio ${r.patrimonio} + Avanzo ${r.avanzo}`);
});

test("cassa e banche: numero e ordine seguono la sequenza di scelta, come in UNIO", async () => {
  const { casseInOrdine, prossimoCodiceCassa } = await import("../js/dominio/piano.js");
  const nomi = (cs) => casseInOrdine(cs).map((c) => c.nome);
  // l'ordine è quello dei numeri, anche per i dati salvati con il vecchio campo "ordine"
  const conti = [{ codice: "A02-01-04", nome: "UniCredit", ordine: 2 }, { codice: "A02-01-03", nome: "PayPal", ordine: 100 },
    { codice: "A02-01-02", nome: "Banca BPM" }, { codice: "A02-01-01", nome: "Cassa" }];
  uguale(nomi(conti), ["Cassa", "Banca BPM", "PayPal", "UniCredit"]);
  // la banca scelta adesso prende il numero dopo l'ultima, anche se prima c'è un numero libero
  uguale(prossimoCodiceCassa(["A02-01-01", "A02-01-02", "A02-01-04"]), "A02-01-05");
  uguale(prossimoCodiceCassa(["A02-01-01"]), "A02-01-02");
  uguale(prossimoCodiceCassa([]), "A02-01-02");
  uguale(prossimoCodiceCassa(["A02-01-01", "U08-01-09"]), "A02-01-02");
  vero(!casseInOrdine([{ codice: "E01-02-01", nome: "x" }]).length, "solo casse e banche");
});
test("di partenza solo la cassa; le banche prendono i numeri man mano (02, 03…)", async () => {
  const { prossimoCodiceCassa } = await import("../js/dominio/piano.js");
  uguale(sottocontiIniziali().filter((c) => isCassaBanca(c.codice)).map((c) => c.nome), ["Cassa"]);
  const codici = sottocontiIniziali().map((c) => c.codice);
  uguale(prossimoCodiceCassa(codici), "A02-01-02");
  uguale(prossimoCodiceCassa([...codici, "A02-01-02"]), "A02-01-03");
});

test("vecchi 'Banca' e 'PayPal' predefiniti: tolti solo se mai toccati né usati", async () => {
  const { cassePredefiniteDaTogliere, contiVisibili } = await import("../js/dominio/piano.js");
  const O = "2000-01-01T00:00:00.000Z";
  const conti = new Map([
    ["A02-01-01", { codice: "A02-01-01", nome: "Cassa", modificatoIl: O }],
    ["A02-01-02", { codice: "A02-01-02", nome: "Banca", modificatoIl: O }],
    ["A02-01-03", { codice: "A02-01-03", nome: "PayPal", attivo: false, modificatoIl: O }],
  ]);
  const codici = (l) => l.map((c) => c.codice);
  uguale(codici(cassePredefiniteDaTogliere(conti, [], O)), ["A02-01-02", "A02-01-03"]);
  // Usata in un movimento (anche nei saldi di apertura): resta.
  const usa = [{ righe: [{ conto: "A02-01-02" }, { conto: "E01-02-01" }] }];
  uguale(codici(cassePredefiniteDaTogliere(conti, usa, O)), ["A02-01-03"]);
  // Movimento eliminato: non conta.
  uguale(codici(cassePredefiniteDaTogliere(conti, [{ ...usa[0], eliminato: true }], O)), ["A02-01-02", "A02-01-03"]);
  // Rinominata dalla parrocchia: resta.
  conti.set("A02-01-02", { ...conti.get("A02-01-02"), nome: "Intesa", modificatoIl: "2026-05-01T10:00:00.000Z" });
  uguale(codici(cassePredefiniteDaTogliere(conti, [], O)), ["A02-01-03"]);
  // I tolti non si vedono, a meno che un movimento (es. da un altro computer) li usi.
  conti.set("A02-01-03", { ...conti.get("A02-01-03"), eliminato: true });
  uguale([...contiVisibili(conti, []).keys()], ["A02-01-01", "A02-01-02"]);
  uguale([...contiVisibili(conti, [{ righe: [{ conto: "A02-01-03" }] }]).keys()], ["A02-01-01", "A02-01-02", "A02-01-03"]);
});

test("più voci: la cassa riceve il totale, ogni voce la sua parte con il dettaglio", () => {
  const r = scritturaPiuVoci({ tipo: "entrata", cassa: CASSA, voci: [
    { voce: "E01-03-05", importo: 30000, nota: "Esequie A" }, { voce: "E01-03-05", importo: 50000, nota: " " }, { voce: "E01-03-05", importo: 5000 }] });
  uguale(r, [{ conto: CASSA, dare: 85000, avere: 0 }, { conto: "E01-03-05", dare: 0, avere: 30000, nota: "Esequie A" },
    { conto: "E01-03-05", dare: 0, avere: 50000 }, { conto: "E01-03-05", dare: 0, avere: 5000 }]);
  uguale(verificaMovimento(mov("entrata", r), { conti }), []);
  uguale(analizza(mov("entrata", r)).importo, 85000);
  const u = scritturaPiuVoci({ tipo: "uscita", cassa: BANCA, voci: [{ voce: "U08-01-01", importo: 1000 }, { voce: "U08-01-02", importo: 2000 }] });
  uguale(u, [{ conto: "U08-01-01", dare: 1000, avere: 0 }, { conto: "U08-01-02", dare: 2000, avere: 0 }, { conto: BANCA, dare: 0, avere: 3000 }]);
  uguale(scritturaPiuVoci({ tipo: "entrata", cassa: CASSA, voci: [{ voce: "E01-03-05", importo: 5000 }] }),
    scritturaSemplice({ tipo: "entrata", importo: 5000, voce: "E01-03-05", cassa: CASSA }), "con una voce è come prima");
});

test("causale: proposta dalla voce, prima quella già usata, poi quella di UNIO che ha la voce", () => {
  uguale(causaleProposta("E01-03-05", "entrata"), "Offerte per Sacramenti");
  uguale(causaleProposta("U01-02-02", "uscita"), "Spese per il Culto");
  uguale(causaleProposta("U08-02-07", "uscita"), "Spese diverse", "le spese bancarie in più di tante causali non decidono la proposta");
  uguale(causaleProposta("U09-02-02", "uscita"), "Pagamento rata mutuo", "vince la voce più precisa");
  uguale(causaleProposta("Z99-01-01", "uscita"), "");
  uguale(causaleProposta("P02-05-04", "entrata"), "", "nessuna gestione a parte: nessuna causale per il suo conto");
  impostaCausaliGestioni([TEATRO]);
  uguale(causaleProposta("P02-05-04", "entrata"), "Entrate Teatro");
  impostaCausaliGestioni([]);
  const usati = [1, 2].map((i) => ({ id: `x${i}`, causale: "Offerte ordinarie", righe: [{ conto: "E01-04-05", dare: 0, avere: 100 }, { conto: "A02-01-01", dare: 100, avere: 0 }] }));
  uguale(causaleProposta("E01-04-05", "entrata", usati), "Offerte ordinarie", "vince quella già usata con la stessa voce");
  const strani = [1, 2].map((i) => ({ id: `y${i}`, causale: "Offerte ordinarie", righe: [{ conto: "E01-03-05", dare: 0, avere: 100 }, { conto: "A02-01-01", dare: 100, avere: 0 }] }));
  uguale(causaleProposta("E01-03-05", "entrata", strani), "Offerte per Sacramenti", "una causale usata che non ammette la voce non si propone");
});

test("causali: elenco della Diocesi, voci ammesse come in UNIO", () => {
  uguale(CAUSALI.length, 39, "senza ETE e UTE, che sono di una parrocchia");
  const eoo = causaleDa("Offerte ordinarie");
  uguale(eoo.codice, "EOO");
  uguale(causaleDa("  offerte ORDINARIE "), eoo, "senza badare a maiuscole e spazi");
  uguale(causaleDa("EOO"), eoo);
  uguale(causaleDa("scritta a mano"), null);
  uguale(etichettaCausale("Offerte ordinarie"), "EOO · Offerte ordinarie");
  uguale(etichettaCausale("scritta a mano"), "scritta a mano");
  vero(contoAmmesso(eoo, "E01-04-02") && contoAmmesso(eoo, "E01-04-99"), "tutti i sottoconti della voce, anche quelli aggiunti dalla parrocchia");
  vero(contoAmmesso(eoo, "A02-01-01") && contoAmmesso(eoo, "A02-01-05"), "tutte le casse e banche");
  vero(!contoAmmesso(eoo, "E01-03-05") && !contoAmmesso(eoo, "U08-01-01"));
  vero(contoAmmesso(null, "U08-01-01"), "senza causale tutte le voci");
  const ucu = causaleDa("Spese per il Culto");
  vero(contoAmmesso(ucu, "U01-02-03") && contoAmmesso(ucu, "U08-02-07") && !contoAmmesso(ucu, "U08-02-01"), "spese bancarie in più, le altre spese diverse no");
  uguale(causaleDa("Entrate Teatro"), null, "senza gestioni a parte non c'è");
  impostaCausaliGestioni([TEATRO]);
  const ete = causaleDa("Entrate Teatro"), ute = causaleDa("UTE");
  vero(contoAmmesso(ete, "P02-05-04") && contoAmmesso(ete, "A02-01-01") && contoAmmesso(ute, "A02-01-02") && !contoAmmesso(ute, "U08-02-01"), "gestione con cassa e banca (in UNIO mancano)");
  uguale(etichettaCausale("Entrate Teatro"), "ETE · Entrate Teatro");
  impostaCausaliGestioni([]);
  vero(!contoAmmesso(causaleDa("Versamento in banca"), "E01-04-02"), "spostamento: solo casse e banche");
  const pf = causaleDa("Pagamento fattura");
  vero(contoAmmesso(pf, "P02-01-02") && contoAmmesso(pf, "A02-01-01") && !contoAmmesso(pf, "U05-01-01"));
  const atfr = causaleDa("ACCANTONAMENTO TFR");
  vero(!contoAmmesso(atfr, "A02-01-01"), "partita doppia: la cassa solo se la causale la prevede");
  vero(libera(causaleDa("MOVIMENTO DI PRIMA NOTA")) && contoAmmesso(causaleDa("MOVIMENTO DI PRIMA NOTA"), "E01-04-02"));
});

test("causali: quali si scelgono per ogni tipo di movimento", () => {
  const codici = (t) => causaliPer(t).map((c) => c.codice);
  vero(codici("entrata").includes("EOO") && !codici("entrata").includes("UCU") && !codici("entrata").includes("ETE"));
  impostaCausaliGestioni([TEATRO, CAMPI]);
  vero(codici("entrata").includes("ETE") && codici("uscita").includes("UTE") && codici("entrata").includes("ECS") && !codici("uscita").includes("ECS"));
  uguale(codici("spostamento"), ["PRE", "VER"]);
  uguale(causaliPer("pd").length, 42, "in partita doppia tutte (i campi scuola hanno solo quella di entrata)");
  impostaCausaliGestioni([]);
  uguale(causaliDelleGestioni([{ conto: "P02-05-05", nome: "X", causali: { entrata: { codice: "EOO", descr: "Altro" }, uscita: { codice: "UXX", descr: "Spese diverse" } } }]), [], "stesso codice o nome di una della Diocesi: no");
  uguale(causalePerSpostamento("A02-01-02", "A02-01-01"), "Prelevamento in banca");
  uguale(causalePerSpostamento("A02-01-01", "A02-01-02"), "Versamento in banca");
  uguale(causalePerSpostamento("A02-01-02", "A02-01-03"), "", "fra due banche nessuna");
});

test("piano di partenza come in UNIO (dicembre 2026): nomi di UNIO corretti, niente voci di una sola parrocchia", () => {
  const p = new Map(sottocontiIniziali().map((c) => [c.codice, c.nome]));
  uguale([p.get("U08-02-01"), p.get("U08-02-08"), p.get("P03-02-01"), p.get("PG1-01-08")],
    ["Acquisto cancelleria", "Canoni noleggio e concessioni licenze", "Fondo accantonamento TFR", "Missionaria"]);
  uguale([p.get("PG1-01-02"), p.get("PG1-01-06"), p.get("U09-01-06"), p.get("P02-01-01")], ["Carità del Papa", "Università Cattolica", "Bolli", "Fornitore 1"], "errori di UNIO corretti");
  contiene([p.get("E02-01-01")], "ristrutturazione");
  vero(!["P02-05-04", "U08-02-10", "U08-02-11", "E01-05-02", "E01-04-06", "U02-03-05", "U02-03-06", "A02-01-02"].some((k) => p.has(k)), "voci aggiunte da una parrocchia");
  uguale(p.size, 143);
});

test("piano di partenza: chi usa già Divisio prende i nomi di UNIO solo per le voci mai toccate", async () => {
  const { aggiornaPianoDiPartenza } = await import("../js/dominio/piano.js");
  const O = "2000-01-01T00:00:00.000Z", DOPO = "2026-05-01T10:00:00.000Z";
  const conti = new Map([
    ["U08-02-01", { codice: "U08-02-01", nome: "Cancelleria", modificatoIl: O }],
    ["U08-02-02", { codice: "U08-02-02", nome: "Pulizie chiesa", modificatoIl: DOPO }],          // rinominata dalla parrocchia
    ["U08-02-03", { codice: "U08-02-03", nome: "Fotocopie e stampati", modificatoIl: DOPO }],   // toccata (es. spenta e riaccesa)
    ["P02-05-04", { codice: "P02-05-04", nome: "Gestione teatro", attivo: false, modificatoIl: O }],
    ["U08-02-10", { codice: "U08-02-10", nome: "Software", modificatoIl: O }],
  ]);
  const r = aggiornaPianoDiPartenza(conti, [], O);
  uguale(r.rinominare.map((c) => [c.codice, c.nome]), [["U08-02-10", "Spese per software"], ["U08-02-01", "Acquisto cancelleria"]], "«Software» resta, col nome di UNIO");
  uguale(r.togliere.map((c) => c.codice), ["P02-05-04"]);
  const usa = [{ righe: [{ conto: "P02-05-04" }, { conto: "A02-01-01" }] }];
  uguale(aggiornaPianoDiPartenza(conti, usa, O).togliere.map((c) => c.codice), [], "usata: resta");
  uguale(aggiornaPianoDiPartenza(conti, [], O, new Set(["P02-05-04"])).togliere.map((c) => c.codice), [], "conto di una gestione a parte: resta");
});
