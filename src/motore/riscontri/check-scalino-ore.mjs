// Lo scalino dei 15.000 in ORE (`scalinoInOre`), quello che il riquadro del
// tratt. integrativo disegna da dicembre 2026.
//
//   node src/motore/riscontri/check-scalino-ore.mjs
//
// PERCHÉ ESISTE
// La domanda di chi lavora non è «quanti euro mancano» ma «quanti turni posso
// ancora fare, e quanti me ne servono per uscirne». Le ore devono dire la
// stessa cosa delle cifre che stanno accanto: le ore sotto la soglia sono le
// stesse di «ancora ~N ore» (`calcBonusMargin`), il pareggio è quello di
// `costoSoglia`, la caduta disegnata è `perditaMax`. Se una di queste
// divergesse, il disegno e la scritta direbbero due cose.

import { calcBonusMargin } from '../bonus.js';
import { costoSoglia, mancaAlPareggio } from '../restituzione.js';
import { scalinoInOre, lordoOraInPiu, scalinoInLordo, oreAncora } from '../scalino-ore.js';
import { computePayByShift } from '../pay.js';
import { computeAnnualGrossFromShifts, projectAnnualIncome } from '../net.js';

let falliti = 0;
const esito = (ok, etichetta, dettaglio = '') => {
  if (!ok) falliti += 1;
  console.log(`  ${ok ? 'ok  ' : 'FALLITO'} ${etichetta}${dettaglio ? '  — ' + dettaglio : ''}`);
};

const PROFILI = [
  ['Turismo PT 60%', { ccnl: 'turismo', expectedWeeklyHours: 24, hourlyRate: 9.218, overtimeSurchargePct: 30 }],
  ['Commercio FT', { ccnl: 'commercio', expectedWeeklyHours: 40, hourlyRate: 9.5, overtimeSurchargePct: 15, addRegionalePct: 1.73, addComunalePct: 0.8 }],
];

console.log('');
console.log('Lo scalino in ore');
console.log('');

