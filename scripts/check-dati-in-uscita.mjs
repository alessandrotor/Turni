// Che cosa lascia il dispositivo:
//
//   npm run build && node scripts/check-dati-in-uscita.mjs
//
// PERCHE' ESISTE
// «Privacy by design» non e' una dichiarazione, e' una proprieta' che qualcuno
// deve poter controllare. Senza un controllo automatico dipende dal fatto che
// ci si ricordi di guardare — e una volta e' gia' quasi saltata: il pacchetto
// di produzione va costruito SENZA l'endpoint della telemetria, e finora quel
// controllo si faceva a mano prima di ogni pubblicazione.
//
// DUE DOMANDE DIVERSE, DUE CONTROLLI DIVERSI
//
//  1. sui SORGENTI: il codice che scriviamo noi contatta solo indirizzi
//     dichiarati? Qui si guarda `src/` e `index.html`, non le dipendenze:
//     dentro xlsx e jspdf ci sono decine di URL che NON sono chiamate —
//     namespace XML, siti di progetto nelle licenze — e un controllo che li
//     segnala tutti diventa un fastidio da mettere a tacere. Cioe' muore.
//
//  2. sul PACCHETTO costruito: non c'e' finito dentro un endpoint che in
//     produzione deve restare spento? Questa domanda e' precisa e va fatta sul
//     `dist`, perche' e' li' che una variabile d'ambiente sbagliata si vede.
//
// Aggiungere una chiamata a un servizio nuovo rompe il primo controllo finche'
// non la si dichiara — e dichiararla significa scrivere a cosa serve, quindi
// accorgersi che va anche nell'informativa.

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// ── L'elenco dichiarato ────────────────────────────────────────────────────
// Ogni voce dice A COSA SERVE: se non si riesce a scriverlo, probabilmente non
// dovrebbe esserci.
const AMMESSI = {
  'statistiche.segnaturni.it':
    'Matomo: conteggio delle visite, sul nostro hosting in UE, senza cookie',
  'turni-ai-proxy.magnaopa.workers.dev':
    'proxy AI di produzione: riceve la foto del foglio turni e il nome del lavoratore',
  'turni-ai-proxy-test.magnaopa.workers.dev':
    'lo stesso per il sito di prova, con chiave Gemini e quota separate',
  'challenges.cloudflare.com':
    'Turnstile: prova che dall altra parte c e un browser vero, prima di spendere quota',
  'turni-9vr.pages.dev':
    'il sito stesso: anteprima del link (og:image) e indirizzo canonico',
  'segnaturni.it':
    'il sito stesso: il link a «Ci perdo?» dentro il messaggio da condividere',
  'wa.me':
    'link «Mandalo al gruppo dei turni»: apre WhatsApp col messaggio pronto, lo manda chi legge; noi non chiamiamo niente',
  'www.w3.org':
    'namespace SVG negli attributi: non e un indirizzo da contattare',
};

// Endpoint che NON devono comparire nel pacchetto di produzione.
const VIETATI = {
  'script.google.com': 'telemetria: in produzione deve restare spenta',
  'script.googleusercontent.com': 'idem, e Apps Script rimanda qui',
};

let falliti = 0;

function fileDi(dir, filtro) {
  const out = [];
  for (const v of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, v.name);
    if (v.isDirectory()) out.push(...fileDi(p, filtro));
    else if (filtro.test(v.name)) out.push(p);
  }
  return out;
}

// Toglie i commenti: gli URL citati in una spiegazione non sono chiamate.
// Grezzo ma sufficiente — un falso positivo si dichiara, un falso negativo
// verrebbe comunque preso dal controllo sul pacchetto.
const senzaCommenti = (s) => s
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '')
  .replace(/<!--[\s\S]*?-->/g, '');

const hostDi = (testo) => [...new Set(
  (testo.match(/https?:\/\/[a-zA-Z0-9.-]+/g) || [])
    .map(u => { try { return new URL(u).hostname; } catch { return null; } })
    .filter(h => h && !/^(localhost|127\.0\.0\.1)$/.test(h)),
)].sort();

// ── 1. I sorgenti ──────────────────────────────────────────────────────────
console.log('\nIndirizzi nel codice che scriviamo noi\n');

const sorgenti = [...fileDi('src', /\.(js|jsx|css)$/), 'index.html'];
const testoSorgenti = sorgenti.map(f => senzaCommenti(readFileSync(f, 'utf8'))).join('\n');

for (const host of hostDi(testoSorgenti)) {
  const perche = AMMESSI[host];
  if (perche) {
    console.log(`  ok  ${host.padEnd(42)} ${perche}`);
  } else {
    falliti++;
    console.log(`FAIL  ${host.padEnd(42)} NON DICHIARATO`);
    console.log(`      Se e una chiamata: dichiarala qui, e mettila nell informativa e nella CSP.`);
  }
}

