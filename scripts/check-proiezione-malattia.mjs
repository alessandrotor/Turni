// La malattia non pagata del mese in corso abbassa la stima dell'anno.
//
//   node scripts/check-proiezione-malattia.mjs
//
// DA DOVE VIENE: 10/12/2026, chi mantiene il progetto chiede «e se domani e
// dopodomani fossi in malattia, senza paga?». Segnati i due giorni come
// malattia, la stima dell'anno non si muoveva di un euro: la copertura del mese
// in corso (`giaCoperto`) contava il PAGATO della malattia, zero in carenza, e
// il resto del mese «da contratto» ripagava proprio quelle ore. In busta invece
// la carenza non pagata è un mancato guadagno (un mese sul datore attuale la
// mostra come storno).
//
// Quanto della malattia si prende NON lo decide l'app: lo decidono CCNL o
// azienda, ed è nelle impostazioni della malattia (non verificate su nessuna
// busta, e Impostazioni lo dice). Qui si verifica solo che la stima segua
// quelle impostazioni: malattia non pagata → la stima scende di quelle ore;
// malattia pagata → non si muove; ferie → non si muove.

import { computePayByShift } from '../src/motore/pay.js';
import { computeAnnualGrossFromShifts, projectAnnualIncome } from '../src/motore/net.js';

let falliti = 0;
const esito = (ok, etichetta, dettaglio = '') => {
  if (!ok) falliti += 1;
  console.log(`  ${ok ? 'ok  ' : 'FALLITO'} ${etichetta}${dettaglio ? '  — ' + dettaglio : ''}`);
};
const cent = (x) => Math.round(x * 100) / 100;

const S = {
  hourlyRate: 9.21802, expectedWeeklyHours: 24, fullTimeWeeklyHours: 40, ccnl: 'turismo',
  overtimeSurchargePct: 30, periodoConteggio: 'calendario', hasTredicesima: false, hasQuattordicesima: false,
};
const oggi = new Date(2026, 11, 10, 12);
const lavoro = (d) => ({ id: `l${d}`, date: `2026-12-${d}`, startTime: '10:00', endTime: '16:00', breakMinutes: 0 });
const base = ['01', '02', '04', '07', '08'].map(lavoro).filter((t) => t.date !== '2026-12-08');
const stima = (turni, s = S) => {
  const pm = computePayByShift(turni, s, { oggi });
  const a = computeAnnualGrossFromShifts(2026, turni, s, pm, oggi);
  return projectAnnualIncome(a.total, a.extras, s, 2026, { oggi, coperto: a.coperto }).value;
};
const sei = 6 * S.hourlyRate;
const giorno = (tipo) => ({ id: `x-${tipo}`, date: '2026-12-11', type: tipo, durationMinutes: 360 });

const prima = stima(base);
const malattia = stima([...base, giorno('malattia')]);
esito(cent(prima - malattia) === cent(sei), 'malattia in carenza non pagata: la stima scende delle sue ore', `−${cent(prima - malattia)} €`);
const pagata = { ...S, malattiaCarenzaPct: 100 };
esito(cent(stima(base, pagata) - stima([...base, giorno('malattia')], pagata)) === 0, 'carenza pagata dall\'azienda (impostazione): la stima non si muove');
const meta = { ...S, malattiaCarenzaPct: 50 };
esito(cent(stima(base, meta) - stima([...base, giorno('malattia')], meta)) === cent(sei / 2), 'pagata a metà: scende di metà', `−${cent(stima(base, meta) - stima([...base, giorno('malattia')], meta))} €`);
esito(cent(prima - stima([...base, giorno('ferie')])) === 0, 'un giorno di ferie: la stima non si muove');
esito(cent(prima - stima([...base, lavoro('11')])) === 0, 'un turno dentro le 24 della settimana: la stima non si muove');

console.log();
if (falliti) { console.error(`${falliti} caso/i non tornano.`); process.exit(1); }
console.log('Tutti i casi tornano.');
