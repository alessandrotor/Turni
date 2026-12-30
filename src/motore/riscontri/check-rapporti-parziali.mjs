// I rapporti parziali: assunto o finito durante l'anno.
//
//   node src/motore/riscontri/check-rapporti-parziali.mjs
//
// DA DOVE VIENE: dalla norma, nessuna busta del progetto copre un rapporto
// parziale. Tre regole che si rapportano in modi diversi, e confonderle
// inverte il segno del conguaglio di dicembre:
//
//  1. INDENNITÀ L. 207/2024: la percentuale (7,1/5,3/4,8%) si sceglie sul
//     reddito di lavoro RAPPORTATO ALL'INTERO ANNO, poi si applica al reddito
//     vero (art. 1 c. 5). Esempio della circolare 4/E: 2.000 € in 62 giorni
//     → reddito teorico 11.744 € → 5,3%, non 7,1%.
//  2. DETRAZIONE DA LAVORO (art. 13 TUIR): la quota di fascia si rapporta ai
//     giorni; il minimo (690 €, 1.380 a tempo determinato, solo fino a
//     15.000 €) e la maggiorazione di 65 € NON si rapportano.
//  3. TRATTAMENTO INTEGRATIVO: nel test di capienza lo sconto di 75 € sulla
//     detrazione è «rapportato al periodo di lavoro nell'anno» (DL 3/2020
//     come modificato dalla L. 207/2024 art. 1 c. 3).

import { calcNetAnnual, trattamentoIntegrativo } from '../net.js';
import { saldoConguaglio } from '../conguaglio.js';

let falliti = 0;
const esito = (ok, etichetta, dettaglio = '') => {
  if (!ok) falliti += 1;
  console.log(`  ${ok ? 'ok  ' : 'FALLITO'} ${etichetta}${dettaglio ? '  — ' + dettaglio : ''}`);
};
const vicino = (a, b, tol = 0.011) => Math.abs(a - b) <= tol;

console.log('\nIndennità L. 207/2024: fascia sul reddito annualizzato\n');
// Assunto a luglio, 1.400 € lordi al mese più mezza tredicesima: reddito
// vero ~8.237 € (fascia 7,1% se non si annualizza), rapportato all'anno
// ~16.340 € → 4,8%. Prima l'app prometteva ~585 €, ne spettano ~395.
const luglio = calcNetAnnual(1400 * 6 + 700,
  { ccnl: 'turismo', expectedWeeklyHours: 24, hourlyRate: 10 }, { giorni: 184 });
esito(vicino(luglio.bonusCuneo, luglio.imponibile * 0.048, 0.5),
  'assunto a luglio a 1.400 €/mese: indennità al 4,8% del reddito vero',
  `${luglio.bonusCuneo.toFixed(2)} € su ${luglio.imponibile.toFixed(2)}`);
// L'esempio della circolare 4/E, sul reddito: 2.000 € in 62 giorni → 5,3%.
const circolare = calcNetAnnual(2202, {}, { giorni: 62 });
esito(vicino(circolare.bonusCuneo / circolare.imponibile, 0.053, 0.001),
  '2.000 € di reddito in 62 giorni: 5,3%, come la circolare 4/E',
  `${(circolare.bonusCuneo / circolare.imponibile * 100).toFixed(2)}%`);
// Anno intero: niente cambia.
const intero = calcNetAnnual(9000, {});
esito(vicino(intero.bonusCuneo, intero.imponibile * 0.071, 0.5),
  'anno intero sotto gli 8.500 di reddito: resta il 7,1%',
  `${intero.bonusCuneo.toFixed(2)} €`);

console.log('\nIndennità: mese per mese e a conguaglio la stessa fascia\n');
// Le due strade devono scegliere la stessa percentuale, o a dicembre compare un
// credito o un debito inventato. Con una data di fine il presunto arriva comunque
// a dicembre (zucchetti.js): rapportarlo ai soli mesi del contratto dava il 4,8%
// a chi prende 1.100 € al mese (13.200 l'anno, 5,3%).
const GIORNI = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const rapporto = (lordo, da, a, date) => saldoConguaglio(
  GIORNI.map((g, i) => ({ lordo: i >= da && i <= a ? lordo : 0, extra: 0, giorni: i >= da && i <= a ? g : 0 })),
  { ccnl: 'turismo', expectedWeeklyHours: 24, hourlyRate: 9.2, ...date }, { anno: 2026 });