for (const [nome, S] of PROFILI) {
  const c = costoSoglia(S);
  const ora = lordoOraInPiu(S);

  // Sotto la soglia, a 70 € di lordo.
  const g = c.tetto - 70;
  const s = scalinoInOre(g, S, c);
  esito(s && s.oreSoglia === calcBonusMargin(g, S).oreResidue,
    `${nome}: ore sotto la soglia = «ancora ~N ore»`, `${s?.oreSoglia} contro ${calcBonusMargin(g, S).oreResidue}`);
  esito(s && s.orePari * ora >= c.pareggio - g && (s.orePari - 1) * ora < c.pareggio - g,
    `${nome}: ore per il pari = le prime che arrivano a \`pareggio\``, `${s?.orePari} h`);
  const prima = s.punti.find((p) => Math.abs(p.ore - s.xSoglia) < 1e-9);
  const dopo = s.punti.find((p) => p.ore > s.xSoglia + 1e-9);
  esito(Math.abs(prima.netto - s.livelloPari) < 0.01, `${nome}: alla soglia il netto è il livello del pari`);
  esito(Math.abs((prima.netto - dopo.netto) - c.perditaMax) < 1.5,
    `${nome}: la caduta disegnata è \`perditaMax\``, `${(prima.netto - dopo.netto).toFixed(2)} contro ${c.perditaMax}`);
  const buca = s.punti.filter((p) => p.ore > s.xSoglia + 1e-9 && p.ore < s.xPari - 1e-9);
  const fuori = s.punti.filter((p) => p.ore >= s.xPari);
  esito(buca.length > 0 && buca.every((p) => p.netto < s.livelloPari), `${nome}: nella buca si sta sotto il pari`);
  esito(fuori.length > 1 && fuori.every((p, i) => p.netto >= s.livelloPari - 0.01 && (i === 0 || p.netto >= fuori[i - 1].netto)),
    `${nome}: dal pari in poi si sta meglio, e sempre di più`);

  // Ora per ora: la stessa curva, un'ora intera alla volta, rispetto a oggi.
  const opo = s.oraPerOra;
  esito(opo.length >= s.orePari && opo.every((r, i) => r.ore === i + 1),
    `${nome}: ora per ora, da 1 fino almeno al pari`, `${opo.length} righe`);
  const alla = opo[s.oreSoglia - 1].netto;
  esito(opo.slice(0, s.oreSoglia).every((r) => r.netto > 0) && opo[s.oreSoglia].netto < 0
    && opo[s.orePari - 1].netto >= alla,
    `${nome}: ora per ora, si guadagna fino alla soglia, si cade, e al pari si torna dov'eri alla soglia`);

  // Le barre della perdita: dalla prima ora oltre la soglia, tutte sotto zero
  // (si perde rispetto a fermarsi alla soglia), sempre meno, fino al pari.
  const pop = s.perditaOraPerOra;
  esito(pop[0].ore === s.oreSoglia + 1 && pop[0].netto < 0 && pop[0].netto >= -c.perditaMax - 1
    && pop.every((r, i) => i === 0 || (r.ore === pop[i - 1].ore + 1 && r.netto >= pop[i - 1].netto))
    && pop.filter((r) => r.ore < s.xPari).every((r) => r.netto < 0)
    && pop.find((r) => r.ore === s.orePari).netto >= -0.5,
    `${nome}: perdita ora per ora, dalla soglia sempre meno fino al pari`, `${pop[0].netto} € → ${pop.at(-1).netto} €`);

  // Dentro la buca: niente ore sotto la soglia, il pari coincide con `mancaAlPareggio`.
  const d = c.tetto + 50;
  const sd = scalinoInOre(d, S, c);
  esito(sd && sd.oreSoglia === 0 && sd.orePari === Math.ceil(mancaAlPareggio(d, S, c) / ora - 0.02),
    `${nome}: dentro la buca, solo le ore per il pari`, `${sd?.orePari} h`);
  esito(sd.perditaOraPerOra[0].ore === 0 && sd.perditaOraPerOra[0].netto < 0,
    `${nome}: dentro la buca, le barre partono da oggi`);

  // Oltre il pareggio, o senza paga: niente da disegnare.
  esito(scalinoInOre(c.pareggio + 10, S, c) === null, `${nome}: oltre il pari non c'è scalino`);
  esito(scalinoInOre(g, { ...S, hourlyRate: 0 }) === null, `${nome}: senza paga oraria non si dicono ore`);
}

// Lo stesso scalino in lordo, per «Ci perdo?».
console.log('');
console.log('Lo scalino in lordo (Ci perdo?)');
console.log('');
for (const [nome, S] of PROFILI) {
  const c = costoSoglia(S);
  const L = scalinoInLordo(c.tetto + 100, S, c);
  const al = (x) => L.punti.find((p) => p.lordo === x);
  esito(al(c.tetto).netto === 0, `${nome}: la curva parte dal netto al tetto`);
  esito(Math.abs(-al(c.tetto + 1).netto - c.perditaMax) < 1, `${nome}: la caduta è \`perditaMax\``, `${al(c.tetto + 1).netto}`);
  esito(al(c.pareggio).netto >= 0 && L.punti.filter((p) => p.lordo > c.tetto && p.lordo < c.pareggio).every((p) => p.netto < 0),
    `${nome}: sotto lo zero solo fra tetto e pareggio`);
  esito(L.fuori === null && L.tu.lordo === c.tetto + 100, `${nome}: chi è nello scalino ci sta dentro`);
  const lontano = scalinoInLordo(c.pareggio + 3000, S, c);
  esito(lontano.fuori === 'dopo' && lontano.tu.lordo === lontano.a, `${nome}: chi è lontano si segna sul bordo`);
}

