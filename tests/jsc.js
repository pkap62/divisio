// Punto di partenza per il motore JavaScript del Mac (jsc). Vedi esegui.sh.
import { esegui } from "./tutti.js";

// jsc ha solo setTimeout: qui si aggiungono clearTimeout, setInterval e clearInterval come nei browser.
const annullati = new Set();
let prossimo = 0;
const setTimeoutVero = setTimeout;
globalThis.setTimeout = (f, ms = 0, ...a) => { const id = ++prossimo; setTimeoutVero(() => { if (!annullati.delete(id)) f(...a); }, ms); return id; };
globalThis.clearTimeout = (id) => { if (id != null) annullati.add(id); };
globalThis.setInterval = (f, ms) => {
  const id = ++prossimo;
  const giro = () => setTimeoutVero(() => { if (annullati.delete(id)) return; f(); giro(); }, ms);
  giro();
  return id;
};
globalThis.clearInterval = globalThis.clearTimeout;

esegui((t) => print(t)).then((ok) => { if (!ok) throw new Error("Alcuni test sono falliti"); });