// Un elenco che invecchia e resta pieno di voci morte smette di dire il vero.
const presenti = hostDi(testoSorgenti);
const mai = Object.keys(AMMESSI).filter(h => !presenti.includes(h));
if (mai.length) {
  console.log('\n  Dichiarati ma non usati nei sorgenti (normale per gli indirizzi che');
  console.log('  arrivano da variabili d ambiente):');
  for (const h of mai) console.log(`  --  ${h}`);
}

// ── 2. Il pacchetto ────────────────────────────────────────────────────────
console.log('\nEndpoint che NON devono finire in produzione\n');

if (!existsSync('dist')) {
  console.log('  --  cartella «dist» assente: lancia prima `npm run build`');
} else {
  const pacchetto = fileDi('dist', /\.(js|html|css|webmanifest|json)$/)
    .map(f => readFileSync(f, 'utf8')).join('\n');
  for (const [frammento, perche] of Object.entries(VIETATI)) {
    const c = pacchetto.includes(frammento);
    if (c) falliti++;
    console.log(`${c ? 'FAIL' : '  ok'}  ${frammento.padEnd(42)} ${perche}`);
  }
}

// ── 3. La lista che il browser fa rispettare ──────────────────────────────
// `connect-src` della CSP (public/_headers): gli unici indirizzi a cui la
// pagina può mandare dati. È la garanzia che l'informativa invita a verificare
// con uno strumento terzo, quindi si tiene ferma qui. Novembre 2026: la lettura
// con l'IA è sospesa e i suoi indirizzi sono usciti dalla lista. 29/11/2026:
// è uscito anche il contatore visite di Cloudflare (dati negli USA); al suo
// posto Matomo su statistiche.segnaturni.it, sul nostro hosting IONOS in UE. Prima qui si
// pretendeva il proxy AI nel pacchetto, e una build locale senza
// VITE_AI_PROXY_URL falliva senza niente di rotto.
console.log('\nDove il browser lascia andare i dati (connect-src)\n');
const CONNETTE = {
  "'self'": 'il sito stesso: aggiornamenti dell app',
  'https://statistiche.segnaturni.it': 'Matomo: conteggio delle visite, sul nostro hosting in UE, senza cookie',
};
const cspRiga = readFileSync('public/_headers', 'utf8').match(/Content-Security-Policy:\s*(.+)/)?.[1] ?? '';
const connect = (cspRiga.match(/connect-src([^;]*)/)?.[1] ?? '').trim().split(/\s+/).filter(Boolean);
for (const v of connect) {
  const ok = v in CONNETTE;
  if (!ok) falliti++;
  console.log(`${ok ? '  ok' : 'FAIL'}  ${v.padEnd(42)} ${CONNETTE[v] ?? 'NON DICHIARATO: va nell informativa prima che qui'}`);
}
for (const v of Object.keys(CONNETTE).filter((k) => !connect.includes(k))) {
  falliti++;
  console.log(`FAIL  ${v.padEnd(42)} dichiarato e non nella CSP: l elenco qui non dice il vero`);
}

// Ma «tutti e soli» vale per ogni via, non per la sola connect-src: un pixel in
// img-src o un form verso fuori porterebbero dati lo stesso. Ogni indirizzo
// esterno, in qualunque direttiva, è dichiarato qui; un jolly (`*`, `https:`)
// non lo è mai.
console.log('\nOgni altra via verso fuori, direttiva per direttiva\n');
const ESTERNI = {
};
for (const direttiva of cspRiga.split(';').map((d) => d.trim()).filter(Boolean)) {
  const [nome, ...fonti] = direttiva.split(/\s+/);
  if (nome === 'connect-src') continue;
  for (const f of fonti) {
    const esterna = /^(https?:|wss?:)?\/\//.test(f) || /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(f);
    const jolly = f === '*' || /^(https?|wss?|data|blob):$/.test(f) && !['img-src', 'worker-src'].includes(nome);
    if (!esterna && !jolly) continue;
    const ok = !jolly && `${nome} ${f}` in ESTERNI;
    if (!ok) falliti++;
    console.log(`${ok ? '  ok' : 'FAIL'}  ${`${nome} ${f}`.padEnd(42)} ${ok ? ESTERNI[`${nome} ${f}`] : 'una via verso fuori non dichiarata'}`);
  }
}

console.log();
if (falliti) {
  console.error(`${falliti} problema/i.\n`);
  process.exit(1);
}
console.log('Il codice parla solo con chi e stato dichiarato.\n');
