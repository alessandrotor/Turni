// La 13ª pagata a NOVEMBRE invece che a dicembre: un'eventualità, non la regola.
//
//   node scripts/check-tredicesima-novembre.mjs
//
// DA DOVE VIENE: busta Zucchetti di novembre 2026, CCNL Turismo, livello 5,
// part-time 60%. Il datore paga la 13ª intera a novembre («13ma Mensilità»,
// 103,20 ore) e la tassa a parte («Imponibile Tass.aut.»). L'app la dava
// sempre a dicembre, e a novembre la contava TRE volte nel reddito presunto:
// quella pagata, di nuovo dentro il mese moltiplicato per i mesi che restano,
// e una terza «ancora da pagare» a dicembre. Ne usciva una detrazione più
// bassa di una ventina di euro e un netto più basso della busta.
//
// COSA DICE LA BUSTA: la detrazione del mese torna su
//
//   progressivo + (imponibile del mese SENZA la 13ª) × 1 (dicembre) + la 13ª una volta
//
// cioè la 13ª già pagata non si moltiplica e non si aspetta più. Indennità
// L. 207/24 (fascia 15.000-20.000) e trattamento integrativo assente tornano
// sullo stesso reddito presunto.
//
// E COSA NON DEVE CAMBIARE: chi non imposta il mese resta a dicembre, con gli
// stessi numeri di prima, mese per mese.

import { nettoDelMese, lordoDelMese, monthlyBaseGross } from '../src/motore/net.js';
import { importoMensilita } from '../src/motore/contratto-nel-tempo.js';
import { capienzaProgressiva, lordoPresuntoAnno } from '../src/motore/capienza.js';
import { meseMensilita } from '../src/motore/mensilita.js';

let falliti = 0;
const esito = (ok, etichetta, dettaglio = '') => {
  if (!ok) falliti += 1;
  console.log(`  ${ok ? 'ok  ' : 'FALLITO'} ${etichetta}${dettaglio ? '  — ' + dettaglio : ''}`);
};
const vicino = (a, b, tol) => Math.abs(a - b) <= tol;

const BASE = {
  hourlyRate: 9.21802, expectedWeeklyHours: 24, fullTimeWeeklyHours: 40, ccnl: 'turismo',
  aziendaDipendenti: 'oltre15', addizionaliAltrove: true, hasTredicesima: true, hasQuattordicesima: true,
  hireDate: '2025-12-29',
};
const NOV = { ...BASE, meseTredicesima: 10 };

// ── La busta di novembre 2026 ──────────────────────────────────────────────
const BUSTA = {
  lordo: 2165.06,          // competenze senza Indennità L. 207/24
  tredicesima: 951.30,
  impInpsProgressivo: 15434, // comprende novembre
  detrazioni: 254.43,
  indennita207: 93.87,
  ritenuteIrpef: 195.38,
  netto: 1850.41,
};

console.log('\nIl mese della 13ª\n');
esito(meseMensilita('tredicesima', BASE) === 11, 'senza impostazione: dicembre');
esito(meseMensilita('tredicesima', { meseTredicesima: 11 }) === 11, 'dicembre esplicito: dicembre');
esito(meseMensilita('tredicesima', NOV) === 10, 'impostata a novembre: novembre');
esito(meseMensilita('tredicesima', { meseTredicesima: 3 }) === 11, 'un valore strano non sposta niente: dicembre');
esito(meseMensilita('quattordicesima', NOV) === 5, 'la 14ª resta a giugno');

