// Modifica pagine: si scrive sulla pagina vera e si salva nel progetto su
// GitHub, sul ramo experimental. Da lì il sito di prova si aggiorna da solo.
// La parte che tocca il file è in sorgente.js: qui c'è solo l'interfaccia.

import { analizza, copiaSegnata, sostituisci, riordina, leggiMeta, pezziMeta, cifreNuove, shaGit } from './sorgente.js';
import { preparaSpostamenti, ordiniCambiati } from './sposta.js';

const REPO = 'alessandrotor/Turni';
const RAMO = 'experimental';
const API = `https://api.github.com/repos/${REPO}`;
// Le pagine aperte alla modifica: tutte quelle pubbliche (dicembre 2026).
const PAGINE = [
  { percorso: 'public/benvenuto/index.html', indirizzo: '/benvenuto/', nome: 'Vetrina' },
  { percorso: 'public/benvenuto/grazie/index.html', indirizzo: '/benvenuto/grazie/', nome: 'Vetrina: grazie' },
  { percorso: 'ci-perdo/index.html', indirizzo: '/ci-perdo/', nome: 'Ci perdo?' },
  { percorso: 'public/guide/index.html', indirizzo: '/guide/', nome: 'Guide: indice' },
  { percorso: 'public/guide/conguaglio-dicembre/index.html', indirizzo: '/guide/conguaglio-dicembre/', nome: 'Guida: conguaglio di dicembre' },
  { percorso: 'public/guide/dicembre-stipendio-basso/index.html', indirizzo: '/guide/dicembre-stipendio-basso/', nome: 'Guida: stipendio basso a dicembre' },
  { percorso: 'public/guide/due-datori/index.html', indirizzo: '/guide/due-datori/', nome: 'Guida: due datori' },
  { percorso: 'public/guide/leggere-la-cu/index.html', indirizzo: '/guide/leggere-la-cu/', nome: 'Guida: leggere la CU' },
  { percorso: 'public/guide/maggiorazioni-turismo/index.html', indirizzo: '/guide/maggiorazioni-turismo/', nome: 'Guida: maggiorazioni Turismo' },
  { percorso: 'public/guide/superare-15000/index.html', indirizzo: '/guide/superare-15000/', nome: 'Guida: superare i 15.000' },
  { percorso: 'public/guide/trattamento-integrativo-non-dovuto/index.html', indirizzo: '/guide/trattamento-integrativo-non-dovuto/', nome: 'Guida: tratt. integrativo non dovuto' },
  { percorso: 'public/privacy/index.html', indirizzo: '/privacy/', nome: 'Privacy' },
  { percorso: 'public/termini/index.html', indirizzo: '/termini/', nome: 'Termini' },
];
const CHIAVE = 'modifica_pagine_chiave';

const $ = (id) => document.getElementById(id);
let chiave = localStorage.getItem(CHIAVE) || '';
let pagina = null;   // { info, html, sha, analisi, meta, originali: Map<k, innerHTML> }
let ultimo = null;   // { html, sha } com'era il file prima dell'ultimo salvataggio
let immaginiNuove = new Map();   // k → { percorso, base64, src }
let modificato = false;

