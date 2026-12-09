// Il festivo LAVORATO del mensilizzato non copre la mensilità: le sta sopra.
//
//   node src/motore/riscontri/check-copertura-festivo.mjs
//
// PERCHÉ ESISTE
// A mese in corso la previsione di fine anno è «maturato + il resto del mese da
// contratto», e le ore ordinarie già segnate coprono una parte di quel resto
// (`giaCoperto`). Ma sul mensilizzato il festivo lavorato è pagato FUORI dal monte
// ore (`quotaOrdinaria` in pay.js): contarlo come copertura toglieva dal resto del
// mese proprio le sue ore. Dicembre 2026, Turismo part-time: 5 h lavorate l'8
// dicembre, previsione 46 € sotto il mese chiuso, e lo scalino diceva «~5 h» quando
// ne restavano 2.
//
// La regola, detta come la si può controllare: a mese in corso, sotto il monte ore,
//  - un turno ORDINARIO in più non sposta la previsione (il contratto c'era già);
//  - un turno FESTIVO in più la sposta di tutto il suo lordo, non della sola
//    maggiorazione;
// e quando il mese si chiude coi turni che lo riempiono, la previsione fatta a metà
// mese è quella del mese chiuso.

import { computePayByShift, lordoTurno } from '../pay.js';
import { computeAnnualGrossFromShifts, projectAnnualIncome } from '../net.js';

let falliti = 0;
const esito = (ok, etichetta, dettaglio = '') => {
  if (!ok) falliti += 1;
  console.log(`  ${ok ? 'ok  ' : 'FALLITO'} ${etichetta}${dettaglio ? '  — ' + dettaglio : ''}`);
};

const S = {
  ccnl: 'turismo', expectedWeeklyHours: 24, hourlyRate: 9.218, overtimeSurchargePct: 30,
  holidaySurchargePct: 20, periodoConteggio: 'calendario', hasTredicesima: true, hasQuattordicesima: true,
  hireDate: '2025-01-01',
};
const t = (id, date, da, a) => ({ id, date, startTime: da, endTime: a, breakMinutes: 0 });
const previsione = (turni, oggi) => {
  const pm = computePayByShift(turni, S, { oggi });
  const ag = computeAnnualGrossFromShifts(2026, turni, S, pm, oggi);
  return { valore: projectAnnualIncome(ag.total, ag.extras, S, 2026, { oggi, coperto: ag.coperto }).value, pm };
};

console.log('');
console.log('Il festivo lavorato e il resto del mese');
console.log('');

const oggi = new Date(2026, 11, 9, 12);
// Inizio dicembre a 4 h al giorno: 20 h, ben sotto le 103,2 del monte.
const base = ['01', '02', '03', '04', '05'].map((g) => t('d' + g, `2026-12-${g}`, '10:00', '14:00'));
const p0 = previsione(base, oggi).valore;

const ordinario = t('o07', '2026-12-07', '10:00', '15:00');
const p1 = previsione([...base, ordinario], oggi).valore;
esito(Math.abs(p1 - p0) < 0.01, 'un turno ordinario sotto il monte non sposta la previsione', `${(p1 - p0).toFixed(2)} €`);

const festivo = t('f08', '2026-12-08', '10:00', '15:00'); // Immacolata
const r2 = previsione([...base, festivo], oggi);
const lordoFestivo = lordoTurno(r2.pm[festivo.id]);
esito(lordoFestivo > 5 * 9.218, 'il festivo lavorato ha la paga intera più la maggiorazione', `${lordoFestivo.toFixed(2)} €`);
esito(Math.abs(r2.valore - p0 - lordoFestivo) < 0.01, 'un turno festivo sposta la previsione di tutto il suo lordo',
  `${(r2.valore - p0).toFixed(2)} contro ${lordoFestivo.toFixed(2)}`);

// Il mese chiuso: gli stessi turni più quanti bastano a riempire il monte, senza
// supplementari (4 h dal lunedì al sabato, mai oltre le 24 a settimana), con
// Natale e S. Stefano segnati come festività: 96 h lavorate più 8 di festività.
const resto = [
  { id: 'n25', date: '2026-12-25', type: 'festivita', durationMinutes: 240 },
  { id: 'n26', date: '2026-12-26', type: 'festivita', durationMinutes: 240 },
];
for (let g = 7; g <= 31; g++) {
  const d = new Date(2026, 11, g);
  if (d.getDay() === 0 || [8, 25, 26].includes(g)) continue;
  resto.push(t('r' + g, `2026-12-${String(g).padStart(2, '0')}`, '10:00', '14:00'));
}
const pieno = [...base, festivo, ...resto];
const chiuso = previsione(pieno, new Date(2027, 0, 2, 12)).valore;
esito(Math.abs(r2.valore - chiuso) < 0.5, 'a metà mese la previsione è quella del mese chiuso',
  `${r2.valore.toFixed(2)} contro ${chiuso.toFixed(2)}`);

console.log('');
if (falliti) { console.log(`${falliti} riscontri falliti`); process.exit(1); }
console.log('Tutti i riscontri tornano.');
