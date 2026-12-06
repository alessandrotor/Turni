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
import { scalinoInOre, lordoOraInPiu, scalinoInLordo } from '../scalino-ore.js';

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

  // Dentro la buca: niente ore sotto la soglia, il pari coincide con `mancaAlPareggio`.
  const d = c.tetto + 50;
  const sd = scalinoInOre(d, S, c);
  esito(sd && sd.oreSoglia === 0 && sd.orePari === Math.ceil(mancaAlPareggio(d, S, c) / ora - 0.02),
    `${nome}: dentro la buca, solo le ore per il pari`, `${sd?.orePari} h`);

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

console.log('');
if (falliti) { console.log(`${falliti} FALLITI`); process.exit(1); }
console.log('Tutto torna.');