// ── GitHub ───────────────────────────────────────────────────────────────
async function gh(percorso, { metodo = 'GET', corpo } = {}) {
  const r = await fetch(API + percorso, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${chiave}`, Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28', ...(corpo ? { 'Content-Type': 'application/json' } : {}),
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) { const e = new Error(`GitHub ha risposto ${r.status}`); e.stato = r.status; throw e; }
  return r.json();
}
const daBase64 = (b64) => Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0));
const inBase64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };

async function leggiFile(percorso) {
  const f = await gh(`/contents/${percorso}?ref=${RAMO}`);
  return { html: new TextDecoder().decode(daBase64(f.content)), sha: f.sha };
}

/** Un solo salvataggio = una sola modifica nello storico, anche con le foto. */
async function scriviNelProgetto(percorso, shaAtteso, html, immagini, messaggio, tentativo = 0) {
  const testa = (await gh(`/git/ref/heads/${RAMO}`)).object.sha;
  const ora = await gh(`/contents/${percorso}?ref=${testa}`);
  if (ora.sha !== shaAtteso) { const e = new Error('cambiata'); e.cambiata = true; throw e; }
  const commit = await gh(`/git/commits/${testa}`);
  const albero = [{ path: percorso, mode: '100644', type: 'blob', content: html }];
  for (const m of immagini) {
    const blob = await gh('/git/blobs', { metodo: 'POST', corpo: { content: m.base64, encoding: 'base64' } });
    albero.push({ path: m.percorso, mode: '100644', type: 'blob', sha: blob.sha });
  }
  const tree = await gh('/git/trees', { metodo: 'POST', corpo: { base_tree: commit.tree.sha, tree: albero } });
  const nuovo = await gh('/git/commits', { metodo: 'POST', corpo: { message: messaggio, tree: tree.sha, parents: [testa] } });
  try {
    await gh(`/git/refs/heads/${RAMO}`, { metodo: 'PATCH', corpo: { sha: nuovo.sha, force: false } });
  } catch (e) {
    // Qualcun altro ha salvato in quel momento: si riparte da capo, una volta.
    if (e.stato === 422 && tentativo === 0) return scriviNelProgetto(percorso, shaAtteso, html, immagini, messaggio, 1);
    throw e;
  }
  return { commit: nuovo.sha, sha: await shaGit(new TextEncoder().encode(html)) };
}

// ── Messaggi ─────────────────────────────────────────────────────────────
function avviso(testo, tipo = '') {
  const a = $('avviso');
  a.hidden = !testo; a.className = `avviso ${tipo}`; a.innerHTML = testo || '';
}
const stato = (t) => { $('stato').textContent = t; };
function segnaModificato(si = true) {
  modificato = si;
  $('salva').disabled = !si;
  stato(si ? 'Modifiche non salvate' : '');
}
addEventListener('beforeunload', (e) => { if (modificato) e.preventDefault(); });

// ── Accesso ──────────────────────────────────────────────────────────────
function mostraAccesso(errore = '') {
  $('accesso').hidden = false; $('vista').hidden = true;
  $('erroreAccesso').textContent = errore;
}
$('formAccesso').addEventListener('submit', async (e) => {
  e.preventDefault();
  chiave = $('chiave').value.trim();
  try {
    await gh('');
    localStorage.setItem(CHIAVE, chiave);
    $('accesso').hidden = true;
    apri(PAGINE.find((p) => p.percorso === $('pagina').value));
  } catch {
    mostraAccesso('Questa chiave non apre il progetto Turni. Controlla di averla copiata tutta e di aver scelto il progetto Turni.');
  }
});

// ── La pagina ────────────────────────────────────────────────────────────
const doc = () => $('vista').contentDocument;
const normale = (s) => s.replace(/\s+/g, ' ').trim();
function testoDi(html) { const t = document.createElement('template'); t.innerHTML = html; return t.content.textContent; }

async function apri(info) {
  if (modificato && !confirm('Ci sono modifiche non salvate: le perdi. Continuare?')) { $('pagina').value = pagina.info.percorso; return; }
  avviso(''); stato('Apro la pagina…'); segnaModificato(false);
  $('annulla').hidden = true; ultimo = null; immaginiNuove = new Map();
  let file;
  try { file = await leggiFile(info.percorso); } catch (e) {
    if (e.stato === 401 || e.stato === 403) { localStorage.removeItem(CHIAVE); return mostraAccesso('La chiave è scaduta o non vale più: creane una nuova.'); }
    return avviso(`Non riesco a leggere la pagina (${e.message}).`, 'errore');
  }
  mostra(info, file.html, file.sha);
}

function mostra(info, html, sha, messaggio = null) {
  const analisi = analizza(html);
  pagina = { info, html, sha, analisi, meta: leggiMeta(html), originali: new Map(), inizio: new WeakSet(), foto: new Map() };
  const vista = $('vista');
  vista.hidden = false;
  vista.onload = () => prepara(messaggio);
  vista.srcdoc = copiaSegnata(html, analisi, info.indirizzo);
  $('titolo').value = pagina.meta.titolo?.valore ?? '';
  $('descrizione').value = pagina.meta.descrizione?.valore ?? '';
  contaCaratteri();
}

function prepara(messaggio) {
  const d = doc();
  const stile = d.createElement('style');
  stile.textContent = `[data-mp][contenteditable]{outline:1px dashed transparent;outline-offset:3px;border-radius:3px;cursor:text}
    [data-mp][contenteditable]:hover{outline-color:#9db4f0}
    [data-mp][contenteditable]:focus{outline:2px solid #2c5fe8;background:rgba(233,242,255,.6)}
    img[data-mp-img]{cursor:pointer}img[data-mp-img]:hover{outline:3px dashed #2c5fe8;outline-offset:2px}`;
  d.head.append(stile);
  let saltati = 0;
  d.querySelectorAll('[data-mp]').forEach((el) => {
    const b = pagina.analisi.blocchi[+el.dataset.mp];
    // Se a schermo il testo non è quello del file, il browser ha letto la
    // pagina in un altro modo: quel blocco non si tocca.
    if (normale(el.textContent) !== normale(testoDi(pagina.html.slice(b.inizio, b.fine)))) { saltati++; return; }
    pagina.originali.set(el.dataset.mp, el.innerHTML);
    el.querySelectorAll('*').forEach((n) => pagina.inizio.add(n));
    pagina.foto.set(el.dataset.mp, [...el.querySelectorAll('*')].map((n) => ({ n, attr: attributi(n), testo: n.textContent.trim() })));
    el.contentEditable = 'true';
    el.spellcheck = true;
    el.addEventListener('input', () => { segnaModificato(); controllaCifre(el); });
  });
  d.querySelectorAll('img[data-mp-img]').forEach((img) => {
    img.title = 'Tocca o trascina qui una foto per sostituirla';
    img.addEventListener('click', () => { scegliFoto.img = img; $('file').click(); });
    img.addEventListener('dragover', (e) => e.preventDefault());
    img.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) sostituisciFoto(img, e.dataTransfer.files[0]); });
  });
  // Un clic su un link non porta via dalla pagina che stai modificando.
  d.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); }, true);
  d.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target.closest?.('[contenteditable]')) return;
    e.preventDefault();   // un paragrafo nuovo non si crea qui: lo si chiede
    if (e.shiftKey) d.execCommand('insertLineBreak');
  });
  // Incollare da Word o da un sito porta dietro stile e caratteri strani.
  d.addEventListener('paste', (e) => {
    if (!e.target.closest?.('[contenteditable]')) return;
    e.preventDefault();
    d.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s*\n+\s*/g, ' '));
  });
  d.addEventListener('drop', (e) => { if (e.target.closest?.('[contenteditable]')) e.preventDefault(); });
  d.addEventListener('focusin', () => { $('strumenti').hidden = false; });
  pagina.ordini = preparaSpostamenti(d, pagina.analisi.riordinabili, $('sposta'), () => segnaModificato());
  stato('');
  const n = pagina.originali.size;
  if (messaggio) return avviso(...messaggio);
  avviso(n ? `Tocca un titolo o un paragrafo e scrivi. ${saltati ? `(${saltati} pezzi non si possono modificare da qui.)` : ''}`
    : 'In questa pagina non ho trovato testi da modificare.');
}