console.log('\nIl lordo del mese\n');
const novConOpzione = lordoDelMese(1213.76, 2026, 10, NOV);
const dicConOpzione = lordoDelMese(1100, 2026, 11, NOV);
esito(vicino(novConOpzione.extraMese, BUSTA.tredicesima, 0.01), 'a novembre la 13ª è nel lordo', `${novConOpzione.extraMese.toFixed(2)} €`);
esito(dicConOpzione.extraMese === 0, 'e a dicembre non c\'è più');
esito(lordoDelMese(1213.76, 2026, 10, BASE).extraMese === 0, 'senza opzione: novembre senza 13ª, come prima');
const incassate = (s) => Math.round((importoMensilita(s, 10, 2026) / monthlyBaseGross(s)) * 1e6) / 1e6;
esito(incassate(NOV) === 1.5, 'a fine novembre la 13ª è già incassata', '13ª intera + 14ª a metà (assunto a fine dicembre 2025)');
esito(incassate(BASE) === 0.5, 'senza opzione a fine novembre c\'è la sola 14ª');

console.log('\nIl netto di novembre, al centesimo sulla busta\n');
const prog = { lordo: BUSTA.impInpsProgressivo - Math.round(BUSTA.lordo), mesi: 10, mese: 10, anno: 2026 };
const n = nettoDelMese(BUSTA.lordo, NOV, 30, BUSTA.tredicesima, capienzaProgressiva(BUSTA.lordo, NOV, prog));
esito(vicino(n.detrazioni, BUSTA.detrazioni, 0.05), 'detrazioni come in busta', `${n.detrazioni} €`);
esito(vicino(n.bonusCuneo, BUSTA.indennita207, 0.02), 'Indennità L. 207/24 come in busta', `${n.bonusCuneo} €`);
esito(n.trattamentoIntegrativo === 0, 'trattamento integrativo assente, come in busta');
// Resta uno scarto di ~2 €, ed è un'ALTRA regola, non questa: in busta la
// detrazione supera di 2,05 € l'IRPEF lorda del mese ordinario, e l'avanzo
// scende sull'imposta della 13ª tassata a parte (197,43 − 2,05 = 195,38).
// Il motore tassa la 13ª per conto suo e l'avanzo lo perde. Al conguaglio si
// ricalcola tutto sull'anno, quindi conta solo sul mese. Fissato qui perché
// non cresca in silenzio: chi lo chiude stringe le tolleranze.
const avanzo = 2.05;
esito(vicino(n.irpefNetta, BUSTA.ritenuteIrpef + avanzo, 0.05), 'IRPEF trattenuta: busta + l\'avanzo di detrazione', `${n.irpefNetta} €`);
esito(vicino(n.net, BUSTA.netto - avanzo, 0.1), 'netto: busta − l\'avanzo di detrazione', `${n.net} € (era ${21.14} € sotto)`);
const prima = nettoDelMese(BUSTA.lordo, BASE, 30, BUSTA.tredicesima, capienzaProgressiva(BUSTA.lordo, BASE, prog));
esito(prima.net < BUSTA.netto - 10, 'senza opzione il netto resta quello di prima (più basso)', `${prima.net} €`);

console.log('\nChi non imposta il mese non vede cambiare niente\n');
let uguali = true;
for (let mese = 0; mese < 12; mese += 1) {
  const p = { lordo: 1100 * mese, mesi: mese, mese, anno: 2026 };
  for (const lordo of [900, 1200, 2100]) {
    const a = lordoPresuntoAnno(lordo, BASE, p);
    const b = lordoPresuntoAnno(lordo, { ...BASE, meseTredicesima: 11 }, p);
    if (a !== b) uguali = false;
  }
}
esito(uguali, 'reddito presunto identico con dicembre esplicito o senza impostazione');
const dicNov = lordoPresuntoAnno(2050, NOV, { lordo: 13269 + 2165, mesi: 11, mese: 11, anno: 2026 });
esito(vicino(dicNov, 13269 + 2165 + 2050, 0.01), 'a dicembre con la 13ª già presa: solo il mese, niente 13ª da aspettare');

console.log();
if (falliti) {
  console.error(`${falliti} caso/i non tornano.`);
  process.exit(1);
}
console.log('Tutti i casi tornano.');
