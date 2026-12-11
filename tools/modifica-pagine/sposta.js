// Spostare i blocchi: un paragrafo, una sezione intera (il titolo con tutto
// quello che sta sotto fino al titolo dopo) o un riquadro (come «Fai il
// conto»). Si sposta nella pagina che si vede; al salvataggio sorgente.js
// rimette nello stesso ordine i pezzi del FILE, ognuno col suo testo esatto.

let stato = null;   // { d, riordinabili:Set, attivo, barra, cambiato }

const livello = (el) => (/^H([1-6])$/.exec(el.tagName) || [])[1];
const segnato = (el) => el && el.dataset && el.dataset.mpe !== undefined;
const mobile = (el) => segnato(el) && segnato(el.parentElement)
  && stato.riordinabili.has(el.parentElement.dataset.mpe);

/** Cosa si muove insieme a `el`: un titolo si porta dietro la sua sezione. */
function gruppo(el) {
  const l = livello(el);
  if (!l) return [el];
  const g = [el];
  for (let x = el.nextElementSibling; x && !(livello(x) && livello(x) <= l); x = x.nextElementSibling) g.push(x);
  return g;
}

function su(el) {
  const g = gruppo(el);
  let prima = g[0].previousElementSibling;
  if (!prima) return false;
  const l = livello(el);
  if (l) {   // si scavalca l'intera sezione di sopra
    while (prima.previousElementSibling && !(livello(prima) && livello(prima) <= l)) prima = prima.previousElementSibling;
  }
  prima.before(...g);
  return true;
}

function giu(el) {
  const g = gruppo(el);
  const dopo = g[g.length - 1].nextElementSibling;
  if (!dopo) return false;
  const altro = livello(el) && livello(dopo) ? gruppo(dopo) : [dopo];
  altro[altro.length - 1].after(...g);
  return true;
}

function aggiorna() {
  const { barra, attivo: el } = stato;
  const box = el?.parentElement;
  const proprio = !!el && mobile(el);
  const riquadro = !!box && box.tagName === 'DIV' && mobile(box) && box.parentElement.children.length > 1;
  barra.hidden = !proprio && !riquadro;
  barra.querySelector('[data-proprio]').hidden = !proprio;
  barra.querySelector('[data-riquadro]').hidden = !riquadro;
  if (proprio) barra.querySelector('[data-cosa]').textContent = livello(el) ? 'Sposta la sezione' : 'Sposta';
}

function muovi(verso, riquadro) {
  const el = riquadro ? stato.attivo.parentElement : stato.attivo;
  if (!(verso === 'su' ? su(el) : giu(el))) return;
  stato.cambiato();
  stato.attivo.scrollIntoView({ block: 'center', behavior: 'smooth' });
  stato.attivo.focus();
  aggiorna();
}

/** Da chiamare a ogni pagina aperta. Ritorna l'ordine di partenza dei figli
 *  di ogni elemento riordinabile, da confrontare al salvataggio. */
export function preparaSpostamenti(d, riordinabili, barra, cambiato) {
  const ordini = new Map();
  const validi = new Set();
  for (const c of riordinabili) {
    const el = d.querySelector(`[data-mpe="${c}"]`);
    // Se a schermo i figli non sono tutti segnati, il browser ha letto la
    // pagina diversamente dal file: lì non si sposta niente.
    if (!el || ![...el.children].every(segnato)) continue;
    validi.add(String(c));
    ordini.set(String(c), [...el.children].map((x) => x.dataset.mpe));
  }
  stato = { d, riordinabili: validi, attivo: null, barra, cambiato };
  barra.hidden = true;
  barra.onmousedown = (e) => e.preventDefault();
  barra.onclick = (e) => {
    const b = e.target.closest('button[data-verso]');
    if (b && stato.attivo) muovi(b.dataset.verso, b.hasAttribute('data-cosa-riquadro'));
  };
  d.addEventListener('focusin', (e) => { const el = e.target.closest?.('[data-mp]'); if (el) { stato.attivo = el; aggiorna(); } });
  d.addEventListener('keydown', (e) => {
    if (!e.altKey || !stato.attivo || !['ArrowUp', 'ArrowDown'].includes(e.key) || !mobile(stato.attivo)) return;
    e.preventDefault();
    muovi(e.key === 'ArrowUp' ? 'su' : 'giu', false);
  });
  return ordini;
}

/** Gli elementi i cui figli hanno cambiato ordine: chiave → chiavi nuove. */
export function ordiniCambiati(d, ordini) {
  const out = {};
  for (const [c, prima] of ordini ?? []) {
    const el = d.querySelector(`[data-mpe="${c}"]`);
    const ora = [...el.children].map((x) => x.dataset.mpe);
    if (ora.join() !== prima.join()) out[c] = ora;
  }
  return out;
}
