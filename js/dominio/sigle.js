// Sigla di un movimento (facoltativa): un'etichetta breve scelta da chi registra (es. "TETTO" su tutte le spese del tetto),
// per ritrovare insieme movimenti di voci diverse. Sta nel movimento: m.sigla. Non cambia la voce né i conti.

export const LUNGHEZZA_SIGLA = 20;
const semplice = (s) => pulisciSigla(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Come si salva: maiuscola, senza spazi in più (" tetto  2026 " → "TETTO 2026"). */
export const pulisciSigla = (s) => String(s ?? "").trim().replace(/\s+/g, " ").toUpperCase().slice(0, LUNGHEZZA_SIGLA).trim();

/** La stessa sigla: maiuscole e accenti non contano. */
export const stessaSigla = (a, b) => semplice(a) === semplice(b);

/** Sigle già usate nei movimenti, in ordine alfabetico: [{ sigla, quanti }]. */
export function sigleUsate(movimenti) {
  const conta = new Map();
  for (const m of movimenti) {
    if (m.eliminato || !pulisciSigla(m.sigla)) continue;
    const k = semplice(m.sigla), x = conta.get(k);
    if (x) x.quanti++; else conta.set(k, { sigla: pulisciSigla(m.sigla), quanti: 1 });
  }
  return [...conta.values()].sort((a, b) => a.sigla.localeCompare(b.sigla, "it", { numeric: true }));
}