// «Puoi lavorare ancora ~N h» (`oreAncora`): lo spazio sotto le 24 di ogni settimana
// fino al 31 dicembre, più il margine. Il caso che conta è quello vero di dicembre
// 2026: un montante a fine novembre che lascia poco margine, le settimane di
// dicembre segnate, l'ultima vuota. Riempire le ore restanti come dice il totale
// (fino alle 24 e il margine nell'ultima settimana) resta sotto la soglia A MESE
// CHIUSO; un quarto d'ora oltre il margine la supera.
console.log('');
console.log('Le ore che restano (oreAncora)');
console.log('');
{
  const S = { ccnl: 'turismo', expectedWeeklyHours: 24, hourlyRate: 9.218, overtimeSurchargePct: 30,
    holidaySurchargePct: 20, periodoConteggio: 'calendario', hasTredicesima: true, hasQuattordicesima: true,
    hireDate: '2025-01-01', priorTaxableIncome: 14610, priorIncomeDate: '2026-11-30' };
  const t = (id, date, ore) => ({ id, date, startTime: '09:00', endTime: `${String(9 + Math.floor(ore)).padStart(2, '0')}:${String(Math.round((ore % 1) * 60)).padStart(2, '0')}`, breakMinutes: 0 });
  const dic = [];
  // 1-6 a 24 h, 7-13 a 24 h più l'Immacolata lavorata, 14-20 e 21-27 a 24 h con
  // Natale e S. Stefano come festività; 28-31 vuota.
  const giorni = { 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 4, 7: 6, 9: 6, 10: 6, 11: 6, 8: 5, 14: 6, 15: 6, 16: 6, 17: 6,
    21: 6, 22: 6, 23: 6, 24: 6 };
  for (const [g, o] of Object.entries(giorni)) dic.push(t('d' + g, `2026-12-${String(g).padStart(2, '0')}`, o));
  dic.push({ id: 'n25', date: '2026-12-25', type: 'festivita', durationMinutes: 240 }, { id: 'n26', date: '2026-12-26', type: 'festivita', durationMinutes: 240 });
  const anno = (turni, oggi) => {
    const pm = computePayByShift(turni, S, { oggi });
    const ag = computeAnnualGrossFromShifts(2026, turni, S, pm, oggi);
    return projectAnnualIncome(ag.total, ag.extras, S, 2026, { oggi, coperto: ag.coperto }).value;
  };
  const oggi = new Date(2026, 11, 9, 12);
  const c = costoSoglia(S);
  const s = scalinoInOre(anno(dic, oggi), S, c, { turni: dic, oggi });
  const a = s?.ancora;
  esito(a && a.margine === s.xSoglia && Math.abs(a.ore - (24 + s.xSoglia)) < 1e-9,
    'il totale è lo spazio delle settimane (24 h nell\'ultima) più il margine', a ? `${a.ore.toFixed(2)} h, margine ${a.margine.toFixed(2)}` : 'nessun totale');
  esito(a && a.margine > 0.5 && a.margine < 4, 'il caso di prova sta vicino alla soglia', a ? `${a.margine.toFixed(2)} h` : '');
  const ultima = (ore) => ['28', '29', '30', '31'].map((g, i) => t('u' + g, `2026-12-${g}`, i < 3 ? 6 : ore - 18));
  const chiuso = new Date(2027, 0, 2, 12);
  const q = Math.floor(a.margine * 4) / 4;
  esito(anno([...dic, ...ultima(24 + q)], chiuso) <= c.tetto, 'fatte le ore del totale, a mese chiuso si resta sotto la soglia');
  esito(anno([...dic, ...ultima(24 + q + 0.25)], chiuso) > c.tetto, 'un quarto d\'ora oltre il margine, la soglia si supera');
  // Togliere 3 h a una settimana piena dà 3 h di spazio in più; il festivo lavorato e
  // le festività non lo tolgono.
  const meno = dic.map((x) => (x.id === 'd14' ? t('d14', x.date, 3) : x));
  esito(Math.abs(oreAncora(meno, S, oggi, 0).ore - oreAncora(dic, S, oggi, 0).ore - 3) < 1e-9,
    'tre ore tolte a una settimana piena sono tre ore di spazio');
  esito(oreAncora(dic.filter((x) => x.id !== 'd8' && x.type !== 'festivita'), S, oggi, 0).ore === oreAncora(dic, S, oggi, 0).ore,
    'il festivo lavorato e le festività non riempiono la settimana');
  esito(oreAncora(dic, { ...S, onCall: true }, oggi, 1) === null, 'a chiamata non si dà un totale');
}

console.log('');
if (falliti) { console.log(`${falliti} FALLITI`); process.exit(1); }
console.log('Tutto torna.');
