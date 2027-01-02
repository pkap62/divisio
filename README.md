# Divisio

Contabilità parrocchiale semplice, in italiano, pensata per chi non è esperto di contabilità.
Copre la parte "Amministrazione" di UNIO e prepara i dati per il Rendiconto Parrocchiale della Diocesi di Firenze.

> **Software sperimentale.** Divisio è offerto così com'è, senza garanzie: controllare sempre movimenti, totali e Rendiconto prima di usarli.
> L'autore non si assume responsabilità per eventuali errori.

## Novità

**0.21.1 – Grafici: cassa e banche**
- Nel confronto, in «Mostra», entrate e uscite si possono dividere fra cassa e banche: «in tutto» (cassa / tutte le banche) o «una per una»; con una banca sola la scelta è unica. Anche mese per mese («Che cosa guardare»).
- Conta il conto da cui passano i soldi; gli spostamenti non contano. Se un movimento usa più casse, l'importo si divide in proporzione; senza cassa né banca sta in una riga a parte. I totali restano quelli di Inizio.

**0.21.0 – Grafici**
- Nuova pagina **Grafici** (tra Ricerche e Scadenzario), per l'anno scelto in alto: periodo (da gennaio a oggi, anno intero, trimestri) e anno di confronto. Con l'anno in corso si confronta la stessa parte dei due anni.
- Le stesse voci nei due anni (singole voci, voci o gruppi del Rendiconto; per importo o per differenza); una voce mese per mese; entrate e uscite per mese; soldi in cassa e banche a fine mese; totali per sigla; un anno dopo l'altro. Ogni grafico ha la sua tabella; la pagina si stampa.
- Cifre uguali a quelle di Inizio (solo voci E e U). Se l'anno di confronto non ha movimenti nel periodo, il confronto non si mostra. Calcoli in `js/dominio/grafici.js`, disegno in HTML e CSS senza librerie in `js/ui/disegni.js`.

**0.20.1 – Sigla: un'etichetta sui singoli movimenti**
- In Registra (anche in partita doppia) c'è il campo facoltativo **Sigla** (es. TETTO), per ritrovare insieme movimenti di voci diverse; propone le sigle già usate. La voce si sceglie come prima: il campo è tornato a chiamarsi «Voce».
  Sta nel movimento (`m.sigla`, `js/dominio/sigle.js`), non tocca conti né Rendiconto. Si vede accanto alla descrizione, si cerca in Ricerche (elenco delle sigle usate, anche con «Ometti») e in Movimenti.
- CSV: nuova ultima colonna «Sigla», riletta da «Carica movimenti salvati». I CSV scaricati prima si caricano come sempre.
- Le sigle date alle voci nella 0.20.0 (nel Piano dei conti) non ci sono più: se qualcuna era stata data, viene ignorata.

**0.20.0 – Ricerche, sigle delle voci, due anni indietro**
- Nuova pagina **Ricerche** (tra Movimenti e Scadenzario): si cerca in tutti gli anni con gli stessi campi di Registra (tipo, data, causale se accesa, sigla o voce, descrizione, dettaglio, importo, cassa o banca; per «Sposta soldi» da dove e verso dove).
  I campi riempiti devono valere tutti insieme. Totali e CSV: se si cerca una voce o un dettaglio, dei movimenti con più righe conta solo la parte cercata. I saldi di apertura non si cercano.
- **Ometti** (ricerca inversa, come in FileMaker): tutti i movimenti tranne quelli che corrispondono ai campi del riquadro; tipo e periodo restano quelli scelti. Logica in `js/dominio/ricerca.js`.
- Da Ricerche si apre, corregge, copia ed elimina un movimento come da Movimenti; correggendone uno di un altro anno Divisio passa a quell'anno e poi torna a quello di prima.
- **Sigle** (facoltative): una parola breve per ogni voce (es. FUN), data in Impostazioni → Piano dei conti o direttamente in Registra. In Registra il campo «Voce» si chiama ora **Sigla**:
  scritta la sigla, la voce si sceglie da sola; si può sempre scrivere una parola o scegliere dall'elenco. Sta nel sottoconto (`sigla`), quindi è condivisa e nelle copie di sicurezza. `js/dominio/sigle.js`.
- Anni in alto: l'anno in corso e i **due** prima (da gennaio 2027 il 2025 era sparito, se non aveva movimenti).

