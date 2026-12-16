// La risposta della vetrina «A dicembre ci perdi?»: il lordo MENSILE della
// busta, moltiplicato per le mensilità che la persona riceve, dato a `ciPerdo()`
// — la stessa funzione di /ci-perdo/ e della finestra dell'app. Niente conto
// nuovo: qui si traduce soltanto il mensile in annuo e si sceglie la frase.
//
// Il numero di mensilità è una scelta di chi legge (13ª e 14ª → 14, solo la
// 13ª → 13, nessuna → 12) e la pagina lo scrive sotto la cifra. Senza contratto
// (settings {}): le cifre generiche dei riquadri, come nelle guide.
// → scripts/check-benvenuto-risposta.mjs

import { ciPerdo, POSIZIONE } from '../motore/restituzione.js';
import { euroCella } from '../utils/formato.js';

export const MENSILITA = { '14': 14, '13': 13, '12': 12 };

const tondo = (n) => Math.round(Math.abs(n) / 10) * 10;

/**
 * @param {number} mensile lordo al mese, senza 13ª e 14ª
 * @param {number} mesi 12, 13 o 14
 * @returns {{tono:'bene'|'male', titolo:string, dettaglio:string, perso:number, compensa:number}|null}
 */
export function rispostaMensile(mensile, mesi) {
  if (!(mensile > 0) || !(mesi >= 12 && mesi <= 14)) return null;
  const r = ciPerdo(mensile * mesi, {});
  if (r.posizione === POSIZIONE.SOTTO) {
    return r.spetta
      ? { tono: 'bene', titolo: 'No, non te lo riprendono', dettaglio: `Ti restano ~${euroCella(tondo(r.margine / mesi))} lordi al mese prima della soglia.`, perso: 0, compensa: 0 }
      : { tono: 'bene', titolo: 'Non ti spetta, quindi non c’è niente da riprendere', dettaglio: 'Le detrazioni azzerano già l’IRPEF.', perso: 0, compensa: 0 };
  }
  if (r.totale < 0) {
    return { tono: 'male', titolo: `Ci perdi circa ${euroCella(tondo(r.totale))} in un anno`, dettaglio: `Ti riprendono ${euroCella(Math.round(r.perso))}, ma ${euroCella(Math.round(r.compensa))} ti tornano di tasse.`, perso: r.perso, compensa: r.compensa };
  }
  return { tono: 'bene', titolo: 'Non ci perdi niente', dettaglio: `Ti riprendono ${euroCella(Math.round(r.perso))}, ma ti tornano ${euroCella(Math.round(r.compensa))} di tasse.`, perso: r.perso, compensa: r.compensa };
}
