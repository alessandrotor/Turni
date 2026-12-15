// RISCONTRO: per la soglia del tratt. integrativo il festivo lavorato riempie la
// settimana; per la busta del mese no.
//
//   node scripts/check-festivo-prudente.mjs
//
// DA DOVE VIENE. Dicembre 2026, segnalato da chi usa l'app: la settimana 7-13
// ha 24h30 lavorate, 5 h l'8 dicembre (festivo). Il motore tiene il festivo
// lavorato fuori dalle 24 (check-festivo-supplementare.mjs, busta di giugno
// 2026 coi turni RICOSTRUITI), quindi niente supplementare; il software paghe
// segna invece 30 minuti in più. Nessuna busta con i turni completi lo decide.
//
// LA REGOLA, di chi mantiene il progetto (15/12/2026), per le cifre piccole e
// incerte: nella stima della soglia il caso dubbio si CONTA (meglio scoprire di
// avere diritto al tratt. integrativo per 6 € che di esserne fuori per 6 €);
// nella busta del mese si lascia FUORI (6 € in più in busta fanno piacere, in
// meno no). Quindi due mappe: `computePayByShift` per il mese, `payMapPerSoglia`
// per il reddito dell'anno. Il festivo resta pagato come festivo in tutte e due.
// Quando la busta di dicembre dirà come fa il datore, si tiene una mappa sola.
import { computePayByShift, calcTotalPay, payMapPerSoglia } from '../src/motore/pay.js';
import { computeAnnualGrossFromShifts } from '../src/motore/net.js';

let falliti = 0;
const esito = (ok, etichetta, dettaglio = '') => {
  if (!ok) falliti += 1;
  console.log(`  ${ok ? 'ok  ' : 'FALLITO'} ${etichetta}${dettaglio && !ok ? '  — ' + dettaglio : ''}`);
};
const vicino = (a, b, tol = 0.005) => Math.abs(a - b) <= tol;

const S = {
  hourlyRate: 10, expectedWeeklyHours: 24, fullTimeWeeklyHours: 40, ccnl: 'turismo',
  overtimeSurchargePct: 30, holidaySurchargePct: 20, periodoConteggio: 'calendario',
};
const turno = (data, inizio, fine) => ({ id: `${data}-${inizio}`, date: data, startTime: inizio, endTime: fine, breakMinutes: 0 });

// La settimana 7-13 dicembre 2026: 19h30 feriali + 5 h l'8 (Immacolata), lunedì-sabato.
const TURNI = [
  turno('2026-12-07', '17:00', '22:30'),   // 5,5
  turno('2026-12-08', '11:30', '16:30'),   // 5   festivo
  turno('2026-12-09', '17:00', '22:00'),   // 5
  turno('2026-12-11', '17:00', '22:00'),   // 5
  turno('2026-12-12', '18:00', '22:00'),   // 4   → 24,5 con il festivo
];
const ULTIMO = '2026-12-12-18:00';
const FESTIVO = '2026-12-08-11:30';

console.log('\nIl festivo lavorato e le 24 ore della settimana\n');

const busta = computePayByShift(TURNI, S);
const soglia = payMapPerSoglia(TURNI, S);
const supp = (m) => Object.values(m).reduce((s, v) => s + (v.overtimeMinutes || 0), 0);

esito(supp(busta) === 0, 'busta del mese: 19h30 feriali, nessun supplementare', `${supp(busta)} min`);
esito(supp(soglia) === 30, 'soglia: 24h30, 30 minuti supplementari', `${supp(soglia)} min`);
esito((soglia[ULTIMO]?.overtimeMinutes || 0) === 30, '  nel giorno in cui si superano le 24 (sabato 12)');
esito((soglia[FESTIVO]?.overtimeMinutes || 0) === 0, '  il festivo non diventa supplementare');
esito(vicino(soglia[FESTIVO].surcharge, busta[FESTIVO].surcharge) && vicino(soglia[FESTIVO].base, busta[FESTIVO].base),
  '  e resta pagato come festivo, uguale nelle due mappe');

console.log('\nQuanto vale la differenza\n');

const meseBusta = calcTotalPay(TURNI, S, TURNI, busta).total;
const meseSoglia = calcTotalPay(TURNI, S, TURNI, soglia).total;
// Un mese sotto il monte ore: la mezz'ora è già pagata come ordinaria, cambia
// solo la maggiorazione del 30%. (Il dicembre vero: +0,92 €, perché le 24 si
// superano di domenica e il supplementare assorbe il domenicale.)
esito(vicino(meseSoglia - meseBusta, 0.5 * 10 * 0.30, 0.01), 'sotto il monte ore cambia la sola maggiorazione: 1,50 € con 10 €/h',
  `${(meseSoglia - meseBusta).toFixed(2)}`);

const oggi = new Date('2026-12-31T12:00');
const annoBusta = computeAnnualGrossFromShifts(2026, TURNI, S, busta, oggi).total;
const annoSoglia = computeAnnualGrossFromShifts(2026, TURNI, S, soglia, oggi).total;
esito(annoSoglia > annoBusta, 'il reddito dell\'anno per la soglia la conta (per eccesso)',
  `${annoBusta} → ${annoSoglia}`);

console.log('\nSenza festivi le due mappe sono la stessa\n');

const feriali = TURNI.filter((t) => t.id !== FESTIVO).concat(turno('2026-12-10', '17:00', '22:00'));
const a = computePayByShift(feriali, S);
const b = payMapPerSoglia(feriali, S);
esito(JSON.stringify(a) === JSON.stringify(b), 'nessuna differenza, al centesimo');

console.log('');
if (falliti) {
  console.error(`${falliti} controlli non tornano.\n`);
  process.exit(1);
}
console.log('Tutti i controlli tornano.\n');
