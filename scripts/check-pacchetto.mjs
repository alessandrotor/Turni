// «Un aggiornamento non riscarica i contratti», riscontrato sul pacchetto vero:
//
//   npm run build && node scripts/check-pacchetto.mjs
//
// PERCHÉ ESISTE
// Fino a novembre 2026 l'app era un file solo da ~1 MB, e metà erano i 1.163
// contratti di `src/data/ccnl.json`. Il nome di quel file cambia a ogni
// versione, quindi ogni aggiornamento faceva riscaricare al telefono tutto —
// contratti e React compresi — anche per una virgola cambiata in un testo.
// Ora `vite.config.js` li mette in due pezzi a parte (`contratti`, `react`),
// che cambiano nome solo quando cambia il loro contenuto.
//
// Il difetto che questo riscontro tiene lontano è silenzioso: un import
// spostato, e `ccnl.json` torna dentro il file dell'app senza che niente si
// rompa. Si vedrebbe solo nel traffico di chi aggiorna.

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
if (!existsSync(join(DIST, 'assets'))) {
  console.error('✗ manca dist/: questo riscontro guarda il pacchetto, lancia prima `npm run build`.');
  process.exit(1);
}

let falliti = 0;
let totale = 0;
const verifica = (titolo, ok, perche = '') => {
  totale++;
  if (!ok) { falliti++; console.error(`✗ ${titolo}${perche ? `\n  ${perche}` : ''}`); }
};

const js = readdirSync(join(DIST, 'assets')).filter((f) => f.endsWith('.js'));
const pezzo = (nome) => js.filter((f) => f.startsWith(`${nome}-`));
const kb = (f) => Math.round(statSync(join(DIST, 'assets', f)).size / 1024);

const contratti = pezzo('contratti');
const react = pezzo('react');
verifica('c\'è un pezzo solo coi contratti', contratti.length === 1, `trovati: ${contratti.join(', ') || 'nessuno'}`);
verifica('c\'è un pezzo solo con React', react.length === 1, `trovati: ${react.join(', ') || 'nessuno'}`);

// Un contratto qualunque, cercato per nome: deve stare nel pezzo dei contratti e in nessun altro.
const archivio = JSON.parse(readFileSync(join(DIST, '..', 'src', 'data', 'ccnl.json'), 'utf8'));
const campione = Object.values(archivio).map((c) => c?.nome).filter((n) => typeof n === "string" && n.length > 30)[600];
// Uno dal mezzo dell'elenco: i primi (Commercio, Turismo) li cita anche il codice dell'app.
verifica('il riscontro ha trovato un nome di contratto da cercare', !!campione);
if (campione) {
  const ago = JSON.stringify(campione).slice(1, -1);
  const dove = js.filter((f) => readFileSync(join(DIST, 'assets', f), 'utf8').includes(ago));
  verifica('i contratti stanno solo nel loro pezzo', dove.length === 1 && dove[0] === contratti[0],
    `«${campione.slice(0, 40)}…» trovato in: ${dove.join(', ') || 'nessun file'}`);
}

// Il file d'avvio dell'app: quello che index.html carica. Sotto i 500 KB (era ~1.000).
const html = readFileSync(join(DIST, 'index.html'), 'utf8');
const avvio = html.match(/<script[^>]+src="\/assets\/(index-[^"]+\.js)"/)?.[1];
verifica('index.html carica un file d\'avvio', !!avvio);
if (avvio) verifica(`il file d'avvio sta sotto i 500 KB (ora ${kb(avvio)} KB)`, kb(avvio) < 500,
  'qualcosa di grosso è rientrato nel file dell\'app: guarda manualChunks in vite.config.js');

console.log(`${totale - falliti}/${totale} riscontri sul pacchetto tornano.`);
process.exit(falliti ? 1 : 0);
