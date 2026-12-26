# Turni — note per Claude

PWA (React 18 + Vite) che segna i turni e stima lordo e
netto secondo le regole della busta paga italiana. **Il nome pubblico è
Segnaturni** (novembre 2026, «per cambiare c'è tempo»): si usa in tutto ciò che
si legge — app, manifest, vetrina `/benvenuto`, informativa e termini. Il
repository, il codice e le chiavi del localStorage (`turni_…`) restano «turni»:
cambiarle farebbe perdere i dati a chi usa già l'app. Codice, commenti e interfaccia
sono in italiano: scrivere nella stessa lingua.

Branch di lavoro: `experimental`. **`Beta`** è experimental congelato, da
rifinire prima della produzione: lì vanno le correzioni di difetti e i ritocchi
piccoli — un testo più grande o più piccolo, una riga tolta o aggiunta, una
parola, un colore. Non ci vanno funzioni nuove, comportamenti nuovi né cambi al
motore: quelli su `experimental`. Ogni modifica fatta su `Beta` si riporta anche
su `experimental`. I riscontri
girano anche su `Beta` (`riscontri-beta.yml`), e se tornano Beta va su
`https://beta.turni-9vr.pages.dev`, dove chi mantiene il progetto la prova a
mano prima del rilascio; a pochi giorni dalla produzione diventa il ramo
congelato. La produzione è un
deploy manuale e può essere molto indietro rispetto al repository — prima di
dire «è online» va guardato il sito, non il codice.

**Cosa va fatto e in che ordine** sta in `docs/piano-per-agenti.md`: obiettivo,
scelte già prese, elenco dei lavori per stadio, cosa si decide da soli e cosa
si chiede. Chi prende in mano il progetto lo legge dopo questo file. Il lancio
di dicembre 2026 (nome, vetrina, concorrente, misura dell'interesse, piano)
sta in `docs/strategia/lancio-dicembre-2026.md`.

## Quale modello per cosa (per risparmiare token)

La sessione principale fa il lavoro che chiede ragionamento: motore, regole,
interfaccia, testi, decisioni. Il lavoro meccanico con tanto output si passa
agli agenti in `.claude/agents/`, che girano su modelli più economici e
riferiscono solo l'esito: `esecutore` (Haiku: build, riscontri, git),
`verificatore` (Sonnet: prove nel browser), `ricercatore` (Sonnet: ricerche web).

- **Si delega solo se conviene.** Un comando o due si fanno direttamente:
  avviare un agente costa più di un `git status`. Conviene quando l'output è
  lungo (riscontri, build, log del browser, pagine web) o i passi sono tanti.
- **Il tempo conta più dei token.** Qualche secondo in più va bene; un compito
  da due minuti non deve diventare da dieci. Nel dubbio, si fa direttamente.
- **Fable non si usa mai**, né come modello di un agente né altrove, se chi
  mantiene il progetto non lo chiede espressamente.

## La parola d'ordine: frictionless

**Ogni cosa che l'app chiede all'utente deve guadagnarsi il diritto di
interromperlo.** Nel dubbio non si chiede: si segnala dove non dà fastidio, e si
lascia che sia lui a tornarci quando gli serve.

Chi usa Turni sta facendo altro — è in pausa, sta timbrando, ha il telefono in
una mano. Non è venuto a configurare un software: è venuto a segnare un turno.
Una domanda in mezzo a quel gesto non viene letta, viene chiusa; e chi impara a
chiudere gli avvisi chiude anche quelli che contavano.

In pratica, e sono regole, non aspirazioni:

- **All'apertura non si chiede niente.** Chi non ha ancora capito cosa fa l'app
  risponde a caso.
- **Si chiede DOPO l'azione, mai durante.** Il modulo del turno serve a segnare
  il turno: mentre lo si compila non compare altro. La domanda nasce dal turno
  già salvato — vedi `AvvisoMaggiorazione.jsx`.
- **Un avviso alla volta.** Due impilati sono un muro. Quando la striscia in
  fondo parla, il promemoria in alto tace (`SetupPrompt` accetta `sospeso`).
- **Le risposte comuni costano un tocco.** «No» e «non adesso» non devono
  richiedere di leggere, capire o digitare niente.
- **Un «no» dura.** Una domanda già rifiutata che ritorna è peggio della domanda
  (`maggiorazioniNonDovute`). Un «non adesso» dura almeno la sessione.
- **Si blocca solo per ciò che non si recupera dopo.** Oggi sono due dati:
  paga oraria e ore settimanali (`datiMinimiMancanti`). Tutto il resto è
  retroattivo, quindi può aspettare.
- **L'app non si aggiorna addosso a chi la sta usando, ma si aggiorna.** La
  versione nuova si scarica quando si torna sull'app e entra in servizio quando
  la si mette via — in secondo piano da un minuto e senza niente in sospeso —
  oppure quando lo dice l'utente col pulsante. Non è un compromesso fra i due
  fastidi: è che esiste un momento in cui ricaricare non dà fastidio a nessuno.
  Regola pura in `utils/aggiornamento.js`, «lavoro in sospeso» dichiarato dai
  componenti in `utils/occupato.js`, riscontro `check-aggiornamento.mjs`.
  Attenzione al difetto silenzioso: una chiave di `occupato` che resta accesa
  blocca gli aggiornamenti per sempre senza che nessuno se ne accorga.
  Perché tutto questo funzioni, il browser deve prima ACCORGERSI che `sw.js` è
  cambiato: `public/_headers` gli dà `Cache-Control: no-cache` apposta, perché
  su questo punto Chrome e altri browser si sono storicamente comportati in
  modo diverso (osservato su Firefox il 1° settembre 2026: l'avviso non
  compariva mai, nemmeno ricaricando a mano). Riscontro nello stesso
  `check-aggiornamento.mjs`. Non è retroattivo: un profilo che ha già la copia
  vecchia in cache va sbloccato una volta con un ricaricamento forzato.
- **Niente contrassegni «l'ho già visto».** Le domande nascono dallo stato dei
  dati, non da tracce lasciate addosso a chi usa l'app.
- **Meglio chiedere di troppo che sbagliare in silenzio, ma solo dicendo la
  verità sul perché.** Quando l'app non sa (la fascia notturna senza contratto)
  guarda largo e scrive «potrebbe»: chiedere di più costa un tocco, non chiedere
  costa soldi ogni mese.
- **Non chiedere non basta: il GESTO va contato.** Per un anno tutte le regole
  qui sopra hanno riguardato le domande, e nessuna il gesto che l'app esiste per
  fare. Segnare un turno costava dieci interazioni, e otto erano lì per
  correggere `08:00–16:00` scritti a mano nel modulo. Ora gli orari li propone
  lo storico (`utils/orari-proposti.js`) e il turno tipico costa due tocchi.
  La regola generale: **quello che l'app può dedurre dai dati già inseriti non
  si fa digitare.** Ma non si inventa nemmeno — la proposta è una coppia che
  nello storico esiste davvero, mai una media, e il riscontro lo verifica.
  Più giorni con lo stesso orario: pressione lunga su un giorno vuoto, tocchi
  sugli altri, un tocco sull'orario (`BarraSelezione.jsx`, gli stessi orari
  dello storico) e poi «Annulla». Un turno già segnato si STENDE: pressione
  lunga sulla sua pillola, il dito trascinato sui giorni, e al rilascio è
  copiato su quelli vuoti (gli occupati si saltano e lo si dice), con
  «Annulla»; durante il trascinamento la griglia non sfoglia i mesi
  (`useSelezioneGiorni.js`). Caso tipico: un giorno di ferie da stendere sulla
  settimana. «Copia la settimana scorsa»
  (`CopiaSettimana.jsx`) è sospesa: commentata in `CalendarView.jsx`, non tolta.
- **Per ciò che si recupera, l'annulla dopo; la conferma prima mai.** Una
  domanda «sei sicuro?» costa un tocco a tutti per un errore che fa uno, e
  insegna a chiudere gli avvisi a riflesso. Cancellare un turno agisce subito e
  apre una finestra per tornare indietro (`utils/avvisi.js`, `DURATA_ANNULLA`).
  Quella finestra è lavoro in sospeso: tiene la sua chiave in `occupato`.
  **L'unica eccezione, decisa da chi mantiene il progetto:** «Elimina tutti i
  dati» in Impostazioni (`EliminaDati.jsx`) chiede conferma PRIMA, perché
  dopo non esiste nessuna copia da cui tornare. È l'opzione nucleare per chi
  vuole il pieno controllo dei suoi dati: la conferma dice cosa sparisce e
  mette accanto il backup. → `check-elimina-dati.mjs`
- **Dove l'annulla dopo non può esistere, si protegge il gesto.** Un turno
  cancellato esiste ancora per otto secondi; una bozza chiusa no, non è mai
  stata scritta da nessuna parte. Quindi il tocco sull'area scura attorno al
  modulo del turno chiude finché non c'è niente da perdere, e smette appena c'è
  — con un cenno che indica la ✕ (`utils/bozza.js`). Il caso che conta non è il
  turno da otto tocchi: è il periodo di assenza, venti giornate corrette riga
  per riga. Difetto silenzioso: un campo nuovo nel modulo che nessuno elenca lì
  resta scoperto, e per questo `check-bozza.mjs` l'elenco non lo dà per buono —
  lo confronta con i campi che `ShiftForm.jsx` modifica davvero.

Il riscontro di queste regole è `scripts/check-primo-avvio.mjs`: non verifica che
le funzioni rispondano, verifica che una configurazione completa non chieda
niente e che un «no» non torni. Accanto, `check-orari-proposti.mjs` (l'app non
inventa un orario) e `check-avvisi.mjs`, che sull'ordine delle strisce controlla
la cosa che nessun occhio umano controlla: che ogni avviso abbia almeno una
schermata in cui compare, cioè che il prossimo aggiunto in cima non ne seppellisca
un altro per sempre.

## I tester si verificano da soli: `?verifica`

Il link `…/?verifica` apre «Confronta con la busta» (`VerificaBusta.jsx`). Il
tester sceglie il PDF del cedolino e l'app lo confronta coi propri conti. A chi
sviluppa arriva solo il testo di `testoDaCondividere`, cioè **gli scarti, mai le
cifre intere**. La pagina promette in grande che la busta non viene inviata a
nessun servizio esterno, e **quella frase deve restare vera**.
`check-verifica-busta.mjs` segue gli import della pagina fino in fondo, e basta
una `fetch` aggiunta in `net.js` per farlo diventare rosso. Cerca anche nel testo
ogni importo assoluto, compreso il caso subdolo già capitato: con un lato a zero,
lo scarto È la cifra intera dell'altro lato.

Quando il lordo non torna, la pagina lo **scompone nelle famiglie del cedolino**
(ordinarie, supplementari, domenicale, notturno, festivi, 13ª/14ª, altre voci),
in euro e in ore, con la causa probabile accanto: «Lordo +76,88 €» da solo non
si può correggere. Le due colonne devono sommare ai due lordi al centesimo, e
nel testo condiviso escono solo scarti — nemmeno i NOMI delle voci della busta
(«TOP STORE» dice chi è il datore). → `check-verifica-busta.mjs`

Ci si arriva anche da sotto il totale del mese: con un contratto che nessuna
busta ha ancora confermato (oggi tutti tranne Turismo e Vigilanza) una riga lo
dice e porta qui (`AvvisoContratto.jsx`). È così che un contratto diventa
verificato: dagli scarti di chi lo usa.

Il lettore dei PDF è uno solo, `src/utils/cedolino.js`, per Node e per il browser.
Attenzione a `DecompressionStream`: rifiuta il ritorno a capo che il PDF lascia
dopo il deflate, mentre `zlib` lo ignora (vedi `inflateBrowser`). Legge solo i
cedolini Zucchetti con lo strato di testo; per il resto c'è l'inserimento a mano.

## Le pagine pubbliche si ritoccano dal sito di prova: `/modifica/`

«Modifica pagine» (`tools/modifica-pagine/`, dicembre 2026, chiesto da chi
mantiene il progetto) apre una pagina pubblica com'è, lascia riscrivere titoli
e paragrafi, spostare paragrafi, sezioni e riquadri (`sposta.js`), cambiare
una foto e il titolo per Google, e salva con una sola
modifica su `experimental` tramite GitHub. Salva il FILE com'era cambiando solo
i pezzi toccati (`sorgente.js`): dati per Google, `data-solo-app` e note restano
al byte, e un blocco spostato porta con sé il suo testo esatto. Non sta in `public/`: la aggiunge `scripts/aggiungi-modifica.mjs` nei
soli flussi della prova, con una CSP sua che ammette `api.github.com`. Che non
arrivi mai su segnaturni.it lo tiene `check-modifica-pagine.mjs`.

## Comandi

```sh
npm run dev
npm run build
npm run riscontri                # tutti i check, anche con l'orologio spostato
npm run riscontri -- --senza-dist   # in locale, vedi sotto
```

**I riscontri sono un cancello, non un consiglio.** La CI (`deploy-test.yml`)
esegue `npm run riscontri` dopo la build e prima del deploy: uno rosso e il sito
di prova resta com'era. Prima esistevano ma li lanciava chi se ne ricordava.
`scripts/riscontri.mjs` li fa girare anche con l'orologio spostato
(`scripts/lib/orologio-finto.mjs`) a gennaio, al 31 dicembre e l'anno dopo:
due riscontri leggevano la data senza dirlo, e uno è diventato rosso il primo
ottobre senza che il motore fosse cambiato. Un riscontro nuovo che dipende dal
giorno passa `oggi` in modo esplicito.

Tre riscontri non parlano di buste ma di come il codice resta leggibile:
- **`check-dimensioni.mjs`**: un file nuovo sta sotto le 600 righe; quelli già
  oltre sono congelati alla misura attuale e possono solo scendere. Il codice
  lo scrive in gran parte un'AI, che aggiunge dove è più comodo: in fondo al
  file già aperto. `CalendarView.jsx` era arrivato a 2.211 righe; i tre popup
  fiscali ora stanno in `PopupFiscali.jsx`. Quando un file scende, il suo tetto
  si abbassa; alzarlo si chiede prima.
- **`check-documentazione.mjs`**: ogni file e ogni funzione `nome()` citati
  fra backtick in questo file, in `COSE-NUOVE.md` e in `docs/` devono esistere.
  La documentazione invecchia in silenzio; così invecchia a voce alta.
- **`check-codice-morto.mjs`**: classi CSS ed export senza nessuno che li usi.

`check-dati-in-uscita.mjs` tiene ferma la `connect-src` della CSP
(`public/_headers`): gli unici indirizzi a cui il browser lascia mandare dati,
oggi il sito e Matomo su `statistiche.segnaturni.it` (il contatore visite,
sul nostro hosting in UE; Cloudflare Web Analytics è uscito il 29/11/2026
perché mandava le visite negli USA). È la garanzia che l'informativa invita a
verificare con uno strumento terzo, quindi non si allarga senza riscriverla.
La telemetria non c'è più (12/10/2026): nessun dato d'uso esce dall'app.

**La produzione può stare su un hosting Apache europeo** (IONOS da dicembre
2026, chi mantiene il progetto vuole server solo in UE): la pubblica a mano
`pubblica-produzione.yml` via SFTP, che a ogni push su experimental carica
anche la prova in un'altra cartella. Apache non legge `_headers`, quindi il
`.htaccess` si GENERA da lì (`scripts/genera-htaccess.mjs`), con in più ciò che
Pages faceva da sé: ripiego su `index.html`, HTTPS, compressione, `robots.txt`.
Gli header si cambiano solo in `_headers`. → `check-htaccess.mjs`

`COSE-NUOVE.md` è l'inventario dei difetti noti, e invecchia in silenzio se
nessuno lo tocca: quando una voce si chiude va marcata lì, col riscontro che la
tiene chiusa. Il testo del difetto resta sotto, perché spiega perché era un
difetto.

## A cosa serve l'app, secondo chi la usa

Da un'analisi empirica su una manciata di persone, le due domande che contano
davvero sono **quanto guadagno con questi turni** e **come evito di dover
restituire il trattamento integrativo**. Non il calendario: quello è il mezzo.

Il motore le sapeva già rispondere entrambe; nessuna delle due arrivava a
schermo. `computePayByShift` produce venti campi in euro per ogni turno e per un
anno non se n'è visto nemmeno uno — il primo euro compariva nel totale del mese,
sotto tutta la griglia. E `tiDecision` sapeva dire se il bonus spetta ADESSO, mai
quanto costa scoprire a dicembre che non spettava.

- **Il totale del mese sta nella barra flottante**, sempre, perché è la risposta
  alla prima domanda. È il lordo del mese del motore (`lordoDelMese`: turni +
  voci fisse + bonus spuntato + 13ª/14ª), coi centesimi, e lo stesso numero
  apre il riepilogo e il passaggio al netto. Prima la barra diceva i soli
  turni arrotondati (1.200), il riepilogo 1199,86 e il netto partiva da
  1329,86: tre cifre per una domanda. A dicembre e a giugno però il numero
  grande è il lordo SENZA 13ª/14ª, e la mensilità sta sotto col totale della
  busta e i dodici ratei (`SoldiMese.jsx`, `rateiMensilita()`): con una
  settimana di turni la barra diceva 1.193 €, e 951 erano 13ª
  (30/11/2026). → `check-ratei.mjs`. Gli euro sul singolo turno sono un'opzione
  (`mostraEuroPerTurno`), spenta di default: chi non l'accende trova il
  calendario di prima.
- **Il lordo di un turno si chiede a `lordoTurno`** (`motore/pay.js`), mai
  sommando a mano `base + surcharge` dentro un componente. Il riscontro
  (`check-lordo-turno.mjs`) verifica che la somma dei turni faccia esattamente
  il totale del mese: se la cella e il riepilogo dicessero cifre diverse,
  nessuna delle due sarebbe più credibile.
- **Il rischio di restituzione è una CIFRA, non uno stato**
  (`motore/restituzione.js`). «Bonus ridotto: reddito oltre i 15.000» descriveva
  una condizione; «di questo passo devi restituire ~805 €» dice cosa costa.
  **Ma quella cifra è cassa, non perdita**, e per un anno l'app le ha confuse.
  Superare i 15.000 costa **~129 € l'anno**, non 1.200: la detrazione da lavoro
  salta da 1.955 a 3.100 (art. 13 TUIR) nello stesso momento in cui il bonus
  sparisce, e compensa il 95%. Quel che resta scoperto è il cuneo, non il bonus.
  La buca è larga ~200 € di lordo: oltre, guadagnare di più conviene come prima.
  Da qui i tre casi dell'avviso — sotto, dentro la buca, oltre — invece di un
  allarme unico che gridava anche a chi non stava più perdendo niente.
  → `check-costo-soglia.mjs`, `costoSoglia()`
- **Niente casella «tolgo il tratt. integrativo dai conti»** (tolta il
  3/12/2026 da chi mantiene il progetto): serviva a chi chiedeva al datore di
  non darlo più, e l'app non suggerisce passi verso il datore. Chi l'aveva
  spuntata vede ancora «Segnato come sospeso» con «Annulla», per tornare
  indietro; nessuno la può più spuntare.
  La domanda «e se lo prendessi tutti i mesi?» è una
  casella dentro quel riquadro, sotto il previsto di fine anno: non tocca i
  dati salvati e non sostituisce la cifra vera, le si affianca — serve a
  confrontare. E risponde con l'esito, non col lordo: «+1.080 €» non dice se
  fai saltare la soglia, che è il motivo per cui te lo stai chiedendo. Risponde
  anche col conguaglio simulato (stesso `stimaConguaglio`, impostazioni e
  proiezione simulate), accanto a quello vero: la casella cambiava il previsto
  di fine anno e lasciava fermo dicembre. Simula solo da questo mese a
  dicembre: i mesi passati sono andati come sono andati.

- **Il riquadro del trattamento integrativo dice poco e lo disegna**
  (`RiquadroTI.jsx`, novembre 2026): aveva una decina di cifre a vista e «si
  fa confusione». Una risposta in grande con la sua piastrella («ancora ~76
  ore»), la barra con «oggi», «dic.» e «soglia» a parole e la zona oltre la
  soglia a righe rosse, poi una riga per risposta, ognuna con la sua
  piastrella e un numero solo, nel colore della zona della barra di cui parla
  (rosso «Se la superi», verde «Ti ridanno»). Soglia in euro, cifre della
  barra e simulazione del premio stanno in «Dettagli». Il costo del superarla
  si mostra solo a chi ci è vicino, come una RIGA con la perdita vera («ci
  perdi al massimo ~129 €/anno», `costoSoglia()`), che toccata apre la
  BILANCIA: «perdi il tratt. integrativo» contro «ma paghi meno tasse» (dal
  30/11/2026: a vista erano sei blocchi, una schermata e mezza). La riga del
  conguaglio dice il meccanismo in parole, «a dicembre: le tasse trattenute in
  più durante l'anno»: «Ti ridanno» da solo non si capiva. «Ti ridanno 90 €» accanto a «700 € da restituire»
  sembrava una contraddizione; i 700 € (già presi, ridati a dicembre) stanno
  in «Dettagli». Oltre la soglia, al posto di «Niente da restituire», le due
  righe della busta di dicembre come due tasselli: tratt. integrativo ripreso
  (freccia che esce) e tasse rese (freccia che entra), lunghi quanto valgono, e
  il saldo accanto. Il saldo da solo taceva la trattenuta che poi in busta c'è.
  Le cifre sono le voci di `stimaConguaglio`. **Dal 22/12/2026 i due tasselli dicono
  l'ANNO, non la busta** (chi mantiene il progetto: «quello che interessa è se a fine
  anno si è guadagnato o perso»): rosso il costo della soglia, verde le ore in più, e
  il saldo rispetto a fermarsi alla soglia (`confrontoConSoglia`). Il conguaglio di
  dicembre sta in una riga sotto e nella sua finestra, e SOLO lì: dal 26/12/2026 il
  «perché?» ha il solo confronto sull'anno, e una perdita si scrive «Fermandoti,
  avresti avuto 118 € in più», non «Ci perdi −118 €», che si leggeva come una
  trattenuta in busta. Prima i tasselli dicevano −30–40 € e il «perché?» «ci
  guadagni +33 €», due risposte alla stessa domanda.
  **Vicino alla soglia, o dentro la buca, la risposta sono le ORE** (dicembre
  2026, `ScalinoOre.jsx`): al posto di «ancora ~N ore» e della barra, due
  tasselli («~6 h in più, e tieni il tratt. integrativo», «24 h in tutto da oggi,
  per uscire dallo scalino»: le 6 comprese, chiesto da chi mantiene il progetto) e il disegno del netto ora per ora, che alla soglia cade e risale
  fino al pari. **«In più» vuol dire oltre le ore settimanali del contratto**, e
  il riquadro lo scrive: «~5 h» si leggeva come «ancora 5 h di turni», mentre
  le ore dentro le 24 sono già nel monte ore e non spostano la busta (9/12/2026).
  E la previsione a mese in corso non conta il festivo lavorato come copertura
  del contratto: è pagato fuori dal monte, e contarlo toglieva 46 € e tre ore
  allo scalino. `giaCoperto()`, → `check-copertura-festivo.mjs`
  La malattia invece copre le sue ore intere: quanto se ne perde (carenza,
  percentuali) lo decidono CCNL o azienda, quindi la previsione toglie solo
  ciò che tolgono le impostazioni della malattia, non verificate su una busta
  (10/12/2026). → `check-proiezione-malattia.mjs`
  Sotto i tasselli, le BARRE della perdita (11/12/2026, chieste da chi
  mantiene il progetto al posto del disegno e del cursore: «per ogni ora in
  più ti diceva quanto perdevi»): una barra per ogni ora intera oltre la
  soglia, appesa allo zero, lunga quanto si perde rispetto a fermarsi appena
  sotto; si accorciano fino al pari, poi verdi verso l'alto. Toccata una
  barra, una riga dice la sua cifra. `perditaOraPerOra` di `scalinoInOre()`.
  **Sotto la soglia, un numero solo** (mockup «E», 9/12/2026, chiesto da chi
  mantiene il progetto: «dire solo quante ore puoi lavorare»): «Da oggi a fine
  anno puoi lavorare ancora ~34 h», cioè lo spazio sotto le 24 di ogni
  settimana fino al 31 dicembre più il margine in supplementari, e subito sotto
  la condizione senza cui il totale è falso: al massimo il margine oltre le
  24, sommando tutte le settimane. «Di più di 1 h 45 in tutto» si leggeva come
  1 h 45 a settimana, sia da chi mantiene il progetto sia da un'altra IA. Tasselli e barre restano per chi è
  già nella buca. Solo mensilizzato. `oreAncora()`, → `check-scalino-ore.mjs` La riga «Perché in mezzo ci perdi?» apre la bilancia. Ore e
  punti sono di `scalinoInOre()`, con le ore pagate come supplementari: le ore
  sotto la soglia sono le stesse di «ancora ~N ore». → `check-scalino-ore.mjs`
  **Sulla linea niente verdetto** (10/12/2026, chiesto da chi mantiene il
  progetto): entro `MARGINE_INCERTO` di lordo dalla soglia, da una parte o
  dall'altra, il titolo è «sei sulla linea» e una riga dice che lo deciderà la
  busta di dicembre: l'app stimava 15.011 € di reddito, la busta 14.999, e
  scriveva «appena sopra». `sullaLinea()`, → `check-sulla-linea.mjs`
  **Quando la stima di dicembre salta da sola, lo si dice**: si ricorda
  l'ultima stima con l'impronta di turni e impostazioni, e se si sposta di
  almeno 250 € senza turni nuovi una riga dice di quanto e perché, per una
  settimana. Novembre 2026: un aggiornamento la spostò di 910 € e il riquadro
  passò da «ancora ~55 ore» a «oltre la soglia» senza una parola.
  `confrontaStima()`, → `check-salto-stima.mjs`
  **Il fondo pensione** (`FondoPensione.jsx`, NASCOSTO dal 29/11/2026: funzione
  futura, flag `ENABLE_FONDO_PENSIONE`; il campo in Impostazioni resta solo a chi
  l'aveva compilato, perché il motore lo conta): una riga nel riquadro, «ogni
  100 € versati, ~23 € tornano», e un cursore «quanto versi, quanto torna col
  730» che parte da 500 €: chi guadagna 15.000 l'anno non ne versa 5.300. La deduzione
  abbassa l'imposta, non il reddito: la soglia non si sposta, ma sotto i 15.000
  troppa deduzione toglie la capienza e il tratt. integrativo sparisce; fra
  15.000 e 28.000 lo fa crescere. Dalla norma, non da una busta.
  `versamentoMigliore()`, → `check-fondo-pensione.mjs`
  **«Ci perdo?» per chi non ha ancora turni** (`CiPerdo.jsx`): una riga sotto
  il calendario vuoto, «Temi la trattenuta di dicembre? Fai il conto ›» (in
  cima e col tono d'allarme era la prima cosa che vedeva chi apriva l'app, 6/12/2026),
  niente cifre finché non la si tocca; la finestra
  chiede il solo lordo dell'anno e risponde con una piastrella (sotto, ci perdi,
  ci guadagni) e il disegno del netto attorno alla soglia (`scalinoInLordo()`);
  «perché?» apre la stessa bilancia del riquadro (`Bilancia.jsx`, condivisa). Coi turni la riga sparisce e risponde il
  riquadro. Il link `?ciperdo` apre la finestra a chiunque: è quello da mandare
  a un collega. Dentro l'app e non una pagina a parte, per scelta di chi
  mantiene il progetto. `ciPerdo()`, → `check-ci-perdo.mjs`
  **Lavori in corso, in ottica lead**: chi mantiene il progetto la sta
  costruendo anche come porta verso fondi pensione che pagano un referral.
  Vincoli già decisi per i lead: la cifra viene dal motore e mai dal partner
  (nessuna strada per gonfiarla), la strada gratis accanto a quella del
  partner, il compenso dichiarato accanto al pulsante, nessun dato che esce
  dall'app senza consenso (la `connect-src` e `check-dati-in-uscita.mjs` non
  si allargano senza riscrivere l'informativa e i termini, che oggi dicono
  «senza scopo di lucro»).

