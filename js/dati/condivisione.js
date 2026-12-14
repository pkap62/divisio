// Lavorare in più persone tramite una cartella condivisa (es. Google Drive per desktop).
//
// Regola semplice che evita i conflitti: ogni computer scrive SOLO il proprio file
// "divisio-<computer>.json" e legge quelli degli altri. Ogni file contiene tutti i dati
// che quel computer conosce; l'unione tiene, per ogni record, la modifica più recente.
// Ogni file è anche una copia di sicurezza valida (si può ripristinare da Impostazioni).
//
// Perché i dati arrivino in fretta e senza "buchi":
//  - un controllo che resta appeso (Google Drive che scarica un file, cartella che non risponde)
//    viene abbandonato dopo un po', così il controllo successivo può partire;
//  - i file che non sono cambiati dall'ultima volta non si rileggono (controllo leggero ogni pochi secondi);
//  - un file letto a metà (Drive lo sta ancora scaricando) si riprova dopo pochi secondi, senza aspettare il giro successivo.

import { creaBackup, verificaDati } from "../dominio/backup.js";
import { ordinaDati } from "../dominio/unione.js";

export const FILE_DIVISIO = /^divisio-.+\.json$/i;
export const nomeFile = (dispositivo) => `divisio-${String(dispositivo).slice(0, 8)}.json`;

const SCADENZA_PASSAGGIO_MS = 60000;   // oltre questo tempo un controllo appeso viene abbandonato
const RIPROVA_MS = 6000;               // dopo un file letto a metà
const GIRI_PER_RILETTURA_COMPLETA = 10; // ogni tanto si rilegge tutto, anche i file che sembrano uguali

/**
 * arch:       { esporta(), unisci(dati) → numero di record cambiati }
 * cartella:   { elenca() → [{nome, firma?, leggi()}], scrivi(nome, testo) }
 *             firma = "data di modifica + dimensione" del file: se è uguale all'ultima volta, il file non si rilegge.
 * dispositivo: identificativo di questo computer; autore(): nome di chi lo usa
 */
