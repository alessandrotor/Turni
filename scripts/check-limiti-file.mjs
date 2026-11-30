// «Un file sbagliato non blocca il telefono», riscontrato invece che sperato:
//
//   node scripts/check-limiti-file.mjs
//
// PERCHÉ ESISTE
// L'app legge quattro tipi di file scelti dall'utente: il backup, il PDF della
// busta (due volte: verifica e permessi) e l'immagine del tabellone. Prima di
// novembre 2026 nessuno ne guardava la misura: un video scelto per sbaglio al
// posto del PDF veniva letto tutto in memoria, e su un telefono la pagina si
// bloccava senza un messaggio. Lo stesso per un PDF rotto il cui flusso
// compresso, decompresso, non finisce mai.
//
// Tre domande:
//  1. il tetto risponde come dice `utils/limiti-file.js`;
//  2. ogni lettore di file guarda la misura PRIMA di leggere — e un lettore
//     nuovo (un `type="file"` in un componente che qui non è elencato) fa
//     diventare rosso questo riscontro, invece di restare scoperto in silenzio;
//  3. `inflateBrowser` smette di leggere un flusso esagerato, e legge ancora
//     quelli normali.

import { readFileSync, readdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fileTroppoGrande, LIMITI } from '../src/utils/limiti-file.js';
import { inflateBrowser, MAX_FLUSSO_DECOMPRESSO } from '../src/utils/cedolino.js';

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..');
let falliti = 0;
let totale = 0;
const verifica = (titolo, ok, perche = '') => {
  totale++;
  if (!ok) { falliti++; console.error(`✗ ${titolo}${perche ? `\n  ${perche}` : ''}`); }
};

// ── 1. Il tetto ────────────────────────────────────────────────────────────
for (const [tipo, { byte, testo }] of Object.entries(LIMITI)) {
  verifica(`${tipo}: alla misura esatta passa`, fileTroppoGrande({ size: byte }, tipo) === null);
  verifica(`${tipo}: un byte oltre si ferma, col suo messaggio`, fileTroppoGrande({ size: byte + 1 }, tipo) === testo);
}
verifica('un file senza misura non si ferma (non si inventa un limite)', fileTroppoGrande({}, 'backup') === null);
verifica('nessun file, nessun messaggio', fileTroppoGrande(null, 'backup') === null);
let lancia = false;
try { fileTroppoGrande({ size: 1 }, 'video'); } catch { lancia = true; }
verifica('un tipo sconosciuto è un errore di chi scrive il codice, non un «passa»', lancia);
verifica('il backup sta sopra il localStorage più largo (10 MB)', LIMITI.backup.byte >= 10 * 1024 * 1024);

// ── 2. Ogni lettore guarda la misura prima di leggere ─────────────────────
// [file, tipo, cosa legge il file]: il controllo deve venire PRIMA della lettura.
const LETTORI = [
  ['src/services/backup.js', 'backup', 'file.text()'],
  ['src/components/VerificaBusta.jsx', 'cedolino', 'file.arrayBuffer()'],
  ['src/components/PermessiRol.jsx', 'cedolino', 'f.arrayBuffer()'],
  ['src/components/ImportTesto.jsx', 'immagine', 'apriTabellone(file'],
];
for (const [file, tipo, lettura] of LETTORI) {
  const s = readFileSync(join(RADICE, file), 'utf8');
  const controllo = s.indexOf(`fileTroppoGrande(`);
  const tipoGiusto = new RegExp(`fileTroppoGrande\\([^)]*'${tipo}'\\)`).test(s);
  const letto = s.indexOf(lettura);
  verifica(`${file}: legge «${lettura}»`, letto >= 0, 'il riscontro cerca il punto sbagliato: aggiornalo');
  verifica(`${file}: controlla la misura (${tipo}) prima di leggere`, tipoGiusto && controllo >= 0 && controllo < letto);
}

// L'import con l'IA (CalendarView) è sospeso e ridimensiona l'immagine su canvas
// prima di spedirla: resta fuori finché resta spento.
const SOSPESI = ['src/components/CalendarView.jsx'];
// Chi ha l'input ma passa il file a uno dei lettori qui sopra, senza leggerlo da sé.
const DELEGANO = [['src/components/SezioneBackup.jsx', 'leggiBackup(file)']];
for (const [file, chiamata] of DELEGANO) {
  const s = readFileSync(join(RADICE, file), 'utf8');
  verifica(`${file}: passa il file a ${chiamata}`, s.includes(chiamata));
  verifica(`${file}: non legge il file da sé`, !/file\.(text|arrayBuffer)\(\)/.test(s));
}
const coperti = new Set([...LETTORI.map(([f]) => f), ...SOSPESI, ...DELEGANO.map(([f]) => f)]);
const conInput = [];
const cerca = (dir) => {
  for (const voce of readdirSync(join(RADICE, dir), { withFileTypes: true })) {
    const rel = `${dir}/${voce.name}`;
    if (voce.isDirectory()) cerca(rel);
    else if (/\.jsx?$/.test(voce.name) && /type="file"/.test(readFileSync(join(RADICE, rel), 'utf8'))) conInput.push(rel);
  }
};
cerca('src');
for (const f of conInput) {
  verifica(`${f}: ha un type="file" ed è elencato qui`, coperti.has(f),
    'un lettore di file nuovo: aggiungi il controllo con fileTroppoGrande() e la riga in LETTORI');
}
const PermessiRol = readFileSync(join(RADICE, 'src/components/PermessiRol.jsx'), 'utf8');
verifica('PermessiRol mostra il messaggio del tetto', /if \(grande\) \{ setErrore\(grande\)/.test(PermessiRol));

// ── 3. Il flusso che non finisce ──────────────────────────────────────────
const normale = deflateSync(Buffer.from('BT /F1 12 Tf (Retribuzione) Tj ET\n'.repeat(50)));
const letto = await inflateBrowser(new Uint8Array(Buffer.concat([normale, Buffer.from('\r\n')])));
verifica('un flusso normale si legge ancora (con l\'a capo dopo il deflate)', Buffer.from(letto).toString('latin1').startsWith('BT /F1'));

// 60 MB di zeri si comprimono in ~60 KB: è la forma di un flusso «che non finisce».
const enorme = deflateSync(Buffer.alloc(MAX_FLUSSO_DECOMPRESSO + 10 * 1024 * 1024));
let fermato = false;
try { await inflateBrowser(new Uint8Array(enorme)); } catch (e) { fermato = e instanceof RangeError; }
verifica(`un flusso oltre ${MAX_FLUSSO_DECOMPRESSO / 1024 / 1024} MB si ferma, non si tiene a metà`, fermato,
  'il catch di inflateBrowser tiene il testo parziale: il tetto deve vincere su quella tolleranza');

console.log(`${totale - falliti}/${totale} riscontri sui limiti dei file tornano.`);
process.exit(falliti ? 1 : 0);
