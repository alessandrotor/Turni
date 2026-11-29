// Il valore che le sezioni di Impostazioni mostrano da chiuse
// (utils/riassunto-impostazioni.js). Non è un fatto di busta: è il controllo che
// la riga dica lo stesso dato del campo, compreso il caso che si confonde di
// più, il campo vuoto contro lo zero.
import {
  riassuntoPaga, riassuntoOrario, riassuntoContratto, riassuntoMaggiorazioni,
  riassuntoMensilita, riassuntoReddito, riassuntoNome,
} from '../src/utils/riassunto-impostazioni.js';

let rotti = 0;
const esito = (ok, cosa, visto = '') => {
  console.log(`  ${ok ? 'ok' : 'XX'}   ${cosa}${visto ? `  → ${visto}` : ''}`);
  if (!ok) rotti++;
};
console.log('Il valore delle sezioni chiuse di Impostazioni\n');

esito(riassuntoPaga({ hourlyRate: '9,42' }) === '9,42 €/h', 'la paga si legge con la virgola', riassuntoPaga({ hourlyRate: '9,42' }));
esito(riassuntoPaga({ hourlyRate: '' }) === 'da inserire', 'paga vuota: «da inserire», non «0 €/h»');
esito(riassuntoOrario({ expectedWeeklyHours: 24 }) === '24 h a settimana', 'ore settimanali');
esito(riassuntoOrario({ expectedWeeklyHours: 37.25 }) === '37,25 h a settimana', 'ore non tonde');
esito(riassuntoOrario({ onCall: true, expectedWeeklyHours: 40 }) === 'a chiamata', 'a chiamata le 40 h di default non si mostrano');
esito(riassuntoContratto({ ccnl: '' }) === 'da scegliere', 'senza contratto');
esito(riassuntoContratto({ ccnl: 'turismo' }, 'Turismo / Pubblici esercizi') === 'Turismo', 'il nome del contratto si accorcia', riassuntoContratto({ ccnl: 'turismo' }, 'Turismo / Pubblici esercizi'));
esito(riassuntoMaggiorazioni({ sundaySurchargePct: 20, overtimeSurchargePct: '30', holidaySurchargePct: 0, nightSurchargePct: 0 }) === 'dom. 20% +1', 'due maggiorazioni: la prima, e le altre contate');
esito(riassuntoMaggiorazioni({ sundaySurchargePct: 20, overtimeSurchargePct: 30, holidaySurchargePct: 20, nightSurchargePct: 25 }) === 'dom. 20% +3', 'quattro maggiorazioni', riassuntoMaggiorazioni({ sundaySurchargePct: 20, overtimeSurchargePct: 30, holidaySurchargePct: 20, nightSurchargePct: 25 }));
esito(riassuntoMaggiorazioni({}) === 'nessuna', 'nessuna maggiorazione');
esito(riassuntoMensilita({ hasTredicesima: true, hasQuattordicesima: true }) === '13ª e 14ª', 'tredicesima e quattordicesima');
esito(riassuntoMensilita({}) === 'nessuna', 'nessuna mensilità');
esito(riassuntoReddito({ priorTaxableIncome: '10200', priorIncomeMonth: '2026-10' }) === '10.200 € a ottobre', 'montante col mese', riassuntoReddito({ priorTaxableIncome: '10200', priorIncomeMonth: '2026-10' }));
esito(riassuntoReddito({ priorTaxableIncome: '', priorIncomeMonth: '2026-10' }) === '', 'senza montante la riga tace');
esito(riassuntoNome({ workerName: '  Rossi ' }) === 'Rossi', 'il nome nel tabellone');

console.log(rotti ? `\n${rotti} problema/i.` : '\nTutto torna.');
process.exit(rotti ? 1 : 0);
