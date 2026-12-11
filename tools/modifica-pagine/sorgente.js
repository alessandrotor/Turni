// Modifica pagine — la parte che tocca il SORGENTE, senza browser.
//
// L'editor non salva la pagina che vede: salva il file com'era, con dentro
// cambiati SOLO i pezzi toccati. Tutto il resto (dati per Google, marcatori
// `data-solo-app`, commenti per chi sviluppa, stile) resta identico al byte.
// Un editor che riscrive l'HTML a modo suo li perderebbe senza che a schermo
// si veda niente: è il motivo per cui la modalità modifica è fatta così.
//
// Come si ritrova nel file il pezzo toccato a schermo: prima di mostrare la
// pagina si mette un segno (`data-mp="3"`) nell'etichetta d'apertura di ogni
// blocco modificabile, nella COPIA che si mostra. Il blocco 3 a schermo è il
// pezzo 3 del file, senza contare niente a mano. → check-modifica-pagine.mjs

// Blocchi di testo che si possono riscrivere, se non ne contengono altri.
export const CANDIDATI = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'li', 'dt', 'dd',
  'figcaption', 'blockquote', 'td', 'th', 'div']);
// Ciò che può stare DENTRO un blocco modificabile. Un blocco con altro dentro
// (un disegno, un'immagine, un pulsante) non si tocca: si romperebbe.
export const IN_LINEA = new Set(['a', 'abbr', 'b', 'br', 'code', 'em', 'i', 'small', 'span',
  'strong', 'sub', 'sup', 'u', 's', 'mark', 'time', 'q', 'cite', 'kbd', 'wbr']);
const VUOTI = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link',
  'meta', 'source', 'track', 'wbr']);
const GREZZI = new Set(['script', 'style', 'textarea', 'title']);

const ETICHETTA = /<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>/y;

/** Blocchi di testo e immagini del <body>, con le loro posizioni nel file. */
export function analizza(html) {
  const blocchi = [], immagini = [];
  const corpo = html.search(/<body[\s>]/i);
  if (corpo < 0) return { blocchi, immagini };
  const pila = [];
  let i = corpo;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    const testo = html.slice(i, lt < 0 ? html.length : lt);
    if (testo.replace(/&nbsp;/g, ' ').trim()) for (const e of pila) e.testo = true;
    if (lt < 0) break;
    if (html.startsWith('<!--', lt)) { const f = html.indexOf('-->', lt); i = f < 0 ? html.length : f + 3; continue; }
    ETICHETTA.lastIndex = lt;
    const m = ETICHETTA.exec(html);
    if (!m) { for (const e of pila) e.testo = true; i = lt + 1; continue; }
    const [tutto, chiude, nomeGrezzo, attributi, barra] = m;
    const nome = nomeGrezzo.toLowerCase();
    const fineEtichetta = lt + tutto.length;
    if (chiude) {
      let k = pila.length - 1;
      while (k >= 0 && pila[k].nome !== nome) k--;
      if (k >= 0) {
        // Chi resta aperto sopra si è chiuso da solo: non si sa dove, quindi
        // non si tocca (e nemmeno chi lo contiene, che è già `misto`).
        const e = pila[k];
        pila.length = k;
        if (CANDIDATI.has(nome) && !e.misto && e.testo)
          blocchi.push({ nome, segno: e.segno, inizio: e.inizio, fine: lt });
      }
      i = fineEtichetta;
      continue;
    }
    if (nome === 'img') {
      const src = /\ssrc\s*=\s*("([^"]*)"|'([^']*)')/i.exec(attributi);
      if (src && !/\ssrcset\s*=/i.test(attributi)) {
        const inizio = lt + 1 + nomeGrezzo.length + src.index + src[0].indexOf(src[1]) + 1;
        immagini.push({ segno: fineEtichetta - 1 - (barra ? 1 : 0), inizio, fine: inizio + (src[2] ?? src[3]).length });
      }
    }
    for (const e of pila) if (CANDIDATI.has(nome) || !IN_LINEA.has(nome)) e.misto = true;
    if (GREZZI.has(nome)) {
      const f = html.toLowerCase().indexOf(`</${nome}`, fineEtichetta);
      i = f < 0 ? html.length : f;
      continue;
    }
    if (!VUOTI.has(nome) && !barra)
      pila.push({ nome, segno: fineEtichetta - 1, inizio: fineEtichetta, misto: false, testo: false });
    i = fineEtichetta;
  }
  blocchi.sort((a, b) => a.inizio - b.inizio);
  return { blocchi, immagini };
}