export function creaCondivisione({ arch, cartella, dispositivo, autore = () => "", adesso = () => new Date(), scadenzaMs = SCADENZA_PASSAGGIO_MS, riprovaMs = RIPROVA_MS }) {
  const mio = nomeFile(dispositivo);
  let ultimoScritto = null;            // contenuto dell'ultimo file scritto (per non riscriverlo uguale)
  let inCorso = null, ancora = false, forzaProssimo = false;
  const ascoltatori = new Set();
  const stato = { ultimaVolta: null, ultimaScrittura: null, altri: [], avvisi: [], problema: null, arrivati: 0 };
  // file già letti e uniti: nome → { firma, altro?, avviso? } (non c'è se il file era illeggibile: si riprova)
  const letti = new Map();
  let giri = 0;

  async function passaggio(parziale, completo) {
    const avvisi = [], altri = [];
    let daRiprovare = false;
    const elenco = (await cartella.elenca()).filter((f) => FILE_DIVISIO.test(f.nome));
    for (const nome of [...letti.keys()]) if (!elenco.some((f) => f.nome === nome)) letti.delete(nome);   // file sparito dalla cartella
    for (const f of elenco) {
      const prima = letti.get(f.nome);
      if (!completo && prima && f.firma != null && prima.firma === f.firma) {   // non è cambiato: niente da rileggere
        if (prima.avviso) avvisi.push(prima.avviso);
        if (prima.altro) altri.push(prima.altro);
        continue;
      }
      let j;
      try { j = JSON.parse(await f.leggi()); }
      catch { avvisi.push(`${f.nome}: non leggibile in questo momento (forse Google Drive lo sta ancora scaricando). Divisio riprova da solo.`); daRiprovare = true; continue; }
      const scarta = (avviso) => { avvisi.push(avviso); letti.set(f.nome, { firma: f.firma, avviso }); };
      if (j?.app !== "Divisio" || !j.dati) { scarta(`${f.nome}: non è un file di Divisio.`); continue; }
      const errori = verificaDati(j.dati);
      if (errori.length) { scarta(`${f.nome}: ignorato (${errori[0]})`); continue; }
      if (f.nome === mio) { if (ultimoScritto === null) ultimoScritto = JSON.stringify(ordinaDati(j.dati)); }
      const altro = f.nome === mio ? null : { nome: f.nome, autore: j.autore || "senza nome", salvatoIl: j.salvatoIl };
      if (altro) altri.push(altro);
      parziale.arrivati += await arch.unisci(j.dati);
      letti.set(f.nome, { firma: f.firma, altro });
    }
    const dati = ordinaDati(arch.esporta());
    const testo = JSON.stringify(dati);
    let scritto = false;
    if (testo !== ultimoScritto) {
      const copia = creaBackup(dati, adesso());
      await cartella.scrivi(mio, JSON.stringify({ ...copia, tipo: "condivisione", dispositivo, autore: autore() }));
      ultimoScritto = testo;
      scritto = true;
      stato.ultimaScrittura = copia.salvatoIl;
    }
    return { arrivati: parziale.arrivati, scritto, altri, avvisi, daRiprovare };
  }

  /** Esegue fn, ma la abbandona se non finisce entro ms (così un controllo appeso non blocca per sempre i successivi). */
  const entro = (ms, fn) => new Promise((ok, ko) => {
    const t = setTimeout(() => ko(new Error("La cartella non risponde (Google Drive è acceso e connesso?)")), ms);
    fn().then((v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); ko(e); });
  });

  /**
   * Legge i file degli altri e aggiorna il proprio. Chiamate sovrapposte vengono accodate.
   * { forza: true } rilegge tutti i file anche se sembrano uguali (pulsante «Aggiorna adesso»).
   */
  async function sincronizza({ forza = false } = {}) {
    if (forza) forzaProssimo = true;
    if (inCorso) { ancora = true; return inCorso; }
    inCorso = (async () => {
      let esito;
      do {
        ancora = false;
        const parziale = { arrivati: 0 };
        const completo = forzaProssimo || giri % GIRI_PER_RILETTURA_COMPLETA === 0;
        forzaProssimo = false;
        giri++;
        try {
          esito = await entro(scadenzaMs, () => passaggio(parziale, completo));
          Object.assign(stato, { ultimaVolta: adesso().toISOString(), altri: esito.altri, avvisi: esito.avvisi, problema: null, arrivati: esito.arrivati });
          if (esito.daRiprovare) riprova();
        } catch (e) {
          stato.problema = e?.message || String(e);
          // i dati già arrivati prima dell'errore ci sono comunque: la pagina deve poterli mostrare
          esito = { errore: stato.problema, arrivati: parziale.arrivati };
          giri = 0;   // al prossimo giro si rilegge tutto
          riprova(riprovaMs * 2);
        }
        ascoltatori.forEach((f) => f(stato, esito));
      } while (ancora);
      return esito;
    })().finally(() => { inCorso = null; });
    return inCorso;
  }

  let timerModifica = null, timerPeriodico = null, timerRiprova = null;
  /** Nuovo tentativo a breve (solo mentre la condivisione è accesa, cioè dopo avvia()). */
  function riprova(ms = riprovaMs) { if (!timerPeriodico) return; clearTimeout(timerRiprova); timerRiprova = setTimeout(() => sincronizza(), ms); }
  return {
    stato, mio, sincronizza,
    ascolta(f) { ascoltatori.add(f); return () => ascoltatori.delete(f); },
    /** Dopo una modifica locale: sincronizza fra poco (raggruppa più modifiche ravvicinate, ma non le rimanda all'infinito). */
    programma(ms = 2000) { if (timerModifica) return; timerModifica = setTimeout(() => { timerModifica = null; sincronizza(); }, ms); },
    avvia(ogniMs = 15000) { clearInterval(timerPeriodico); timerPeriodico = setInterval(() => sincronizza(), ogniMs); return sincronizza({ forza: true }); },
    ferma() { clearInterval(timerPeriodico); timerPeriodico = null; clearTimeout(timerModifica); clearTimeout(timerRiprova); timerModifica = timerRiprova = null; },
  };
}

/** Cartella vera scelta dall'utente (Chrome/Edge: File System Access API). */
export function cartellaDaHandle(handle) {
  return {
    nome: handle.name,
    async elenca() {
      const out = [];
      for await (const [nome, h] of handle.entries()) {
        if (h.kind !== "file" || !FILE_DIVISIO.test(nome)) continue;
        let file;
        try { file = await h.getFile(); }
        catch { out.push({ nome, firma: null, leggi: async () => { throw new Error("file non disponibile"); } }); continue; }   // si segnala come "non leggibile" e si riprova
        out.push({ nome, firma: `${file.lastModified}:${file.size}`, leggi: () => file.text() });
      }
      return out;
    },
    async scrivi(nome, testo) {
      const fh = await handle.getFileHandle(nome, { create: true });
      const w = await fh.createWritable();
      await w.write(testo);
      await w.close();
    },
  };
}
