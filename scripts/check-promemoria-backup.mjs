// Riscontro del promemoria del backup (dicembre 2026, A5 del piano):
//
//   node scripts/check-promemoria-backup.mjs
//
// PERCHÉ ESISTE
// Il backup è la sola copia dei turni fuori dal telefono, e nessuno se ne
// ricorda finché non serve. Il promemoria deve nascere dai DATI (turni che non
// stanno in nessun backup), mai da un timer né all'apertura; un «non adesso»
// deve durare finché non c'è di nuovo qualcosa di nuovo da perdere; e fra gli
// avvisi in alto deve stare dietro a chi non si recupera.

import { turniScoperti, ricordareBackup, SOGLIA_BACKUP, fotografiaBackup, modificheScoperte } from '../src/utils/promemoria-backup.js';
import { chiParlaInAlto } from '../src/utils/installazione.js';

let falliti = 0;
const esito = (ok, etichetta, dettaglio = '') => {
  if (!ok) falliti += 1;
  console.log(`  ${ok ? 'ok  ' : 'FALLITO'} ${etichetta}${dettaglio ? '  — ' + dettaglio : ''}`);
};
const id = (n, da = 0) => Array.from({ length: n }, (_, i) => `t${da + i}`);

console.log('\nQuali turni sono scoperti\n');
esito(turniScoperti(id(30), null) === 30, 'senza backup: tutti');
esito(turniScoperti(id(30), { id: id(25) }) === 5, 'dopo un backup: solo quelli aggiunti dopo');
esito(turniScoperti(id(30), { id: id(40) }) === 0, 'turni cancellati dopo il backup: non contano');
esito(turniScoperti(id(10), { id: 'rotto' }) === 10, 'un backup registrato male: come se non ci fosse', 'meglio parlare che tacere');

console.log('\nTurni corretti e impostazioni cambiate\n');
const T = { a: { id: 'a', date: '2026-12-01', startTime: '10:00', endTime: '14:00', note: '' }, b: { id: 'b', date: '2026-12-02', startTime: '10:00', endTime: '14:00' } };
const I = { hourlyRate: 9, ccnl: 'turismo' };
const F = JSON.parse(JSON.stringify(fotografiaBackup({ turni: T, impostazioni: I }, '2026-12-03')));
const quanto = (turni, impostazioni, f = F) => modificheScoperte({ turni, impostazioni }, f);
esito(quanto(T, I).totale === 0, 'appena fatto il backup: niente da salvare');
esito(quanto({ ...T, a: { ...T.a, endTime: '15:00' } }, I).corretti === 1, 'un turno corretto conta');
esito(quanto(T, { ...I, hourlyRate: 10 }).impostazioni === 1, 'un\'impostazione cambiata conta');
esito(quanto(T, { hourlyRate: 9 }).impostazioni === 1, 'e anche una tolta');
esito(quanto({ ...T, a: { endTime: '14:00', startTime: '10:00', date: '2026-12-01', id: 'a' } }, { ...I, nuova: '', altra: [] }).totale === 0, 'ordine dei campi e valori vuoti non contano', 'un aggiornamento dell\'app non è una modifica');
esito(quanto(T, { hourlyRate: 1 }, { id: ['a'] }).totale === 1, 'un backup di prima, senza impronte: solo i turni nuovi');

console.log('\nQuando parlare\n');
esito(!ricordareBackup({ scoperti: 0 }), 'app vuota: niente', 'all\'apertura non si chiede niente');
esito(!ricordareBackup({ scoperti: SOGLIA_BACKUP - 1 }), `sotto i ${SOGLIA_BACKUP} turni scoperti: niente`);
esito(ricordareBackup({ scoperti: SOGLIA_BACKUP }), `da ${SOGLIA_BACKUP} turni scoperti: sì`);
esito(!ricordareBackup({ scoperti: SOGLIA_BACKUP + 5, rinviatoA: SOGLIA_BACKUP }), '«non adesso» dura', 'cinque turni dopo tace ancora');
esito(ricordareBackup({ scoperti: 2 * SOGLIA_BACKUP, rinviatoA: SOGLIA_BACKUP }), `e torna dopo altri ${SOGLIA_BACKUP} turni`);

console.log('\nChi parla in alto\n');
esito(chiParlaInAlto({ installaIOS: true, backup: true }) === 'installa', 'l\'avviso iOS batte il backup', 'Safari cancella da solo');
esito(chiParlaInAlto({ promemoria: true, backup: true }) === 'promemoria', 'la configurazione che manca batte il backup');
esito(chiParlaInAlto({ backup: true }) === 'backup', 'da solo, il backup parla');
esito(chiParlaInAlto({ strisciaInBasso: true, backup: true }) === null, 'con la striscia in basso tace');

console.log('');
if (falliti) { console.log(`${falliti} FALLITI`); process.exit(1); }
console.log('Tutto torna.');
