// Le anteprime di «Ci perdo?» che RUOTANO (2/12/2026). Nei gruppi WhatsApp si
// legge l'anteprima del link, non la pagina, e WhatsApp la prende dall'og:image
// dell'indirizzo: per farla cambiare serve un indirizzo per anteprima. Quindi
// dopo la build ogni variante è una copia di dist/ci-perdo/index.html in
// dist/ci-perdo/<lettera>/, con la sua immagine e il canonical sulla pagina
// vera; il pulsante «Mandalo al gruppo dei turni» ne sceglie una a caso.
// Matomo conta le visite per indirizzo: dice anche quale anteprima fa aprire
// di più. Le copie restano chiuse ai motori: il loro robots è «noindex, follow»,
// che apri-ai-motori.mjs non riconosce e quindi lascia com'è (e fuori dalla sitemap).
//
//   node scripts/anteprime-ci-perdo.mjs dist
// → check-anteprime-ci-perdo.mjs

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Lettera → immagine in public/. La pagina vera (/ci-perdo/) usa og-ci-perdo.png. */
export const VARIANTI = { b: 'og-ci-perdo-b.png' };

/** Gli indirizzi fra cui sceglie il pulsante di condivisione. */
export const PERCORSI = ['/ci-perdo/', ...Object.keys(VARIANTI).map((l) => `/ci-perdo/${l}/`)];

/** La copia di una variante: altra immagine, canonical sulla pagina vera. */
export function variante(html, immagine) {
  let fuori = html.replace('<meta name="robots" content="noindex">', '<meta name="robots" content="noindex, follow">')
    .replace(/(<meta property="og:image" content="[^"]*\/)og-ci-perdo\.png"/, `$1${immagine}"`);
  const base = (html.match(/<meta property="og:image" content="([^"]*)\/og-ci-perdo\.png"/) || [])[1] || '';
  if (!/rel="canonical"/.test(fuori)) {
    fuori = fuori.replace('</title>', `</title>\n<link rel="canonical" href="${base}/ci-perdo/">`);
  }
  return fuori;
}

export function scriviVarianti(cartella) {
  const html = readFileSync(join(cartella, 'ci-perdo', 'index.html'), 'utf8');
  for (const [lettera, immagine] of Object.entries(VARIANTI)) {
    if (!existsSync(join(cartella, immagine)) && !existsSync(join('public', immagine))) throw new Error(`manca ${immagine}`);
    mkdirSync(join(cartella, 'ci-perdo', lettera), { recursive: true });
    writeFileSync(join(cartella, 'ci-perdo', lettera, 'index.html'), variante(html, immagine));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) scriviVarianti(process.argv[2] || 'dist');
