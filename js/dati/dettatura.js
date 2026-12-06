// Trascrizione della voce in testo, per «Detta registrazione» (pagina Registra).
//
// Oggi usa il dettato del browser (Web Speech API, italiano). Attenzione: in Chrome la voce viene trascritta
// dai server di Google (in Edge da Microsoft); il testo trascritto torna qui e resta su questo computer.
// Nessun altro servizio esterno.
//
// Il «motore» è sostituibile: un domani una trascrizione sul computer (es. Whisper) basta che offra le stesse
// tre cose — nome, disponibile(), ascolta({…}) — e si attiva con usaMotore(motore).

/** Motore del browser (Web Speech API). */
export const motoreBrowser = {
  nome: "dettato del browser",
  disponibile: () => Boolean(globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition),
  /**
   * Ascolta una frase. parziale(testo) mentre si parla; fine({testo, fiducia}) a frase finita (fiducia 0–1, 0 = non nota);
   * errore(messaggio) se qualcosa va storto. Restituisce {ferma()} per smettere prima.
   */
  ascolta({ lingua = "it-IT", parziale = () => {}, fine = () => {}, errore = () => {} }) {
    const R = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
    const r = new R();
    r.lang = lingua;
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    let testo = "", fiducia = 0, sbaglio = null;
    r.onresult = (ev) => {
      let finale = "", provvisorio = "", f = [];
      for (const ris of ev.results) {
        if (ris.isFinal) { finale += ris[0].transcript; if (ris[0].confidence > 0) f.push(ris[0].confidence); }
        else provvisorio += ris[0].transcript;
      }
      testo = (finale + provvisorio).trim();
      if (f.length) fiducia = Math.min(...f);
      parziale(testo);
    };
    r.onerror = (ev) => { sbaglio = MESSAGGI[ev.error] ?? `Il dettato non ha funzionato (${ev.error}).`; };
    r.onend = () => { if (sbaglio && !testo) errore(sbaglio); else fine({ testo, fiducia }); };
    r.start();
    return { ferma: () => r.stop() };
  },
};

const MESSAGGI = {
  "not-allowed": "Il browser non ha il permesso di usare il microfono: lo conceda (icona a sinistra dell'indirizzo) e riprovi.",
  "service-not-allowed": "Il dettato non è permesso in questo browser. Scriva la frase a mano.",
  "no-speech": "Non ho sentito niente: riprovi parlando vicino al microfono.",
  "audio-capture": "Non trovo il microfono: controlli che sia collegato.",
  "network": "Il dettato del browser ha bisogno di internet: controlli la connessione, oppure scriva la frase a mano.",
  "aborted": "Dettato interrotto.",
  "language-not-supported": "Il dettato in italiano non è disponibile in questo browser.",
};

let motore = motoreBrowser;
/** Il motore di trascrizione in uso. */
export const motoreDettatura = () => motore;
/** Per sostituire il dettato del browser con un altro (es. una trascrizione sul computer). */
export function usaMotore(nuovo) { motore = nuovo; }
