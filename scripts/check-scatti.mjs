// RISCONTRO: gli orari vanno a scatti (utils/scatti.js).
//
//   node scripts/check-scatti.mjs
//
// DA DOVE VIENE. Dicembre 2026, chi mantiene il progetto: «gli scatti sono a 15 minuti, tutto si
// arrotonda ai 15 min». Nel calendario c'era un 10:00–11:50 seguito da 12:15–17:00: la pausa
// segnata a occhio. E sul suo tabellone «16,50» vuol dire 16 e mezza, mentre «Incolla turni»
// leggeva 16:50. Nessuna busta in gioco: è una regola su cosa si può scrivere.
import { scattoDedotto, scattoOrari, arrotondaOrario, turniFuoriScatto, turniAlloScatto, minutoScritto } from '../src/utils/scatti.js';
import { leggiTestoTurni } from '../src/utils/testo-turni.js';

let falliti = 0;
const esito = (ok, etichetta, dettaglio = '') => {
  if (!ok) falliti += 1;
  console.log(`  ${ok ? 'ok  ' : 'FALLITO'} ${etichetta}${dettaglio && !ok ? '  — ' + dettaglio : ''}`);
};
const turno = (date, startTime, endTime) => ({ id: `${date}-${startTime}`, date, startTime, endTime, breakMinutes: 0 });
const quarti = Array.from({ length: 10 }, (_, i) => turno(`2026-11-${String(i + 2).padStart(2, '0')}`, i % 2 ? '12:15' : '16:30', i % 2 ? '17:00' : '22:30'));

console.log('\nLo scatto: scelto, altrimenti dedotto dallo storico\n');
esito(scattoDedotto([]) === 1, 'senza storico gli orari restano liberi');
esito(scattoDedotto(quarti.slice(0, 3)) === 1, 'pochi turni non dicono niente');
esito(scattoDedotto(quarti) === 15, 'dieci turni al quarto d\'ora: 15');
esito(scattoDedotto([...quarti, turno('2026-12-14', '10:00', '11:50')]) === 15, 'un 11:50 su ventidue orari è un errore, non un\'abitudine');
const mezzore = quarti.map((t) => ({ ...t, startTime: '16:30', endTime: '22:00' }));
esito(scattoDedotto(mezzore) === 15, 'tutto su :00 e :30 dà 15, mai 30: un 12:15 non è impossibile, solo non capitato');
esito(scattoDedotto(quarti.map((t, i) => ({ ...t, endTime: `17:${String(i * 7 % 60).padStart(2, '0')}` }))) === 1, 'minuti sparsi: liberi');
esito(scattoOrari({ scattoOrari: 30 }, quarti) === 30, 'la scelta in Impostazioni vince sullo storico');
esito(scattoOrari({ scattoOrari: '' }, quarti) === 15, 'vuoto = dedotto');

console.log('\nArrotondare\n');
esito(arrotondaOrario('11:50', 15) === '11:45', '11:50 → 11:45');
esito(arrotondaOrario('12:08', 15) === '12:15', '12:08 → 12:15');
esito(arrotondaOrario('23:55', 15) === '00:00', '23:55 → 00:00, girando sulla mezzanotte');
esito(arrotondaOrario('11:50', 1) === '11:50', 'con gli orari liberi non cambia niente');
esito(arrotondaOrario('', 15) === '', 'un orario vuoto resta vuoto');

console.log('\nI turni già segnati\n');
const misti = [...quarti, turno('2026-12-14', '10:00', '11:50'), turno('2026-12-17', '12:15', '18:15')];
const fuori = turniFuoriScatto(misti, 15);
esito(fuori.length === 1 && fuori[0].endTime === '11:50', 'fuori scatto solo il 10:00–11:50');
const sistemati = turniAlloScatto(misti, 15);
esito(sistemati.length === 1 && sistemati[0].endTime === '11:45' && sistemati[0].id === fuori[0].id, 'sistemato a 11:45, stesso turno');

console.log('\nIncolla turni\n');
esito(minutoScritto(50, ',', 15) === 30 && minutoScritto(25, '.', 15) === 15 && minutoScritto(75, ',', 15) === 45, '«,50» «.25» «,75» sono frazioni d\'ora');
esito(minutoScritto(30, ',', 15) === 30, '«,30» resta 30: è già un quarto d\'ora');
esito(minutoScritto(50, ':', 15) === 50, '«:50» sono minuti, coi due punti');
esito(minutoScritto(50, ',', 1) === 50, 'senza scatti non si reinterpreta niente');
const oggi = new Date('2026-12-19T12:00');
const t1 = leggiTestoTurni('lun 14/12 10-11,50 12,15-17', { oggi, scatto: 15 }).turni;
esito(t1[0]?.endTime === '11:30' && t1[1]?.startTime === '12:15', '«10-11,50 12,15-17» → 10:00–11:30 e 12:15–17:00');
const l2 = leggiTestoTurni('lun 14/12 10:00-11:50', { oggi, scatto: 15 });
esito(l2.turni[0]?.endTime === '11:45' && l2.avvisi.some((a) => a.includes('11:50') && a.includes('11:45')), '«10:00-11:50» → 11:45, e l\'anteprima lo dice');
const l3 = leggiTestoTurni('lun 14/12 10:00-11:50', { oggi });
esito(l3.turni[0]?.endTime === '11:50' && l3.avvisi.length === 0, 'senza scatto come prima');

console.log('');
if (falliti) {
  console.error(`${falliti} controlli non tornano.\n`);
  process.exit(1);
}
console.log('Tutti i controlli tornano.\n');
