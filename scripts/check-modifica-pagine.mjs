// Riscontro di «Modifica pagine» (tools/modifica-pagine/), l'editor con cui
// chi mantiene il progetto riscrive le pagine pubbliche dal sito di prova.
//
// Due domande.
//
// 1. Il salvataggio cambia SOLO quello che è stato toccato? Le pagine sono
//    scritte a mano, con dentro i dati per Google, i marcatori di «solo
//    pagine» e le note per chi sviluppa: un editor che le riscrive a modo suo
//    li perderebbe senza che a schermo si veda niente. Qui si verifica, su
//    ogni pagina vera, che non toccare niente lasci il file identico al byte e
//    che toccare un blocco cambi solo quel blocco.
//
// 2. L'editor resta fuori dal sito pubblico? Parla con GitHub, che la CSP
//    delle pagine non ammette e l'informativa non dichiara. Non sta in
//    public/, la build non lo prende, e lo aggiunge aggiungi-modifica.mjs solo
//    nei flussi della prova. Basta una riga in un flusso sbagliato perché
//    finisca su segnaturni.it: questo riscontro la cerca.

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { analizza, copiaSegnata, sostituisci, riordina, leggiMeta, pezziMeta, cifreNuove } from '../tools/modifica-pagine/sorgente.js';
import { CSP_EDITOR } from './aggiungi-modifica.mjs';

let falliti = 0;
const verifica = (nome, ok) => { console.log(`${ok ? '✓' : '✗'} ${nome}`); if (!ok) falliti++; };
const leggi = (f) => readFileSync(f, 'utf8');
function tutti(dir, filtro, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) tutti(p, filtro, out); else if (filtro(p)) out.push(p);
  }
  return out;
}

console.log('\nModifica pagine: si cambia solo ciò che si tocca\n');

const pagine = [...tutti('public', (p) => p.endsWith('index.html')), 'ci-perdo/index.html'];
for (const f of pagine) {
  const html = leggi(f);
  const a = analizza(html);
  const nessuna = sostituisci(html, []);
  let ok = nessuna === html && a.blocchi.length > 0;
  // Ogni blocco riscritto con sé stesso lascia il file com'era…
  ok &&= sostituisci(html, a.blocchi.map((b) => ({ ...b, testo: html.slice(b.inizio, b.fine) }))) === html;
  // …e uno cambiato cambia solo lui.
  const b = a.blocchi[0];
  const cambiato = sostituisci(html, [{ ...b, testo: 'NUOVO' }]);
  ok &&= cambiato === html.slice(0, b.inizio) + 'NUOVO' + html.slice(b.fine);
  // Un blocco non ne contiene un altro: sennò due modifiche si pesterebbero.
  ok &&= a.blocchi.every((x, k) => k === 0 || x.inizio >= a.blocchi[k - 1].fine);
  // La copia segnata ha un segno per blocco, e senza script.
  const segnata = copiaSegnata(html, a, '/x/');
  ok &&= (segnata.match(/ data-mp="\d+"/g) || []).length === a.blocchi.length && !/<script\b/i.test(segnata);
  // Spostare: rimettere tutto com'era lascia il file identico; scambiare due
  // blocchi li scambia col loro testo esatto e non tocca il resto; e uno
  // spostamento dopo un paragrafo riscritto trova ancora i suoi pezzi.
  const perChiave = new Map(a.elementi.map((e) => [e.chiave, e]));
  ok &&= a.riordinabili.length > 0 && riordina(html, Object.fromEntries(a.riordinabili.map((c) =>
    [c, perChiave.get(c).figli.map((x) => a.elementi[x].chiave)]))) === html;
  const padre = perChiave.get(a.riordinabili[a.riordinabili.length - 1]);
  const [x, y] = padre.figli.slice(0, 2).map((i) => a.elementi[i]);
  const ordine = padre.figli.map((i) => a.elementi[i].chiave); [ordine[0], ordine[1]] = [ordine[1], ordine[0]];
  const scambiato = riordina(html, { [padre.chiave]: ordine });
  ok &&= scambiato === html.slice(0, x.apre) + html.slice(y.apre, y.chiude) + html.slice(x.chiude, y.apre)
    + html.slice(x.apre, x.chiude) + html.slice(y.chiude);
  const riscritto = sostituisci(html, [{ ...b, testo: 'NUOVO <b>grassetto</b>' }]);
  ok &&= riordina(riscritto, { [padre.chiave]: ordine }).includes('NUOVO <b>grassetto</b>')
    && riordina(riscritto, { [padre.chiave]: ordine }).length === riscritto.length;
  verifica(`${f}: ${a.blocchi.length} blocchi, ${a.immagini.length} immagini, ${a.riordinabili.length} gruppi da riordinare`, ok);
}

const prova = '<html><head><title>A &amp; B — S</title><meta name="description" content="Vecchia &quot;d&quot;">'
  + '<meta property="og:title" content="A &amp; B — S"><meta property="og:description" content="Altra">'
  + '<script type="application/ld+json">{"headline":"A & B — S"}</script></head><body>'
  + '<div class="w"><svg><path d="M0"/></svg><a href="/">x</a></div>'
  + '<ul><li><p>Uno</p></li><li>Due <b>tre</b></li></ul>'
  + '<p>Senza chiusura<div>dentro</div>'
  + '<p data-solo-app>Resta <span style="color:red">rosso</span></p>'
  + '<img src="foto.jpg" alt=""><img srcset="a.jpg 1x" src="b.jpg"></body></html>';