// ── Formattazione ────────────────────────────────────────────────────────
$('strumenti').addEventListener('mousedown', (e) => e.preventDefault());   // non perdere la selezione
$('strumenti').addEventListener('click', (e) => {
  const cmd = e.target.closest('button')?.dataset.cmd;
  if (!cmd || !pagina) return;
  const d = doc();
  if (cmd === 'link') {
    const url = prompt('Indirizzo del collegamento (vuoto per toglierlo):', 'https://');
    if (url === null) return;
    if (url.trim() && url.trim() !== 'https://') d.execCommand('createLink', false, url.trim());
    else d.execCommand('unlink');
  } else d.execCommand(cmd);
  segnaModificato();
});

function controllaCifre(el) {
  const prima = testoDi(pagina.originali.get(el.dataset.mp) ?? '');
  const nuove = cifreNuove(prima, el.textContent);
  if (nuove.length) avviso(`Hai scritto ${nuove.join(', ')}. Ricorda: nelle guide niente cifre che dipendono dal livello o dal contratto. Se è un esempio, scrivi «per esempio».`);
}

// ── Foto ─────────────────────────────────────────────────────────────────
function scegliFoto() {}
$('file').addEventListener('change', () => {
  const f = $('file').files[0];
  if (f && scegliFoto.img) sostituisciFoto(scegliFoto.img, f);
  $('file').value = '';
});

