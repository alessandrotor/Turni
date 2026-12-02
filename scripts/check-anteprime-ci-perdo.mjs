// Le anteprime che ruotano di «Ci perdo?» (scripts/anteprime-ci-perdo.mjs).
// Tre cose che nessuno guarderebbe a mano: che il pulsante di condivisione
// scelga solo fra indirizzi che la build crea davvero, che ogni copia abbia la
// sua immagine (e la pagina vera la sua), e che le copie restino fuori dai
// motori anche dopo apri-ai-motori.mjs, che toglie il noindex alle pagine.

import { readFileSync, existsSync } from 'node:fs';
import { VARIANTI, PERCORSI, variante } from './anteprime-ci-perdo.mjs';
import { apri } from './apri-ai-motori.mjs';

let falliti = 0;
const verifica = (cosa, ok) => { console.log(`${ok ? '✓' : '✗'} ${cosa}`); if (!ok) falliti++; };

const pagina = readFileSync('src/ci-perdo/pagina.js', 'utf8');
const scelti = JSON.parse((pagina.match(/const ANTEPRIME = (\[[^\]]*\])/) || [])[1]?.replace(/'/g, '"') || '[]');
verifica('il pulsante sceglie fra gli stessi indirizzi che la build crea', JSON.stringify(scelti) === JSON.stringify(PERCORSI));

const larghezzaAltezza = (f) => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
for (const img of ['og-ci-perdo.png', ...Object.values(VARIANTI)]) {
  const f = `public/${img}`;
  verifica(`${img} esiste ed è 1200×630`, existsSync(f) && larghezzaAltezza(f).join('×') === '1200×630');
}

const html = '<title>x</title>\n<meta name="robots" content="noindex">\n<meta property="og:image" content="https://segnaturni.it/og-ci-perdo.png">';
const b = variante(html, 'og-ci-perdo-b.png');
verifica('la copia ha la sua immagine', b.includes('content="https://segnaturni.it/og-ci-perdo-b.png"'));
verifica('la copia punta alla pagina vera col canonical', b.includes('<link rel="canonical" href="https://segnaturni.it/ci-perdo/">'));
verifica('apri-ai-motori lascia la copia chiusa (e fuori dalla sitemap)', apri(b, 'https://segnaturni.it/ci-perdo/b/') === null);
verifica('la pagina vera invece si apre', apri(html, 'https://segnaturni.it/ci-perdo/') !== null);

if (existsSync('dist/ci-perdo/index.html')) {
  for (const l of Object.keys(VARIANTI)) verifica(`la build ha scritto /ci-perdo/${l}/`, existsSync(`dist/ci-perdo/${l}/index.html`));
}
console.log(falliti ? `\n✗ ${falliti} casi non tornano.` : '\n✓ tutti i casi tornano.');
process.exit(falliti ? 1 : 0);
