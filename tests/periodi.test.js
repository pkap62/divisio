import { test, uguale, vero } from "./mini.js";
import { sceltePeriodo, limitiPeriodo, stessoGiorno, anniDaProporre, annoAllAvvio } from "../js/dominio/periodi.js";

const OGGI = "2026-12-28";

test("periodi: tutto l'anno e trimestri", () => {
  uguale(limitiPeriodo({ periodo: "" }, 2026, OGGI), { da: "2026-01-01", a: "2026-12-31" });
  uguale(limitiPeriodo({ periodo: "T2" }, 2025, OGGI), { da: "2025-04-01", a: "2025-06-30" });
});

test("periodi: mese corrente, dal primo all'ultimo giorno", () => {
  uguale(limitiPeriodo({ periodo: "mese" }, 2026, OGGI), { da: "2026-12-01", a: "2026-12-31" });
  uguale(limitiPeriodo({ periodo: "mese" }, 2027, "2027-02-10"), { da: "2027-02-01", a: "2027-02-28" });
  uguale(limitiPeriodo({ periodo: "mese" }, 2028, "2028-02-10"), { da: "2028-02-01", a: "2028-02-29" }, "anno bisestile");
});

test("periodi: il mese corrente si propone solo nell'anno in corso", () => {
  vero(sceltePeriodo(2026, OGGI).some(([k, n]) => k === "mese" && n === "Mese corrente (dicembre)"));
  vero(!sceltePeriodo(2025, OGGI).some(([k]) => k === "mese"));
  uguale(sceltePeriodo(2025, OGGI).map(([k]) => k), ["", "T1", "T2", "T3", "T4", "date"]);
});

test("periodi: intervallo di date", () => {
  const scelta = (da, a) => limitiPeriodo({ periodo: "date", da, a }, 2026, OGGI);
  uguale(scelta("2026-03-15", "2026-05-10"), { da: "2026-03-15", a: "2026-05-10" });
  uguale(scelta("2026-03-15", "2026-03-15"), { da: "2026-03-15", a: "2026-03-15" }, "un giorno solo");
  uguale(scelta("2026-03-15", ""), { da: "2026-03-15", a: "2026-12-31" }, "senza «Al»: fino a fine anno");
  uguale(scelta("", "2026-03-15"), { da: "2026-01-01", a: "2026-03-15" }, "senza «Dal»: da inizio anno");
  vero(scelta("2026-05-10", "2026-03-15").errore, "date invertite");
  vero(scelta("2025-12-01", "2026-03-15").errore, "data di un altro anno");
});

test("periodi: cambiando anno le date passano allo stesso giorno", () => {
  uguale(stessoGiorno("2026-03-15", 2025), "2025-03-15");
  uguale(stessoGiorno("2028-02-29", 2027), "2027-02-28");
  uguale(stessoGiorno("", 2027), "");
});

test("anni: i due anni prima ci sono sempre; da dicembre si può scegliere anche l'anno dopo", () => {
  uguale(anniDaProporre("2026-11-30", 2026), [2026, 2025, 2024]);
  uguale(anniDaProporre("2026-12-01", 2026), [2027, 2026, 2025, 2024]);
  uguale(anniDaProporre("2027-01-01", 2027), [2027, 2026, 2025], "a gennaio 2027 il 2025 resta, anche senza movimenti");
  uguale(anniDaProporre("2027-01-01", 2026, [2023, 2026]), [2027, 2026, 2025, 2023]);
  uguale(anniDaProporre("2027-03-01", 2024), [2027, 2026, 2025, 2024]);
});

test("anni: alla prima apertura dell'anno nuovo si passa all'anno nuovo, una volta sola", () => {
  uguale(annoAllAvvio(null, null, 2026), 2026, "primo uso");
  uguale(annoAllAvvio(2026, 2026, 2027), 2027, "prima apertura di gennaio");
  uguale(annoAllAvvio(2026, null, 2027), 2027, "non si sa quando si è aperto l'ultima volta");
  uguale(annoAllAvvio(2026, 2027, 2027), 2026, "poi si può tornare a lavorare sull'anno prima");
  uguale(annoAllAvvio(2027, 2026, 2026), 2027, "anno dopo scelto a dicembre");
  uguale(annoAllAvvio(2027, 2026, 2027), 2027, "scelto a dicembre e riaperto a gennaio");
});
