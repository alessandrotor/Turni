// Pubblica SOLO le pagine (vetrina, guide, «Ci perdo?», informativa e termini)
// senza l'app: la prima uscita su segnaturni.it a fine novembre 2026, per
// cominciare a farsi trovare da Google mentre l'app si prova su Beta.
//
//   node scripts/solo-pagine.mjs <cartella>
//
// Lavora sulla build già fatta (dopo apri-ai-motori.mjs), e la cambia così:
// - `index.html` diventa un rimando alla vetrina, con `noindex`: senza l'app,
//   l'indirizzo principale porta a /benvenuto/;
// - nelle pagine, i link all'app (`href="/"`) portano alla vetrina, e i pulsanti
//   «Apri l'app» si nascondono: un pulsante che riporta alla pagina in cui sei
//   è peggio di nessun pulsante. «← Torna a Segnaturni» resta e va alla vetrina;
// - la sezione «Mettila sul telefono» della vetrina si nasconde, e «Fai la
//   stima» (`/?ciperdo`, dentro l'app) porta alla pagina `/ci-perdo/`;
// - la sitemap perde `/`, che non è più una pagina.
// Quando l'app è pronta si ripubblica senza questa opzione e torna tutto com'era.
// Lo lancia pubblica-produzione.yml con l'opzione «solo pagine».
// → check-solo-pagine.mjs

import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RIMANDO = `<!doctype html>
<html lang="it"><head><meta charset="utf-8">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0;url=/benvenuto/">
<title>Segnaturni</title>
<link rel="canonical" href="/benvenuto/">
</head><body><p><a href="/benvenuto/">Segnaturni</a></p></body></html>
`;

// Anche la sezione della vetrina che spiega come installare l'app, e ogni
// blocco che parla solo dell'app (`data-solo-app`, es. in fondo a «Ci perdo?»).
const NASCONDI = '<style>a[data-app].btn,a[data-app].app,#installa,[data-solo-app]{display:none!important}</style>';

/** Una pagina senza i link all'app. Null se non ne ha. */
export function senzaApp(html) {
  if (!html.includes('href="/"') && !html.includes('href="/?ciperdo"')) return null;
  // «Ci perdo?» dentro l'app ha la sua pagina: senza l'app si va lì.
  let fuori = html.split('href="/?ciperdo"').join('href="/ci-perdo/"');
  fuori = fuori.split('href="/"').join('href="/benvenuto/" data-app');
  fuori = fuori.replace('</head>', NASCONDI + '</head>');
  return fuori;
}

export function senzaRadice(mappa) {
  return mappa.split('\n').filter((r) => !/<loc>https?:\/\/[^/<]+\/<\/loc>/.test(r)).join('\n');
}

function pagine(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === 'assets' || f === 'ocr' ? [] : pagine(p);
    return f.endsWith('.html') ? [p] : [];
  });
}

export function soloPagine(cartella) {
  const cambiate = [];
  for (const file of pagine(cartella)) {
    if (file === join(cartella, 'index.html')) continue;
    const nuovo = senzaApp(readFileSync(file, 'utf8'));
    if (nuovo === null) continue;
    writeFileSync(file, nuovo);
    cambiate.push(file);
  }
  writeFileSync(join(cartella, 'index.html'), RIMANDO);
  const mappa = join(cartella, 'sitemap.xml');
  if (existsSync(mappa)) writeFileSync(mappa, senzaRadice(readFileSync(mappa, 'utf8')));
  return cambiate;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cartella = 'dist'] = process.argv.slice(2);
  if (!existsSync(cartella)) { console.error('Uso: node scripts/solo-pagine.mjs <cartella>'); process.exit(1); }
  const c = soloPagine(cartella);
  console.log(`Solo pagine: l'indirizzo principale porta alla vetrina, link all'app tolti da ${c.length} pagine.`);
}