- **Il conguaglio di dicembre è una forchetta, mai una cifra** (`motore/conguaglio.js`).
  È la differenza fra quanto il datore trattiene mese per mese (lordo × 12) e
  quanto è dovuto sull'anno vero: stesso motore, nessuna regola nuova. L'anno
  è la proiezione del motore anche agli estremi, che variano solo come erano i
  mesi del montante (uguali o alterni). Variare anche i mesi che restano
  (contratto o media) metteva nella stessa riga un anno sopra i 15.000 e uno
  sotto: «da 140 € a credito a 130 € a debito» con una proiezione di 17.341 €,
  e la riga sembrava ignorare la proiezione. **Non** si varia il solo bonus accreditato:
  bonus dei mesi bassi con l'IRPEF dei mesi alti è una combinazione che non
  esiste, e allargava la forchetta da 190 a 960 €. Il meccanismo si dice
  all'indicativo, la cifra con «di questo passo», le incognite accanto.
  Detrazioni e bonus si rapportano ai giorni lavorati: senza, chi è assunto a
  luglio si vedeva inventare 500 € da restituire. Il montante si divide coi
  13ª/14ª nel loro mese: spalmata, la 14ª portava ogni mese sopra i 1.250 e il
  popup prometteva «+999 € te li ridanno» accanto al riquadro che diceva «888 €
  presi». Il bonus preso finora è UNO per le due schermate (`tiFinora`), e chi
  lo copia dalle buste nel popup lo fa valere al posto della stima, legato al
  mese del montante. Lo stesso per l'IRPEF: il progressivo «IRPEF pagata» della
  busta del montante sostituisce la stima dei mesi coperti, che col montante
  diviso in parti uguali veniva ~170 € sopra la busta di agosto 2026. **L'anno è la proiezione del motore** (`projectAnnualIncome`,
  la stessa del riquadro del bonus): i mesi che restano si scalano fino a
  quella cifra. Sommati per conto loro, il riquadro diceva «superi i 15.000» e
  il popup «resti sotto». Ogni voce si mostra come «nelle N buste» (tutto
  l'anno, non solo quelle arrivate), «ricalcolato»
  sull'anno e «a dicembre», la differenza. «Conto finale» si leggeva come
  quello che si paga a fine anno, che invece è la terza colonna.
  → `check-conguaglio.mjs`
  **In cima, cosa si vedrà in busta** (`BustaDicembre.jsx`, 26/12/2026, chiesto
  da chi mantiene il progetto: «sintesi e visivo»): una casella per voce col segno
  della busta, «In più a dicembre» e, se il tratt. integrativo ripreso supera i
  60 €, le otto rate (DL 3/2020 art. 1 c. 3) mese per mese fino al saldo.
  La tabella sta chiusa sotto. `rateDellaTrattenuta()`, → `check-restituzione.mjs`

Tre cose che il modello NON sa, e che vanno scritte accanto alla cifra e non in
un disclaimer generico: quanto è stato accreditato davvero (lo dice il cedolino,
non l'app); che **l'app vede un solo datore**, quindi per chi ne ha due la stima
è per difetto proprio nel caso più a rischio; e che nella fascia 15.000–28.000 si
conosce la sola detrazione da lavoro, con cui la capienza non c'è mai — quindi il
modello dice «non spetta» a chiunque superi i 15.000.

Attenzione al difetto che è già capitato: **il TI può essere zero per due motivi
opposti** — reddito troppo alto (rischio vero) o troppo basso, sotto la no tax
area (nessuna imposta da compensare, e il datore non l'ha mai accreditato).
Confonderli faceva dire «devi restituire 805 €» a chi guadagna 2.150 € l'anno.

## Il motore è il cuore: i numeri escono da lì

**Ogni cifra a schermo viene da una funzione del motore** (`motore/net.js`,
`motore/pay.js` e i moduli che li usano), mai da un conto rifatto dentro un
componente o un modulo nuovo. È così apposta: due schermate che fanno lo stesso
conto per strade diverse prima o poi dicono cifre diverse, e allora nessuna delle
due è più credibile. Già capitato: il conguaglio sommava l'anno per conto suo,
il riquadro del bonus usava `projectAnnualIncome`, e sugli stessi dati uno
diceva «superi i 15.000» e l'altro «resti sotto».

- Serve un dato che il motore già produce? Si chiama la funzione che lo
  produce, anche se costa un parametro in più da passare.
- Il motore non lo produce? Si aggiunge al motore, col suo riscontro, e da lì
  lo usano tutti.
- **Se sembra necessario fare altrimenti, si chiede prima a chi mantiene il
  progetto.** Non si decide da soli.

**Il motore sta in `src/motore/` e può uscire da qui**: in un'altra app, senza
il resto di Turni. Contratti, anni fiscali e programmi paghe sono un file
ciascuno con un indice di una riga (`contratti/`, `fisco/`, `programmi-paghe/`),
così si aggiungono e si tolgono a mano; la guida è `src/motore/LEGGIMI.md`, la
porta d'ingresso `calcolaMese()` in `src/motore/index.js`. Il confine lo tiene
`check-confine-motore.mjs`: niente import da fuori dalla cartella, niente
browser, nessuna data di oggi letta da sola (la passa chi chiama). I riscontri
delle regole stanno in `src/motore/riscontri/`, quelli sulle buste in
`scripts/`; `check-numeri-fermi.mjs` blocca al centesimo l'uscita del motore,
e uno spostamento non deve muoverla. Il fisco dell'anno arriva ai calcoli con
`conFisco()`, le regole del programma paghe stanno in `programmi-paghe/`, ogni
impostazione che il motore legge è scritta in `motore/impostazioni.js`. Il
manuale della macchina è `src/motore/MANUALE.md`; il motore si verifica da solo
con `npm test` nella sua cartella.

## La regola che conta più di tutte

**Nessun numero di dominio entra nel motore senza un riscontro.** Ogni fatto
retributivo che l'app dà per buono ha il suo `scripts/check-*.mjs`, con in testa
la busta da cui viene e il ragionamento che lo ricava. I riscontri non sono test
di regressione: sono la documentazione di cosa si sa e come lo si sa.

Se un valore NON è verificabile su un cedolino, l'interfaccia deve dirlo
(esempio: i parametri della malattia in Impostazioni, marcati come non
verificati).

## Fatti verificati sulle buste

Busta di riferimento: LUL Zucchetti, CCNL Turismo, **livello 5, part-time 60%**,
giugno e luglio 2026. Nel repository entrano solo cifre — mai nome, codice
fiscale, indirizzo, IBAN o datore.

**Le cifre esatte vivono nel codice dei riscontri (`scripts/check-*.mjs`), non
qui.** Questo file spiega il RAGIONAMENTO — perché un dato è fatto così, cosa
dimostra, dove si rompe — non ripete gli importi: sono usati, non pubblicati.
Per i numeri, apri lo script citato.

### Da dove viene la paga oraria — confermato sul cedolino

La paga oraria non è il solo minimo tabellare: ci entra anche il **terzo
elemento**, un importo fisso mensile della contrattazione territoriale. Il
divisore orario del Turismo è lo stesso `monthlyHoursFactor: 4.3` di
`src/data/ccnl.json` scritto in un altro modo (40 h × 4,3).

Il terzo elemento entra nella retribuzione e quindi nella paga oraria, ma
**non** nella base dell'Ente Bilaterale — da lì nasce uno scarto fra i due
totali che per mesi era rimasto annotato come inspiegato. Sul datore 2024-2025
nemmeno la maggiorazione domenicale lo comprendeva.

- Riscontro: `scripts/check-tabellare-turismo.mjs`.

### Il reddito dei 15.000 — definizione ferma, confermata su una CU

**Il «reddito complessivo» del trattamento integrativo è il lordo MENO i
contributi previdenziali a carico del lavoratore**, non il lordo in busta: i
contributi obbligatori non concorrono a formare il reddito (art. 51, c. 2,
lett. a TUIR). Le deduzioni (art. 10) vengono dopo, per il reddito imponibile,
e alla soglia non contano. Lo prova una Certificazione Unica 2026: «Reddito
pari a euro» è il lordo previdenziale meno i contributi, e imposta, detrazione
e indennità L. 207/24 stampate tornano su quel reddito e NON sul lordo.

**A schermo prima il lordo, da confrontare con la busta, poi i 15.000 tra
parentesi:** «La tua soglia lorda è ~16.596 € l'anno (15.000 € di reddito)».
Senza i 15.000 accanto, chi cerca in rete trova un'altra cifra e non capisce;
senza il lordo, non ha niente da confrontare col cedolino. I 15.000 stanno su
ogni guida e ogni CU; il lordo dipende dai contributi, quindi dal contratto (~16.500 senza
CCNL, ~16.600 nel Turismo, ~15.900 per un apprendista), e lo calcola il motore:
`lordoPerReddito()`, una sola ricerca per barra, riquadri e popup. Prima la
barra divideva per l'aliquota (16.622) e il popup cercava sul reddito vero
(16.596): due lordi per la stessa soglia. Fondo pensione e cassa sanitaria
trattenuti in busta escono dal reddito come l'INPS (art. 51 c. 2 lett. h e a),
quindi alzano la soglia: si chiedono in Impostazioni e li toglie
`calcContributi` (`motore/previdenza.js`, → `check-previdenza.mjs`, dalla
norma, non da una busta). Cosa quel lordo NON sa, e va detto se serve: altri
redditi o altri datori (la soglia in lordo scende), aliquote diverse dalla
9,19% (apprendisti), voci esenti.
Con la CU dell'utente il conto torna a ~30 € l'anno. Non c'è contraddizione con
la decisione MENSILE del programma paghe (sul reddito presunto, più sotto): quella
è una decisione provvisoria mese per mese, il conguaglio di dicembre la rifà sul
reddito vero. Chi propone «15.000 al lordo» va fermato con la CU, non assecondato:
l'app direbbe di perdere il trattamento a ~13.600 € di reddito, e chi sta fra
15.000 e 16.600 € lordi rifiuterebbe turni per una soglia che non esiste.
→ `check-cu-2025.mjs`

### Gli altri, con il loro riscontro

- **La finestra del mese è il CALENDARIO**, dal 1 all'ultimo giorno — non le
  settimane intere. Lo ha deciso la busta di **agosto 2026**, su un
  discriminante scritto prima che arrivasse: quindici giorni di ferie iniziati
  lunedì 31 agosto valgono 7 giornate nel mese di paga e 1 sola nel calendario,
  e la busta ne paga **una** (`Ferie godute 4,00 ORE`). Conferma il totale:
  120,75 h col calendario contro le 120,70 stampate, 138,75 col mese di paga.
  → `check-busta-agosto-2026.mjs`
- **Tasse e bonus si decidono ogni mese su un REDDITO PRESUNTO dell'anno.**
  La legge guarda l'anno vero, al conguaglio; mese per mese il datore stima:
  quanto pagato finora + questo mese per i mesi che restano e per la 13ª
  (`lordoPresuntoAnno()` in `capienza.js`). Da lì sceglie in blocco detrazione,
  indennità L. 207/2024 e trattamento integrativo. Non è una formula di legge
  ma lo schema dei programmi paghe (NoiPA lo documenta), e lo rivelano le
  detrazioni di agosto e settembre 2026, che sopra i 15.000 cambiano col
  reddito: tornano al centesimo, e il trattamento integrativo torna su sei buste
  su sei. Prima l'app usava lordo × 12 (i «1.250 € al mese», una regola
  Zucchetti) e 15.100 € fissi sopra soglia. La 14ª non si anticipa: nessuna
  busta lo mostra. Senza l'indice del mese il motore torna a lordo × 12.
  → `check-reddito-presunto.mjs`, `check-ti-mensile.mjs`
  **Sotto i 15.000 non basta**: serve anche IRPEF da compensare (la capienza).
  Con poche ore le detrazioni la azzerano già e il trattamento non c'è; il
  riquadro diceva «c'è il tratt. integrativo» su un netto che non l'aveva.
  La capienza però si guarda sul **progressivo dell'anno**, non sul mese da
  solo (`capienzaProgressiva()`, `progressiviDellAnno()`): 534 € a metà mese
  dopo nove mesi pieni il trattamento ce l'hanno. Il primo mese, senza
  progressivo, il datore lo dà e smette dopo se serve: chi sta sotto la no tax
  area restituisce a dicembre quello di gennaio, non l'anno. Indicato da chi
  mantiene il progetto, non ancora visto su una busta. La riga dice la media e
  la soglia, `lordoMeseMinimoTi()` (~750 € nel Turismo). → `check-ti-capienza.mjs`
  **La regola si spiega dove si vede il suo effetto**: il riquadro del netto ha
  una riga «Il datore stima ~16.645 € lordi nell'anno (15.044 di reddito)…» e un «perché?» con IRPEF
  lorda, detrazioni, ritenute e trattamento integrativo del mese, coi nomi
  della busta. Ad agosto 2026 la busta tratteneva 8,38 € di IRPEF e non si
  capiva perché: la spiegazione stava in «Come è calcolato?», chiusa. Si dice
  «verificato sulle buste Zucchetti», non «lo fanno tutti i datori».
  **La detrazione cambia ogni mese, e si disegna** (`GraficoMesi.jsx`, novembre
  2026, nel «perché?»): chi aveva 251,79 € di detrazione e niente tratt.
  integrativo credeva che sopra i 15.000 la detrazione fosse più bassa, e non
  capiva perché cambiasse da un mese all'altro. In alto la stima dell'anno mese
  per mese contro i 15.000, in basso detrazione e tratt. integrativo del mese,
  sotto il mese toccato in quattro passi (finora + mese × N, stima, detrazione
  annua, giorni su 365). Un mese vale almeno la paga da contratto: chi ha solo
  il montante non sa com'erano i mesi, e il contratto il datore lo deve dare.
  `detrazioneMesePerMese()`, → `check-mese-per-mese.mjs`
  **E si dice che il mese non è cosa fatta.** Quando l'anno, di questo passo,
  finisce dall'altra parte dei 15.000, la riga aggiunge «A dicembre si
  inverte» e il popup dice cosa succede a QUESTO mese al conguaglio, col saldo
  dell'anno di `stimaConguaglio`. L'anno si confronta coi 15.000 sul reddito
  (`redditoAnno`, lordo meno contributi), il mese sulla stima del datore: sono
  le due regole vere, e ognuna ha la sua grandezza accanto.
  Attenzione a non confonderla con la proiezione annua, che RESTA e serve ad
  altro: il margine del bonus e il rischio di restituzione sono domande
  sull'anno. Il pannello del netto le tiene su due righe separate apposta.
- **La 13ª può arrivare a NOVEMBRE**, ed è un'eventualità, non la regola: di
  norma resta dicembre, e chi non tocca «La tredicesima arriva a» in
  Impostazioni non vede cambiare un numero (`meseMensilita()`). La busta di
  novembre 2026 la paga intera a novembre, tassata a parte, e la detrazione
  torna con la 13ª contata UNA volta nel reddito presunto: non moltiplicata coi
  mesi che restano e non più attesa a dicembre. Prima la contava tre volte, e
  il netto usciva 21 € sotto la busta. Resta uno scarto di ~2 €: l'avanzo di
  detrazione del mese che la busta scala dall'imposta della 13ª.
  → `check-tredicesima-novembre.mjs`
- **Si annualizza solo ciò che ricorre davvero.** Un montante fermato a luglio
  contiene già la 14ª erogata a giugno — il progressivo del cedolino la
  comprende — e sommarla un'altra volta gonfiava il maturato di mezza
  mensilità. Ma il danno grosso era il secondo: `projectAnnualIncome` sottrae
  le una-tantum PRIMA di annualizzare, quindi una quota non dichiarata in
  `extras` passa per reddito ricorrente e viene moltiplicata per
  12/mesi-trascorsi. Stessa regola per il bonus spuntato mese per mese: un
  premio di produttività non torna ogni mese, e a settembre tre bonus da 120 €
  ne promettevano quattro. E il montante contiene già voci fisse e premi dei
  suoi mesi: sommarci sopra le voci fisse × 12 e i bonus spuntati di
  gennaio–agosto li contava due volte. → `check-montante-mensilita.mjs`,
  `check-proiezione.mjs`
- **Il supplementare si conta a SETTIMANA, le ore ordinarie sono il MONTE
  ORE.** Due regole insieme, decise dalla busta di **settembre 2026** coi turni
  veri, al centesimo. Supplementare: le ore oltre le 24 del contratto in ogni
  settimana lun-dom, nel giorno in cui si superano; una settimana a cavallo
  resta una e ogni ora va nel mese del suo giorno. Ordinarie: 103,20 h al mese
  (24 × 4,3) comunque distribuite — luglio ne aveva 109,5 lavorate, settembre
  100,5 con le ferie, e la busta ne paga 103,20 tutte e due le volte. Il mese
  IN CORSO (lo dice `oggi`, passato da App.jsx) sale coi turni: ordinarie =
  ore segnate meno supplementari, fino al monte (`quotaOrdinaria()` in
  `pay.js`). Prima le ore supplementari riempivano anche il monte: a ottobre
  2026, 39 h supplementari lo davano pieno a metà mese e i turni aggiunti non
  muovevano il lordo — sembrava un guasto. A mese chiuso vale la busta, e
  senza `oggi` (verifica busta, riscontri) ogni mese è chiuso.
  → `check-mese-in-corso.mjs`
  La regola mensile di prima veniva da giugno e luglio letti sulle ore della
  BUSTA: «ore − 103,20 = supplementari» tornava per costruzione. Coi turni,
  settembre dava 11,55 h contro 14,25. → `check-supplementare-settimanale.mjs`
  **Le ferie riempiono la settimana per prime; la festività non lavorata no**
  (è già dentro il monte ore: contarla dava ad agosto 22,5 h contro 17,5).
  **Il festivo LAVORATO nella settimana è un caso dubbio**, e si conta in due
  modi (15/12/2026, chi mantiene il progetto: per le cifre piccole e incerte la
  soglia del tratt. integrativo conta il caso dubbio, la busta lo lascia fuori).
  Per il mese resta fuori dalle 24 (busta di giugno 2026, turni ricostruiti);
  per il reddito dell'anno le riempie, come fa il software paghe a dicembre.
  `payMapPerSoglia()`, → `check-festivo-prudente.mjs`. La busta di dicembre
  2026 deciderà quale tenere.
  **La domenicale non si cumula col supplementare**: la maggiore assorbe la
  minore, come fra domenica e festivo. La domenica chiude la settimana, quindi
  è spesso proprio lei a passare le 24: settembre ne pagava 5,75 su 15,5.
  Lo **straordinario** si conta a SETTIMANA, oltre le 40 ore (D.Lgs.
  66/2003); il supplementare sta fra 24 e 40. Dalla norma, nessuna busta con
  una settimana oltre le 40. → `check-straordinario-settimanale.mjs`
  Di notte il Turismo lo paga al 60% fra le 24 e le 6, e assorbe il notturno
  ordinario: è un dato del contratto (`straordinarioNotturno` in `ccnl.json`),
  dal CCNL e non da una busta. → `check-straordinario-notturno.mjs`
  **Ogni cambiamento nei soldi si vede.** Il «Cosa cambia nel mese» del
  modulo usa la stessa regola e la stessa data della barra, quindi dice di
  quanto la barra salirà (prima presumeva il monte pieno e diceva «+0 €»
  mentre la barra saliva); e la barra fa scorrere la cifra dal valore di
  prima al nuovo (~0,6 s, rallentando alla fine) e mostra accanto la
  differenza, che entra ed esce sfumando (`CifraCheCambia.jsx`). Sobrio, non
  una roulette; con «meno animazioni» del sistema, solo il risultato.
  Anche un turno che non sposta il lordo (monte ore già pieno) ha il suo
  riscontro: «+0,00 €» in grigio, perché il silenzio si legge come un guasto.
  → `check-cosa-cambia.mjs`
  **E si vede dove vanno le ore** (prova, ottobre 2026): «Dove vanno le ore →»
  nel riepilogo apre un diagramma a flussi, dalle giornate (feriali,
  domeniche, festivi, ferie…) alle voci della busta con gli euro, e sotto le
  maggiorazioni che stanno sopra ore già contate (`FlussoOre.jsx`). Un
  selettore dà altre tre viste degli stessi numeri: ore contro euro, le
  settimane con la linea delle ore del contratto (il PERCHÉ del supplementare,
  con le ore dell'altro mese nelle settimane a cavallo) e un mosaico degli
  euro. Il monte
  ore si DISEGNA, non si spiega: nei Flussi la retribuzione è una scatola
  grande quanto le 103,2 h del contratto, che le ore ordinarie riempiono;
  quelle che non ci stanno (un mese lungo) escono a righe, «+8,3 h · 0 €», e
  dove non arrivano resta il bordo tratteggiato. Prima erano due voci a parte
  con una riga di spiegazione ciascuna («monte ore», «nello stipendio fisso»),
  e non si capivano: «sono ore di un altro mese?». E sotto le Settimane due
  barre rispondono a «come fanno a stare sotto le 24 a settimana ed essere più
  di 103?»: le ore ordinarie settimana per settimana, e lo stipendio da 4,3
  settimane con l'avanzo a righe rosse (il «+8,3 h · 0 €» dei Flussi ci porta). Riaffetta i campi di
  `computePayByShift`, non conta niente: `flussoOre()`, → `check-flusso-ore.mjs`
- **Il contratto cambia nel tempo** (22/12/2026, `contratto-nel-tempo.js`): le
  ore settimanali di prima (`previousWeeklyHours`) tengono fermi i mesi chiusi,
  e la data di fine (`contractEndDate`) ferma previsione, 13ª/14ª e
  detrazioni; i ratei maturati arrivano con l'ultima busta. Prima passare da 24
  a 30 ore riscriveva l'anno, e uno stagionale di settembre si vedeva stimare
  fino a dicembre. Le ore cambiate si salvano «da questo mese», e «Da quando?» si
  chiede dopo il salvataggio (`cambiaOre()`), solo con turni nei mesi scorsi. Chi
  legge le ore di un mese passa da `impostazioniDelMese()`, mai da
  `expectedWeeklyHours`, che è quello di oggi. Dalla norma, non da una busta;
  TFR e ferie residue non si calcolano. → `check-contratto-nel-tempo.mjs`,
  `check-ore-nel-tempo.mjs`
- **Le assenze riempiono la settimana**, anche quando cadono in coda: in busta
  `4,00 ferie + 99,20 retribuzione = 103,20`. Contarle in ordine cronologico
  faceva perdere ore già maturate a chi andava in ferie a fine periodo.
  → `check-assenze.mjs`
- **La notte del cambio d'ora si pagano le ore vere**: l'ultima domenica di
  ottobre un 22–06 vale 9 ore, l'ultima di marzo 7, e il notturno segue. Deciso
  da chi mantiene il progetto (29/11/2026), nessuna busta ancora con quella
  notte: se una la smentisse, vince la busta. I giorni si calcolano (regola UE),
  non si leggono dal fuso del telefono. `minutiVeri()`,
  → `src/motore/riscontri/check-ora-legale.mjs`
- **La busta arrotonda al quarto d'ora**: le ore stampate sono multipli di
  0,25 (agosto 2026: 17,50).
- **Ore oltre soglia**: la busta scrive l'ora INTERA al 130%, non il solo +30%.
  → `check-busta-luglio-2026.mjs`
- **Maggiorazioni Turismo** (17 cedolini 2024-2025): notturno, domenicale,
  supplementare, festivo. Attenzione a come il cedolino le SCRIVE: domenicale e
  notturno riportano la sola maggiorazione, il festivo il totale.
  → `check-busta-maggiorazioni-reali.mjs`
- **Fascia notturna**: le buste non riportano le timbrature, quindi non è
  ricavabile da lì. L'art. 13 CCNL prevede orari diversi per settore (24:00-06:00
  ordinario, 23:00-06:00 pubblici esercizi, 23:30-06:30 alberghiero); l'app usa
  quella del CCNL e lascia sovrascrivere. → `check-notturno.mjs`
- **Ferie e permessi** stanno DENTRO la voce «Retribuzione»; la **malattia** è
  una voce a sé; la **festività non lavorata** è un giustificativo a sé.
  → `check-assenze.mjs`, `check-festivita.mjs`
  **La festività non lavorata che cade di DOMENICA paga una giornata in più**
  a chi è pagato a mese: 1/26 della paga mensile, fuori dal monte ore (L.
  260/1949 art. 5 c. 3; busta di novembre 2026, «Festività non godute 1 GG»).
  Senza, il mese stava 36,59 € sotto la busta e il reddito presunto, che lo
  moltiplica, finiva dall'altra parte dei 15.000. Parte dalla giornata segnata
  come festività. `festivitaDomenica()`, → `check-festivita-domenica.mjs`
  **Il riposo settimanale non è ferie**: un periodo di ferie propone un giorno
  di riposo ogni settimana già tolto, il giorno in cui lo storico lavora meno
  (la domenica solo senza storico: nel Turismo chi fa turni la lavora spesso).
  Tutti selezionati, settembre 2026 contava 13 giorni di ferie invece di 11 e
  il netto stimato usciva 53 € sopra la busta. Lo stesso per le **festività**:
  il CCNL Turismo le esclude dal computo delle ferie (art. 134
  Fipe/Federalberghi), e in busta sono una festività. `giorniDiRiposo()`,
  → `check-periodo-assenza.mjs`
- **Permessi ROL ed ex festività** (art. 114): un dodicesimo delle ore annue per
  ogni mese con almeno 15 giorni in forza, e le ore annue riproporzionate al
  part-time sulle ore settimanali. Il testo del contratto il part-time non lo
  diceva: lo dicono le buste di settembre e ottobre 2026, che a un assunto nei
  primi 24 mesi danno 32 × 60%. Gli scaglioni per anzianità oltre il 24° mese
  vengono dalla norma, non ancora da una busta. `maturatoPermessi()`,
  → `check-busta-permessi-2026.mjs`
  **Conta la scadenza, non il saldo**: nel Turismo si godono «di norma» entro il
  30 giugno dell'anno dopo, e quelli rimasti a fine settembre si pagano. Le ore
  si dividono per anno di maturazione (`lottiPermessi()`), le godute consumano
  prima le più vecchie, e la riga nel riepilogo (`PermessiRol.jsx`) dice quante
  ore usare entro quale data. Il punto di partenza è la riga «Permessi»
  di una busta, letta dal PDF o scritta a mano: a mano bastano le ore che
  restano e il mese (novembre 2026), perché l'anno di ogni ora si DEDUCE — le
  rimaste sono le più recenti, e ogni anno ne contiene al massimo quante ne ha
  maturate. Prima il solo saldo finiva tutto sull'anno della busta, e la
  scadenza delle ore più vecchie slittava di un anno. La riga nel riepilogo
  compare solo con una scadenza entro tre mesi (`prossimaScadenza()`), sempre
  in Impostazioni › Ferie, permessi e malattia. **Mai «poi te le pagano»**:
  si dice entro quando usarle, non cosa succede se no (chi mantiene il
  progetto, 30/11/2026). → `check-busta-permessi-2026.mjs`
- **Malattia**: la carenza si conta per EVENTO, non per anno. Percentuali e
  giorni NON sono verificati su nessun cedolino, e **le buste che la contengono
  non fanno testo**: due mesi mostrano una scomposizione completa e invitante,
  ma sono di un altro datore che sceglieva di **integrare** la malattia. È una
  scelta aziendale, non la norma del CCNL — tararci sopra i default
  significherebbe promettere a tutti quello che faceva un'azienda sola. Un mese
  sul datore attuale ha una malattia come semplice storno: dice quanto viene
  tolto, non quanto l'INPS o il contratto restituiscono.

## L'archivio è il localStorage

Non c'è server né account: quello che il browser tiene **è** l'archivio. Da qui
le regole sul ripristino di un backup (`utils/backup-contenuto.js`,
`check-backup.mjs`).

- **Il browser può svuotare l'archivio da solo**: Safari cancella i dati di un
  sito non usato per sette giorni se non è in Home, e chiunque lo fa a corto di
  spazio. Dopo il primo turno salvato si chiede l'archiviazione persistente
  (`utils/archivio-persistente.js`): mai all'apertura, una volta per sessione.
  Non è una garanzia, il backup resta la sola copia fuori dal telefono.
  → `check-archivio-persistente.mjs`
- **Il backup lo ricordano i turni, non un timer** (dicembre 2026,
  `PromemoriaBackup.jsx`): dai 20 turni che non stanno in nessun backup una
  striscia in alto lo dice, con «Fai il backup» e «Non adesso». L'ultimo backup
  si ricorda coi suoi turni (anche quello ripristinato: viene da un backup), e
  «Non adesso» tace finché non se ne aggiungono altri 20: il «no» è legato ai
  dati, non a un «l'ho già visto». Fra gli avvisi in alto sta dopo l'avviso
  iOS e il promemoria della configurazione (`chiParlaInAlto`).
  Contano anche i turni corretti e le impostazioni cambiate
  (`modificheScoperte()`, 22/12/2026).
  `ricordareBackup()`, → `check-promemoria-backup.mjs`
- **O tutto o niente, e comunque si dice cosa è successo.** Quattro `setItem` in
  fila non sono una sostituzione: se il secondo fallisce per quota — un backup
  grosso su uno storage quasi pieno è il caso tipico — restano i turni nuovi con
  le impostazioni vecchie, cioè due backup mescolati. Le scritture si preparano
  prima, si eseguono sapendo com'era, e al primo fallimento si torna indietro;
  se nemmeno il ritorno riesce, lo si dichiara. Il riscontro rompe lo storage a
  metà ripristino, a capienze diverse, e verifica che i dati tornino al loro
  posto — provarlo a mano non lo farà mai nessuno.
- **Si valida il contenuto, non la busta.** Controllare `app === 'turni'` lascia
  entrare chiavi che non sono date e minuti negativi, e da lì il render salta
  con gli originali già cancellati. Attenzione al buco preciso già capitato:
  `dati.formato > FORMATO` NON ferma un file senza `formato`, perché
  `undefined > 1` è `false` — passava, e veniva letto come formato 1.
- **Prima di sostituire si mostra il confronto, non si chiede «sei sicuro?»**
  Il file si legge senza scrivere niente, e lo stesso tocco di prima mostra le
  due cifre a confronto, la data del backup, le voci illeggibili e la via per
  portarsi via i dati di adesso.

## Convenzioni dell'interfaccia

Discendono tutte dalla parola d'ordine qui sopra.

- Le giornate pagate ma non lavorate **non si chiamano «assenza»** a schermo:
  ferie, permesso, malattia, festività, ognuna col suo nome. Se da orario non era
  previsto andare a lavoro, non è un buco da giustificare. Gli identificatori nel
  codice (`isAssenza`, `assenzaMinutes`, `motore/assenze.js`) restano come sono.
- Quando i conteggi non coprono il mese visualizzato (mese di paga), il periodo
  si **dichiara sopra i numeri**. Non si allunga il calendario per farceli stare:
  provato, era brutto e si perdeva di vista che mese si stava guardando.
- **Le righe del calendario hanno tutte la stessa altezza**: quella della più
  alta (`grid-template-rows` con `1fr`). Lasciarle sul contenuto allungava una
  sola settimana per un doppio turno o una pill a capo, e il calendario perdeva
  la proporzione.
- **Un totale che vale per un caso non si scrive come se valesse per chi legge.**
  «Ci perdi −129 €» è il punto peggiore della fascia dei 15.000, e sotto una
  riga che diceva «oltre la fascia, non perdi niente» sembrava una
  contraddizione. Chi è già oltre il tetto vede il SUO anno: al lordo previsto,
  rispetto a fermarsi al tetto, voce per voce e col lavoro in più
  (`confrontoConSoglia`, → `check-costo-soglia.mjs`); il caso peggiore resta
  solo per chi è sotto e chiede «e se la superassi?». Lo stesso per il conguaglio: «ti riprendono» è cassa (quello che
  le buste hanno dato in più dell'anno), non una perdita, e si dice.
- **Incolla turni da un messaggio** (`utils/testo-turni.js`) legge il testo
  IN LOCALE: nessuna rete, nessun modello, ed è per questo che non ha il
  consenso della foto. «Lun» senza data si risolve sul giorno più vicino a oggi
  e l'anteprima lo dice con un «Parti da» da correggere: non si indovina in
  silenzio. Un orario senza giorno non diventa un giorno. → `check-testo-turni.mjs`
  Ci si arriva anche da «Condividi → Segnaturni» (`share_target` nel manifest, solo
  Android con l'app installata): il modulo si apre già pieno. La condivisione è
  una POST e la riceve `public/condividi-sw.js`. → `check-configurazione.mjs`
- **Gli orari vanno a scatti** (dicembre 2026, chi mantiene il progetto: «tutto
  si arrotonda ai 15 min»): un 10:00–11:50 è una pausa segnata a occhio. Lo
  scatto si sceglie in Impostazioni › Orario, e senza scelta si deduce dallo
  storico, mai più largo del quarto d'ora. Il modulo arrotonda all'uscita dal
  campo, «Incolla turni» legge «11,50» come 11:30 e dice ciò che arrotonda, i
  turni già segnati si sistemano con un tocco e «Annulla», mai da soli.
  `scattoOrari()`, → `check-scatti.mjs`
- **Il tabellone da un'immagine si legge SUL TELEFONO** (prova, ottobre 2026):
  Tesseract in WebAssembly, scaricato la prima volta da `/ocr` del sito stesso
  (~4,5 MB, fuori dal precache), mai da un CDN; per questo la CSP ha
  `'wasm-unsafe-eval'`. Si legge CELLA PER CELLA: sulla tabella intera il
  lettore sbaglia quasi tutto. Un formato solo, il tabellone Excel a due celle
  per giorno; su due settimane vere 183 turni giusti su 184. Il nome è
  `workerName`: la prima volta si tocca dall'elenco, poi la riga si ritrova da
  sola, e i turni dei colleghi non vengono nemmeno letti. Il risultato diventa
  testo di «Incolla turni», quindi la stessa anteprima, con «Turni di X ·
  cambia» sopra; il nome sta anche in Impostazioni. Per la velocità: due
  lettori in parallelo, avviati al tocco su «📷» mentre si sceglie l'immagine;
  col nome noto ci si ferma alla sua riga (gli altri nomi solo su «cambia»);
  delle date bastano due giorni d'accordo. Da 5,0 a 2,8 s a CPU rallentata ×4. Parte pura in
  `utils/tabellone.js`, lettore in `services/lettore-immagine.js`.
  **Una foto senza griglia** (lo schermo di un gestionale) apre il RIGHELLO
  (`Righello.jsx`): la fascia la posa chi la guarda, le colonne si ricavano
  dagli orari letti su tutta l'immagine (passo regolare, quelle vuote si
  ricostruiscono), il giorno della prima colonna è un tocco perché in una
  foto le date spesso non ci sono. Sulla foto vera: 16 turni giusti su 20.
  Un «:50» letto dalla tabella vale :30 (16,50 = mezz'ora), qui come nella griglia;
  un :50 scritto a mano invece va allo scatto (:45).
  Un turno oltre le 13 ore è rumore (art. 7 D.Lgs. 66/2003, 11 ore di riposo):
  meglio perso che importato sbagliato.
  → `check-tabellone.mjs`. Nel frattempo la lettura con l'IA è SOSPESA
  (`hasImportAI` in `CalendarView.jsx`), non tolta; da novembre 2026 i suoi
  indirizzi (proxy IA e Turnstile) sono fuori dalla CSP: riaccenderla vuol
  dire rimetterli lì, nell'informativa e in `check-dati-in-uscita.mjs`.
- **Non si scrolla se non è assolutamente necessario.** Vale soprattutto per
  ciò che si apre sopra la pagina: una finestra che costa uno scorrimento per
  arrivare al pulsante che la chiude è una finestra scritta troppo lunga, e la
  risposta giusta è tagliare il testo, non allungare il contenitore. Il
  calendario e la pagina scorrono, quello è il loro mestiere; un popup no.
- **Una cosa, un nome, e mai uno che ne indica un'altra.** Il trattamento
  integrativo non si chiama «bonus» da solo: per chi ha un premio in busta
  (`monthlyBonus`), «il bonus» è quello, e «+401 € di bonus» si legge come il
  premio. Si scrive «trattamento integrativo», «Tratt. integrativo» dove manca
  spazio (è anche il nome sul cedolino). E dentro lo stesso popup un nome solo:
  «bonus» in una riga e «Tratt. integrativo» in quella sotto sembravano due cose.
- Le voci che esistono anche **sul cedolino si chiamano come lì** («Indennità
  L. 207/24», non «sconto sui contributi»): la prima cosa che si fa con una
  cifra dell'app è cercarla in busta, e un nome inventato la rende
  irrintracciabile. Il gergo si spiega accanto, non si sostituisce.
- **La validazione dei moduli è nostra, non del browser.** Impostazioni è un
  `<form>` con sedici `<details>` quasi tutti chiusi: un campo invalido dentro
  una sezione chiusa annulla l'invio SENZA un messaggio, perché il fumetto
  nativo non ha dove attaccarsi — si premeva «Salva» e non succedeva niente.
  Ora la sezione si apre, il fuoco va sul campo e solo allora si chiede al
  browser di dirlo. E gli `step` valgono `"any"`: `step="0.5"` rifiutava 37,25
  ore, `step="1"` il 66,66%. Il difetto non si vede provando l'app coi propri
  dati, che sono tondi — si vede leggendo la marcatura, ed è ciò che fa
  `check-impostazioni.mjs`.
- **Un campo vuoto non è uno zero.** `|| ''` faceva sparire lo zero delle ore
  settimanali mostrandolo identico a «non l'ho ancora messo», mentre mandava a
  zero la soglia dei supplementari: `?? ''`, e `min="1"` dove lo zero è un dato
  mancante travestito.
- **Icone, non emoji** (ottobre 2026): gli emoji cambiano disegno da un
  telefono all'altro, sono deboli dove servono (il 🌡 della malattia quasi non
  si vedeva) e davano all'app l'aria di un modello fatto in fretta. Le icone
  sono disegnate in `Icona.jsx`, senza librerie: **duotone** (contorno colorato,
  interno tenue) per menu, bottoni, avvisi e titoli; **piastrella** (quadratino
  pieno, disegno bianco) solo per le giornate senza turno, che nel calendario
  devono saltare all'occhio. Ogni cosa ha il suo colore, uguale ovunque. Gli
  emoji restano solo nel testo condiviso su WhatsApp. Niente «✓» nei bottoni.
- **Sotto il netto, il «Totale competenze» della busta** (`NetPillole.jsx`):
  il lordo non è la cifra in fondo al cedolino, che comprende anche tratt.
  integrativo e Indennità L. 207/24. La somma si disegna: le caselle che ne
  fanno parte hanno il bordo azzurro e un filo ciascuna scende al totale.
  `totaleCompetenze()`, → `check-busta-luglio-2026.mjs`
- I calcoli fiscali sono marcati BETA e invitano a farsi controllare da un
  professionista. Non togliere quell'avviso.
