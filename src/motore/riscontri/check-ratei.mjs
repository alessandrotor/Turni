// I ratei di 13ª e 14ª mese per mese, visti da oggi:
//
//   node src/motore/riscontri/check-ratei.mjs
//
// A dicembre il calendario mette la 13ª accanto ai turni, con dodici trattini:
// quali mesi l'hanno già maturata e quale sta maturando. Nasce da una domanda
// vera (30/11/2026): «perché mi dà già 1.193 € con una settimana di turni?».
// Erano 951 € di 13ª, già quasi tutta maturata da gennaio a novembre.
// Regola del CCNL, non di una busta: un mese matura con 15 giorni in forza.
// Quello che deve tornare: a periodo finito, i maturati sono gli stessi
// dodicesimi che il motore paga (`extraMonthAccrual`).

import { rateiMensilita } from '../mensilita.js';
import { extraMonthAccrual, lordoDelMese, monthlyBaseGross } from '../net.js';

let falliti = 0;
const esito = (ok, etichetta, dettaglio = '') => {
  if (!ok) falliti += 1;
  console.log(`  ${ok ? 'ok  ' : 'FALLITO'} ${etichetta}${dettaglio ? '  — ' + dettaglio : ''}`);
};
const stati = (r) => r.mesi.map((m) => m.stato[0]).join('');

// Senza data di assunzione: tutto l'anno matura.
let r = rateiMensilita('tredicesima', 2026, {}, new Date(2026, 11, 7));
esito(r.maturati === 11 && r.mesi[11].stato === 'in corso', '7 dicembre: gen–nov maturati, dicembre in corso', stati(r));
r = rateiMensilita('tredicesima', 2026, {}, new Date(2026, 11, 15));
esito(r.maturati === 12, '15 dicembre: 15 giorni in forza, dicembre maturato', stati(r));
r = rateiMensilita('tredicesima', 2026, {}, new Date(2026, 11, 14));
esito(r.maturati === 11, '14 dicembre: ancora in corso', stati(r));
r = rateiMensilita('tredicesima', 2026, {}, new Date(2026, 4, 20));
esito(r.maturati === 5 && r.mesi[5].stato === 'da maturare', '20 maggio: gen–mag maturati, giugno in poi da maturare', stati(r));

// Assunto il 20 giugno: giugno ha 11 giorni in forza e non matura.
const S = { hireDate: '2026-06-20' };
r = rateiMensilita('tredicesima', 2026, S, new Date(2027, 0, 10));
esito(r.maturati === extraMonthAccrual('tredicesima', 2026, S) * 12,
  'assunto il 20/6: a periodo finito i maturati sono i dodicesimi pagati', `${r.maturati} su 12, ${stati(r)}`);
esito(r.mesi[5].stato === 'non matura' && r.mesi[0].stato === 'non matura', 'gennaio–giugno non maturano');

// Assunto il 10 dicembre: dicembre in forza 22 giorni, matura dal 24.
const D = { hireDate: '2026-12-10' };
esito(rateiMensilita('tredicesima', 2026, D, new Date(2026, 11, 23)).mesi[11].stato === 'in corso', 'assunto il 10/12: il 23 non ancora');
esito(rateiMensilita('tredicesima', 2026, D, new Date(2026, 11, 24)).maturati === 1, 'assunto il 10/12: il 24 sì, un dodicesimo');

// La 14ª: periodo luglio–giugno, pagata a giugno.
r = rateiMensilita('quattordicesima', 2027, {}, new Date(2027, 5, 3));
esito(r.mesi[0].anno === 2026 && r.mesi[0].mese === 6 && r.maturati === 11 && r.mesi[11].stato === 'in corso',
  '14ª al 3 giugno 2027: lug 2026–mag 2027 maturati, giugno in corso', stati(r));
const H = { hireDate: '2025-12-29' };
r = rateiMensilita('quattordicesima', 2026, H, new Date(2026, 6, 1));
esito(r.maturati === extraMonthAccrual('quattordicesima', 2026, H) * 12 && r.maturati === 6,
  'assunto il 29/12/2025: 14ª di giugno 2026 = 6/12, come extraMonthAccrual');

// Il lordo del calendario a dicembre: senza mensilità + 13ª = lordo.
const imp = { hourlyRate: 9.218, expectedWeeklyHours: 24, ccnl: 'turismo', hasTredicesima: true, fixedMonthlyItems: [{ amount: 20 }] };
const l = lordoDelMese(225.84, 2026, 11, imp);
esito(Math.abs(l.senzaMensilita + l.extraMese - l.lordo) < 1e-9 && Math.abs(l.senzaMensilita - 245.84) < 1e-9,
  'dicembre: turni + voci fisse a parte, la 13ª sopra', `${l.senzaMensilita.toFixed(2)} + ${l.extraMese.toFixed(2)}`);
esito(Math.abs(l.extraMese - monthlyBaseGross(imp)) < 1e-9, 'la 13ª è una mensilità piena senza assunzione nell\'anno');
const n = lordoDelMese(300, 2026, 10, imp);
esito(n.senzaMensilita === n.lordo && n.extraMese === 0, 'novembre: niente mensilità, i due lordi coincidono');

if (falliti) { console.error(`\n${falliti} riscontri falliti`); process.exit(1); }
console.log('\nRatei: tutti tornano');
