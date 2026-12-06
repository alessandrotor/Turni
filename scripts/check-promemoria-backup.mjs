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

import { turniScoperti, ricordareBackup, SOGLIA_BACKUP } from '../src/utils/promemoria-backup.js';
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
