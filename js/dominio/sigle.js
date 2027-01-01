// Sigle delle voci (facoltative): una parola breve scelta dalla parrocchia (es. "FUN" per i funerali, "LUCE" per la bolletta)
// con cui richiamare una voce in Registra e in Ricerche. La sigla sta nel sottoconto: { codice, nome, sigla }.

const LUNGHEZZA = 10;
const semplice = (s) => String(s ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Come si salva: maiuscola e senza spazi ("fun " → "FUN"). */
export const pulisciSigla = (s) => String(s ?? "").replace(/\s+/g, "").toUpperCase();

/** Sottoconto con questa sigla (maiuscole e accenti non contano); null se nessuno. conti: elenco di sottoconti. */
export function contoPerSigla(conti, testo) {
  const q = semplice(testo);
  if (!q) return null;
  for (const c of conti) if (!c.eliminato && semplice(c.sigla) === q) return c;
  return null;
}

/** Perché la sigla non si può dare a quel sottoconto; "" se va bene (anche vuota: la sigla si toglie). */
export function problemaSigla(conti, codice, sigla) {
  const s = pulisciSigla(sigla);
  if (!s) return "";
  if (s.length > LUNGHEZZA) return `La sigla «${s}» è troppo lunga: al massimo ${LUNGHEZZA} lettere o cifre.`;
  if (!/^[\p{L}\p{N}]+$/u.test(s)) return "Nella sigla si possono usare solo lettere e cifre.";
  const altro = contoPerSigla([...conti].filter((c) => c.codice !== codice), s);
  return altro ? `La sigla «${s}» è già di «${altro.nome}» (${altro.codice}).` : "";
}
