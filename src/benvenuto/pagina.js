// Il riquadro «A dicembre ci perdi?» della vetrina (public/benvenuto/index.html).
// Senza React. Non salva niente e non manda niente: il conto resta nel browser.
// Le cifre sono di `rispostaMensile()`, cioè di `ciPerdo()`.

import { leggiEuro } from '../ci-perdo/leggi-euro.js';
import { rispostaMensile, MENSILITA } from './risposta.js';

const campo = /** @type {HTMLInputElement} */ (document.getElementById('lordo-mese'));
const esito = /** @type {HTMLElement} */ (document.getElementById('esito'));
const nota = /** @type {HTMLElement} */ (document.getElementById('nota-mesi'));
const pillole = [...document.querySelectorAll('.seg button')];
const TESTO = {
  14: 'Conto 14 mensilità (12 più 13ª e 14ª).',
  13: 'Conto 13 mensilità (12 più la 13ª).',
  12: 'Conto 12 mensilità, nessuna aggiuntiva.',
};
let mesi = 14;

function disegna() {
  const r = rispostaMensile(leggiEuro(campo.value), mesi);
  esito.replaceChildren();
  esito.className = 'esito';
  if (!r) {
    esito.classList.add('vuoto');
    const b = document.createElement('b');
    b.textContent = 'Scrivi il tuo lordo e leggi qui la risposta';
    esito.append(b, 'Esempio: 1.250');
    return;
  }
  esito.classList.add(r.tono === 'male' ? 'r' : 'v');
  const b = document.createElement('b');
  b.textContent = r.titolo;
  esito.append(b, r.dettaglio);
}

for (const p of pillole) {
  p.addEventListener('click', () => {
    mesi = MENSILITA[/** @type {HTMLElement} */ (p).dataset.n] ?? 14;
    for (const x of pillole) x.setAttribute('aria-pressed', String(x === p));
    nota.textContent = TESTO[mesi];
    disegna();
  });
}
campo.addEventListener('input', disegna);
// Al telefono la tastiera copre la risposta: «Fine» la chiude, e la risposta è lì.
campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') campo.blur(); });
disegna();
