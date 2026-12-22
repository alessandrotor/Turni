// Le ore settimanali cambiano: cosa si salva, e quando si chiede «da quando?».
//
//   node scripts/check-ore-nel-tempo.mjs
//
// PERCHÉ ESISTE: fino a dicembre 2026 passare da 24 a 30 ore riscriveva i mesi chiusi.
// Ora restano fermi, e la domanda arriva DOPO il salvataggio, solo se c'è un passato.
import { cambiaOre, fineDelMese, fineMeseScorso } from '../src/utils/ore-nel-tempo.js';

let falliti = 0;
const esito = (ok, e) => { if (!ok) falliti += 1; console.log(`  ${ok ? 'ok  ' : 'FALLITO'} ${e}`); };
const oggi = new Date(2026, 11, 22);
const turni = [{ date: '2026-09-10' }, { date: '2026-12-10' }];

const c = cambiaOre({ prima: 24, dopo: 30, turni, oggi });
esito(c.chiedere === '2026-11-30' && c.storia.length === 1 && c.storia[0].hours === 24, 'cambio con mesi segnati: 24 fino a novembre, e si chiede');
esito(cambiaOre({ prima: 24, dopo: 30, turni: [{ date: '2026-12-10' }], oggi }).chiedere === null, 'solo turni di questo mese: niente da chiedere');
esito(cambiaOre({ prima: 0, dopo: 30, turni, oggi }).storia.length === 0, 'il primo valore scritto non è un cambio');
esito(cambiaOre({ prima: 24, dopo: 24, turni, oggi }).chiedere === null, 'salvare senza cambiare non chiede');
const due = cambiaOre({ prima: 30, dopo: 32, storia: c.storia, turni, oggi });
esito(due.chiedere === null && due.storia.length === 1 && due.storia[0].hours === 24, 'secondo cambio nello stesso mese: le 30 non sono mai valse');
esito(cambiaOre({ prima: 30, dopo: 24, storia: c.storia, turni, oggi }).storia.length === 0, 'tornare a 24 toglie la riga');
esito(fineDelMese('2028-02') === '2028-02-29' && fineDelMese('') === '', 'fine del mese, bisestile compreso');
esito(fineMeseScorso(new Date(2027, 0, 5)) === '2026-12-31', 'a gennaio il mese scorso è dicembre');

console.log(falliti ? `\n${falliti} FALLITI` : '\nTutto torna.');
process.exit(falliti ? 1 : 0);