for (const [nome, lordo, da, a, date] of [
  ['assunto a luglio', 1100, 6, 11, { hireDate: '2026-07-01' }],
  ['da luglio, senza data di assunzione', 1100, 6, 11, {}],
  ['gennaio-settembre, con la data di fine', 1100, 0, 8, { contractEndDate: '2026-09-30' }],
  ['stagionale maggio-settembre', 1100, 4, 8, { hireDate: '2026-05-01', contractEndDate: '2026-09-30' }],
  ['stagionale a 1.400 €', 1400, 4, 8, { hireDate: '2026-05-01', contractEndDate: '2026-09-30' }],
  ['anno intero', 1100, 0, 11, {}],
]) {
  const { voci, dettaglio } = rapporto(lordo, da, a, date);
  esito(Math.abs(voci.indennita) < 2, `${nome}, ${lordo} € al mese: in pari`,
    `${dettaglio.indennita.mesi} € in busta, ${dettaglio.indennita.anno} € dovuti`);
}

console.log('\nTrattamento integrativo: sconto di 75 € rapportato\n');
// Lordo 4.400 € in 182 giorni: imposta lorda ~919, detrazione ~975. Con lo
// sconto intero (975 − 75 = 900 < 919) il TI sembrava spettare per ~598 €;
// con lo sconto rapportato (975 − 37 = 938 > 919) non spetta.
const meta = calcNetAnnual(4400, {}, { giorni: 182 });
esito(meta.trattamentoIntegrativo === 0,
  'lordo 4.400 € in 182 giorni: niente trattamento integrativo',
  `imposta ${meta.irpefLorda.toFixed(2)}, detrazione ${meta.detrazioneLavoro.toFixed(2)}`);
// Lo stesso reddito su anno intero: sconto pieno, come prima.
esito(trattamentoIntegrativo(10000, 1900, 1955) === 1200
  && trattamentoIntegrativo(10000, 1900, 1955, undefined, 182 / 365) === 0,
  'il test di capienza scala con la quota di periodo');

console.log('\nDetrazione da lavoro: minimo e 65 € non rapportati\n');
// 60 giorni, reddito sotto i 15.000: la quota rapportata sarebbe ~321 €,
// il minimo la porta a 690 (1.380 a tempo determinato).
esito(vicino(calcNetAnnual(3000, {}, { giorni: 60 }).detrazioneLavoro, 690),
  '60 giorni: detrazione minima 690 €, non rapportata');
esito(vicino(calcNetAnnual(3000, { tempoDeterminato: true }, { giorni: 60 }).detrazioneLavoro, 1380),
  '60 giorni a tempo determinato: minimo 1.380 €');
// Oltre i 15.000 il minimo non c'è: resta la sola quota rapportata.
const sopra = calcNetAnnual(20000, {}, { giorni: 60 });
esito(sopra.detrazioneLavoro < 690,
  'oltre i 15.000 di reddito niente minimo', `${sopra.detrazioneLavoro.toFixed(2)} €`);
// Reddito fra 25.000 e 35.000, metà anno: quota rapportata + 65 interi.
const con65 = calcNetAnnual(30000, {}, { giorni: 182 });
const senza65 = calcNetAnnual(30000, {}, { giorni: 365 });
esito(vicino(con65.detrazioneLavoro, (senza65.detrazioneLavoro - 65) * 182 / 365 + 65, 0.5),
  'maggiorazione di 65 € intera anche a metà anno',
  `${con65.detrazioneLavoro.toFixed(2)} € contro ${(senza65.detrazioneLavoro * 182 / 365).toFixed(2)} rapportati tutti`);
// Anno intero: la detrazione è quella di sempre.
esito(vicino(senza65.detrazioneLavoro, 2044.29, 0.5),
  'anno intero a 30.000 € lordi: detrazione invariata', `${senza65.detrazioneLavoro.toFixed(2)} €`);

console.log(falliti ? `\n${falliti} riscontro/i FALLITO/I\n` : '\nTutto torna.\n');
process.exit(falliti ? 1 : 0);
