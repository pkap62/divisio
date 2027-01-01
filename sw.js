// Service worker: permette a Divisio di aprirsi anche senza internet.
// Contiene SOLO i file del programma, mai i dati della parrocchia.
// A ogni nuova versione cambiare VERSIONE (così i computer scaricano i file aggiornati).

const VERSIONE = "divisio-0.21.0";
const FILE = [
  "./", "index.html", "guida.html", "manifest.webmanifest", "css/divisio.css",
  "icone/icona-32.png", "icone/icona-180.png", "icone/icona-192.png", "icone/icona-512.png",
  "js/app.js", "js/versione.js", "js/dati/db.js", "js/dati/archivio.js", "js/dati/condivisione.js",
  "js/dominio/importi.js", "js/dominio/piano.js", "js/dominio/scritture.js", "js/dominio/saldi.js", "js/dominio/periodi.js",
  "js/dominio/backup.js", "js/dominio/csv.js", "js/dominio/unione.js", "js/dominio/rendiconto.js", "js/dominio/unio.js", "js/dominio/ponte.js", "js/dominio/importaUNIO.js",
  "js/dominio/fatture.js", "js/dominio/fatturePDF.js", "js/dominio/scadenzario.js", "js/dominio/suggerimenti.js", "js/dati/pdf.js",
  "js/dominio/estrattoConto.js", "js/dominio/banca.js", "js/dati/xlsx.js", "js/dominio/causali.js", "js/dominio/servizi.js", "js/dominio/doppioni.js", "js/dominio/unisciBanche.js", "js/dominio/azzera.js", "js/dominio/movimentiSalvati.js", "js/ui/movimentiSalvati.js", "js/dominio/gestioni.js", "js/dominio/dettato.js", "js/dominio/sigle.js", "js/dominio/ricerca.js", "js/dominio/grafici.js", "js/dati/dettatura.js",
  "js/lib/pdfjs/pdf.min.js", "js/lib/pdfjs/pdf.worker.min.js",
  "js/ui/util.js", "js/ui/elenco.js", "js/ui/inizio.js", "js/ui/registra.js", "js/ui/movimenti.js", "js/ui/ricerche.js", "js/ui/grafici.js", "js/ui/disegni.js", "js/ui/rendiconto.js", "js/ui/unio.js", "js/ui/impostazioni.js", "js/ui/condivisione.js", "js/ui/importa.js", "js/ui/fatture.js", "js/ui/banca.js",
];

self.addEventListener("install", (e) => {
  // "reload": i file si chiedono al sito, non alla memoria del browser, che potrebbe avere ancora quelli della versione prima
  e.waitUntil(caches.open(VERSIONE).then((c) => c.addAll(FILE.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((chiavi) => Promise.all(chiavi.filter((k) => k !== VERSIONE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Prima la rete (versione più aggiornata), se non c'è internet la copia salvata.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copia = res.clone(); caches.open(VERSIONE).then((c) => c.put(req, copia)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