async function sostituisciFoto(img, file) {
  const k = img.dataset.mpImg;
  const m = pagina.analisi.immagini[k];
  const vecchioSrc = pagina.html.slice(m.inizio, m.fine);
  const url = new URL(vecchioSrc, location.origin + pagina.info.indirizzo);
  const png = /\.png$/i.test(url.pathname) && file.type === 'image/png';
  const tipo = png ? 'image/png' : 'image/jpeg';
  // Una foto dal telefono pesa 4 MB: la si riduce a 1600 punti sul lato lungo.
  const bmp = await createImageBitmap(file);
  const scala = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const tela = document.createElement('canvas');
  tela.width = Math.round(bmp.width * scala); tela.height = Math.round(bmp.height * scala);
  tela.getContext('2d').drawImage(bmp, 0, 0, tela.width, tela.height);
  const blob = await new Promise((ok) => tela.toBlob(ok, tipo, 0.85));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const quando = new Date().toISOString().slice(0, 16).replace(/\D/g, '');
  const nome = url.pathname.split('/').pop().replace(/\.[^.]+$/, '') + `-${quando}.${png ? 'png' : 'jpg'}`;
  const cartella = url.pathname.slice(0, url.pathname.lastIndexOf('/') + 1);
  const src = vecchioSrc.startsWith('/') || /^https?:/.test(vecchioSrc) ? cartella + nome : vecchioSrc.replace(/[^/]*$/, nome);
  immaginiNuove.set(k, { percorso: `public${cartella}${nome}`, base64: inBase64(bytes), src });
  img.src = URL.createObjectURL(blob);
  segnaModificato();
}

// ── Titolo per Google ────────────────────────────────────────────────────
function contaCaratteri() {
  $('nTitolo').textContent = `${$('titolo').value.length} caratteri`;
  $('nDescrizione').textContent = `${$('descrizione').value.length} caratteri`;
}
$('apriGoogle').addEventListener('click', () => { $('google').hidden = !$('google').hidden; });
for (const id of ['titolo', 'descrizione']) $(id).addEventListener('input', () => { contaCaratteri(); segnaModificato(); });

// ── Salvataggio ──────────────────────────────────────────────────────────
// Si ricostruisce il file partendo da com'era, cambiando solo i pezzi toccati.
const PERMESSI = new Set(['b', 'strong', 'i', 'em', 'a', 'br', 'span', 'small', 'sup', 'sub', 'code', 'u']);
function pulito(el) {
  const copia = el.cloneNode(true);
  // Copia e originale hanno la stessa struttura: l'elemento k della copia è
  // l'elemento k a schermo, e si sa se c'era già all'apertura. Riconoscerlo
  // dal suo HTML non basta: uno <span> in cui hai scritto ha un HTML nuovo, e
  // veniva tolto come se l'avesse aggiunto il browser (11/12/2026, il piè di
  // pagina di «Due datori»).
  const veri = [...el.querySelectorAll('*')];
  [...copia.querySelectorAll('*')].forEach((n, k) => {
    const tag = n.tagName.toLowerCase();
    if (pagina.inizio.has(veri[k])) return;   // c'era già: resta com'è
    if (!PERMESSI.has(tag)) { n.replaceWith(...n.childNodes); return; }
    // Nuovo (grassetto, link): niente stile o attributi aggiunti dal browser.
    for (const a of [...n.attributes]) if (!(tag === 'a' && a.name === 'href')) n.removeAttribute(a.name);
    if (tag === 'span') n.replaceWith(...n.childNodes);
  });
  return copia.innerHTML;
}

const attributi = (n) => [...n.attributes].map((a) => `${a.name}=${a.value}`).sort().join(' ');

// La rete di sicurezza: dentro un paragrafo toccato, ogni pezzo di codice che
// c'era all'apertura deve esserci ancora, con gli stessi attributi. Può
// mancare solo se hai cancellato anche il suo testo. Se no il salvataggio si
// ferma: meglio un salvataggio rifiutato che un pezzo perso in silenzio.
function controllaIntegro(el) {
  const prima = testoDi(pagina.originali.get(el.dataset.mp) ?? '');
  const conta = (t, x) => t.split(x).length - 1;
  for (const { n, attr, testo } of pagina.foto.get(el.dataset.mp) ?? []) {
    const perso = !el.contains(n);
    // Il testo c'è ancora tante volte quante prima: è sparito il codice, non le parole.
    if (perso && testo && conta(el.textContent, testo) >= conta(prima, testo))
      throw new Error(`nel blocco «${el.textContent.trim().slice(0, 40)}…» il browser ha tolto la formattazione di «${testo.slice(0, 30)}». Premi Ctrl+Z finché torna com'era e riprova scrivendo in un altro punto.`);
    if (!perso && attributi(n) !== attr)
      throw new Error(`nel blocco «${el.textContent.trim().slice(0, 40)}…» il browser ha cambiato la formattazione di «${testo.slice(0, 30)}». Premi Ctrl+Z finché torna com'era e riprova.`);
  }
}

