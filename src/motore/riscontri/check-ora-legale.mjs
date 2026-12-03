// Le ore della notte del cambio d'ora, da eseguire con:
//
//   node src/motore/riscontri/check-ora-legale.mjs
//
// DA DOVE VIENE LA REGOLA. Non da una busta: nessuna di quelle in archivio ha un
// turno nella notte del cambio. La decisione è di chi mantiene il progetto
// (29/11/2026): si pagano le ore lavorate DAVVERO. L'ultima domenica di ottobre
// l'orologio torna dalle 03:00 alle 02:00, e chi fa 22–06 lavora 9 ore; l'ultima
// domenica di marzo salta dalle 02:00 alle 03:00, e ne lavora 7. Prima l'app
// contava gli orari scritti: 8 ore tutte e due le volte. I giorni sono quelli
// della regola europea (Italia dal 1996), calcolati, non letti dal fuso del
// telefono — e lo prova la seconda parte, che rigira tutto con un altro fuso.
//
// Se una busta con una di queste notti dicesse altrimenti, vince la busta.

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { giorniCambioOra, minutiVeri, scartoCambioOra } from '../date.js';
import { calcShiftMinutes } from '../pay.js';
import { minutiNotturni } from '../notturno.js';

let falliti = 0;
let totale = 0;
const verifica = (titolo, avuto, atteso) => {
  totale++;
  const ok = JSON.stringify(avuto) === JSON.stringify(atteso);
  if (!ok) falliti++;
  console.log(`${ok ? '  ok' : 'FAIL'}  ${titolo.padEnd(58)} atteso ${JSON.stringify(atteso)} → ${JSON.stringify(avuto)}`);
};

console.log(`\nI giorni del cambio (fuso del processo: ${process.env.TZ || 'di sistema'})\n`);
verifica('2026: 29 marzo e 25 ottobre', giorniCambioOra(2026), { marzo: '2026-03-29', ottobre: '2026-10-25' });
verifica('2027: 28 marzo e 31 ottobre', giorniCambioOra(2027), { marzo: '2027-03-28', ottobre: '2027-10-31' });
verifica('2028 (bisestile): 26 marzo e 29 ottobre', giorniCambioOra(2028), { marzo: '2028-03-26', ottobre: '2028-10-29' });

console.log('\nOttobre: l\'ora 02–03 si ripete\n');
verifica('sabato 24/10 22:00–06:00 → 9 ore', minutiVeri('2026-10-24', '22:00', '06:00'), 540);
verifica('domenica 25/10 00:00–06:00 → 7 ore', minutiVeri('2026-10-25', '00:00', '06:00'), 420);
verifica('domenica 25/10 01:00–04:00 → 4 ore', minutiVeri('2026-10-25', '01:00', '04:00'), 240);
verifica('domenica 25/10 03:00–08:00: dopo il cambio, 5 ore', minutiVeri('2026-10-25', '03:00', '08:00'), 300);
verifica('sabato 24/10 18:00–24:00: prima del cambio, 6 ore', minutiVeri('2026-10-24', '18:00', '00:00'), 360);
verifica('domenica 25/10 22:00–06:00: il cambio è passato', minutiVeri('2026-10-25', '22:00', '06:00'), 480);

console.log('\nMarzo: l\'ora 02–03 non esiste\n');
verifica('sabato 28/03 22:00–06:00 → 7 ore', minutiVeri('2026-03-28', '22:00', '06:00'), 420);
verifica('domenica 29/03 00:00–06:00 → 5 ore', minutiVeri('2026-03-29', '00:00', '06:00'), 300);
verifica('domenica 29/03 08:00–16:00: di giorno non cambia niente', minutiVeri('2026-03-29', '08:00', '16:00'), 480);

console.log('\nGli altri giorni restano come prima\n');
verifica('venerdì 23/10 22:00–06:00 → 8 ore', minutiVeri('2026-10-23', '22:00', '06:00'), 480);
verifica('data assente: orari scritti', minutiVeri(undefined, '22:00', '06:00'), 480);
verifica('orario illeggibile: zero, come prima', minutiVeri('2026-10-24', '', '06:00'), 0);
verifica('scarto su un turno di giorno', scartoCambioOra('2026-10-25', 600, 900), 0);

console.log('\nLa paga e il notturno seguono\n');
verifica('calcShiftMinutes 24/10 22–06, pausa 30 → 510', calcShiftMinutes({ date: '2026-10-24', startTime: '22:00', endTime: '06:00', breakMinutes: 30 }), 510);
verifica('calcShiftMinutes 28/03 22–06 → 420', calcShiftMinutes({ date: '2026-03-28', startTime: '22:00', endTime: '06:00' }), 420);
verifica('notturno 24/10 22–06, fascia 22–06 → 9 ore', minutiNotturni({ date: '2026-10-24', startTime: '22:00', endTime: '06:00' }, { nightStart: '22:00', nightEnd: '06:00' }), 540);
verifica('notturno 28/03 22–06, fascia 22–06 → 7 ore', minutiNotturni({ date: '2026-03-28', startTime: '22:00', endTime: '06:00' }, { nightStart: '22:00', nightEnd: '06:00' }), 420);
verifica('notturno 25/10 00–06, fascia 03:30–06 → non tocca l\'ora ripetuta', minutiNotturni({ date: '2026-10-25', startTime: '00:00', endTime: '06:00' }, { nightStart: '03:30', nightEnd: '06:00' }), 150);

// Un telefono con un altro fuso (o un server in UTC) non deve cambiare la busta.
if (!process.env.FUSO_RIPETUTO) {
  for (const tz of ['UTC', 'America/New_York', 'Asia/Tokyo']) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, TZ: tz, FUSO_RIPETUTO: '1' }, encoding: 'utf8' });
    totale++;
    if (r.status !== 0) { falliti++; console.log(`FAIL  con il fuso ${tz}\n${r.stdout}`); } else console.log(`  ok  con il fuso ${tz}: stessi risultati`);
  }
}

console.log(`\n${totale - falliti}/${totale} riscontri sul cambio dell'ora tornano.`);
process.exit(falliti ? 1 : 0);