const a = analizza(prova);
const testi = a.blocchi.map((b) => prova.slice(b.inizio, b.fine));
verifica('un blocco con un disegno o un pulsante dentro non si tocca', !testi.some((t) => t.includes('<svg')));
verifica('in un elenco con paragrafi si tocca il paragrafo, non la voce', testi.includes('Uno') && testi.includes('Due <b>tre</b>'));
verifica('un paragrafo che si chiude da solo non si tocca (non si sa dove finisce)', !testi.some((t) => t.startsWith('Senza')));
verifica('il marcatore di «solo pagine» resta fuori dal pezzo che si riscrive', testi.includes('Resta <span style="color:red">rosso</span>'));
const ul = a.elementi.find((e) => e.nome === 'ul');
verifica('si riordinano le voci di un elenco', a.riordinabili.includes(ul.chiave));
verifica('non si riordina dove fra i blocchi c\'è testo o uno si chiude da solo',
  !a.riordinabili.includes(a.elementi.find((e) => e.nome === 'body').chiave));
let rifiutato = false;
try { riordina(prova, { [a.elementi.find((e) => e.nome === 'body').chiave]: [] }); } catch { rifiutato = true; }
verifica('uno spostamento dove non si può viene rifiutato, non tentato', rifiutato);
verifica('si cambia una foto, non una con più versioni (srcset)', a.immagini.length === 1 && prova.slice(a.immagini[0].inizio, a.immagini[0].fine) === 'foto.jpg');

const m = leggiMeta(prova);
verifica('titolo e descrizione si leggono decodificati', m.titolo.valore === 'A & B — S' && m.descrizione.valore === 'Vecchia "d"');
const nuovo = sostituisci(prova, pezziMeta(m, { titolo: 'C & "D"', descrizione: 'Nuova' }));
verifica('il titolo nuovo va nel <title>, codificato', nuovo.includes('<title>C &amp; "D"</title>'));
verifica('l\'anteprima social segue il titolo solo perché diceva lo stesso', nuovo.includes('og:title" content="C &amp; &quot;D&quot;"'));
verifica('i dati strutturati seguono, in JSON valido', nuovo.includes('"headline":"C & \\"D\\""'));
verifica('una descrizione social diversa resta com\'era', nuovo.includes('og:description" content="Altra"') && nuovo.includes('description" content="Nuova"'));
verifica('una cifra in euro nuova si segnala, una che c\'era già no',
  cifreNuove('fino a 15.000 €', 'fino a 15.000 € e 80 € al giorno').join() === '80 €');

console.log('\nModifica pagine: resta fuori dal sito pubblico\n');

const sorgenti = [...tutti('public', (p) => /\.(html|js|css|json|xml|txt)$/.test(p) || p.endsWith('_headers')),
  ...tutti('src', () => true), 'index.html', 'ci-perdo/index.html', 'vite.config.js'];
const citano = sorgenti.filter((f) => /modifica-pagine|aggiungi-modifica|api\.github\.com/.test(leggi(f)));
verifica('nessun file del sito cita l\'editor o GitHub', citano.length === 0);
if (citano.length) console.log('   ', citano.join(', '));

const flussi = tutti('.github/workflows', (p) => p.endsWith('.yml'));
const usi = flussi.flatMap((f) => leggi(f).split('\n').filter((r) => /aggiungi-modifica\.mjs/.test(r) && !/^\s*#/.test(r)).map((r) => ({ f, r })));
const usiGiusti = usi.filter(({ f, r }) =>
  (f.endsWith('deploy-test.yml') && /^on:\s*\n\s*push:\s*\n\s*branches:\s*\[experimental\]\s*\n\s*\n?permissions/m.test(leggi(f)))
  || (f.endsWith('pubblica-produzione.yml') && r.includes('[ "$PROVA" = true ]')));
verifica('l\'editor lo aggiungono solo i flussi della prova', usi.length > 0 && usi.length === usiGiusti.length);

const editor = leggi('tools/modifica-pagine/editor.js');
const indirizzi = [...new Set(editor.match(/https:\/\/[a-z0-9.-]+/gi) || [])];
verifica('l\'editor manda dati solo a GitHub', indirizzi.every((u) => ['https://api.github.com', 'https://github.com'].includes(u))
  && /connect-src 'self' https:\/\/api\.github\.com;/.test(CSP_EDITOR));
const percorsi = [...editor.matchAll(/percorso: '([^']+)'/g)].map((x) => x[1]);
verifica('le pagine aperte alla modifica esistono e sono pagine pubbliche', percorsi.length > 0
  && percorsi.every((p) => (p.startsWith('public/') || p === 'ci-perdo/index.html') && existsSync(p)));
if (existsSync('dist')) verifica('la build da sola non contiene l\'editor', !existsSync('dist/modifica'));

console.log(falliti ? `\n${falliti} casi non tornano.` : '\n✓ tutti i casi tornano.');
process.exit(falliti ? 1 : 0);