**0.19.6 – Pronti per l'anno nuovo; Movimenti: mese corrente e intervallo di date**
- Anno nuovo: da dicembre in alto si può già scegliere l'anno dopo, per inserire i saldi di apertura e le prime registrazioni.
  La prima volta che si apre Divisio nell'anno nuovo si passa da soli all'anno nuovo (prima restava quello scelto l'ultima volta); poi si può tornare all'anno prima.
- Movimenti, filtro «Periodo»: oltre a tutto l'anno e ai trimestri si può scegliere il **mese corrente** o un **intervallo di date** (Dal… Al…, giorni compresi).
  Totali e «Scarica in CSV» seguono il periodo scelto. L'intervallo resta dentro l'anno scelto in alto; cambiando anno passa agli stessi giorni.

**0.19.5 – Controllo generale del codice: correzioni e velocità**
- Banca: due movimenti uguali a pochi giorni di distanza, dalla stessa banca, non si scambiano più per uno solo; una riga già caricata e spuntata di nuovo si aggiunge senza sostituire l'altra; la scelta copiata sui movimenti uguali vale anche con più gestioni a parte; file CSV con virgolette spaiate e controllo del saldo di PayPal più sicuri.
- Scadenzario: note di credito con importi negativi, fatture senza fornitore, date impossibili nei PDF; le date scritte con la tastiera si salvano solo quando si esce dal campo.
- Inizio: il «Totale disponibile» conta anche le banche «non in uso» con un saldo. Movimenti: il filtro della banca si azzera se nell'anno scelto quella banca non c'è.
- Ripristino di una copia: le impostazioni che mancano nella copia restano.
- Due finestre di Divisio aperte sullo stesso computer si aggiornano a vicenda; gli aggiornamenti automatici non cancellano ciò che si sta scrivendo.
- Condivisione: se non c'è niente di nuovo, il confronto con i dati degli altri computer è molto più veloce.

**0.19.4 – Condivisione tra parroco e collaboratori: più rapida e senza «buchi»**
- Il controllo degli altri computer ora è ogni 15 secondi (prima 30) e parte subito quando si torna alla finestra di Divisio, quando torna internet o la scheda «si risveglia». I file che non sono cambiati non si rileggono: il controllo è leggero.
- Se Google Drive non risponde (file in scaricamento, cartella appesa) un controllo non resta più bloccato per sempre: dopo un minuto viene abbandonato e il successivo parte. Un file letto a metà si riprova dopo pochi secondi.
- Se la condivisione è in pausa (il browser chiede di nuovo il permesso dopo la riapertura) o la cartella non risponde, compare un avviso giallo ben visibile sotto il menu, non solo la piccola scritta in alto. Il primo clic in Divisio fa comparire la richiesta del permesso.
- Se i dati degli altri arrivano mentre si sta scrivendo in un campo, la pagina si aggiorna appena si esce dal campo (prima restava com'era finché non si cambiava pagina). Lo stesso se il salvataggio nella cartella fallisce dopo che i dati erano già arrivati.
- Modifiche a raffica non rimandano più all'infinito il salvataggio nella cartella. In Impostazioni si vede a che ora questo computer ha scritto i suoi dati; la scritta in alto avvisa anche se un file degli altri è stato ignorato.

**0.19.3 – PayPal riconosciuto anche con un formato ricordato vecchio**
- Se Divisio aveva ricordato le colonne del file di PayPal da una versione che non conosceva PayPal, lo leggeva come un estratto conto qualsiasi (senza commissioni, con i blocchi temporanei). Ora il file di PayPal si riconosce sempre.

**0.19.2 – PayPal: report per commercianti rifiutati**
- Il report «riconciliazione del saldo» di PayPal (e gli altri report per commercianti, con righe RH/RD) non si carica più come se fosse un estratto conto: Divisio spiega che serve «Incide sul saldo».

**0.19.1 – PayPal: il report giusto**
- Provato con file veri di PayPal. Le righe «Bonifico bancario sul conto PayPal» (soldi presi dalla banca) sono «In sospeso» per qualche giorno: ora si contano lo stesso, come passaggi di soldi. Prima PayPal in Divisio andava sotto zero.
- Le «Tariffa partner» (commissioni su una riga a parte) sono commissioni di PayPal.
- Se il file di PayPal non torna con il proprio saldo (report «Pagamenti completati»), Divisio lo dice e chiede il report «Incide sul saldo». Istruzioni e Guida aggiornate.

**0.19.0 – PayPal nella pagina Banca**
- Quando PayPal non ha credito prende i soldi dalla banca o dalla carta: ogni spesa ora si conta una volta sola, con la sua voce.
- Estratto conto della banca: le righe «PayPal» diventano passaggi di soldi verso PayPal (se PayPal è tra le casse); altrimenti sono spese della banca con la voce da scegliere ogni volta (non ricordata per nome).
- Si carica anche il file «Scarica attività» di PayPal (CSV): lordo, commissione a parte, saldo; restano fuori blocchi temporanei e righe in altre valute. Le righe con soldi presi dalla banca o dalla carta sono passaggi di soldi.
- Lo stesso passaggio di soldi nei due file non si registra due volte. Avviso se PayPal in Divisio andrebbe sotto zero.

**0.18.2** – Inizio → «Che cosa fa Divisio»: riquadro «Detta registrazione (a voce)» con il bollino «non c'è in UNIO» (porta a Registra se accesa, altrimenti alle Impostazioni).

**0.18.1** – Detta registrazione: nel riquadro giallo delle Impostazioni (e nella Guida) detto chiaramente di non accenderla a chi non vuole che la voce passi da server su internet.

**0.18.0 – Detta registrazione (a voce), facoltativa**
- Registra → «🎤 Detta registrazione»: la frase detta (es. «uscita di 150 euro a Rossi per manutenzione tetto, oggi») riempie il modulo semplice;
  si salva solo con «Conferma», con gli stessi controlli di sempre (Dare = Avere). Spenta per tutti: Impostazioni → «Detta registrazione (a voce)» (chiave `dettato`).
- `js/dominio/dettato.js`: solo testo, senza interfaccia. Numeri in lettere («centocinquanta», «duecentotrenta e cinquanta» = 230,50, «mille e duecento»),
  date («oggi», «ieri», «l'altro ieri», «N giorni fa», «lunedì scorso», «il primo dicembre», «12/10»), entrata/uscita, soggetto («a Rossi», «dalla famiglia Verdi»),
  cassa o banca, voce (parole tipiche, nome della voce, voce già usata per lo stesso soggetto) solo fra i sottoconti in uso.
  Se non è sicuro (voce, importo, due importi, riconoscimento sotto il 60%) lascia il campo vuoto o lo segna in arancione, con la spiegazione.
- `js/dati/dettatura.js`: trascrizione con la Web Speech API del browser (it-IT). In Chrome la voce va ai server di Google: detto nelle Impostazioni e nella Guida.
  Motore sostituibile (`usaMotore`) per una futura trascrizione sul computer (es. Whisper).
- Test: `tests/dettato.test.js` (frasi di esempio inventate con il risultato atteso, casi incerti, partita doppia non bilanciata bloccata).

**0.17.1** – Guida: data e versione dell'ultima riga aggiornate (la versione ora si scrive da sola, come in cima).

**0.17.0 – Gestioni a parte: anche la perdita**
- Ogni gestione ha due voci di fine anno: `voce` (entrata, per l'utile) e `perdita` (uscita, per la perdita): `[{conto, nome, voce, perdita, parole}]`.
  Indicazione dell'Economato di Firenze per il teatro: utile in una voce di entrata (E01-05), perdita in una voce di uscita (U08-02), create da ogni parrocchia.
- Rendiconto → «Gestioni a parte: fine anno»: utile = Dare conto gestione / Avere voce di entrata; perdita = Dare voce di uscita / Avere conto gestione.
  La perdita non cambia il contributo diocesano.
- Impostazioni → Gestioni a parte: scelta e «Crea una voce nuova» sia per l'entrata (utile) sia per l'uscita (perdita).
- Causali delle gestioni configurabili: `causali: {entrata: {codice, descr}, uscita: {…}}` per ogni gestione; `impostaCausaliGestioni` (chiamata a ogni disegno
  in `app.js`) le aggiunge in fondo all'elenco di `causali.js`, con il conto della gestione più cassa e banche. ETE e UTE tolte dall'elenco fisso (39 causali);
  chi aveva la gestione su P02-05-04 senza causali salvate ritrova ETE/UTE. Le gestioni nuove partono senza causali.
- Piano dei conti di partenza = quello che UNIO dà alle parrocchie di Firenze (letto il 5/12/2026), con i nomi di UNIO; corretti solo gli errori di scrittura
  (Carità, Università, ristrutturazione, Bolli, Fornitore 1). Tolti P02-05-04 Gestione teatro e U08-02-10 Software (erano di una parrocchia).
  Archivi esistenti (`aggiornaPianoDiPartenza` in `piano.js`): rinominate solo le voci mai toccate; P02-05-04 tolto solo se mai toccato, mai usato e non di una gestione;
  U08-02-10 resta e prende il nome «Spese per software».

**0.16.2 – Correzione Gestioni a parte**
- Una gestione il cui conto è stato eliminato dal Piano dei conti non resta più nell'elenco (e una voce eliminata torna «da scegliere»); avviso prima di eliminare.
- Il nome del conto della gestione si cambia anche dal riquadro della gestione.

**0.16.1 – Voce della differenza creata da ogni parrocchia**
- Impostazioni → Gestioni a parte → «Crea una voce nuova»: sottoconto di entrata nel primo numero libero della voce del Rendiconto scelta, subito scelto per la gestione.
  Accanto a ogni voce: entra nel 3%, nel 10% o fuori dal contributo (`percentualeContributo` in `js/dominio/rendiconto.js`, usata anche dal calcolo del contributo).
- Nessun codice di una parrocchia nei testi: la voce la indica l'Economato e la crea ogni parrocchia (in UNIO e in Divisio con lo stesso codice).
**0.16.0 – Gestioni a parte (teatro, campi scuola…)**
- Impostazioni → «Gestioni a parte» (facoltativa, spenta per tutti; nome interno dell'interruttore resta `teatro`): elenco di gestioni nell'impostazione `gestioni`
  = `[{conto, nome, voce, parole}]` (`js/dominio/gestioni.js`). Chi aveva già acceso il teatro ritrova «Teatro» (P02-05-04) con la voce di entrata che ha «teatr» nel nome.
- Regola dell'Economato (Firenze, teatro): spese e incassi della gestione vanno nel suo conto (né entrate né uscite); a fine anno solo la differenza ricavi − costi
  entra nella voce scelta (creata da ogni parrocchia: in Impostazioni «Crea una voce nuova», primo numero libero nella voce del Rendiconto scelta; Divisio dice se entra nel 3% o nel 10%). Rendiconto → «Gestioni a parte: fine anno»
  (movimento `chiusura-<conto>-<anno>`, Dare conto gestione / Avere voce). In perdita Divisio non registrava nulla (dalla 0.17 sì: vedi sopra).
- Fatture e Banca: scelte «Della parrocchia» / «Della gestione …» / «Al 50% con la gestione …» per ogni gestione (`quotaTeatro` + `gestione`);
  la parte della gestione si registra nel suo conto (prima della 0.16 non si registrava e il saldo della banca non tornava). Le rate pagate fra 0.8 e 0.15 restano com'erano.
- Inizio: riquadro «Gestioni a parte: il … finora» (incassi, spese, differenza; solo da vedere).

**0.15.1 – Movimenti: perché i totali sono diversi da quelli di Inizio**
- Sotto «Totale entrate / uscite» una nota spiega, per i movimenti mostrati, perché i totali (soldi entrati e usciti da cassa e banche)
  non coincidono con «L'anno … finora» di Inizio (entrate e uscite della parrocchia, voci E e U). `differenzeConInizio` in `js/dominio/saldi.js`:
  - voci che non sono né entrate né uscite (es. Gestione teatro P02-05-04, collette da versare PG), voce per voce;
  - spese rimborsate (voci U in un'entrata) e entrate restituite (voci E in un'uscita);
  - movimenti senza cassa né banca (contano in Inizio, non in Movimenti).

**0.15.0 – La pagina Fatture diventa «Scadenzario»**
- Menu: «Fatture» → **Scadenzario**. Caricamento delle fatture e «Azzera lo scadenzario» come prima.
- Ogni rata ha un pulsante che è il suo stato: **«Da saldare»** blu (non scaduta o senza data), arancione (scaduta da 1 a 7 giorni), rosso (scaduta da più di 7 giorni);
  un clic → verde **«Saldata»** con la data di oggi (`segnaSaldata`, `rata.senzaRegistrazione`): in contabilità non entra nulla. Clic sul verde → di nuovo «Da saldare».
  Note di credito: «Da rimborsare» / «Rimborsata». Colore da `colore()` in `js/dominio/scadenzario.js`.
- Registrare in contabilità è **facoltativo**, spento per tutti: Impostazioni → «Scadenzario: registrare le fatture in contabilità» (`scadenzario-registra`).
  Se acceso, sotto le fatture saldate c'è «Registra in contabilità…» (stesso riquadro di prima: cassa, voce proposta e ricordata; `registraSaldata`).
- Scritta PAGATA sul PDF: la fattura entra già «Saldata»; con la registrazione accesa si propone subito di registrarla.
- Banca: riconosce anche le fatture «Saldate» non registrate e le collega all'uscita della banca.

**0.14.3 – Banche nell'ordine in cui si scelgono; togliere il doppione di una banca**
- Come in UNIO, una banca scelta in «Cassa e banche» prende il numero dopo l'ultima (`prossimoCodiceCassa`), non il primo libero;
  casse e banche si mostrano ovunque in ordine di numero (`casseInOrdine`). Il vecchio campo `ordine` non conta più (e si toglie quando due banche si uniscono).
- «Togli» su una banca con movimenti: riquadro «È la stessa banca di…?» (proposta quella con lo stesso nome, `stessaBanca`). Se sì,
  `unisciBanche` sposta movimenti, rate pagate e memorie degli estratti conto sull'altro numero e il doppione sparisce (annullabile);
  se no, la banca esce solo dall'elenco come prima.

**0.14.2 – Piano dei conti: A02-01 come «Cassa e banche»**
- Impostazioni → Piano dei conti: la voce A02-01 mostra le stesse righe di «Cassa e banche», nello stesso ordine (`casseInOrdine`), prima quelle in uso e poi quelle non più in uso.
  Solo da vedere: niente «+ Sottoconto», nomi o «in uso» da cambiare lì; il pulsante «Cambia in «Cassa e banche»» porta alla scheda di sopra.

**0.14.1 – Caricare movimenti salvati**
- Movimenti → **Carica movimenti salvati…** (`js/ui/movimentiSalvati.js`, `js/dominio/movimentiSalvati.js`): riconosce da solo il file.
  - Copia di sicurezza (.json): solo i movimenti, com'erano (scelta degli anni); sottoconti mancanti rimessi in uso; il collegamento a una fattura resta solo se quella rata è ancora pagata.
  - CSV di «Scarica in CSV (Excel)», anche rivisto in Excel: righe consecutive con stessa data, causale, descrizione e cassa diventano un movimento; spostamenti «A → B»;
    i saldi di apertura e i movimenti senza cassa non si ricostruiscono (avviso). Casse e banche riconosciute per nome.
  - Doppioni (`confrontaSalvati`): saltati se stesso id, stesso contenuto o stesse righe (anche se in Divisio erano divisi in più movimenti); forse doppioni da spuntare. Annullabile.

**0.14.0 – Banche: nessun numero già dato, vale quello di UNIO**
- Impostazioni → Cassa e banche: tolto il riquadro «Due nomi per la stessa banca?». Solo la cassa è fissa; il numero di una banca si dà quando viene aggiunta
  (il primo libero, o quello che la stessa banca ha già dai movimenti di UNIO). «Togli» su una banca mai usata la elimina e libera il numero.
  Elenco di banche proposte ampliato (soprattutto quelle della provincia di Firenze).
- All'apertura (`sistemaBanche` in `js/app.js`): la stessa banca con due numeri (uno con movimenti da UNIO, l'altro aggiunto in Divisio senza movimenti da UNIO)
  si unisce da sola sul numero di UNIO (`banchePerUnire`); le banche non in uso e mai usate si tolgono (`bancheInutili`). Annullabile.
- Carica da UNIO: se il numero di UNIO in Divisio è di un'altra banca in uso (nomi di banche diverse), quella passa prima a un numero libero (`spostaBanca`);
  poi si carica e si unisce la stessa banca con un altro numero (`banchePerUNIO` restituisce `tipo: "sposta" | "unisci"`).

**0.13.2 – Azzerare lo scadenzario; ripartire da zero**
- Fatture → in fondo **Azzera lo scadenzario**: toglie tutte le fatture; con la spunta (predefinita) anche le uscite delle fatture pagate, altrimenti le uscite restano senza collegamento.
- Impostazioni → in fondo **Ripartire da zero**: a scelta movimenti di tutti gli anni, fatture, importazioni segnate per UNIO e segni «Rendiconto inviato»,
  bilanci di previsione, fornitori e nomi ricordati (questi ultimi non spuntati all'inizio). Restano parrocchia, cassa e banche, piano dei conti, impostazioni, condivisione.
- Logica in `js/dominio/azzera.js`; entrambe le operazioni scaricano prima una copia di sicurezza e si possono annullare con ↶ Annulla.

**0.13.1 – Stessa banca con due codici (UNIO e Divisio)**
- Causa del problema: Divisio dà alle banche aggiunte il primo numero libero (es. A02-01-04), mentre in UNIO la stessa banca ha il suo codice (es. A02-01-02).
  I movimenti caricati da UNIO restavano sul codice di UNIO (spesso «non in uso» in Divisio) e non si vedevano scegliendo la banca in Movimenti.
- Impostazioni → Cassa e banche → **Due nomi per la stessa banca?** (`js/dominio/unisciBanche.js`): unisce due casse o banche tenendo il codice di UNIO;
  sposta movimenti (righe della stessa banca sommate, spostamenti fra le due eliminati, `banca.cassa`), rate delle fatture e memorie `banca:` / `formato-banca:`.
  Una sola operazione (`salvaInsieme` ora salva anche i conti), annullabile. Si apre da solo se due banche hanno lo stesso nome (es. «Banco BPM» / «Banco BPM S.p.A.»).
- Movimenti: l'elenco Cassa / banca mostra anche quelle non in uso che hanno movimenti nell'anno.
- Carica da UNIO: avviso se una banca di UNIO ha un codice non in uso in Divisio e in Divisio c'è la stessa banca con un altro codice; proposta di unirle dopo il caricamento.
  Le casse e banche usate dai movimenti caricati tornano in uso.

**0.13.0 – Annulla, ordinare i movimenti, possibili doppioni, luce e gas dello stesso fornitore**
- **↶ Annulla** a destra nel menu (anche Ctrl+Z / Cmd+Z fuori dai campi): annulla l'ultima operazione, poi quella prima, fino a 30, finché Divisio resta aperto.
  L'archivio (`js/dati/archivio.js`) ricorda per ogni operazione com'erano i record prima (`annullaUltima`, `insieme` per raggruppare più scritture);
  l'annullamento riscrive i record con una data nuova, così arriva anche ai computer collegati. Se un record è stato cambiato dopo (anche da un altro computer) non annulla.
- **Movimenti**: clic sul titolo di una colonna (Data, Descrizione, Voce, Cassa / banca, Importo) per ordinare; secondo clic per invertire; ordine ricordato sul computer.
- **Possibili doppioni** (`js/dominio/doppioni.js`): stesso importo e stessa data, oppure stesso importo e stessa descrizione entro 10 giorni (così le spese mensili uguali non sono doppioni).
  Fatture: anche numero quasi uguale; segnate «forse doppione», non aggiunte se l'utente non dice che sono diverse. Banca: confronto anche con le altre casse
  («Non registrati», avviso arancione). Caricamento da UNIO: elenco dei possibili doppioni con i movimenti scritti a mano, da spuntare per caricarli.
- **Servizi dello stesso fornitore** (`js/dominio/servizi.js`): dalla fattura si legge il contatore (POD = luce, PDR = gas) o, in mancanza, le unità (kWh, Smc).
  Fatture di servizi o contatori diversi non sono doppioni; voce e scelta parrocchia / 50% / altra gestione si ricordano per contatore (`servizi` nell'impostazione `fornitore:…`).
- Verificato: «Gestioni a parte» (prima «Fatture del teatro o di altre gestioni») resta **spenta** in una parrocchia nuova (si accende solo in Impostazioni).

**0.12.1 – Eliminare i sottoconti**
- Impostazioni → Piano dei conti: **cestino rosso** per eliminare i sottoconti che nessun movimento usa (di qualunque anno); quelli usati si possono solo
  mettere fuori uso. Resta un segnaposto "eliminato" (`eliminaConto` in `js/dati/archivio.js`), così il sottoconto sparisce anche dai computer
  dei collaboratori collegati con la cartella condivisa. Cassa e banche si tolgono da «Cassa e banche».
- Piano dei conti di partenza (solo per le parrocchie nuove): tolti U02-03-05 «Rimborso COLF» e U02-03-06 «Rimborso sacerdote collaboratore».
  Chi li ha già li tiene; chi li vuole li aggiunge con «+ Sottoconto». La parola «colf» negli estratti conto ora propone U02-03-03 «Rimborsi spese diverse»
  (poi Divisio ricorda la scelta della parrocchia).

**0.12.0 – Le causali decidono le voci, come in UNIO**
- La **causale come in UNIO** (facoltativa) si sceglie da un elenco: le 41 causali della Diocesi di Firenze lette da UNIO (Gestione Piano dei conti →
  Gestione causali), raggruppate come in UNIO (Entrate ordinarie, Uscite ordinarie, Movimento finanziario…), in `js/dominio/causali.js`.
- Scelta la causale, l'elenco delle voci mostra **solo le voci di quella causale** (tutti i sottoconti delle voci, anche quelli aggiunti dalla parrocchia;
  cassa e banche sempre). «Nessuna causale» = tutte le voci. In partita doppia vale lo stesso per i conti.
- Scelta prima la voce, Divisio propone la causale (prima quella già usata con quella voce, poi quella di UNIO che ha la voce; le spese bancarie in più non contano).
  Sposta soldi: PRE (banca → cassa) o VER (cassa → banca).
- Se voce e causale non vanno d'accordo (es. movimenti vecchi) Divisio avvisa, senza bloccare.
- Impostazioni: «Vedi le causali e le loro voci» (solo da vedere: le causali le decide la Diocesi). Le causali del teatro (ETE, UTE) compaiono solo con la funzione
  del teatro accesa e in Divisio hanno anche cassa e banche (in UNIO mancano). Nei Dettagli la causale si vede con il codice («EOO · Offerte ordinarie»).

**0.11.2 – Ripristino con la condivisione; Dettagli a tutta larghezza**
- Ripristino da copia di sicurezza: ogni record della copia riceve una data di modifica nuova (più recente di tutte quelle conosciute) e ciò che non è
  nella copia viene segnato come eliminato (`datiPerRipristino` in `js/dominio/backup.js`). Prima, con la condivisione su Google Drive, i dati della
  cartella condivisa annullavano il ripristino (es. movimenti cancellati con "Azzera" dopo la copia restavano cancellati). Il ripristino vale anche per gli altri computer.
- Movimenti: i Dettagli si aprono in una riga larga quanto tutta la tabella (niente ritorni a capo inutili) e restano aperti mentre si cerca.

**0.11.1 – Caricare da UNIO dalla pagina Movimenti**
- Il caricamento dei movimenti già inseriti in UNIO passa da Impostazioni alla pagina **Movimenti** (pulsante "Carica da UNIO…";
  in Impostazioni resta un rimando). Le righe con lo stesso numero di registrazione formano un movimento: causale, commento → descrizione,
  commento di riga → dettaglio.
- Anteprima "Vedi le registrazioni come entreranno in Divisio": data, numero, causale, descrizione, righe con dettaglio, cassa e importo.
- Se il file ha le causali, Divisio propone di mostrarle anche in Registra.
- Le registrazioni di UNIO con più righe sulla stessa cassa sono entrate o uscite (non più "partita doppia").

**0.11.0 – Registra più compatta, causale come in UNIO, CSV in entrate e uscite**
- Registra: righe di una registrazione con **sfondo alternato**; campi un po' più bassi e compatti.
- **Causale come in UNIO** (facoltativa, spenta all'inizio: Impostazioni → "Causale come in UNIO"). Divisio la propone dalla voce
  (prima quella già usata per la stessa voce, poi quella tipica di UNIO). Compare nei Dettagli, nella ricerca e nel CSV.
- Caricamento da UNIO (file AMM_PRIMA_NOTA): si conservano la **causale** e il **commento di riga** (diventa il dettaglio della riga).
- Movimenti: **Modifica** apre nella modalità semplice anche i movimenti con più righe (pure quelli caricati da UNIO o scritti in partita doppia);
  "Torna alla modalità semplice" non perde più le righe scritte.
- Movimenti: **totali** di entrate, uscite e differenza ben evidenti in fondo all'elenco.
- Movimenti: **Scarica in CSV** scarica solo i movimenti mostrati (ricerca e filtri), come entrate e uscite, una riga per voce e il totale in fondo
  (non più in partita doppia).

**0.10.2 – Più righe in una registrazione**
- Registra, modalità semplice: un'entrata o un'uscita può avere **più righe** (pulsante "+ Aggiungi riga"), ognuna con voce,
  dettaglio facoltativo e importo, come in UNIO (es. le offerte di tre funerali in un solo movimento). Il totale entra o esce dalla stessa cassa o banca.
  Il dettaglio compare nei Dettagli del movimento, nella ricerca e nel CSV (colonna "Dettaglio").
- Guida: "collette imperate" diventa "partite di giro".

**0.10.1 – Due modi per portare i dati in UNIO**
- Il **confronto con UNIO** (pagina Rendiconto) è segnato come **facoltativo**, anche in Inizio, Per UNIO e Guida.
- Guida, capitolo 12: **due modi**. 1) ogni trimestre con il file di Divisio importato in Partita Doppia; 2) per chi non usa UNIO e non vi inserisce nessun movimento:
  a fine anno si ricopiano a mano le voci del Rendiconto di gestione di Divisio nel Rendiconto Parrocchiale di UNIO. Appena in UNIO si inserisce una registrazione,
  UNIO blocca il Rendiconto Parrocchiale e non si può più compilare a mano. Breve rimando anche nella pagina Per UNIO.

**0.10 – Idee prese dall'Amministrazione di UNIO**
- Rendiconto: riquadro **«Prima di inviare il Rendiconto da UNIO»** con quello che UNIO chiede alla Diocesi di Firenze per approvarlo (scheda anagrafica, Consiglio per gli Affari Economici,
  previsione, situazione fiscale, assicurazioni; allegati: verbale CPAE, estratti conto di dicembre, bilanci delle attività commerciali, titoli, libretto, mutui), da spuntare anno per anno
  (impostazione `invio-rendiconto-AAAA`), e segno **«inviato da UNIO il…»**: poi Registra, Movimenti ed Elimina avvisano che le correzioni di quell'anno vanno fatte anche in UNIO
  (UNIO in quel caso blocca le registrazioni; Divisio avvisa soltanto).
- Bilancio di previsione: **Copia la previsione dell'anno prima** o **Parti dalle cifre vere dell'anno prima** (come «Copia da esercizio precedente» di UNIO), con conferma se è già compilata.
- Movimenti: **Registra di nuovo uguale** nei Dettagli (come «Copia movimento» di UNIO; non per i pagamenti di fatture) e, scegliendo una sola cassa o banca,
  la colonna **Saldo dopo** (come l'estratto conto «con progressivi» di UNIO), calcolata su tutto l'anno partendo dai saldi di apertura.

**0.9 – PDF letti meglio e ricordati; Prima Nota di UNIO; azzeramenti**
- Fatture **PDF**: il lettore usa anche la posizione delle parole sulla pagina (valori scritti sotto l'etichetta, in tabella), controlla gli importi tra loro
  (imponibile + IVA = totale, con l'aliquota), riconosce numero e data della fattura senza confonderli con proforma, documenti commerciali o R.E.A.,
  il nome del fornitore sopra la sua partita IVA o come beneficiario del bonifico allegato, le scadenze al plurale e le parole con le legature perse ("Partta IVA").
- **Memoria per fornitore** (impostazioni `modello-pdf:…`): quando si aggiunge una fattura PDF Divisio ricorda nome, partita IVA e la posizione di numero, date e importi,
  con le correzioni dell'utente; la volta dopo riconosce il fornitore da partita IVA, IBAN, e-mail o sito (un identificativo comune a più fornitori non conta)
  e legge i dati da lì. Elenco in «Fornitori ricordati», con «Dimentica».
- Scritta **PAGATA / PAGATO con la data** sul PDF: dopo l'aggiunta Divisio apre «Segna come pagata» con quella data (una fattura dopo l'altra, sempre con conferma).
- Caricamento da UNIO anche del file **AMM_PRIMA_NOTA** (colonne «Codice gruppo/conto/sottoconto», causale, più esercizi). Non si caricano i doppioni:
  riepiloghi arrivati in UNIO dalla pagina Per UNIO se in Divisio ci sono già i movimenti di quella cassa e trimestre, pagamenti di fatture già pagate in Divisio.
- **Azzera i movimenti** dell'anno (pagina Movimenti, con copia di sicurezza automatica; le fatture pagate con quei movimenti tornano da pagare),
  **Azzera il confronto** con UNIO (pagina Rendiconto) e **Azzera le importazioni segnate** dell'anno (pagina Per UNIO).

**0.8.1** – Guida e Impostazioni: scorciatoia in "Il mio Drive" per i collaboratori.

**0.8 – Nuovo logo; fatture del teatro o di altre gestioni**
- Nuovo logo (icona dell'app, del browser e della Guida).
- Funzione facoltativa, **spenta per tutti all'inizio** (Impostazioni → «Fatture del teatro o di altre gestioni»). Se accesa, per ogni fattura si sceglie fra tre possibilità: **della parrocchia** (entra in contabilità per intero), **del teatro o di altra gestione** (non entra in contabilità e resta da parte, nell'elenco «Teatro e altre gestioni»), **al 50%** (il totale con l'IVA si divide a metà e in contabilità entra una metà).
- La scelta si fa quando si caricano le fatture e si ricontrolla quando si segnano pagate; Divisio la ricorda per ogni fornitore e la propone la volta dopo, ma va sempre confermata (riepilogo prima di aggiungere) e si può cambiare nei «Dettagli» della fattura.
- Anche nella pagina Banca: al 50% si registra metà dell'uscita, quelle di altra gestione non si registrano (il riepilogo indica di quanto il saldo di Divisio differisce da quello della banca).
- Prima di questa versione la parte del teatro andava sul conto «Gestione teatro» (P02-05-04): i pagamenti già registrati così restano com'erano.

**0.7.2** – Scadenzario: tornati i colori di prima (fatture scadute in rosso, entro 7 giorni in arancione).

**0.7 – Estratti conto della banca**
- Nuova pagina **Banca**: si carica l'elenco dei movimenti scaricato dalla banca online. Formati: CSV (separatore `;` `,` tabulazione, UTF-8 o Windows-1252), tabelle HTML salvate come `.xls`, Excel `.xlsx` (letto senza librerie). Colonne riconosciute dai titoli usati dalle banche italiane (data, valuta, importo con segno o addebiti/accrediti, segno D/A, descrizione, causale, categoria, saldo), righe di intestazione e di saldo saltate; se i titoli mancano le colonne si indovinano dai dati e si possono correggere a mano. L'abbinamento viene ricordato per i file successivi con le stesse colonne.
- Per ogni movimento Divisio ricava il nome di chi paga o riceve e la causale (bonifici, disposizioni, addebiti diretti SDD con il loro mandato, POS) e propone tipo e voce: scelta ricordata per quel nome e quella causale, fornitore conosciuto dalle fatture, parole della descrizione. Le scelte si propagano agli altri movimenti dello stesso nome e vengono ricordate.
- Riconosce i pagamenti delle fatture dello scadenzario (le segna pagate insieme all'uscita), i versamenti di contanti (spostamento dalla Cassa) e i movimenti già presenti in Divisio (stessa riga già caricata, oppure stesso importo sulla stessa banca con date vicine).
- Niente entra in contabilità senza conferma; riepilogo con il saldo della banca dopo la registrazione; ogni importazione si può togliere per intero.

**0.6.3** – I collaboratori possono usare il **proprio account Google**: il parroco condivide con loro solo la cartella Divisio, senza dare la password della parrocchia (Guida, capitoli 5 e 6). Il numero di versione compare in alto nell'app e nell'intestazione della Guida.

**0.6.2** – Nel piano dei conti di partenza c'è solo la **Cassa** (A02-01-01): non ci sono più «Banca» e «PayPal» già pronti. Ogni banca aggiunta in Impostazioni → Cassa e banche prende il primo numero libero (A02-01-02, poi 03…). Nei dati già esistenti «Banca» e «PayPal» si tolgono da soli se non sono mai stati rinominati, messi in uso o usati in un movimento.

**0.6.1** – Cassa e banche compaiono nell'ordine in cui sono state aggiunte (la cassa sempre per prima): PayPal non si mette più al secondo posto.

**0.6 – Fatture e scadenze**
- Nuova pagina **Fatture**: si caricano le fatture ricevute, anche molte insieme (trascinandole o scegliendole): XML FatturaPA, anche firmati `.p7m`, e PDF.
- Dagli XML si leggono fornitore, partita IVA, numero, data, imponibile, IVA, totale, rate con scadenza e modalità di pagamento. Dai PDF con testo gli stessi dati,
  con i campi incerti evidenziati da controllare accanto all'immagine del PDF; i PDF scansionati si compilano a mano.
- Doppioni (stesso fornitore, numero e data) segnalati e non caricati.
- **Scadenzario**: rate da pagare in ordine di scadenza, scadute ed entro 7 giorni, totali; promemoria in Inizio.
- In contabilità entra **solo una fattura pagata**, dopo la conferma: Divisio propone la voce di spesa (scelta ricordata per il fornitore, storico, parole della fattura)
  e la ricorda. "Torna da pagare" toglie l'uscita collegata; scadenzario e contabilità vengono controllati a vicenda.
- Facoltativo, spento all'inizio: divisione delle spese tra parrocchia e attività commerciale (teatro) in percentuale.
- Copia di sicurezza in formato 2 (con le fatture); le copie precedenti si leggono ancora. Avvertenza "software sperimentale" in Inizio.
- Logica di lettura ripresa dal progetto "Scadenzario-fatture"; i PDF si leggono con [pdf.js](https://mozilla.github.io/pdf.js/) di Mozilla (Apache 2.0), copiato in `js/lib/pdfjs/`, che lavora sul computer.


**Stato:**
- Fase 1 – registro dei movimenti (entrate/uscite e partita doppia), saldi di apertura, copia di sicurezza, esportazione CSV.
- Fase 2 – Rendiconto Parrocchiale completo (gestione, patrimoniale, collette, contributo, previsione, analitico), stampa/PDF, CSV nel formato UNIO e confronto voce per voce con il CSV esportato da UNIO.
- Fase 3 – ponte verso UNIO: per ogni cassa/banca e trimestre un file riepilogativo (una riga per sottoconto, codice all'inizio della descrizione) nel formato dell'"Importazione Prima Nota" di UNIO, foglio guida stampabile, registro delle importazioni e, dopo, solo le differenze; promemoria in Inizio.
- Fase 5 (in corso) – anno di prova: caricamento dei movimenti già registrati in UNIO (file "AMM_PRIMA_NOTA" oppure "AMM_ESTRATTOCONTO" con tutti i conti) con anteprima, nomi dei sottoconti di UNIO, nessun doppione e annullamento; poi confronto del Rendiconto con il CSV dei saldi di UNIO.
- Fase 4 – fatture ricevute e scadenzario (versione 0.6, vedi Novità).
- Estratti conto della banca (versione 0.7, vedi Novità).
- Condivisione – più persone (Mac e Windows) lavorano insieme tramite una cartella "Divisio" nel Google Drive della parrocchia (Google Drive per desktop): ogni computer scrive il proprio file `divisio-<computer>.json` e legge quelli degli altri; per ogni record vince la modifica più recente. Richiede Chrome o Edge.

## Usarlo
Guida completa (anche da stampare): <https://pkap62.github.io/divisio/guida.html>

Aprire **<https://pkap62.github.io/divisio/>** con Google Chrome o Microsoft Edge (Mac o Windows) e,
dal menu del browser, scegliere **"Installa Divisio"**: comparirà come un'app sul computer e funzionerà anche senza internet.
Il sito contiene solo il programma: i dati della parrocchia restano sul computer (e, se attivata, nella cartella condivisa di Google Drive).

## Pubblicare una nuova versione
1. Cambiare `VERSIONE` in `js/versione.js` e in `sw.js` (e aggiungere a `sw.js` eventuali nuovi file) e scrivere le novità qui sopra.
2. Far girare i test (`./tests/esegui.sh`).
3. `git push`: GitHub Pages pubblica in automatico in circa un minuto; i computer ricevono l'aggiornamento alla riapertura.

## Principi
- I dati della parrocchia restano **sul computer** (nel browser) e, se attivata la condivisione, nella cartella del Google Drive della parrocchia. Nessun server, nessun altro invio su internet (unica eccezione facoltativa: la voce di «Detta registrazione», trascritta dal dettato del browser).
- Ogni movimento è salvato in **partita doppia**: Dare = Avere sempre.
- **Nessun dato reale** in questo repository: solo dati inventati per esempi e test.
- Nessuna installazione: HTML, CSS e JavaScript puri. Unica eccezione, scelta per affidabilità: il lettore PDF di Mozilla (pdf.js), copiato nel progetto e usato senza internet.

## Struttura
| Cartella | Contenuto |
|---|---|
| `js/dominio/` | regole contabili, senza interfaccia: importi, piano dei conti, scritture, saldi, Rendiconto, formato UNIO, copia di sicurezza, CSV, unione dei dati tra computer, lettura delle fatture (XML/P7M e testo dei PDF), scadenzario, proposta della voce, lettura delle frasi dettate |
| `js/dati/` | salvataggio nel browser (IndexedDB), condivisione tramite cartella, lettura dei PDF, dettato a voce |
| `js/ui/` | le pagine: Inizio, Registra, Movimenti, Scadenzario (file `fatture.js`), Rendiconto, Per UNIO, Impostazioni |
| `js/lib/pdfjs/` | lettore PDF di Mozilla (pdf.js 4.10.38, licenza Apache 2.0) |
| `tests/` | test automatici; in `tests/esempi/` fatture di prova inventate (XML e PDF) per provare la pagina Scadenzario |
| `docs/` | specifiche, struttura del Rendiconto, piano dei conti di esempio |
| `prototipo/` | prototipo cliccabile della Fase 0 |

## Provarlo sul proprio computer
Serve un piccolo server locale (Python è già presente sul Mac):
```bash
python3 -m http.server 8765 --bind 127.0.0.1
```
poi aprire <http://localhost:8765> con Chrome o Edge. Aggiungendo `?app` all'indirizzo si attiva anche il funzionamento senza internet.

## Test
Dal Terminale del Mac (usa il motore JavaScript già presente, nessuna installazione):
```bash
./tests/esegui.sh
```
oppure, con il server acceso, aprire <http://localhost:8765/tests/>.

