// La festività che cade di DOMENICA, non lavorata: una giornata in più.
//
//   node scripts/check-festivita-domenica.mjs
//
// DA DOVE VIENE: busta Zucchetti di novembre 2026, CCNL Turismo, livello 5,
// part-time 60%, mensilizzato. Il 1° novembre 2026 (Ognissanti) è domenica e
// non è stato lavorato; la busta stampa «Festività non godute 1,00 GG» a
// 1/26 della paga mensile, IN PIÙ delle 103,20 ore della retribuzione.
// È la regola di legge (L. 260/1949 art. 5 c. 3): a chi è retribuito in
// misura fissa, per la festività che coincide con la domenica spetta
// «un'ulteriore retribuzione corrispondente all'aliquota giornaliera».
// Le altre festività non lavorate no: stanno già dentro il monte ore
// (busta di agosto 2026, Ferragosto di sabato: nessuna voce in più).
//
// IL 4 OTTOBRE 2026, domenica anche lui, NON contraddice: quel giorno era
// lavorato, e il festivo lavorato è un'altra regola (check-festivo-supplementare).
// E chi lavora a turni? Vale la domenica del calendario: la Cassazione la dà al
// lavoratore a retribuzione fissa che «in tali giorni riposi» (Cass. lav.
// 17543/2011), cioè quella domenica non ha lavorato. La festività che cade nel
// riposo di un altro giorno della settimana non la copre nessuna fonte trovata
// (dicembre 2026), quindi non si paga. Solo festività nazionali: non Pasqua,
// non il patrono (Cass. lav. 4772/2004).
//
// Senza la giornata, a novembre il lordo usciva 36,59 € sotto la busta e il
// reddito presunto dell'anno, che moltiplica il mese, 67 € sotto: 14.980 contro
// 15.047, cioè dall'altra parte dei 15.000, col tratt. integrativo che in busta
// non c'era.

import { computePayByShift, calcTotalPay, festivitaDomenica } from '../src/motore/pay.js';

let falliti = 0;
const esito = (ok, etichetta, dettaglio = '') => {
  if (!ok) falliti += 1;
  console.log(`  ${ok ? 'ok  ' : 'FALLITO'} ${etichetta}${dettaglio ? '  — ' + dettaglio : ''}`);
};
const cent = (x) => Math.round(x * 100) / 100;

const S = {
  hourlyRate: 9.21802, expectedWeeklyHours: 24, fullTimeWeeklyHours: 40, ccnl: 'turismo',
  overtimeSurchargePct: 30, holidaySurchargePct: 20, sundaySurchargePct: 10, periodoConteggio: 'calendario',
};
const GIORNATA_BUSTA = 36.59; // «Festività non godute» 1,00 GG, busta di novembre 2026
const festa = (date) => ({ id: `f-${date}`, date, type: 'festivita', durationMinutes: 240 });

console.log('\nQuale festività paga una giornata in più\n');
esito(cent(festivitaDomenica(festa('2026-11-01'), S)) === GIORNATA_BUSTA, '1° novembre 2026, domenica: 1/26 della paga mensile',
  `${cent(festivitaDomenica(festa('2026-11-01'), S))} €`);
esito(festivitaDomenica(festa('2026-08-15'), S) === 0, 'Ferragosto 2026, sabato: niente, è nel monte ore');
esito(festivitaDomenica(festa('2026-12-25'), S) === 0, 'Natale 2026, venerdì: niente');
esito(festivitaDomenica(festa('2026-11-08'), S) === 0, 'una domenica qualunque segnata come festività: niente, non è festa');
esito(festivitaDomenica(festa('2026-04-05'), S) === 0, 'Pasqua 2026: niente, non è una festività da pagare in più');
esito(festivitaDomenica(festa('2025-06-29'), { ...S, patronSaintDate: '06-29' }) === 0, 'il patrono di domenica: niente (Cass. 4772/2004)');
esito(festivitaDomenica(festa('2026-10-04'), S) > 0, '4 ottobre 2026 NON lavorato: sì, è nazionale dal 2026');
esito(festivitaDomenica({ id: 'l', date: '2026-10-04', startTime: '16:30', endTime: '22:30', breakMinutes: 0 }, S) === 0,
  '4 ottobre 2026 lavorato: non è questa regola');

console.log('\nNel lordo del mese, dai giorni segnati\n');
// Novembre 2026 ridotto all'osso: la festività e quattro settimane da 24 h e un lunedì: il monte ore è pieno.
const turni = [festa('2026-11-01')];
for (const g of [2, 3, 4, 9, 10, 11, 16, 17, 18, 23, 24, 25, 30]) {
  turni.push({ id: `l${g}`, date: `2026-11-${String(g).padStart(2, '0')}`, startTime: '10:00', endTime: '18:00', breakMinutes: 0 });
}
const senza = turni.filter((t) => t.type !== 'festivita');
const conF = calcTotalPay(turni, S, turni, computePayByShift(turni, S)).total;
const senF = calcTotalPay(senza, S, senza, computePayByShift(senza, S)).total;
esito(cent(conF - senF) === GIORNATA_BUSTA, 'la festività segnata aggiunge la giornata al mese', `${cent(conF - senF)} €`);
esito(cent(senF) === cent(9.21802 * 103.2), 'senza, il mese resta il monte ore', `${cent(senF)} €`);
const orario = { ...S, ccnl: 'nessuno', periodoConteggio: undefined };
const p = computePayByShift([festa('2026-11-01')], orario)['f-2026-11-01'];
esito(p && cent(p.base) === cent(4 * 9.21802), 'chi è pagato a ore: le sole ore della giornata, niente aliquota in più',
  p ? `${cent(p.base)} €` : 'manca');

console.log();
if (falliti) {
  console.error(`${falliti} caso/i non tornano.`);
  process.exit(1);
}
console.log('Tutti i casi tornano.');
