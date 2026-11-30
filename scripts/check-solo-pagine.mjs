// Riscontro di solo-pagine.mjs: senza l'app, l'indirizzo principale porta alla
// vetrina, nessun pulsante «Apri l'app» riporta alla pagina in cui sei, e la
// sitemap non elenca `/`. Lavora su una copia finta di dist.

import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { soloPagine, senzaApp } from './solo-pagine.mjs';

let falliti = 0;
const verifica = (nome, ok) => { console.log(`${ok ? '✓' : '✗'} ${nome}`); if (!ok) falliti++; };

const d = mkdtempSync(join(tmpdir(), 'solo-'));
const scrivi = (rel, testo) => { mkdirSync(join(d, rel, '..'), { recursive: true }); writeFileSync(join(d, rel), testo); };
const guida = '<!doctype html><head><title>G</title></head><body><a class="app" href="/">Apri l\'app →</a><a class="btn" href="/">Apri l\'app, è gratis</a><a class="btn" href="/ci-perdo/">Conto</a></body>';
scrivi('index.html', '<!doctype html><title>App</title><script src="/assets/app.js"></script>');
scrivi('guide/x/index.html', guida);
scrivi('privacy/index.html', '<!doctype html><head></head><body><a class="torna" href="/">← Torna a Segnaturni</a></body>');
scrivi('sitemap.xml', '<urlset>\n  <url><loc>https://segnaturni.it/</loc></url>\n  <url><loc>https://segnaturni.it/guide/x/</loc></url>\n</urlset>\n');

console.log('\nSolo le pagine, senza l\'app\n');
soloPagine(d);
const leggi = (rel) => readFileSync(join(d, rel), 'utf8');

verifica('l\'indirizzo principale porta alla vetrina', /http-equiv="refresh" content="0;url=\/benvenuto\/"/.test(leggi('index.html')));
verifica('il rimando non si fa indicizzare', leggi('index.html').includes('noindex'));
verifica('nella guida nessun link porta più all\'app', !leggi('guide/x/index.html').includes('href="/"'));
verifica('i pulsanti «Apri l\'app» sono nascosti', leggi('guide/x/index.html').includes('a[data-app].btn,a[data-app].app,#installa,[data-solo-app]{display:none'));
verifica('gli altri pulsanti restano', leggi('guide/x/index.html').includes('href="/ci-perdo/"'));
verifica('«Torna a Segnaturni» va alla vetrina', leggi('privacy/index.html').includes('class="torna" href="/benvenuto/"'));
verifica('la sitemap non elenca `/`', !leggi('sitemap.xml').includes('<loc>https://segnaturni.it/</loc>') && leggi('sitemap.xml').includes('/guide/x/'));
verifica('«Fai la stima» porta alla pagina di «Ci perdo?»', senzaApp('<head></head><a href="/?ciperdo">x</a>').includes('href="/ci-perdo/"'));
verifica('la sezione per installare l\'app è nascosta', leggi('guide/x/index.html').includes('#installa,[data-solo-app]{display:none'));
verifica('nelle guide e in «Ci perdo?» nessun link all\'app, nemmeno nascosto', ['public/guide/superare-15000', 'public/guide/dicembre-stipendio-basso', 'public/guide/due-datori', 'public/guide/trattamento-integrativo-non-dovuto', 'public/guide/leggere-la-cu', 'public/guide/conguaglio-dicembre', 'public/guide/maggiorazioni-turismo', 'public/guide', 'ci-perdo'].every((g) => !readFileSync(`${g}/index.html`, 'utf8').includes('href="/"')) && !readFileSync('src/ci-perdo/pagina.js', 'utf8').includes("href = '/'"));
for (const rel of ['public/benvenuto', 'ci-perdo', 'public/guide', 'public/guide/superare-15000', 'public/guide/dicembre-stipendio-basso', 'public/guide/due-datori', 'public/guide/trattamento-integrativo-non-dovuto', 'public/guide/leggere-la-cu', 'public/guide/conguaglio-dicembre', 'public/guide/maggiorazioni-turismo']) {
  verifica(`${rel}: c'è «Mi interessa», e i motori non lo seguono`, readFileSync(`${rel}/index.html`, 'utf8').includes('href="/benvenuto/grazie/" rel="nofollow"'));
}
verifica('«grazie» non porta all\'app', !readFileSync('public/benvenuto/grazie/index.html', 'utf8').includes('href="/"'));
verifica('una pagina senza link all\'app resta com\'è', senzaApp('<p>niente</p>') === null);

// Le pagine vere del repository: da novembre 2026 nessuna porta all'app,
// nemmeno la vetrina; lo script resta come rete se un link torna.
verifica('la vetrina non porta all\'app', !readFileSync('public/benvenuto/index.html', 'utf8').includes('href="/"'));
verifica('la sezione per installarla è sospesa', readFileSync('public/benvenuto/index.html', 'utf8').includes('id="installa" hidden'));

rmSync(d, { recursive: true, force: true });
console.log(falliti ? `\n${falliti} casi non tornano.` : '\n✓ tutti i casi tornano.');
process.exit(falliti ? 1 : 0);
