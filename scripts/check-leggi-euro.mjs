// Riscontro: la pagina «Ci perdo?» legge il lordo come lo scrive una persona.
// Il difetto (30/11/2026): «16500.50» diventava 1.650.050 €, perché ogni
// punto era preso per separatore delle migliaia.

import { leggiEuro } from '../src/ci-perdo/leggi-euro.js';

const casi = [
  ['16.700', 16700],
  ['16700', 16700],
  ['16700,50', 16700.5],
  ['16.700,50', 16700.5],
  ['16500.50', 16500.5],
  ['16 500', 16500],
  ['16 500 €', 16500],
  ['€ 1.234.567', 1234567],
  ['', 0],
  ['abc', 0],
  ['-500', 500],
];
let ko = 0;
for (const [testo, atteso] of casi) {
  const v = leggiEuro(testo);
  const ok = Math.abs(v - atteso) < 1e-9;
  if (!ok) ko++;
  console.log(`${ok ? '  ok' : 'FALLITO'}  «${testo}» → ${v} (atteso ${atteso})`);
}
if (ko) { console.error(`${ko} casi sbagliati`); process.exit(1); }
console.log('leggiEuro: tutti tornano');
