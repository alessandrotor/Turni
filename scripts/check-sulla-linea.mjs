// A pochi euro dalla soglia il riquadro non dà un verdetto: «sei sulla linea».
//
//   node scripts/check-sulla-linea.mjs
//
// DA DOVE VIENE: 10/12/2026, turni veri e busta di novembre dello stesso
// lavoratore (CCNL Turismo, part-time 60%). L'app stimava 15.011 € di reddito,
// la busta portava a 14.999: dodici euro, e il riquadro scriveva «appena sopra
// la soglia» come un verdetto. Chi lo legge non sa più se può fare un'ora in più.
// Entro `MARGINE_INCERTO` di lordo (da una parte o dall'altra) si dice che la
// stima non lo può sapere; fuori, il riquadro resta quello di prima.

import { sullaLinea, MARGINE_INCERTO, costoSoglia } from '../src/motore/restituzione.js';

let falliti = 0;
const esito = (ok, etichetta, dettaglio = '') => {
  if (!ok) falliti += 1;
  console.log(`  ${ok ? 'ok  ' : 'FALLITO'} ${etichetta}${dettaglio ? '  — ' + dettaglio : ''}`);
};

const S = { hourlyRate: 9.21802, expectedWeeklyHours: 24, fullTimeWeeklyHours: 40, ccnl: 'turismo', aziendaDipendenti: 'oltre15' };
const tetto = costoSoglia(S).tetto;
console.log(`\nSoglia in lordo: ${Math.round(tetto)} €, margine ${MARGINE_INCERTO} €\n`);
esito(sullaLinea(tetto + 12, S), 'dodici euro sopra (il caso del 10/12/2026): sulla linea');
esito(sullaLinea(tetto - 12, S), 'dodici euro sotto: sulla linea');
esito(sullaLinea(tetto + MARGINE_INCERTO, S) && sullaLinea(tetto - MARGINE_INCERTO, S), 'al margine esatto, dai due lati: sulla linea');
esito(!sullaLinea(tetto + MARGINE_INCERTO + 1, S), 'oltre il margine sopra: verdetto come prima');
esito(!sullaLinea(tetto - 300, S), '300 € sotto: verdetto come prima');
esito(!sullaLinea(0, S) && !sullaLinea(null, S), 'senza stima: niente');
esito(MARGINE_INCERTO < S.hourlyRate * 1.3 * 6, 'il margine è meno di sei ore di supplementare: non copre lo scalino');

console.log();
if (falliti) { console.error(`${falliti} caso/i non tornano.`); process.exit(1); }
console.log('Tutti i casi tornano.');