function fileNuovo() {
  const d = doc();
  const pezzi = [];
  d.querySelectorAll('[data-mp][contenteditable]').forEach((el) => {
    const k = el.dataset.mp;
    const prima = pagina.originali.get(k);
    if (el.innerHTML === prima) return;
    controllaIntegro(el);
    const b = pagina.analisi.blocchi[k];
    pezzi.push({ inizio: b.inizio, fine: b.fine, testo: pulito(el) });
  });
  for (const [k, m] of immaginiNuove) {
    const im = pagina.analisi.immagini[k];
    pezzi.push({ inizio: im.inizio, fine: im.fine, testo: m.src });
  }
  pezzi.push(...pezziMeta(pagina.meta, { titolo: $('titolo').value.trim(), descrizione: $('descrizione').value.trim() }));
  const ordini = ordiniCambiati(d, pagina.ordini);
  const html = riordina(sostituisci(pagina.html, pezzi), ordini);
  return { html, quanti: pezzi.length + Object.keys(ordini).length };
}

async function salva(html, immagini, messaggio) {
  $('salva').disabled = true; stato('Salvo…');
  try {
    const fatto = await scriviNelProgetto(pagina.info.percorso, pagina.sha, html, immagini, messaggio);
    return fatto;
  } catch (e) {
    $('salva').disabled = false; stato('Modifiche non salvate');
    if (e.cambiata) avviso('Qualcuno ha cambiato questa pagina mentre la modificavi. Copia da parte il tuo testo e ricarica la pagina: non sovrascrivo il lavoro di un altro.', 'errore');
    else if (e.stato === 401 || e.stato === 403) avviso('La chiave non permette di salvare: deve avere «Contents: Read and write» sul progetto Turni.', 'errore');
    else avviso(`Non sono riuscito a salvare (${e.message}). Niente è cambiato: riprova fra poco.`, 'errore');
    return null;
  }
}

$('salva').addEventListener('click', async () => {
  if (!pagina) return;
  let html, quanti;
  try { ({ html, quanti } = fileNuovo()); } catch (e) { return avviso(`Non riesco a salvare: ${e.message}`, 'errore'); }
  if (!quanti || html === pagina.html) { segnaModificato(false); return avviso('Non c\'è niente di cambiato da salvare.'); }
  const prima = { html: pagina.html, sha: pagina.sha };
  const fatto = await salva(html, [...immaginiNuove.values()], `Pagine: ${pagina.info.nome} ritoccata dall'editor`);
  if (!fatto) return;
  ultimo = prima;
  pagina.html = html; pagina.sha = fatto.sha;
  segnaModificato(false);
  $('annulla').hidden = false;
  mostra(pagina.info, html, fatto.sha, [`Salvato. Il sito di prova si aggiorna fra due o tre minuti: <a href="${pagina.info.indirizzo}" target="_blank" rel="noopener">guarda la pagina</a>.`, 'fatto']);
});

$('annulla').addEventListener('click', async () => {
  if (!ultimo || !pagina) return;
  const html = ultimo.html;
  const fatto = await salva(html, [], `Pagine: annullato l'ultimo ritocco a ${pagina.info.nome}`);
  if (!fatto) return;
  ultimo = null; $('annulla').hidden = true;
  segnaModificato(false);
  mostra(pagina.info, html, fatto.sha, ['Fatto: la pagina è tornata com\'era prima dell\'ultimo salvataggio.', 'fatto']);
});

// ── Avvio ────────────────────────────────────────────────────────────────
for (const p of PAGINE) $('pagina').append(new Option(p.nome, p.percorso));
$('pagina').addEventListener('change', () => apri(PAGINE.find((p) => p.percorso === $('pagina').value)));
const scelta = PAGINE.find((p) => p.indirizzo === new URLSearchParams(location.search).get('pagina')) || PAGINE[0];
$('pagina').value = scelta.percorso;
if (chiave) apri(scelta); else mostraAccesso();
