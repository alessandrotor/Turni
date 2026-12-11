// Mette «Modifica pagine» (tools/modifica-pagine/) nel sito di PROVA:
//
//   node scripts/aggiungi-modifica.mjs dist            # Cloudflare Pages (_headers)
//   node scripts/aggiungi-modifica.mjs dist --apache   # IONOS (.htaccess)
//
// L'editor non sta in public/, quindi `npm run build` non lo mette MAI nel
// sito: ce lo aggiunge questo script, che si lancia solo nei flussi della
// prova (deploy-test.yml e la parte «push» di pubblica-produzione.yml). Così
// la produzione e la Beta non lo contengono qualunque versione del flusso le
// pubblichi. → check-modifica-pagine.mjs
//
// L'editor ha bisogno di parlare con GitHub (api.github.com), che la CSP del
// sito non ammette: la pagina dell'editor ha la sua, e solo lei. La garanzia
// dell'informativa riguarda le pagine che leggono i visitatori, e quelle non
// cambiano.
import { cpSync, existsSync, appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const CSP_EDITOR = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://api.github.com; frame-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'";

const lanciato = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
const [dist, opzione] = lanciato ? process.argv.slice(2) : [];
if (dist) {
  const dove = join(dist, 'modifica');
  cpSync('tools/modifica-pagine', dove, { recursive: true });
  const headers = join(dist, '_headers');
  if (existsSync(headers))
    appendFileSync(headers, `\n/modifica/*\n  ! Content-Security-Policy\n  Content-Security-Policy: ${CSP_EDITOR}\n  X-Robots-Tag: noindex, nofollow\n`);
  if (opzione === '--apache')
    writeFileSync(join(dove, '.htaccess'), `<IfModule mod_headers.c>\n  Header always set Content-Security-Policy "${CSP_EDITOR}"\n  Header always set X-Robots-Tag "noindex, nofollow"\n</IfModule>\n`);
  console.log(`Modifica pagine aggiunta in ${dove}`);
}