/** La copia da mostrare: ogni blocco col suo segno, e senza script. */
export function copiaSegnata(html, { blocchi, immagini }, base) {
  const segni = [
    ...blocchi.map((b, k) => ({ dove: b.segno, testo: ` data-mp="${k}"` })),
    ...immagini.map((m, k) => ({ dove: m.segno, testo: ` data-mp-img="${k}"` })),
  ].sort((a, b) => b.dove - a.dove);
  let out = html;
  for (const s of segni) out = out.slice(0, s.dove) + s.testo + out.slice(s.dove);
  out = out.replace(/<script\b[\s\S]*?<\/script\s*>/gi, '');
  return base ? out.replace(/<head([^>]*)>/i, `<head$1><base href="${base}">`) : out;
}

/** Sostituisce pezzi del file; ognuno è { inizio, fine, testo }. */
export function sostituisci(html, pezzi) {
  const ordinati = [...pezzi].sort((a, b) => b.inizio - a.inizio);
  for (let k = 1; k < ordinati.length; k++)
    if (ordinati[k].fine > ordinati[k - 1].inizio) throw new Error('Due modifiche si sovrappongono.');
  let out = html;
  for (const p of ordinati) out = out.slice(0, p.inizio) + p.testo + out.slice(p.fine);
  return out;
}

// ── Titolo e descrizione per Google ─────────────────────────────────────
const ENTITA = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', '#39': "'" };
export const decodifica = (s) => s.replace(/&(amp|quot|apos|lt|gt|nbsp|#39);/g, (_, e) => ENTITA[e]);
const perAttributo = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const perTesto = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function meta(html, chiave, valore) {
  const re = new RegExp(`<meta\\s+(?:name|property)="${chiave}"\\s+content="([^"]*)"`, 'i');
  const m = re.exec(html);
  if (!m) return null;
  const inizio = m.index + m[0].length - 1 - m[1].length;
  return { inizio, fine: inizio + m[1].length, valore: decodifica(m[1]), scrivi: perAttributo };
}

/** Titolo, descrizione e i loro doppioni (anteprima social, dati strutturati). */
export function leggiMeta(html) {
  const t = /<title>([\s\S]*?)<\/title>/i.exec(html);
  const titolo = t && { inizio: t.index + 7, fine: t.index + 7 + t[1].length, valore: decodifica(t[1]), scrivi: perTesto };
  const h = /"headline"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(html);
  let headline = null;
  if (h) {
    const inizio = h.index + h[0].length - 1 - h[1].length;
    try { headline = { inizio, fine: inizio + h[1].length, valore: JSON.parse(`"${h[1]}"`), scrivi: (s) => JSON.stringify(s).slice(1, -1).replace(/</g, '\\u003c') }; } catch { /* non è JSON valido: non si tocca */ }
  }
  return {
    titolo, descrizione: meta(html, 'description'),
    ogTitolo: meta(html, 'og:title'), ogDescrizione: meta(html, 'og:description'), headline,
  };
}

/** I pezzi da sostituire per un titolo e una descrizione nuovi. Un doppione
 *  segue solo se era UGUALE al vecchio: se diceva altro, l'aveva deciso qualcuno. */
export function pezziMeta(dati, { titolo, descrizione }) {
  const pezzi = [];
  const cambia = (campo, nuovo, doppioni) => {
    const vecchio = dati[campo];
    if (!vecchio || nuovo == null || nuovo === vecchio.valore) return;
    for (const c of [campo, ...doppioni]) {
      const d = dati[c];
      if (d && d.valore === vecchio.valore) pezzi.push({ inizio: d.inizio, fine: d.fine, testo: d.scrivi(nuovo) });
    }
  };
  cambia('titolo', titolo, ['ogTitolo', 'headline']);
  cambia('descrizione', descrizione, ['ogDescrizione']);
  return pezzi;
}

/** Cifre in euro comparse nel testo nuovo e assenti nel vecchio. */
export function cifreNuove(vecchio, nuovo) {
  const re = /\d[\d.,]*\s?(?:€|euro\b)|€\s?\d[\d.,]*/gi;
  const prima = new Set((vecchio.match(re) || []).map((s) => s.replace(/\s/g, '')));
  return (nuovo.match(re) || []).filter((s) => !prima.has(s.replace(/\s/g, '')));
}

/** Lo SHA che GitHub dà a un file: serve a capire se nel frattempo è cambiato. */
export async function shaGit(bytes) {
  const testa = new TextEncoder().encode(`blob ${bytes.length}\0`);
  const tutto = new Uint8Array(testa.length + bytes.length);
  tutto.set(testa); tutto.set(bytes, testa.length);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-1', tutto));
  return [...h].map((b) => b.toString(16).padStart(2, '0')).join('');
}
